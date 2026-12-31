import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { CUTTLE_SEG, HEM, isCuttleRig, threat } from "./cuttlemotion.ts";
import { fishMotion } from "./glb.ts";
import { ease, hasBones } from "./rigpose.ts";

const DT = 1 / 60, V3 = T.Vector3, REST = new T.Quaternion();
/** 그물 없는 뼈대 — 빌더(design/aqua3d-review/cape/cuttlefish-build.mjs)와 같은 이름 · 비슷한 자리(머리 +X · 몸길이 2) */
function rig() {
  const inner = new T.Group(), holder = new T.Group(); holder.add(inner);
  const add = (p: T.Object3D, name: string, x: number, y: number, z: number) => { const b = new T.Bone(); b.name = name; b.position.set(x, y, z); p.add(b); return b; };
  const root = add(inner, "spine_0", 0, 0, 0), m1 = add(root, "mantle_1", -0.1, 0, 0), m2 = add(m1, "mantle_2", -0.4, 0, 0), head = add(root, "head", 0.3, -0.02, 0); add(head, "funnel", 0.1, -0.1, 0); add(head, "mouth", 0.3, 0, 0);
  for (const [s, side] of [["L", 1], ["R", -1]] as const) {
    for (let k = 0; k < HEM; k++) { const u = k / (HEM - 1), x = 0.25 - 1.2 * u, z = side * (0.12 + 0.2 * Math.sin(Math.PI * (0.15 + 0.8 * u))); add(k < 7 ? m1 : m2, `hem_${s}${k + 1}`, x + (k < 7 ? 0.1 : 0.5), -0.03, z); }
    for (let i = 1; i <= 4; i++) { const f = [0.36, 1.1, 1.92, 2.72][i - 1]; let p: T.Object3D = head; for (let k = 0; k < CUTTLE_SEG; k++) p = add(p, `arm_${s}${i}_${k + 1}`, k ? 0.1 : 0.35, k ? 0 : 0.08 * Math.cos(f), k ? 0 : side * 0.08 * Math.sin(f)); }
  }
  holder.updateMatrixWorld(true); return { inner: inner as T.Group, holder };
}
const at = (o: T.Object3D) => new V3().setFromMatrixPosition(o.matrixWorld), bone = (r: T.Object3D, n: string) => r.getObjectByName(n)!;
/** 마디를 여닫은 각 — 축이 뿌리 선이라 부호까지 본다(+ = 위) */
const flap = (b: T.Object3D, side: number) => { const v = new V3(0, 0, side * 0.1).applyQuaternion(b.quaternion); return Math.atan2(v.y, Math.hypot(v.x, v.z)); };

