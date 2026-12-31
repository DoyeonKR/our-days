// 물고기 · 상어를 새로 짓는 도구(2026-12-04) — 몸통은 거리 함수로 조각(얼굴 · 아가미 · 입까지), 지느러미는 뿌리를 몸에 묻은 얇은 판. 무늬는 3D 자리로 계산해 칠한다.
// 종마다 spec 하나(fishes-build.mjs)만 쓰면 된다. 모든 자리는 '어른 좌표'(꼬리 끝 x −1 ~ 주둥이 x 1)로 적고, 어린 것 · 새끼는 ageMap 이 머리 · 눈을 키우고 지느러미를 줄인다.
//  spec: { key, family, g(0 어른 · .5 · 1 새끼), P:[[x,윗선,아랫선,반폭,초타원]…], eye:{x,y,r,iris,pupil,…}, mouth:[[x,y]…](앞 → 입꼬리), mouthW, gill:(y)=>x, groove:(q)=>깊이(조각 파임), bulge:(q)=>부풀림,
//          (edge(v) — 앞날 줄을 앞으로 미는 만큼. 혹등고래 혹 · under: true — 아랫면을 따로 칠한다. finPaint 가 이름 뒤에 _under 를 붙여 부른다. 범고래 꼬리)
//          fins:[{name, root:[[x]|[x,y]|[x,y,z]…], tip:[[x,y(,z)]…], pair, n, m, th, lens, bow, rig:['dor', 4](지느러미 살 관절 dor_1 ~ dor_4 — 앞에서 뒤로)}], zMax(옆으로 나온 몸) · yMin(아래로 나온 발) · xMin(뒤로 나온 꼬리 — fins 대신 parts 로 조각했을 때), limb:{root,tip:[x,y,z], w:(q)=>[몸 → 발, 발 → 발끝]}(가슴지느러미를 판이 아니라 parts 로 함께 조각한 몸 — 듀공. fin_L · R 관절 자리와 가중치를 여기서 받는다), spikes:{at:[[x,둘레각(,길이 배율)]…], L, r, lay, up(법선을 위로 — 옆으로 난 이빨이 검게 안 보이게), c:[뿌리,끝]}, paint:(q,n,c)=>색, finPaint:(name,u,v,q)=>색, age:{head,deep,eye,fin}, spine:[x…], rough }
import {T, noise, fbm, clamp, smooth, mix3, L3, len, sub, nrm, crossV, addV, hash, tube, spineWeights, hitOf, aoOf, cell, paintEye} from './deps.mjs';
import {smin, smax, grad, surface, simplify, unwrap, paintTexture, writeModel, ellipsoid} from '../../polar/sculpt-kit.mjs';

/** 어른 좌표 ↔ 이 나이의 좌표 */
export function ageMap(S) {
  const g = S.g ?? 0, a = {head: .13, deep: .1, tail: -.08, fin: .28, eye: .62, xo: .42, ...S.age}, k = g * a.head, xo = a.xo, x1 = xo - k; // 아가미 자리 xo 가 x1 로 — 머리가 길어진다
  const X = (x) => x > xo ? L3(x1, 1, (x - xo) / (1 - xo)) : L3(-1, x1, (x + 1) / (xo + 1)), Xi = (x) => x > x1 ? L3(xo, 1, (x - x1) / (1 - x1)) : L3(-1, xo, (x + 1) / (x1 + 1));
  const H = (x) => 1 + g * L3(a.tail, a.deep, smooth(-.5, .6, x));
  return {g, a, fwd: (q) => [X(q[0]), q[1] * H(q[0]), (q[2] ?? 0) * H(q[0])], inv: (p) => { const x = Xi(p[0]), h = H(x); return [x, p[1] / h, p[2] / h]; }, X, Xi, H, finK: 1 - g * a.fin, eyeK: 1 + g * a.eye};
}
const poly = (pts, u) => { // 꺾은선 위 자리(길이 비례 · 캣멀롬으로 부드럽게)
  const n = pts.length; if (n === 1) return pts[0]; const L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + (len(...sub3(pts[i], pts[i - 1])) || 1e-6)); const s = u * L[n - 1]; let i = 0; while (i < n - 2 && s > L[i + 1]) i++; const t = (s - L[i]) / (L[i + 1] - L[i]), P = (k) => pts[Math.max(0, Math.min(n - 1, k))], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), tt = t * t, ttt = tt * t;
  return b.map((_, k) => { const m1 = (c[k] - a[k]) / 2 * (i ? 1 : 2), m2 = (d[k] - b[k]) / 2 * (i < n - 2 ? 1 : 2); return (2 * ttt - 3 * tt + 1) * b[k] + (ttt - 2 * tt + t) * m1 + (-2 * ttt + 3 * tt) * c[k] + (ttt - tt) * m2; });
};
const sub3 = (a, b) => a.map((v, i) => v - b[i]);
/** 곧은 꺾은선(가시 사이가 패인 등지느러미처럼 모서리를 살릴 때) */
const polyL = (pts, u) => { const n = pts.length - 1, s = Math.min(n - 1e-6, u * n), i = Math.floor(s), t = s - i; return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * t); };

