/** 물살을 화면에 잇는 자리(2026-12-16) — flow.ts 가 계산한 '물풀의 기움'을 작은 입체 그림(3D 텍스처 24 × 9 × 10)으로 올리고, 물풀 재질이 제 자리의 값을 읽는다.
 *  그루마다 uniform 을 주지 않는 까닭: 같은 물풀은 재질 · 형상을 나눠 쓰고 셋부터는 한 묶음으로 그린다(scene 의 batches) — 자리로 읽으면 묶음이든 하나든 같은 식이다.
 *  여기에 가까이 지나가는 물고기 여섯의 몸통(선분 + 굵기)을 따로 넘겨, 잎이 그 몸에 밀려 갈라졌다 돌아온다(물 칸은 한 칸이 커서 작은 물고기가 잎을 헤치는 것까지는 못 본다).
 *  수조 하나만 돈다(WATER_LIGHT 와 같다). 상점 미리보기 · 물 계산이 없는 곳은 aquaOcean 0 — 예전 식(시각만의 흔들림)으로 그린다. 셰이더 원문은 ASCII 만. */
import * as T from "three";
import { FLOW_CELLS, FLOW_NX, FLOW_NY, FLOW_NZ, type Flow } from "./flow.ts";

export const PUSHERS = 6;
/** 물살이 물풀 끝을 미는 폭 — 기움 1 이면 그루 높이의 이만큼 */
export const FLEX = 0.62;
const blank = () => { const t = new T.Data3DTexture(new Uint16Array(4), 1, 1, 1); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.needsUpdate = true; return t; };
export const OCEAN = {
  aquaOcean: { value: 0 },
  aquaFlowTex: { value: null as T.Data3DTexture | null },
  aquaFlowMin: { value: new T.Vector3() },
  aquaFlowInv: { value: new T.Vector3(1, 1, 1) },
  aquaPushA: { value: Array.from({ length: PUSHERS }, () => new T.Vector4(0, -999, 0, 0)) },
  aquaPushB: { value: Array.from({ length: PUSHERS }, () => new T.Vector3(0, -999, 0)) },
};
let empty: T.Data3DTexture | null = null;
export function bindOcean(uniforms: Record<string, T.IUniform>): void {
  if (!OCEAN.aquaFlowTex.value) OCEAN.aquaFlowTex.value = empty ??= blank();
  for (const [k, v] of Object.entries(OCEAN)) uniforms[k] = v;
}

/** 정점 셰이더 — p(월드) 자리에서 물풀이 밀리는 쪽(월드 x,z · 그루 높이에 곱할 몫). u 는 뿌리 0 ~ 끝 1 */
export const OCEAN_VERTEX = `uniform float aquaOcean;uniform highp sampler3D aquaFlowTex;uniform vec3 aquaFlowMin;uniform vec3 aquaFlowInv;uniform vec4 aquaPushA[${PUSHERS}];uniform vec3 aquaPushB[${PUSHERS}];
vec3 aquaTilt(vec3 p){vec4 f=textureLod(aquaFlowTex,clamp((p-aquaFlowMin)*aquaFlowInv,0.,1.),0.);return f.xyz;}
vec3 aquaPart(vec3 p,float u){vec3 o=vec3(0.);for(int i=0;i<${PUSHERS};i++){vec4 a=aquaPushA[i];if(a.w<=0.)continue;vec3 ab=aquaPushB[i]-a.xyz;float k=clamp(dot(p-a.xyz,ab)/max(dot(ab,ab),1e-4),0.,1.);vec3 d=p-(a.xyz+ab*k);float l=length(d);if(l<a.w){vec2 h=d.xz;float hl=max(length(h),1e-3);float m=(a.w-l)*smoothstep(0.,.35,u);o.xz+=h/hl*m;o.y+=sign(d.y)*m*.25;}}return o;}`;

