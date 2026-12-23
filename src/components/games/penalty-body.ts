/**
 * Corps des joueurs : une seule surface lisse (champ de distance → maillage), reliée à un squelette.
 * Construit une fois au chargement, puis déformé par la carte graphique à chaque image.
 */
import { add, cross, dot, len, mix, mul, norm, sub, type V } from "./penalty-gl";

export type Geo = { data: Float32Array; index: Uint16Array };

/** Os : 0 bassin, 1 buste, 2 tête, 3-5 bras gauche, 6-8 bras droit, 9-11 jambe gauche, 12-14 jambe droite. */
export const J = {
  hip: [0, 0.98, 0] as V, chest: [0, 1.49, 0] as V, neck: [0, 1.57, 0] as V, head: [0, 1.7, 0] as V,
  shoulder: (s: number): V => [s * 0.2, 1.495, 0], elbow: (s: number): V => [s * 0.335, 1.225, 0], wrist: (s: number): V => [s * 0.45, 0.97, 0],
  leg: (s: number): V => [s * 0.095, 0.93, 0], knee: (s: number): V => [s * 0.105, 0.5, 0.005], ankle: (s: number): V => [s * 0.115, 0.07, 0],
};

type Plane = [nx: number, ny: number, nz: number, max: number];
type Prim = { bone: number; a: V; b: V; ra: number; rb: number; zs: number; k: number; cut: Plane | null; neg: boolean; box: [V, V] };
/** `zs` aplatit l'avant-arrière, `k` règle la fusion, `cut` tranche net (ourlet, semelle), `neg` creuse. */
type Opt = { zs?: number; k?: number; cut?: Plane; neg?: boolean };
/** Cône arrondi entre a et b. */
const cone = (bone: number, a: V, b: V, ra: number, rb: number, o: Opt = {}): Prim => {
  const r = Math.max(ra, rb) + 0.045;
  return { bone, a, b, ra, rb, zs: o.zs ?? 1, k: o.k ?? 0, cut: o.cut ?? null, neg: !!o.neg, box: [[Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r], [Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r]] };
};
const ball = (bone: number, p: V, r: number, o: Opt = {}) => cone(bone, p, p, r, r, o);

function dist(pr: Prim, x: number, y: number, z: number) {
  const { a, b, zs, cut } = pr;
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const l = bx * bx + by * by + bz * bz;
  const t = l ? Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / l)) : 0;
  const dx = px - bx * t, dy = py - by * t, dz = (pz - bz * t) / zs;
  const d = (Math.sqrt(dx * dx + dy * dy + dz * dz) - (pr.ra + (pr.rb - pr.ra) * t)) * Math.min(1, zs);
  return cut ? Math.max(d, x * cut[0] + y * cut[1] + z * cut[2] - cut[3]) : d;
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
const inside = (p: Prim, x: number, y: number, z: number) => x > p.box[0][0] && x < p.box[1][0] && y > p.box[0][1] && y < p.box[1][1] && z > p.box[0][2] && z < p.box[1][2];

