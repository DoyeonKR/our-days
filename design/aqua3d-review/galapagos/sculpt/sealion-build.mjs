// 바다사자과 다섯(갈라파고스 바다사자 · 물개 · 큰바다사자 · 독도 강치 · 북방물개)의 몸 — 갈라파고스 둘은 2026-12-04 낮, 나머지 셋은 같은 날 밤(KIND 표의 값만 다르다).
// 갈라파고스 바다사자 · 물개 새 몸(2026-12-04) — 앞지느러미로 상체를 세우고 뒷지느러미를 앞으로 돌려 걷는 몸이라, 헤엄 그림에서 깎은 옛 몸(뼈 10개 · 뒷발 관절 없음)으로는 땅에서 납작하게 누울 수밖에 없었다.
// 거리 함수로 한 몸을 조각한다(creature.mjs). 짓는 자세: 몸통 수평 · 앞지느러미는 아래 · 옆으로 45° · 뒷지느러미는 옆 · 뒤로 45° — 헤엄(뒤로 붙이기)과 땅(앞으로 돌려 딛기)의 가운데라 살이 덜 접힌다.
// 관절 22: spine_0 머리 · neck_1 · neck_2 · spine_1 가슴 앞 · spine_2 어깨 · 3 허리 · 4 배 · 5 골반 · 앞다리 넷(fin 어깨 · fin_tip 팔꿈치 · paw 손목 · blade 지느러미 가운데) × 2 · 뒷다리 셋(leg · ankle · toe) × 2. 움직임은 src/lib/aqua3d/sealionmotion.ts
// 비율 · 빛깔은 galapagos/reference 사진을 눈으로 본 것(픽셀은 안 쓴다).
// node design/aqua3d-review/galapagos/sculpt/sealion-build.mjs [키…] [--out 폴더]
import {smax, smin, L3, len, sub, dot, nrm, roundCone, ellipsoid, grad, surface, simplify, unwrap, paintTexture, writeModel} from '../../polar/sculpt-kit.mjs';
import {sealSkin, midLine} from './sealion-skin.mjs';
import {mix3, crossV, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, cell, paintEye, noise, fbm, clamp, smooth} from './creature.mjs';
const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const FAM = ['galapagos_sea_lion', 'galapagos_fur_seal', 'fur_seal', 'steller_sea_lion', 'japanese_sea_lion'], KEYS = args.length ? args : FAM.flatMap((k) => [k, 'juv_' + k, 'fry_' + k]);

/** 종마다 다른 것 — body(x, [윗선, 아랫선, 반폭]) 배율, 얼굴, 빛깔([어른, 어린 것, 새끼]). 카드 그림(public/aqua/fish)의 빛깔 · 얼굴을 눈으로 맞췄다 */
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
/** 종마다 다른 몸 비율(2026-12-25) — 예전엔 다섯 종이 거의 같은 몸에 빛깔만 달랐다(멀리서 보면 한 종). 몸통 줄(윗선 · 아랫선 · 반폭)에 자리마다 배율을 곱한다. 관절 자리는 그대로라 움직임 코드는 안 바뀐다.
 *  neck 목 둘레 · chest 가슴 · belly 배 · hip 엉덩이 · head 머리통 · snoutH/W 주둥이 높이 · 폭(+ 뭉툭, − 뾰족) · brow 이마 · withers 어깨 등선 · dewlap 목 아래 살 */
