/** Penalty : stade de nuit en 3D, tireur, gardien qui plonge sur le ballon, filet qui se déforme. */
import { H, W, add, createRenderer, mix, mul, norm, project, sub, type Cam, type Look, type V } from "./penalty-gl";
import { buildBody, skeleton, type Body, type Pose } from "./penalty-body";

export type Shot = "place" | "power" | "lob";
export type Play = { t0: number; aim: number; type: Shot; outcome: "goal" | "save" | "miss" };
type Ref<T> = { current: T };

/** Les 6 zones visées, dans le plan du but (z = 11 m). Ordre : haut gauche → bas droite. */
const AIM: V[] = [[-2.75, 1.9, 11], [0, 1.95, 11], [2.75, 1.9, 11], [-2.75, 0.45, 11], [0, 0.55, 11], [2.75, 0.45, 11]];
const KICK = 0.85;
const FLIGHT: Record<Shot, number> = { place: 0.62, power: 0.44, lob: 1.0 };
const BALL_R = 0.13;
const HOME: Cam = { pos: [0, 2.1, -6.5], f: 880, cx: W / 2, hy: 196 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const rnd = (i: number) => { const s = Math.sin(i * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };

/** Zone touchée par un doigt posé en (x, y), coordonnées relatives au canvas. Null hors de la zone de tir. */
export function aimAt(x: number, y: number): number | null {
  const px = x * W, py = y * H;
  const [, top] = project(HOME, [0, 3.2, 11]), [, floor] = project(HOME, [0, -0.5, 11]), [, mid] = project(HOME, [0, 1.2, 11]);
  if (py < top - 20 || py > floor + 25) return null;
  const col = px < project(HOME, [-1.3, 0, 11])[0] ? 0 : px > project(HOME, [1.3, 0, 11])[0] ? 2 : 1;
  return (py > mid ? 3 : 0) + col;
}

// ── Textures peintes une seule fois ──────────────────────────────────────────
function paint(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; fn(cv.getContext("2d")!); return cv;
}
/** Flocage : nom au-dessus, grand numéro en dessous, fond transparent. */
const numberTex = (n: string, color: string) => paint(256, 256, (c) => {
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = color;
  c.font = "900 34px 'Arial Narrow', Impact, sans-serif"; c.fillText("FREE GAIN", 128, 40, 230);
  c.font = "900 180px 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif"; c.fillText(n, 128, 158);
});

/** Mélange deux poses. */
function blend(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Pose;
  (Object.keys(a) as (keyof Pose)[]).forEach((key) => { out[key] = mix(a[key], b[key], t); });
  return out;
}
/** Pose debout, construite à partir de la position des pieds. */
const stand = (x: number, z: number): Pose => ({
  hip: [x, 0.94, z], chest: [x, 1.45, z + 0.03], head: [x, 1.69, z + 0.05], side: [1, 0, 0], front: [0, 0, 1],
  handL: [x - 0.33, 0.9, z + 0.05], handR: [x + 0.33, 0.9, z + 0.05], footL: [x - 0.16, 0.07, z], footR: [x + 0.16, 0.07, z],
});
const stadium = () => paint(1024, 512, (c) => {
  const glow = (x: number, y: number, r: number, col: string) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(120,160,255,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const sky = c.createLinearGradient(0, 0, 0, 260); sky.addColorStop(0, "#02040b"); sky.addColorStop(1, "#14254a"); c.fillStyle = sky; c.fillRect(0, 0, 1024, 512);
  // Toiture et poutres
  c.fillStyle = "#070b16"; c.beginPath(); c.moveTo(0, 150); c.quadraticCurveTo(512, 215, 1024, 150); c.lineTo(1024, 215); c.quadraticCurveTo(512, 268, 0, 215); c.fill();
  c.strokeStyle = "#2b3a5e"; c.lineWidth = 2;
  for (let x = 0; x <= 1024; x += 32) { const y = 182 + 32 * (1 - ((x - 512) / 512) ** 2); c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x + 32, y + 14); c.moveTo(x + 32, y - 30); c.lineTo(x, y + 14); c.stroke(); }
  // Tribunes et supporters
  const cols = ["#d8dde8", "#8894ad", "#31456e", "#1d5fd0", "#f2a23a", "#b8323a", "#20242e", "#5b4a3c"];
  for (let row = 0; row < 25; row++) {
    const tier = row < 11 ? 0 : 1, y0 = 222 + row * 9 + tier * 14;
    for (let i = 0; i < 190; i++) {
      const x = i * 5.6 + rnd(row * 200 + i) * 4, y = y0 + 26 * (1 - ((x - 512) / 512) ** 2) * (1 - row / 25) + rnd(i + row * 31) * 3;
      c.globalAlpha = 0.45 + rnd(i * 7 + row) * 0.45;
      c.fillStyle = cols[Math.floor(rnd(i * 3 + row * 977) * cols.length)]!;
      c.fillRect(x, y + 3, 4.4, 6); c.fillStyle = "#c99a7b"; c.beginPath(); c.arc(x + 2.2, y + 1.6, 1.7, 0, 7); c.fill();
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = "#050914"; c.fillRect(0, 320, 1024, 12);
  c.fillStyle = "#3f7bff"; for (let x = 6; x < 1024; x += 58) c.fillRect(x, 324, 30, 3);
  // Projecteurs
  for (let x = 40; x < 1024; x += 74) {
    const y = 160 + 56 * (1 - ((x - 512) / 512) ** 2) * 0.9;
    glow(x + 14, y, 46, "rgba(190,215,255,.55)");
    c.fillStyle = "#fff"; for (let k = 0; k < 6; k++) c.fillRect(x + k * 5, y - 2, 3.4, 4);
  }
  for (const x of [250, 774]) { glow(x, 120, 130, "rgba(170,200,255,.45)"); c.fillStyle = "#1b2440"; c.fillRect(x - 3, 130, 6, 60); c.fillStyle = "#fff"; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(x - 30 + i * 12, 104 + j * 11, 4, 0, 7); c.fill(); } }
  // Panneaux LED (bas de la texture = au niveau de la pelouse)
  c.fillStyle = "#061a12"; c.fillRect(0, 462, 1024, 50);
  c.fillStyle = "#1fe08a"; c.fillRect(0, 462, 1024, 2);
  c.globalAlpha = 0.62; c.font = "900 24px Impact, 'Arial Narrow', sans-serif"; c.textBaseline = "middle";
  for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? "#ffc533" : "#f4fff9"; c.fillText("FREE GAIN", i * 160 - 20, 491); }
  c.globalAlpha = 1;
});

/** Pose interpolée dans une suite d'images clés. */
function keyframes(frames: [t: number, pose: Pose][], t: number): Pose {
  if (t <= frames[0]![0]) return frames[0]![1];
  for (let i = 1; i < frames.length; i++) {
    const [tb, b] = frames[i]!, [ta, a] = frames[i - 1]!;
    if (t <= tb) return blend(a, b, ease((t - ta) / (tb - ta)) * 0.5 + ((t - ta) / (tb - ta)) * 0.5);
  }
  return frames[frames.length - 1]![1];
}

// ── Tireur : élan, appui, armé, frappe, accompagnement ───────────────────────
const P = (hip: V, lean: V, handL: V, handR: V, footL: V, footR: V, twist = 0): Pose => ({
  hip, chest: add(hip, lean), head: add(hip, mul(lean, 1.47)), side: [1, 0, twist], front: [-twist, 0, 1], handL, handR, footL, footR,
});
const KICKER: [number, Pose][] = [
  [0, P([-1.07, 0.93, -1.15], [0, 0.51, 0.05], [-1.39, 0.9, -1.1], [-0.75, 0.9, -1.1], [-1.24, 0.07, -1.15], [-0.9, 0.07, -1.18])],
  [0.2, P([-0.86, 0.9, -0.98], [0.03, 0.49, 0.16], [-1.1, 1.05, -0.65], [-0.53, 0.95, -1.35], [-0.96, 0.2, -1.3], [-0.68, 0.07, -0.75])],
  [0.42, P([-0.63, 0.94, -0.72], [0.02, 0.49, 0.16], [-0.9, 0.95, -0.95], [-0.3, 1.1, -0.45], [-0.66, 0.07, -0.4], [-0.45, 0.35, -1.15])],
  [0.66, P([-0.38, 0.9, -0.42], [-0.08, 0.5, 0.06], [-1.05, 1.35, -0.15], [0.22, 1.05, -0.65], [-0.3, 0.07, -0.08], [0.05, 0.62, -0.98], 0.35)],
  [KICK, P([-0.24, 0.9, -0.3], [-0.14, 0.49, 0.06], [-1.02, 1.4, -0.05], [0.3, 0.95, -0.5], [-0.3, 0.07, -0.05], [0.02, 0.13, -0.17], 0.05)],
  [1.08, P([-0.16, 0.96, -0.08], [-0.1, 0.49, -0.09], [-0.85, 1.25, 0.3], [0.35, 1.05, -0.45], [-0.3, 0.09, -0.02], [-0.1, 0.85, 0.55], -0.3)],
  [1.6, P([-0.2, 0.93, 0.05], [0, 0.51, 0.05], [-0.56, 0.94, 0.1], [0.18, 0.94, 0.1], [-0.42, 0.07, -0.02], [0.02, 0.07, 0.22])],
];

// ── Gardien ──────────────────────────────────────────────────────────────────
const KZ = 10.7;
/** Le gardien est modelé un peu plus grand que nature pour bien remplir la cage. Ses poses sont écrites à
 *  taille normale (repère local), puis agrandies autour du centre de la ligne : les gants arrivent toujours au ballon. */
const GK = 1.14;
const toLocal = (v: V): V => [v[0] / GK, v[1] / GK, KZ + (v[2] - KZ) / GK];
const toWorld = (v: V): V => [v[0] * GK, v[1] * GK, KZ + (v[2] - KZ) * GK];
function enlarge(bones: Float32Array) {
  const pivot = [0, 0, KZ];
  for (let row = 0; row < bones.length / 4; row++) {
    for (let c = 0; c < 3; c++) bones[row * 4 + c]! *= GK;
    bones[row * 4 + 3] = bones[row * 4 + 3]! * GK + (1 - GK) * pivot[row % 3]!;
  }
  return bones;
}
const ready = (now: number): Pose => {
  const sway = Math.sin(now / 420) * 0.14, bob = Math.abs(Math.sin(now / 210)) * 0.035;
  return {
    hip: [sway, 0.74 + bob, KZ], chest: [sway * 1.1, 1.2 + bob, KZ - 0.21], head: [sway * 1.15, 1.47 + bob, KZ - 0.29], side: [1, 0, 0], front: [0, 0, -1],
    handL: [sway - 0.57, 0.83 + bob, KZ - 0.42], handR: [sway + 0.57, 0.83 + bob, KZ - 0.42], footL: [sway * 0.3 - 0.44, 0.07, KZ], footR: [sway * 0.3 + 0.44, 0.07, KZ],
  };
};
/** Plongeon : les gants arrivent exactement au point `hands`. */
function dive(hands: V): Pose {
  const s = Math.sign(hands[0]) || 0;
  if (!s) {
    const h = hands[1], rise = Math.max(0, h - 1.5), crouch = h < 1;
    const hip: V = [0, crouch ? 0.55 : 0.94 + rise * 0.6, KZ];
    return { hip, chest: add(hip, [0, crouch ? 0.42 : 0.51, crouch ? -0.2 : 0]), head: add(hip, [0, crouch ? 0.66 : 0.76, crouch ? -0.3 : -0.02]), side: [1, 0, 0], front: [0, 0, -1],
      handL: [-0.11, h, KZ - 0.42], handR: [0.11, h, KZ - 0.42], footL: [-0.3, 0.07 + rise * 0.6, KZ], footR: [0.3, 0.07 + rise * 0.6, KZ] };
  }
  const high = hands[1] > 1.2;
  const axis = norm([s * (high ? 0.85 : 1), high ? 0.55 : 0.03, -0.02]);
  const shoulder = sub(hands, mul(axis, 0.66));
  shoulder[1] = Math.max(0.36, shoulder[1]);
  const hip = sub(shoulder, mul(axis, 0.5));
  hip[1] = Math.max(0.28, hip[1]);
  const side = norm([axis[1] * s, -axis[0] * s, 0]);
  const legs = mul(axis, -0.86);
  const foot = (k: number, bend: number): V => { const f = add(hip, add(legs, mul(side, k))); return [f[0], Math.max(0.08, f[1] - bend), f[2]]; };
  return { hip, chest: add(hip, mul(axis, 0.51)), head: add(hip, add(mul(axis, 0.77), [0, 0, -0.04])), side, front: [0, 0, -1],
    handL: add(hands, mul(side, -0.09)), handR: add(hands, mul(side, 0.09)), footL: foot(s > 0 ? 0.14 : -0.24, s > 0 ? 0.05 : 0.2), footR: foot(s > 0 ? 0.24 : -0.14, s > 0 ? 0.2 : 0.05) };
}

export function startScene(cv: HTMLCanvasElement, fx: HTMLCanvasElement, play: Ref<Play | null>, finish: Ref<(() => void) | null>, kit: [string, string], onUnsupported: () => void) {
  const c = fx.getContext("2d")!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [shirt, keeper] = kit;
  const lum = rgb(shirt).reduce((s, v) => s + v, 0) / 3;
  /** Tout ce qui vit sur la carte graphique : reconstruit si le téléphone la reprend (appli en arrière-plan). */
  const build = () => {
    const r = createRenderer(cv);
    if (!r) { onUnsupported(); return null; }
    const tex = { stadium: r.texture(stadium()), nine: r.texture(numberTex("9", lum > 0.65 ? "#10131c" : "#ffffff")), one: r.texture(numberTex("1", "#ffffff")) };
    return { r, tex };
  };
  const trim = lum > 0.65 ? [0.07, 0.09, 0.16] : [0.96, 0.96, 0.94];
  const kicker: Look = { keeper: false, shirt: rgb(shirt), shorts: [0.06, 0.07, 0.11], socks: rgb(shirt), boots: [0.93, 0.94, 0.97], skin: [0.52, 0.33, 0.23], hair: [0.05, 0.035, 0.03], trim };
  const gk: Look = { keeper: true, shirt: rgb(keeper), shorts: rgb(keeper).map((v) => v * 0.35), socks: rgb(keeper), boots: [0.07, 0.07, 0.09], skin: [0.72, 0.5, 0.36], hair: [0.13, 0.08, 0.05], trim: [0.97, 0.9, 0.3] };
  let scene = build();
  // Le stade s'affiche tout de suite ; les joueurs arrivent dès qu'ils sont modelés, sans figer l'écran.
  let body: Body | null = null;
  void buildBody().then((b) => { body = b; });
  const lost = (e: Event) => { e.preventDefault(); scene = null; };
  const restored = () => { scene = build(); };
  cv.addEventListener("webglcontextlost", lost);
  cv.addEventListener("webglcontextrestored", restored);

  const resize = () => {
    const k = Math.min(2, window.devicePixelRatio || 1), w = Math.round((cv.clientWidth || W) * k), h = Math.round((w * H) / W);
    for (const el of [cv, fx]) if (el.width !== w) { el.width = w; el.height = h; }
  };

  let id = 0, cur: Play | null = null, done = false, spin = 0;
  const draw = (now: number) => {
    id = requestAnimationFrame(draw);
    resize();
    const p = play.current;
    if (p !== cur) { cur = p; done = false; }
    let t = p ? Math.max(0, (now - p.t0) / 1000) : 0;
    const T = p ? FLIGHT[p.type] : 0, end = KICK + T;
    const after = t - end;
    // Le résultat est affiché 2 s, puis on revient en position de tir.
    const back = p && done ? ease((after - 2.1) / 0.5) : 0;
    const active = p && back < 1 ? p : null;
    if (!active) t = 0;

    // ── Trajectoire du ballon ──
    let target: V = [0, 1, 11], miss = 0;
    if (p) {
      target = [...AIM[p.aim]!] as V;
      if (p.outcome === "miss") {
        miss = p.aim % 3 === 1 ? 1 : p.aim < 3 ? 2 : 3; // au-dessus, lucarne ratée, poteau
        if (miss === 1) target = [0.6, 3.15, 11];
        else if (miss === 2) target = [Math.sign(target[0]) * 3.3, 3.05, 11];
        else target = [Math.sign(target[0]) * 3.66, 0.5, 11];
      }
      if (p.outcome === "save") { target = [target[0] * 0.88, p.aim < 3 ? 1.85 : 0.45, KZ - 0.35]; if (target[0] === 0) target[1] = p.aim < 3 ? 1.8 : 0.7; }
    }
    const start: V = [0, BALL_R, 0];
    const flightAt = (s: number): V => {
      const q = mix(start, target, s);
      const lift = p!.type === "lob" ? 1.9 : p!.type === "power" ? 0.12 : 0.5;
      q[1] += lift * 4 * s * (1 - s);
      if (p!.type === "place") q[0] += Math.sin(s * Math.PI) * -Math.sign(target[0]) * 0.35;
      return q;
    };
    let ball: V = start;
    let bulge = 0;
    const netZ = 12.45;
    if (active && t > KICK) {
      if (after <= 0) ball = flightAt((t - KICK) / T);
      else if (p!.outcome === "goal") {
        const dur = p!.type === "power" ? 0.09 : 0.15, u = clamp(after / dur);
        const rest: V = [target[0] * 1.03, target[1] + (p!.type === "lob" ? -0.5 : 0), netZ];
        ball = mix(target, rest, u);
        if (after > dur) {
          const w = after - dur;
          bulge = 0.75 * Math.exp(-w * 3) * Math.cos(w * 13) * (p!.type === "power" ? 1.25 : 1);
          ball = [rest[0] * (1 - 0.02 * ease(w)), Math.max(BALL_R, rest[1] - 4.9 * w * w * 0.8), netZ + bulge * 0.7 - 0.5 * ease(w * 1.5)];
        }
      } else if (p!.outcome === "save") {
        const s = Math.sign(target[0]) || 0.35, w = after;
        const y = target[1] + 2.6 * w - 4.9 * w * w;
        ball = [target[0] + s * 3.2 * w, y > BALL_R ? y : BALL_R + Math.abs(Math.sin(w * 7)) * 0.25 * Math.exp(-w * 2), target[2] - 3.4 * w * (1 - 0.25 * clamp(w))];
      } else if (miss === 3) {
        const s = Math.sign(target[0]), w = after;
        ball = [target[0] - s * 1.4 * w + s * 0.1, Math.max(BALL_R, target[1] + 2.4 * w - 4.9 * w * w), 11 - 6 * w * (1 - 0.3 * clamp(w))];
      } else {
        const w = after;
        ball = [target[0] * (1 + 0.45 * w), target[1] + (p!.type === "lob" ? -1 : 1.3) * w - 2.5 * w * w, 11 + 12 * w];
      }
    }
    if (back > 0) ball = start;
    if (active && t > KICK) spin = -(t - KICK) * (after > 0.3 ? 5 : p!.type === "power" ? 26 : 17);
    else spin = 0;

    // ── Gardien ──
    let goalie = ready(now);
    if (active) {
      let hands: V;
      if (p!.outcome === "save") hands = [target[0], target[1], target[2]];
      else {
        const aimX = AIM[p!.aim]![0];
        // Battu : il part du mauvais côté, ou du bon mais trop court.
        const side = aimX === 0 ? (p!.aim > 2 ? 1 : -1) : p!.type === "power" && p!.outcome === "goal" ? Math.sign(aimX) : -Math.sign(aimX);
        const short = side === Math.sign(aimX);
        hands = [side * (short ? 1.7 : 2.4), short ? 0.9 : p!.aim < 3 ? 1.5 : 0.5, KZ - 0.3];
      }
      const from = KICK - (p!.type === "lob" ? 0 : 0.08), to = p!.type === "lob" && p!.outcome !== "save" ? KICK + 0.5 : end;
      const d = ease((t - from) / (to - from));
      const full = dive(toLocal(hands));
      goalie = blend(goalie, full, d);
      goalie.hip[1] += Math.sin(d * Math.PI) * 0.12;
      const fall = after - (p!.outcome === "save" ? 0.06 : 0.1);
      if (fall > 0 && hands[0] !== 0) {
        const s = Math.sign(hands[0]), g = Math.min(full.hip[1] - 0.22, 4.9 * fall * fall);
        const down = (v: V): V => [v[0] + s * 0.3 * ease(fall * 2), Math.max(0.09, v[1] - g - (v[1] - full.hip[1]) * ease(fall * 1.8) * 0.8), v[2]];
        goalie = { ...goalie, hip: down(full.hip), chest: down(full.chest), head: down(full.head), handL: down(full.handL), handR: down(full.handR), footL: down(full.footL), footR: down(full.footR) };
      }
    }
    if (back > 0) goalie = blend(goalie, ready(now), back);

    // ── Tireur ──
    let shooter = keyframes(KICKER, active ? t : 0);
    if (!active) {
      const b = Math.sin(now / 500) * 0.008;
      shooter = { ...shooter, chest: add(shooter.chest, [0, b, 0]), head: add(shooter.head, [0, b * 1.3, 0]) };
    }
    if (active && p!.outcome === "goal" && after > 0.5) {
      const j = Math.abs(Math.sin((after - 0.5) * 5)) * 0.16;
      const cheer = stand(-0.2, 0.05);
      cheer.handL = [-0.62, 2.0, 0.05]; cheer.handR = [0.22, 2.0, 0.05];
      cheer.footL = [-0.4, 0.07, 0.05]; cheer.footR = [0, 0.07, 0.05];
      (Object.keys(cheer) as (keyof Pose)[]).forEach((k) => { if (k !== "side" && k !== "front") cheer[k] = add(cheer[k], [0, j, 0]); });
      shooter = blend(shooter, cheer, ease((after - 0.5) / 0.3));
    }
    if (back > 0) shooter = blend(shooter, KICKER[0]![1], back);

    // ── Caméra : suit la frappe puis revient ──
    const zoom = active && !still ? ease((t - KICK + 0.05) / (T * 0.95)) * (1 - back) : 0;
    const cam: Cam = { pos: [...HOME.pos] as V, f: HOME.f + 120 * zoom, cx: HOME.cx, hy: HOME.hy + 40 * zoom };
    cam.pos[0] = clamp(Math.abs(target[0]) / 3) * Math.sign(target[0]) * 0.5 * zoom;
    cam.pos[2] += 1.3 * zoom;
    // La caméra monte pendant le tir : le tireur sort vers le bas et laisse voir le but et le gardien.
    cam.pos[1] += 1.45 * zoom;
    cam.hy -= (1.45 * zoom * cam.f) / (11 - cam.pos[2]);
    const shake = !still && active && p!.outcome === "goal" && after > 0.1 && after < 0.55 ? Math.sin(after * 90) * 7 * (0.55 - after) : 0;
    cam.cx += shake;

    if (scene) {
      const { r, tex } = scene;
      r.begin(cam, [0.008, 0.016, 0.043]);
      // Stade
      const jump = active && p!.outcome === "goal" && after > 0 && !still ? Math.abs(Math.sin(now / 80)) * 0.09 : 0;
      const q: number[] = [], wall = (x: number, y: number, u: number, v: number) => q.push(x, y + jump, 19, 0, 0, -1, u, v);
      wall(-13, 0, 0, 1); wall(13, 0, 1, 1); wall(-13, 9, 0, 0); wall(13, 0, 1, 1); wall(13, 9, 1, 0); wall(-13, 9, 0, 0);
      r.tris(q, [1, 1, 1], 2, 0, tex.stadium);

      const sh = (v: V, rx: number, rz: number) => [v[0], v[2], rx / (1 + v[1] * 0.25), rz / (1 + v[1] * 0.25)];
      r.ground([
        ...sh(ball, 0.2, 0.18), ...sh(shooter.hip, 0.42, 0.3), ...sh(shooter.footL, 0.18, 0.18), ...sh(shooter.footR, 0.18, 0.18),
        ...sh(toWorld(goalie.hip), 0.62, 0.34), ...sh(toWorld(goalie.chest), 0.5, 0.34),
      ]);

      // But : poteaux et barre
      for (const x of [-3.66, 3.66]) {
        r.tube([[[x, 0, 11], 0.07, 0.07], [[x, 2.44, 11], 0.07, 0.07], [[x, 2.52, 11], 0.01, 0.01]], [0.95, 0.96, 1], [1, 0, 0], 0.4);
        r.tube([[[x, 2.42, 11], 0.03, 0.03], [[x, 2.1, 12.2], 0.03, 0.03], [[x, 0, 13], 0.03, 0.03]], [0.6, 0.64, 0.72]);
      }
      r.tube([[[-3.73, 2.44, 11], 0.07, 0.07], [[0, 2.44, 11], 0.07, 0.07], [[3.73, 2.44, 11], 0.07, 0.07]], [0.95, 0.96, 1], [0, 0, 1], 0.4);

      if (body) for (const [pose, look, num, hands] of [[goalie, gk, tex.one, body.gloves], [shooter, kicker, tex.nine, body.hands]] as const) {
        const bones = pose === goalie ? enlarge(skeleton(pose)) : skeleton(pose);
        r.player(body.body, 0, bones, look, num); r.player(body.head, 1, bones, look, num); r.player(hands, 2, bones, look, num);
      }
      r.ball(ball, BALL_R, spin, Math.sign(target[0]) * 0.5 + 0.3);

      // Filet (dessiné après : il passe devant le ballon qui est au fond)
      const net: number[] = [];
      const push = (v: V) => {
        const k = bulge * Math.exp(-((v[0] - ball[0]) ** 2 + (v[1] - target[1]) ** 2) / 1.1) * clamp((v[2] - 11) * 1.6);
        net.push(v[0], v[1], v[2] + k, 0, 0, -1, 0, 0);
      };
      const profile = (v: number): [y: number, z: number] => (v < 0.3 ? [2.44 - (v / 0.3) * 0.34, 11 + (v / 0.3) * 1.2] : [2.1 * (1 - (v - 0.3) / 0.7), 12.2 + ((v - 0.3) / 0.7) * 0.8]);
      const at = (x: number, v: number): V => { const [y, z] = profile(v); return [x, y, z]; };
      const NX = 34, NY = 16;
      for (let i = 0; i <= NX; i++) for (let j = 0; j < NY; j++) { const x = -3.66 + (7.32 * i) / NX; push(at(x, j / NY)); push(at(x, (j + 1) / NY)); }
      for (let j = 1; j <= NY; j++) for (let i = 0; i < NX; i++) { push(at(-3.66 + (7.32 * i) / NX, j / NY)); push(at(-3.66 + (7.32 * (i + 1)) / NX, j / NY)); }
      for (const x of [-3.66, 3.66]) {
        for (let j = 1; j < 10; j++) { const v = j / 10; push([x, 2.44 * (1 - v), 11]); push(at(x, v)); }
        for (let k = 1; k < 5; k++) { const u = k / 5; push([x, 2.44 - 0.3 * u, 11 + u * 1.2]); push([x, 0, 11 + u * 2]); }
      }
      r.gl.depthMask(false);
      r.tris(net, [0.85, 0.9, 1, 0.42], 3, 0, undefined, r.gl.LINES);
      r.gl.depthMask(true);
    }

    // ── Calque d'effets ──
    const k = fx.width / W;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, W, H);
    const vg = c.createRadialGradient(W / 2, H * 0.55, 180, W / 2, H * 0.55, 400);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,10,.55)"); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (!still) for (let i = 0; i < 26; i++) { // flashs du public
      const on = Math.sin(now / 130 + i * 37) > (active && p!.outcome === "goal" && after > 0 ? 0.6 : 0.993);
      if (!on) continue;
      const [x, y] = project(cam, [-8 + rnd(i) * 16, 1.3 + rnd(i + 50) * 2.6, 19]);
      c.fillStyle = "#fff"; c.shadowColor = "#bcd4ff"; c.shadowBlur = 8; c.fillRect(x, y, 2.2, 2.2); c.shadowBlur = 0;
    }
    if (!active) { // cibles
      AIM.forEach((a, i) => {
        const [x, y] = project(cam, a), pulse = (Math.sin(now / 340 + i * 0.7) + 1) / 2, rad = 15 + pulse * 1.5;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, "rgba(255,214,90,.5)"); g.addColorStop(1, "rgba(255,190,40,.08)");
        c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
        c.strokeStyle = "#ffd65a"; c.lineWidth = 2.2;
        for (let k = 0; k < 4; k++) { const from = k * 1.5708 + 0.28 + (still ? 0 : now / 1400); c.beginPath(); c.arc(x, y, rad, from, from + 1.0); c.stroke(); }
        c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
      });
    }
    if (active && t > KICK && after < 0.12) { // traînée
      c.globalCompositeOperation = "lighter"; c.lineCap = "round";
      const colors = p!.type === "power" ? ["#ffb21f", "#2dff8a"] : ["#2dff8a", "#ffd24a"];
      colors.forEach((col, n) => {
        for (let i = 0; i < 12; i++) {
          const a = clamp((t - KICK) / T - i * 0.028), b = clamp((t - KICK) / T - (i + 1) * 0.028);
          const [x1, y1, s] = project(cam, flightAt(a)), [x2, y2] = project(cam, flightAt(b));
          c.strokeStyle = col; c.globalAlpha = (1 - i / 12) * (p!.type === "power" ? 0.6 : 0.34); c.lineWidth = BALL_R * s * (1.3 - i / 12) * 0.55;
          const o = (n ? 1 : -1) * BALL_R * s * 0.45;
          c.beginPath(); c.moveTo(x1 + o, y1); c.lineTo(x2 + o, y2); c.stroke();
        }
      });
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    }
    if (active && after > 0 && after < 0.25) { // impact
      const [x, y] = project(cam, p!.outcome === "goal" ? [target[0], target[1], 11] : target);
      c.strokeStyle = `rgba(255,255,255,${1 - after * 4})`; c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, 14 + after * 160, 0, 7); c.stroke();
    }
    if (active && p!.outcome === "goal" && after > 0.1 && !still) { // pluie de pièces
      const u = after - 0.1;
      for (let i = 0; i < 46; i++) {
        const x = W / 2 + (rnd(i) - 0.5) * 300 + (rnd(i + 99) - 0.5) * 420 * u;
        const y = 230 + (rnd(i + 11) - 0.5) * 90 - (200 + rnd(i + 7) * 230) * u + 420 * u * u;
        const rad = 5 + rnd(i + 3) * 6, flip = Math.abs(Math.cos(u * (5 + rnd(i + 5) * 7) + i));
        c.globalAlpha = 1 - back;
        c.fillStyle = "#c98a0e"; c.beginPath(); c.ellipse(x, y + 1.5, rad * flip + 1, rad, 0, 0, 7); c.fill();
        c.fillStyle = "#ffd147"; c.beginPath(); c.ellipse(x, y, rad * flip + 0.6, rad * 0.9, 0, 0, 7); c.fill();
        c.fillStyle = "#fff0b0"; c.beginPath(); c.ellipse(x - rad * flip * 0.3, y - rad * 0.3, rad * flip * 0.3, rad * 0.25, 0, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
    }
    if (p && !done && after > 0.55) { done = true; finish.current?.(); }
  };
  id = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(id);
    cv.removeEventListener("webglcontextlost", lost);
    cv.removeEventListener("webglcontextrestored", restored);
    scene?.r.dispose();
  };
}
