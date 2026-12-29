// 바다코끼리 새 몸(2026-12-03) — 실제 바다코끼리(Odobenus rosmarus)는 물범과 달리 뒷지느러미를 앞으로 돌려 네 지느러미로 묵직한 몸을 들고 걸으며,
// 물속에서는 뒷지느러미를 좌우로 교대해 저어 추진한다. 옛 몸(뼈 10개 · 뒷발 관절 없음)은 땅에서 전혀 걷지 못하고 납작하게 굳어 있었다.
// 거리 함수로 한 몸을 조각한다(sculpt-kit.mjs + creature.mjs). 짓는 자세: 몸통 수평 · 앞지느러미 아래·옆 45° · 뒷지느러미 옆·뒤 45°.
// 관절 22: spine_0 머리 · neck_1 · neck_2 · spine_1 가슴 앞 · spine_2 어깨 · 3 허리 · 4 배 · 5 골반 · 앞다리 넷(fin · fin_tip · paw · blade) × 2 · 뒷다리 셋(leg · ankle · toe) × 2.
// 움직임은 src/lib/aqua3d/walrusmotion.ts.
// 2026-12-05 — 살갗만 손봤다: 주황빛 매끈한 몸 → 회갈색에 깊은 목 주름(단면이 실제로 접힌다) · 그물 잔주름 · 목의 혹. 뼈대 · 비율 · 움직임은 그대로.
// 2026-12-29 — 다 큰 몸의 폭 · 높이와 살갗(주름 · 색)을 기준 시트(mammals/sheets/walrus-sheet.png)에서 읽는다(sealion-skin.mjs). 얹은 혹 · 물결 주름은 거의 걷고, 엄니 사이를 벌리고, 앞지느러미를 넓은 부채꼴로. 관절 이름 · 수는 그대로.
// node design/aqua3d-review/walrus/walrus-build.mjs [키…] [--out 폴더]
import {smax, smin, L3, len, sub, nrm, roundCone, ellipsoid, surface, simplify, unwrap, paintTexture, writeModel} from '../polar/sculpt-kit.mjs';
import {sealSkin} from '../galapagos/sculpt/sealion-skin.mjs';
import {mix3, crossV, addV, hash, frame, toLocal, toWorld, tube, spineWeights, skinWeights, top4, hitOf, aoOf, paintEye, noise, fbm, clamp, smooth} from '../galapagos/sculpt/creature.mjs';

const args = process.argv.slice(2), oi = args.indexOf('--out'), OUT = oi >= 0 ? args.splice(oi, 2)[1] : 'public/aqua/models/fish';
const KEYS = args.length ? args : ['walrus', 'juv_walrus', 'fry_walrus'];

