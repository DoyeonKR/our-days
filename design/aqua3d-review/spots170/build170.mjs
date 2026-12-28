// spots170 카드 → GLB(2026-12-27 시험) — cardfish/build.mjs 를 고치지 않고 그대로 쓴다.
//   node design/aqua3d-review/spots170/build170.mjs [--out 폴더] key…      (기본 폴더 design/aqua3d-review/out/spots170-pilot)
// build.mjs · outline.mjs 는 카드 자리(public/aqua/fish · cardfish/src)와 hints.json 자리를 글자로 박아 두었고, CLI 는 models.json 에 없는 종을 못 짓는다.
// 그래서 실행할 때마다 두 파일을 읽어 세 군데만 바꾼 사본을 _gen/ 에 쓰고 그것을 부른다(원본이 고쳐지면 그대로 따라온다 · 바꿀 글자를 못 찾으면 멈춘다).
//   1) 카드: spots170/cards/src/<key>.webp(1024) → spots170/cards/<key>.webp(512) → 원래 자리 순으로 찾는다
//   2) 힌트: hints.json 위에 spots170/hints170.json 을 덮는다(추적 파일은 안 건드린다)
//   3) 계열: hints170.json 의 fam(움직임 · 굵기를 빌릴 기존 계열). body · widthRatio · barbel 은 힌트가 이긴다
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'; import {pathToFileURL} from 'node:url'; import path from 'node:path';
const D = 'design/aqua3d-review', HERE = `${D}/spots170`, GEN = `${HERE}/_gen`, CARDS = `${HERE}/cards`;
const swap = (src, pairs, name) => { for (const [a, b] of pairs) { const n = src.split(a).length - 1; if (n !== 1) throw Error(`${name}: 바꿀 자리 '${a.slice(0, 50)}…' 가 ${n}번 나온다 — 원본이 바뀌었다, build170.mjs 를 맞춰라`); src = src.replace(a, () => b); } return src; };
export async function builder() {
  if (process.env.GEN_KEEP) return import(pathToFileURL(path.resolve(`${GEN}/build.mjs`)).href); // 여러 갈래로 지을 때 — 첫 갈래가 쓴 사본을 그대로(동시에 쓰면 반쯤 쓴 파일을 읽는다)
  mkdirSync(GEN, {recursive: true});
  const outline = swap(readFileSync(`${D}/cardfish/outline.mjs`, 'utf8'), [
    ['const big = `design/aqua3d-review/cardfish/src/${key}.webp`; let s = sharp(existsSync(big) ? big : `public/aqua/fish/${key}.webp`);', 'const big = [`' + CARDS + '/src/${key}.webp`, `' + CARDS + '/${key}.webp`, `design/aqua3d-review/cardfish/src/${key}.webp`].find((f) => existsSync(f)); let s = sharp(big ?? `public/aqua/fish/${key}.webp`);'],
    ['const bare = `design/aqua3d-review/cardfish/src/${key}-body.webp`', 'const bare = [`' + CARDS + '/src/${key}-body.webp`, `design/aqua3d-review/cardfish/src/${key}-body.webp`].find((f) => existsSync(f)) ?? `-`'],
    ['for (let j = 0; j < 2; j++) p[j] = 3; return p; };', 'for (let j = 0; j < 2; j++) if (p[j]) p[j] = 3; return p; };'], // 등 · 뒷지느러미가 꼬리자루까지 이어진 종은 거기서 지느러미 끝으로 튀지 않게
  ], 'outline.mjs');
  const build = swap(readFileSync(`${D}/cardfish/build.mjs`, 'utf8'), [
    ["from '../polar/sculpt-kit.mjs'", "from '../../polar/sculpt-kit.mjs'"],
    ['HINT = JSON.parse(readFileSync(`${HERE}/hints.json`, \'utf8\'))', 'HINT = {...JSON.parse(readFileSync(`${HERE}/hints.json`, \'utf8\')), ...JSON.parse(readFileSync(\'' + HERE + '/hints170.json\', \'utf8\'))}'],
    ['source: `public/aqua/fish/${key}.webp`', 'source: `' + CARDS + '/${key}.webp`'],
    // 배지느러미가 가슴 아래까지 온 종(남극암치 · 망둑어 무리)은 그걸 가슴지느러미로 읽어 옆 부채를 안 붙였다 → 옆에 붙은 것만 가슴지느러미로 센다(2026-12-28)
    ["rt = [pu + .003, ry + s * L * .13]", "rt = [pu + .003 - (S.body === 'shark' ? 0 : L * .17 * s * s), ry + s * L * .125]"], /* 가슴지느러미 뿌리를 둥글게 — 곧은 세로줄이면 네모 모서리가 보인다(2026-12-28) */
  ["if (!G.some((g) => g.type === 'pect')) G.push(", "if (!G.some((g) => g.type === 'pect' && g.side)) for (const g of G) if (g.type === 'pect') g.type = 'pelvic'; if (!G.some((g) => g.type === 'pect')) G.push("],
    // 눕는 가자미(2026-12-28, 힌트 lay: 1) — 오른쪽(눈 있는 쪽)이 위로 오게 X 축으로 90° 눕힌다: 가슴지느러미는 몸에 붙이고, 아래쪽 눈은 위쪽 눈 옆(등 쪽 · 조금 뒤)으로 옮긴다
    ["  const png = await sharp(img, {raw: {width: SIZE, height: SIZE, channels: 3}}).png().toBuffer(), r = await writeModel(", `  if (S.lay) {
    let y0 = 1e9, y1 = -1e9; for (let v = 1; v < P.length; v += 3) { y0 = Math.min(y0, P[v]); y1 = Math.max(y1, P[v]); } const ym = (y0 + y1) / 2, half = S.layHalf ?? .05, sq = (z) => Math.abs(z) > half ? Math.sign(z) * (half + (Math.abs(z) - half) * .1) : z;
    const isEye = (v) => UV[v * 2] < 72 / SIZE && UV[v * 2 + 1] > (SIZE - 74) / SIZE, moved = new Set(), er = S.eyeBall[2]; for (let v = 0; v < P.length / 3; v++) { if (isEye(v)) { if (P[v * 3 + 2] < 0) { moved.add(v); P[v * 3 + 2] *= -1; NN[v * 3 + 2] *= -1; P[v * 3] -= er * 1.6; P[v * 3 + 1] += er * 5.2; } } else P[v * 3 + 2] = sq(P[v * 3 + 2]); }
    for (let i = 0; i < I.length; i += 3) if (moved.has(I[i])) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
    for (const A of [P, NN]) for (let v = 0; v < A.length; v += 3) { const y = A[v + 1] - (A === P ? ym : 0), z = A[v + 2]; A[v + 1] = z; A[v + 2] = -y; }
    for (const b of bones) { const [x, y, z] = b.at; b.at = [x, sq(z), -(y - ym)]; }
  }
  const png = await sharp(img, {raw: {width: SIZE, height: SIZE, channels: 3}}).png().toBuffer(), r = await writeModel(`],
    // 사진에서 아래로 처진 가슴지느러미(2026-12-28, 힌트 pecTurn 라디안) — 무늬는 사진 자리 그대로 두고 입체 자리만 뿌리 가운데를 축으로 뒤로 돌려 편다
    ["const Q = g.grid.map((row, i) => { const R0 = row[0];", "const Q = ((g.poly || g.side) && S.pecTurn ? (() => { const r = g.grid.map((q) => q[0]), cu = (r[0][0] + r.at(-1)[0]) / 2, cy = (r[0][1] + r.at(-1)[1]) / 2, c = Math.cos(S.pecTurn), s = Math.sin(S.pecTurn); return g.grid.map((row) => row.map(([u, y]) => [cu + (u - cu) * c - (y - cy) * s, cy + (u - cu) * s + (y - cy) * c])); })() : g.grid).map((row, i) => { const R0 = row[0];"],
    // 몸에 접혀 사진에 안 보이는 가슴지느러미(힌트 pec) — 한 색의 두툼한 혀 모양이던 것을 부채꼴로: 위 살이 길고 아래로 짧아지며, 살 끝이 막보다 조금 나오고, 살은 짙게 · 막은 옅게. 색은 종마다 사진에서 잰 그 자리의 평균(pecFan 0 이면 옛 그대로)
    ["rr = S.body === 'shark' ? L * (1 - .72 * ((1 - s) / 2) ** 1.15) : L * (1 - .3 * Math.abs(s) ** 2.2 * (s < 0 ? 1.25 : .9)), rt = [pu + .003 - (S.body === 'shark' ? 0 : L * .17 * s * s), ry + s * L * .125]", "pf = S.pecFan !== 0, rr = pf ? L * (1.05 - .16 * ((1 - s) / 2) ** 7 - .47 * ((1 + s) / 2) ** 1.7) * (i % 2 ? .96 : 1) : L * (1 - .3 * Math.abs(s) ** 2.2 * (s < 0 ? 1.25 : .9)), rt = [pu + .003 - L * (pf ? .08 : .17) * s * s, ry + s * L * (pf ? .085 : .125)]"],
    // 납작한 몸에서는 위 살이 등보다 높이 솟아 반대편 지느러미가 뿔처럼 보인다 → 위 살 끝이 몸 높이의 위쪽 36% 아래에 오도록 부채를 통째로 내린다
    ["const [pu, pv, L, ang, wd = .34] = pc, [a, b] = at(pu), ry = L3(a, b, pv), n = 9,", "const [pu, pv, L, ang0, wd = .34] = pc, [a, b] = at(pu), ry = L3(a, b, pv), ang = S.pecFan === 0 ? ang0 : ang0 + clamp(Math.asin(clamp((a + (b - a) * .36 - ry + L * .1) / (L * .89), -1, 1)) - (ang0 - wd * 1.3), 0, .6), n = 9,"],
    // 옆으로 벌리는 몫도 줄여 뒤로 눕힌다(52도 → 42도) — 비스듬히 볼 때 반대편 지느러미가 머리 위로 넘어오지 않게
    ["(S.pecK ?? (shk ? 1 : 1.38)), fl = S.flare ?? (shk ? 1.02 : .92)", "(S.pecK ?? (shk ? 1 : S.pecFan !== 0 ? 1.12 : 1.38)), fl = S.flare ?? (shk ? 1.02 : S.pecFan !== 0 ? .74 : .92)"],
    ["an = ang + s * wd, pf", "an = ang + s * wd * (S.pecFan !== 0 ? 1.3 : 1), pf"],
    ["g.type === 'pect' ? .008 :", "g.type === 'pect' ? (g.side && !g.poly && S.pecFan !== 0 ? .0045 : .008) :"],
    ["g.side && S.pecGain ? card(u, yy)", "g.side && !g.poly && S.pecFan !== 0 ? (() => { const c0 = [0, 0, 0], e1 = (r.q[2] - r.q[0]) / (r.w - 1) / 3, e2 = (r.q[3] - r.q[1]) / (r.h - 1) / 3; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const q2 = pecInk(g, u + a * e1, yy + b * e2); for (let k = 0; k < 3; k++) c0[k] += q2[k] / 9; } return c0; })() : g.side && S.pecGain ? card(u, yy)"],
    ["  G.forEach((g, i) => { const r = rect[i]; for (let y = -2;", "  const pecInk = (g, u, y) => { const [pu, , L] = H.pec ?? [.7, .62, .15], ry = g.ry, ang = g.ang; if (!g.mean) { const s = [0, 0, 0]; let n = 0; for (let a = .35; a <= .8; a += .05) for (let b = -.5; b <= .5; b += .125) { const an = (H.pec?.[3] ?? ang) + b * .22, c0 = card(pu - Math.cos(an) * L * a, ry + Math.sin(an) * L * a); for (let k = 0; k < 3; k++) s[k] += c0[k]; n++; } g.mean = s.map((v) => v / n); } const wd = (H.pec?.[4] ?? .34) * 1.3, dx = pu - u, dy = y - ry, rr = len(dx, dy) / L, s = (Math.atan2(dy, Math.max(1e-4, dx + L * .22)) - ang) / wd * 1.25, nr = clamp(Math.round(L * W / 26) + .4, 3, 8.4), f = Math.abs(((s * nr + 50.5) % 1) * 2 - 1), ray = smooth(.62, .12, f) * L3(1, .72, smooth(.5, 1, rr)), mem = smooth(.12, .7, rr), m = g.mean, mx = Math.max(...m), sat = (mx - Math.min(...m)) / Math.max(1, mx), lt = m.map((v) => L3(v, L3(mx, 236, .5), .46 * (1 - .85 * smooth(.35, .8, sat))) * L3(1, 1.12, sat)); return m.map((v, k) => L3(L3(v * .9, lt[k], mem), v * .56, Math.min(1, ray) * L3(.45, .8, mem)) * (1 - .12 * smooth(.25, 0, rr))); };\n  G.forEach((g, i) => { const r = rect[i]; for (let y = -2;"],
    // 빨판상어 머리 위 빨판(2026-12-28, 힌트 disc [가운데 u, 반길이 u, 반너비(몸 반너비의 몇 배)]) — 옆모습 사진엔 안 보이는 자리라 정수리 텍스처에 가로 빗살 · 가운데 줄 · 살 테두리를 그린다
    ["p = crown(S.snap ? Math.max(u, o.ped + .004) : u, th, p);", "p = crown(S.snap ? Math.max(u, o.ped + .004) : u, th, p); if (S.disc && th < Math.PI / 2) { const [dc, dr, dz] = S.disc, a0 = (u - dc) / dr, b0 = Math.sin(th) / dz, e0 = len(a0, b0), k0 = smooth(1.02, .97, e0); if (k0 > 0) { const sl = .5 + .5 * Math.sin((a0 * 11 + b0 * .5) * 2 * Math.PI), rim = smooth(.82, .88, e0), mid = smooth(.1, .05, b0), c0 = [L3(52, 150, sl), L3(48, 140, sl), L3(48, 130, sl)].map((v, i) => L3(L3(v, [40, 37, 38][i], mid), [172, 163, 150][i], rim)); p = p.map((v, i) => L3(v, c0[i], k0)); } }"],
    // 등지느러미 실가시(2026-12-28, 힌트 thread: [[[u, v] …] …] 밑동 → 끝) — 막에 얹으면 실 사이가 판으로 메워진다. 가운데 면에 선 가는 띠로 따로 세운다
    // 삼발이고기 배지느러미 버팀 다리 · 가슴지느러미 더듬이(2026-12-28, 힌트 stilt · feeler) — 같은 실을 좌우 한 쌍으로 세우고, 멀어질수록 옆으로 벌린다(thz = [밑동 반너비 몫, 길이 대비 벌림])
    ["if (!pair) return [X(u), Y(y), 0];", "if (!pair) return [X(u), Y(y), 0]; if (g.thz) return [X(u), Y(y), (half(R0[0]) * g.thz[0] + 2 * len(u - R0[0], y - R0[1]) * g.thz[1]) * sg];"],
    ["  if (H.fila) {", "  for (const [A, KD] of [...(H.thread ?? []).map((q) => [q, null]), ...(H.stilt ?? []).map((q) => [q, S.stiltZ ?? [.3, .5]]), ...(H.feeler ?? []).map((q) => [q, S.feelerZ ?? [.7, .6]])]) { const P0 = A.map(([u, v]) => [u, v * R]), D = [0]; for (let i = 1; i < P0.length; i++) D.push(D[i - 1] + len(P0[i][0] - P0[i - 1][0], P0[i][1] - P0[i - 1][1])); const n = 3, m = 10, at2 = (g) => { let i = 0; while (i < D.length - 2 && g > D[i + 1]) i++; const f = clamp((g - D[i]) / (D[i + 1] - D[i])); return [L3(P0[i][0], P0[i + 1][0], f), L3(P0[i][1], P0[i + 1][1], f)]; }; G.push({type: KD ? 'pelvic' : 'dorsal', up: !KD, fila: 1, thr: 1, ...(KD ? {thz: KD} : {}), n, m, ru: [P0[0][0], P0[0][0]], AL: .3, grid: Array.from({length: n}, (_, i) => Array.from({length: m}, (_, j) => { const v = j / (m - 1), c0 = at2(v * D.at(-1)), e = at2(Math.min(1, v + .06) * D.at(-1)), f = at2(Math.max(0, v - .06) * D.at(-1)), d = nrm([e[0] - f[0], e[1] - f[1], 0]), o2 = (1 - i / (n - 1) * 2) * (S.threadW ?? .0052) * (1 - .72 * v); return [c0[0] - d[1] * o2, c0[1] + d[0] * o2]; }))}); }\n  if (H.fila) {"],
    ["rw = Math.ceil((q2[2] - q2[0]) * W * sc) + 1, h = Math.ceil((q2[3] - q2[1]) * W * sc) + 1;", "rw = g.thr ? 6 : Math.ceil((q2[2] - q2[0]) * W * sc) + 1, h = g.thr ? 6 : Math.ceil((q2[3] - q2[1]) * W * sc) + 1;"],
  ], 'build.mjs');
  for (const [f, text] of [['outline.mjs', outline], ['build.mjs', build]]) if (!existsSync(`${GEN}/${f}`) || readFileSync(`${GEN}/${f}`, 'utf8') !== text) writeFileSync(`${GEN}/${f}`, text); // 같으면 안 쓴다 — 여러 벌을 동시에 지을 때 쓰다 만 파일을 옆 빌드가 읽어 멈췄다
  return import(pathToFileURL(path.resolve(`${GEN}/build.mjs`)).href + `?t=${Date.now()}`);
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('spots170/build170.mjs')) {
  const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : `${D}/out/spots170-pilot`, {cardFish} = await builder(), H = JSON.parse(readFileSync(`${HERE}/hints170.json`, 'utf8'));
  for (const key of args) { try { const fam = H[key]?.fam ?? key.replace(/^(fry|juv)_/, ''), r = await cardFish(key, fam, OUT); console.log(key, `fam=${fam}`, r.tris, Math.round(r.bytes / 1024) + 'KB', r.fins); } catch (e) { console.log('실패', key, e.stack.split('\n').slice(0, 4).join(' | ')); } }
}
