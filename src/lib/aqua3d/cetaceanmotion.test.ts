// 고래류 · 매너티 열두 종의 몸짓(2026-12-25) [사용자: "포유류 … 모델링 과 움직임을 훨씬더 업그레이드 … 모델과 움직임 모두"] — 실제 GLB · 실제 fishMotion 으로 잰다.
// 숫자는 design/aqua3d-review/whales/cetacean-measure.mjs · cetacean-game.mjs 로 고치기 전 · 후를 재서 그 사이에 잡았다(괄호 안이 고치기 전 → 후).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { fishMotion } from "./glb.ts";
import { cetaceanMotion, isCetaceanRig } from "./cetaceanmotion.ts";

await MeshoptDecoder.ready;
const webp = { name: "EXT_texture_webp", loadTexture: () => Promise.resolve(new T.Texture()) }, ages = (f: string) => [f, "juv_" + f, "fry_" + f];
async function load(key: string) {
  const b = readFileSync(`public/aqua/models/fish/${key}.glb`), g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webp as never).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, "");
  const holder = new T.Group(); holder.add(g.scene); return { holder, scene: g.scene };
}
const at = (s: T.Object3D, n: string) => s.getObjectByName(n)!.getWorldPosition(new T.Vector3());
const span = (a: number[]) => Math.max(...a) - Math.min(...a), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, DEG = 180 / Math.PI;
const WHALES = ["bottlenose_dolphin", "spotted_dolphin", "beluga", "orca", "pilot_whale", "minke_whale", "gray_whale", "humpback_whale", "sperm_whale", "blue_whale", "brydes_whale", /* 폴스만(2026-12-31) */ "southern_right_whale", "common_dolphin"], ALL = ["manatee", "dugong", ...WHALES];
/** 꼬리 끝 관절 — 매너티는 꼬리 관절이 따로 없어 주걱 꼬리 뼈(spine_5) */
const rear = (fam: string) => (fam === "manatee" ? "spine_5" : "tail_1");
type Pose = { speed: number; turn?: number; amp?: number; arch?: number; ground?: number; dx?: number; dy?: number; dz?: number };
/** sec 초를 60프레임으로 돌리며 from 초부터 프레임마다 each 를 부른다 */
function run(scene: T.Object3D, holder: T.Object3D, anim: (t: number, e: number, p?: never) => void, sec: number, from: number, pose: (t: number) => Pose, each: (t: number) => void) {
  for (let k = 0; k < sec * 60; k++) { const t = k / 60; anim(t, 1, { dt: 1 / 60, effort: 1, amp: 1, turn: 0, hover: 0, ...pose(t) } as never); if (t < from) continue; holder.updateMatrixWorld(true); each(t); }
}

