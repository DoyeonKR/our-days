// 북극곰 3판 등록(2026-12-03) — models.json 의 삼각형 · 크기 · 뼈를 실제 GLB 에서 다시 적는다. 해시는 polar/sync-hashes.mjs 가 맞춘다
// node design/aqua3d-review/polarbear/register-v3.mjs && node design/aqua3d-review/polar/sync-hashes.mjs design/aqua3d-review/polarbear/review-1203.webp polar_bear juv_polar_bear fry_polar_bear
import {readFileSync, writeFileSync} from 'node:fs';
const f = 'design/aqua3d-review/models.json', j = JSON.parse(readFileSync(f, 'utf8')), M = j.models ?? j;
for (const k of ['polar_bear', 'juv_polar_bear', 'fry_polar_bear']) {
  const e = M[k], b = readFileSync(`public/aqua/models/fish/${k}.glb`), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  if (!e) throw Error(k);
  e.triangles = g.accessors[g.meshes[0].primitives[0].indices].count / 3; e.bytes = b.length; e.bones = g.skins[0].joints.map((i) => g.nodes[i].name);
  e.geometryAuthoring = 'sculpted SDF, one skin (design/aqua3d-review/polarbear/bear-build.mjs) · 비율 · 생김새는 USFWS · Ltshears · Unsplash(CC0) 사진(polarbear/reference/SOURCES.md)';
  console.log(k, e.triangles, e.bytes, e.bones.length);
}
writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