/** 앞지느러미 판 — [길이 비율, 앞날, 뒷날, 두께 반](시트 위 칸: 앞날이 뒤로 휘고 뒷날이 넓다) */
const WING = [[-.3, .0, -.05, .075], [-.2, .03, -.1, .07], [-.1, .072, -.13, .056], [0, .1, -.145, .043], [.25, .104, -.156, .031], [.5, .085, -.158, .022], [.75, .038, -.15, .0145], [.9, -.012, -.13, .0095], [1, -.055, -.1, .004]];
const rowAt = (R, x) => { let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++; const t = clamp((x - R[i][0]) / (R[i + 1][0] - R[i][0])); return R[i].slice(1).map((v, j) => v + (R[i + 1][j + 1] - v) * t); };
function spec(key, sheet) {
  const g = key.startsWith('fry_') ? 1 : key.startsWith('juv_') ? 0.5 : 0;
  const m = (a, b) => L3(a, b, g);
  // [x, 윗선, 아랫선, 반폭, 초타원] 꼬리(-0.74) → 코(+0.97)
  // 어른: 거대한 배럴형 몸통 · 두꺼운 목/어깨 · 몸통 대비 작은 둥근 머리
  const adult = [
    [-.74, .035, -.005, .018, 2.0],
    [-.70, .062, -.035, .052, 2.0],
    [-.62, .105, -.085, .102, 2.05],
    [-.50, .158, -.145, .158, 2.1],
    [-.34, .212, -.205, .215, 2.1],
    [-.14, .252, -.248, .258, 2.15],
    [ .08, .272, -.268, .278, 2.15],
    [ .28, .276, -.266, .275, 2.15],
    [ .45, .262, -.240, .248, 2.15],
    [ .60, .234, -.198, .212, 2.15],
    [ .72, .202, -.150, .172, 2.2],
    [ .81, .176, -.108, .138, 2.2],
    [ .87, .155, -.082, .114, 2.25],
    [ .92, .122, -.068, .090, 2.25],
    [ .955, .086, -.055, .062, 2.2],
    [ .98, .048, -.032, .030, 2.1],
  ];
  // 새끼: 머리가 크고 둥글며 목이 짧고 통통, 엄니 없음
  const pup = [
    [-.73, .032, -.004, .016, 2.0],
    [-.69, .056, -.030, .046, 2.0],
    [-.61, .095, -.075, .092, 2.05],
    [-.49, .144, -.130, .142, 2.1],
    [-.33, .192, -.186, .195, 2.1],
    [-.13, .232, -.228, .236, 2.15],
    [ .08, .252, -.246, .255, 2.15],
    [ .26, .256, -.244, .252, 2.15],
    [ .42, .248, -.222, .232, 2.15],
    [ .56, .232, -.186, .206, 2.15],
    [ .68, .216, -.150, .182, 2.2],
    [ .78, .204, -.120, .162, 2.2],
    [ .85, .188, -.096, .140, 2.25],
    [ .91, .152, -.078, .110, 2.25],
    [ .95, .105, -.058, .074, 2.2],
    [ .98, .056, -.030, .034, 2.1],
  ];
  adult.splice(0, adult.length, ...sheet.rows(adult));
  const P = adult.map((r, i) => r.map((q, k) => m(q, pup[i][k])));
  const s = m(1.0, 0.88);
  // 앞지느러미: 바다사자보다 두툼하고 넓적하며 끝이 네모진 노 형태 — 몸 옆 아래에서 45° 아래·옆으로
  const S = [.34, m(-.13, -.085), m(.185, .165)]; // 시트의 배가 옛 몸보다 깊어 어깨를 내렸다(예전 -.10 이면 딛은 앞발이 미끄러진다 — 높이를 바꿔 가며 잰 값)
  const E = addV(S, [-.075 * s, -.105 * s, .085 * s]);
  const W = addV(E, [.030 * s, -.105 * s, .088 * s]);
  const blade = frame(W, [-.42, -.48, .77], [.85, -.08, .50]);
  const bl = .31 * s, bw = 1.18 * s;
  const T1 = toWorld(blade, [bl * .52, -.01, 0]);
  const T2 = toWorld(blade, [bl, -.032, 0]);
  // 뒷지느러미: 골반 양옆에서 넓은 부채꼴 물갈퀴 — 땅에서는 앞으로 접고 물속에서는 좌우로 저음
  const H = [-.57, m(-.015, -.01), m(.068, .058)];
  const K = addV(H, [-.092 * s, -.062 * s, .072 * s]);
  const hb = frame(K, [-.72, -.22, .66], [.30, .55, .50]);
  const hl = .34 * s;
  const HT1 = toWorld(hb, [hl * .5, 0, 0]);
  const HT2 = toWorld(hb, [hl, 0, 0]);
  return {
    skin: sheet, key, g, P, S, E, W, blade, bl, T1, T2, H, K, hb, hl, HT1, HT2, s,
    fold: m(.3, 0.12), /* 주름은 시트 결로 — 단면은 큰 굴곡만 */ wing: WING.map(([u, a, b, h]) => [u * bl, a * s, b * s, h * s, 2.1]),
    fur: g === 1 ? 0.85 : g === 0.5 ? 0.18 : 0.0,
    tuskL: g === 1 ? 0 : g === 0.5 ? 0.13 : 0.262, tuskZ: m(.078, .06),
    tuskR: g === 1 ? 0 : g === 0.5 ? 0.020 : 0.029,
    bladeRows: [
      [-.05, .058 * bw, -.058 * bw, .042 * s, 2.0],
      [0, .068 * bw, -.070 * bw, .036 * s, 2.1],
      [.08 * bl / .31, .076 * bw, -.086 * bw, .028 * s, 2.2],
      [.16 * bl / .31, .078 * bw, -.092 * bw, .022 * s, 2.3],
      [.23 * bl / .31, .072 * bw, -.086 * bw, .016 * s, 2.5],
      [.28 * bl / .31, .062 * bw, -.074 * bw, .011 * s, 2.8],
      [bl, .048 * bw, -.056 * bw, .005, 3.0],
    ],
    hindRows: [
      [-.05, .038 * s, -.038 * s, .034 * s, 2.0],
      [0, .050 * s, -.050 * s, .030 * s, 2.0],
      [.08 * hl / .34, .072 * s, -.072 * s, .022 * s, 2.1],
      [.17 * hl / .34, .100 * s, -.100 * s, .016 * s, 2.3],
      [.25 * hl / .34, .122 * s, -.122 * s, .012 * s, 2.5],
      [.305 * hl / .34, .128 * s, -.128 * s, .0085 * s, 2.8],
      [hl, .112 * s, -.112 * s, .0045, 3.0],
    ],
    eye: {x: m(sheet.eyeAt[0], .82), y: m(sheet.eyeAt[1], .112), r: m(sheet.eyeR, .024)},
    pad: {x: m(.925, .925), y: m(-.022, -.012), z: m(.062, .055), rx: m(.072, .062), ry: m(.07, .060), rz: m(.072, .056)},
    col: {
      /* 2026-12-29 어른은 시트(mammals/sheets/walrus-sheet.png)에서 잰 바랜 회갈색 + 분홍 배 — 예전엔 붉은 초콜릿빛 한 가지였다 */ back: mix3([166, 140, 116], [84, 72, 64], g),
      side: mix3([150, 120, 100], [108, 92, 80], g),
      belly: mix3([160, 116, 100], [124, 104, 90], g),
      pink: mix3([178, 120, 106], [150, 120, 108], g),
      pad: mix3([178, 152, 132], [146, 120, 104], g),
      flip: mix3([98, 78, 70], [56, 46, 42], g),
      sole: [48, 36, 34],
    },
  };
}

