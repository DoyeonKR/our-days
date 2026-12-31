/** 먼 땅(2026-12-31) — 수평선 너머에 겹겹이 선 산줄기. 예전엔 섬 뒤가 비어 있어 어느 쪽을 봐도 같은 바다였다.
 *  방위마다 다른 땅이다: 북쪽은 우리 산의 능선, 남쪽은 설산, 남동쪽은 케이프의 바위산, 서쪽은 방패 화산, 동쪽은 해가 뜨는 열린 바다.
 *  닿을 수 없는 배경이라 부딪침 · 물 깊이 · 지도와는 상관없고, 방위만의 함수라 모든 폰이 같은 산을 본다. 하늘을 칠한 뒤에 그 위에 그린다 */
import * as T from "three";
import { fbm } from "../voyage.ts";
import { SKY_GLSL } from "./sky.ts";

const TAU = Math.PI * 2;
export type FarKind = "korea" | "cape" | "ice" | "volcano";
/** c 가운데 방위(0 = 동쪽 +x · π/2 = 남쪽 +z) · w 다 솟은 반폭 · e 낮아지는 폭 · top 맨 뒤 봉우리 높이(m) */
export const FAR_LANDS: readonly { key: FarKind; c: number; w: number; e: number; top: number }[] = [
  { key: "korea", c: -1.75, w: 1.0, e: 0.34, top: 980 },
  { key: "cape", c: 0.78, w: 0.24, e: 0.2, top: 760 },
  { key: "ice", c: 1.73, w: 0.3, e: 0.2, top: 1250 },
  { key: "volcano", c: 2.95, w: 0.2, e: 0.18, top: 820 },
];
/** 앞에서 뒤로 네 줄 — r 거리 · h 높이 몫 · air 공기에 잠긴 정도 */
export const FAR_RANGES: readonly { r: number; h: number; air: number }[] = [
  { r: 3300, h: 0.27, air: 0.2 }, { r: 3900, h: 0.47, air: 0.36 }, { r: 4700, h: 0.73, air: 0.5 }, { r: 5700, h: 1, air: 0.63 },
];
/** 배를 따라 움직이는 몫 — 다가가면 조금 커지지만 닿지는 않는다 */
export const FAR_FOLLOW = 0.45;
const wrap = (a: number) => a - TAU * Math.round(a / TAU), ss = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 그 방위의 땅과 솟은 정도(0 = 열린 바다) */
export function farLandAt(az: number): { key: FarKind; k: number; top: number } | null {
  for (const l of FAR_LANDS) { const d = Math.abs(wrap(az - l.c)); if (d < l.w + l.e) return { key: l.key, k: 1 - ss(l.w, l.w + l.e, d), top: l.top }; }
  return null;
}
const ridge = (x: number, y: number, seed: number, oct: number) => 1 - Math.abs(2 * Math.min(1, fbm(x, y, seed, oct) * 1.07) - 1);
/** 능선 높이(m) — 방위 · 줄 */
export function farCrest(az: number, row: number): number {
  const l = farLandAt(az); if (!l || l.k <= 0) return 0;
  const R = FAR_RANGES[row], f = 5.2 + row * 0.7, x = Math.cos(az) * f, y = Math.sin(az) * f, seed = 311 + row * 17;
  const big = fbm(x + 40, y + 40, seed, 3) * 1.1, q = l.key === "ice" ? 1.25 : l.key === "korea" ? 2.1 : 3.1, fine = ridge(x * q + 9, y * q + 9, seed + 3, 4);
  let h: number;
  if (l.key === "korea") h = 0.34 + 0.56 * ss(0.28, 0.8, big) + 0.24 * (fine - 0.5);
  else if (l.key === "ice") h = 0.24 + 0.44 * ss(0.25, 0.8, big) + 0.42 * Math.pow(fine, 1.5);
  else if (l.key === "cape") { const m = 0.32 + 0.9 * ss(0.3, 0.72, big) + 0.14 * (fine - 0.5); h = m > 0.8 ? 0.8 + (m - 0.8) * 0.18 : m; }
  else {
    h = 0.05 + 0.05 * fine; const cone = (c: number, w: number, top: number, at: number) => { if (at !== row) return; const d = Math.abs(wrap(az - c)) / w; if (d < 1) h = Math.max(h, top * (Math.pow(1 - d, 1.25) - (d < 0.07 ? (0.07 - d) * 0.9 : 0))); };
    cone(2.8, 0.17, 0.95, 2); cone(3.03, 0.15, 0.8, 3); cone(2.93, 0.13, 0.85, 1); cone(3.17, 0.1, 0.75, 2);
  }
  return Math.max(0, h) * l.top * R.h * l.k;
}
const TINT: Record<FarKind, { low: number[]; high: number[]; rock: number[] }> = {
  korea: { low: [0.045, 0.1, 0.045], high: [0.075, 0.12, 0.07], rock: [0.24, 0.23, 0.21] },
  cape: { low: [0.075, 0.1, 0.035], high: [0.13, 0.12, 0.065], rock: [0.23, 0.18, 0.14] },
  ice: { low: [0.16, 0.17, 0.2], high: [0.6, 0.65, 0.72], rock: [0.1, 0.1, 0.115] },
  volcano: { low: [0.06, 0.12, 0.05], high: [0.12, 0.11, 0.09], rock: [0.1, 0.09, 0.085] },
};
/** 산 하나의 앞 비탈을 몇 층으로 — 0 은 물가, 끝은 능선 */
const STEPS = [0, 0.12, 0.25, 0.38, 0.51, 0.64, 0.77, 0.89, 1];
export const FAR_SECTORS = 8;
/** 한 줄의 한 조각(방위 1/8) — 능선부터 물가로 쌓는다. 깊이를 안 쓰므로 뒤 줄을 모든 방위에서 먼저 그려야 한다(조각마다 네 줄을 몰아 그렸더니 옆 조각의 뒷산이 앞산을 덮어 세로로 찢어져 보였다). 땅이 없으면 null */
export function farSector(row: number, i: number, around: number): { pos: Float32Array; nor: Float32Array; col: Float32Array; aux: Float32Array; idx: number[] } | null {
  const n = Math.round(around / FAR_SECTORS), a0 = (i / FAR_SECTORS) * TAU, da = TAU / FAR_SECTORS / n, M = STEPS.length, W = n + 3; /* 양옆 한 칸씩 더 — 조각 이음매의 법선 */
  const pos: number[] = [], nor: number[] = [], col: number[] = [], aux: number[] = [], idx: number[] = [], P = new Float32Array(W * M * 3);
  {
    const R = FAR_RANGES[row], C = Array.from({ length: W }, (_, j) => farCrest(a0 + (j - 1) * da, row)); if (Math.max(...C) < 6) return null;
    for (let j = 0; j < W; j++) {
      const a = a0 + (j - 1) * da, l = farLandAt(a), sharp = l?.key === "ice" ? 0.42 : l?.key === "volcano" ? 0.12 : l?.key === "cape" ? 0.5 : 0.34, bend = (fbm(a * R.r / 520 + 3, row * 3, 91, 2) - 0.5) * 5;
      for (let m = 0; m < M; m++) {
        const t = STEPS[m], u = a * R.r / (l?.key === "ice" ? 430 : 360), gul = ridge(u + t * bend, t * 1.9 + row * 5, 77 + row, 4), mid = 4 * t * (1 - t);
        const y = C[j] * Math.max(0, Math.pow(t, l?.key === "cape" ? 1.7 : 1.12) + mid * sharp * (gul - 0.62)) - (m === 0 ? 10 : 0), r = R.r + (t * 1.5 + mid * (0.5 - gul) * 0.5) * (C[j] + 40), o = (j * M + m) * 3;
        P[o] = Math.cos(a) * r; P[o + 1] = y; P[o + 2] = Math.sin(a) * r;
      }
    }
    const base = pos.length / 3;
    for (let j = 1; j < W - 1; j++) {
      const a = a0 + (j - 1) * da, l = farLandAt(a), tint = TINT[l?.key ?? "korea"];
      for (let m = 0; m < M; m++) {
        const o = (j * M + m) * 3, L = ((j - 1) * M + m) * 3, Q = ((j + 1) * M + m) * 3, D = (j * M + Math.max(0, m - 1)) * 3, U = (j * M + Math.min(M - 1, m + 1)) * 3;
        const ax = P[Q] - P[L], ay = P[Q + 1] - P[L + 1], az = P[Q + 2] - P[L + 2], bx = P[U] - P[D], by = P[U + 1] - P[D + 1], bz = P[U + 2] - P[D + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = Math.hypot(nx, ny, nz) || 1, s = ny < 0 ? -1 / q : 1 / q; nx *= s; ny *= s; nz *= s;
        pos.push(P[o], P[o + 1], P[o + 2]); nor.push(nx, ny, nz);
        const t = STEPS[m], steep = 1 - (l?.key === "ice" ? ss(0.7, 0.9, ny) : ss(0.42, 0.78, ny)), wild = fbm(a * R.r / 160, t * 3 + row, 5 + row, 3) * 1.07;
        const up = l?.key === "ice" ? ss(0.12, 0.42, P[o + 1] / l.top / R.h + (wild - 0.5) * 0.35) : ss(0.3, 0.9, t + (wild - 0.5) * 0.5), rock = steep * (l?.key === "korea" ? 0.45 * ss(0.5, 1, t) : l?.key === "ice" ? 0.95 * ss(0.2, 0.5, wild) : 0.75);
        for (let c = 0; c < 3; c++) { const g = tint.low[c] + (tint.high[c] - tint.low[c]) * up; col.push((g + (tint.rock[c] - g) * rock) * (0.8 + 0.4 * wild)); }
        aux.push(a * R.r / 100, R.air, l?.key === "ice" || l?.key === "volcano" ? 0 : row === 0 ? 1 : 0);
      }
    }
    for (let m = M - 2; m >= 0; m--) for (let j = 0; j < n; j++) { if (C[j + 1] < 1 && C[j + 2] < 1) continue; /* 땅이 없는 방위 */ const q = base + j * M + m, w = q + M; idx.push(q, q + 1, w, w, q + 1, w + 1); }
  }
  return idx.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), col: new Float32Array(col), aux: new Float32Array(aux), idx } : null;
}
/** sky = 하늘의 값 그대로(시각 · 날씨 · 해가 바뀌면 산도 같이 바뀐다) */
export function makeFarLand(sky: Record<string, T.IUniform>, low: boolean) {
  const mat = new T.ShaderMaterial({ uniforms: sky, side: T.DoubleSide, depthWrite: false, fog: false,
    vertexShader: `attribute vec3 aCol,aAux; varying vec3 vP,vN,vC,vA; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normal; vC=aCol; vA=aAux; vec4 q=projectionMatrix*viewMatrix*w; q.z=q.w*.99999; gl_Position=q; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vP,vN,vC,vA; ${SKY_GLSL}
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
void main(){ if(vP.y<0.) discard; vec3 V=normalize(vP-cameraPosition); vec3 n=normalize(vN);
 vec2 q=vec2(vA.x,vP.y*.018); q=vec2(q.x+q.y*.45,q.y-q.x*.2); float tex=clamp((vn(q*.9)*.34+vn(q*2.7+7.)*.36+vn(q*7.3+3.)*.3-.5)*1.9+.5,0.,1.);
 float rain=smoothstep(.5,.95,uCover),dif=max(dot(n,uDir),0.); vec3 amb=mix(uMid,uTop,.4);
 vec3 c=vC*(.62+.76*tex)*(uSun*dif*2.9*(1.-uNight*.8)*(1.-rain*.85)+amb*(.5+.5*n.y)*1.1);
 // air: the farther range and the foot of each range sink into the haze
 float air=mix(vA.y,1.,rain*.72); float foot=exp(-vP.y/(14.+vA.y*70.)); air+=(1.-air)*foot*(.5+.25*tex);
 vec3 H=mix(uMid,skyBase(normalize(vec3(V.x,.05+V.y,V.z))),.62); c=mix(c,H,min(air,.97));
 // a few windows along the shore at night
 if(uNight>.6&&vA.z>.5){ vec2 w=vec2(vA.x*3.7,vP.y/9.),i=floor(w),f=fract(w)-.5; float r=h1(i); c+=vec3(1.,.62,.26)*step(.8,r)*smoothstep(3.4,.8,length(f*vec2(27.,9.)))*smoothstep(40.,8.,vP.y)*(uNight-.6)*1.5*(1.-rain*.7); }
 gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const root = new T.Group();
  for (let row = FAR_RANGES.length - 1; row >= 0; row--) for (let i = 0; i < FAR_SECTORS; i++) {
    const s = farSector(row, i, low ? 640 : 960); if (!s) continue;
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(s.pos, 3)); g.setAttribute("normal", new T.BufferAttribute(s.nor, 3)); g.setAttribute("aCol", new T.BufferAttribute(s.col, 3)); g.setAttribute("aAux", new T.BufferAttribute(s.aux, 3)); g.setIndex(s.idx);
    g.computeBoundingSphere(); g.boundingSphere!.radius = Math.max(g.boundingSphere!.radius, FAR_RANGES[row].r - 2900); /* 카메라가 보는 끝(4200m)보다 멀어도 걸러지지 않게 */
    const m = new T.Mesh(g, mat); m.renderOrder = 8 + (FAR_RANGES.length - 1 - row) * 0.1; m.matrixAutoUpdate = false; root.add(m);
  }
  return {
    root,
    step(x: number, z: number) { root.position.set(x * FAR_FOLLOW, 0, z * FAR_FOLLOW); root.updateMatrixWorld(true); },
    dispose() { for (const m of root.children) (m as T.Mesh).geometry.dispose(); mat.dispose(); },
  };
}
