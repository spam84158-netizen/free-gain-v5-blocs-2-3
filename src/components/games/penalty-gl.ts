/** Petit moteur 3D (WebGL) du penalty : caméra, pelouse, ballon, volumes des joueurs. Aucune dépendance. */
export type V = [number, number, number];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Couleurs d'un joueur. */
export type Look = { keeper: boolean; shirt: number[]; shorts: number[]; socks: number[]; boots: number[]; skin: number[]; hair: number[]; trim: number[] };

/** Taille logique de la scène et caméra à sténopé : la même formule sert au GPU et au calque 2D. */
export const W = 432, H = 540;
export type Cam = { pos: V; f: number; cx: number; hy: number };
export const project = (c: Cam, p: V): [x: number, y: number, scale: number] => {
  const d = Math.max(0.2, p[2] - c.pos[2]), k = c.f / d;
  return [c.cx + (p[0] - c.pos[0]) * k, c.hy - (p[1] - c.pos[1]) * k, k];
};

const PROJ = `
uniform vec3 uCam; uniform vec3 uLens;
vec4 proj(vec3 p){ vec3 q=p-uCam; float d=q.z;
  return vec4((2.0/${W}.0)*(uLens.x*q.x+(uLens.y-${W / 2}.0)*d), (2.0/${H}.0)*((${H / 2}.0-uLens.z)*d+uLens.x*q.y), d*1.002-0.4004, d); }`;

const MESH_VS = `attribute vec3 aP; attribute vec3 aN; attribute vec2 aU; ${PROJ}
varying vec3 vN; varying vec3 vV; varying vec2 vU;
void main(){ vN=aN; vV=uCam-aP; vU=aU; gl_Position=proj(aP); }`;
const MESH_FS = `precision mediump float; uniform vec4 uColor; uniform float uMode; uniform float uGloss; uniform sampler2D uTex;
varying vec3 vN; varying vec3 vV; varying vec2 vU;
void main(){
  if(uMode>2.5){ gl_FragColor=vec4(uColor.rgb*uColor.a,uColor.a); return; }
  if(uMode>1.5){ vec4 t=texture2D(uTex,vU); gl_FragColor=vec4(t.rgb*uColor.rgb,1.0); return; }
  vec4 base=uColor;
  if(uMode>0.5){ vec4 t=texture2D(uTex,vU); if(t.a<0.5) discard; base=vec4(t.rgb,1.0); }
  vec3 n=normalize(vN), v=normalize(vV);
  vec3 l1=normalize(vec3(-0.6,0.8,-0.5)), l2=normalize(vec3(0.7,0.6,-0.2));
  float dif=max(dot(n,l1),0.0)*0.75+max(dot(n,l2),0.0)*0.35;
  float hemi=0.5+0.5*n.y;
  vec3 col=base.rgb*(0.22+0.22*hemi+dif);
  float rim=pow(1.0-max(dot(n,v),0.0),3.0);
  col+=vec3(0.55,0.72,1.0)*rim*(0.35+0.4*max(n.y,0.0));
  col+=pow(max(dot(n,normalize(l1+v)),0.0),28.0)*uGloss;
  gl_FragColor=vec4(col,1.0);
}`;