/** 목 · 어깨 지방 주름(2026-12-25) — 예전 식은 몸을 한 바퀴 도는 고른 물결이라 어느 쪽에서 봐도 멜빵 · 타이어 고리로 읽혔다.
 *  실제 주름은 짧게 끊기고 서로 비스듬히 만나며 목덜미에 몰려 있다: 물결의 자리를 잡음으로 크게 비틀고(고리가 끊긴다), 접힌 자리만 남기는 얼룩 가리개를 곱하고, 목에서 세고 어깨 · 가슴에선 약하게.
 *  [물결 값(−1 ~ 1), 가리개(0 ~ 1)] — 단면(makeSdf)과 색(painter)이 같은 식을 써야 골에 때가 맞게 낀다 */
function foldOf(p) {
  const ang = Math.atan2(p[2], p[1]), ca = Math.cos(ang), sa = Math.sin(ang);
  const wv = p[0] * 33 + 1.5 * Math.sin(ang * 2 + p[0] * 5) + 8 * noise(p[0] * 4.2, ca * 1.5 + 2, sa * 1.5) + 2.4 * noise(p[0] * 11, ca * 3.2 + 7, sa * 3.2 + 5);
  const patchy = smooth(.3, .6, noise(p[0] * 6.5 + 4, ca * 2.1, sa * 2.1 + 9)), neck = .35 + .65 * smooth(.3, .52, p[0]);
  return [Math.sin(wv), patchy * neck];
}
function makeSdf(S) {
  const torsoT = tube(S.P), bladeT = tube(S.bladeRows), wingT = S.wing && tube(S.wing), hindT = tube(S.hindRows);
  const torso = (p) => {
    let d = torsoT(p);
    // 목 · 어깨 두꺼운 지방 주름 + 어른 수컷 결절(혹) — 비대칭 잡음으로 자연스러운 지방 고리
    const band = smooth(.02, .25, p[0]) * smooth(.76, .60, p[0]);
    if (band > 0.01) {
      const ang = Math.atan2(p[2], p[1]);
      const side = .45 + .55 * Math.abs(Math.sin(ang)) + .25 * smooth(.1, -.8, Math.cos(ang));
      const [foldWave, fm] = foldOf(p);
      const roll = foldWave > 0 ? foldWave ** .7 * .75 : -(Math.abs(foldWave) ** 2.2) * 1.7; // 볼록한 살은 넓게, 골은 좁고 깊게
      d -= .0105 * S.fold * band * side * roll * fm;
      const knob = smooth(.64, .8, noise(p[0] * 21, p[1] * 21 + 11, p[2] * 21));
      d -= .0085 * S.fold * band * knob;
    }
    return d;
  };
  const fore = (p) => {
    let d = smin(roundCone(p, S.S, S.E, .112 * S.s, .084 * S.s), roundCone(p, S.E, S.W, .082 * S.s, .058 * S.s), .055);
    const q = toLocal(S.blade, p);
    if (q[0] > (S.wing ? -.34 * S.s : -.08)) {
      q[1] += .08 * Math.max(0, q[0]) ** 2;
      if (S.wing) { const t = q[0] / S.bl; if (q[1] < -.07 * S.s) q[1] += .011 * S.s * (Math.cos((t - .22) * Math.PI * 2 / .2) - .2) * smooth(.15, .4, t); return smin(d, wingT(q), .045); } // 뒷날의 발가락 다섯
      // 끝쪽 다섯 발가락 마디 물결
      const u = clamp(q[0] / S.bl);
      const w = .072 * S.s;
      q[0] -= .014 * S.s * smooth(.45, 1, u) * (Math.cos(q[1] / w * Math.PI * 2.1) - .4);
      d = smin(d, bladeT(q), .032);
    }
    return d;
  };
  const hind = (p) => {
    let d = roundCone(p, S.H, S.K, .074 * S.s, .046 * S.s);
    const q = toLocal(S.hb, p);
    if (q[0] > -.08) {
      const u = clamp(q[0] / S.hl), w = .118 * S.s;
      q[0] -= (.034 * (Math.cos(q[1] / w * Math.PI * 2.05) - .35) - 2.6 * q[1] * q[1]) * S.s * smooth(.4, 1, u); // 바깥 발가락이 길다
      d = smin(d, hindT(q), .028);
    }
    return d;
  };
  const foreG = (p) => p[0] > -.25 && p[0] < .66 && p[2] > .02;
  const hindG = (p) => p[0] < -.36;
  const f = (P) => {
    const p = [P[0], P[1], Math.abs(P[2])];
    let d = torso(p) - .005 * (noise(p[0] * 6 + 3, p[1] * 8, p[2] * 8 + 1) - .5) * smooth(.88, .72, p[0]);
    if (foreG(p)) d = smin(d, fore(p), .055);
    if (hindG(p)) d = smin(d, hind(p), .040);
    // 뒷지느러미 사이 짧은 삼각 꼬리
    if (p[0] < -.62) d = smin(d, ellipsoid(p, [-.72, .012, 0], [.055, .026, .032]), .018);
    if (p[0] > .68) {
      const pd = S.pad;
      // 좌우로 두툼하게 부푼 수염 패드(가운데 골이 지도록 작은 smin)
      d = smin(d, ellipsoid(p, [pd.x, pd.y, pd.z], [pd.rx, pd.ry, pd.rz]), .018);
      // 짧은 분홍 아랫입술(패드 아래)
      d = smin(d, ellipsoid(p, [pd.x - .03, pd.y - pd.ry * .86, 0], [.05, .034, .052]), .014); // 두 엄니 사이의 둥근 턱
      // 부드러운 눈두덩 & 촉촉한 눈알
      d = smin(d, ellipsoid(p, [S.eye.x - .006, S.eye.y + S.eye.r * 1.1, (S.ez ?? .085) - .006], [.026, .009, .016]), .014);
      d = smin(d, ellipsoid(p, [S.eye.x, S.eye.y, S.ez ?? .085], [S.eye.r, S.eye.r, S.eye.r * .88]), .005);
      // 콧구멍 (코끝 위 앞쪽 작은 초승달)
      d = smax(d, -ellipsoid(p, [S.nos[0], S.nos[1], .021], [.016, .013, .0085]), .004);
    }
    return d;
  };
  return Object.assign(f, {torso, fore, hind});
}

