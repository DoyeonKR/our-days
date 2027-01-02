import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MeshStandardMaterial, Object3D, Vector3 } from "three";
import { Drape, HIP_Y } from "./voyage3d/drape.ts";
import { ARM, LEG, ROD_FORM, RODS, armKits, drapesOf, headKit, smileOf, legKits, torsoKit } from "./voyage3d/figure.ts";
import { BARE, SLOTS, WEARS, wearId, wearsOf, type Outfit } from "./voyagewear.ts";

/* 옷 표(voyagewear)의 물건마다 조각 코드(voyage3d/figure)에 실제 모양이 있는지 — 표에만 있고 모양이 없으면 기본 옷으로 보인다.
 * figure.ts 는 three 만 불러 node 에서 그대로 지을 수 있다(장면 · 바다 파일은 여기서 부르지 않는다). */
/* 바꾼 시험(2026-12-31): 크리스마스 옷의 모양은 noelwear.ts 에 있다 — 두 파일을 함께 읽는다.
 * 바꾼 시험(2027-01-01): 연말 파티 옷은 galawear.ts, 긴 치마 · 코트 자락은 다리 조각이 아니라 한 폭 천(drape.ts)이다 — 삼각형 수와 모양 지문에 그 천도 넣는다 */
const SRC = ["figure", "noelwear", "galawear"].map((f) => readFileSync(new URL(`./voyage3d/${f}.ts`, import.meta.url), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
const CLOTH = new MeshStandardMaterial();
type Built = { index: { count: number } | null; attributes: { position: { count: number; array: ArrayLike<number> } } };
/** 한 조각의 [삼각형 수, 모양 지문(좌표 절댓값의 합)] — 색만 다른 복제는 지문까지 같다 */
const tris = (k: { build(): unknown }): [number, number] => { const g = k.build() as Built, p = g.attributes.position; let sum = 0; for (let i = 0; i < p.array.length; i++) { if (!Number.isFinite(p.array[i])) throw new Error("좌표가 숫자가 아니다"); sum += Math.abs(p.array[i]) * (1 + (i % 3)); } return [(g.index ? g.index.count : p.count) / 3, sum]; };
const shape = (o: Outfit): [number, number] => { const parts = [tris(headKit(o).head), tris(torsoKit(o))]; for (const s of [1, -1] as const) { const a = armKits(o, s), l = legKits(o, s); parts.push(tris(a.up), tris(a.low), tris(a.hand), tris(l.up), tris(l.low), tris(l.foot)); } for (const d of drapesOf(o)) { const g = new Drape(d, CLOTH).mesh.geometry; parts.push(tris({ build: () => g })); } return [parts.reduce((n, q) => n + q[0], 0), Math.round(parts.reduce((n, q) => n + q[1], 0) * 1e4)]; };
const total = (o: Outfit): number => shape(o)[0];
/** 따로 가지가 없어도 되는 것 — 그 칸의 기본 모양으로 그려지는 옷 */
const DEFAULT_SHAPE = new Set(["top:tee", "bottom:jeans", "shoes:sneaker", "hair:short", "face:round"]);

test("옷 표의 열쇠마다 조각 코드에 그 이름이 있다(없으면 기본 옷으로 보인다)", () => {
  for (const w of WEARS) { if (w.key === "none" || DEFAULT_SHAPE.has(wearId(w))) continue; assert.ok(new RegExp(`"${w.key}"|\\b${w.key}:`).test(SRC), wearId(w)); }
  for (const w of wearsOf("rod")) assert.ok(RODS[w.key], `rod:${w.key}`);
  for (const k of Object.keys(ROD_FORM)) assert.ok(RODS[k], `ROD_FORM.${k}`);
  assert.equal(new Set(wearsOf("rod").map((w) => RODS[w.key].join())).size, wearsOf("rod").length, "낚싯대 색이 서로 다르다");
  const forms = wearsOf("rod").slice(5).map((w) => JSON.stringify(ROD_FORM[w.key] ?? null)); assert.ok(!forms.includes("null"), "새 낚싯대는 색만이 아니라 모양(릴 · 감개 · 장식)도 다르다"); assert.equal(new Set(forms).size, forms.length);
});
test("물건을 하나씩 입혀 남자 · 여자 몸으로 지으면 좌표가 멀쩡하고, 한 칸 안에서 모양이 서로 다르고(색만 다른 복제 없음), 한 물건이 삼각형 9,000개를 넘지 않는다", () => {
  for (const b of ["m", "f"] as const) { const base = total(BARE[b]), seen = new Map<string, string>();
    for (const s of SLOTS) { if (s === "rod") continue; // 낚싯대 모양은 hero.ts 가 RODS · ROD_FORM 으로 짓는다(위 시험)
      for (const w of wearsOf(s)) { const o = { ...BARE[b], [s]: [w.key, 0] } as Outfit, [n, print] = shape(o), id = `${b} ${wearId(w)}`;
        assert.ok(n - base < 9000, `${id} +${n - base}`); const was = seen.get(`${s}:${print}`); assert.ok(!was, `${id} 가 ${was} 와 모양이 같다`); seen.set(`${s}:${print}`, w.key); } } }
});
test("한 벌을 다 입혀도(새 차림 포함) 사람 하나가 삼각형 80,000개 안이다 — 다른 사람은 프레임마다 한 명씩 짓는다", async () => {
  const { LOOKS } = await import("./voyagewear.ts"); for (const { name, outfit } of LOOKS) for (const b of ["m", "f"] as const) { const n = total({ ...outfit, body: b }); assert.ok(n < 80_000, `${name} ${b} ${n}`); }
});

test("무릎 · 팔꿈치는 위아래 마디가 같은 공을 나눠 갖는다 — 어느 각도로 굽혀도 인형 관절 같은 턱이 안 진다(2026-12-30)", () => {
  /** 관절(높이 y0)에서 dir 쪽으로 솟은 뚜껑 점들의 [가장 가까운, 가장 먼] 거리 */
  const cap = (k: { build(): unknown }, y0: number, dir: 1 | -1): [number, number] => { const p = (k.build() as Built).attributes.position.array; let lo = 9, hi = 0; for (let i = 0; i < p.length; i += 3) { const y = (p[i + 1] - y0) * dir; if (y < 0.002 || y > 0.07) continue; const d = Math.hypot(p[i], y, p[i + 2]); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
  for (const b of ["m", "f"] as const) for (const s of [1, -1] as const) {
    const o: Outfit = { ...BARE[b], top: ["none", 0], bottom: ["none", 0], shoes: ["none", 0] }, a = armKits(o, s), l = legKits(o, s);
    for (const [name, up, low, len] of [["팔꿈치", a.up, a.low, ARM.up], ["무릎", l.up, l.low, LEG.up]] as const) {
      const [u0, u1] = cap(up, -len, -1), [d0, d1] = cap(low, 0, 1);
      assert.ok(u1 - u0 < 0.004, `${b} ${name} 위 마디 끝이 공 모양이 아니다(${u0.toFixed(4)} ~ ${u1.toFixed(4)})`);
      assert.ok(d1 - d0 < 0.008, `${b} ${name} 아래 마디 끝이 공 모양이 아니다(${d0.toFixed(4)} ~ ${d1.toFixed(4)})`);
      assert.ok(Math.abs(u1 - d0) < 0.004, `${b} ${name} 두 공의 크기가 다르다(${u1.toFixed(4)} · ${d0.toFixed(4)})`);
    }
  }
});

test("긴소매 팔꿈치도 위아래가 같은 공이다 — 옷 두께를 옆으로만 부풀리면 공이 납작해져 소매가 톱니처럼 맞물렸다(2026-12-30)", () => {
  const far = (k: { build(): unknown }, y0: number, dir: 1 | -1): [number, number] => { const p = (k.build() as Built).attributes.position.array; let lo = 9, hi = 0; for (let i = 0; i < p.length; i += 3) { const y = (p[i + 1] - y0) * dir; if (y < 0.004 || y > 0.09) continue; const d = Math.hypot(p[i], y, p[i + 2]); lo = Math.min(lo, d); hi = Math.max(hi, d); } return [lo, hi]; };
  let long = 0;
  for (const b of ["m", "f"] as const) for (const slot of ["top", "vest"] as const) for (const w of wearsOf(slot)) {
    const o: Outfit = { ...BARE[b], top: ["tee", 1], vest: ["none", 0], [slot]: [w.key, 1] }, a = armKits(o, 1), [u0, u1] = far(a.up, -ARM.up, -1), [d0, d1] = far(a.low, 0, 1);
    if (u1 > 0.0425) long++;
    assert.ok(u1 - u0 < 0.004 && d1 - d0 < 0.004, `${b} ${slot} ${w.key} 팔꿈치가 공 모양이 아니다(위 ${u0.toFixed(4)}~${u1.toFixed(4)} · 아래 ${d0.toFixed(4)}~${d1.toFixed(4)})`);
    assert.ok(Math.abs(u1 - d1) < 0.002, `${b} ${slot} ${w.key} 두 공의 크기가 다르다`);
  }
  assert.ok(long >= 12, `긴소매를 보지 않았다(${long})`);
});

test("얼굴 자료(facemap) — 구운 도구와 조각 코드가 같은 머리 자리 · 같은 칸을 쓰고, 첫 화면에는 싣지 않는다", async () => {
  const { FACE_GRID, FACE_MAP, EAR_INDEX } = await import("./voyage3d/facemap.ts");
  const bake = readFileSync(new URL("../../design/voyage-models/face-bake.mjs", import.meta.url), "utf8"), nums = (t: string) => t.split(",").map(Number);
  // 도구만 고치고 다시 안 구우면(또는 조각 코드의 눈 자리만 옮기면) 눈 · 입이 얼굴 겉면에서 떨어진다
  const g = bake.match(/NU = (\d+), NV = (\d+), KU = ([\d.]+), KV = ([\d.]+), CV = ([\d.]+), HC = \[([^\]]+)\], HR = \[([^\]]+)\]/)!, eye = bake.match(/const EYE = \[([^\]]+)\]/)!;
  assert.deepEqual([FACE_GRID.nu, FACE_GRID.nv, FACE_GRID.ku, FACE_GRID.kv, FACE_GRID.cv], g.slice(1, 6).map(Number));
  const f = SRC.match(/const HC = V\(([^)]+)\), HR = V\(([^)]+)\), EYE = \{ x: ([\d.]+), y: ([\d.]+), z: ([\d.]+) \}/)!;
  assert.deepEqual(nums(g[6]), nums(f[1])); assert.deepEqual(nums(g[7]), nums(f[2])); assert.deepEqual(nums(eye[1]), f.slice(3, 6).map(Number));
  const size = (t: string) => Buffer.from(t, "base64").length, cells = (FACE_GRID.nv + 1) * (FACE_GRID.nu / 2 + 1);
  for (const b of ["m", "f"] as const) {
    const m = FACE_MAP[b]; assert.equal(size(m.t), cells * 2, `${b} 겉면 칸 수`); assert.equal(size(m.ao), cells, `${b} 그늘 칸 수`);
    const t = new Int16Array(Uint8Array.from(Buffer.from(m.t, "base64")).buffer); assert.ok(t.every((v) => v > -20000 * 0.7 && v < 20000 * 0.5), `${b} 겉면이 머리 크기를 벗어났다`);
    const top = Math.max(...new Uint16Array(Uint8Array.from(Buffer.from(EAR_INDEX, "base64")).buffer)); assert.equal(size(m.ear), (top + 1) * 6, `${b} 귀 점 수`);
  }
  assert.match(bake, /CC0/); assert.doesNotMatch(readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8"), /voyage3d/);
});