export function makeBody(S) {
  const M = ageMap(S), rows = S.P.map((r) => { const h = M.H(r[0]); return [M.X(r[0]), r[1] * h, r[2] * h, r[3] * h * (1 + M.g * (S.age?.fat ?? .04)), r[4] ?? 2]; }), torsoT = tube(rows), e = S.eye, E = e && M.fwd([e.x, e.y, 0]), er = e && e.r * M.eyeK;
  const base = (p) => torsoT(p); let ez = 0; if (e) { let z = .5; while (z > 0 && base([E[0], E[1], z]) > 0) z -= .0005; ez = z - er * (e.sink ?? .45); }
  // 입 — 앞에서 입꼬리까지의 홈. 옆에서 본 꺾은선까지의 거리로
  const mouth = S.mouth?.map((q) => M.fwd([q[0], q[1], 0])), mw = S.mouthW ?? .006, md = S.mouthD ?? .009;
  const mDist = (p) => { let b = 9; for (let i = 0; i < mouth.length - 1; i++) { const a = mouth[i], c = mouth[i + 1], bx = c[0] - a[0], by = c[1] - a[1], t = clamp(((p[0] - a[0]) * bx + (p[1] - a[1]) * by) / (bx * bx + by * by), i ? 0 : -3); b = Math.min(b, len(p[0] - a[0] - bx * t, p[1] - a[1] - by * t)); } return b; };
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = base(p); const q = d < (S.zMax ? .5 : .09) ? M.inv(p) : null;
    if (q) { if (S.bulge) d -= S.bulge(q); if (S.groove) d += S.groove(q); if (S.parts) d = S.parts(d, q, p, M); if (mouth && p[0] > mouth[mouth.length - 1][0] - .03) d += md * smooth(mw * 1.9, mw * .25, mDist(p)); }
    if (e && len(p[0] - E[0], p[1] - E[1]) < er * 2.4) { d = smin(d, ellipsoid(p, [E[0], E[1], ez], [er * 1.04, er * 1.04, er * (e.bulge ?? .62)]), er * .16); d += er * .12 * smooth(.35, 0, Math.abs(len(p[0] - E[0], p[1] - E[1]) / er - 1.16)); }
    return d;
  };
  return Object.assign(f, {M, torso: base, rows, E, er, ez, mDist: mouth ? mDist : null, mouth, at: (x) => { const o = [0, 0, 0]; return rowsAt(rows, x, o); }});
}
const rowsAt = (rows, x) => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const t = clamp((x - rows[i][0]) / (rows[i + 1][0] - rows[i][0])); return [1, 2, 3].map((c) => L3(rows[i][c], rows[i + 1][c], t)); };

/** 비늘 무늬 — 몸 둘레를 감는 어긋난 줄. 돌려주는 값: 밝기 배율 근처(−1 ~ 1) */
export function scalePat(q, R, s, yc = 0) { const a = Math.atan2(q[2], q[1] - yc) * R / s, x = q[0] / s * .86, j = Math.floor(x), dx = x - j; let b = 9, id = 0; for (const k of [0, 1]) { const o = ((j + k) % 2 + 2) % 2 ? .5 : 0, r = Math.round(a - o) + o, jx = .16 * (hash(j + k, r, 1) - .5), d = len((dx - k + .28 + jx) * 1.08, (a - r) * .98); if (d < b) { b = d; id = hash(j + k, r, 5); } } return (1 - 2 * smooth(.3, .64, b)) * .75 + (id - .5) * 1.1; }

