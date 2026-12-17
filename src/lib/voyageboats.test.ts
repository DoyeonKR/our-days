/* 낚시 오픈월드의 배 모델 — 사람이 갑판을 딛고 서는지 잰다(2026-12-16: 다섯 척에서 장화가 8 ~ 35cm 묻혀 있었다) */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { BOATS } from "./voyage.ts";
import { makeBoat } from "./voyage3d/boats.ts";

test("배마다 모는 자리 · 낚시 자리의 발밑이 갑판과 6cm 안으로 맞는다", () => {
  for (const b of BOATS) {
    const m = makeBoat(b.key); m.root.updateMatrixWorld(true);
    for (const w of ["helm", "spot"] as const) {
      const p = m[w], gaps: number[] = [];
      for (const [dx, dz] of [[0, 0], [0.14, 0.14], [-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14]]) {
        const hit = new T.Raycaster(new T.Vector3(p.x + dx, p.y + 0.4, p.z + dz), new T.Vector3(0, -1, 0)).intersectObject(m.root, true).find((h) => ((h.object as T.Mesh).material as T.Material).colorWrite);
        if (hit) gaps.push(hit.point.y - p.y);
      }
      assert.ok(gaps.length, `${b.key} ${w}: 발밑에 갑판이 없다`);
      // 다섯 곳의 가운데 값 — 통나무 사이 골이나 발 앞의 키 기둥 하나에 흔들리지 않는다
      const top = gaps.sort((a, b2) => a - b2)[gaps.length >> 1]; assert.ok(Math.abs(top) <= 0.06, `${b.key} ${w}: 갑판이 발보다 ${(top * 100).toFixed(0)}cm`);
    }
  }
});

const tris = (key: string, far: boolean) => { let n = 0; makeBoat(key, far).root.traverse((o) => { const g = (o as T.Mesh).geometry; if (g) n += (g.index ?? g.attributes.position).count / 3; }); return n; };
test("배 한 척의 삼각형 수에 상한이 있고, 오가는 배(멀리서 보는 배)는 더 가볍게 짓는다", () => {
  for (const b of BOATS) {
    const near = tris(b.key, false), far = tris(b.key, true);
    assert.ok(near <= 60_000, `${b.key}: ${near}`); assert.ok(far < near * 0.8, `${b.key}: 멀리 ${far} · 가까이 ${near}`);
  }
});

test("배의 전체 폭과 길이에 상한이 있다 — 엉뚱한 자리에 붙은 부품을 잡는다(뱃머리 쪽에서 조금 삐져나온 것은 못 잡는다. 사진으로 본다)", () => {
  for (const b of BOATS) { const m = makeBoat(b.key), box = new T.Box3().setFromObject(m.root.children[0]); assert.ok(box.max.z - box.min.z <= m.beam * 1.75, `${b.key}: 폭 ${(box.max.z - box.min.z).toFixed(2)}`); assert.ok(box.max.x - box.min.x <= m.len * 1.25, `${b.key}: 길이`); }
});