test("웃는 얼굴 — 입꼬리 · 볼만 움직이고 눈 · 턱 · 머리카락은 그대로, 풀면 처음 얼굴로 돌아온다", () => {
  for (const body of ["m", "f"] as const) {
    const k = headKit(BARE[body]), head = k.head.build(), mouth = k.mouth.build(), P = head.attributes.position, N = head.attributes.normal, rest = Float32Array.from(P.array), smile = smileOf([head, mouth]);
    smile(1); let moved = 0, most = 0, corner = 0;
    for (let i = 0; i < P.count; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], d = Math.hypot(P.getX(i) - x, P.getY(i) - y, P.getZ(i) - z); assert.ok(Number.isFinite(d)); if (d > 1e-5) { moved++; assert.ok(x >= 0.03 && y > 0.015 && y < 0.135, "얼굴 앞쪽 아래만"); } most = Math.max(most, d); if (x > 0.05 && Math.abs(Math.abs(z) - 0.0245) < 0.004 && Math.abs(y - 0.0484) < 0.004) corner = Math.max(corner, P.getY(i) - y); assert.ok(Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 0.02, "빛 방향이 깨지지 않는다"); }
    assert.ok(moved > 40, `${body} ${moved}`); assert.ok(most < 0.009, `${body} 과하지 않다 ${most}`); assert.ok(corner > 0.0025, `${body} 입꼬리가 올라간다 ${corner}`);
    smile(0); for (let i = 0; i < rest.length; i++) assert.ok(Math.abs(P.array[i] - rest[i]) < 1e-6);
  }
  const hero = readFileSync(new URL("./voyage3d/hero.ts", import.meta.url), "utf8"); assert.ok(hero.includes("const wink = hit > 0.3 || (t % 4.1) < 0.13;"), "기쁠 때 눈을 감지 않는다");
});