const SPINE = ['spine_0', 'neck_1', 'neck_2', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5'];
function skeleton(S) {
  const m = (a, b) => L3(a, b, S.g);
  const at = [
    [m(.82, .77), m(.042, .052)], // spine_0 머리
    [m(.72, .67), m(.036, .042)], // neck_1 앞목
    [m(.60, .56), m(.022, .026)], // neck_2 뒷목
    [m(.46, .43), m(.010, .012)], // spine_1 가슴 앞
    [.30, .004],                  // spine_2 어깨
    [.06, 0],                     // spine_3 허리
    [-.20, 0],                    // spine_4 배
    [-.46, .002],                 // spine_5 골반
  ];
  const B = SPINE.map((name, i) => ({name, parent: i ? SPINE[i - 1] : null, at: [at[i][0], at[i][1], 0]}));
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    for (const [par, ns, ps] of [
      ['spine_2', [`fin_${s}`, `fin_${s}_tip`, `paw_${s}`, `blade_${s}`], [S.S, S.E, S.W, S.T1]],
      ['spine_5', [`leg_${s}`, `ankle_${s}`, `toe_${s}`], [S.H, S.K, S.HT1]],
    ]) {
      ps.forEach((v, i) => B.push({name: ns[i], parent: i ? ns[i - 1] : par, at: [v[0], v[1], v[2] * sg]}));
    }
  }
  const order = [
    'spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5',
    'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip',
    'neck_1', 'neck_2', 'paw_L', 'paw_R', 'blade_L', 'blade_R',
    'leg_L', 'leg_R', 'ankle_L', 'ankle_R', 'toe_L', 'toe_R',
  ];
  return order.map((n) => B.find((b) => b.name === n));
}

