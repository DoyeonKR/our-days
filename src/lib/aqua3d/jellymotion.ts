/** 해파리 넷(보름달물해파리 · 어린 것 · 에피라 · 달빛 해파리)의 움직임(2026-12-05) — 예전엔 갓을 통째로 크기만 바꾸고(꼭대기까지 같이 줄었다) 입팔은 한 꼬리처럼 흔들렸다.
 *   · 갓 — 꼭대기는 그대로 두고 둘레 여덟 칸이 안으로 접힌다. 가장자리는 한 박자 늦다: 오므릴 땐 바깥으로 끌리고 다 오므리면 안으로 말린다.
 *   · 입팔 · 긴 촉수 — 사슬마다 위에서 아래로 늦게 따라온다. 오므려 솟을 땐 모여 늘어지고, 펴며 내려앉을 땐 퍼진다. 옆으로 흘러가면 뒤로 끌린다.
 *   · 몸 — 가는 쪽으로 갓을 조금 기울이고 아주 천천히 돈다. 새끼 에피라는 여덟 팔로 물을 짚듯 톡톡 튄다.
 *  갓 박자는 길(habits.jetAt — pose.pulse 1 펴짐 ~ -1 오므림)이 준다. 뼈 이름은 design/aqua3d-review/galapagos/sculpt/jelly-build.mjs. 모델은 갓 꼭대기가 +x */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, hasBones, lerp, Pace } from "./rigpose.ts";
import { WATER_LIGHT } from "./waterlight.ts";

export const isJellyRig = (inner: T.Object3D) => hasBones(inner, ["rim_0", "lap_7"]);
const X = new T.Vector3(1, 0, 0);