/* 한 폭 천(2027-01-01) — 다리를 관절 셋(엉덩이 · 무릎 · 발목)으로 세우고 그 위에 드리운다 */
type Stance = { name: string; body: readonly [x: number, y: number, pitch: number]; legs: readonly (readonly [hip: readonly number[], knee: readonly number[], foot: readonly number[]])[] };
const leg = (x: number, y: number, z: number, t1: number, t2: number) => { const k = [x + Math.sin(t1) * LEG.up, y - Math.cos(t1) * LEG.up, z] as const; return [[x, y, z], k, [k[0] + Math.sin(t2) * LEG.low, k[1] - Math.cos(t2) * LEG.low, z]] as const; };
const STANCES: readonly Stance[] = [
  { name: "서기", body: [0, 0.962, 0], legs: [leg(0, 0.922, 0.088, 0, 0), leg(0, 0.922, -0.088, 0, 0)] },
  { name: "걸음을 벌리고 서기", body: [0, 0.94, 0], legs: [leg(0, 0.9, 0.088, 0.34, 0.02), leg(0, 0.9, -0.088, 0.02, -0.5)] },
  { name: "노 젓는 자리에 앉기", body: [0, 0.42, 0], legs: [leg(0, 0.38, 0.088, 1.5, 0.5), leg(0, 0.38, -0.088, 1.5, 0.5)] },
];
const poseOf = (s: Stance) => { const at = (p: readonly number[]) => { const o = new Object3D(); o.position.set(p[0], p[1], p[2]); return o; }, body = new Object3D(); body.position.set(s.body[0], s.body[1], 0); body.rotation.z = s.body[2]; body.updateMatrix(); return { body, legs: s.legs.map((l) => ({ up: at(l[0]), low: at(l[1]), end: at(l[2]), l1: LEG.up, l2: LEG.low })) }; };
test("긴 치마와 코트 자락은 두 다리를 함께 감싸는 한 폭이다 — 서고 · 벌리고 · 앉아도 허벅지가 앞으로 비집고 나오지 않고, 갈라지지 않고, 갑판 아래로 내려가지 않는다(2027-01-01)", () => {
  for (const b of ["m", "f"] as const) for (const [name, o] of [["gownskirt", { bottom: ["gownskirt", 0] }], ["maxi", { bottom: ["maxi", 0] }], ["santaskirt", { bottom: ["santaskirt", 0] }], ["longcoat", { vest: ["longcoat", 11], bottom: ["slacks", 0] }]] as const) { const spec = drapesOf({ ...BARE[b], ...o } as Outfit).at(-1)!, d = new Drape(spec, CLOTH), rows = spec.rows, pos = d.mesh.geometry.attributes.position, m = pos.count / rows.length; assert.equal(Number.isInteger(m), true);
    for (const st of STANCES) { const { body, legs } = poseOf(st), id = `${b} ${name} ${st.name}`; for (let i = 0; i < 40; i++) d.lay(body, legs, i * 0.05, 0.05); const P = (i: number, j: number) => new Vector3().fromBufferAttribute(pos, i * m + j);
      for (let i = 0; i < pos.count; i++) assert.ok(Number.isFinite(pos.getX(i)) && pos.getY(i) >= 0.0119, `${id} 점 ${i}`);
      // 한 줄 안에서 이웃한 점이 벌어지지 않는다(두 폭으로 갈라지면 가운데가 뛴다)
      for (let i = 0; i < rows.length; i++) for (let j = 1; j < m; j++) assert.ok(P(i, j).distanceTo(P(i, j - 1)) < 0.13, `${id} 줄 ${i} 가 갈라졌다`);
      // 다리 앞쪽으로 허벅지 · 정강이 굵기(7cm)만큼 나간 자리보다 천이 더 앞에 있다
      for (let i = 0; i < rows.length; i++) { const s = rows[i].s; if (s < 0.14 || s > rows.at(-1)!.s || rows[i].k !== 0) continue; for (const [q, l] of st.legs.entries()) { const hip = new Vector3(...(l[0] as [number, number, number])), knee = new Vector3(...(l[1] as [number, number, number])), foot = new Vector3(...(l[2] as [number, number, number])), up = s < LEG.up, dir = (up ? knee.clone().sub(hip) : foot.clone().sub(knee)).normalize(), c = (up ? hip : knee).clone().addScaledVector(dir, up ? s : s - LEG.up), front = new Vector3(-dir.y, dir.x, 0); let far = -1; for (let j = 0; j < m; j++) { const v = P(i, j).sub(c); if (Math.abs(v.z) < 0.05) far = Math.max(far, v.dot(front)); } assert.ok(far > 0.07, `${id} 줄 ${i} 다리 ${q}: 천이 ${far.toFixed(3)}m 앞`); } }
    } }
  assert.equal(HIP_Y, -0.04);
});
