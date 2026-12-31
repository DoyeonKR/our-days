/* 낚시 오픈월드의 배 모델 — 사람이 갑판을 딛고 서는지 잰다(2026-12-16: 다섯 척에서 장화가 8 ~ 35cm 묻혀 있었다) */
import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { BOATS, NOEL_BOATS } from "./voyage.ts";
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
test("뱃전 난간 — 내가 탄 배는 뱃전별 덩어리로 따로(잡은 장면에서 낚시하는 쪽만 내린다), 멀리 다니는 배는 뱃몸에 붙여 짓는다", () => {
  for (const b of BOATS) {
    const near = makeBoat(b.key), far = makeBoat(b.key, true), railed = !["raft", "rowboat"].includes(b.key);
    assert.equal(near.rails.length, 2, b.key); assert.equal(near.rails.filter(Boolean).length, railed ? 2 : 0, b.key); assert.equal(far.rails.filter(Boolean).length, 0, `${b.key} 멀리`);
    if (!railed) continue;
    const [l, r] = near.rails.map((m) => new T.Box3().setFromObject(m!)); assert.ok(l.max.z <= 0.05 && r.min.z >= -0.05, `${b.key}: 왼쪽 ${l.max.z.toFixed(2)} · 오른쪽 ${r.min.z.toFixed(2)}`);
    assert.ok(near.rails.every((m) => m!.parent === near.root && m!.material === (near.root.children[0] as T.Mesh).material), `${b.key}: 뱃몸과 같은 재질(새 셰이더 없음)`);
  }
});

test("배의 면은 모두 바깥을 본다 — 감긴 방향이 법선과 어긋나면 칠한 뱃몸이 하늘빛을 뒤집어써 허옇게 뜬다(2026-12-31)", () => {
  const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), N = new T.Vector3(), M = new T.Vector3();
  for (const b of BOATS) for (const far of [false, true]) {
    const g = (makeBoat(b.key, far).root.children[0] as T.Mesh).geometry, p = g.attributes.position, n = g.attributes.normal, ix = g.index; let all = 0, bad = 0;
    for (let i = 0; i < (ix ?? p).count; i += 3) {
      const [i0, i1, i2] = [0, 1, 2].map((j) => ix ? ix.getX(i + j) : i + j); A.fromBufferAttribute(p, i0); B.fromBufferAttribute(p, i1); C.fromBufferAttribute(p, i2);
      N.copy(B).sub(A).cross(C.sub(A)); const area = N.length() / 2; if (area < 1e-7) continue;
      M.fromBufferAttribute(n, i0).add(B.fromBufferAttribute(n, i1)).add(C.fromBufferAttribute(n, i2)); all += area; if (N.dot(M) < 0) bad += area;
    }
    assert.ok(bad / all < 0.02, `${b.key}${far ? " (먼 배)" : ""}: 뒤집힌 면 ${(bad / all * 100).toFixed(1)}%`);
  }
});

test("크리스마스 배 여섯 척이 모두 배 표에 있다", () => { assert.equal(NOEL_BOATS.size, 6); for (const k of NOEL_BOATS) assert.ok(BOATS.some((b) => b.key === k), k); });