const GROUND_VS = `attribute vec3 aP; ${PROJ} varying vec3 vP; void main(){ vP=aP; gl_Position=proj(aP); }`;
const GROUND_FS = `precision highp float; uniform vec4 uShadow[8]; uniform vec3 uCam; uniform vec3 uLens; varying vec3 vP;
float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float ln(float d, float aa){ return 1.0-smoothstep(0.06-aa, 0.06+aa, abs(d)); }
void main(){
  float x=vP.x, z=vP.z, d=z-uCam.z, aa=clamp(d/uLens.x*1.4,0.004,0.12);
  float stripe=step(0.5, fract(z/5.0+0.25));
  vec3 col=mix(vec3(0.075,0.30,0.095), vec3(0.11,0.39,0.12), stripe);
  float fade=clamp(1.0-(d-5.0)/16.0,0.15,1.0);
  col*=1.0+((vn(vec2(x*38.0,z*9.0))-0.5)*0.55+(vn(vec2(x*9.0,z*4.0))-0.5)*0.3)*fade+(vn(vec2(x,z)*0.9)-0.5)*0.22;
  float l=ln(z-11.0,aa);
  if(z<11.0){
    if(z>5.5) l=max(l,ln(abs(x)-9.16,aa)); if(abs(x)<9.16) l=max(l,ln(z-5.5,aa));
    if(z>-5.5) l=max(l,ln(abs(x)-20.16,aa)); if(abs(x)<20.16) l=max(l,ln(z+5.5,aa));
  }
  if(z<-5.5) l=max(l,ln(length(vec2(x,z))-9.15,aa));
  l=max(l,1.0-smoothstep(0.13-aa,0.13+aa,length(vec2(x,z))));
  col=mix(col, vec3(0.86,0.91,0.88)*(0.9+0.2*vn(vec2(x,z)*30.0)), l*0.92);
  float s=1.0;
  for(int i=0;i<8;i++){ vec4 q=uShadow[i]; if(q.z>0.0){ vec2 e=(vec2(x,z)-q.xy)/q.zw; s*=1.0-0.55*exp(-dot(e,e)*1.6); } }
  col*=s*(1.12-0.5*smoothstep(3.0,10.0,abs(x)))*(0.78+0.3*smoothstep(-5.0,8.0,z));
  gl_FragColor=vec4(col,1.0);
}`;

/** Ballon : icosaèdre tronqué calculé dans le shader (12 pentagones noirs, 20 hexagones blancs). */
const BALL_VS = `attribute vec3 aP; uniform vec3 uPos; uniform float uR; uniform mat3 uRot; ${PROJ}
varying vec3 vL; varying vec3 vN;
void main(){ vL=aP; vN=uRot*aP; gl_Position=proj(uPos+vN*uR); }`;
const BALL_FS = () => {
  const g = (1 + Math.sqrt(5)) / 2;
  const pent: V[] = [], hex: V[] = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) pent.push([0, a, b], [a, b, 0], [b, 0, a]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) hex.push([a, b, c]);
  for (const a of [-1 / g, 1 / g]) for (const b of [-g, g]) hex.push([0, a, b], [a, b, 0], [b, 0, a]);
  const line = (list: V[], r: number, k: number) => list.map((v) => { const n = norm(v); return `d=acos(clamp(dot(n,vec3(${n.map((q) => q.toFixed(5)).join(",")})),-1.0,1.0))-${r.toFixed(3)}; if(d<a){b=a;a=d;kind=${k.toFixed(1)};} else if(d<b) b=d;`; }).join("\n");
  return `precision mediump float; varying vec3 vL; varying vec3 vN;
void main(){ vec3 n=normalize(vL); float a=9.0,b=9.0,d,kind=0.0;
${line(pent, 0.33, 1)}
${line(hex, 0.39, 0)}
float seam=smoothstep(0.012,0.04,b-a);
vec3 base=mix(vec3(0.95,0.95,0.93),vec3(0.05,0.05,0.06),kind); base=mix(vec3(0.32),base,seam);
vec3 N=normalize(vN); vec3 l=normalize(vec3(-0.5,0.8,-0.6));
vec3 col=base*(0.34+0.2*N.y+0.7*max(dot(N,l),0.0)) + pow(max(dot(N,normalize(l+vec3(0,0,-1))),0.0),40.0)*0.5;
col+=vec3(0.3,0.5,0.9)*pow(1.0-abs(N.z),3.0)*0.35;
gl_FragColor=vec4(col,1.0); }`;
};