/** Maillage « surface nets » de formes fondues entre elles, avec ombres de contact. Rend la main régulièrement (`yield`). */
function* mesh(prims: Prim[], cell: number, k: number, arm: (bone: number) => boolean): Generator<void, Geo> {
  const lo: V = [9, 9, 9], hi: V = [-9, -9, -9];
  for (const p of prims) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, p.box[0][i]!); hi[i] = Math.max(hi[i]!, p.box[1][i]!); }
  const n = lo.map((v, i) => Math.ceil((hi[i]! - v) / cell) + 1) as V;
  const [nx, ny, nz] = n;
  const field = new Float32Array(nx * ny * nz).fill(1);
  // Chaque forme n'écrit que dans sa boîte : le calcul reste rapide sur un téléphone.
  for (const p of prims) {
    const a = p.box[0].map((v, i) => Math.max(0, Math.floor((v - lo[i]!) / cell)));
    const b = p.box[1].map((v, i) => Math.min(n[i]! - 1, Math.ceil((v - lo[i]!) / cell)));
    const soft = p.k || k;
    for (let z = a[2]!; z <= b[2]!; z++) for (let y = a[1]!; y <= b[1]!; y++) for (let x = a[0]!; x <= b[0]!; x++) {
      const i = x + nx * (y + ny * z);
      const d = dist(p, lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
      field[i] = p.neg ? -smin(-field[i]!, d, soft) : smin(field[i]!, d, soft);
    }
    yield;
  }
  const at = (x: number, y: number, z: number) => field[x + nx * (y + ny * z)]!;
  /** Valeur du champ n'importe où (interpolée) : sert aux ombres de contact. */
  const sample = (px: number, py: number, pz: number) => {
    const gx = (px - lo[0]) / cell, gy = (py - lo[1]) / cell, gz = (pz - lo[2]) / cell;
    const x = Math.floor(gx), y = Math.floor(gy), z = Math.floor(gz);
    if (x < 0 || y < 0 || z < 0 || x >= nx - 1 || y >= ny - 1 || z >= nz - 1) return 1;
    const u = gx - x, v = gy - y, w = gz - z;
    const line = (yy: number, zz: number) => at(x, yy, zz) * (1 - u) + at(x + 1, yy, zz) * u;
    return (line(y, z) * (1 - v) + line(y + 1, z) * v) * (1 - w) + (line(y, z + 1) * (1 - v) + line(y + 1, z + 1) * v) * w;
  };
  const cube = new Int32Array(nx * ny * nz).fill(-1);
  const data: number[] = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  const val = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    if (!x && !y) yield;
    let mask = 0;
    for (let c = 0; c < 8; c++) { const [i, j, l] = corners[c]!; val[c] = at(x + i, y + j, z + l); if (val[c]! < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (const [a, b] of edges) {
      if ((val[a]! < 0) === (val[b]! < 0)) continue;
      const t = val[a]! / (val[a]! - val[b]!), p = corners[a]!, q = corners[b]!;
      sx += p[0] + (q[0] - p[0]) * t; sy += p[1] + (q[1] - p[1]) * t; sz += p[2] + (q[2] - p[2]) * t; m++;
    }
    const u = sx / m, v = sy / m, w = sz / m;
    const px = lo[0] + (x + u) * cell, py = lo[1] + (y + v) * cell, pz = lo[2] + (z + w) * cell;
    // Normale : pente du champ aux 8 coins, interpolée.
    let gx = 0, gy = 0, gz = 0;
    for (const [i, j, l] of corners) {
      const cx = x + i, cy = y + j, cz = z + l, f = (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w);
      gx += f * (at(Math.min(nx - 1, cx + 1), cy, cz) - at(Math.max(0, cx - 1), cy, cz));
      gy += f * (at(cx, Math.min(ny - 1, cy + 1), cz) - at(cx, Math.max(0, cy - 1), cz));
      gz += f * (at(cx, cy, Math.min(nz - 1, cz + 1)) - at(cx, cy, Math.max(0, cz - 1)));
    }
    const nl = Math.hypot(gx, gy, gz) || 1;
    gx /= nl; gy /= nl; gz /= nl;
    // Ombre de contact : la matière proche le long de la normale assombrit le point.
    const hit = (h: number) => Math.min(1, Math.max(0, (h - sample(px + gx * h, py + gy * h, pz + gz * h)) / h));
    const ao = 1 - Math.min(0.75, 0.45 * hit(0.014) + 0.3 * hit(0.032) + 0.35 * hit(0.062));
    // Rattachement au squelette : les deux os les plus proches.
    let b0 = 0, b1 = 0, d0 = 9, d1 = 9;
    for (const p of prims) {
      if (p.neg || !inside(p, px, py, pz)) continue;
      const d = dist(p, px, py, pz);
      if (p.bone === b0) d0 = Math.min(d0, d);
      else if (d < d0) { b1 = b0; d1 = d0; b0 = p.bone; d0 = d; }
      else if (d < d1) { b1 = p.bone; d1 = d; }
    }
    if (d1 === 9) b1 = b0;
    const w0 = 1 / (1 + Math.exp(-(d1 - d0) / 0.018));
    cube[x + nx * (y + ny * z)] = data.length / 10;
    data.push(px, py, pz, gx, gy, gz, b0 * 16 + b1, ao, w0, (arm(b0) ? w0 : 0) + (arm(b1) ? 1 - w0 : 0));
  }
  const index: number[] = [];
  const step = [1, nx, nx * ny];
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + nx * (y + ny * z);
    for (let axis = 0; axis < 3; axis++) {
      if ((field[i]! < 0) === (field[i + step[axis]!]! < 0)) continue;
      const u = step[(axis + 1) % 3]!, v = step[(axis + 2) % 3]!;
      const q = [cube[i]!, cube[i - u]!, cube[i - u - v]!, cube[i - v]!];
      if (q.some((c) => c < 0)) continue;
      index.push(q[0]!, q[1]!, q[2]!, q[0]!, q[2]!, q[3]!);
    }
  }
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}