/** 살갗 — 크고 작은 밝기 얼룩, 흐르는 결, 은빛의 푸른 · 자줏빛 흔들림. 이게 없으면 플라스틱 장난감처럼 보인다 */
/** 마디 축을 가운데 두고 앞뒤로 번지는 가중치(spec.soft — 옆 마디 간격의 몇 배까지 번지나). 기본(spineWeights)은 축보다 앞쪽 살까지 그 마디를 따라가, 가늘고 긴 상어 꼬리가 헤엄칠 때 마디마다 울퉁불퉁했다(2026-12-31). 안 적으면 예전 그대로다 */
const jointWeights = (xs, k) => {
  const e = xs.length - 1, H = xs.map((x, i) => k * Math.min(i ? xs[i - 1] - x : 9, i < e ? x - xs[i + 1] : 9));
  return (x) => { const Q = xs.map((a, i) => i ? 1 - smooth(a - H[i], a + H[i], x) : 1); for (let i = 1; i <= e; i++) Q[i] = Math.min(Q[i], Q[i - 1]); return xs.map((_, i) => [i, Q[i] - (Q[i + 1] ?? 0)]).filter((w) => w[1] > .004).sort((p, q) => q[1] - p[1]).slice(0, 4); };
};
function skin(c, q, n, k) {
  const big = fbm([q[0] * 4 + 7, q[1] * 7, q[2] * 7], 3) - .5, mid = fbm([q[0] * 17, q[1] * 24 + 3, q[2] * 24], 2) - .5, st = noise(q[0] * 22, q[1] * 150 + q[0] * 6, q[2] * 150) - .5, gr = noise(q[0] * 210, q[1] * 210, q[2] * 210) - .5, hue = fbm([q[0] * 6 + 20, q[1] * 9, q[2] * 9], 2) - .5;
  const b = 1 + k * (.2 * big + .16 * mid + .1 * st + .07 * gr), l = (c[0] + c[1] + c[2]) / 3; return [c[0] * (b + .06 * hue * k), c[1] * (b - .03 * Math.abs(hue) * k), c[2] * (b - .08 * hue * k)].map((v) => l + (v - l) * (S_SAT));
}
const S_SAT = .9;