const SHAPE = {
  // 큰바다사자 수컷 — 목 · 가슴이 몸의 절반을 차지하는 앞이 무거운 몸, 곰처럼 넓고 뭉툭한 주둥이
  steller_sea_lion: {neck: .52, chest: .3, belly: .02, hip: -.16, head: .16, snoutH: .36, snoutW: .46, brow: .03, withers: .14, dewlap: .2},
  // 북방물개 — 작은 머리에 짧고 뾰족한 주둥이, 가파른 이마, 굵은 목, 길쭉한 지느러미발
  fur_seal: {neck: .22, chest: .1, belly: -.02, hip: -.12, head: -.14, snoutH: -.3, snoutW: -.34, brow: .14, withers: .06, dewlap: .06},
  // 독도 강치 수컷 — 큰 몸에 솟은 정수리, 개처럼 긴 주둥이
  japanese_sea_lion: {neck: .2, chest: .12, belly: .03, hip: -.05, head: .05, snoutH: .06, snoutW: .08, brow: 0, withers: .05, dewlap: .06},
  // 갈라파고스 바다사자 — 가장 날씬하고 주둥이가 가늘고 길다
  galapagos_sea_lion: {neck: -.18, chest: -.14, belly: -.16, hip: -.1, head: -.04, snoutH: -.12, snoutW: -.22, brow: -.03, withers: 0, dewlap: -.06},
  // 갈라파고스 물개 — 가장 작고 통통하다. 짧은 목, 큰 머리, 짧고 뾰족한 주둥이, 큰 눈
  galapagos_fur_seal: {neck: .2, chest: .14, belly: .22, hip: .14, head: .1, snoutH: -.22, snoutW: -.24, brow: .16, withers: 0, dewlap: .1},
};
const shapeRow = (r, o, k) => {
  if (!o) return r; const x = r[0], nk = bump(x, .62, .15), sn = smooth(.9, .97, x);
  const g = 1 + k * (o.neck * nk + o.chest * bump(x, .34, .19) + o.belly * bump(x, -.02, .3) + o.hip * bump(x, -.5, .22) + o.head * bump(x, .85, .06));
  return [x, r[1] * (g + k * (o.withers * bump(x, .5, .14) + o.brow * bump(x, .845, .045))) * (1 + k * o.snoutH * sn), r[2] * (g + k * o.dewlap * bump(x, .62, .13)) * (1 + k * o.snoutH * sn * .6), r[3] * g * (1 + k * o.snoutW * sn), r[4]];
};
/** 몸통 줄 사이를 잇는 값 [윗선, 아랫선, 반폭] — 얼굴 부품(뺨 · 눈두덩 · 귀 · 코 · 입)을 종마다 달라진 머리 크기에 맞춰 놓는 데 쓴다 */
const rowAt = (R, x) => { let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], t = clamp((x - a[0]) / (b[0] - a[0])); return [L3(a[1], b[1], t), L3(a[2], b[2], t), L3(a[3], b[3], t)]; };
const FACE = {galapagos_sea_lion: {muz: .92, crest: 0, ear: 1, eye: 1}, galapagos_fur_seal: {muz: .86, crest: 0, ear: 1.35, eye: 1.16}};
const KIND = {
  // 북방물개 — 작은 머리 · 짧고 아래로 처진 뾰족한 주둥이 · 굵은 목 · 아주 긴 지느러미발 · 빽빽한 짙은 털
  fur_seal: {fur: true, fl: 1.2, face: {muz: .8, crest: 0, ear: 1.6, eye: 1.12},
    col: [/* 2026-12-29 시트(mammals/sheets)에서 잰 은회색 몸 · 흰 배 · 갈색 주둥이 */ {back: [98, 98, 100], side: [118, 116, 114], belly: [176, 170, 159], face: [116, 104, 92], muzz: [142, 106, 80], flip: [50, 46, 45], tip: [170, 168, 164]}, /* 어린 것 · 새끼 카드에서 잰 회갈색 */ {back: [100, 92, 82], side: [94, 87, 78], belly: [116, 106, 92], face: [118, 105, 90], flip: [40, 36, 34], tip: [150, 132, 106]}, {back: [82, 79, 75], side: [76, 73, 69], belly: [92, 86, 78], face: [92, 85, 77], flip: [42, 39, 38], tip: [116, 108, 98]} /* 새끼 — 카드 빛(60)대로면 물속에서 새까만 덩어리로 보여 조금 밝혔다 */]},
  // 큰바다사자 — 곰 같은 넓은 주둥이 · 굵은 목의 갈기 · 황금빛 몸 · 검은 지느러미발
  steller_sea_lion: {fur: false, fl: 1.04, mane: 1, face: {muz: 1.38, crest: 0, ear: .85, eye: .94},
    col: [/* 2026-12-29 시트에서 잰 값 — 밝은 황갈색 등 · 짙은 밤색 배와 목 밑 */ {back: [198, 168, 128], side: [172, 138, 100], belly: [92, 64, 46], face: [186, 160, 126], flip: [62, 50, 44], tip: [196, 160, 112]}, /* 카드에서 잰 값 */ {back: [180, 143, 108], side: [160, 126, 94], belly: [140, 108, 80], face: [174, 142, 110], flip: [50, 41, 37], tip: [186, 142, 94]}, {back: [102, 84, 70], side: [84, 68, 57], belly: [76, 61, 52], face: [92, 75, 63], flip: [40, 33, 30], tip: [130, 96, 72]}]},
  // 독도 강치 — 회갈색 큰 몸, 어른 수컷은 정수리가 볼록 솟는다
  japanese_sea_lion: {fur: false, fl: 1.02, face: {muz: 1.1, crest: 1.5, ear: 1, eye: 1},
    col: [/* 2026-12-29 시트에서 잰 값 — 회갈색 등 · 적갈색 배 · 밝은 얼굴과 정수리 */ {back: [112, 104, 98], side: [108, 91, 80], belly: [130, 90, 64], face: [142, 122, 98], crown: [176, 158, 128], flip: [50, 45, 43], tip: [160, 144, 124]}, /* 카드에서 잰 값 */ {back: [104, 92, 80], side: [90, 79, 69], belly: [90, 75, 62], face: [114, 100, 84], flip: [44, 38, 35], tip: [150, 122, 96]}, {back: [110, 92, 78], side: [94, 76, 63], belly: [96, 77, 62], face: [106, 88, 74], flip: [42, 35, 32], tip: [150, 112, 86]}]},
};
/** 시트로 짓는 넷의 앞지느러미 — 어깨에서 바로 벌어지는 한 장의 날개. [길이 자리(판 길이 비율, 음수는 팔 쪽 몸 단위), 앞날, 뒷날, 반두께] (2026-12-29 — 예전엔 둥근 팔 끝에 작은 판이 붙어 손목이 혹처럼 튀어나왔다) */
const WING = [[-.3, .0, -.08, .07], [-.2, .035, -.115, .064], [-.1, .075, -.136, .048], [0, .1, -.14, .034], [.25, .092, -.135, .025], [.5, .072, -.125, .0185], [.72, .042, -.106, .0135], [.88, .004, -.088, .0095], [1, -.045, -.064, .004]];
function spec(key, sheet) {
  const base = key.replace(/^(juv|fry)_/, ''), kind = KIND[base], sh = SHAPE[base];
  const fur = kind ? kind.fur : key.includes('fur_seal'), g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? .5 : 0, m = (a, b) => L3(a, b, g);
  // [x, 윗선, 아랫선, 반폭, 초타원] 꼬리 → 코
  const lion = [[-.745, .03, .002, .01, 2], [-.72, .045, -.015, .026, 2], [-.66, .07, -.05, .06, 2], [-.56, .105, -.095, .1, 2.05], [-.4, .15, -.14, .142, 2.1], [-.2, .188, -.182, .178, 2.1], [0, .212, -.212, .2, 2.1], [.17, .22, -.222, .205, 2.1], [.32, .216, -.21, .192, 2.1],
    [.45, .203, -.175, .165, 2.05], [.56, .19, -.132, .136, 2], [.65, .18, -.096, .116, 2], [.73, .178, -.066, .106, 2], [.79, .186, -.05, .105, 2], [.835, .184, -.046, .1, 2.1], [.875, .162, -.043, .084, 2.15], [.915, .126, -.039, .064, 2.2], [.955, .102, -.034, .051, 2.2], [.985, .088, -.022, .037, 2.2], [1, .062, .008, .012, 2]];
  const furA = [[-.745, .03, .002, .01, 2], [-.72, .045, -.015, .026, 2], [-.66, .075, -.05, .062, 2], [-.56, .112, -.098, .104, 2.05], [-.4, .158, -.142, .146, 2.1], [-.2, .196, -.184, .18, 2.1], [0, .218, -.214, .202, 2.1], [.17, .228, -.226, .208, 2.1], [.32, .228, -.216, .2, 2.1],
    [.45, .22, -.184, .18, 2.05], [.56, .208, -.142, .154, 2], [.65, .196, -.102, .13, 2], [.73, .192, -.07, .115, 2], [.79, .198, -.05, .11, 2], [.83, .192, -.044, .103, 2.1], [.868, .166, -.04, .085, 2.15], [.91, .122, -.034, .058, 2.2], [.952, .094, -.027, .042, 2.2], [.985, .077, -.014, .03, 2.2], [1, .052, .012, .011, 2]];
  // 새끼 — 큰 둥근 머리 · 짧은 주둥이 · 가는 몸
  const pup = [[-.735, .028, .004, .01, 2], [-.71, .042, -.01, .026, 2], [-.65, .064, -.04, .054, 2], [-.55, .095, -.078, .086, 2.05], [-.4, .13, -.115, .118, 2.1], [-.2, .158, -.15, .145, 2.1], [0, .176, -.176, .165, 2.1], [.15, .186, -.188, .172, 2.1], [.28, .19, -.182, .168, 2.1],
    [.4, .192, -.158, .154, 2.05], [.5, .196, -.124, .138, 2], [.59, .206, -.096, .13, 2], [.67, .224, -.08, .134, 2], [.74, .238, -.074, .14, 2], [.81, .238, -.07, .138, 2.1], [.872, .212, -.064, .118, 2.15], [.922, .168, -.054, .09, 2.2], [.962, .132, -.042, .067, 2.3], [.988, .106, -.026, .045, 2.3], [1, .076, .014, .012, 2]];
  const A0 = fur ? furA : lion, A = A0.map((r) => shapeRow(r, sh, 1)), PUP = sheet ? pup.map((r, i) => { const q = shapeRow(r, sh, .3), w = shapeRow(A0[i], {...sh, neck: Math.min(sh.neck, .06), chest: Math.min(sh.chest, .04), withers: 0, dewlap: 0}, .5); return q.map((v, k) => k > 3 ? v : L3(v, w[k], .5)); }) : pup.map((r) => shapeRow(r, sh, .5)), P = (sheet ? sheet.rows(A0) : A).map((r, i) => r.map((q, k) => m(q, PUP[i][k]))), F = kind?.face ?? FACE[base] ?? {muz: 1, crest: 0, ear: 1, eye: 1}, eyeK = F.eye ?? 1, P0 = A0.map((r, i) => r.map((q, k) => m(q, pup[i][k]))), dOf = (x) => { const a = rowAt(P, x), b = rowAt(P0, x); return {top: a[0] - b[0], bot: a[1] - b[1], mid: (a[0] + a[1] - b[0] - b[1]) / 2, w: a[2] / b[2], t: a[0]}; }, fit = {n: dOf(.985), s: dOf(.955), c: dOf(.86), e: dOf(.8), k: dOf(.79), y: dOf(.872)}; // 새끼도 종의 비율을 절반만큼 닮는다(예전엔 다섯 종의 새끼가 같은 몸)
  const shY = m(-.085, -.07), floor = sheet ? Math.min(...[-.25, -.18, -.11].map((x) => rowAt(P, x)[1])) : 0; // 배 바닥 — 시트의 몸은 배가 깊어, 어깨를 옛 높이에 두면 앉고 걸을 때 앞발이 땅에 못 닿아 미끄러진다(2026-12-29 잼)
  const s = m(1, .86), S = [.375, sheet ? (sheet.shoulder ? floor + m(...sheet.shoulder) : Math.min(shY, floor + m(.08, .06))) : shY, m(.135, .112)], E = addV(S, [-.085 * s, -.105 * s, .095 * s]), W = addV(E, [.035 * s, -.115 * s, .105 * s]);
  const fl = sheet ? L3(sheet.fl, 1.04, g * .8) : kind ? L3(kind.fl, 1, g * .6) : fur ? 1.06 : 1, blade = frame(W, [-.5, -.42, .76], [.85, -.08, .5]), bl = .34 * s * fl, bw = .9 * s * m(1, 1.05), T1 = toWorld(blade, [sheet ? Math.max(bl * .5, .17 * s) : bl * .5, -.012, 0]), T2 = toWorld(blade, [bl, -.045, 0]);
  const H = [-.6, m(-.005, 0), m(.052, .045)], K = addV(H, [-.095, -.06 * s, .07 * s]), hb = frame(K, [-.74, -.2, .64], [.3, .55, .5]), hl = .34 * s * (sheet ? L3(sheet.hl, 1, g * .6) : fl), HT1 = toWorld(hb, [hl * .5, 0, 0]), HT2 = toWorld(hb, [hl, 0, 0]);
  const skin = sheet ? {K: sheet, cw: sheet.cw * s, midLine, ageJoint: Math.max(g, .8), /* 시트의 머리가 길어 목 관절을 새끼 자리 쪽으로 — 옛 자리면 눈 바로 뒤에서 꺾인다 */ mouthAt: (x) => { const q = sheet.mouth; let i = 0; while (i < q.length - 2 && x > q[i + 1][0]) i++; const t = clamp((x - q[i][0]) / (q[i + 1][0] - q[i][0]), 0, 1); return L3(q[i][1], q[i + 1][1], t); }} : null;
  const out = {
    key, g, fur, fit, skin, muz: m(F.muz, 1 + (F.muz - 1) * .25), crest: sheet ? 0 /* 볏은 시트에서 잰 윗선에 이미 들어 있다 */ : F.crest * clamp(1 - g * 2), mane: (kind?.mane ?? 0) * (1 - g), arm: kind ? .92 : base === 'galapagos_sea_lion' ? .85 : 0, armC: kind ? (C) => mix3(C.flip.map((v) => v * 1.5 + 10), C.side, .3) : null /* 시트 — 앞다리는 배가 아니라 옆구리 빛, 큰바다사자 · 강치 · 북방물개는 어깨부터 짙은 가죽빛 */, P, S, E, W, blade, bl, T1, T2, H, K, hb, hl, HT1, HT2, s,
    bladeRows: [[-.06, .058 * bw, -.056 * bw, .038 * s, 2], [0, .068 * bw, -.072 * bw, .032 * s, 2], [.08 * bl / .4, .072 * bw, -.096 * bw, .026 * s, 2], [.17 * bl / .4, .064 * bw, -.102 * bw, .0195 * s, 2], [.26 * bl / .4, .046 * bw, -.094 * bw, .0145 * s, 2], [.335 * bl / .4, .018 * bw, -.076 * bw, .0105 * s, 2], [.38 * bl / .4, -.01 * bw, -.064 * bw, .008 * s, 2], [bl, -.034 * bw, -.046 * bw, .004, 2]],
    hindRows: [[-.05, .032 * s, -.032 * s, .03 * s, 2], [0, .04 * s, -.04 * s, .026 * s, 2], [.07 * hl / .285, .052 * s, -.052 * s, .019 * s, 2], [.15 * hl / .285, .063 * s, -.063 * s, .014 * s, 2], [.225 * hl / .285, .072 * s, -.072 * s, .0105 * s, 2.3], [.268 * hl / .285, .072 * s, -.072 * s, .0078 * s, 2.8], [hl, .062 * s, -.062 * s, .004, 3]],
    eye: {x: m(fur ? .868 : .872, .85), y: m(fur ? .112 : .113, .112) + fit.y.top * .6, r: m((fur ? .0232 : .0212) * eyeK, .0298 * (1 + (eyeK - 1) * .5))}, ear: {o: [m(.8, .735), m(fur ? .12 : .115, .13) + fit.e.top * .7, m(.098, .13) * fit.e.w], L: m(fur ? .062 : .045, .05) * F.ear},
    mouth: {y0: m(.022, .02) + fit.s.mid, y1: m(-.004, -.012) + fit.s.mid, x: m(.895, .84)},
    col: kind ? kind.col[g ? g === 1 ? 2 : 1 : 0] : fur ? {back: mix3([60, 58, 54], [60, 55, 51], g), side: mix3([78, 73, 66], [78, 70, 64], g), belly: mix3([104, 94, 82], [98, 86, 74], g), face: mix3([118, 106, 92], [114, 100, 84], g), /* 2026-12-07 갈라파고스 물개 새 시트(몸 56,55,51 · 배 53,49,46 — 짙은 숯빛 갈색)에 맞춰 어른만 어둡게. 예전 어른 등 [84,77,69] 은 올리브 갈색으로 보였다 */ flip: [44, 39, 37], tip: [178, 158, 130]}
      : {back: mix3([128, 104, 72], [96, 80, 66], g), side: mix3([166, 133, 90], [128, 106, 84], g), belly: mix3([210, 184, 150], [164, 138, 108], g), face: mix3([192, 157, 110], [162, 134, 104], g), /* 2026-12-29 시트의 꿀빛 몸 · 옅은 배 */ flip: [62, 52, 46], tip: [198, 160, 112]},
  };
  if (sheet) { // 눈 · 귀 · 입 · 코 — 시트에서 짚은 자리(다 큰 것)와 새끼 자리 사이
    const pe = [.853, .108 + fit.y.top * .4], e = sheet.eyeAt, a = sheet.earAt, r = rowAt(P, m(a[0], .735));
    out.eye = {x: m(e[0], pe[0]), y: m(e[1], pe[1]), r: m(sheet.eyeR, Math.max(.0248, sheet.eyeR * 1.02))}; out.ear = {o: [m(a[0] + .012, .735), m(a[1] + .006, .12), r[2] * .86], L: out.ear.L}; out.noseY = m(sheet.noseAt[1], .092 + fit.n.top); out.mouth.x = m(sheet.mouth[0][0], .868);
    out.wing = WING.map(([x, a1, b1, t]) => [x <= 0 ? x * s : x * bl, a1 * out.skin.cw, b1 * out.skin.cw, t * s, 2]);
  }
  return out;
}
/** 날개 판을 어깨 높이로 올려 잇고(뿌리), 끝은 뒤로 휜다 — 조각과 칠이 같은 좌표를 쓴다 */
const wingBend = (S, q) => { q[2] -= .1 * S.s * clamp(-q[0] / (.27 * S.s), 0, 1.2) ** 2; q[1] += .15 * Math.max(0, q[0]) ** 2; };
function makeSdf(S) {
  const torsoT = tube(S.P), bladeT = tube(S.wing ?? S.bladeRows), hindT = tube(S.hindRows), g = S.g;
  const torso = (p) => torsoT([p[0], p[1], p[2]]);
  // 앞지느러미 — 끝으로 갈수록 뒤로 휘고, 뒷날은 손가락마다 살짝 물결. 판 길이 .4 → .34 · 폭 0.9배(2026-12-07 시트 — 위에서 볼 때 몸길이의 4분의 1쯤, 예전엔 노처럼 커 보였다)
  const wing = (p) => { let d = smin(roundCone(p, S.S, S.E, .092 * S.s, .06 * S.s), roundCone(p, S.E, S.W, .056 * S.s, .026 * S.s), .05); const q = toLocal(S.blade, p); if (q[0] > -.36 * S.s) { wingBend(S, q); if (q[1] < -.06) q[1] += .006 * S.s * Math.cos(q[0] / S.bl * 17) * smooth(.25, .7, q[0] / S.bl); d = smin(d, bladeT(q), .05); } return d; };
  const fore = S.wing ? wing : (p) => { let d = smin(roundCone(p, S.S, S.E, .1 * S.s, .074 * S.s), roundCone(p, S.E, S.W, .072 * S.s, .052 * S.s), .05); const q = toLocal(S.blade, p); if (q[0] > -.08) { q[1] += .00 + .15 * Math.max(0, q[0]) ** 2; if (q[1] < -.03) q[1] += .0035 * Math.cos(q[0] * 62); d = smin(d, bladeT(q), .03); } return d; };
  const hind = (p) => { let d = roundCone(p, S.H, S.K, .062 * S.s, .036 * S.s); const q = toLocal(S.hb, p); if (q[0] > -.08) { const u = clamp(q[0] / S.hl), w = .072 * S.s; q[0] -= .022 * S.s * u * (Math.cos(q[1] / w * Math.PI * 2.05) - .4); d = smin(d, hindT(q), .024); } return d; };
  const foreG = (p) => p[0] > -.2 && p[0] < .62 && p[2] > .0, hindG = (p) => p[0] < -.4;
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])]; let d = torso(p) - .0075 * (noise(p[0] * 5 + 3, p[1] * 7, p[2] * 7 + 1) - .5) * smooth(.86, .7, p[0]);
    if (foreG(p)) d = smin(d, fore(p), .05);
    if (hindG(p)) d = smin(d, hind(p), .035);
    if (p[0] > (S.skin ? .5 : .6)) {
      const k = L3(1, 1.06, g), hx = L3(0, -.035, g), hy = L3(0, .006, g), F = S.fit, bk = Math.min(1, F.s.w * 1.25); // bk — 주둥이가 가는 종은 수염 볼 · 턱도 같이 좁힌다(예전 크기 그대로면 좁은 주둥이 옆으로 혹처럼 튀어나온다)
      d = smin(d, ellipsoid(p, [.955 + hx * .3, .036 + hy + F.s.mid, L3(S.fur ? .03 : .035, .042, g) * S.muz * bk], [.038 * Math.sqrt(S.muz), .034 * S.muz * Math.max(.8, bk), .026 * k * S.muz * bk]), .022); // 수염 볼
      if (S.crest > 0) d -= .026 * S.crest * Math.exp(-(((p[0] - .785) / .058) ** 2) - (p[2] / .062) ** 2) * smooth(.02, .85, p[1] / F.k.t); // 정수리 볏(수컷) — 머리 살을 밀어 올린다(2026-12-29 예전의 얹은 타원은 테두리가 고리처럼 보였다)
      d = smin(d, ellipsoid(p, [.945 + hx * .4, -.012 + hy + F.s.bot * .9, 0], [.045, .022, .03 * bk]), .02); // 아래턱
      d = smin(d, ellipsoid(p, [.86 + hx, .055 + hy + F.c.mid, L3(.072, .092, g) * F.c.w], [.06, .05, .03 * Math.min(1, F.c.w)]), .035); // 뺨
      d = smin(d, ellipsoid(p, [S.eye.x - .012, S.eye.y + S.eye.r * .95, L3(.06, .084, g) * F.y.w], [.034, .011, .02]), .016); // 눈두덩
      const ec = S.ez ?? .07; d = smin(d, ellipsoid(p, [S.eye.x, S.eye.y, ec], [S.eye.r, S.eye.r, S.eye.r * .8]), .007);
      d = smax(d, -ellipsoid(p, [1.008, S.noseY != null ? S.noseY - .002 : L3(S.fur ? .072 : .084, .09, g) + F.n.top, .0165 * Math.min(1, F.n.w)], [.016, .0085, .0075]), .004); // 콧구멍
      // 귀 — 뒤 · 아래로 눕는 작은 말린 귓바퀴
      const e = S.ear, t = [e.o[0] - e.L, e.o[1] - e.L * .42, e.o[2] + e.L * .34]; d = smin(d, roundCone(p, e.o, t, .0125, .0065), .012);
    }
    return d;
  };
  return Object.assign(f, {torso, fore, hind});
}
const SPINE = ['spine_0', 'neck_1', 'neck_2', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5'];
function skeleton(S) {
  const m = (a, b) => L3(a, b, S.skin ? S.skin.ageJoint : S.g), at = [[m(.79, .7), m(.058, .07)], [m(.7, .61), m(.05, .05)], [m(.6, .52), m(.028, .03)], [m(.49, .43), m(.012, .015)], [.36, .004], [.1, 0], [-.18, 0], [-.46, .004]];
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [par, ns, ps] of [['spine_2', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], [S.S, S.E, S.W, S.T1]], ['spine_5', [`leg_${s}`, `ankle_${s}`, `toe_${s}`], [S.H, S.K, S.HT1]]]) ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
  const order = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'neck_1', 'neck_2', 'paw_L', 'paw_R', 'blade_L', 'blade_R', 'leg_L', 'leg_R', 'ankle_L', 'ankle_R', 'toe_L', 'toe_R'];
  return order.map((n) => B.find((b) => b.name === n));
}
function painter(S, f) {
  const C = S.col, ao = aoOf(f), hit = hitOf(f), eye = hit([S.eye.x + .004, S.eye.y, .3], [0, 0, -1]), g = S.g;
  // 털 결 — 머리에서 꼬리로 흐르는 가는 줄(몸 둘레 각 · 길이)
  const streak = (p, n, k) => { const a = Math.atan2(p[1], p[2]); let s = 0; for (let i = 0; i < 5; i++) s += noise(p[0] * 26 + i * .42 + 9, a * 46 * k + i * .13, p[2] * 8); return s / 5 - .5; };
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])], dt = f.torso(p), fk = p[0] < .62 && p[0] > -.3 ? smooth(.012, .05, dt - Math.max(0, f.fore(p))) : 0, hk = p[0] < -.45 ? smooth(.004, .035, dt - Math.max(0, f.hind(p))) : 0, up = n[1], big = fbm([P[0] * 3.1, P[1] * 4, P[2] * 3.1], 3) - .5, med = fbm([P[0] * 11 + 3, P[1] * 11, P[2] * 11], 3) - .5;
    const K = S.skin?.K, vy = p[1] / .2 + big * (K ? .3 : .55); let c = mix3(C.belly, C.side, smooth(-.75, -.05, vy)); c = mix3(c, C.back, smooth(.05, .85, vy)); c = c.map((v) => v * (1 + (K ? .1 : .16) * med + .1 * big));
    const hx = smooth(L3(.74, .66, g), L3(.9, .84, g), p[0]); c = mix3(c, C.face, hx * smooth(.16, -.02, p[1]) * .75);
    if (K) c = K.body(P, n, rowAt(S.P, p[0]), g, c, fk); else {
    if (C.muzz) c = mix3(c, C.muzz, smooth(.9, .97, p[0]) * .8); if (C.crown) c = mix3(c, C.crown, .8 * Math.exp(-(((p[0] - .79) / .07) ** 2) - (p[2] / .06) ** 2) * smooth(.3, .8, up));
    const st = streak(p, n, 1), st2 = noise(P[0] * 70, P[1] * 180, P[2] * 180) - .5; c = c.map((v) => v * (1 + (S.fur ? .5 : .24) * st + (S.fur ? .16 : .07) * st2));
    if (S.fur && !KIND[S.key.replace(/^(juv|fry)_/, '')]) c = mix3(c, [188, 172, 146], .3 * smooth(.1, .3, st) * smooth(-.3, .5, up)); else if (S.fur) c = mix3(c, C.tip, .16 * (1 - g) * smooth(.1, .3, st) * smooth(-.3, .5, up)); // 서리 낀 듯한 겉털 끝
    if (S.mane > 0) { const mk = S.mane * smooth(.34, .5, p[0]) * smooth(.86, .74, p[0]); c = c.map((v) => v * (1 + mk * (.6 * st + .05 - .1 * smooth(.02, .2, -st)))); } // 목 갈기 — 굵고 긴 털
    // 목덜미 접힌 주름
    const nk = smooth(.4, .52, p[0]) * smooth(.8, .68, p[0]); { const w = fbm([p[0] * 6, p[1] * 5 + 7, p[2] * 5], 2) - .5, l = Math.sin(p[0] * 66 + w * 26 + p[1] * 10); c = c.map((v) => v * (1 - .1 * nk * smooth(.8, .99, l) * smooth(.5, .7, noise(p[0] * 9, p[1] * 11, p[2] * 11 + 4)))); }
    }
    // 지느러미발 — 털 없는 검은 가죽, 잔주름과 손가락 결, 뒷날은 옅게
    if (K) {
      if (fk > 0) { const q = toLocal(S.blade, p); wingBend(S, q); const w = rowAt(S.wing, clamp(q[0], -.3 * S.s, S.bl)), u = clamp((q[0] + .12 * S.s) / (S.bl + .12 * S.s)), v = clamp((q[1] - (w[0] + w[1]) / 2) / Math.max(.01, (w[0] - w[1]) / 2), -1, 1), tan = mix3(S.armC ? S.armC(C) : mix3(C.side, C.back, .3), C.flip.map((x) => x * 1.25 + 8), smooth(.12, .55, u)); c = mix3(c, K.fin(u, v, dot(n, S.blade.C), g, tan.map((x) => x * (1 + .25 * med))), smooth(0, .8, fk) * smooth(...K.armU, q[0] / S.bl) /* 팔뚝까지는 몸 털이 이어지고 거기서 천천히 지느러미 살로 */); }
      if (hk > 0) { const q = toLocal(S.hb, p), u = clamp((q[0] + .05) / (S.hl + .05)), w = .072 * S.s, tan = mix3(S.armC ? S.armC(C) : C.side, C.flip.map((x) => x * 1.25 + 8), smooth(.05, .4, u)); c = mix3(c, K.foot(u, clamp(q[1] / w, -1, 1), g, tan.map((x) => x * (1 + .25 * med))), hk); for (let i = -2; i <= 2; i++) { const d = len((q[0] - S.hl * .63) / .008, (q[1] - i * w * .41) / .004); if (q[2] > -.02) c = mix3(c, [150, 138, 122], smooth(1.15, .8, d) * .6); } }
    } else {
    if (fk > 0) { const q = toLocal(S.blade, p), u = clamp(q[0] / S.bl), bare = smooth(-.02, .12, q[0]) * fk, lines = .5 + .5 * Math.cos((q[1] * 210 - u * 5) * (1 - .25 * u)); let k = mix3(C.flip, C.flip.map((v) => v * 1.55 + 12), .28 * lines + .4 * (med + .5) * .6); k = mix3(k, C.side, .45 * smooth(.5, 0, u) * smooth(0, .03, q[1])); if (S.arm) c = mix3(c, S.armC ? S.armC(C).map((v) => v * (1 + .3 * med + .3 * st)) : mix3(C.side, C.back, .3 + med), fk * S.arm); c = mix3(c, k, bare); c = c.map((v) => v * (1 - .14 * bare * smooth(.6, 1, Math.sin(q[0] * 95 + med * 9)))); }
    if (hk > 0) { if (S.armC) c = mix3(c, S.armC(C).map((v) => v * (1 + .3 * med)), hk * S.arm); const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl), bare = smooth(0, .07, q[0]) * hk, w = .072 * S.s, lines = .5 + .5 * Math.cos(q[1] / w * Math.PI * 2.05); let k = mix3(C.flip.map((v) => v * .8), C.flip.map((v) => v * 1.8 + 14), lines * .8 + .3 * med); c = mix3(c, k, bare); for (let i = -2; i <= 2; i++) { const d = len((q[0] - S.hl * .63) / .009, (q[1] - i * w * .41) / .0045); if (q[2] > -.02) c = mix3(c, [206, 190, 164], smooth(1.15, .8, d) * .8); } } // 발톱
    }
    c = c.map((v) => v * ao(P, n));
    if (p[0] > L3(.74, .66, g)) {
      const nx = L3(0, -.02, g);
      // 코 — 콧등 끝 검은 가죽
      const nd = len((p[0] - 1.002) / (.034 * S.muz), (p[1] - (S.noseY ?? L3(S.fur ? .072 : .085, .092, g) + S.fit.n.top)) / .024, p[2] / (.036 * clamp(S.fit.n.w, .62, 1.2))); c = mix3(c, [26, 22, 22], smooth(1.1, .8, nd)); if (nd < 1) c = mix3(c, [70, 64, 64], .5 * smooth(.5, .9, up));
      // 입 — 수염 볼 아래를 돌아 눈 밑까지, 끝이 살짝 올라간다
      const b = clamp((1 - p[0]) / (1 - S.mouth.x)), my = (K && g < 1 ? L3(S.skin.mouthAt(p[0]), 0, g) : 0) + (K ? g : 1) * L3(S.mouth.y0, S.mouth.y1, smooth(.1, .75, b)) + (K ? g : 1) * .016 * smooth(.7, 1, b), on = smooth(S.mouth.x - .006, S.mouth.x + .012, p[0]), dl = Math.abs(p[1] - my); c = mix3(c, c.map((v) => v * .6), on * smooth(.014, .004, dl) * .5); c = mix3(c, [24, 18, 18], on * smooth(.0052, .002, dl) * .92);
      // 수염 자리 — 볼에 줄지은 점
      const wx = (p[0] - (.952 + nx)) / .0115, wy = (p[1] - .036 - S.fit.s.mid) / .0105; if (Math.abs(wx) < 3.2 && Math.abs(wy) < 2.4 && p[2] > .012) { const d = len(wx - Math.round(wx), wy + .25 * Math.round(wx) - Math.round(wy + .25 * Math.round(wx))); c = mix3(c, [40, 30, 26], smooth(.28, .14, d) * .75); }
      // 귓속
      const e = sub(p, [S.ear.o[0] - S.ear.L * .25, S.ear.o[1] - S.ear.L * .14, S.ear.o[2] + .012]); c = mix3(c, C.back.map((v) => v * .6), smooth(.02, .008, len(...e)) * .6);
      // 눈 — 크고 까만 젖은 눈, 안쪽 눈물 자국
      c = mix3(c, [40, 31, 27], .55 * smooth(.02, .006, len((p[0] - eye[0] - S.eye.r * 1.2) / 1.6, p[1] - eye[1] + S.eye.r * .65)) * (p[2] > .03 ? 1 : 0));
      c = paintEye(c, p, eye, S.eye.r, {lid: C.back.map((v) => v * .5), lidR: 1.75, lidK: .7, rim: [13, 11, 11], iris: [[34, 22, 18], [66, 44, 34]], pupil: .62, ax: 1.06, ay: .94});
    }
    return c;
  };
}
/** 수염 — 볼에 뿌리를 묻은 가는 삼각뿔 */
const SIZE = 1024, RES = 12, ROW = (SIZE - 6) / SIZE;
function strips(out) { for (let y = SIZE - RES; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const t = x / SIZE, c = mix3([92, 78, 64], [232, 222, 202], smooth(0, .5, t)), o = (y * SIZE + x) * 3; for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]); } }
function whiskers(S, f, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0'), hit = hitOf(f);
  for (const sg of [1, -1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const x = .968 - k * .0125 - r * .003, y = .055 - r * .0105 + S.fit.s.mid, b = hit([x, y, .2], [0, 0, -1]), L = L3(.085, .06, S.g) * (.65 + .35 * hash(r, k, 1)) * (k === 3 ? 1.15 : 1), d = nrm([.22 - k * .22, -.42 - r * .1 + .25 * hash(k, r, 2), .9]), root = addV(b, d, -.006), s = nrm(crossV(d, [0, 1, 0])), u = crossV(s, d), rr = .0021, base = mesh.P.length / 3, ring = [0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return [0, 1, 2].map((j) => root[j] + (s[j] * Math.cos(a) + u[j] * Math.sin(a)) * rr); });
    const mid = addV(addV(root, d, L * .55), [0, -.004, 0]), tip = addV(addV(root, d, L), [-.006, -.016, 0]), ring2 = ring.map((q) => [0, 1, 2].map((j) => mid[j] + (q[j] - root[j]) * .6));
    const M = (q) => [q[0], q[1], q[2] * sg]; for (const [q, t] of [...ring.map((q) => [q, 0]), ...ring2.map((q) => [q, .5]), [tip, .98]]) { mesh.P.push(...M(q)); mesh.N.push(...M(nrm(addV(sub(q, root), [0, .6, .2], .004)))); mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW); wts.push([[bi, 1]]); }
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, F = (a, b2, c) => sg > 0 ? mesh.I.push(base + a, base + b2, base + c) : mesh.I.push(base + a, base + c, base + b2); F(i, j, 3 + i); F(j, 3 + j, 3 + i); F(3 + i, 3 + j, 6); }
  }
}
async function build(key) {
  const K = await sealSkin(key.replace(/^(juv|fry)_/, '')), S = spec(key, K), t0 = Date.now(); const prof = tube(S.P); // 눈알 깊이 — 머리 옆면에 얹는다
  { let z = .2; while (prof([S.eye.x, S.eye.y, z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .18; }
  const f = makeSdf(S), raw = surface(f, .0068, ...(K ? [[-1.04, -.62, -.8024], [1.04, .3728, .8024]] /* 긴 지느러미 끝이 상자에 잘리지 않게 */ : [[-1.04, -.46, -.6664], [1.04, .3728, .6664]])); const {pos, idx, nor, err} = await simplify(raw, f, 6400, .02, .004);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE), side = (a) => [a.map((n) => n.replace('_L', '_L')), a.map((n) => n.replace('_L', '_R'))];
  const W = skinWeights({pos, idx, bones, torso: f.torso, spine: sw, iters: 10, keepOf: (p) => p[0] > .82 ? .9 : .5, limbs: [
    {names: side(['fin_L', 'fin_L_tip', 'paw_L', 'blade_L']), d: f.fore, pts: [S.S, S.E, S.W, S.T1, S.T2], soft: [.045, .035, .05], gate: (p) => p[0] < .64 && p[0] > -.3 ? smooth(S.S[2] - .04, S.S[2] + .07, p[2]) : 0, w: .045},
    {names: side(['leg_L', 'ankle_L', 'toe_L']), d: f.hind, pts: [S.H, S.K, S.HT1, S.HT2], soft: [.035, .045], gate: (p) => p[0] < -.48 ? smooth(.0, .05, p[2]) : 0, w: .03},
  ]});
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: L3(.78, .68, S.g), headK: 2.3, reserve: RES}), wts = mesh.src.map((v) => top4(W, nb, v)), png = await paintTexture(mesh, painter(S, f), SIZE, strips); whiskers(S, f, bones, mesh, wts);
  const r = await writeModel({key, mesh, wts, bones, png, OUT, roughness: S.fur ? .8 : .58, extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/galapagos/sculpt/sealion-build.mjs)', source: K ? 'measured and coloured from the reference sheet (sealion-sheets.mjs)' : 'proportions by eye from galapagos/reference; painted procedurally'}});
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · verts', mesh.P.length / 3, 'charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
for (const k of KEYS) await build(k);