const isArm = (b: number) => b >= 3 && b <= 8;

/** Corps et tenue. Les vêtements sont de vraies épaisseurs avec un bord net : manches, maillot, short, chaussettes. */
function bodyPrims(): Prim[] {
  const p: Prim[] = [
    // buste en V : abdomen, cage thoracique, pectoraux, trapèzes
    cone(0, [0, 1.04, 0], [0, 1.17, 0], 0.134, 0.14, { zs: 0.72 }), cone(1, [0, 1.19, 0], [0, 1.4, 0], 0.14, 0.164, { zs: 0.7 }),
    cone(1, [-0.08, 1.43, 0.012], [0.08, 1.43, 0.012], 0.108, 0.108, { zs: 0.95 }), cone(1, [-0.148, 1.483, -0.005], [0.148, 1.483, -0.005], 0.068, 0.068),
    cone(1, [-0.14, 1.508, -0.012], [0, 1.585, -0.012], 0.04, 0.062), cone(1, [0.14, 1.508, -0.012], [0, 1.585, -0.012], 0.04, 0.062),
    cone(1, [-0.03, 1.525, -0.008], [-0.18, 1.488, -0.004], 0.05, 0.047), cone(1, [0.03, 1.525, -0.008], [0.18, 1.488, -0.004], 0.05, 0.047),
    cone(1, [0, 1.52, -0.005], [0, 1.62, 0.008], 0.07, 0.06),
    cone(0, [-0.055, 0.99, 0], [0.055, 0.99, 0], 0.11, 0.11, { zs: 0.86 }),
    // bas du maillot, qui retombe sur le short
    cone(0, [-0.038, 1.045, 0], [0.038, 1.045, 0], 0.133, 0.133, { zs: 0.82, k: 0.012, cut: [0, -1, 0, -0.978] }),
  ];
  for (const s of [-1, 1]) {
    const o = s < 0 ? 0 : 3;
    const sh = J.shoulder(s), el = J.elbow(s), wr = J.wrist(s), hp = J.leg(s), kn = J.knee(s), an = J.ankle(s);
    const along = norm(sub(el, sh)), x = an[0];
    const cuff: Plane = [along[0], along[1], along[2], sh[0] * along[0] + sh[1] * along[1] + sh[2] * along[2] + 0.165];
    const sole: Plane = [0, -1, 0, -0.006];
    p.push(
      ball(3 + o, [s * 0.202, 1.46, 0], 0.056), cone(3 + o, sh, el, 0.052, 0.039), cone(3 + o, mix(sh, el, 0.25), mix(sh, el, 0.72), 0.046, 0.042),
      cone(4 + o, el, mix(el, wr, 0.4), 0.039, 0.04), cone(4 + o, mix(el, wr, 0.36), wr, 0.04, 0.025),
      cone(3 + o, sh, mix(sh, el, 0.75), 0.069, 0.056, { k: 0.014, cut: cuff }), // manche
      ball(0, [s * 0.06, 0.956, -0.04], 0.074),
      cone(9 + o, hp, kn, 0.088, 0.05), cone(9 + o, add(mix(hp, kn, 0.25), [0, 0, 0.022]), add(mix(hp, kn, 0.72), [0, 0, 0.012]), 0.068, 0.048),
      cone(9 + o, [s * 0.088, 0.945, -0.006], [s * 0.105, 0.6, 0.004], 0.09, 0.094, { zs: 0.98, k: 0.014, cut: [0, -1, 0, -0.645] }), // short
      ball(10 + o, add(kn, [0, 0, 0.006]), 0.052),
      cone(10 + o, kn, an, 0.047, 0.03), cone(10 + o, add(mix(kn, an, 0.14), [0, 0, -0.02]), add(mix(kn, an, 0.45), [0, 0, -0.012]), 0.056, 0.04),
      cone(10 + o, [kn[0], 0.47, 0.004], an, 0.054, 0.037, { k: 0.008, cut: [0, 1, 0, 0.466] }), // chaussette
      cone(10 + o, [x, 0.37, 0.018], [x, 0.19, 0.014], 0.036, 0.03), // protège-tibia
      // chaussure : contrefort, cou-de-pied, avant du pied, semelle plate
      ball(11 + o, [x, 0.048, -0.028], 0.047, { cut: sole }), cone(11 + o, [x, 0.062, -0.012], [x, 0.046, 0.072], 0.046, 0.048, { k: 0.02, cut: sole }),
      cone(11 + o, [x, 0.042, 0.068], [x, 0.03, 0.158], 0.049, 0.033, { k: 0.02, cut: sole }), cone(11 + o, [x, 0.06, -0.012], [x, 0.1, -0.006], 0.045, 0.04, { k: 0.012 }),
    );
  }
  return p;
}
function headPrims(): Prim[] {
  const p: Prim[] = [
    cone(2, [0, 1.718, -0.014], [0, 1.73, 0.004], 0.096, 0.095), cone(2, [0, 1.705, 0.016], [0, 1.662, 0.036], 0.078, 0.052),
    cone(2, [-0.042, 1.666, 0.028], [0.042, 1.666, 0.028], 0.031, 0.031), ball(2, [0, 1.647, 0.064], 0.026), // mâchoire, menton
    cone(2, [-0.04, 1.729, 0.078], [0.04, 1.729, 0.078], 0.016, 0.016), // arcade
    cone(2, [0, 1.712, 0.095], [0, 1.685, 0.109], 0.007, 0.0108), cone(2, [-0.009, 1.682, 0.1], [0.009, 1.682, 0.1], 0.0072, 0.0072), // nez
    cone(2, [-0.015, 1.66, 0.088], [0.015, 1.66, 0.088], 0.0075, 0.0075, { k: 0.008 }), // lèvres
    cone(2, [0, 1.54, -0.004], [0, 1.65, 0.008], 0.053, 0.05),
    cone(2, [0, 1.766, -0.034], [0, 1.776, 0.022], 0.078, 0.06), // volume des cheveux
  ];
  for (const s of [-1, 1]) {
    p.push(
      ball(2, [s * 0.047, 1.694, 0.06], 0.028), // pommette
      cone(2, [s * 0.091, 1.716, -0.006], [s * 0.093, 1.692, 0], 0.017, 0.011, { zs: 1.3, k: 0.008 }), // oreille
      ball(2, [s * 0.033, 1.709, 0.104], 0.017, { neg: true, k: 0.008 }), ball(2, [s * 0.033, 1.709, 0.08], 0.0125, { k: 0.004 }), // orbite, œil
    );
  }
  return p;
}
/** Main (doigts repliés) ou gant (doigts ouverts), accrochée au poignet. */
function handPrims(glove: boolean): Prim[] {
  const p: Prim[] = [];
  for (const s of [-1, 1]) {
    const bone = s < 0 ? 5 : 8, w = J.wrist(s), d = norm(sub(w, J.elbow(s))), k = glove ? 1.38 : 1;
    // Gardien : paumes vers le tireur, pouces à l'extérieur. Tireur : paumes vers les cuisses.
    const across: V = glove ? [s, 0, 0] : [0, 0, 1];
    let palm: V = [0, 0, 1];
    if (!glove) { palm = norm(cross(across, d)); if (palm[0] * s > 0) palm = mul(palm, -1); }
    const at = (along: number, z: number, bend = 0): V => add(add(w, mul(d, along * k)), add(mul(across, z * k), mul(palm, bend * k)));
    p.push(cone(bone, at(-0.012, 0), at(0.042, 0), 0.026 * k, 0.032 * k), cone(bone, at(0.048, -0.017), at(0.048, 0.017), 0.02 * k, 0.02 * k));
    for (let f = 0; f < 4; f++) {
      const z = -0.027 + f * 0.018, extra = [-0.006, 0.004, 0.006, 0][f]!;
      if (glove) p.push(cone(bone, at(0.055, z), at(0.116 + extra, z * 1.4), 0.0122 * k, 0.0098 * k));
      else p.push(cone(bone, at(0.055, z * 0.92), at(0.086 + extra, z, 0.008), 0.0108, 0.0096), cone(bone, at(0.086 + extra, z, 0.008), at(0.096 + extra, z * 0.95, 0.032), 0.0096, 0.0086));
    }
    if (glove) p.push(cone(bone, at(0.02, 0.026), at(0.07, 0.064, 0.006), 0.016 * k, 0.011 * k), cone(bone, at(-0.042, 0), at(0.012, 0), 0.035, 0.037, { k: 0.012 }));
    else p.push(cone(bone, at(0.016, 0.022, 0.006), at(0.054, 0.042, 0.018), 0.015, 0.0115), cone(bone, at(0.054, 0.042, 0.018), at(0.08, 0.034, 0.03), 0.0115, 0.009));
  }
  return p;
}

