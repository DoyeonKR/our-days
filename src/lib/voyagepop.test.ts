/* 물 튀기기(README 10.136) — 입질 · 놓침 · 낚음에 튀는 물. 흰 솜뭉치가 아니라 날아가는 쪽으로 늘어난 물방울이다. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Texture } from "three";
import { Spray } from "./voyage3d/fx.ts";

const read = (p: string) => readFileSync(p, "utf8");
type Inside = { life: Float32Array; d: Float32Array; p: Float32Array };
const live = (s: Spray) => { const o = s as unknown as Inside; return Array.from(o.life, (l, i) => ({ l, kind: o.d[i * 4 + 2], y: o.p[i * 3 + 1] })).filter((q) => q.l > 0); };

test("물방울이 튀었다가 물로 떨어지고 2.5초 안에 모두 사라진다", () => {
  const s = new Spray(new Texture()); s.pop(3, 4, 1.5, 11);
  const start = live(s); assert.ok(start.filter((q) => q.kind < 0).length >= 11, "늘어난 물방울이 있다"); assert.ok(start.length < 90, `알갱이 ${start.length}개`);
  let top = 0; for (let i = 0; i < 150; i++) { s.update(1 / 60); for (const q of live(s)) if (q.kind < 0) top = Math.max(top, q.y); }
  assert.ok(top > .5 && top < 3, `가장 높이 ${top.toFixed(2)}m`); assert.equal(live(s).length, 0);
});

test("큰 몸이 뛰고 떨어지는 물은 동그란 덩어리가 아니라 물줄기다 — 몸 둘레에서 솟아 4초 안에 사라진다(README 10.149)", () => {
  for (const [L, k, hi] of [[3, 0.75, 2.6], [4.5, 1.5, 6.5], [13, 1.15, 11]] as const) {
    const s = new Spray(new Texture()); s.breach(10, 20, 1, 0, L, k); const start = live(s), at = s as unknown as Inside;
    assert.equal(start.filter((q) => q.kind === 0).length, 0, "큰 알갱이(동그란 안개 안에 흰 점)를 쓰지 않는다"); assert.ok(start.length < 340, `한 번에 ${start.length}개 — 통(1600)을 혼자 다 쓰지 않는다`);
    const xs = Array.from(at.life, (l, i) => (l > 0 ? at.p[i * 3] - 10 : 0)), mid = xs.filter((x) => x && Math.abs(x) < L * 0.15).length; assert.ok(mid > start.length * 0.3, "몸 길이를 따라 고르게 — 양 끝 두 덩어리로 몰리지 않는다");
    let top = 0; for (let i = 0; i < 240; i++) { s.update(1 / 60); for (const q of live(s)) if (q.kind < 0) top = Math.max(top, q.y); }
    assert.ok(top > 0.6 && top < hi, `길이 ${L}m 가 튀긴 물 높이 ${top.toFixed(1)}m`); assert.equal(live(s).length, 0);
  }
  const boss = read("src/lib/voyage3d/bossfish.ts"), life = read("src/lib/voyage3d/life.ts"), play = read("src/lib/voyage3d/seaplay.ts");
  assert.doesNotMatch(boss, /spray\.(?:burst|emit)\(/, "낚시터 주인"); assert.equal((life.match(/spray\.breach\(/g) ?? []).length, 2, "고래가 뛸 때와 떨어질 때"); assert.equal((play.match(/spray\.breach\(/g) ?? []).length, 3, "보물 상자 · 바다 괴물");
});

test("낚시 장면의 물 튀김은 pop 이고, 미끼가 떨어지면 큰 단추가 미끼 고르기가 된다", () => {
  const scene = read("src/lib/voyage3d/scene.ts"); assert.equal((scene.match(/spray\.pop\((?:bobAt|g\.position)\./g) ?? []).length, 7, "낚시 일곱 자리(끌려가는 대물의 물 튀김은 따로 센다 — 2026-12-31)");
  const game = read("src/components/VoyageGame.tsx");
  assert.match(game, /const dry = !!blocked && !!fs && !!spot && duelK !== "count" && level >= spot\.minLevel && left <= 0;/);
  assert.match(game, /className="voy-cast is-dry" onClick=\{\(\) => open\("bait"\)\}/);
  assert.match(game, /style=\{dry \? \{ visibility: "hidden" \}/, "같은 일을 하는 단추를 나란히 두지 않는다");
  assert.match(game, /meet: \(b\) => \{ const r = game\.current\?\.round\(\); if \(r && r\.phase !== "idle"\) return;/, "줄을 드리운 동안엔 인사말이 화면을 가리지 않는다");
});