function painter(S, f) {
  const C = S.col, ao = aoOf(f), hit = hitOf(f);
  const eye = hit([S.eye.x + .004, S.eye.y, .35], [0, 0, -1]);
  return (P, n) => {
    const p = [P[0], P[1], Math.abs(P[2])];
    const dt = f.torso(p);
    const fk = p[0] < .66 && p[0] > -.32 ? smooth(.010, .050, dt - Math.max(0, f.fore(p))) : 0;
    const hk = p[0] < -.38 ? smooth(.005, .038, dt - Math.max(0, f.hind(p))) : 0;
    const up = n[1];
    const big = fbm([P[0] * 3.0, P[1] * 3.6, P[2] * 3.0], 3) - .5;
    const med = fbm([P[0] * 11 + 3, P[1] * 11, P[2] * 11], 3) - .5;
    const vy = p[1] / .26 + big * .45;
    let c = mix3(C.belly, C.side, smooth(-.7, .05, vy));
    c = mix3(c, C.back, smooth(.05, .82, vy));
    // 목 · 가슴 아래 피가 몰린 은은한 분홍빛
    const neckPink = smooth(.05, .30, p[0]) * smooth(.78, .64, p[0]) * smooth(.3, -.65, up);
    c = mix3(c, C.pink, neckPink * .48 * S.fold);
    c = c.map((v) => v * (1 + .14 * med + .08 * big));
    // 깊은 가로 지방 주름(P[2] 부호 포함해 좌우 대칭 꺾임 제거)
    const band = smooth(-.10, .20, p[0]) * smooth(.80, .65, p[0]);
    const lowBand = .28 + .72 * band;
    const ang = Math.atan2(P[2], P[1]);
    const warp = 2.6 * fbm([P[0] * 2.0, Math.cos(ang) * 1.3 + 2, Math.sin(ang) * 1.3], 2) + .45 * Math.sin(ang * 3 + P[0] * 5);
    const ph = P[0] * (7.5 + 6.5 * band) + warp;
    const groove = Math.pow(1 - Math.abs(Math.sin(Math.PI * ph)), 11) * lowBand * (.45 + .55 * S.fold) * smooth(.26, .62, noise(P[0] * 5.5, Math.cos(ang) * 2 + 5, Math.sin(ang) * 2));
    const lit = Math.pow(1 - Math.abs(Math.sin(Math.PI * (ph + .14))), 8) * lowBand * S.fold * .65;
    // 그물 잔주름 — 두 겹의 능선 잡음(몸을 감는 쪽으로 늘여 갈라진 살갗처럼). 접힌 골(단면 물결과 같은 식)에는 때가 낀다
    const rdg = (a, b, q, w) => Math.pow(1 - Math.abs(noise(a, b, q) * 2 - 1), w), fine = rdg(P[0] * 46 + warp, P[1] * 20, P[2] * 20, 9) * .6 + rdg(P[0] * 88, P[1] * 44 + 7, P[2] * 44, 8) * .5 + rdg(P[0] * 26, P[1] * 60, P[2] * 60 + 3, 10) * .35;
    if (S.skin) c = S.skin.body(P, n, rowAt(S.P, p[0]), S.g, c, fk); else {
    const fo = foldOf(p), dip = smooth(-.5, -1, fo[0]) * fo[1] * smooth(.02, .25, p[0]) * smooth(.76, .60, p[0]) * S.fold;
    c = mix3(c, c.map((v) => v * .86 + 10), .5 * smooth(.45, .7, fbm([P[0] * 5 + 9, P[1] * 6, P[2] * 6], 3)) * S.fold); // 흉터 · 바랜 자리
    c = c.map((v) => v * (1 - .24 * groove * (.4 + .6 * fo[1]) - .24 * dip - (.1 + .16 * S.fold) * fine + .07 * lit * fo[1])); // 몸을 도는 어두운 줄(groove)도 접힌 자리에서만 진하게 — 고르게 칠하면 고리로 보인다
    // 목·어깨 결절(은은한 질감)
    const wart = smooth(.72, .86, noise(P[0] * 22, P[1] * 22, P[2] * 22)) * smooth(.0, .25, p[0]) * smooth(.74, .60, p[0]) * S.fold;
    c = mix3(c, c.map((v) => Math.min(255, v * 1.22 + 8)), smooth(.64, .8, noise(p[0] * 21, p[1] * 21 + 11, p[2] * 21)) * smooth(.02, .25, p[0]) * smooth(.76, .6, p[0]) * S.fold * .55 + wart * .2);
    }
    // 짧고 성긴 털(새끼는 짙은 솜털)
    c = c.map((v) => v * (1 + (.05 + S.fur * .18) * (noise(P[0] * 140, P[1] * 140, P[2] * 140) - .5)));

    // 앞지느러미: 위는 몸빛 살갗, 손바닥은 짙은 가죽, 발가락 고랑 + 작은 발톱
    if (fk > 0) {
      const q = toLocal(S.blade, p), u = clamp(q[0] / S.bl);
      if (S.skin) { q[1] += .08 * Math.max(0, q[0]) ** 2; const w = rowAt(S.wing, clamp(q[0], -.3 * S.bl, S.bl)), uu = clamp((q[0] + .1 * S.s) / (S.bl + .1 * S.s)), v = clamp((q[1] - (w[0] + w[1]) / 2) / Math.max(.01, (w[0] - w[1]) / 2), -1, 1), tan = mix3(C.side, C.flip, smooth(.1, .7, uu)); c = mix3(c, S.skin.fin(uu, v, n[0] * S.blade.C[0] + n[1] * S.blade.C[1] + n[2] * S.blade.C[2], S.g, tan.map((x) => x * (1 + .2 * med))), smooth(0, .8, fk) * smooth(...S.skin.armU, q[0] / S.bl)); } else {
      const bare = smooth(-.02, .10, q[0]) * fk;
      const soleK = smooth(.15, -.40, n[1]) * bare;
      const w = .072 * S.s;
      const toeGroove = Math.pow(Math.abs(Math.sin(q[1] / w * Math.PI * 2.1)), 6) * smooth(.35, .75, u) * bare;
      let k = mix3(C.side.map((v) => v * .88), C.flip, smooth(.15, .9, u) * .65);
      k = mix3(k, C.sole, soleK * .82);
      k = k.map((v) => v * (1 - .28 * toeGroove));
      // 작은 상아빛 발톱 다섯
      for (let i = -2; i <= 2; i++) {
        const cd = len((q[0] - S.bl * .88) / .012, (q[1] - i * w * .43) / .0055);
        if (n[1] > -.2) k = mix3(k, [212, 198, 174], smooth(1.15, .75, cd) * .8);
      }
      c = mix3(c, k, bare);
    } }
    // 뒷지느러미: 넓은 부채 물갈퀴 + 발가락 고랑 + 발톱
    if (hk > 0) {
      const q = toLocal(S.hb, p), u = clamp(q[0] / S.hl);
      if (S.skin) { const w = rowAt(S.hindRows, clamp(q[0], -.05, S.hl)), tan = mix3(C.side, C.flip, smooth(.1, .8, u)); c = mix3(c, S.skin.foot(u, clamp(q[1] / Math.max(.02, w[0]), -1, 1), S.g, tan.map((x) => x * (1 + .2 * med))), smooth(-.05, .06, q[0]) * hk); } else {
      const bare = smooth(-.01, .08, q[0]) * hk;
      const w = .088 * S.s;
      const soleK = smooth(.15, -.40, n[1]) * bare;
      const toeGroove = Math.pow(Math.abs(Math.sin(q[1] / w * Math.PI * 2.05)), 6) * smooth(.25, .65, u) * bare;
      let k = mix3(C.side.map((v) => v * .85), C.flip, smooth(.1, .9, u) * .72);
      k = mix3(k, C.sole, soleK * .82);
      k = k.map((v) => v * (1 - .32 * toeGroove));
      for (let i = -2; i <= 2; i++) {
        const cd = len((q[0] - S.hl * .78) / .011, (q[1] - i * w * .42) / .005);
        if (n[1] > -.2) k = mix3(k, [208, 194, 170], smooth(1.15, .75, cd) * .78);
      }
      c = mix3(c, k, bare);
    } }
    c = c.map((v) => v * ao(P, n));

    // 얼굴 디테일: 수염 패드 · 수염 모공 · 콧구멍 · 눈
    if (p[0] > .74) {
      const pd = S.pad;
      const pdDist = len((p[0] - pd.x) / pd.rx, (p[1] - pd.y) / pd.ry, (p[2] - pd.z) / pd.rz);
      const onPad = smooth(1.15, .82, pdDist);
      if (onPad > 0.01 && S.skin && S.g === 0) c = c.map((v) => v * (1 - .3 * smooth(.022, .0, p[2]) * onPad)); // 두 볼 사이 골 — 살갗은 시트 그대로
      else if (onPad > 0.01) {
        let pc = mix3(C.pad, C.side, smooth(.15, .75, (p[1] - pd.y) / pd.ry));
        // 수염 모공 점줄
        const rx = (p[0] - pd.x) / pd.rx, ry = (p[1] - pd.y) / pd.ry, rz = (p[2] - pd.z) / pd.rz;
        const front = smooth(-.2, .55, rx) * smooth(.5, -.15, ry);
        const lat = Math.atan2(rz, rx), row = (ry + 1.2) * 6.5, col = lat * 5.5 + (Math.floor(row) % 2) * .5;
        const dd = Math.hypot(row - Math.floor(row) - .5, col - Math.floor(col) - .5);
        pc = mix3(pc, [92, 58, 48], smooth(.38, .22, dd) * front * .7);
        pc = mix3(pc, [238, 226, 204], smooth(.16, .06, dd) * front * .85);
        // 가운데 골 그늘
        pc = pc.map((v) => v * (1 - .38 * smooth(.03, .0, p[2])));
        c = mix3(c, pc, onPad);
      }
      // 콧구멍 어두운 홈
      const nd = len((p[0] - S.nos[0]) / .02, (p[1] - S.nos[1]) / .017, (p[2] - .021) / .012);
      c = c.map((v) => v * (1 - .82 * smooth(1.1, .5, nd)));
      // 분홍 아랫입술
      const ld = len((p[0] - (pd.x - .03)) / .052, (p[1] - (pd.y - pd.ry * .86)) / .037, p[2] / .055);
      c = mix3(c, mix3([104, 86, 80], [120, 98, 90], S.g), smooth(1.12, .75, ld) * .7);
      // 눈 — 작고 촉촉한 어두운 눈 + 흰 반짝임(paintEye)
      c = paintEye(c, p, eye, S.eye.r, {lid: [118, 66, 56], lidR: 1.75, lidK: .65, rim: [18, 12, 12], iris: [[30, 18, 15], [56, 36, 28]], pupil: .64, ax: 1.05, ay: .95});
    }
    return c;
  };
}