export type Body = { body: Geo; head: Geo; hands: Geo; gloves: Geo };
let cache: Promise<Body> | null = null;
/** Modèle les joueurs par petites tranches : l'écran reste réactif pendant le calcul, fait une seule fois. */
export function buildBody(): Promise<Body> {
  const steps = (function* () {
    return {
      body: yield* mesh(bodyPrims(), 0.0125, 0.03, isArm), head: yield* mesh(headPrims(), 0.0064, 0.014, () => false),
      hands: yield* mesh(handPrims(false), 0.0055, 0.008, () => true), gloves: yield* mesh(handPrims(true), 0.0072, 0.008, () => true),
    };
  })();
  return (cache ??= new Promise<Body>((done, fail) => {
    const run = () => {
      try {
        const until = performance.now() + 14;
        while (performance.now() < until) { const step = steps.next(); if (step.done) return done(step.value); }
        setTimeout(run, 0);
      } catch (e) { cache = null; fail(e); }
    };
    setTimeout(run, 0);
  }));
}

// ── Squelette ───────────────────────────────────────────────────────────────
export type Pose = {
  hip: V; chest: V; head: V;
  /** Axe gauche → droite (vu de l'écran) des épaules et du bassin. */
  side: V;
  front: V;
  handL: V; handR: V; footL: V; footR: V;
};

