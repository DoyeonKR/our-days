import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { ARGO_SEG, isArgonautRig, jetPush, jetSurge, WEB } from "./argonautmotion.ts";
import { fishMotion } from "./glb.ts";
import { isNautilusRig, isOctoRig } from "./molluscmotion.ts";

const DT = 1 / 60, V3 = T.Vector3, X = new V3(1, 0, 0);
/** 그물 없는 뼈대 — 빌더(design/aqua3d-review/cape/argonaut-build.mjs)와 같은 이름 · 비슷한 자리(머리 +X). bare = 껍데기 막이 없는 치어 */
function rig(bare = false) {
  const inner = new T.Group(), holder = new T.Group(); holder.add(inner);
  const add = (p: T.Object3D, name: string, x: number, y: number, z: number) => { const b = new T.Bone(); b.name = name; b.position.set(x, y, z); p.add(b); return b; };
  const root = add(inner, "spine_0", 0, 0, 0), shell = add(root, "shell", -0.3, 0, 0), mantle = add(root, "mantle_1", 0.1, 0.1, 0), head = add(mantle, "head", 0.2, 0.1, 0); add(head, "funnel", 0.1, -0.15, 0);
  for (const [s, side] of [["L", 1], ["R", -1]] as const) {
    if (!bare) for (let k = 0; k < WEB; k++) { const a = Math.PI * (0.35 + 0.9 * (k / (WEB - 1))); if (s === "L" && k === 0) add(shell, "web_root", 0.1, 0.1, 0); add(shell, `web_${s}${k + 1}`, 0.1 + 0.3 * Math.cos(a), 0.1 + 0.3 * Math.sin(a), side * 0.2); }
    for (const i of bare ? [1, 2, 3, 4] : [2, 3, 4]) { let p: T.Object3D = head; for (let k = 0; k < ARGO_SEG; k++) p = add(p, `arm_${s}${i}_${k + 1}`, k ? 0.12 : 0.15, k ? 0 : 0.05 * (2.5 - i), k ? 0 : side * 0.06); }
  }
  holder.updateMatrixWorld(true); return { inner: inner as T.Group, holder };
}
const bone = (r: T.Object3D, n: string) => r.getObjectByName(n)!, ahead = (r: T.Object3D) => X.clone().applyQuaternion(bone(r, "spine_0").quaternion).x;
const play = (bare = false) => { const r = rig(bare); return { ...r, anim: fishMotion(r.inner, "argonaut", bare ? "fry_argonaut" : "argonaut") }; };