// 텍스처 하단 24px 예약: 수염(상아/크림) 12px + 엄니(누런 밑동 → 상아색) 12px
const SIZE = 1024, RES = 24, ROW_WHISK = (SIZE - 6) / SIZE, ROW_TUSK = (SIZE - 18) / SIZE;
function strips(out) {
  for (let y = SIZE - 12; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const t = x / SIZE, c = mix3([192, 174, 146], [246, 238, 222], smooth(0, .6, t));
    const o = (y * SIZE + x) * 3;
    for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]);
  }
  for (let y = SIZE - 24; y < SIZE - 12; y++) for (let x = 0; x < SIZE; x++) {
    const t = x / SIZE;
    let c = mix3([178, 148, 102], [242, 232, 208], smooth(0, .35, t));
    c = mix3(c, [224, 210, 178], smooth(.82, 1, t));
    const o = (y * SIZE + x) * 3;
    for (let i = 0; i < 3; i++) out[o + i] = Math.round(c[i]);
  }
}

/** 3D 뻣뻣한 수염 다발 — 수염 패드 앞·아래에서 아래·앞으로 촘촘히 */
function addWhiskers(S, bones, mesh, wts) {
  const bi = bones.findIndex((b) => b.name === 'spine_0');
  const pd = S.pad, thick = S.g === 1 ? 0.65 : 1.0;
  let k = 0;
  for (const sg of [1, -1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) {
    const v = -.82 + row * .36;
    const u = sg * (-.30 + (i + (row % 2) * .5) / 6.5 * 1.95);
    const sp = [
      pd.x + pd.rx * .90 * Math.cos(v) * Math.cos(u),
      pd.y + pd.ry * .90 * Math.sin(v),
      sg * pd.z + pd.rz * .90 * Math.cos(v) * Math.sin(u),
    ];
    const nrmV = nrm([Math.cos(v) * Math.cos(u) / pd.rx, Math.sin(v) / pd.ry, Math.cos(v) * Math.sin(u) / pd.rz]);
    const d = nrm(addV(addV([nrmV[0], nrmV[1], nrmV[2] * .42], [0, -1, 0], 1.3), [.28, 0, 0], 1));
    const L = (.036 + .010 * hash(k, row, 1) + .005 * row) * thick;
    const rr = .0038 * thick;
    const root = addV(sp, d, -.004);
    const s1 = nrm(crossV(d, [0, 0, 1])), u1 = crossV(s1, d);
    const base = mesh.P.length / 3;
    const ring = [0, 1, 2].map((q) => {
      const a = q / 3 * Math.PI * 2;
      return [0, 1, 2].map((j) => root[j] + (s1[j] * Math.cos(a) + u1[j] * Math.sin(a)) * rr);
    });
    const tip = addV(root, d, L);
    for (const [q, t] of [...ring.map((q) => [q, 0]), [tip, .98]]) {
      mesh.P.push(...q);
      mesh.N.push(...nrm(addV(sub(q, root), [0, .5, .2], .004)));
      mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW_WHISK);
      wts.push([[bi, 1]]);
    }
    for (let q = 0; q < 3; q++) {
      const j = (q + 1) % 3;
      mesh.I.push(base + q, base + j, base + 3);
    }
    k++;
  }
}