type M = [x: V, y: V, z: V]; // colonnes d'une rotation
const apply = (m: M, v: V): V => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
const frame = (up: V, side: V): M => { const y = norm(up), x = norm(sub(side, mul(y, dot(side, y)))); return [x, y, cross(x, y)]; };
/** Ajoute à une orientation la plus petite rotation qui amène `from` (repère de repos) sur `to`. */
function swing(base: M, from: V, to: V): M {
  const a = norm(apply(base, from)), b = norm(to);
  let axis = cross(a, b);
  const s = len(axis), c = dot(a, b);
  if (s < 1e-5) { if (c > 0) return base; axis = norm(cross(a, [0.3, 0.5, 0.8])); } else axis = mul(axis, 1 / s);
  const rot = (v: V): V => add(add(mul(v, c), mul(cross(axis, v), s)), mul(axis, dot(axis, v) * (1 - c)));
  return [rot(base[0]), rot(base[1]), rot(base[2])];
}
/** Deux os : renvoie l'articulation (coude, genou) et l'extrémité réellement atteinte. */
function ik(root: V, target: V, a: number, b: number, pole: V): [V, V] {
  let d = sub(target, root);
  const l = Math.max(Math.abs(a - b) + 0.02, Math.min(len(d), (a + b) * 0.999));
  d = norm(d);
  const x = (a * a - b * b + l * l) / (2 * l), y = Math.sqrt(Math.max(0, a * a - x * x));
  const p = norm(sub(pole, mul(d, dot(pole, d))));
  return [add(add(root, mul(d, x)), mul(p, y)), add(root, mul(d, l))];
}

