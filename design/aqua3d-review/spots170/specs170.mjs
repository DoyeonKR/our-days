// 170종 종 표(2026-12-27 시험: 청계천 3종) — derive170.mjs 가 읽는다.
//   from  바탕 카드(public/aqua/fish/<from>.webp — 우리 실사 카드만)      fam  헤엄 · 굵기를 빌릴 기존 계열(안 쓰면 from)
//   o     morph 값. 좌표는 바탕 카드를 1024 로 키운 화소(derive170.mjs --check <from> 이 찍어 주는 ped · oper · nose · eye 를 보고 쓴다)
//         map [[바뀐 x, 바탕 x]…] · ku/kd(바탕 x) 등 · 배 반높이 배 · finK(바탕 x, 위?) 지느러미 높이 배 · caud [kx, ky] · pec [kx, ky] · eye 눈 배 · eyeDy
//         drop [[x0, y0, x1, y1]…] 버릴 바탕 조각(수염 등) · flat/flatR/flatRy/fine 바탕 무늬 지우기 · paint(색, {u 0 꼬리자루 … 1 주둥이, v −1 등 … +1 배, x, y, fine, cy, hu, hd, et, ey, pT, nose}) · fin(색, {up, tail, pec, out, sx, r})
//   build 빌더 힌트(body · widthRatio · pop …)      juv · fry  나이(sheet-art 의 young)
// 색은 사진을 눈으로 보고 정한 값이다 — 사진의 화소는 쓰지 않는다.
import {lum, mix, clamp, smooth, hash, seg, scales, vnoise, cell2, grid} from './paint170.mjs';
import {TROP} from './trop170.mjs'; import {SEA} from './sea170.mjs'; import {MORE} from './more170.mjs';
const L3 = (a, b, t) => a + (b - a) * t, bell = (x, w) => Math.exp(-((x / w) ** 2)), AGE = {juv: {snout: .9, head: .03, deep: 1, eye: 1.13, caud: .95, finK: .95, pale: .08}, fry: {snout: .76, head: .07, deep: 1.03, eye: 1.3, caud: .88, finK: .88, pale: .2}};
// 상형문자호크피시의 무늬 자리 — 0 보다 크면 금갈색 무늬 안(화소 거리에 가까운 값). 몸통은 끊긴 넓은 세로띠 다섯, 머리는 눈에서 퍼지는 줄
const HAWK = (x, y, pT, W, et, ey, cy, hu, hd) => { const u = (x - pT) / W, wx = x + 15 * vnoise(x * .022, y * .03) + 5 * vnoise(x * .07, y * .08), wy = y + 9 * vnoise(x * .03 + 9, y * .025);
  let b = -40; for (let i = 0; i < 5; i++) { const cx = pT + W * (.035 + i * .142) - .1 * (y - cy(x)), hw = W * (.036 + .008 * Math.sin(i * 2.1)) * (1 + .4 * vnoise(i * 9.7, wy * .035)); b = Math.max(b, Math.min(hw - Math.abs(wx - cx), 30 * (vnoise(i * 5.3 + wx * .03, wy * .045 + i * 3) + .27), 30 * Math.abs(vnoise(wx * .035 + 40, wy * .05 + i * 7)) + 9 * smooth(.3, -.2, vnoise(wx * .02, wy * .03 + 60)) - 1)); }
  const dx = x - et, dy = y - ey, r = Math.hypot(dx, dy), an = Math.atan2(dy, dx), h = Math.min(r * .115, 11) * (Math.cos(an * 11 + 1.1 * vnoise(r * .03, an * 1.5) + .6) + .12) * smooth(26, 40, r) - 9 * smooth(.9, .97, u), t = smooth(.645, .7, u + .02 * vnoise(y * .05, 4)); return L3(b, h, t); };