test("뼈 이름으로 알아본다 — 세 나이 모두, 문어 · 앵무조개와 헷갈리지 않는다", () => {
  for (const bare of [false, true]) { const { inner } = rig(bare); assert.ok(isArgonautRig(inner)); assert.equal(isOctoRig(inner), false); assert.equal(isNautilusRig(inner), false); }
  assert.equal(isArgonautRig(new T.Group()), false);
});
test("껍데기(치어는 외투막)를 앞세워 가고, 먹이를 볼 땐 머리를 앞으로 돌린다", () => {
  for (const bare of [false, true]) {
    const { inner, anim } = play(bare); let k = 0; for (; k < 300; k++) anim(k * DT, 0.5, { dt: DT, speed: 0.2 }); assert.ok(ahead(inner) < -0.95, `머리가 뒤 ${ahead(inner).toFixed(2)}`);
    for (; k < 720; k++) anim(k * DT, 0.5, { dt: DT, speed: 0.05, feed: 1 }); assert.ok(ahead(inner) > 0.95, `머리가 앞 ${ahead(inner).toFixed(2)}`);
  }
});
test("박자마다 톡톡 튀어 나간다 — 뿜는 동안 앞서고 한 바퀴 뒤 제자리", () => {
  assert.equal(jetPush(0.5), 0); assert.ok(jetPush(0.15) > 0.99); assert.ok(Math.abs(jetSurge(0) - jetSurge(1)) < 1e-9, "박자 끝과 처음이 이어진다"); assert.ok(jetSurge(0.4) - jetSurge(0) > 0.4);
  const { inner, anim } = play(), xs: number[] = []; let min = 9; for (let k = 0; k < 60 * 20; k++) { anim(k * DT, 0.5, { dt: DT, speed: 0.25 }); if (k > 300) { xs.push(bone(inner, "spine_0").position.x); min = Math.min(min, bone(inner, "funnel").scale.y); } }
  let peaks = 0; for (let k = 1; k < xs.length - 1; k++) if (xs[k] > xs[k - 1] && xs[k] >= xs[k + 1]) peaks++; assert.ok(peaks >= 8 && peaks <= 18, `15초에 ${peaks}번`); assert.ok(Math.max(...xs) - Math.min(...xs) > 0.03, "튀는 폭"); assert.ok(min < 0.85, "깔때기가 조인다");
});
test("막이 껍데기를 쓰다듬는다 — 머리 쪽부터 차례로 들리고, 껍데기 안으로는 파고들지 않는다", () => {
  const { inner, holder, anim } = play(), hi = Array.from({ length: WEB }, () => [] as number[]); let inward = 9;
  for (let k = 0; k < 60 * 20; k++) {
    anim(k * DT, 0.5, { dt: DT, speed: 0 }); holder.updateMatrixWorld(true);
    // 부챗살 끝이 껍데기 뼈에서 본 바깥(옆)으로 얼마나 들렸나 — 뿌리에서 살 쪽으로 0.4 나간 점
    for (const [s, side] of [["L", 1], ["R", -1]] as const) for (let n = 0; n < WEB; n++) { const b = bone(inner, `web_${s}${n + 1}`), d = b.position.clone().sub(bone(inner, "web_root").position).setZ(0).normalize().multiplyScalar(0.4), out = d.applyQuaternion(b.quaternion).z * side; inward = Math.min(inward, out); if (side > 0) hi[n].push(out); }
  }
  assert.ok(inward > -0.002, `안으로 ${inward.toFixed(3)}`); const span = hi.map((v) => Math.max(...v) - Math.min(...v)); assert.ok(span[5] > span[0] && span[5] > 0.03, span.map((x) => x.toFixed(3)).join(" "));
  const lagOf = (a: number[], b: number[]) => { const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length; let best = -1e9, lag = 0; for (let d = -100; d <= 100; d += 2) { let c = 0; for (let k = 120; k < a.length - 120; k++) c += (a[k] - ma) * (b[k + d] - mb); if (c > best) { best = c; lag = d; } } return lag; };
  assert.ok(lagOf(hi[2], hi[4]) > 0, "뒤쪽 살이 늦게 들린다");
});
test("어느 자세에서도 값이 멀쩡하고 한 프레임에 툭 튀지 않으며, 쉴 땐 잔잔하다", () => {
  for (const bare of [false, true]) {
    const { inner, anim } = play(bare), all: T.Object3D[] = []; inner.traverse((o) => { if ((o as T.Bone).isBone) all.push(o); }); const last = all.map((b) => b.quaternion.clone()); let jump = 0; const y: number[][] = [[], []];
    for (let k = 0; k < 60 * 60; k++) {
      const t = k * DT, phase = Math.floor(t / 12); anim(t, 0.5, { dt: DT, speed: phase === 1 ? 0.8 : phase > 2 ? 0 : 0.15, turn: phase < 3 ? Math.sin(t * 0.4) : 0, feed: phase === 2 ? 1 : 0, sleep: phase === 4 ? 1 : 0, ground: phase === 4 ? 1 : 0 });
      for (const [i, b] of all.entries()) { assert.ok(Number.isFinite(b.quaternion.w + b.position.x + b.scale.y), `${b.name} ${t}`); if (k > 1) jump = Math.max(jump, b.quaternion.angleTo(last[i])); last[i].copy(b.quaternion); }
      if (t > 40 && t < 48) y[0].push(bone(inner, "spine_0").position.x); if (t > 52) y[1].push(bone(inner, "spine_0").position.x);
    }
    const w = y.map((v) => Math.max(...v) - Math.min(...v)); assert.ok(w[1] < w[0], `쉴 때 ${w[1].toFixed(3)} · 떠 있을 때 ${w[0].toFixed(3)}`); assert.ok(jump < 0.13, `${bare ? "치어 " : ""}한 프레임에 ${jump.toFixed(3)} rad`);
  }
});
