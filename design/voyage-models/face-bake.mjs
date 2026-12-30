// 바다 캐릭터의 얼굴 앞면을 사람 기본형에서 옮긴다 → src/lib/voyage3d/facemap.ts
//   node design/voyage-models/face-bake.mjs [미리보기.json]
// 재료: MakeHuman 기본형(base.obj)과 변형 값(targets) — 둘 다 CC0 1.0(mpfb2 LICENSE.md C절). 이 컴퓨터의 Blender 확장(MPFB) 폴더에서 읽기만 한다. MPFB 코드(GPL)는 쓰지 않는다.
// 뒤통수 · 정수리 · 귀 · 목은 옮기지 않는다 — 머리카락 · 모자 · 안경이 옛 머리 모양(figure.ts 의 skull) 위에 얹힌다.
import fs from "node:fs"; import zlib from "node:zlib"; import os from "node:os"; import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"; import { fileURLToPath } from "node:url";
const M = os.homedir() + "/Library/Application Support/Blender/5.3/extensions/user_default/mpfb/data/";
// figure.ts 와 같은 값이어야 한다(voyagefigure.test 가 본다)
export const NU = 104, NV = 96, KU = 0.7, KV = 0.72, CV = 0.1, HC = [0.012, 0.125, 0], HR = [0.097, 0.118, 0.077];
const EYE = [0.0815, 0.119, 0.03], CHIN = 0.007;
const MIX = {
  m: [["macrodetails/asian-male-young", 0.75], ["macrodetails/caucasian-male-young", 0.25], ["macrodetails/universal-male-young-averagemuscle-averageweight", 1], ["eyes/l-eye-scale-incr", 0.3], ["eyes/l-eye-height2-incr", 0.35], ["nose/nose-scale-horiz-decr", 0.25]],
  f: [["macrodetails/asian-female-young", 0.75], ["macrodetails/caucasian-female-young", 0.25], ["macrodetails/universal-female-young-averagemuscle-averageweight", 1], ["eyes/l-eye-scale-incr", 0.35]],
};
const lines = fs.readFileSync(M + "3dobjs/base.obj", "utf8").split("\n"), V = [], G = {}; let g = "";
for (const l of lines) { if (l.startsWith("v ")) V.push(l.slice(2).trim().split(/\s+/).map(Number)); else if (l.startsWith("g ")) g = l.slice(2).trim(); else if (l.startsWith("f ")) (G[g] ??= []).push(l.slice(2).trim().split(/\s+/).map((q) => +q.split("/")[0] - 1)); }
const add = (P, f, w) => { for (const l of zlib.gunzipSync(fs.readFileSync(M + "targets/" + f + ".target.gz")).toString().split("\n")) { if (!l || l[0] === "#") continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); P[i][0] += x * w; P[i][1] += y * w; P[i][2] += z * w; } };
const dense = (u, c, k) => { const w = (x) => x + k * Math.sin(2 * Math.PI * (x - c)) / (2 * Math.PI); return w(u) - w(0); }, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 귀에 딸린 점 — '귀를 위로' 변형 값이 통째로 옮기는 점(최대의 90% 넘게) */
const EAR = new Set(zlib.gunzipSync(fs.readFileSync(M + "targets/ears/l-ear-trans-up.target.gz")).toString().split("\n").map((l) => l.trim().split(/\s+/).map(Number)).filter((q) => q.length === 4 && Math.hypot(q[1], q[2], q[3]) > 0.18).map((q) => q[0]));
/** 캣멀 · 클라크로 한 번 잘게 — 기본형은 성겨서 그대로 재면 볼에 면이 진다 */
function smooth(pts, faces) { const P = pts.map((p) => [...p]), n = P.length, E = new Map(), fp = [], F = [], sum = P.map(() => [0, 0, 0]), cnt = new Uint16Array(n), eSum = P.map(() => [0, 0, 0]), eCnt = new Uint16Array(n), rim = new Set(); const key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), avg = (l) => [0, 1, 2].map((c) => l.reduce((t, p) => t + p[c], 0) / l.length);
  faces.forEach((f, i) => { const c = avg(f.map((k) => pts[k])); fp[i] = P.push(c) - 1; f.forEach((a, k) => { const b = f[(k + 1) % f.length], q = key(a, b); if (!E.has(q)) E.set(q, { a, b, f: [] }); E.get(q).f.push(c); for (let m = 0; m < 3; m++) sum[a][m] += c[m]; cnt[a]++; }); });
  for (const e of E.values()) { const m = avg([pts[e.a], pts[e.b]]); if (e.f.length === 2) e.i = P.push(avg([pts[e.a], pts[e.b], ...e.f])) - 1; else { e.i = P.push(m) - 1; rim.add(e.a); rim.add(e.b); } for (const v of [e.a, e.b]) { for (let k = 0; k < 3; k++) eSum[v][k] += m[k]; eCnt[v]++; } }
  for (let v = 0; v < n; v++) if (cnt[v] && !rim.has(v)) { const N = cnt[v]; P[v] = [0, 1, 2].map((k) => (sum[v][k] / N + 2 * eSum[v][k] / eCnt[v] + (N - 3) * pts[v][k]) / N); }
  faces.forEach((f, i) => f.forEach((a, k) => { const b = f[(k + 1) % f.length], z = f[(k + f.length - 1) % f.length]; F.push([a, E.get(key(a, b)).i, fp[i], E.get(key(z, a)).i]); })); return { P, F }; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
