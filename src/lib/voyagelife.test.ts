/* 오가는 배 복사(2026-12-17) — 종류마다 한 척만 짓고 나머지는 복사한다 [사용자: "낚시할떄 렉걸리지는 부분좀 없애줘"].
   복사본은 원본과 모양 · 재질을 같이 쓰고, 도는 부품(spin)은 복사본 안의 같은 자리를 가리켜야 한다 */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { makeBoat } from "./voyage3d/boats.ts";
import { copyBoat } from "./voyage3d/life.ts";

const inside = (o: T.Object3D, root: T.Object3D) => { for (let c: T.Object3D | null = o; c; c = c.parent) if (c === root) return true; return false; };

test("오가는 배 복사 — 도는 부품은 복사본 안, 모양 · 재질은 원본과 같이 쓴다", () => {
  for (const key of ["tongtong", "rowboat", "fisher", "yacht", "cruise", "explorer"]) {
    const m = makeBoat(key, true), c = copyBoat(m);
    assert.notEqual(c.root, m.root, key);
    assert.equal(c.spin.length, m.spin.length, key);
    c.spin.forEach((o, i) => { assert.ok(inside(o, c.root) && !inside(o, m.root), `${key} spin ${i}`); assert.equal(o.type, m.spin[i].type); assert.equal(o.name, m.spin[i].name); });
    c.sails.forEach((o) => assert.ok(inside(o, c.root), `${key} sail`)); c.oars.forEach((o) => assert.ok(inside(o, c.root), `${key} oar`));
    const geo = (r: T.Object3D) => { const a: T.BufferGeometry[] = []; r.traverse((o) => { if ((o as T.Mesh).isMesh) a.push((o as T.Mesh).geometry); }); return a; };
    assert.deepEqual(geo(c.root), geo(m.root), `${key} 모양을 같이 쓴다`);
    if (m.puff) assert.ok(c.puff && c.puff !== m.puff && c.puff.equals(m.puff), key);
  }
});

test("오가는 배는 프레임 안에서 새로 짓지 않는다 — 원본 하나 + 복사 · 멀어진 배는 버리지 않고 다시 쓴다", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("./voyage3d/life.ts", import.meta.url), "utf8");
  const ferry = src.slice(src.indexOf("this.ferries = ferriesAt(now)"), src.indexOf("// 고래"));
  assert.doesNotMatch(ferry, /makeBoat\(/, "보이는 거리에서 makeBoat 를 부르면 그 프레임이 멈춘다");
  assert.doesNotMatch(ferry, /disposeTree\(/, "복사본을 치우면 원본과 같이 쓰는 모양까지 지워진다");
  assert.match(ferry, /copyBoat\(this\.protoOf\(f\.boat\)\)/);
  assert.match(ferry, /d < 1400 && !built && !this\.proto\.has\(f\.boat\)/, "원본은 보이기 한참 전(1,400m)에, 한 프레임에 한 척만");
  const scene = (await import("node:fs")).readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8");
  assert.match(scene, /Promise\.all\(\[renderer\.compileAsync\(w\.root, camera, scene\), mirror\?\.warmAsync\(renderer, scene, w\.root\)\]\)\.then\(put, put\)/, "물고기 셰이더는 보이기 전에 짠다(화면용 · 물에 비친 판)");
  assert.match(scene, /life\.prime\(now\)/, "오가는 배는 앱을 열 때 모두 미리 짓는다");
  assert.match(scene, /life\.warm = /);
});
