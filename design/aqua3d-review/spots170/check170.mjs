// 지은 모델을 숫자로 검사한다(2026-12-28) — node design/aqua3d-review/spots170/check170.mjs [--dir 폴더] [key…]
// 합격선(ANIMAL-3D-GUIDE §4): 삼각형 8,000 이하 · 300KB 이하 · 몸길이 2 안팎(+X 가 머리) · 몸에서 떨어진 조각 0 · 세 나이 파일이 서로 다르다 · 뼈가 있다
import {readFileSync, existsSync, readdirSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
globalThis.self ??= globalThis; globalThis.createImageBitmap ??= async () => ({width: 1, height: 1, close() {}});
await MeshoptDecoder.ready;
const a = process.argv.slice(2), di = a.indexOf('--dir'), dir = di >= 0 ? a.splice(di, 2)[1] : 'design/aqua3d-review/out/spots170-pilot';
const keys = a.length ? a : [...new Set(readdirSync(dir).filter((f) => f.endsWith('.glb') && !/^(juv|fry)_/.test(f)).map((f) => f.slice(0, -4)))];
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), rows = [], bad = [];
const read = async (f) => { const b = readFileSync(f); const g = await L.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); return {b, g}; };
for (const key of keys) { const hash = [], out = {key};
  for (const age of ['', 'juv_', 'fry_']) { const f = `${dir}/${age}${key}.glb`; if (!existsSync(f)) { bad.push(`${age}${key} 파일 없음`); continue; } const {b, g} = await read(f); hash.push(createHash('sha1').update(b).digest('hex'));
    g.scene.updateMatrixWorld(true); let tris = 0, bones = 0; const V = [], T = []; g.scene.traverse((o) => { if (o.isBone) bones++; if (!o.isMesh) return; const p = o.geometry.attributes.position, ix = o.geometry.index, base = V.length, v = p.clone ? o.position.clone() : null; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); V.push([v.x, v.y, v.z]); } const n = ix ? ix.count : p.count; tris += n / 3; for (let i = 0; i < n; i += 3) T.push([0, 1, 2].map((q) => base + (ix ? ix.getX(i + q) : i + q))); });
    const lo = [0, 1, 2].map((q) => Math.min(...V.map((p) => p[q]))), hi = [0, 1, 2].map((q) => Math.max(...V.map((p) => p[q])));
    // 조각 — 자리가 같은 점을 하나로 보고 이어진 덩어리를 센 뒤, 가장 큰 덩어리(몸)에서 떨어진 거리를 잰다
    const id = new Map(), W = V.map((p) => { const k = p.map((z) => Math.round(z * 2000)).join(); if (!id.has(k)) id.set(k, id.size); return id.get(k); }), par = [...Array(id.size).keys()], find = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; for (const t of T) { const r = find(W[t[0]]); par[find(W[t[1]])] = r; par[find(W[t[2]])] = r; }
    const C = new Map(); V.forEach((p, i) => { const r = find(W[i]); (C.get(r) ?? C.set(r, []).get(r)).push(p); }); const P = [...C.values()].sort((x, y) => y.length - x.length), body = P[0]; let far = 0, n = 0; for (const c of P.slice(1)) { let m = 9; for (const p of c) for (const q of body) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < m) m = d; } m = Math.sqrt(m); if (m > .06) n++; far = Math.max(far, m); }
    const r = {tris: Math.round(tris), kb: Math.round(b.length / 1024), len: +(hi[0] - lo[0]).toFixed(2), h: +(hi[1] - lo[1]).toFixed(2), w: +(hi[2] - lo[2]).toFixed(2), bones, parts: P.length, far: +far.toFixed(3)}; out[age || 'adult'] = r; const nm = age + key;
    if (r.tris > 8000) bad.push(`${nm} 삼각형 ${r.tris}`); if (r.kb > 300) bad.push(`${nm} ${r.kb}KB`); if (Math.abs(r.len - 2) > .12) bad.push(`${nm} 길이 ${r.len}`); if (!bones) bad.push(`${nm} 뼈 없음`); if (n) bad.push(`${nm} 떨어진 조각 ${n}(가장 먼 것 ${r.far})`); if (V.some((p) => p.some((z) => !Number.isFinite(z)))) bad.push(`${nm} 숫자 아님`); }
  if (new Set(hash).size !== hash.length) bad.push(`${key} 나이끼리 같은 파일`); rows.push(out); }
if (process.env.JSON_OUT) writeFileSync(process.env.JSON_OUT, JSON.stringify({rows, bad}));
const all = rows.flatMap((r) => ['adult', 'juv_', 'fry_'].map((k) => r[k]).filter(Boolean)), mx = (k) => Math.max(...all.map((r) => r[k]));
console.log(`종 ${rows.length} · 모델 ${all.length} · 삼각형 최대 ${mx('tris')} · 크기 최대 ${mx('kb')}KB · 합 ${(all.reduce((s, r) => s + r.kb, 0) / 1024).toFixed(1)}MB · 걸린 것 ${bad.length}`); for (const s of bad) console.log('  ' + s);