function hit(o, d, tri, far) { const [a, e1, e2] = tri, p = cross(d, e2), det = dot(e1, p); if (Math.abs(det) < 1e-14) return -1; const s = sub(o, a), u = dot(s, p) / det; if (u < 0 || u > 1) return -1; const q = cross(s, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) return -1; const t = dot(e2, q) / det; return t > 1e-6 && t < far ? t : -1; }
const out = {};
for (const sex of isMainThread ? [] : [workerData]) {
  const P = V.map((v) => [...v]); for (const [f, w] of MIX[sex]) add(P, f, w);
  const eyeV = [...new Set(G["helper-l-eye"].flat())], ec = [0, 1, 2].map((c) => eyeV.reduce((s, i) => s + P[i][c], 0) / eyeV.length), er = Math.max(...eyeV.map((i) => P[i][2])) - ec[2];
  const body = new Set(G.body.flat()); let chin = 9e9; for (const i of body) if (Math.abs(P[i][0]) < 0.03 && P[i][2] > ec[2] - 0.05 && P[i][1] > ec[1] - 1.3) chin = Math.min(chin, P[i][1]);
  const sy = (EYE[1] - CHIN) / (ec[1] - chin), sz = EYE[2] / ec[0], sx = (sy + sz) / 2;
  const R = er * sx, X0 = EYE[0]; // 눈알 반지름(우리 자)
  const Q = P.map((p) => [X0 + (p[2] - ec[2]) * sx, EYE[1] + (p[1] - ec[1]) * sy, p[0] * sz]);
  const headF = G.body.filter((f) => f.some((i) => Q[i][1] > -0.06 && Q[i][1] < 0.27 && Q[i][2] > -0.03)), skinF = headF.filter((f) => !f.some((i) => EAR.has(i))), earF = headF.filter((f) => f.filter((i) => EAR.has(i)).length >= 1);
  const one = smooth(Q, skinF), two = smooth(one.P, one.F), ear = { P: Q, F: earF };
  const tris = []; for (const f of two.F) { const q = f.map((i) => two.P[i]); for (let k = 1; k + 1 < q.length; k++) tris.push([q[0], sub(q[k], q[0]), sub(q[k + 1], q[0])]); }
  // 방향별로 후보 삼각형을 추린다(각도 칸)
  const HALF = NU / 2, cell = new Map(), bin = (d) => [Math.floor((Math.atan2(d[2], d[0]) + Math.PI) / 0.05), Math.floor(Math.acos(Math.max(-1, Math.min(1, d[1]))) / 0.05)];
  for (const t of tris) { const pts = [t[0], [0, 1, 2].map((c) => t[0][c] + t[1][c]), [0, 1, 2].map((c) => t[0][c] + t[2][c])].map((p) => bin(norm(sub(p, HC)))); const lo = [0, 1].map((c) => Math.min(...pts.map((p) => p[c])) - 1), hi = [0, 1].map((c) => Math.max(...pts.map((p) => p[c])) + 1); if (hi[0] - lo[0] > 40) continue; for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) { const k = a * 1000 + b; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(t); } }
  const ray = (d) => { const len = Math.hypot(...d), n = d.map((v) => v / len), b = bin(n); let far = 0; for (const t of cell.get(b[0] * 1000 + b[1]) ?? []) { const h = hit(HC, n, t, 0.4); if (h > far) far = h; } return far / len; };
  const ball = (d) => { const o = sub(HC, [X0, EYE[1], EYE[2]]), a = dot(d, d), b = dot(o, d), c = dot(o, o) - R * R, q = b * b - a * c; return q < 0 ? 0 : (-b + Math.sqrt(q)) / a; };
  const dirOf = (i, j) => { const th = dense(i / NV, CV, KV) * Math.PI, ph = Math.max(4e-4, (dense((HALF + j) / NU, 0, KU) - 0.5) * 2 * Math.PI); return [Math.sin(th) * Math.cos(ph) * HR[0], Math.cos(th) * HR[1], Math.sin(th) * Math.sin(ph) * HR[2]]; };
  // 눈 틈 — 눈알이 살갗보다 앞에 있는 자리. 가장자리까지의 거리로 깊이를 매겨 격자가 성겨도 눈매가 매끈하다
  const T = [], open = [], fine = []; const at = (d) => { const s = ray(d), b = ball(d); return { s, b, in: b > 0 && s < b - 0.004 }; };
  const F = 260; for (let a = 0; a < F; a++) for (let b = 0; b < F; b++) { const y = EYE[1] + (a / F - 0.5) * 0.034, z = EYE[2] + (b / F - 0.5) * 0.044, x = X0 + Math.sqrt(Math.max(0, R * R - (y - EYE[1]) ** 2 - (z - EYE[2]) ** 2)), d = sub([x, y, z], HC); fine.push({ y, z, x, in: at(d).in }); }
  const edge = []; for (let a = 1; a < F - 1; a++) for (let b = 1; b < F - 1; b++) { const c = fine[a * F + b]; if (c.in !== fine[a * F + b + 1].in || c.in !== fine[(a + 1) * F + b].in) edge.push(c); }
  for (let i = 0; i <= NV; i++) for (let j = 0; j <= HALF; j++) { const d = dirOf(i, j), r = at(d); let t = r.s; if (r.b > 0) { const p = [0, 1, 2].map((c) => HC[c] + d[c] * r.b); let near = 1; for (const e of edge) near = Math.min(near, Math.hypot(p[1] - e.y, p[2] - e.z, (p[0] - e.x))); if (r.in) t = r.b - Math.min(0.0045, near * 0.9) / Math.hypot(...d); else if (near < 0.004) t = Math.max(t, r.b + Math.min(0.0012, near * 0.9) / Math.hypot(...d)); } if (d[1] < -0.045) { const under = (s) => HC[1] + d[1] * s - (0.003 + 0.043 * Math.min(1, Math.max(0, (0.083 - HC[0] - d[0] * s) / 0.075))); let a = 0.3, b = 1.5; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (under(m) > 0) a = m; else b = m; } if (!(t > 0.3) || t > a) t = a; } T.push(t > 0.3 && t < 1.42 && d[2] * t < 0.0775 ? t : NaN); open.push(r.in ? 1 : 0); }
  // 혼자 튀는 칸은 둘레의 가운데 값으로(눈 틈 둘레는 빼고)
  { const N = [...T]; for (let i = 1; i < NV; i++) for (let j = 0; j < HALF; j++) { const k = i * (HALF + 1) + j, d = dirOf(i, j), y = HC[1] + d[1] * T[k], z = d[2] * T[k]; if (Number.isNaN(T[k]) || Math.hypot((y - EYE[1]) / 0.011, (z - EYE[2]) / 0.017) < 1) continue; const l = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = T[(i + a) * (HALF + 1) + Math.abs(j + b)]; if (!Number.isNaN(v)) l.push(v); } l.sort((a, b) => a - b); const m = l[l.length >> 1]; if (Math.abs(T[k] - m) > 0.009) N[k] = m; } T.splice(0, T.length, ...N); }
  // 귀를 들어낸 자리는 둘레에서 메운다 — 구멍 가장자리는 들쭉날쭉해 두 칸 더 비우고, 메운 뒤 고른다
  for (let n = 0; n < 2; n++) { const N = [...T]; for (let i = 1; i < NV; i++) for (let j = HALF >> 1; j <= HALF; j++) { const k = i * (HALF + 1) + j; if ([k - 1, k + 1, k - HALF - 1, k + HALF + 1].some((m) => Number.isNaN(T[m]))) N[k] = NaN; } T.splice(0, T.length, ...N); }
  const gap = T.map((v) => Number.isNaN(v));
  for (let n = 0; n < 400; n++) { let left = 0; const N = [...T]; for (let i = 0; i <= NV; i++) for (let j = 0; j <= HALF; j++) { const k = i * (HALF + 1) + j; if (!Number.isNaN(T[k])) continue; let s = 0, c = 0; for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && a <= NV && b >= 0 && b <= HALF) { const v = T[a * (HALF + 1) + b]; if (!Number.isNaN(v)) { s += v; c++; } } if (c) N[k] = s / c; else left++; } T.splice(0, T.length, ...N); if (!left) break; }
  for (let n = 0; n < 160; n++) { const N = [...T]; for (let i = 1; i < NV; i++) for (let j = 1; j < HALF; j++) { const k = i * (HALF + 1) + j; if (gap[k]) N[k] = (T[k - 1] + T[k + 1] + T[k - HALF - 1] + T[k + HALF + 1]) / 4; } T.splice(0, T.length, ...N); }
  // 귀 밑 턱뼈가 머리통보다 넓게 나오지 않게 폭을 누른다(부드러운 한계)
  for (let i = 1; i < NV; i++) for (let j = 0; j <= HALF; j++) { const k = i * (HALF + 1) + j, d = dirOf(i, j), y = HC[1] + d[1] * T[k], z = d[2] * T[k], cap = 0.055 + 0.025 * sm(0.01, 0.1, y), soft = 0.008; if (y < 0.115 && z > cap - soft) T[k] *= (cap - soft + soft * Math.tanh((z - cap + soft) / soft)) / z; }
  // 턱 모서리(귀 밑 뒤쪽)는 턱 밑 막이와 볼이 만나 혹이 진다 — 그 둘레만 고른다
  for (let n = 0; n < 320; n++) { const N = [...T]; for (let i = 1; i < NV; i++) for (let j = 1; j < HALF; j++) { const k = i * (HALF + 1) + j, d = dirOf(i, j), x = HC[0] + d[0] * T[k], y = HC[1] + d[1] * T[k], w = sm(0.07, 0.046, x) * sm(0.092, 0.074, y) * sm(0.012, 0.03, y); if (w > 0) N[k] = T[k] * (1 - 0.8 * w) + 0.2 * w * (T[k - 1] + T[k + 1] + T[k - HALF - 1] + T[k + HALF + 1]); } T.splice(0, T.length, ...N); }
  // 그늘 — 겉면마다 바깥 반구가 얼마나 트였나(3cm 안)
  const near = []; for (const t of tris) { const c = [0, 1, 2].map((k) => t[0][k] + (t[1][k] + t[2][k]) / 3); if (c[0] > 0.02) near.push({ t, c }); }
  const AO = T.map((t, n) => { if (!(t > 0)) return 1; const i = Math.floor(n / (HALF + 1)), j = n % (HALF + 1), d = dirOf(i, j), p = [0, 1, 2].map((c) => HC[c] + d[c] * t); if (p[0] < 0.03) return 1; const q = (a, b) => { const m = Math.min(NV, Math.max(0, a)) * (HALF + 1) + Math.min(HALF, Math.max(0, b)), e = dirOf(Math.floor(m / (HALF + 1)), m % (HALF + 1)); return [0, 1, 2].map((c) => HC[c] + e[c] * (T[m] > 0 ? T[m] : 1)); }; let nn = norm(cross(sub(q(i + 1, j), q(i - 1, j)), sub(q(i, j + 1), q(i, j - 1)))); if (dot(nn, d) < 0) nn = nn.map((v) => -v); const o = p.map((v, c) => v + nn[c] * 0.0012), list = near.filter((e) => Math.abs(e.c[0] - o[0]) < 0.034 && Math.abs(e.c[1] - o[1]) < 0.034 && Math.abs(e.c[2] - o[2]) < 0.034); let free = 0, all = 0; for (let k = 0; k < 40; k++) { const h = 1 - (k + 0.5) / 40, a = k * 2.39996, s = Math.sqrt(1 - h * h), u = norm(Math.abs(nn[1]) < 0.9 ? cross([0, 1, 0], nn) : cross([1, 0, 0], nn)), v = cross(nn, u), w = [0, 1, 2].map((c) => nn[c] * h + (u[c] * Math.cos(a) + v[c] * Math.sin(a)) * s); all += h; let blocked = false; for (const e of list) if (hit(o, w, e.t, 0.03) > 0) { blocked = true; break; } if (!blocked) free += h; } return free / all; });
  for (let n = 0; n < 2; n++) { const B = [...AO]; for (let i = 1; i < NV; i++) for (let j = 0; j < HALF; j++) { const k = i * (HALF + 1) + j, l = j ? k - 1 : k + 1; AO[k] = 0.4 * B[k] + 0.15 * (B[k - HALF - 1] + B[k + HALF + 1] + B[k + 1] + B[l]); } }
  const up = [], col = 13; for (let c = 0; c < col; c++) { const zs = edge.map((e) => e.z), a = Math.min(...zs), b = Math.max(...zs), z = a + (b - a) * c / (col - 1), n = edge.filter((e) => Math.abs(e.z - z) < 0.0009); const y = Math.max(...n.map((e) => e.y)), lo = Math.min(...n.map((e) => e.y)); up.push([+(z - EYE[2]).toFixed(5), +(y - EYE[1]).toFixed(5), +(lo - EYE[1]).toFixed(5)]); }
  const mid = []; for (let y = 0.2; y > 0; y -= 0.004) { let best = 0; for (let i = 0; i <= NV; i++) { const d = dirOf(i, 0), t = T[i * (HALF + 1)]; if (t > 0 && Math.abs(HC[1] + d[1] * t - y) < 0.0022) best = Math.max(best, HC[0] + d[0] * t); } mid.push(y.toFixed(3) + ":" + best.toFixed(4)); }
  console.log(sex, "sy", sy.toFixed(4), "sz", sz.toFixed(4), "눈알", R.toFixed(4), "삼각형", tris.length, "눈 틈 폭", (up.at(-1)[0] - up[0][0]).toFixed(4), "높이", Math.max(...up.map((u) => u[1] - u[2])).toFixed(4)); console.log(" 옆모습", mid.join(" ")); console.log(" 위 눈꺼풀", JSON.stringify(up));
  const ids = [...new Set(ear.F.flat())], re = new Map(ids.map((v, k) => [v, k])), ep = ids.map((v) => ear.P[v]), ei = ear.F.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].map((v) => re.get(v))); const lim = [0, 1, 2].map((c) => [Math.min(...ep.map((q) => q[c])), Math.max(...ep.map((q) => q[c]))].map((v) => +v.toFixed(4))); console.log(" 귀 점", ep.length, "삼각형", ei.length / 3, JSON.stringify(lim));
  out[sex] = { T, AO, R, up, ep, ei };
}
if (!isMainThread) { parentPort.postMessage(out[workerData]); } else {
await Promise.all(["m", "f"].map((sex) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: sex }); w.on("message", (v) => { out[sex] = v; ok(); }); w.on("error", no); })));
const b64 = (arr) => Buffer.from(arr.buffer).toString("base64"), pack = (o) => { const t = new Int16Array(o.T.length), a = new Uint8Array(o.AO.length); o.T.forEach((v, i) => { t[i] = v > 0 ? Math.round((v - 1) * 20000) : 0; a[i] = v > 0 ? Math.round(255 * Math.min(1, o.AO[i])) : 255; }); const e = Int16Array.from(o.ep.flat().map((v) => Math.round(v * 200000))); return `{ r: ${b64Num(o.R)}, lid: ${JSON.stringify(o.up)}, t: "${b64(t)}", ao: "${b64(a)}", ear: "${b64(e)}" }`; }, b64Num = (v) => +v.toFixed(5);
fs.writeFileSync("src/lib/voyage3d/facemap.ts", `// 만든 파일 — design/voyage-models/face-bake.mjs. 손으로 고치지 않는다.
// 사람 기본형(MakeHuman base mesh · targets, CC0 1.0)의 얼굴 앞면을 이 캐릭터의 눈 자리에 맞춰 잰 값이다.
// t = 머리 가운데에서 겉면까지(타원 1 기준, 1/20000), ao = 그늘(0~255), 줄 NV + 1 × 칸 NU / 2 + 1(앞 → 뒤, 오른쪽 반쪽)
export const FACE_GRID = { nu: ${NU}, nv: ${NV}, ku: ${KU}, kv: ${KV}, cv: ${CV} } as const;
export type FaceMap = { r: number; lid: readonly (readonly number[])[]; t: string; ao: string; ear: string };
/** 귀 한쪽의 면(남녀가 같이 쓴다) — ear 는 점 자리(1/200000) */
export const EAR_INDEX = "${b64(Uint16Array.from(out.m.ei))}";
export const FACE_MAP: Record<"m" | "f", FaceMap> = {
  m: ${pack(out.m)},
  f: ${pack(out.f)},
};
`);
console.log("facemap.ts", fs.statSync("src/lib/voyage3d/facemap.ts").size);
}