export async function buildFish(S, OUT) {
  const t0 = Date.now(), f = makeBody(S), M = f.M, g = M.g, SIZE = 1024, H = S.h ?? .0064, hit = hitOf(f);
  const yy = f.rows.reduce((a, r) => [Math.max(a[0], r[1]), Math.min(a[1], r[2]), Math.max(a[2], r[3])], [0, 0, 0]), zc = Math.ceil((Math.max(yy[2], S.zMax ?? 0) + .06) / H) * H, bx0 = Math.min(f.rows[0][0], S.xMin ?? 9) - .03, raw = surface(f, H, [bx0, Math.min(yy[1] - .06, S.yMin ?? 0), -zc], [1.04, yy[0] + .08, zc]);
  const {pos, idx, nor, err} = await simplify(raw, f, S.tris ?? 4300, .02, .004);
  // 뼈 — 다른 물고기와 같은 열 마디(또는 spine 으로 더 촘촘히). 가슴지느러미 뼈는 그 판의 뿌리 · 가운데
  const xs = (S.spine ?? [.84, .5, .16, -.18, -.52, -.86]), names = xs.map((_, i) => i < 6 ? `spine_${i}` : `tail_${i - 5}`), midY = (x) => { const r = rowsAt(f.rows, x); return (r[0] + r[1]) / 2 * (S.midK ?? .6); }, bones = names.map((n, i) => ({name: n, parent: i ? names[i - 1] : null, at: [xs[i], midY(xs[i]), 0]}));
  const top = (x, sg) => { const q = hit([x, sg * .7, 0], [0, -sg, 0]); return q[1]; };
  const fins = S.fins.map((F) => { // 이 나이의 좌표로, 뿌리는 몸에 묻는다
    const sink = F.sink ?? .022, k = F.keep ? 1 : M.finK, root = F.root.map((r) => { if (r.length === 1) { const x = M.X(r[0]), sg = (F.tip.reduce((a, t) => a + t[1], 0) / F.tip.length) > 0 ? 1 : -1; return [x, top(x, sg) - sg * sink, 0]; } const q = M.fwd([r[0], r[1], r[2] ?? 0]); if (F.pair) { const s = hit([q[0], q[1], .6], [0, 0, -1]); return [s[0], s[1], s[2] - sink]; } return q; });
    const rawRoot = F.root.map((r) => r.length === 1 ? [r[0], M.inv([M.X(r[0]), 0, 0])[1], 0] : [r[0], r[1], r[2] ?? 0]), n = F.n ?? 9, m = F.m ?? 5, pt = F.sharp ? polyL : poly;
    // 끝은 어른 자리에서의 뿌리 → 끝 벡터를 나이에 맞춰 줄여 붙인다
    const tipA = F.tip.map((t) => M.fwd([t[0], t[1], t[2] ?? 0])), G = []; for (let i = 0; i < n; i++) { const u = i / (n - 1), R = poly(root, u), T0 = pt(tipA, u), T1 = R.map((v, c) => v + (T0[c] - v) * k), row = []; for (let j = 0; j < m; j++) { const v = j / (m - 1), bow = (F.bow ?? 0) * 4 * v * (1 - v) * len(...sub3(T1, R)); row.push([L3(R[0], T1[0], v) + bow * (F.bowDir?.[0] ?? 1), L3(R[1], T1[1], v) + bow * (F.bowDir?.[1] ?? 0), L3(R[2], T1[2], v) + bow * (F.bowDir?.[2] ?? 0)]); if (F.edge && i === 0) row[j][0] += F.edge(v); } G.push(row); }
    return {F, G, n, m};
  });
  for (const s of ['L', 'R']) { const pf = fins.find((x) => x.F.bone === 'fin') ?? fins.find((x) => x.F.pair); const sg = s === 'L' ? 1 : -1, limb = (k) => { const q = M.fwd(S.limb[k]); return [q[0], q[1], q[2] * sg]; }, mid = (v) => { const a = pf.G[Math.floor(pf.n / 2)][v]; return [a[0], a[1], a[2] * sg]; }; const r = S.limb ? limb('root') : pf ? mid(0) : [.3, 0, .1 * sg], t = S.limb ? limb('tip') : pf ? mid(Math.floor(pf.m * .55)) : [.2, 0, .2 * sg], par = names.reduce((b, nm, i) => i < 6 && Math.abs(xs[i] - r[0]) < Math.abs(xs[names.indexOf(b)] - r[0]) ? nm : b, names[0]); bones.push({name: `fin_${s}`, parent: par, at: r}, {name: `fin_${s}_tip`, parent: `fin_${s}`, at: t}); }
  const rigs = fins.map(({F, G, n}) => { if (!F.rig) return null; const [nm, k] = F.rig, us = Array.from({length: k}, (_, i) => k > 1 ? i / (k - 1) : .5); us.forEach((u, i) => { const a = G[Math.round(u * (n - 1))][0], par = names.reduce((b, x, j) => Math.abs(xs[j] - a[0]) < Math.abs(xs[names.indexOf(b)] - a[0]) ? x : b, names[0]); bones.push({name: `${nm}_${i + 1}`, parent: par, at: [a[0], a[1], 0]}); }); return {nm, k}; });
  if (names.length > 6) { const order = [...names.slice(0, 6), 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', ...names.slice(6), ...rigs.flatMap((q) => q ? Array.from({length: q.k}, (_, i) => `${q.nm}_${i + 1}`) : [])]; bones.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name)); }
  const bi = Object.fromEntries(bones.map((b, i) => [b.name, i])), sw = S.soft ? jointWeights(xs, S.soft) : spineWeights(bones, names), need = fins.reduce((a, {G, n, m, F}) => a, 0);
  // 지느러미 칸 — 아래 띠에 선반으로. 뿌리 길이 × 높이에 비례
  const FD = S.finDens ?? 300; let rx = 2, ry = 2, rh = 0; const place = (w, h) => { if (rx + w + 4 > SIZE) { rx = 2; ry += rh + 4; rh = 0; } const r = {x: rx, y: ry, w, h}; rx += w + 4; rh = Math.max(rh, h); return r; }, rects = fins.map(({G, n, m, F}) => { const w = Math.max(14, Math.min(SIZE / 2, Math.round(Math.max(len(...sub3(G[n - 1][m - 1], G[0][m - 1])), len(...sub3(G[n - 1][0], G[0][0])), .05) * FD))), h = Math.max(12, Math.min(200, Math.round(Math.max(...G.map((r) => len(...sub3(r[m - 1], r[0])))) * FD))); return place(w, h); }), unders = fins.map(({F}, k) => F.under ? place(rects[k].w, rects[k].h) : null), spk = ry + rh + 4, reserve = spk + (S.spikes ? 8 : 0);
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: M.X(S.headX ?? .5), headK: S.headK ?? 1.9, reserve}), limbW = (v) => { const b = sw(pos[v * 3]), z = pos[v * 3 + 2]; if (!S.limb) return b; const [a, e] = S.limb.w(M.inv([pos[v * 3], pos[v * 3 + 1], Math.abs(z)])); if (a < .004) return b; const L = z > 0 ? 'L' : 'R'; return [...b.map(([i, w]) => [i, w * (1 - a)]), [bi[`fin_${L}`], a * (1 - e)], [bi[`fin_${L}_tip`], a * e]].filter((x) => x[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4); }, wts = mesh.src.map(limbW), off = SIZE - reserve;
  // 색
  const ao = aoOf(f, [.006, .015, .035, .07], S.aoK ?? .4), ctx = {f, M, g, scalePat, noise, fbm, cell, mix3, smooth, clamp, L3, len, hash}, eyeHit = f.E && hit([f.E[0], f.E[1], .6], [0, 0, -1]);
  const paint = (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], q = M.inv(p); let c = skin(S.paint(q, n, ctx, P), q, n, S.skin ?? 1); const k = ao(P, n); c = c.map((v) => v * k);
    if (f.mDist && p[0] > f.mouth[f.mouth.length - 1][0] - .012) { const d = f.mDist(p), w = S.mouthW ?? .006; c = mix3(c, S.mouthC ?? [34, 22, 22], smooth(w * 1.05, w * .35, d) * .92); }
    if (eyeHit && len(p[0] - f.E[0], p[1] - f.E[1]) < f.er * 2.7 && p[2] > f.ez * .6) c = paintEye(c, p, eyeHit, f.er, {ax: 1, ay: 1, rim: [22, 20, 20], pupil: .46, lidK: 0, ...S.eye});
    return c;
  };
  const strips = (out) => fins.forEach(({F, G, n, m}, k) => { for (const [r, nm] of [[rects[k], F.name], ...(unders[k] ? [[unders[k], F.name + '_under']] : [])]) for (let y = -2; y < r.h + 2; y++) for (let x = -2; x < r.w + 2; x++) { const u = clamp(x / (r.w - 1)), v = clamp(y / (r.h - 1)), a = u * (n - 1), b = v * (m - 1), i = Math.min(n - 2, Math.floor(a)), j = Math.min(m - 2, Math.floor(b)), P = [0, 1, 2].map((c) => L3(L3(G[i][j][c], G[i + 1][j][c], a - i), L3(G[i][j + 1][c], G[i + 1][j + 1][c], a - i), b - j)), c = S.finPaint(nm, u, v, M.inv(P), ctx), o = ((off + r.y + y) * SIZE + r.x + x) * 3; if (o >= 0 && o + 2 < out.length) for (let q = 0; q < 3; q++) out[o + q] = clamp(Math.round(c[q]), 0, 255); } });
  const png = await paintTexture(mesh, paint, SIZE, (out) => { strips(out); if (S.spikes) for (let y = 0; y < 8; y++) for (let x = 0; x < SIZE; x++) { const c = mix3(S.spikes.c[0], S.spikes.c[1], x / SIZE), o = ((off + spk + y) * SIZE + x) * 3; if (o + 2 < out.length) for (let q = 0; q < 3; q++) out[o + q] = clamp(Math.round(c[q]), 0, 255); } });
  if (S.spikes) for (const [x0, a, kk] of S.spikes.at) { const K = S.spikes, x = M.X(x0), rw = rowsAt(f.rows, x), yc = (rw[0] + rw[1]) / 2, dir = [0, Math.sin(a), Math.cos(a)], o = hit([x, yc + dir[1] * .6, dir[2] * .6], [0, -dir[1], -dir[2]]), nn = nrm(grad(f, o)), d = nrm([-1 + nn[0] * K.lay, nn[1] * K.lay, nn[2] * K.lay]), L = K.L * (kk ?? 1) * (1 - g * .25), t1 = nrm(crossV(d, nn)), t2 = crossV(t1, d), root = addV(o, nn, -K.r * .6), g0 = mesh.P.length / 3, vy = (off + spk + 4) / SIZE, w = sw(o[0]); for (let i = 0; i < 3; i++) { const b = i / 3 * Math.PI * 2, e = [0, 1, 2].map((c) => t1[c] * Math.cos(b) + t2[c] * Math.sin(b)); mesh.P.push(...addV(root, e, K.r)); mesh.N.push(...nrm(addV(addV(e, nn, .5), [0, 1, 0], K.up ?? 0))); mesh.UV.push(4 / SIZE, vy); wts.push(w); } mesh.P.push(...addV(root, d, L)); mesh.N.push(...nrm(addV(addV(d, nn, 1), [0, 1, 0], K.up ?? 0))); mesh.UV.push(1 - 4 / SIZE, vy); wts.push(w); for (let i = 0; i < 3; i++) mesh.I.push(g0 + (i + 1) % 3, g0 + i, g0 + 3); }
  // 판 → 그물
  fins.forEach(({F, G, n, m}, k) => { const r = rects[k], UVa = (i, j, r) => [(r.x + .5 + i / (n - 1) * (r.w - 1)) / SIZE, (off + r.y + .5 + j / (m - 1) * (r.h - 1)) / SIZE]; for (const sg of F.pair ? [1, -1] : [1]) {
    const N = G.map((row, i) => row.map((_, j) => { const a = G[Math.min(n - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], c = G[i][Math.min(m - 1, j + 1)], d = G[i][Math.max(0, j - 1)]; return nrm(crossV(sub3(a, b), sub3(c, d))); })), W = (P, v, u) => { const s = sw(P[0]), rg = rigs[k]; if (rg) { const a = smooth(0, .16, v), x = u * (rg.k - 1), i = Math.min(rg.k - 2, Math.floor(x)), t = rg.k > 1 ? x - i : 0; return [...s.map(([b, w]) => [b, w * (1 - a)]), ...(rg.k > 1 ? [[bi[`${rg.nm}_${i + 1}`], a * (1 - t)], [bi[`${rg.nm}_${i + 2}`], a * t]] : [[bi[`${rg.nm}_1`], a]])].filter((y) => y[1] > .004).sort((y, z) => z[1] - y[1]).slice(0, 4); } if (!F.pair || F.bone === 'body') return s; const L = sg > 0 ? 'L' : 'R', a = smooth(0, .22, v), b = smooth(.35, .85, v); return [...s.map(([i, w]) => [i, w * (1 - a)]), [bi[`fin_${L}`], a * (1 - b)], [bi[`fin_${L}_tip`], a * b]].filter((x) => x[1] > .004).sort((x, y) => y[1] - x[1]).slice(0, 4); };
    const at = [], upY = Math.sign(N.flat().reduce((a, v) => a + v[1], 0)) || 1; for (const side of [1, -1]) { const g0 = mesh.P.length / 3, ur = unders[k] && side * upY < 0 ? unders[k] : r; at.push(g0); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = i / (n - 1), v = j / (m - 1), lens = F.lens ? Math.sqrt(Math.max(0, 4 * u * (1 - u))) ** .9 : 1, th = ((F.th ?? .006) * (1 - v * (F.taper ?? .8)) * lens + .0011) * side, P = G[i][j], q = [P[0] + N[i][j][0] * th, P[1] + N[i][j][1] * th, (P[2] + N[i][j][2] * th) * sg]; mesh.P.push(...q); mesh.N.push(N[i][j][0] * side, N[i][j][1] * side, N[i][j][2] * side * sg); mesh.UV.push(...UVa(i, j, ur)); wts.push(W(P, v, u)); } }
    const [A, B] = at, id = (b, i, j) => b + i * m + j, tri = (a, b, c) => sg > 0 ? mesh.I.push(a, b, c) : mesh.I.push(a, c, b);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { tri(id(A, i, j), id(A, i + 1, j), id(A, i + 1, j + 1)); tri(id(A, i, j), id(A, i + 1, j + 1), id(A, i, j + 1)); tri(id(B, i, j), id(B, i + 1, j + 1), id(B, i + 1, j)); tri(id(B, i, j), id(B, i, j + 1), id(B, i + 1, j + 1)); }
    const edge = (p, q2) => { tri(id(A, ...p), id(A, ...q2), id(B, ...q2)); tri(id(A, ...p), id(B, ...q2), id(B, ...p)); }; for (let j = 0; j < m - 1; j++) { edge([0, j], [0, j + 1]); edge([n - 1, j + 1], [n - 1, j]); } for (let i = 0; i < n - 1; i++) edge([i, m - 1], [i + 1, m - 1]);
  } });
  const r = await writeModel({key: S.key, mesh, wts, bones, png, OUT, roughness: S.rough ?? .5, textureSize: S.tex ?? 768, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/fishkit.mjs)', source: 'proportions by eye; painted procedurally'}});
  console.log(S.key, '→', mesh.I.length / 3, 'tris(몸', idx.length / 3 + ')', 'verts', mesh.P.length / 3, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, 'fin rows', reserve, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
