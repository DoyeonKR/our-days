import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { EYE, faceGeometry, makeCliffKeeper, relief } from "./cliffkeeper.ts";
import { caveReach, reefGeometry, reefReach } from "./reef.ts";
import { BEACH_SHELF, hasBeach, shoreLocal, shoreReef } from "./habitat.ts";
import { tankAxes } from "./tiers.ts";
import { tankTall, WORLD } from "./world.ts";
import { tankDeep } from "./tunnel.ts";

// 벼랑 지킴이(2026-12-30) — 해변 절벽 해식동굴 안에서 내다보는 바위 얼굴
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/** 해변이 있는 단계마다 — 실제로 그리는 값(shoreReef)을 그대로 잰다 */
const shores = [8, 9, 10].map((tier) => { const ax = tankAxes(tier, tankTall(tier), tankDeep(tier)), beach = hasBeach(tier); assert.ok(beach); return { tier, ax, beach, ...shoreReef(tier, beach, ax) }; });
const keeper = (still: boolean) => makeCliffKeeper({ tex: { value: new T.Texture() }, tone: { value: new T.Vector3(1, 1, 1) }, tile: ".135" as never }, () => {}, still);

test("얼굴 그물은 멀쩡하고 가볍다", () => {
  const g = faceGeometry(), p = g.attributes.position, n = g.attributes.normal;
  for (const i of new Set(g.index!.array)) { /* 귀를 버린 자리의 점은 아무 삼각형도 안 쓴다 */ assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))); assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.01); }
  assert.ok(g.index!.count / 3 < 16000, `삼각형 ${g.index!.count / 3}`);
  assert.ok(relief(0, 0.95).shade < relief(0, -0.05).shade, "이마 · 가장자리는 동굴 그늘이라 코보다 어둡다"); assert.ok(relief(EYE.x, EYE.y).z < relief(0, -0.05).z);
});
test("얼굴은 동굴 안에 있다 — 어느 단계에서도 위 처마보다 앞으로 나오지 않는다", () => {
  for (const { tier, ax, spec, bare, cave, out, seat } of shores) {
    const fwd = (x: number, z: number) => (x - cave.x) * out[0] + (z - cave.z) * out[1];
    /** 동굴 가운데에서 본 자리(e = 1 이 동굴 둘레) 가운데 가장 앞으로 나온 거리 */
    const reach = (g: T.BufferGeometry, pick: (side: number, up: number) => boolean) => { const p = g.attributes.position; let m = -99; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * ax.x, y = (p.getY(i) - WORLD.floor) * ax.tall, z = p.getZ(i) * ax.deep; if (pick(((x - cave.x) * out[1] - (z - cave.z) * out[0]) / cave.rw, (y - cave.y) / cave.rh)) m = Math.max(m, fwd(x, z)); } return m; };
    const cut = reefGeometry(spec), inside = reach(cut, (s, u) => Math.hypot(s, u) < 0.5), eave = reach(cut, (s, u) => Math.abs(s) < 0.5 && u > 0.9 && u < 1.5);
    assert.ok(inside < reach(reefGeometry(bare), (s, u) => Math.hypot(s, u) < 0.5) - 0.3, `${tier}단계 안쪽 ${inside}`);
    const k = keeper(true).group, v = new T.Vector3(); k.position.set(seat.x, seat.y, seat.z); k.rotation.y = seat.turn; k.scale.set(seat.size, seat.size, seat.flat); k.updateMatrixWorld(true);
    let face = -99; k.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const p = m.geometry.attributes.position, ix = m.geometry.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); face = Math.max(face, fwd(v.x, v.z)); } });
    assert.ok(face < eave, `${tier}단계 얼굴 ${face} · 처마 ${eave}`);
    const n = cut.attributes.normal; for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 0.02);
  }
});
test("물고기 제한선은 처마만큼 더 물러난다 — 동굴이 없던 바위보다 더 뚫리지 않고, 물 위 · 뒤쪽은 그대로다", () => {
  for (const { tier, ax, beach, spec, bare, cave } of shores) {
    const past = (g: T.BufferGeometry, more: boolean) => { const p = g.attributes.position; let m = -99; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > BEACH_SHELF - 0.1 || Math.abs(z) > 3) continue; m = Math.max(m, (shoreLocal(y, z, beach) - reefReach(y, BEACH_SHELF, ax.x) - x) * ax.x - (more ? caveReach(cave, (y - WORLD.floor) * ax.tall, z * ax.deep) : 0)); } return m; };
    const was = past(reefGeometry(bare), false), now = past(reefGeometry(spec), true);
    assert.ok(now <= was + 0.01, `${tier}단계 ${was} → ${now}`);
    assert.equal(caveReach(cave, (BEACH_SHELF - WORLD.floor) * ax.tall, cave.z), 0); assert.equal(caveReach(cave, cave.y, -3 * ax.deep), 0);
  }
  assert.match(read("./habitat.ts"), /reefReach\(ly, BEACH_SHELF, axes\.x\) - caveReach\(den!/);
});
test("눈은 깜박이고, 움직임 줄이기면 멈춘다", () => {
  const pose = (k: ReturnType<typeof keeper>) => { const out: number[] = []; k.group.traverse((o) => { out.push(o.rotation.x, o.rotation.y); }); return out.join(); };
  const a = keeper(false), seen = new Set<string>(); for (let t = 0; t < 20; t += 0.5) { a.update(t); seen.add(pose(a)); } assert.ok(seen.size > 20);
  const b = keeper(true), first = pose(b); b.update(4); b.update(9); assert.equal(pose(b), first);
});
test("셰이더 원문은 ASCII 이고, 자리는 겹 하나로 되돌린다", () => {
  const src = read("./cliffkeeper.ts"), body = [...src.matchAll(/`([^`]*(?:gl_|varying|uniform)[^`]*)`/g)].map((m) => m[1]);
  assert.ok(body.length > 0); for (const s of body) assert.ok(/^[\x00-\x7f]*$/.test(s), "셰이더에 한글");
  assert.match(read("./habitat.ts"), /cliff-keeper-seat/); // 행렬을 바로 적으면 배경을 굳힐 때 지워져 수조 한가운데에 떴다
});