test("뼈 이름으로 알아보고 fishMotion 이 갑오징어 움직임을 고른다", () => {
  const { inner } = rig(); assert.ok(isCuttleRig(inner)); assert.equal(hasBones(inner, ["mantle_2", "arm_L4_6"]), false, "문어(마디 여섯)와 헷갈리지 않는다"); assert.equal(isCuttleRig(new T.Group()), false);
  const anim = fishMotion(inner, "patchwork_cuttlefish", "patchwork_cuttlefish"); anim(0, 0.5, { dt: DT }); const a = bone(inner, "hem_L6").quaternion.clone(); for (let k = 1; k < 20; k++) anim(k * DT, 0.5, { dt: DT }); assert.ok(bone(inner, "hem_L6").quaternion.angleTo(a) > 0.03);
});
test("지느러미 물결이 앞에서 뒤로 흐르고, 뒤로 갈 땐 거꾸로 흐른다", () => {
  for (const [pose, way] of [[{ speed: 0.15 }, 1], [{ speed: 0.15, rev: 1 }, -1]] as const) {
    const { inner } = rig(), anim = fishMotion(inner, "patchwork_cuttlefish", "patchwork_cuttlefish"), A: number[] = [], B: number[] = []; for (let k = 0; k < 60 * 9; k++) { anim(k * DT, 0.5, { dt: DT, ...pose }); if (k > 180) { A.push(flap(bone(inner, "hem_L5"), 1)); B.push(flap(bone(inner, "hem_L6"), 1)); } }
    // 뒤 마디가 앞 마디를 몇 프레임 늦게 따라 하나 — 상관이 가장 큰 어긋남
    const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length, ma = mean(A), mb = mean(B); let best = -1e9, lag = 0;
    for (let d = -14; d <= 14; d++) { let c = 0; for (let k = 20; k < A.length - 20; k++) c += (A[k] - ma) * (B[k + d] - mb); if (c > best) { best = c; lag = d; } }
    assert.ok(lag * way > 0, `어긋남 ${lag}프레임 · 방향 ${way}`);
  }
});
test("지느러미는 크게 여닫지만 몸으로 접혀 들어가지 않고, 어느 뼈도 한 프레임에 툭 튀지 않는다", () => {
  const { inner } = rig(), anim = fishMotion(inner, "patchwork_cuttlefish", "patchwork_cuttlefish"), all: T.Object3D[] = []; inner.traverse((o) => { if ((o as T.Bone).isBone) all.push(o); }); const last = all.map((b) => b.quaternion.clone()), step = all.map(() => 0); let lo = 9, hi = -9, fin = 0, body = 0, jerk = 0;
  for (let k = 0; k < 60 * 60; k++) {
    const t = k * DT, phase = Math.floor(t / 10), go = phase === 3 ? ((t % 5) - 0.6) / 2 : -1; /* 길이 주는 값과 같은 모양(habits.ts) — rev 가 먼저 이어서 오르고, 떠나는 순간 jet 이 바로 1 이 됐다가 준다 */
    const rev = phase !== 3 || go > 1 ? 0 : go <= 0 ? ease(0, 0.6, t % 5) : 1 - ease(0.7, 1, go), jet = go > 0 && go < 1 ? (1 - go) ** 1.5 : 0;
    anim(t, 0.5, { dt: DT, speed: phase === 1 ? 0.6 : 0.1, turn: Math.sin(t * 0.5), feed: phase === 2 ? 1 : 0, rev, jet, sleep: phase === 4 ? 1 : 0, ground: phase === 4 ? 1 : 0 });
    for (const [i, b] of all.entries()) { assert.ok(Number.isFinite(b.quaternion.w + b.position.y + b.scale.x), `${b.name} ${t}`); const a = b.quaternion.angleTo(last[i]), hem = b.name.startsWith("hem_"); if (k > 2) { if (hem) fin = Math.max(fin, a); else body = Math.max(body, a); jerk = Math.max(jerk, Math.abs(a - step[i])); } step[i] = a; last[i].copy(b.quaternion); }
    if (phase === 0) for (const [s, side] of [["L", 1], ["R", -1]] as const) for (let n = 3; n <= 10; n++) { const a = flap(bone(inner, `hem_${s}${n}`), side); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  }
  assert.ok(hi - lo > 0.5, `폭 ${(hi - lo).toFixed(2)}`); assert.ok(lo > -1.1 && hi < 1.1, `${lo.toFixed(2)} ~ ${hi.toFixed(2)}`); assert.ok(body < 0.1, `몸 · 팔이 한 프레임에 ${body.toFixed(3)} rad`);
  assert.ok(fin < 0.21, `지느러미가 한 프레임에 ${fin.toFixed(3)} rad`); assert.ok(jerk < 0.08, `걸음이 한 프레임에 ${jerk.toFixed(3)} rad 바뀐다 — 빠른 물결은 괜찮지만 끊기면 안 된다`);
});
test("가끔 앞 두 팔을 V 로 치켜든다 — 나머지 팔은 그대로, 잘 때는 안 든다", () => {
  const run = (sleep: number) => {
    const { inner, holder } = rig(), anim = fishMotion(inner, "patchwork_cuttlefish", "patchwork_cuttlefish"), tip = (n: string) => at(bone(inner, n)); let up = -9, wide = 0, other = -9, raised = 0, n = 0;
    for (let k = 0; k < 60 * 60; k++) { anim(k * DT, 0.5, { dt: DT, sleep }); if (k < 300) continue; holder.updateMatrixWorld(true); const l = tip("arm_L1_5"), r = tip("arm_R1_5"), h = at(bone(inner, "head")); n++; if (l.y - h.y > 0.25) raised++; if (l.y - h.y > up) { up = l.y - h.y; wide = l.z - r.z; } other = Math.max(other, tip("arm_L3_5").y - h.y); }
    return { up, wide, other, share: raised / n };
  };
  const a = run(0), b = run(1); assert.ok(a.up > 0.28, `팔끝 높이 ${a.up.toFixed(2)}`); assert.ok(a.wide > 0.2, `벌어진 폭 ${a.wide.toFixed(2)}`); assert.ok(a.other < 0.15, `셋째 팔 ${a.other.toFixed(2)}`); assert.ok(a.share > 0.05 && a.share < 0.3, `든 시간 ${(a.share * 100).toFixed(0)}%`); assert.ok(b.up < 0.2, `잘 때 ${b.up.toFixed(2)}`);
  let peak = 0; for (let t = 0; t < 20; t += 0.05) peak = Math.max(peak, threat(t, 5)); assert.ok(peak > 0.99); assert.ok(threat(0, 5) === 0 && threat(19.9, 5) === 0, "마디 경계에서 끊기지 않는다");
});
test("물을 뿜을 때 외투막이 조이고 지느러미를 접는다", () => {
  const squeeze = (jet: number) => { const { inner } = rig(), anim = fishMotion(inner, "patchwork_cuttlefish", "patchwork_cuttlefish"); let min = 9, sum = 0; for (let k = 0; k < 240; k++) { anim(k * DT, 0.5, { dt: DT, jet, rev: jet }); if (k > 120) { min = Math.min(min, bone(inner, "mantle_1").scale.y); sum += bone(inner, "hem_L6").quaternion.angleTo(REST); } } return { min, sum }; };
  const calm = squeeze(0), jet = squeeze(1); assert.ok(jet.min < calm.min - 0.08, `${jet.min.toFixed(3)} · ${calm.min.toFixed(3)}`); assert.ok(jet.sum > calm.sum, "접은 채로 있다");
});