/** 3D 상아 엄니 둘 — 수염 패드 아래에서 아래·살짝 뒤로 휘며 뻗는다(spine_0 소속) */
function addTusks(S, bones, mesh, wts) {
  if (S.tuskL <= 0) return;
  const bi = bones.findIndex((b) => b.name === 'spine_0');
  const pd = S.pad, L = S.tuskL, R = S.tuskR;
  const NS = 10, NT = 10;
  for (const sg of [1, -1]) {
    const root = [pd.x - .02, pd.y - pd.ry * .42, sg * S.tuskZ];
    const base = mesh.P.length / 3;
    for (let i = 0; i <= NS; i++) {
      const t = i / NS;
      const cx = root[0] - .10 * L * t - .18 * L * t * t;
      const cy = root[1] - L * t;
      const cz = root[2] + sg * (.03 * L * t - .02 * L * t * t);
      const radX = R * (1 - .86 * Math.pow(t, 1.5));
      const radZ = R * .80 * (1 - .86 * Math.pow(t, 1.5));
      for (let j = 0; j < NT; j++) {
        const a = j / NT * Math.PI * 2;
        const nx = Math.cos(a), nz = Math.sin(a);
        mesh.P.push(cx + nx * radX, cy, cz + nz * radZ);
        mesh.N.push(...nrm([nx, -.18 * t, nz]));
        mesh.UV.push((4 + t * (SIZE - 8)) / SIZE, ROW_TUSK);
        wts.push([[bi, 1]]);
      }
    }
    // 끝점 닫기
    const tipIdx = mesh.P.length / 3;
    mesh.P.push(root[0] - .22 * L, root[1] - L - R * .3, root[2] + sg * .01 * L);
    mesh.N.push(0, -1, 0);
    mesh.UV.push((SIZE - 4) / SIZE, ROW_TUSK);
    wts.push([[bi, 1]]);
    for (let i = 0; i < NS; i++) {
      for (let j = 0; j < NT; j++) {
        const jn = (j + 1) % NT;
        const a = base + i * NT + j, b = base + i * NT + jn;
        const c = base + (i + 1) * NT + j, d = base + (i + 1) * NT + jn;
        mesh.I.push(a, c, b, b, c, d);
      }
    }
    const lastRing = base + NS * NT;
    for (let j = 0; j < NT; j++) {
      const jn = (j + 1) % NT;
      mesh.I.push(lastRing + j, tipIdx, lastRing + jn);
    }
  }
}

