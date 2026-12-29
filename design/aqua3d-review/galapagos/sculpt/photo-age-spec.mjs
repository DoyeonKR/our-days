// photo-age.mjs 의 종별 값 — 눈 자리(어른 좌표) · 나이에 따른 몸 · 실제 어린 무늬
export default function (SPEC, {noise, fbm, clamp, smooth, mix3, L3, len, cell, mul, sat, blueSpots}) {
  const lum = (c) => (c[0] + c[1] + c[2]) / 3, yellow = (c) => smooth(30, 90, Math.min(c[0], c[1]) - c[2]) * smooth(110, 160, c[1]);
  // 자리돔 — 어린 것은 검푸른 몸에 등 · 머리에 파란 점
  SPEC.galapagos_damselfish = {eye: [.808, .079, .058], mag: .5, fat: .08, age: {head: .12, deep: .03}, color: (c, q, g) => { const y = yellow(c); let k = mix3(c, mix3(mul([34, 40, 70], lum(c) / 46), c, .35), .75 * g * (1 - y)); k = mix3(k, [66, 150, 255], (1 - y) * smooth(.2, .7, g) * smooth(-.06, .04, q[1] - .05) * Math.max(blueSpots(q, .07, .25), .0)); return k; }};
  SPEC.mandarinfish = {eye: [.78, .108, .052], mag: .34, fat: .1, age: {head: .13, deep: .02}, color: (c, q, g) => sat(c, 1 + .18 * g)};
  SPEC.moorish_idol = {eye: [.594, 0, .052], mag: .42, fat: .08, age: {head: .13, deep: -.04, tail: -.1, xo: .35}, color: (c, q, g) => mix3(c, sat(c, 1.2), g)};
  // 킹 엔젤 — 새끼는 주황빛 앞몸에 뒤로 파란 세로줄, 자라며 검푸르게
  SPEC.king_angelfish = {eye: [.85, .115, .043], mag: .4, fat: .1, age: {head: .12, deep: -.04}, color: (c, q, g) => {
    const [x, y] = q, L = lum(c), white = smooth(150, 190, L) * smooth(60, 30, Math.max(...c) - Math.min(...c)), keep = Math.max(white, yellow(c)), b = clamp(.55 + L / 130, .6, 1.5); let k = mix3([92, 50, 28], [226, 130, 34], smooth(-.3, .35, x)); k = mix3(k, [240, 178, 60], smooth(.55, .9, x) * .5); k = mul(k, b);
    const t = (x + .1 * (y * 2) ** 2 + .02) / .135, f = Math.abs(t - Math.round(t)), on = smooth(.02, -.04, x + .1 * (y * 2) ** 2 + .02 + .03) * smooth(-.62, -.56, x) * smooth(.46, .4, Math.abs(y)); k = mix3(k, [58, 140, 255], on * smooth(.17, .09, f)); if (x > .5) k = mix3(k, [58, 140, 255], smooth(.016, .007, Math.abs(len(x - .85, y - .115) - .085)) * (x < .86 ? .9 : 0)); return mix3(c, k, (1 - keep) * (g > .75 ? 1 : .5)); }};
  SPEC.spanish_hogfish = {eye: [.73, .069, .046], mag: .55, fat: .1, age: {head: .12, deep: .02}, color: (c, q, g) => sat(c, 1 + .1 * g)};
  // 혹머리 비늘돔 — 새끼는 혹이 없고 풀빛 갈색에 흰 점이 세로로 다섯 줄
  SPEC.bumphead_parrotfish = {eye: [.754, .1625, .034], mag: .9, fat: .06, age: {head: .05, deep: 0}, hump: (x) => L3(1, .56, smooth(.42, .97, x)), color: (c, q, g) => {
    const [x, y] = q, L = lum(c); let k = mix3(c, mul([126, 132, 86], L / 118), .85 * g); k = mix3(k, mul(k, .72), g * .6 * smooth(.45, .7, fbm([x * 5, y * 6, q[2] * 5 + 2], 3))); for (const [i, X] of [-.42, -.18, .06, .3, .52].entries()) { const t = (y - .03 * i) / .115, d = len(x - X - .1 * y * y, (t - Math.round(t)) * .115); k = mix3(k, [240, 240, 222], g * smooth(.021, .012, d) * smooth(.36, .3, Math.abs(y)) * .9); } return k; }};
  SPEC.goliath_grouper = {eye: [.777, .121, .025], mag: 1.1, fat: .04, age: {head: .08, deep: .02}, color: (c, q, g) => { const L = lum(c), d = smooth(105, 70, L); let k = mix3(sat(c, 1.28), mul(c, .62), d); k = mix3(k, mul(k, 1.16), 1 - d); return mix3(c, k, g); }};
  // 나폴레옹 — 새끼는 혹이 없고 옅은 풀빛, 비늘마다 짙은 세로 줄, 눈 앞뒤로 검은 줄 둘
  SPEC.napoleon_wrasse = {eye: [.677, .142, .034], mag: .95, fat: .05, age: {head: .05, deep: .0}, hump: (x) => L3(1, .62, smooth(.25, .8, x)), color: (c, q, g) => {
    const [x, y] = q, L = lum(c); let k = mix3(c, mul([176, 190, 140], clamp(.35 + L / 105, .5, 1.35)), .8 * g); const t = x / .055, r = Math.round(y / .05), o = (r & 1) * .5, f = Math.abs(t - o - Math.round(t - o)); k = mix3(k, [70, 84, 62], g * .75 * smooth(.2, .1, f) * smooth(.6, .5, x) * smooth(-.8, -.7, x) * smooth(.42, .3, Math.abs(y / .05 - r)));
    for (const [s, dy] of [[.34, .012], [.16, -.022]]) { const yl = .142 + dy + (.677 - x) * s; k = mix3(k, [20, 22, 22], g * smooth(.009, .004, Math.abs(y - yl)) * smooth(.44, .48, x) * smooth(.64, .62, x)); } for (const dy of [.02, -.016]) k = mix3(k, [20, 22, 22], g * smooth(.008, .004, Math.abs(y - (.142 + dy - (x - .677) * .5))) * smooth(.71, .73, x) * smooth(.88, .84, x)); return k; }};
  // 붉은도미(2026-12-04 V4) — 어린 것은 분홍 몸에 뒷등지느러미 아래 검은 점, 새끼는 옅고 맑은 분홍
  SPEC.red_snapper = {eye: [.75, .092, .042], mag: .5, fat: .06, age: {head: .12, deep: .0}, color: (c, q, g) => { const [x, y] = q; let k = mix3(c, sat(mix3(c, [250, 214, 214], .35), .8), .7 * smooth(.5, 1, g)); k = mix3(k, [58, 30, 34], (g < .75 ? .85 : 0) * smooth(.1, .06, len(x + .28, y - .08))); return k; }};
  // 가다랑어 — 어린 것은 파란 등에 옅은 세로 띠(배 줄무늬는 아직 흐리다), 새끼는 맑은 몸
  SPEC.skipjack_tuna = {eye: [.825, .017, .037], mag: .5, fat: .05, age: {head: .12, deep: .02}, color: (c, q, g) => { const [x, y] = q, bar = smooth(.35, .8, Math.sin(x * Math.PI / .09) * .5 + .5) * smooth(-.05, .08, y) * smooth(-.62, -.5, x) * smooth(.62, .5, x); let k = mix3(c, mul(c, .55), .6 * g * bar); k = mix3(k, mix3(k, [214, 220, 232], .5), .6 * smooth(.6, 1, g)); return k; }};
  // 잿방어 — 어린 것은 은금빛 몸에 굵은 검은 세로 띠 다섯 여섯 · 눈 띠, 새끼는 옅은 띠
  SPEC.amberjack = {eye: [.804, .025, .033], mag: .5, fat: .06, age: {head: .12, deep: .02}, color: (c, q, g) => { const [x, y] = q, bar = smooth(.45, .75, Math.sin((x + .05) * Math.PI / .1) * .5 + .5) * smooth(-.6, -.48, x) * smooth(.62, .5, x), s = g < .75 ? .62 : .38; let k = mix3(c, mix3(c, [206, 190, 140], .35), .5 * g); k = mix3(k, mul(k, .38), s * bar); return k; }};
  // 메로(남극이빨고기, 2026-12-11 V4) — 어린 것은 밝은 청회·갈색 얼룩, 새끼는 눈 크고 옅은 은회색
  SPEC.toothfish = {eye: [.76, .06, .036], mag: .55, fat: .06, age: {head: .12, deep: .03}, color: (c, q, g) => mix3(c, sat(mix3(c, [178, 186, 196], .28), .9), .55 * g)};
  // 남극빙어(2026-12-11 V4) — 어린 것은 띠가 옅고 맑은 얼음빛, 새끼는 큰 눈에 투명한 은백색
  SPEC.icefish = {eye: [.66, .08, .044], mag: .52, fat: .06, age: {head: .11, deep: .03}, color: (c, q, g) => mix3(c, mix3(c, [215, 224, 234], .34), .5 * g)};
  // 아귀(2026-12-12 V4) — 어린 것은 밝은 모래빛 얼룩, 새끼는 머리가 더 둥글고 옅은 황갈색
  // 2026-12-14 새 시트로 V4 다시 지은 다섯 종 — 눈 자리는 photo-age.mjs map 으로 쟀다(어린 것 · 새끼가 어른 파일과 같으면 galapagosmotion.test 가 잡는다)
  SPEC.giant_trevally = {eye: [.8, .045, .04], mag: .5, fat: .06, age: {head: .12, deep: .02}, color: (c, q, g) => mix3(c, sat(mix3(c, [214, 220, 226], .3), .9), .5 * g)};
  SPEC.yellowfin_tuna = {eye: [.797, .033, .04], mag: .5, fat: .05, age: {head: .12, deep: .02}, color: (c, q, g) => sat(c, 1 - .12 * g)};
  SPEC.blacktip_reef_shark = {eye: [.808, -.017, .017], mag: .6, fat: .05, age: {head: .1, deep: .02, fin: .04}, color: (c, q, g) => mix3(c, mix3(c, [200, 204, 208], .25), .45 * g)};
  // 실러캔스 — 어린 것은 옛 모델의 코 앞 얇은 판 때문에 다물려지지 않아, 입을 다문 어른에서 만든다. 몸빛은 조금 더 밝은 파랑
  SPEC.coelacanth = {eye: [.575, .083, .042], mag: .5, fat: .06, age: {head: .1, deep: .02}, color: (c, q, g) => mix3(c, sat(mix3(c, [112, 126, 170], .22), 1.05), .6 * g)};
  // 2026-12-29 다문 어른(mouths/shut-mouth.mjs)에서 — 예전 어린 모습은 입이 벌어진 채 지어졌고 코끝 그물이 거칠어 다물려도 구멍이 남았다
  SPEC.megamouth = {eye: [.763, .147, .018], mag: .6, fat: .05, tris: 2990, age: {head: .1, deep: .02, fin: .04}, color: (c, q, g) => mix3(c, mix3(c, [176, 160, 158], .22), .45 * g)};
  SPEC.silky_shark = {eye: [.808, .012, .016], mag: .6, fat: .05, age: {head: .1, deep: .02, fin: .04}, color: (c, q, g) => mix3(c, mix3(c, [196, 200, 206], .25), .45 * g)};
  SPEC.galapagos_shark = {eye: [.817, -.02, .016], mag: .6, fat: .05, age: {head: .1, deep: .02, fin: .04}, color: (c, q, g) => mix3(c, mix3(c, [198, 200, 204], .25), .45 * g)};
  SPEC.goosefish = {eye: [.64, .11, .036], mag: .45, fat: .07, age: {head: .1, deep: .04}, color: (c, q, g) => mix3(c, sat(mix3(c, [196, 186, 152], .26), .92), .48 * g)};
}