/** Joueur : maillage déformé par 15 os, tenue peinte d'après la position au repos. */
const SKIN_VS = `attribute vec3 aP; attribute vec3 aN; attribute vec4 aU; uniform vec4 uB[45]; ${PROJ}
varying vec3 vQ; varying vec3 vN; varying vec3 vV; varying float vArm; varying float vAo;
void main(){
  float bb=floor(aU.x+0.5), hi=floor(bb/16.0+0.001);
  int a=int(hi+0.5)*3, b=int(bb-hi*16.0+0.5)*3; float w=aU.z, v=1.0-aU.z; vAo=aU.y;
  vec4 p=vec4(aP,1.0), n=vec4(aN,0.0);
  vec3 P=w*vec3(dot(uB[a],p),dot(uB[a+1],p),dot(uB[a+2],p))+v*vec3(dot(uB[b],p),dot(uB[b+1],p),dot(uB[b+2],p));
  vN=w*vec3(dot(uB[a],n),dot(uB[a+1],n),dot(uB[a+2],n))+v*vec3(dot(uB[b],n),dot(uB[b+1],n),dot(uB[b+2],n));
  vQ=aP; vV=uCam-P; vArm=aU.w; gl_Position=proj(P); }`;
const SKIN_FS = `precision mediump float;
uniform float uPart, uKeeper; uniform vec3 uShirt, uShorts, uSocks, uBoots, uSkin, uHair, uTrim; uniform sampler2D uTex;
varying vec3 vQ; varying vec3 vN; varying vec3 vV; varying float vArm; varying float vAo;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*4375.85); }
float oval(vec2 p, vec2 c, vec2 r){ return 1.0-smoothstep(0.75,1.15,length((p-c)/r)); }
void main(){
  vec3 q=vQ; float ax=abs(q.x); vec3 col=uSkin; float gloss=0.14, cloth=0.0, fold=0.0, skin=1.0;
  if(uPart<0.5){
    float s=dot(vec2(ax,q.y)-vec2(0.2,1.495), vec2(0.447,-0.894));
    if(vArm>0.5){
      if(uKeeper>0.5 ? s<0.55 : s<0.172){
        col=uShirt; cloth=1.0; fold=smoothstep(0.07,0.16,s);
        if(uKeeper>0.5 ? s>0.515 : s>0.146) col=uTrim;
        if(uKeeper>0.5 && s>0.27 && s<0.36) col=uShirt*0.55;
      } else if(uKeeper<0.5 && q.x<0.0 && s>0.512 && s<0.55){ col=uTrim; cloth=1.0; }
    } else if(q.y>0.972){ col=uShirt; cloth=1.0; fold=smoothstep(1.24,1.1,q.y);
      // Ton sur ton : rayures (tireur) ou chevrons (gardien), flancs plus sombres, liserés d'épaule.
      col*=1.0-0.11*step(0.5,fract(uKeeper>0.5 ? (q.y-ax*0.7)*15.0 : q.x*24.0+0.27));
      if(q.y<1.4 && ax>0.116+(q.y-1.2)*0.14) col=uShirt*0.62;
      if(q.y>1.49 && ax>0.096 && abs(q.z+0.006)<0.011) col=uTrim;
      if(q.y<0.987) col=uTrim;
      // Col rond, un peu échancré devant.
      float r=length(vec2(q.x,q.z+0.012)), dip=step(0.0,q.z)*max(0.0,0.05-ax)*0.5;
      if(r<0.1 && q.y>1.537-dip) col=uTrim;
      if(r<0.088 && q.y>1.551-dip){ col=uSkin; cloth=0.0; fold=0.0; }
      vec2 uv=vec2((q.x+0.11)/0.22, (1.47-q.y)/0.25);
      if(uKeeper>0.5){ uv.x=1.0-uv.x; }
      if((uKeeper>0.5 ? q.z>0.03 : q.z<-0.03) && uv.x>0.0 && uv.x<1.0 && uv.y>0.0 && uv.y<1.0){ vec4 t=texture2D(uTex,uv); col=mix(col,t.rgb,t.a); }
    }
    else if(q.y>0.638){ col=uShorts; cloth=1.0; fold=0.8*smoothstep(0.9,0.76,q.y); if(ax>0.165 && abs(q.z)<0.02) col=uTrim; if(q.y<0.667) col=uTrim; }
    else if(q.y>0.468){ col=uSkin; }
    else if(q.y>0.106){ col=uSocks; cloth=1.0; if(q.y>0.418 && q.y<0.44) col=uTrim; if(q.y>0.39 && q.y<0.404) col=uTrim; }
    else {
      col=uBoots; gloss=0.7; skin=0.0; float lx=abs(ax-0.115);
      vec3 accent=uKeeper>0.5 ? uTrim : uShirt;
      if(lx>0.024 && abs(q.y-0.052+(q.z-0.04)*0.2)<0.011 && q.z>-0.02 && q.z<0.12) col=accent;
      if(q.z<-0.058 && lx<0.02) col=accent;
      if(q.y>0.074 && q.z>0.008 && q.z<0.085 && lx<0.015) col=mix(col,vec3(0.08),step(0.5,fract(q.z*70.0)));
      if(q.y<0.021){ col=vec3(0.07,0.07,0.09); gloss=0.2; }
      else if(q.y<0.029) col=vec3(0.82);
    }
    if(col==uSkin) cloth=0.0; else skin=0.0;
    if(cloth>0.5) gloss=0.05;
  } else if(uPart<1.5){
    gloss=0.1;
    if(q.z>0.03){
      vec2 p=vec2(ax,q.y);
      col*=1.0-0.09*smoothstep(1.682,1.655,q.y)*step(0.55,h(floor(q*420.0)));
      vec3 eye=vec3(ax,q.y,q.z)-vec3(0.033,1.709,0.08);
      if(length(eye)<0.0138){ col=vec3(0.72,0.69,0.66); if(length(p-vec2(0.0325,1.7085))<0.0068) col=vec3(0.09,0.05,0.03); if(q.y>1.7132) col=uSkin*0.72; if(abs(q.y-1.7132)<0.0014) col=uSkin*0.3; gloss=0.4; }
      col=mix(col,uHair,0.85*oval(p,vec2(0.035,1.7305),vec2(0.022,0.0046)));
      col=mix(col,uSkin*vec3(0.84,0.6,0.58),oval(p,vec2(0.0,1.66),vec2(0.022,0.0085)));
      col=mix(col,uSkin*0.35,oval(p,vec2(0.0,1.66),vec2(0.02,0.0022)));
    }
    // Coupe courte dégradée : dense sur le dessus, fondue sur les tempes et la nuque.
    float line=(q.y-1.776+q.x*q.x*3.5)+max(0.0,0.07-q.z)*0.72;
    float dense=smoothstep(-0.01,0.03,line+(h(floor(q*230.0))-0.5)*0.012);
    if(!(ax>0.082 && q.y<1.738 && q.z>-0.035)){
      vec3 hair=uHair*(0.75+0.6*h(floor(q*300.0)));
      col=mix(col,hair,dense); gloss=mix(gloss,0.03,dense); skin=1.0-dense;
    }
    if(ax>0.088 && abs(q.y-1.706)<0.015 && q.z>-0.012 && q.z<0.016) col*=0.78;
  } else {
    if(uKeeper>0.5){
      col=vec3(0.93,0.95,0.92); gloss=0.3; skin=0.0;
      float s=dot(vec2(ax,q.y)-vec2(0.45,0.97), vec2(0.411,-0.912));
      if(s<-0.004) col=uTrim; else if(s<0.016) col=vec3(0.08); else if(s>0.034 && s<0.056) col=uTrim; else if(s>0.06 && q.z>0.012) col=vec3(0.72,0.76,0.7); else if(s>0.135) col=vec3(0.75,0.78,0.76);
    }
  }
  col*=1.0+cloth*(h(floor(q*190.0))-0.5)*0.08;
  vec3 n=normalize(vN), v=normalize(vV);
  if(fold>0.0){ float f=sin(q.y*78.0+3.2*sin(q.x*21.0+q.z*29.0)); n=normalize(n+vec3(0.22,0.8,0.0)*f*fold*0.1); }
  float ao=mix(1.0,vAo,(uPart>0.5 && uPart<1.5) ? 0.55 : 0.9);
  vec3 l1=normalize(vec3(-0.55,0.75,-0.6)), l2=normalize(vec3(0.75,0.45,0.1));
  float d1=max((dot(n,l1)+0.25)/1.25,0.0), d2=max(dot(n,l2),0.0);
  vec3 lit=col*((vec3(0.22,0.25,0.34)+vec3(0.1,0.15,0.08)*max(-n.y,0.0))*ao+(vec3(1.02,0.97,0.9)*d1+vec3(0.3,0.4,0.6)*d2)*(0.45+0.55*ao));
  lit+=col*vec3(0.16,0.035,0.0)*skin*(1.0-d1);
  float rim=pow(1.0-max(dot(n,v),0.0),3.0);
  lit+=vec3(0.45,0.65,1.0)*rim*(0.2+0.55*max(n.y+0.2,0.0))*ao;
  lit+=pow(max(dot(n,normalize(l1+v)),0.0),32.0)*gloss*ao;
  gl_FragColor=vec4(lit,1.0);
}`;