/** 얇은 젤리 — 비스듬히 볼수록 두꺼워 보이게(가장자리가 밝고 덜 비친다). 재질마다 한 번. 셰이더 원문은 ASCII 만 */
export function jellyGlass(root: T.Object3D): void {
  root.traverse((o) => {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!(m instanceof T.MeshStandardMaterial) || m.userData.jellyGlass) continue;
      m.userData.jellyGlass = true;
      const prev = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m);
      m.onBeforeCompile = (shader, r) => {
        prev?.call(m, shader, r);
        shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          {
            float jEdge = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), 2.2 );
            diffuseColor.a = mix( diffuseColor.a, 0.85, jEdge * 0.5 );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.93, 1.0 ), jEdge * 0.22 );
          }`);
      };
      m.customProgramCacheKey = () => (key ? key() : "") + "|jellyGlass1";
      m.needsUpdate = true;
    }
  });
}

type Ring = { rim: T.Object3D; lap: T.Object3D; axis: T.Vector3; p: number };
type Chain = { b: T.Object3D[]; er: T.Vector3; et: T.Vector3; lag: number[]; seed: number; tent: boolean };

export function jellyMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const root = inner.getObjectByName("spine_0")!, rings: Ring[] = [], chains: Chain[] = [];
  for (let k = 0; k < 8; k++) { const p = (k / 8) * Math.PI * 2; rings.push({ rim: inner.getObjectByName(`rim_${k}`)!, lap: inner.getObjectByName(`lap_${k}`)!, axis: new T.Vector3(0, -Math.sin(p), Math.cos(p)), p }); }
  for (const [kind, n] of [["arm", 4], ["tent", 8]] as const) for (let k = 0; k < n; k++) {
    const b: T.Object3D[] = []; for (let j = 1; ; j++) { const o = inner.getObjectByName(`${kind}_${k}_${j}`); if (!o) break; b.push(o); }
    if (b.length) { const p = (k / n) * Math.PI * 2; chains.push({ b, er: new T.Vector3(0, Math.cos(p), Math.sin(p)), et: new T.Vector3(0, -Math.sin(p), Math.cos(p)), lag: b.map(() => 0), seed: k * 2.39 + (kind === "tent" ? 1.1 : 0), tent: kind === "tent" }); }
  }
  const baby = !chains.length, ph = (inner.id % 89) * 0.53, q = new T.Quaternion(), q2 = new T.Quaternion(), iq = new T.Quaternion(), at = new T.Vector3(), last = new T.Vector3(), v = new T.Vector3(), vel = new T.Vector3(), sc = new T.Vector3(), ax = new T.Vector3();
  let seen = false, lastT = NaN, r1 = 0, r2 = 0, r3 = 0;
  return (time, effort, pose) => {
    const now = WATER_LIGHT.aquaTime.value || time, dt = clampN(pose?.dt ?? (Number.isFinite(lastT) ? now - lastT : 0), 0, 0.1), clk = now + ph; lastT = now;
    const ex = (tau: number) => (dt > 0 ? 1 - Math.exp(-dt / tau) : 0), first = !seen;
    // 실제로 흘러간 쪽(몸길이/초) — 몸 좌표로
    inner.updateWorldMatrix(true, false); at.setFromMatrixPosition(inner.matrixWorld); sc.setFromMatrixScale(inner.matrixWorld);
    if (seen && dt > 1e-4) { v.copy(at).sub(last).multiplyScalar(1 / (2 * sc.x * dt)); if (v.length() < 4) { inner.getWorldQuaternion(iq).invert(); v.applyQuaternion(iq); vel.lerp(v, ex(0.6)); } } last.copy(at); seen = true;
    const side = Math.hypot(vel.y, vel.z);

    /* 갓 — 둘레가 접힌다. 가장자리(lap)는 늦게 따라와 말린다 */
    const want = clamp01((1 - clampN(pose?.pulse ?? Math.sin(time * Math.max(0.2, effort) * 1.8), -1, 1)) / 2);
    if (first) r1 = r2 = r3 = want; else { r1 += (want - r1) * ex(0.05); r2 += (r1 - r2) * ex(baby ? 0.07 : 0.17); r3 += (r2 - r3) * ex(0.3); }
    const drag = clampN(r1 - r2, -0.6, 0.6);
    for (const g of rings) {
      const w = 0.03 * Math.sin(clk * 0.9 + g.p * 2) + 0.02 * Math.sin(clk * 1.7 - g.p * 3); // 둘레가 똑같이 접히지 않게
      g.rim.quaternion.setFromAxisAngle(g.axis, baby ? lerp(-0.16, 0.8, r1) + w : lerp(-0.09, 0.36, r1) + w);
      g.lap.quaternion.setFromAxisAngle(g.axis, baby ? lerp(-0.12, 0.75, r2) - drag * 0.9 : lerp(-0.16, 0.62, r2) - drag * 0.95 + w * 2);
    }
    /* 몸 — 가는 쪽으로 기울고, 천천히 돌며 갸웃거린다 */
    ax.set(0, -vel.z, vel.y); const lean = Math.min(0.42, side * 1.5);
    root.quaternion.setFromAxisAngle(X, 0.5 * Math.sin(clk * 0.07) + 0.16 * Math.sin(clk * 0.19)); if (lean > 1e-3) root.quaternion.premultiply(q.setFromAxisAngle(ax.normalize(), lean));
    root.quaternion.premultiply(q.setFromAxisAngle(at.set(0, Math.cos(clk * 0.13), Math.sin(clk * 0.17)).normalize(), 0.07 * Math.sin(clk * 0.41))); // at 은 이번 프레임에 더 안 쓴다

    /* 입팔 · 촉수 — 위 마디가 한 일을 아래 마디가 늦게 따라 한다 */
    iq.copy(root.quaternion).invert(); v.copy(vel).applyQuaternion(iq); const rise = vel.x;
    for (const c of chains) {
      const n = c.b.length, out = -(v.y * c.er.y + v.z * c.er.z), tan = -(v.y * c.et.y + v.z * c.et.z), big = c.tent ? 1.35 : 1;
      let prev = r2;
      for (let j = 0; j < n; j++) {
        if (first) c.lag[j] = prev; else c.lag[j] += (prev - c.lag[j]) * ex(0.13 + 0.03 * j); const h = c.lag[j], pull = prev - h; prev = h;
        const u = j / Math.max(1, n - 1), s = c.seed, grow = (0.35 + 0.65 * u) * (6 / (n + 1));
        // 바깥쪽(+) 굽힘: 펴지면 퍼지고, 오므려 솟으면 모인다. 흘러가면 뒤로 끌린다
        const open = (c.tent ? (j ? 0 : lerp(-0.2, 0.75, r2)) : lerp(0.1, -0.05, h)) - pull * 0.3 * big;
        const a = open + grow * (0.11 * big * Math.sin(clk * 0.62 - j * 0.95 + s) + 0.07 * Math.sin(clk * 1.07 - j * 1.5 + s * 2.1)) + clampN(out * 0.7, -0.16, 0.16) * (1 - 0.6 * u) - clampN(rise * 0.35, -0.1, 0.1) * (1 - u);
        const b = grow * (0.12 * big * Math.sin(clk * 0.49 - j * 0.85 + s * 1.7) + 0.06 * Math.sin(clk * 0.97 - j * 1.3 + s * 3.3)) + clampN(tan * 0.7, -0.16, 0.16) * (1 - 0.6 * u);
        // et 축 + 회전은 아래로 늘어진 것을 안으로 접는다 → 바깥은 −
        c.b[j].quaternion.setFromAxisAngle(c.et, -a).multiply(q2.setFromAxisAngle(c.er, b));
      }
    }
  };
}

/** 살프 사슬(2026-12-13, jelly-build.mjs 의 salp) — 통마다 근육 띠를 조여 물을 뒤로 뿜는다: 빠르게 오므리고 천천히 부푼다. 앞 통부터 차례로 조여 물결이 사슬을 타고 뒤로 가고, 사슬은 느리게 굽이친다. 뿜을 때마다 조금 앞으로 나간다 */
export const isSalpRig = (inner: T.Object3D) => !!inner.getObjectByName("link_0") && !!inner.getObjectByName("zoid_0");
export function salpMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const root = inner.getObjectByName("spine_0")!, p0 = root.position.clone(), links: T.Object3D[] = [], zoids: T.Object3D[] = []; for (let i = 0; ; i++) { const l = inner.getObjectByName(`link_${i}`), z = inner.getObjectByName(`zoid_${i}`); if (!l || !z) break; links.push(l); zoids.push(z); }
  const pace = new Pace(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0), seed = (inner.id % 97) * 0.71; let beat = (inner.id % 13) / 13, bend = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.5); const { dt, vel } = pace, t = pace.clock + seed; beat = (beat + (0.42 + 0.5 * Math.min(1, vel * 3)) * dt) % 1; bend += (Math.max(-1, Math.min(1, pace.turn)) - bend) * pace.ex(0.8);
    const squeeze = (u0: number) => { const u = ((u0 % 1) + 1) % 1; return u < 0.28 ? Math.sin((u / 0.28) * Math.PI * 0.5) ** 2 : Math.cos(((u - 0.28) / 0.72) * Math.PI * 0.5) ** 2; }; // 빨리 조이고 천천히 부푼다
    zoids.forEach((z, i) => { const s = squeeze(beat - i * 0.13), r = 1 - 0.17 * s; z.scale.set(1 + 0.05 * s, r, r); });
    root.position.copy(p0); root.position.x += 0.035 * squeeze(beat - 0.12); root.position.y += 0.025 * Math.sin(t * 0.5); root.quaternion.setFromAxisAngle(X, 0.18 * Math.sin(t * 0.21)).multiply(q.setFromAxisAngle(Z, 0.05 * Math.sin(t * 0.4)));
    links.forEach((l, i) => l.quaternion.setFromAxisAngle(Y, i ? -0.13 * bend + 0.09 * Math.sin(t * 0.55 - i * 0.9) : 0).multiply(q.setFromAxisAngle(Z, i ? 0.07 * Math.sin(t * 0.43 - i * 0.8 + 1) : 0)));
  };
}
