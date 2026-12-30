/* 부서진 배의 겉모습(2026-12-30) — 맞은 자리의 널판이 뜯겨 구멍이 나고(진짜로 뚫린다), 둘레가 그을리고, 부러진 널이 삐져나온다. 돛은 찢어진다.
   어디가 얼마나는 lib/seawreck 이 정한다. 여기는 그리기만 — 내 배(scene) · 다른 사람 배(others)가 같이 쓴다.
   오가는 배 · 다른 사람 배는 재질을 여럿이 나눠 쓴다(life.copyBoat). 그래서 다친 배만 제 재질로 갈아 끼우고, 고치면 도로 끼운다 — 셰이더 이름이 같아 새로 굽지 않는다. */
import * as T from "three";
import { Kit } from "./kit.ts";
import { WOUND_MAX, hurtOf, woundAngle, woundSize } from "../seawreck.ts";

type Shader = { uniforms: Record<string, T.IUniform>; vertexShader: string; fragmentShader: string };
/** 뱃전의 구멍(상처) + 선실 · 지붕의 구멍(체력이 95 · 62 · 34% 아래로 내려갈 때마다 하나 — 첫 것은 조금만 다쳐도 난다. 충돌은 거의 뱃머리로 나는데 배를 모는 화면은 뒤에서 보므로, 뱃머리 구멍만으로는 부서진 줄 모른다) */
const UPPER = [95, 62, 34], HOLES = WOUND_MAX + UPPER.length;
export type WreckU = { uWd: { value: T.Vector4[] }; uKeep: { value: T.Vector3[] }; uWn: { value: number }; uWy: { value: number }; uHurt: { value: number } };
export const wreckU = (): WreckU => ({ uWd: { value: Array.from({ length: HOLES }, () => new T.Vector4()) }, uKeep: { value: [new T.Vector3(), new T.Vector3()] }, uWn: { value: 0 }, uWy: { value: 0 }, uHurt: { value: 0 } });
/** 멀쩡한 배들이 같이 쓰는 값 — 늘 0 */
export const SOUND = wreckU();
/* ed: 0 at the middle of a hole, 1 at its edge. The edge follows the boards (vM.x runs along the grain, one step per board), so it breaks like planks and not like a circle. */
const HEAD = `uniform vec4 uWd[${HOLES}]; uniform vec3 uKeep[2]; uniform float uWn,uWy,uHurt;
float wreckEdge(vec3 p,vec3 g){ float ed=9.; for(int i=0;i<${HOLES};i++){ if(float(i)>=uWn) break; ed=min(ed,length(p-uWd[i].xyz)/max(uWd[i].w,.001)); }
 if(ed<4.){ float r=floor(g.y*5.)+floor(g.z*5.)*7.; float h=fract(sin(r*12.9898)*43758.5453); ed+=(h-.5)*.46+sin(g.x*9.+h*6.)*.06; } return ed; }
bool wreckKeep(vec3 p){ for(int i=0;i<2;i++){ vec3 q=p-uKeep[i]; if(dot(q.xz,q.xz)<.4&&q.y<.12&&q.y>-.9) return true; } return false; }`; /* the boards under the helm and the fishing spot stay: nobody stands on air */
const BODY = `
if(uWn>.5){ float we=wreckEdge(vWp,vM.xyz); if(we<1.&&vWp.y>uWy&&!wreckKeep(vWp)) discard; float kw=step(.5,vM.w)*step(vM.w,1.5); float n=texture2D(uMatter,vM.xy*.7).g;
 float raw=1.-smoothstep(1.,1.3+.25*n,we), burn=1.-smoothstep(1.05,2.5,we); vec3 inner=mix(vec3(.13,.12,.115),vec3(.66,.47,.27)*(.6+.7*n),max(kw,.35));
 diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.028,.025,.024),burn*(.62+.3*n)),inner,raw*.8); if(!gl_FrontFacing) diffuseColor.rgb*=mix(.2,1.,smoothstep(1.6,3.6,we)); mR=mix(mR,.95,burn); mM*=1.-burn; }
if(uHurt>.02){ float st=texture2D(uMatter,vM.xy*vec2(.13,.4)+vM.zz*.21).g; diffuseColor.rgb*=1.-.5*uHurt*smoothstep(.45,.75,st); }`;
/** 뱃몸 · 등불 재질에 — base 는 그 재질의 원래 덧손질 */
export const wrecked = (u: WreckU, base?: (s: Shader) => void) => (s: Shader) => {
  base?.(s); Object.assign(s.uniforms, u); const hook = "#include <roughnessmap_fragment>"; if (!s.fragmentShader.includes(hook)) throw new Error("wreck: hook");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", () => `#include <common>\n${HEAD}`).replace(hook, () => `${BODY}\n${hook}`);
};
/** 돛 — 배가 다칠수록 해지고 찢어진다 */
export const torn = (u: WreckU, base?: (s: Shader) => void) => (s: Shader) => {
  wrecked(u, base)(s); s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", () => "if(uHurt>.25){ float tr=texture2D(uMatter,vM.xy*vec2(.16,.31)+.37).g*.65+texture2D(uMatter,vM.xy*vec2(.5,.8)).g*.35; float cut=.24+.3*uHurt; if(tr<cut) discard; diffuseColor.rgb*=mix(.35,1.,smoothstep(cut,cut+.05,tr)); }\n#include <roughnessmap_fragment>");
};
/** 창유리 — 구멍 자리의 유리는 깨져 없다 */
export const shattered = (u: WreckU, m: T.MeshStandardMaterial): T.MeshStandardMaterial => {
  const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace("#include <common>", () => `#include <common>\n${HEAD}`).replace("#include <color_fragment>", () => "if(uWn>.5&&wreckEdge(vWp,vec3(0.))<1.1) discard;\n#include <color_fragment>"); }; return m;
};

