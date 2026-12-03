// 갈라파고스 개체를 새로 짓는 공용 도구(2026-12-04) — polar/sculpt-kit.mjs(거리 함수 조각) 위에 '아무 방향으로 뻗은 납작한 관'(지느러미발 · 날개 · 다리), 가지마다 자동 가중치, 얇은 지느러미 판, 공용 무늬를 더했다.
// 쓰는 곳: 같은 폴더의 <종>-build.mjs. 규칙은 design/ANIMAL-3D-GUIDE.md.
import {noise, fbm, clamp, smooth} from '../../polar/kit.mjs';
import {L3, len, sub, dot, nrm, smin, profiler} from '../../polar/sculpt-kit.mjs';
export const mix3 = (a, b, t) => [L3(a[0], b[0], t), L3(a[1], b[1], t), L3(a[2], b[2], t)];
export const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const addV = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** 자리 o 에서 a 방향으로 뻗고 b 쪽이 앞날인 틀 */
export function frame(o, a, b) { const A = nrm(a), k = dot(b, A), B = nrm([b[0] - A[0] * k, b[1] - A[1] * k, b[2] - A[2] * k]); return {o, A, B, C: crossV(A, B)}; }
export const toLocal = (f, p) => { const q = sub(p, f.o); return [dot(q, f.A), dot(q, f.B), dot(q, f.C)]; };
export const toWorld = (f, q) => [0, 1, 2].map((i) => f.o[i] + f.A[i] * q[0] + f.B[i] * q[1] + f.C[i] * q[2]);
/** 관 — rows [길이 자리, 앞날(+), 뒷날(−), 반두께, 초타원]. 로컬 좌표 (길이, 폭, 두께) 로 잰다. warp 로 끝을 물결지게 */
export function tube(rows) {
  const prof = profiler(rows), o = [0, 0, 0, 0], x0 = rows[0][0], x1 = rows[rows.length - 1][0];
  return (q) => {
    prof(q[0], o); const h = Math.max(1e-4, (o[0] - o[1]) / 2), cy = (o[0] + o[1]) / 2, w = Math.max(1e-4, o[2]), e = o[3];
    const dy = Math.abs(q[1] - cy) / h, dz = Math.abs(q[2]) / w, r = (dy ** e + dz ** e) ** (1 / e), gr = len(dy / h, dz / w) || 1;
    const d = r < 1e-6 ? -Math.min(h, w) : (r - 1) * r / gr * (r > .05 ? 1 : .05), ex = Math.max(x0 - q[0], q[0] - x1, 0); return ex > 0 ? len(Math.max(d, 0), ex) : d;
  };
}
/** 사슬 위 자리 → 마디마다 몫. pts 관절 자리들(마지막은 끝), soft 마디 사이 섞이는 폭 */
export function chainW(p, pts, soft) {
  let best = 1e9, s = 0, acc = 0; const Ls = [];
  for (let i = 0; i < pts.length - 1; i++) { const ba = sub(pts[i + 1], pts[i]), L = len(...ba) || 1e-6, pa = sub(p, pts[i]), t = clamp(dot(pa, ba) / (L * L), i ? 0 : -.8, i === pts.length - 2 ? 1.5 : 1), d = len(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t); if (d < best) { best = d; s = acc + t * L; } acc += L; Ls.push(acc); }
  const n = pts.length - 1, w = new Array(n).fill(0); let rem = 1; for (let i = 0; i < n - 1; i++) { const k = smooth(Ls[i] - soft[i], Ls[i] + soft[i], s); w[i] = rem * (1 - k); rem *= k; } w[n - 1] = rem; return w;
}
/** 척추 가중치 — 이름 목록(머리 → 꼬리)의 x 로 두 마디 사이를 부드럽게 */
export function spineWeights(bones, names) {
  const s = names.map((n) => { const i = bones.findIndex((b) => b.name === n); return [i, bones[i].at[0]]; }), e = s.length - 1;
  return (x) => { if (x >= s[0][1]) return [[s[0][0], 1]]; if (x <= s[e][1]) return [[s[e][0], 1]]; let i = 0; while (i < e - 1 && x < s[i + 1][1]) i++; const t = clamp((s[i][1] - x) / (s[i][1] - s[i + 1][1])), q = t * t * (3 - 2 * t); return [[s[i][0], 1 - q], [s[i + 1][0], q]]; };
}
/** 가지(팔다리)가 있는 몸의 가중치. limbs: {names:[L 이름들, R 이름들], d(p 좌우 접은 자리) 거리, pts, soft, gate(p) 0~1(그 가지가 생기는 곳), w 섞이는 폭} */
export function skinWeights({pos, idx, bones, torso, spine, limbs, iters = 8, keepOf}) {
  const n = pos.length / 3, nb = bones.length, bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), W = new Float32Array(n * nb);
  for (let v = 0; v < n; v++) {
    const P = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]], sg = P[2] >= 0 ? 0 : 1, p = [P[0], P[1], Math.abs(P[2])], w = W.subarray(v * nb, v * nb + nb); let used = 0; const dt = torso(p);
    for (const l of limbs) { const g = l.gate ? l.gate(p) : 1; if (g <= 0) continue; const k = clamp(g * smooth(-(l.w ?? .035), l.w ?? .035, dt - l.d(p))) * (1 - used); if (k <= 0) continue; const c = chainW(p, l.pts, l.soft); l.names[sg].forEach((nm, i) => { w[bi[nm]] += k * c[i]; }); used += k; }
    for (const [b, q] of spine(p[0], p)) w[b] += q * (1 - used);
  }
  const nbr = Array.from({length: n}, () => new Set()); for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { nbr[idx[t + a]].add(idx[t + b]); nbr[idx[t + b]].add(idx[t + a]); }
  let cur = W; for (let it = 0; it < iters; it++) { const nx = new Float32Array(cur.length); for (let v = 0; v < n; v++) { const keep = keepOf ? keepOf([pos[v * 3], pos[v * 3 + 1], Math.abs(pos[v * 3 + 2])]) : .5, k = nbr[v].size ? (1 - keep) / nbr[v].size : 0; for (let b = 0; b < nb; b++) { let s = 0; for (const u of nbr[v]) s += cur[u * nb + b]; nx[v * nb + b] = (nbr[v].size ? keep : 1) * cur[v * nb + b] + k * s; } } cur = nx; }
  return cur;
}
export const top4 = (W, nb, v) => [...W.subarray(v * nb, v * nb + nb)].map((w, i) => [i, w]).filter((x) => x[1] > .004).sort((a, b) => b[1] - a[1]).slice(0, 4);
/** 면을 찾는다 — 자리 p 에서 d 방향으로 거리 함수를 따라 */
export const hitOf = (f) => (p, d) => { let q = [...p]; for (let i = 0; i < 120; i++) { const v = f(q); if (v < 4e-4) break; q = addV(q, d, v * .8); } return q; };
/** 주름 · 오목한 곳의 그늘 */
export const aoOf = (f, steps = [.008, .02, .045, .09], k = .42) => (P, n) => { let occ = 0, wt = 1; for (const h of steps) { occ += wt * clamp((h - f([P[0] + n[0] * h, P[1] + n[1] * h, P[2] + n[2] * h])) / h); wt *= .72; } return 1 - k * clamp(occ / 2); };
/** 칸 잡음 — [가장자리 0 ~ 가운데 1, 칸마다 다른 값] */
export function cell(x, y, z, jit = .72) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let a = 9, b = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const X = ix + i, Y = iy + j, Z = iz + k, d = len(X + .5 + jit * (hash(X, Y, Z) - .5) - x, Y + .5 + jit * (hash(Y, Z, X) - .5) - y, Z + .5 + jit * (hash(Z, X, Y) - .5) - z); if (d < a) { b = a; a = d; id = hash(X + 3, Y + 7, Z + 1); } else if (d < b) b = d; } return [clamp((b - a) / .42), id, a]; }
/** 동물 눈 — 중심 e, 반지름 r. 둥근 눈동자 · 홍채 · 반짝임. c 위에 덧칠해 돌려준다. o: {iris:[안, 밖], pupil(0~1), lid, rim, shine, slit(세로 배율)} */
export function paintEye(c, p, e, r, o) {
  const ex = p[0] - e[0], ey = p[1] - e[1], ez = p[2] - e[2], d3 = len(ex, ey, ez) / r; if (d3 > 2.6) return c;
  if (o.lid) c = mix3(c, o.lid, smooth(o.lidR ?? 1.7, 1.05, d3) * (o.lidK ?? .8));
  const q = len(ex / (o.ax ?? 1), ey / (o.ay ?? 1)) / r; c = mix3(c, o.rim ?? [14, 13, 13], smooth(1.04, .93, q));
  const ir = len(ex, ey) / r, pu = o.pupil ?? .5; if (o.iris) c = mix3(c, mix3(o.iris[0], o.iris[1], clamp((ir - pu) / (.95 - pu)) * .9 + .2 * noise(p[0] * 600, p[1] * 600, 3)), smooth(.93, .84, q) * smooth(pu - .03, pu + .05, len(ex / (o.px ?? 1), ey / (o.py ?? 1)) / r));
  return mix3(c, [246, 248, 250], smooth(.24, .12, len(ex - r * .22, ey - r * .36) / r) * (o.shine ?? 1) + .35 * smooth(.16, .06, len(ex + r * .28, ey + r * .3) / r) * (o.shine ?? 1));
}
export {noise, fbm, clamp, smooth};