async function build(key) {
  const S = spec(key, await sealSkin('walrus')), t0 = Date.now();
  const prof = tube(S.P);
  { S.nos = [S.pad.x + .045, S.pad.y + S.pad.ry * 1.02]; let z = .25; while (prof([S.eye.x, S.eye.y, z]) > 0 && z > 0) z -= .0005; S.ez = z - S.eye.r * .15; }
  const f = makeSdf(S);
  const raw = surface(f, .0072, [-1.06, -.58, -.7848], [1.06, .4, .7848]);
  const {pos, idx, nor, err} = await simplify(raw, f, 6200, .02, .004);
  const bones = skeleton(S), nb = bones.length, sw = spineWeights(bones, SPINE);
  const side = (a) => [a.map((n) => n.replace('_L', '_L')), a.map((n) => n.replace('_L', '_R'))];
  const W = skinWeights({
    pos, idx, bones, torso: f.torso, spine: sw, iters: 10,
    keepOf: (p) => p[0] > .78 ? .9 : .5,
    limbs: [
      {names: side(['fin_L', 'fin_L_tip', 'paw_L', 'blade_L']), d: f.fore, pts: [S.S, S.E, S.W, S.T1, S.T2], soft: [.05, .04, .055], gate: (p) => p[0] < .66 && p[0] > -.32 ? smooth(S.S[2] - .05, S.S[2] + .07, p[2]) : 0, w: .05},
      {names: side(['leg_L', 'ankle_L', 'toe_L']), d: f.hind, pts: [S.H, S.K, S.HT1, S.HT2], soft: [.04, .05], gate: (p) => p[0] < -.40 ? smooth(.0, .055, p[2]) : 0, w: .035},
    ],
  });
  const mesh = unwrap(pos, nor, idx, SIZE, {HX: L3(.76, .68, S.g), headK: 2.3, reserve: RES});
  const wts = mesh.src.map((v) => top4(W, nb, v));
  const png = await paintTexture(mesh, painter(S, f), SIZE, strips);
  addWhiskers(S, bones, mesh, wts);
  addTusks(S, bones, mesh, wts);
  const r = await writeModel({
    key, mesh, wts, bones, png, OUT,
    roughness: S.fur > .5 ? .78 : .64,
    extras: {aquaGeometry: 'part-built sculpt (design/aqua3d-review/walrus/walrus-build.mjs)', source: 'measured and coloured from the reference sheet (mammals/sheets/walrus-sheet.png)'},
  });
  console.log(key, 'raw', raw.idx.length / 3, '→', mesh.I.length / 3, 'tris · verts', mesh.P.length / 3, 'charts', mesh.charts, 'dens', mesh.dens.toFixed(0), 'err', err.toFixed(4), 'bytes', r.bytes, ((Date.now() - t0) / 1000).toFixed(1) + 's');
}

for (const k of KEYS) await build(k);