let HAWKG; // 몸 틀이 하나라 한 번만
/** 눈동자 · 홍채를 또렷하게 — kit170.mjs 의 iris 와 같은 식(서로 불러오면 돌아서 여기 하나 더 둔다) */
const iris0 = (c1, c2, pu = .5) => (c, t) => lum(c) > 215 ? c : t < pu ? [14, 13, 15] : mix(mix([14, 13, 15], c1, smooth(pu, pu + .08, t)), c2, smooth(.72, .95, t));
export const SPECS = {
  ...MORE, ...TROP, ...SEA,
  // 참붕어 Pseudorasbora parva — 갈겨니 카드(수염 없음 · 끝에 달린 입 · 갈라진 꼬리 · 가장자리가 짙은 큰 비늘 · 옆줄이 이미 있다)에서 붉은 혼인색을 빼고 머리를 줄인다
  stone_moroko: {from: 'dark_chub', o: {map: [[271, 271], [774, 760], [919, 919]], ku: (x) => .94 + .13 * bell(x - 610, 170) - .07 * smooth(800, 905, x), kd: (x) => .94 + .12 * bell(x - 600, 170) - .1 * smooth(790, 905, x), caud: [.95, .94], finK: (x, up) => up ? .9 : .92, pec: [.92, .92], iris: iris0([200, 182, 124], [136, 116, 72]), eye: .9, flat: .02,
    paint: (c, {v, u, x, y, fine, cy}) => { const g = lum(c) + fine * .9, st = bell(v - .06, .13), g2 = L3(g, 118 + (g - 118) * .62, .85 * bell(v - .02, .3) * smooth(.8, .72, u)) - 34 * bell(v + .02, .05) * smooth(.99, .9, u), bk = smooth(-.15, -.75, v), bl = smooth(.2, .8, v);
      let k = [g2 * 1.0 + 10, g2 * 1.0 + 8, g2 * .86 + 2]; k = mix(k, [g2 * .9 + 2, g2 * .88 + 6, g2 * .62], .75 * bk); k = mix(k, [g2 * .74 + 84, g2 * .74 + 82, g2 * .7 + 70], .9 * bl);
      const [e] = scales(x, y - cy(x), 17, 14), net = .34 * smooth(.42, .1, e) * smooth(-.8, -.5, v) * smooth(.92, .62, v) * smooth(.76, .7, u); return k.map((z) => z * (1 - net)); },
    fin: (c, i) => { const g = lum(c); return mix(c, [g * .86 + 34, g * .86 + 34, g * .8 + 30], .92); }},
    build: {body: 'fish', widthRatio: .15, eyeBall: 1, eyeH: .26, eyeSink: .07, pop: .2}, juv: AGE.juv, fry: AGE.fry},
  // 돌고기 Pungtungia herzi — 버들치 카드(둥근 통 몸 · 갈색 올리브 · 옆구리 가운데 줄에 얼룩이 이미 있다)의 얼룩을 지우고 주둥이에서 꼬리자루까지 곧은 검은 띠를 그린다
  striped_shiner: {from: 'chinese_minnow', o: {map: [[268, 268], [766, 761], [921, 921]], ku: (x) => .93 + .07 * smooth(430, 290, x) - .05 * smooth(820, 910, x), kd: (x) => .9 + .1 * smooth(430, 290, x), caud: [.95, 1], finK: (x, up) => up ? .84 : .9, pec: [.95, .95], iris: iris0([192, 160, 98], [124, 98, 58]), eye: .95, drop: [[862, 532, 1024, 640]], flat: .78, flatR: 9, flatRy: 5, fine: 1.5,
    paint: (c, {v, u, x, y, cy, hu, hd, et, ey, pT, nose}) => { const g = lum(c), yb = x < et - 70 ? cy(x) + 2 : x < et ? L3(cy(et - 70) + 2, ey + 1, (x - (et - 70)) / 70) : L3(ey + 1, cy(nose) - 1, clamp((x - et) / (nose - et))), h = (hu(x) + hd(x)) / 2, hw = h * (.2 - .05 * smooth(.7, .95, u) + .03 * smooth(.2, 0, u)) + 1.6 * vnoise(x * .09, 3), d = Math.abs(y - yb + 1.2 * vnoise(x * .05, 9)), on = smooth(hw + 2.5, hw - 2.5, d) * smooth(1.0, .975, u), bk = smooth(.0, -.8, v), bl = smooth(.15, .8, v);
      let k = mix(c, [g * 1.02 + 6, g * .9 + 4, g * .6], .55); k = mix(k, [g * .78, g * .7 + 2, g * .46], .5 * bk); k = mix(k, [g * .7 + 86, g * .68 + 78, g * .5 + 44], .8 * bl); k = mix(k, [g * .9 + 58, g * .84 + 46, g * .5 + 14], .5 * smooth(hw + 14, hw + 4, yb - y) * smooth(hw - 2, hw + 3, yb - y)); return mix(k, [34 + g * .1, 28 + g * .09, 26 + g * .08], on * .93); },
    fin: (c, i) => { const g = 150 + (lum(c) - 150) * .28; let k = [g * .98 + 8, g * .9 + 6, g * .66]; if (i.tail) k = mix(k, [g * 1.02 + 10, g * .92 + 4, g * .52], .5); if (i.up && !i.tail) k = mix(k, [70, 58, 44], .42 * smooth(22, 34, i.out) * smooth(52, 40, i.out)); return mix(c, k, .9); }},
    build: {body: 'fish', widthRatio: .15, eyeBall: 1, eyeH: .26, eyeSink: .07, pop: .2}, juv: AGE.juv, fry: AGE.fry},
  // 밀어 Rhinogobius brunneus(수컷) — 망둑어 카드(뭉툭한 큰 머리 · 등지느러미 둘 · 둥근 꼬리 · 배 빨판 자리의 배지느러미)의 점을 지우고 옆구리 얼룩 일곱 · 등 안장 · 뺨의 붉은 줄을 그린다
  amur_goby: {from: 'goby', o: {map: [[277, 277], [726, 736], [919, 919]], ku: (x) => .86 + .14 * smooth(690, 790, x), kd: (x) => .86 + .14 * smooth(690, 800, x), caud: [.92, .86], finK: (x, up) => up ? (x > 640 ? .94 : .92) : .9, pec: [.95, .9], iris: iris0([196, 160, 92], [122, 94, 54]), eye: .92, eyeDy: -3, flat: 1, flatR: 11, flatRy: 7, fine: 1.2,
    paint: (c, {v, u, x, y, cy, hu, hd, et, ey, pT, nose}) => { const g = lum(c), bk = smooth(.05, -.8, v), bl = smooth(.3, .85, v);
      let k = mix(c, [g * 1.04 + 10, g * .98 + 8, g * .66 + 2], .7); k = mix(k, [g * .84, g * .78 + 2, g * .5], .45 * bk); k = mix(k, [g * .66 + 84, g * .66 + 80, g * .56 + 56], .7 * bl);
      const [e] = scales(x, y - cy(x), 15, 13); k = mix(k, [118, 70, 40], .3 * smooth(.42, .08, e) * smooth(.74, .66, u) * smooth(.75, .2, v)); // 비늘 가장자리의 붉은 갈색 그물
      const W = nose - pT; for (let i = 0; i < 7; i++) { const cu = .03 + i * .1 + .012 * (hash(i, 5) - .5), bx = pT + cu * W, by = cy(bx) + .1 * hd(bx), rx = W * .033 * (1 + .3 * hash(i, 3)), ry = hd(bx) * (.4 + .16 * hash(i, 8)), d = (Math.abs((x - bx) / rx) ** 2.6 + Math.abs((y - by) / ry) ** 2.6) ** (1 / 2.6) + .5 * vnoise(x * .045 + i * 5, y * .045); k = mix(k, [66 + g * .12, 46 + g * .1, 30 + g * .08], .78 * smooth(1.12, .62, d)); // 옆구리 얼룩
        const sx2 = bx + W * .05, sy2 = cy(sx2) - hu(sx2), d2 = Math.hypot((x - sx2) / (W * .028), (y - sy2) / (hu(sx2) * .62)) + .45 * vnoise(x * .05 + i * 3, y * .05 + 9); if (i < 6) k = mix(k, [80 + g * .1, 58 + g * .1, 38 + g * .08], .6 * smooth(1.1, .6, d2)); } // 등 안장
      if (u > .7) { const [d1] = seg(x, y, et + 18, ey + 8, nose - 12, cy(nose) - 2); k = mix(k, [140, 58, 36], .7 * smooth(4.2, 1.6, d1)); for (const [a, b, e2, f] of [[-10, 26, -48, 50], [-38, 22, -72, 44]]) { const [d3] = seg(x, y, et + a, ey + b, et + e2, ey + f); k = mix(k, [142, 66, 40], .45 * smooth(3.6, 1.4, d3)); } }
      return k; },
    fin: (c, i) => { const g = lum(c); let k = mix(c, [g * 1.03 + 8, g * .97 + 6, g * .7], .6); if (i.tail) { k = mix(k, [120, 66, 40], .3 * smooth(.5, .9, Math.sin(i.r * .36)) * smooth(18, 40, i.r)); k = mix(k, [g * 1.05 + 16, g * .86 + 4, g * .44], .3 * smooth(60, 16, i.r)); } else if (i.up && i.sx > 640) k = mix(k, [128, 158, 190], .3 * smooth(40, 66, i.out)); return k; }},
    build: {body: 'fish', widthRatio: .19, eyeBall: .6, eyeH: .34, eyeSink: .06, pop: .3, blunt: 1}, juv: {...AGE.juv, head: .02}, fry: {...AGE.fry, head: .05}},
  // 상형문자호크피시 Cirrhitus rivulatus — 무랑바리(grouper) 카드(두꺼운 입술 · 이어진 등지느러미 · 둥근 꼬리)의 얼룩을 지우고, 금갈색 무늬 하나하나에 검은 테 + 옅은 파란 테를 두른다(시험: 무늬가 가장 어려운 종)
  hieroglyphic_hawkfish: {from: 'grouper', o: {map: [[252, 247], [752, 756], [915, 921]], ku: (x) => 1 - .03 * smooth(640, 800, x), kd: (x) => 1 + .02 * bell(x - 640, 120), caud: [.9, 1], finK: (x, up) => up ? (x > 420 ? .78 : .86) : .92, pec: [.98, .98], eye: .7, eyeDy: 13, iris: (c, t) => { const g = lum(c); return t < .34 ? [16, 14, 16] : mix(mix([16, 14, 16], [186, 124, 62], smooth(.34, .4, t)), [g * .5 + 22, g * .5 + 20, g * .42 + 14], smooth(.42, .5, t)); }, flat: .92, flatR: 11, flatRy: 6, fine: 1.4,
    paint: (c, {v, u, x, y, fine, cy, hu, hd, et, ey, pT, nose}) => { const g = 112 + (lum(c) - 112) * L3(.5, 1, smooth(.68, .78, u)) + fine * .5, bk = smooth(-.1, -.85, v), bl = smooth(.35, .95, v), W = nose - pT;
      let k = [g * .98 + 14, g * .93 + 10, g * .8 + 6]; k = mix(k, [g * .66 + 2, g * .68 + 4, g * .56 + 2], .55 * bk); k = mix(k, [g * .62 + 78, g * .62 + 74, g * .58 + 66], .55 * bl);
      const F = HAWKG ??= grid((X, Y) => HAWK(X, Y, pT, W, et, ey, cy, hu, hd)), f = F(x, y), gx = (F(x + 1.5, y) - f) / 1.5, gy = (F(x, y + 1.5) - f) / 1.5, d = f / Math.max(.45, Math.hypot(gx, gy)), fade = smooth(1.02, .8, v);
      const gold = [g * .62 + 36, g * .56 + 25, g * .24 + 8], dark = [g * .3 + 16, g * .27 + 12, g * .18 + 8];
      k = mix(k, mix(dark, gold, smooth(3, 11, d)), .94 * smooth(-.6, 1.2, d) * fade); k = mix(k, [18, 18, 20], .85 * smooth(3, 1, Math.abs(d - .8)) * fade); k = mix(k, [118 + g * .25, 156 + g * .22, 188 + g * .18], (.62 + .3 * vnoise(x * .06, y * .06)) * smooth(1.9, .6, Math.abs(d + 2.6)) * fade);
      for (const [a, b, r] of [[.11, -.74, 12], [.33, -.82, 12], [.53, -.86, 9]]) { const sx = pT + a * W, sy = cy(sx) + b * hu(sx); k = mix(k, [226, 226, 218], .85 * smooth(r, r * .45, Math.hypot(x - sx, y - sy) + 2.5 * vnoise(x * .12, y * .12))); } // 등 밑의 흰 점
      return k; },
    fin: (c, i) => { const g = lum(c); if (i.pec) return mix(c, [g * .86 + 34, g * .74 + 26, g * .5 + 14], .8); if (i.tail) { const [c1, c2] = cell2(i.qx / 21, i.qy / 15), e = c2 - c1, w = smooth(6, 34, i.r); let k = mix(c, [g * .42 + 16, g * .42 + 18, g * .4 + 20], .92); return mix(k, [120 + g * .2, 158 + g * .2, 196 + g * .2], .55 * smooth(.2, .05, e) * w * (.75 + .4 * vnoise(i.qx * .04, i.qy * .04))); }
      const n = vnoise(i.x * .05, i.y * .04 + 3); let k = mix(c, [g * .72 + 18, g * .62 + 14, g * .4 + 8], .85); k = mix(k, [g * .32 + 14, g * .28 + 12, g * .2 + 10], .8 * smooth(.02, .16, n)); return mix(k, [126 + g * .2, 160 + g * .2, 190 + g * .2], .32 * smooth(.06, .02, Math.abs(n - .03))); }},
    build: {body: 'fish', widthRatio: .2, eyeBall: .7, eyeH: .3, eyeSink: .07, pop: .25, blunt: 1}, juv: AGE.juv, fry: AGE.fry},
};