export type Ocean = { upload: () => void; dispose: () => void };
/** 물 계산 하나를 화면에 건다 — 이후 upload() 를 부를 때마다 기움을 올린다 */
export function openOcean(flow: Flow): Ocean {
  const data = new Uint16Array(FLOW_CELLS * 4), tex = new T.Data3DTexture(data, FLOW_NX, FLOW_NY, FLOW_NZ), half = T.DataUtils.toHalfFloat;
  tex.format = T.RGBAFormat; tex.type = T.HalfFloatType; tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1;
  tex.wrapS = tex.wrapT = tex.wrapR = T.ClampToEdgeWrapping; tex.name = "aqua-flow"; tex.needsUpdate = true;
  const b = flow.box;
  OCEAN.aquaFlowTex.value = tex; OCEAN.aquaFlowMin.value.set(-b.halfX, b.floor, -b.halfZ);
  OCEAN.aquaFlowInv.value.set(1 / (2 * b.halfX), 1 / (b.top - b.floor), 1 / (2 * b.halfZ)); OCEAN.aquaOcean.value = 1;
  return {
    upload() {
      const { tiltX, tiltZ, u, w } = flow;
      for (let q = 0; q < FLOW_CELLS; q++) { data[q * 4] = half(tiltX[q]); data[q * 4 + 1] = half(tiltZ[q]); data[q * 4 + 2] = half(Math.min(2, Math.hypot(u[q], w[q]))); }
      tex.needsUpdate = true;
    },
    dispose() {
      tex.dispose(); if (OCEAN.aquaFlowTex.value === tex) { OCEAN.aquaFlowTex.value = empty ??= blank(); OCEAN.aquaOcean.value = 0; }
      for (const v of OCEAN.aquaPushA.value) v.set(0, -999, 0, 0);
    },
  };
}

/** 물풀 가까이를 지나는 몸 여섯을 고른다 — spots 는 물풀 자리(x,y,z,r) 묶음. 할당 없음 */
const best = new Float64Array(PUSHERS), who = new Int32Array(PUSHERS);
export function pickPushers(spots: ArrayLike<number>, spotCount: number, positions: ArrayLike<number>, heading: ArrayLike<number>, lengths: ArrayLike<number>, count: number): number {
  best.fill(Infinity); who.fill(-1);
  if (spotCount) for (let f = 0; f < count; f++) {
    const x = positions[f * 3], y = positions[f * 3 + 1], z = positions[f * 3 + 2], L = lengths[f]; let d = Infinity;
    for (let s = 0; s < spotCount; s++) {
      const dx = x - spots[s * 5], dz = z - spots[s * 5 + 2], lo = spots[s * 5 + 1], hi = lo + spots[s * 5 + 3], dy = y < lo ? lo - y : y > hi ? y - hi : 0;
      d = Math.min(d, Math.sqrt(dx * dx + dy * dy + dz * dz) - spots[s * 5 + 4] - L * 0.6);
    }
    if (d > 0.6) continue;
    let at = -1; for (let k = 0; k < PUSHERS; k++) if (best[k] > d && (at < 0 || best[k] > best[at])) at = k;
    if (at >= 0) { best[at] = d; who[at] = f; }
  }
  let n = 0;
  for (let k = 0; k < PUSHERS; k++) {
    const f = who[k], a = OCEAN.aquaPushA.value[k], b = OCEAN.aquaPushB.value[k];
    if (f < 0) { a.set(0, -999, 0, 0); continue; }
    n++; const L = lengths[f], hx = heading[f * 3] * L * 0.36, hy = heading[f * 3 + 1] * L * 0.36, hz = heading[f * 3 + 2] * L * 0.36, x = positions[f * 3], y = positions[f * 3 + 1], z = positions[f * 3 + 2];
    // 멀리서 다가올 땐 0 에서 커진다 — 목록에 들고 나는 순간 잎이 튀지 않게
    const near = Math.min(1, Math.max(0, (0.6 - best[k]) / 0.6));
    a.set(x + hx, y + hy, z + hz, (0.16 * L + 0.16) * near); b.set(x - hx, y - hy, z - hz);
  }
  return n;
}