/** 15 os × 3 lignes (rotation + translation), prêts pour la carte graphique. */
export function skeleton(p: Pose): Float32Array {
  const out = new Float32Array(15 * 12);
  const set = (bone: number, m: M, bind: V, posed: V) => {
    const t = sub(posed, apply(m, bind));
    for (let r = 0; r < 3; r++) out.set([m[0][r]!, m[1][r]!, m[2][r]!, t[r]!], bone * 12 + r * 4);
  };
  const up = norm(sub(p.chest, p.hip));
  // Côté anatomique : dépend de la direction dans laquelle le joueur regarde.
  const right = norm(cross(up, p.front));
  const mirrored = dot(right, p.side) < 0;
  const front = norm(sub(p.front, mul(up, dot(p.front, up))));
  const torso = frame(up, norm(cross(up, front)));
  const hips = frame(up, norm(cross(up, front)));
  set(0, hips, J.hip, p.hip);
  set(1, torso, J.chest, p.chest);
  // La tête reste à distance fixe du cou : jamais de cou étiré.
  const neck = add(p.chest, mul(up, J.neck[1] - J.chest[1]));
  const look = norm(sub(p.head, neck));
  set(2, swing(torso, sub(J.head, J.neck), look), J.head, add(neck, mul(look, J.head[1] - J.neck[1] - 0.012)));
  for (const s of [-1, 1]) {
    const first = (s < 0) !== mirrored;
    const hand = first ? p.handL : p.handR, foot = first ? p.footL : p.footR;
    const ax = torso[0];
    const shoulder = add(p.chest, add(mul(ax, s * 0.2), mul(up, 0.005)));
    const [elbow, wrist] = ik(shoulder, hand, 0.301, 0.279, add(mul(ax, s * 0.8), add(mul(up, -0.5), mul(front, -0.5))));
    const o = s < 0 ? 0 : 3;
    const upper = swing(torso, sub(J.elbow(s), J.shoulder(s)), sub(elbow, shoulder));
    const fore = swing(upper, sub(J.wrist(s), J.elbow(s)), sub(wrist, elbow));
    set(3 + o, upper, J.shoulder(s), shoulder); set(4 + o, fore, J.elbow(s), elbow); set(5 + o, fore, J.wrist(s), wrist);
    const root = add(p.hip, add(mul(ax, s * 0.095), mul(up, -0.05)));
    // Jambes écartées : les genoux s'ouvrent (position d'attente du gardien).
    const open = Math.min(1, Math.max(0, (dot(sub(foot, p.hip), ax) * s - 0.19) * 5));
    const [knee, ankle] = ik(root, foot, 0.43, 0.43, add(front, mul(ax, s * open * 0.9)));
    const thigh = swing(hips, sub(J.knee(s), J.leg(s)), sub(knee, root));
    const shin = swing(thigh, sub(J.ankle(s), J.knee(s)), sub(ankle, knee));
    const down = norm(sub(ankle, knee));
    let toe = sub(front, mul(down, dot(front, down)));
    if (len(toe) < 0.15) toe = up;
    set(9 + o, thigh, J.leg(s), root); set(10 + o, shin, J.knee(s), knee); set(11 + o, swing(shin, [0, 0, 1], toe), J.ankle(s), ankle);
  }
  return out;
}