/** 뱃전에서 본 배 — edge 는 뱃머리에서 잰 각 a 쪽 뱃전의 자리(배 안 좌표). skins 는 이 배만의 재질 한 벌을 새로 짓는다(원래 재질 → 새 재질) */
export type Hulk = { root: T.Object3D; len: number; beam: number; edge: (a: number, out: T.Vector3) => T.Vector3; chips: readonly [paint: number, raw: number]; /** 사람이 서는 두 자리(키 · 낚시) — 발밑 널은 남긴다 */ keep: readonly [T.Vector3, T.Vector3]; skins: (u: WreckU, was: T.Material) => T.Material | null };
const V = new T.Vector3(), N = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1), O = new T.Vector3(), H = new T.Quaternion(), RAY = new T.Raycaster();

export class Wreck {
  private u = wreckU(); private at = Array.from({ length: HOLES }, () => new T.Vector3()); private r = new Float32Array(HOLES); private hull = 0; private box: T.Box3 | null = null;
  private w = ""; private pct = 100; private n = 0; private own: { mesh: T.Mesh; was: T.Material; mine: T.Material }[] = []; private bits: T.Mesh | null = null; private h: Hulk;
  constructor(h: Hulk) { this.h = h; }
  get holes() { return this.n; }
  /** i 번째 구멍의 세계 자리(지난 프레임) */
  world(i: number, out: T.Vector3) { const q = this.u.uWd.value[i]; return out.set(q.x, q.y, q.z); }
  /** 상처와 체력(백분율)을 맞춘다 — 달라진 것이 없으면 아무 일도 안 한다 */
  set(w: string, pct: number) {
    if (w === this.w && pct === this.pct) return; const re = w !== this.w || Math.floor(pct / 12) !== Math.floor(this.pct / 12); this.w = w; this.pct = pct; const h = this.h, hurt = hurtOf(pct);
    if (hurt <= 0) { this.free(); return; } if (!this.own.length) this.take();
    const base = Math.max(0.55, Math.min(2.7, h.beam * 0.36)); for (let i = 0; i < w.length; i++) { h.edge(woundAngle(w, i), this.at[i]); this.r[i] = base * woundSize(w, i, pct); }
    this.n = this.hull = w.length; if (re) this.top(w, base); for (let i = 0; i < UPPER.length; i++) { if (pct > UPPER[i] || !this.has[i]) continue; this.at[this.n].copy(this.up[i]); this.r[this.n] = Math.min(1.8, base * (0.56 + 0.55 * hurt)); this.n++; }
    this.u.uWn.value = this.n; this.u.uHurt.value = hurt; if (re) this.splinter();
  }
  private up = UPPER.map(() => new T.Vector3()); private has = UPPER.map(() => false);
  /** 선실 · 지붕의 구멍 자리 — 상처가 난 쪽 꽁무니에서 앞으로 쏘아 처음 닿는 벽. 맞을 것이 없는 배(뗏목)는 없다. 상처가 바뀔 때만 잰다 */
  private top(w: string, base: number) {
    const root = this.h.root, meshes: T.Mesh[] = []; for (const o of this.own) if (o.was.name === "boat" && o.mesh.parent === root) meshes.push(o.mesh);
    if (!this.box) { this.box = new T.Box3(); for (const m of meshes) { m.geometry.computeBoundingBox(); this.box.union(m.geometry.boundingBox!); } }
    root.updateWorldMatrix(true, true); /* 부품까지 — 막 올린 배는 부품의 좌표가 아직 옛것이라 벽을 못 찾는다 */ const edge = this.h.edge(Math.PI, V).y / 0.9, high = Math.min((this.box.max.y - edge) * 0.55, 1.3 + this.h.len * 0.12), inv = M.copy(root.matrixWorld).invert();
    for (let i = 0; i < UPPER.length; i++) {
      this.has[i] = false; if (high < 0.5) continue; const sd = w.length && Math.sin(woundAngle(w, i % w.length)) < -1e-6 ? -1 : 1, z = sd * [0.62, -0.42, 0.12][i] * this.h.beam * 0.5;
      /* 꽁무니 쪽에서 앞으로 쏜다 — 배를 모는 화면은 뒤에서 본다. 그 높이에 벽이 없거나 앞서 난 구멍과 겹치면 다음 높이 */
      for (const k of [[0.7, 0.45, 0.25], [0.35, 0.6, 0.2], [0.92, 0.75, 0.5]][i]) {
        RAY.ray.origin.copy(N.set(-this.h.len, edge + high * k, z)).applyMatrix4(root.matrixWorld); RAY.ray.direction.copy(Z.set(1, 0, 0)).transformDirection(root.matrixWorld); RAY.far = this.h.len * 1.4;
        const hit = RAY.intersectObjects(meshes, false)[0]; if (!hit) continue; V.copy(hit.point).applyMatrix4(inv); let near = false; for (let q = 0; q < i; q++) if (this.has[q] && this.up[q].distanceTo(V) < base * 0.8) near = true; if (near) continue; this.up[i].copy(V); this.has[i] = true; break;
      }
    }
  }
  /** 배를 놓은 뒤 프레임마다 — 구멍의 세계 좌표 */
  place() {
    if (!this.own.length) return; const root = this.h.root; root.updateWorldMatrix(true, false); const e = root.matrixWorld.elements; this.u.uWy.value = e[13] + 0.07; for (let i = 0; i < 2; i++) this.u.uKeep.value[i].copy(this.h.keep[i]).applyMatrix4(root.matrixWorld);
    for (let i = 0; i < this.n; i++) { V.copy(this.at[i]).applyMatrix4(root.matrixWorld); this.u.uWd.value[i].set(V.x, V.y, V.z, this.r[i]); }
    for (const o of this.own) { const a = o.mine as T.MeshStandardMaterial, b = o.was as T.MeshStandardMaterial; if (a.emissiveIntensity !== undefined) a.emissiveIntensity = b.emissiveIntensity; }
  }
  private take() {
    const seen = new Map<T.Material, T.Material | null>();
    this.h.root.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || Array.isArray(m.material)) return; const was = m.material as T.Material; let mine = seen.get(was); if (mine === undefined) { mine = this.h.skins(this.u, was); seen.set(was, mine); } if (mine) { this.own.push({ mesh: m, was, mine }); m.material = mine; } });
  }
  /** 고쳤다 · 배를 돌려준다 — 원래 재질로 */
  free() {
    this.w = ""; this.pct = 100; this.n = this.hull = 0; this.u.uWn.value = 0; this.u.uHurt.value = 0; const gone = new Set<T.Material>(); for (const o of this.own) { o.mesh.material = o.was; gone.add(o.mine); } for (const m of gone) m.dispose(); this.own = []; this.clear();
  }
  private clear() { if (!this.bits) return; this.bits.parent?.remove(this.bits); this.bits.geometry.dispose(); this.bits = null; }
  /** 부러진 널 — 구멍 둘레에서 안쪽 · 바깥으로 삐져나온다. 상처가 바뀔 때만 새로 짠다 */
  private splinter() {
    this.clear(); if (!this.hull) return; const k = new Kit(), [paint, raw] = this.h.chips; let nth = 1; const rnd = () => { nth = (nth * 16807) % 2147483647; return nth / 2147483647; }; // 상처마다 같은 모양 — 두 화면이 같다
    for (let i = 0; i < this.hull; i++) {
      const a = woundAngle(this.w, i), R = this.r[i], p = this.at[i]; nth = 7919 * (this.w.charCodeAt(i) + 1); rnd(); N.set(Math.cos(a), 0, Math.sin(a)); X.crossVectors(Y, N).normalize();
      for (let j = 0; j < 9; j++) {
        const t = Math.PI * (0.97 + (j / 8) * 1.06) + (rnd() - 0.5) * 0.2, /* 뱃전 아래쪽 반 바퀴 — 위에는 널이 붙을 데가 없다 */ up = Math.sin(t), along = Math.cos(t), L = R * (0.5 + rnd() * 0.6), wide = R * (0.13 + rnd() * 0.1), thick = Math.max(0.03, R * 0.05);
        V.copy(p).addScaledVector(X, along * R * 0.86).addScaledVector(Y, up * R * 0.72).addScaledVector(N, (rnd() - 0.35) * R * 0.3); if (V.y < 0.12) continue;
        // 널은 결(배 길이)을 따라 눕되 끝이 구멍 쪽 · 바깥으로 꺾인다
        Z.copy(X).multiplyScalar(along < 0 ? 1 : -1).addScaledVector(N, 0.25 + rnd() * 0.75).addScaledVector(Y, (rnd() - 0.4) * 0.9).normalize(); M.lookAt(O, Z, Y); Q.setFromRotationMatrix(M).multiply(H.setFromEuler(E.set(0, Math.PI / 2, (rnd() - 0.5) * 0.8)));
        k.as("wood").add(new T.BoxGeometry(L, thick, wide), j % 3 === 0 ? paint : raw, new T.Matrix4().compose(V, Q, ONE));
      }
    }
    if (k.empty()) return; const skin = this.own.find((o) => o.was.name === "boat")?.was; if (!skin) return; // 원래 재질 — 제 구멍에 제가 지워지지 않게
    this.bits = k.mesh(skin); this.bits.name = "splinters"; this.bits.castShadow = false; this.h.root.add(this.bits);
  }
}