test("열두 종 세 나이 모두 고래 몸짓으로 움직인다 — 매너티도(꼬리 관절이 없어 보통 물고기 갈래로 빠져 굳은 채 떠다녔다)", async () => {
  for (const fam of ALL) for (const key of ages(fam)) { const { scene } = await load(key); assert.ok(isCetaceanRig(scene, fam), key); }
  const src = readFileSync("src/lib/aqua3d/cetaceanmotion.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
  assert.ok(!/Math\.random|Date\.now|performance\.now/.test(src), "시간만의 함수여야 한다(두 폰이 같은 몸짓)");
});

test("느리게 헤엄칠 때도 꼬리가 크게 움직이고, 미끄러지는 동안에도 굳지 않는다", async () => {
  for (const fam of ALL) for (const key of ages(fam)) {
    const { holder, scene } = await load(key), anim = fishMotion(scene, fam, key), ys: number[] = []; run(scene, holder, anim, 40, 4, () => ({ speed: 0.3 }), () => ys.push(at(scene, rear(fam)).y));
    let still = 9; for (let i = 0; i + 180 <= ys.length; i += 30) still = Math.min(still, span(ys.slice(i, i + 180)));
    // 꼬리 관절이 오르내리는 폭(몸길이 2) — 매너티 0.03 → 0.26, 고래 0.25 ~ 0.52 → 0.28 ~ 0.40
    assert.ok(span(ys) > 0.2 && span(ys) < 0.6, `${key} 꼬리 폭 ${span(ys).toFixed(3)}`);
    // 가장 조용한 3초 — 큰 고래 0.03 ~ 0.05 → 0.07 ~ 0.10(미끄러지는 5 ~ 7초 동안 꼬리가 거의 멈춰 있었다)
    assert.ok(still > 0.05, `${key} 가장 조용한 3초의 꼬리 폭 ${still.toFixed(3)}`);
  }
});

test("꼬리지느러미는 꼬리자루보다 더 꺾이고(물에 밀려 휘는 끝), 한 프레임에 튀지 않는다", async () => {
  for (const fam of WHALES) { // 꼬리지느러미 관절이 꺾이는 폭 — 26 ~ 33° → 47 ~ 53°
    const { holder, scene } = await load(fam), anim = fishMotion(scene, fam, fam), a: number[] = [], e = new T.Euler(), j = scene.getObjectByName("tail_1")!;
    run(scene, holder, anim, 16, 4, () => ({ speed: 0.45 }), () => a.push(e.setFromQuaternion(j.quaternion, "YXZ").z * DEG)); assert.ok(span(a) > 38 && span(a) < 70, `${fam} 꼬리지느러미 꺾임 ${span(a).toFixed(0)}°`);
  }
  for (const fam of ALL) for (const key of ages(fam)) { // 빠르기 0.1 ~ 1.4 · 방향 바꾸기 · 폭 바꾸기 · 솟구치기를 섞어 60초 — 고치기 전 4.0 ~ 5.6° → 4.3 ~ 5.8°
    const { holder, scene } = await load(key), anim = fishMotion(scene, fam, key), bones: T.Object3D[] = []; scene.traverse((o) => { if ((o as T.Bone).isBone) bones.push(o); }); const prev = bones.map((b) => b.quaternion.clone()), root = scene.getObjectByName("spine_0")!, was = root.position.clone(); let rot = 0, move = 0;
    run(scene, holder, anim, 60, 0, (t) => ({ speed: 0.1 + 1.3 * Math.abs(Math.sin(t * 0.37)), turn: [1.4, -1.4, 0][Math.floor(t / 4) % 3], amp: 0.6 + 0.6 * Math.abs(Math.sin(t)), arch: t > 40 && t < 46 ? Math.sin(((t - 40) / 6) * Math.PI) : 0 }), (t) => { bones.forEach((b, i) => { if (t > 0.1) rot = Math.max(rot, prev[i].angleTo(b.quaternion)); prev[i].copy(b.quaternion); }); if (t > 0.1) move = Math.max(move, was.distanceTo(root.position)); was.copy(root.position); });
    assert.ok(rot * DEG < 8, `${key} 한 프레임 회전 ${(rot * DEG).toFixed(1)}°`); assert.ok(move < 0.05, `${key} 한 프레임 이동 ${move.toFixed(3)}`); // 36개 몸 모두 0.035 ~ 0.038 — 도는 방향을 한 프레임에 뒤집을 때 머리가 따라 도는 몫(종과 무관, 게임의 길은 이렇게 꺾이지 않는다)
  }
});

test("돌 땐 안쪽으로 몸을 기울이고 바깥 가슴지느러미를 든다 — 매너티도", async () => {
  for (const fam of ALL) {
    const side = async (turn: number) => { const { holder, scene } = await load(fam), anim = fishMotion(scene, fam, fam), d: number[] = [], lean: number[] = [], q = new T.Quaternion(), up = new T.Vector3(); run(scene, holder, anim, 10, 5, () => ({ speed: 0.4, turn }), () => { d.push(at(scene, "fin_L_tip").y - at(scene, "fin_R_tip").y); scene.getObjectByName("spine_2")!.getWorldQuaternion(q); up.set(0, 1, 0).applyQuaternion(q); lean.push(Math.atan2(up.z, up.y)); }); return { fin: mean(d), lean: mean(lean) }; };
    const r = await side(0.8), l = await side(-0.8); // turn > 0 = 오른쪽(−Z)으로 돈다: 등이 −Z 로 눕고 왼쪽(바깥) 지느러미가 올라간다
    assert.ok(r.lean < -0.3 && l.lean > 0.3, `${fam} 기울기 ${r.lean.toFixed(2)} · ${l.lean.toFixed(2)}`); assert.ok(r.fin - l.fin > 0.15, `${fam} 지느러미 끝 높이 차 ${(r.fin - l.fin).toFixed(3)}`);
  }
});

test("길이 아래로 휘면 몸도 그 호를 따라 등이 말린다(머리 · 꼬리가 같이 내려간다)", async () => {
  for (const fam of ALL) { // 꼬리 관절이 몸 가운데보다 내려가는 만큼 — 고치기 전 0(길을 보지 않았다)
    const mid = async (rate: number) => { const { holder, scene } = await load(fam), anim = fishMotion(scene, fam, fam), ys: number[] = []; run(scene, holder, anim, 9, 6, (t) => { const th = t < 4 ? 1 : 1 + rate * (t - 4); return { speed: 0.9, dx: Math.cos(th), dy: Math.sin(th), dz: 0 }; }, () => ys.push(at(scene, rear(fam)).y - at(scene, "spine_2").y)); return (Math.max(...ys) + Math.min(...ys)) / 2; };
    const level = await mid(0), down = await mid(-0.4); assert.ok(level - down > 0.015, `${fam} 내려갈 때 꼬리 ${(level - down).toFixed(3)}`);
  }
});

test("종마다 다른 몸짓 — 매너티는 앞지느러미발을 젓고 · 혹등고래는 긴 지느러미를 날개처럼 · 향유고래는 꼬리로만", async () => {
  const fin = async (fam: string, speed: number) => { const { holder, scene } = await load(fam), anim = fishMotion(scene, fam, fam), xs: number[] = [], ys: number[] = []; run(scene, holder, anim, 24, 4, () => ({ speed }), () => { const p = at(scene, "fin_L_tip").sub(at(scene, "spine_1")); xs.push(p.x); ys.push(p.y); }); return { fore: span(xs), up: span(ys) }; };
  const slow = await fin("manatee", 0.1), fast = await fin("manatee", 0.6); // 앞뒤로 젓는 폭 — 고치기 전 0.01
  assert.ok(slow.fore > 0.14, `매너티 느릴 때 젓는 폭 ${slow.fore.toFixed(3)}`); assert.ok(fast.fore < slow.fore * 0.5, `매너티 빠를 땐 붙인다 ${fast.fore.toFixed(3)}`);
  // 바닥에서 풀을 뜯는 동안(habit.forage 가 ground 를 올리고 폭을 0.55 로 줄인다)은 꼬리를 거의 멈추고 앞지느러미발로 짚는다
  const graze = async (ground: number) => { const { holder, scene } = await load("manatee"), anim = fishMotion(scene, "manatee", "manatee"), ys: number[] = [], xs: number[] = []; run(scene, holder, anim, 24, 4, () => ({ speed: 0.05, ground, amp: ground ? 0.55 : 1 }), () => { ys.push(at(scene, "spine_5").y - at(scene, "spine_2").y); xs.push(at(scene, "fin_L_tip").x - at(scene, "spine_1").x); }); return { tail: span(ys), row: span(xs) }; };
  const swim = await graze(0), eat = await graze(1); assert.ok(eat.tail < swim.tail * 0.4, `매너티 풀 뜯을 때 꼬리 ${eat.tail.toFixed(3)} · 헤엄 ${swim.tail.toFixed(3)}`); assert.ok(eat.row > 0.14, `매너티 풀 뜯을 때 짚는 폭 ${eat.row.toFixed(3)}`);
  const hump = await fin("humpback_whale", 0.1), minke = await fin("minke_whale", 0.1); assert.ok(hump.up > 0.1 && hump.up > minke.up * 1.6, `혹등고래 날갯짓 ${hump.up.toFixed(3)} · 밍크 ${minke.up.toFixed(3)}`);
  const nod = async (fam: string) => { const { holder, scene } = await load(fam), anim = fishMotion(scene, fam, fam), a: number[] = [], q = new T.Quaternion(), f = new T.Vector3(); run(scene, holder, anim, 16, 4, () => ({ speed: 0.45 }), () => { scene.getObjectByName("spine_0")!.getWorldQuaternion(q); f.set(1, 0, 0).applyQuaternion(q); a.push(Math.asin(f.y) * DEG); }); return span(a); };
  const sperm = await nod("sperm_whale"), orca = await nod("orca"); assert.ok(sperm < orca * 0.8, `향유고래 고개 ${sperm.toFixed(1)}° · 범고래 ${orca.toFixed(1)}°`);
});

test("움직임 줄이기 설정이면 구르지 않고 · 두리번거리지 않고 · 젓지 않고 · 폭을 줄인다", async () => {
  const g = globalThis as { matchMedia?: unknown }, had = "matchMedia" in g, old = g.matchMedia;
  const measure = async (calm: boolean) => {
    if (calm) g.matchMedia = () => ({ matches: true }); else delete g.matchMedia;
    try {
      const out = { side: 0, tail: 0, look: 0, wing: 0, row: 0 };
      { const { holder, scene } = await load("bottlenose_dolphin"), anim = cetaceanMotion(scene, "bottlenose_dolphin"), ys: number[] = []; run(scene, holder, anim, 90, 4, () => ({ speed: 0.5 }), () => { const t = at(scene, "tail_1"); out.side = Math.max(out.side, Math.abs(t.z)); ys.push(t.y); }); out.tail = span(ys); }
      { const { holder, scene } = await load("beluga"), anim = cetaceanMotion(scene, "beluga"), a: number[] = [], q = new T.Quaternion(), f = new T.Vector3(); run(scene, holder, anim, 60, 4, () => ({ speed: 0.3 }), () => { scene.getObjectByName("spine_0")!.getWorldQuaternion(q); f.set(1, 0, 0).applyQuaternion(q); a.push(Math.atan2(-f.z, f.x)); }); out.look = span(a); }
      { const { holder, scene } = await load("humpback_whale"), anim = cetaceanMotion(scene, "humpback_whale"), ys: number[] = []; run(scene, holder, anim, 30, 4, () => ({ speed: 0.1 }), () => ys.push(at(scene, "fin_L_tip").y - at(scene, "spine_1").y)); out.wing = span(ys); }
      { const { holder, scene } = await load("manatee"), anim = cetaceanMotion(scene, "manatee"), xs: number[] = []; run(scene, holder, anim, 30, 4, () => ({ speed: 0.1 }), () => xs.push(at(scene, "fin_L_tip").x - at(scene, "spine_1").x)); out.row = span(xs); }
      return out;
    } finally { if (had) g.matchMedia = old; else delete g.matchMedia; }
  };
  const on = await measure(false), off = await measure(true);
  assert.ok(on.side > 0.1, `평소엔 90초 안에 한 번은 구른다 ${on.side.toFixed(2)}`); assert.ok(off.side < 0.08, `줄이기: 구르지 않는다 ${off.side.toFixed(2)}`);
  assert.ok(off.tail < on.tail * 0.85 && off.tail > 0.1, `줄이기: 꼬리 폭 ${off.tail.toFixed(2)} · 평소 ${on.tail.toFixed(2)}`);
  assert.ok(on.look > 0.2 && off.look < 0.1, `벨루가 두리번 ${on.look.toFixed(2)} → ${off.look.toFixed(2)}`);
  assert.ok(off.wing < on.wing * 0.5, `혹등고래 날갯짓 ${on.wing.toFixed(3)} → ${off.wing.toFixed(3)}`); assert.ok(off.row < on.row * 0.4, `매너티 젓기 ${on.row.toFixed(3)} → ${off.row.toFixed(3)}`);
});