/** Une section d'un volume : centre, demi-largeur, demi-profondeur. */
export type Sec = [p: V, rx: number, rz: number];

export function createRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
  if (!gl) return null;
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    ["aP", "aN", "aU"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const u = (n: string) => { if (!cache.has(n)) cache.set(n, gl.getUniformLocation(p, n)); return cache.get(n)!; };
    return { p, u };
  };
  const mesh = program(MESH_VS, MESH_FS), ground = program(GROUND_VS, GROUND_FS), ball = program(BALL_VS, BALL_FS()), skin = program(SKIN_VS, SKIN_FS);
  const geos = new Map<object, [WebGLBuffer, WebGLBuffer, number]>();
  const dyn = gl.createBuffer()!, floor = gl.createBuffer()!, sphere = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, floor);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-30, 0, -5.9, 30, 0, -5.9, -30, 0, 22, 30, 0, -5.9, 30, 0, 22, -30, 0, 22]), gl.STATIC_DRAW);
  const sv: number[] = [];
  const sp = (i: number, j: number) => { const a = (i / 24) * Math.PI, b = (j / 32) * Math.PI * 2; return [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; };
  for (let i = 0; i < 24; i++) for (let j = 0; j < 32; j++) sv.push(...sp(i, j), ...sp(i + 1, j), ...sp(i, j + 1), ...sp(i, j + 1), ...sp(i + 1, j), ...sp(i + 1, j + 1));
  gl.bindBuffer(gl.ARRAY_BUFFER, sphere); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sv), gl.STATIC_DRAW);

  let cam: Cam;
  const setCam = (pr: { u: (n: string) => WebGLUniformLocation | null }) => { gl.uniform3fv(pr.u("uCam"), cam.pos); gl.uniform3f(pr.u("uLens"), cam.f, cam.cx, cam.hy); };
  const texture = (source: HTMLCanvasElement) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  /** Envoie des triangles (position, normale, uv) et les dessine. */
  const tris = (data: number[], rgba: number[], mode = 0, gloss = 0.08, tex?: WebGLTexture, prim: number = gl.TRIANGLES) => {
    gl.useProgram(mesh.p); setCam(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    for (const [i, size, off] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 32, off); }
    gl.uniform4f(mesh.u("uColor"), rgba[0]!, rgba[1]!, rgba[2]!, rgba[3] ?? 1);
    gl.uniform1f(mesh.u("uMode"), mode); gl.uniform1f(mesh.u("uGloss"), gloss);
    if (tex) gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.drawArrays(prim, 0, data.length / 8);
  };
  /** Volume lisse passant par des sections elliptiques (bras, jambes, buste…). `side` = axe gauche-droite. */
  const tube = (secs: Sec[], color: number[], side: V = [1, 0, 0], gloss = 0.08, seg = 14) => {
    const rings = secs.map(([p, rx, rz], i) => {
      const t = norm(sub(secs[Math.min(secs.length - 1, i + 1)]![0], secs[Math.max(0, i - 1)]![0]));
      let s = sub(side, mul(t, dot(side, t)));
      if (len(s) < 0.2) s = sub([0, 0, 1], mul(t, t[2]));
      s = norm(s);
      const f = cross(t, s);
      return Array.from({ length: seg + 1 }, (_, j) => {
        const a = (j / seg) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
        return [add(p, add(mul(s, c * rx), mul(f, n * rz))), norm(add(mul(s, c / (rx || 1e-3)), mul(f, n / (rz || 1e-3))))] as const;
      });
    });
    const d: number[] = [];
    const put = (v: readonly [V, V]) => d.push(...v[0], ...v[1], 0, 0);
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) {
      const a = rings[i]![j]!, b = rings[i + 1]![j]!, c = rings[i]![j + 1]!, e = rings[i + 1]![j + 1]!;
      put(a); put(b); put(c); put(c); put(b); put(e);
    }
    tris(d, color, 0, gloss);
  };

  return {
    gl, texture, tris, tube,
    begin(c: Cam, sky: V) {
      cam = c;
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clearColor(sky[0], sky[1], sky[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    },
    player(geo: { data: Float32Array; index: Uint16Array }, part: number, bones: Float32Array, look: Look, number: WebGLTexture) {
      let g = geos.get(geo);
      if (!g) {
        g = [gl.createBuffer()!, gl.createBuffer()!, geo.index.length];
        gl.bindBuffer(gl.ARRAY_BUFFER, g[0]); gl.bufferData(gl.ARRAY_BUFFER, geo.data, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g[1]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.index, gl.STATIC_DRAW);
        geos.set(geo, g);
      }
      gl.useProgram(skin.p); setCam(skin);
      gl.uniform4fv(skin.u("uB[0]"), bones);
      gl.uniform1f(skin.u("uPart"), part); gl.uniform1f(skin.u("uKeeper"), look.keeper ? 1 : 0);
      for (const [n, v] of [["uShirt", look.shirt], ["uShorts", look.shorts], ["uSocks", look.socks], ["uBoots", look.boots], ["uSkin", look.skin], ["uHair", look.hair], ["uTrim", look.trim]] as const) gl.uniform3fv(skin.u(n), v);
      gl.bindTexture(gl.TEXTURE_2D, number);
      gl.bindBuffer(gl.ARRAY_BUFFER, g[0]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g[1]);
      for (const [i, size, off] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, off); }
      gl.drawElements(gl.TRIANGLES, g[2], gl.UNSIGNED_SHORT, 0);
    },
    ground(shadows: number[]) {
      gl.useProgram(ground.p); setCam(ground);
      const s = new Float32Array(32); s.set(shadows.slice(0, 32));
      gl.uniform4fv(ground.u("uShadow[0]"), s);
      gl.bindBuffer(gl.ARRAY_BUFFER, floor); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    },
    ball(p: V, r: number, spin: number, yaw: number) {
      gl.useProgram(ball.p); setCam(ball);
      const c = Math.cos(spin), s = Math.sin(spin), cy = Math.cos(yaw), sy = Math.sin(yaw);
      gl.uniformMatrix3fv(ball.u("uRot"), false, [cy, 0, -sy, sy * s, c, cy * s, sy * c, -s, cy * c]);
      gl.uniform3fv(ball.u("uPos"), p); gl.uniform1f(ball.u("uR"), r);
      gl.bindBuffer(gl.ARRAY_BUFFER, sphere); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, sv.length / 3);
    },
    dispose() { for (const b of [dyn, floor, sphere]) gl.deleteBuffer(b); for (const pr of [mesh, ground, ball, skin]) gl.deleteProgram(pr.p); for (const [a, b] of geos.values()) { gl.deleteBuffer(a); gl.deleteBuffer(b); } },
  };
}
export type Renderer = NonNullable<ReturnType<typeof createRenderer>>;
