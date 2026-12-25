// 갓파 3D — 부위로 짓는다(2026-11-26 [사용자: "이벤트로 갓파쿠도 잡히게 해줘 기준이미지 줄게" → "최대한 유사하게 만들어 허락받았어"])
// 기준: 사용자가 보낸 그림 둘(서 있는 모습 · 앉은 모습). 그림 픽셀은 쓰지 않고 생김새만 눈으로 옮겼다.
// 생김새: 큰 머리(몸의 절반 가까이) · 동그랗고 큰 흰 눈에 커다란 검은 눈동자(반짝이 점) · 넓고 납작한 연둣빛 부리(입꼬리가 살짝 올라감) ·
//   머리 둘레를 덮는 덥수룩한 갈색 머리칼(앞머리는 이마를 덮는다) · 정수리의 옅은 연두색 접시 · 초록 살갗에 짙은 초록 가로 줄무늬 ·
//   배는 연한 초록 · 가는 팔다리, 손발은 세 갈래 물갈퀴 손가락 끝에 작은 발톱.
// 2026-12-24 [사용자: "갓파 좀 더 디테일하게 다듬어줘"] — 생김새는 그대로 두고 결을 더했다: 몸통 굴곡(어깨 · 볼록한 배 · 목) · 팔꿈치와 무릎 마디 · 종아리 ·
//   누운 손바닥과 손 물갈퀴 · 뾰족한 발톱 · 접시 테두리와 고인 물빛 · 머리칼 안쪽 줄 · 살갗 얼룩과 점 · 끝이 가늘어지는 줄무늬 · 그늘(머리칼 밑 · 턱 밑 · 겨드랑이).
//   뼈 이름 · 자리(어깨 sh · 엉덩이 hip · 손목)는 그대로다 — 움직임 코드(glb.ts)는 안 바뀐다. 텍스처는 2048 로 칠해 1024 로 낸다(512 에선 점 · 눈 테가 뭉갰다).
// 2026-12-25 [사용자: 기준 사진 한 장 + "갓파 최종 형태 얼굴은 이렇게 만들어줘 어른버전"] — 어른(kappa)만 얼굴을 새로 지었다(realHead): 벗겨진 연노랑 정수리 ·
//   둘레의 검은 머리칼 한 줄 · 작고 졸린 눈 · 불룩한 연노랑 주둥이와 처진 입 · 뾰족한 귀 · 올리브빛 얼굴. 위 3 ~ 4줄의 생김새(큰 흰 눈 · 갈색 머리칼 · 납작한 부리)는 어린 것 · 새끼에만 남는다.
// 수조에서는 엎드려 헤엄치는 자세(+X 머리) — 팔은 앞옆으로 젓고(fin 뼈) 다리는 뒤로 뻗어 개구리처럼 찬다(꼬리 뼈).
// node design/aqua3d-review/polar/kappa-build.mjs [key...]
import {writeFile} from 'node:fs/promises';
import {Model, bake, spineWeight, clamp, smooth, mix, fbm, noise, norm, add, cross} from './kit.mjs';

const STAGES = {
  kappa: {head: 1, limb: 1, hair: 1, stripe: 1, eye: 1, real: true}, // 어른만 사진 기준 얼굴(realHead)
  juv_kappa: {head: 1.06, limb: .92, hair: .9, stripe: .9, eye: 1.05},
  fry_kappa: {head: 1.16, limb: .78, hair: .75, stripe: .7, eye: 1.12},
};
const GREEN = [116, 168, 84], DARK = [62, 104, 52], BELLY = [176, 206, 132], HAIR = [164, 116, 68], HAIR_D = [116, 78, 46], BEAK = [206, 214, 120], BEAK_D = [150, 160, 80], DISH = [196, 222, 168];

// 줄무늬 — 몸 · 팔다리를 감는 짙은 띠(그림처럼 가늘고 고르지 않게, 끝이 뾰족하게 끊긴다)
//   tap(0~1): 띠의 굵기 — 등에서 1, 배 쪽으로 0 을 주면 띠가 옆구리에서 가늘어지다 뾰족하게 끝난다
const stripeAt = (t, p, k, tap = 1) => { const w = Math.sin(t * Math.PI * 2 + 1.3 * fbm([p[0] * 1.2, p[1] * 1.2, p[2] * 1.2], 2)), lo = .55 + (1 - tap) * .42; return smooth(lo, lo + .25, w) * smooth(.25, .6, noise(p[0] * 2.2 + 3, p[1] * 2.2, p[2] * 2.2) + .25) * k; };
const G = (s, c, w) => Math.exp(-(((s - c) / w) ** 2));
const speck = (p, f, th) => smooth(th, th + .07, noise(p[0] * f + 1.7, p[1] * f + 7.3, p[2] * f - 2.1));
const skin = (p, n, t, st, belly = 0, tap = 1) => {
  let c = mix(GREEN, BELLY, belly); c = mix(c, DARK, stripeAt(t, p, st.stripe, tap) * (1 - belly * .85));
  c = c.map((v) => v * (.93 + .12 * fbm([p[0] * 3, p[1] * 3, p[2] * 3], 3))); // 넓은 얼룩
  c = mix(c, DARK, speck(p, 12, .7) * .24 * (1 - belly * .6)); c = mix(c, [170, 208, 120], speck([p[0] + 5, p[1], p[2]], 16, .74) * .26); // 짙은 점 · 밝은 점
  return c.map((v) => v * (.975 + .05 * noise(p[0] * 38, p[1] * 38, p[2] * 38))); // 잔 결
};

/** 타원체 — x 를 각도로 매긴다(양 끝이 둥글다). axis 로 긴 축 방향을 돌릴 수 있다 */
function ell(m, name, c, rx, ry, rz, opt) {
  return m.sweep(name, (s) => { const a = Math.PI * s, e = Math.max(.012, Math.sin(a)); return {c: add(c, [-rx * Math.cos(a), 0, 0]), u: [0, 1, 0], v: [0, 0, 1], a: ry * e, b: rz * e, r: opt.r}; }, {ns: opt.ns ?? 16, nt: opt.nt ?? 18, ...opt});
}
/** 축을 따라 늘인 관(팔다리 · 손가락) — from 에서 dir 로 L, 반지름 r0 → r1 */
function limb(m, name, from, dir, L, r0, r1, opt) {
  const D = norm(dir); let U = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; U = norm(add(U, D, -(U[0] * D[0] + U[1] * D[1] + U[2] * D[2]))); const V = norm(cross(D, U));
  const R = (s) => (r0 + (r1 - r0) * s) * (opt.prof ? opt.prof(s) : 1); // prof(s): 굵기 배율 — 마디 · 근육
  return m.sweep(name, (s) => ({c: add(from, D, L * s), u: U, v: V, a: R(s), b: R(s) * (opt.flat ?? 1)}), {ns: opt.ns ?? 6, nt: opt.nt ?? 8, capEnd: opt.cap ?? (r1 * .9), capRings: 2, ...opt});
}

// ── 어른 얼굴(2026-12-25 [사용자: 기준 사진 한 장 + "갓파 최종 형태 얼굴은 이렇게 만들어줘 어른버전"]) ──
//   사진 픽셀은 쓰지 않고 생김새만 눈으로 옮겼다(사진은 저장소에 넣지 않는다). 어린 것 · 새끼는 예전 얼굴 그대로다.
//   생김새: 벗겨진 연노랑 정수리(접시) · 그 둘레에 검은 머리칼 한 줄(앞은 이마로 늘어지고 옆은 삐죽 뻗는다) · 눈썹뼈 밑의 작고 졸린 눈(무거운 윗눈꺼풀 · 눈 밑 살) ·
//   납작한 코에 콧구멍 둘 · 앞으로 불룩한 넓은 연노랑 주둥이 · 양 끝이 처진 입 · 옆으로 뾰족한 귀 · 올리브빛 살갗(뺨 줄무늬 없음).
//   머리는 세로 축으로 짓는다 — 둘레 방향 반지름을 바꾸면 얼굴 앞뒤 깊이(눈두덩 · 눈썹뼈 · 광대)가 된다(예전 머리는 얼굴 한가운데가 극점이라 깊이를 못 팠다).
/** 세로 축 타원체 — 극점이 위 · 아래, 이음매는 뒤(-X). 눈알 · 눈꺼풀처럼 앞에서 보는 공에 쓴다(극점이 앞이면 눈동자 한가운데에 부채꼴 이음매가 보였다) */
function yball(m, name, c, rx, ry, rz, opt) {
  return m.sweep(name, (s) => { const a = Math.PI * s, e = Math.max(.012, Math.sin(a)); return {c: add(c, [0, -ry * Math.cos(a), 0]), u: [1, 0, 0], v: [0, 0, -1], a: rx * e, b: rz * e}; }, {ns: 6, nt: 10, ...opt});
}
function realHead(m, st, HC, HR, H) {
  const [RX, RY0, RZ] = HR, RY = RY0 * .88 /* 턱 쪽은 짧게 — 주둥이가 얼굴 아래를 채운다 */, RYT = RY0 * 1.36, HL = .55 /* 머리칼 뿌리 높이 — 그 위가 접시 */, flat = {...st, stripe: 0};
  const OLIVE = [92, 116, 44], OLIVE_D = [40, 56, 24], OLIVE_L = [150, 162, 66], MUZ = [180, 186, 78], MUZ_L = [214, 216, 124], MUZ_D = [124, 138, 52], DOME = [192, 200, 108], BLACK = [22, 21, 24];
  const EU = .43, EYN = .17, EV = Math.asin(EYN); // 눈 자리(앞에서 옆으로 돈 각 · 높이)
  const surf = (u, v, k = 1) => [HC[0] + RX * k * Math.cos(v) * Math.cos(u), HC[1] + (v > 0 ? RYT : RY) * Math.sin(v), HC[2] + RZ * k * Math.cos(v) * Math.sin(u)];
  const loc = (p) => { const lx = (p[0] - HC[0]) / RX, dy = p[1] - HC[1], yn = dy / (dy > 0 ? RYT : RY), lz = p[2] / RZ; return {lx, yn, lz, ab: Math.atan2(Math.abs(lz), lx)}; };
  // 얼굴 굴곡 — ab: 정면에서 옆으로 돈 각(0 앞 · π 뒤), yn: 높이(-1 턱 밑 · 1 정수리)
  const faceR = (th, s) => {
    const yn = -Math.cos(Math.PI * s), ab = Math.abs(Math.atan2(Math.sin(th), Math.cos(th)));
    let r = 1;
    r += .085 * G(yn, .36, .1) * smooth(1.3, .5, ab);                     // 눈썹뼈
    r -= .13 * G(yn, EYN, .12) * G(ab, EU, .21);                           // 눈두덩
    r += .05 * G(yn, .04, .15) * G(ab, 0, .15);                            // 콧대
    r += .065 * G(yn, -.08, .15) * G(ab, .92, .26);                         // 광대
    r += .03 * G(yn, EYN - .17, .05) * G(ab, EU, .16);                     // 눈 밑 살
    r -= .17 * smooth(-.15, -.85, yn) * smooth(.35, 1.2, ab) * smooth(2.6, 1.7, ab); // 턱으로 갈수록 좁게
    r -= .012 * G(yn, HL, .05);                                         // 머리칼 뿌리 밑의 골
    r -= .05 * smooth(HL - .02, HL + .2, yn);                                      // 접시 돔
    return r;
  };
  m.sweep('head', (s) => { const a = Math.PI * s, e = Math.max(.012, Math.sin(a)), yn = -Math.cos(a); return {c: [HC[0], HC[1] + yn * (yn > 0 ? RYT : RY), HC[2]], u: [1, 0, 0], v: [0, 0, -1], a: RX * e, b: RZ * e, r: faceR}; },
    {ns: 22, nt: 30, island: [0, .3, .5, .62], bone: 'head',
      paint: (p, n) => {
        const {lx, yn, lz, ab} = loc(p);
        let c = skin(p, n, 0, flat, smooth(-.4, -.9, yn) * .45);
        c = mix(c, OLIVE, .86 * smooth(2.2, 1.1, ab));                     // 얼굴 쪽은 올리브빛 — 뒤통수 · 목은 몸 색 그대로
        c = c.map((v) => v * (.88 + .24 * fbm([p[0] * 5, p[1] * 5, p[2] * 5], 3)));
        c = mix(c, OLIVE_L, G(yn, -.1, .15) * G(ab, .9, .28) * .45);       // 광대 윤기
        c = mix(c, OLIVE_L, G(yn, .38, .05) * smooth(1.2, .4, ab) * .45);   // 눈썹뼈 윤기
        c = mix(c, OLIVE_D, G(yn, EYN + .02, .14) * G(ab, EU, .23) * .7);
        c = mix(c, OLIVE_D, G(ab, .17, .045) * G(yn, .1, .1) * .4); c = mix(c, OLIVE_L, G(ab, 0, .07) * G(yn, .1, .12) * .35); // 콧대 옆 그늘 · 콧등 윤기        // 눈두덩 그늘
        c = mix(c, OLIVE_D, G(yn, EYN - .2, .022) * G(ab, EU, .17) * .65); // 눈 밑 살 아래 주름
        c = mix(c, OLIVE_D, G(yn, EYN - .02, .1) * G(ab, EU + .34, .05) * .45); // 눈꼬리 주름
        { const fold = .5 + .34 * smooth(.02, -.5, yn); c = mix(c, OLIVE_D, G(ab, fold, .035) * smooth(.06, -.02, yn) * smooth(-.62, -.4, yn) * .6); } // 코 옆에서 입가로 내려오는 주름
        // 접시 — 벗겨진 연노랑 정수리. 머리칼 뿌리 둘레는 짙다
        let d = mix(DOME, [150, 170, 84], .55 * fbm([p[0] * 4 + 3, p[1] * 4, p[2] * 4], 3));
        d = mix(d, [118, 140, 62], speck(p, 14, .7) * .35); d = mix(d, [232, 234, 168], smooth(.75, .98, n[1] * .8 + n[0] * .35) * .5);
        c = mix(c, d, smooth(HL, HL + .08, yn));
        c = mix(c, BLACK, G(yn, HL, .04) * .9);                            // 머리칼 뿌리 띠
        c = c.map((v) => v * (1 - .25 * smooth(.36, .56, yn) * smooth(HL, HL - .04, yn))); // 머리칼 밑 그늘
        c = c.map((v) => v * (1 - .2 * G(ab, 1.5, .2) * G(yn, 0, .2))); // 귀 뿌리 그늘
        return c.map((v) => v * (.97 + .06 * noise(p[0] * 40, p[1] * 40, p[2] * 40)));
      }});

  // ── 눈(작다 — 짙은 갈색 눈동자가 거의 다 차고 흰자는 구석에만) + 윗눈꺼풀 · 눈 밑 살 ──
  const ER = .16 * H;
  for (const sd of [-1, 1]) {
    const c = surf(sd * EU, EV, .86), o = norm(add(c, HC, -1)), look = norm([o[0] * .55 + .62, o[1] * .55 - .2, o[2] * .55]);
    yball(m, 'eye' + sd, c, ER, ER, ER, {ns: 6, nt: 10, island: sd < 0 ? [.5, .1, .75, .3] : [.75, .1, 1, .3], bone: 'head',
      paint: (p, n) => {
        const d = n[0] * look[0] + n[1] * look[1] + n[2] * look[2];
        let col = mix([214, 204, 176], [168, 150, 120], smooth(.5, .1, d)); // 흰자(누르스름) — 가장자리는 어둡다
        col = mix(col, [56, 34, 16], smooth(.755, .8, d)); col = mix(col, [84, 52, 22], smooth(.78, .84, d) * smooth(.92, .86, d) * .6); // 홍채
        col = mix(col, [8, 8, 10], smooth(.885, .92, d));                  // 눈동자
        const h = norm([look[0] + .1, look[1] - .1, look[2] - sd * .26]), sh /* 반짝이는 눈꺼풀 밑, 눈동자 옆 아래 — 위쪽이면 윗눈꺼풀에 가린다 */ = n[0] * h[0] + n[1] * h[1] + n[2] * h[2];
        col = mix(col, [250, 250, 244], smooth(.986, .994, sh));         // 반짝이 하나
        return col.map((v) => v * (1 - .4 * smooth(0, .7, n[1])));      // 눈꺼풀 그늘
      }});
    // 윗눈꺼풀 — 눈알 위쪽 절반 가까이를 덮는다(졸린 눈). 눈 밑 살은 아래를 받친다
    const up = add(add(c, [0, 1, 0], .4 * ER), o, -.1 * ER), lo = add(add(c, [0, -1, 0], .78 * ER), o, -.26 * ER);
    yball(m, 'lidU' + sd, up, ER * 1.12, ER * 1.0, ER * 1.5, {ns: 6, nt: 12, island: sd < 0 ? [.5, .42, .56, .5] : [.56, .42, .62, .5], bone: 'head',
      paint: (p, n) => { let k = mix(mix(OLIVE, OLIVE_D, .3), OLIVE_L, smooth(.1, .8, n[1]) * .3); k = mix(k, OLIVE_D, smooth(up[1] - .45 * ER, up[1] - .85 * ER, p[1]) * .85); return k.map((v) => v * (.92 + .16 * noise(p[0] * 20, p[1] * 20, p[2] * 20))); }});
    yball(m, 'lidL' + sd, lo, ER * 1.02, ER * .95, ER * 1.5, {ns: 5, nt: 12, island: sd < 0 ? [.62, .42, .68, .5] : [.68, .42, .74, .5], bone: 'head',
      paint: (p, n) => { let k = mix(mix(OLIVE, OLIVE_D, .25), OLIVE_L, smooth(.1, .8, n[1]) * .35); k = mix(k, OLIVE_D, smooth(lo[1] + .6 * ER, lo[1] + .9 * ER, p[1]) * .5 + smooth(-.2, -.8, n[1]) * .5); return k.map((v) => v * (.92 + .16 * noise(p[0] * 20, p[1] * 20, p[2] * 20))); }});
  }

  // ── 주둥이(앞으로 불룩 · 넓다) — 윗면 뿌리에 콧구멍 둘, 앞면에 양 끝이 처진 입 ──
  {
    const B0 = [HC[0] + .5 * RX, HC[1] - .4 * RY0, 0], L = .5 * RX + .3 * H, A = .37 * H, B = .58 * H;
    const cy = (s) => B0[1] - .07 * H * s * s, ym = (z) => -.07 * H - .15 * H * Math.pow(Math.min(1, Math.abs(z) / B), 1.7); // 입선(중심선에서 잰 높이)
    m.sweep('beak', (s) => { const k = Math.pow(Math.max(.0004, 1 - Math.pow(s, 2.5)), .5);
      return {c: [B0[0] + L * s, cy(s), 0], u: [0, 1, 0], v: [0, 0, 1], a: A * k, b: B * Math.pow(k, .8), e: 2.3,
        r: (th) => { const y = A * k * Math.cos(th), z = B * k * Math.sin(th), dm = y - ym(z), on = smooth(.3, .55, s); return 1 - .06 * G(dm, 0, .028 * H) * on + .035 * G(dm, -.075 * H, .04 * H) * on; }}; },
      {ns: 13, nt: 18, island: [.5, .3, .99, .42], bone: 'head',
        paint: (p, n) => {
          const t = (p[0] - B0[0]) / L, dm = p[1] - cy(clamp(t)) - ym(p[2]);
          let c = mix(OLIVE, MUZ, smooth(.34, .56, t) * (1 - .8 * smooth(.35, .9, n[1]) * smooth(.9, .66, t))); // 콧등(윗면 뿌리)은 얼굴 색 그대로
          c = mix(c, MUZ_L, smooth(.15, .9, n[1]) * smooth(.4, .7, t) * .6); c = mix(c, MUZ_D, smooth(-.1, -.8, n[1]) * .65);
          c = c.map((v) => v * (.9 + .2 * fbm([p[0] * 6, p[1] * 6, p[2] * 6], 3)));
          const front = smooth(.42, .6, t);
          c = mix(c, [196, 190, 104], G(dm, -.07 * H, .04 * H) * front * .4);   // 도톰한 아랫입술
          c = mix(c, [42, 40, 18], smooth(.02, .005, Math.abs(dm)) * front * .95); // 입선
          c = mix(c, MUZ_D, G(dm, .03 * H, .02 * H) * front * .3);              // 윗입술 그늘
          for (const sd of [-1, 1]) { // 콧구멍 — 주둥이 윗면, 눈 사이 바로 아래
            const d = Math.hypot((p[0] - (B0[0] + .68 * L)) / (.055 * H), (p[2] - sd * .095 * H) / (.05 * H));
            c = mix(c, OLIVE_D, smooth(1.9, 1.1, d) * smooth(0, .5, n[1]) * .5); c = mix(c, [20, 20, 10], smooth(1.05, .7, d) * smooth(0, .4, n[1]));
          }
          return c.map((v) => v * (.96 + .08 * noise(p[0] * 36, p[1] * 36, p[2] * 36)));
        }});
  }

  // ── 귀(옆으로 뾰족하게, 끝이 조금 위 · 뒤로) ──
  for (const sd of [-1, 1]) {
    const root = surf(sd * 1.48, -.03, .9), o = norm([root[0] - HC[0], 0, root[2]]), D = norm(add(add(o.map((q) => q * .8), [0, 1, 0], .42), [-1, 0, 0], .5)), Lr = .7 * H;
    const U = norm(cross(D, [1, 0, 0]).map((q) => q * sd)), V = norm(cross(D, U));
    m.sweep('ear' + sd, (s) => ({c: add(add(root, D, Lr * s), [0, 1, 0], .05 * H * s * s), u: U, v: V, a: .21 * H * Math.pow(1 - s, .75) * (.55 + .9 * G(s, .3, .35)) + .008, b: .07 * H * (1 - .7 * s) + .006}),
      {ns: 5, nt: 6, capEnd: .02, capRings: 1, island: sd < 0 ? [.5, .5, .62, .62] : [.62, .5, .74, .62], bone: 'head',
        paint: (p, n, [s]) => { let c = mix(OLIVE, OLIVE_L, .25 + .3 * s); c = mix(c, [86, 84, 40], smooth(.25, .8, n[0]) * smooth(.9, .2, s) * .75); /* 귓속 */ return c.map((v) => v * (.9 + .2 * noise(p[0] * 14, p[1] * 14, p[2] * 14)) * (1 - .3 * smooth(.2, 0, s))); }});
  }

  // ── 머리칼 — 접시 둘레에 검은 한 줄. 앞은 이마로 늘어지고 옆 · 뒤는 삐죽 뻗다가 처진다 ──
  const NH = 60, rnd = (i, k) => noise(i * 1.37 + k * 5.1, k * 2.3, i * .71);
  for (let i = 0; i < NH; i++) {
    const u = (i + .5) / NH * Math.PI * 2 + .09 * (rnd(i, 1) - .5), dx = Math.cos(u), dz = Math.sin(u), front = smooth(.35, .85, dx);
    const v = Math.asin(HL) + .05 * (rnd(i, 2) - .5), root = surf(u, v, 1), o = norm([dx * RX, 0, dz * RZ]);
    const tg = [-dz, 0, dx], dir = norm(add(add(o.map((q) => q * mix([1], [.72], front)[0]), [0, -1, 0], mix([.08 + .6 * rnd(i, 3) * rnd(i, 8) * 1.6], [1], front)[0]), tg, (rnd(i, 9) - .5) * .7));
    const len = mix([.3 + .62 * rnd(i, 4)], [.2 + .3 * rnd(i, 5)], front)[0] * st.hair * H, W = (.02 + .028 * rnd(i, 6)) * H, sag = mix([.38], [.04], front)[0] * len;
    const tw = norm(cross(dir, o[1] === 0 && Math.abs(dir[1]) > .98 ? [dz, 0, -dx] : o)), nn = norm(cross(tw, dir));
    m.sweep('hair' + i, (s) => ({c: add(add(root, dir, len * s), [0, -1, 0], sag * s * s), u: nn, v: tw, a: .016 * (1 - .5 * s) + .004, b: W * (1 - .9 * Math.pow(s, 2.6)) + .004}),
      {ns: 3, nt: 3, capEnd: .015, capRings: 1, island: [.75 + (i % 5) * .05, i % 2 ? .5 : .42, .8 + (i % 5) * .05, i % 2 ? .58 : .5], bone: 'head',
        paint: (p, n, [s, t]) => mix(BLACK, [70, 62, 60], .25 * smooth(.4, .9, Math.sin(t * Math.PI * 6 + i)) + .12 * rnd(i, 7)).map((q) => q * (.8 + .3 * s))});
  }
}

function build(key) {
  const st = STAGES[key], m = new Model(), H = st.head, Lm = st.limb;
  // ── 몸통(작고 가늘다 — 가슴이 조금 넓고 배가 둥글다) ──
  //   2026-12-24 — 엉덩이 · 볼록한 배 · 가슴 · 넓은 어깨 · 가는 목 순으로 굴곡을 줬다(예전엔 밋밋한 방추형)
  const TP = [[-1.7, .3, .32], [-1.25, .5, .5], [-.5, .6, .56], [.3, .56, .5], [.9, .5, .5], [1.3, .46, .53], [1.62, .35, .36], [1.8, .3, .3]];
  const tp = (x) => { let i = 0; while (i < TP.length - 2 && x > TP[i + 1][0]) i++; const A = TP[i], B = TP[i + 1], t = clamp((x - A[0]) / (B[0] - A[0])), k = t * t * (3 - 2 * t); return [A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; };
  m.sweep('torso', (s) => { const x = -1.7 + 3.5 * s, [a, b] = tp(x), pot = G(x, -.45, .8), chest = G(x, 1.0, .35);
    return {c: [x, 0, 0], u: [0, 1, 0], v: [0, 0, 1], a, b, r: (th) => { const dn = Math.max(0, -Math.cos(th)), up = Math.max(0, Math.cos(th)); return 1 + .14 * pot * dn * dn + .05 * chest * dn - .05 * up * up * (1 - pot * .5); }}; },
    {ns: 16, nt: 14, capStart: .2, capEnd: .1, capRings: 3, island: [0, 0, .5, .3], bone: 'body',
      paint: (p, n, [s, t]) => {
        const env = smooth(-1.66, -1.25, p[0]) * smooth(1.72, 1.3, p[0]), belly = smooth(-.22, -.6, n[1]) * env;
        let c = skin(p, n, p[0] * .9, st, belly, smooth(-.62, -.08, n[1]));
        c = mix(c, DARK, 4 * belly * (1 - belly) * .2); // 배 판 둘레의 옅은 테
        c = c.map((v) => v * (1 - .1 * belly * smooth(.9, .985, Math.sin(p[0] * 8.5 + .6)))); // 배의 가로 주름
        c = mix(c, DARK, smooth(.9, .995, n[1]) * (.2 + .12 * Math.sin(p[0] * 15))); // 등줄
        for (const sd of [-1, 1]) { const d = Math.hypot(p[0] - 1.3, p[1] - .08, p[2] - sd * .46), dh = Math.hypot(p[0] + 1.45, p[1] + .1, p[2] - sd * .3); c = c.map((v) => v * (1 - .2 * smooth(.42, .16, d)) * (1 - .16 * smooth(.4, .18, dh))); } // 겨드랑이 · 사타구니 그늘
        return c.map((v) => v * (1 - .22 * smooth(1.35, 1.8, p[0]))); // 턱 밑 · 목 그늘
      }});

  // ── 머리(큰 공 — 아래가 조금 좁고 뒤통수가 둥글다) ──
  const HC = [2.55, .12, 0], HR = [.98 * H, .92 * H, .96 * H];
  if (st.real) realHead(m, st, HC, HR, H); else {
  ell(m, 'head', HC, HR[0], HR[1], HR[2], {ns: 16, nt: 20, island: [0, .3, .5, .62], bone: 'head',
    r: (th) => 1 - .1 * Math.max(0, -Math.cos(th)),
    paint: (p, n) => {
      const yr = (p[1] - HC[1]) / HR[1]; let c = skin(p, n, (p[1] - HC[1]) * 1.6 + p[0] * .25, st, smooth(-.3, -.85, yr) * .6);
      // 뺨 줄무늬 — 눈 아래 · 옆으로 짙은 띠가 둘(기준 그림)
      const cheek = smooth(.1, .5, p[0] - HC[0]) * smooth(.2, -.3, yr) * smooth(.3, .8, Math.abs(p[2]) / HR[2]);
      c = mix(c, DARK, cheek * smooth(.6, .85, Math.sin((p[1] - HC[1]) * 9 + p[0] * 2)) * .8);
      // 눈두덩 — 눈 둘레가 살짝 짙다
      for (const sd of [-1, 1]) { const e = headSurf(sd * .48, .32, .86), d = Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) / ER; c = c.map((v) => v * (1 - .25 * smooth(1.45, 1.02, d))); }
      // 2026-12-24 머리칼 밑 그늘 — 앞머리 · 옆머리가 얼굴에 드리운다
      { const dx = (p[0] - HC[0]) / HR[0], dz = (p[2] - HC[2]) / HR[2], L = Math.hypot(dx, dz) || 1, h = hairLine(dx / L, dz / L); c = c.map((v) => v * (1 - .2 * smooth(h - .3, h, yr))); }
      return c;
    }});
  const headSurf = (u, v, k = 1) => [HC[0] + HR[0] * k * Math.cos(v) * Math.cos(u), HC[1] + HR[1] * k * Math.sin(v), HC[2] + HR[2] * k * Math.cos(v) * Math.sin(u)];

  // ── 눈(크고 동그란 흰 눈 — 얼굴 앞 위쪽에 툭 튀어나온다. 검은 눈동자가 크고 반짝이 점 둘) ──
  const ER = .37 * st.eye * H; // 기준 그림처럼 얼굴 폭의 3분의 1 가까이
  for (const sd of [-1, 1]) {
    const c = headSurf(sd * .48, .32, .86);
    ell(m, 'eye' + sd, c, ER, ER * 1.04, ER, {ns: 12, nt: 14, island: sd < 0 ? [.5, .1, .75, .3] : [.75, .1, 1, .3] /* 2026-12-24 눈 칸을 네 배로 — 눈동자 테 · 반짝이가 또렷하게 */, bone: 'head',
      paint: (p, n) => {
        // 눈동자는 앞(+x)과 조금 안쪽 · 아래를 본다
        const look = norm([1, -.1, -sd * .28]), d = n[0] * look[0] + n[1] * look[1] + n[2] * look[2];
        let col = [250, 250, 246];
        col = col.map((v) => v * (1 - .14 * smooth(.15, .85, n[1]))); // 앞머리 그늘이 흰자 위쪽에
        col = mix(col, [70, 44, 24], smooth(.5, .56, d)); // 눈동자 둘레의 짙은 갈색 테
        col = mix(col, [14, 14, 18], smooth(.57, .63, d));
        { const lo = norm([.9, -.42, -sd * .1]), sl = n[0] * lo[0] + n[1] * lo[1] + n[2] * lo[2]; col = mix(col, [46, 60, 82], smooth(.9, .985, sl) * smooth(.6, .66, d) * .55); } // 눈동자 아래쪽에 비친 물빛
        // 반짝이 — 눈동자 위쪽에 큰 점 하나 · 작은 점 하나
        const h1 = norm([.86, .32, -sd * .18]), h2 = norm([.95, -.05, -sd * .38]);
        const s1 = n[0] * h1[0] + n[1] * h1[1] + n[2] * h1[2], s2 = n[0] * h2[0] + n[1] * h2[1] + n[2] * h2[2];
        col = mix(col, [255, 255, 255], smooth(.975, .985, s1)); col = mix(col, [255, 255, 255], smooth(.993, .996, s2));
        // 2026-11-26 [사용자: "갓파 캐릭터 디테일 조금만 더 다듬어줘"] — 기준 그림처럼 흰자 둘레에 짙은 테(머리에 묻히는 가장자리)
        const ob = norm(add(c, HC, -1)), rim = n[0] * ob[0] + n[1] * ob[1] + n[2] * ob[2];
        col = mix(col, [34, 40, 34], smooth(.32, .16, rim));
        return col;
      }});
  }
  // ── 부리(넓고 납작한 연둣빛 — 얼굴 앞 아래에서 앞으로, 끝이 둥글고 살짝 아래로. 입선이 양옆으로 올라간다) ──
  {
    const b0 = headSurf(0, -.2, .82);
    m.sweep('beak', (s) => { const ph = s * Math.PI / 2, x = b0[0] + .62 * H * Math.sin(ph), env = Math.max(.02, Math.cos(ph)); return {c: [x, b0[1] - .1 * s * s, 0], u: [0, 1, 0], v: [0, 0, 1], a: .2 * H * Math.pow(env, .5), b: .4 * H * Math.pow(env, .35), e: 2.4}; },
      {ns: 12, nt: 18, island: [.74, .3, .99, .42], bone: 'head',
        paint: (p, n) => {
          // 윗부리는 밝은 연노랑 · 아랫부리는 조금 짙다, 가운데 등줄이 밝게
          const mid = b0[1] - .03 + .16 * Math.pow(Math.min(1, Math.abs(p[2]) / (.4 * H)), 2.2);
          let c = p[1] > mid ? mix([228, 232, 150], BEAK, smooth(.4, -.2, n[1]) * .6) : mix(BEAK, BEAK_D, .45);
          c = mix(c, [246, 246, 190], smooth(.05, .0, Math.abs(p[2])) * smooth(.3, .9, n[1]) * .6);
          // 입선 — 양 끝이 위로 말려 웃는 입. 바로 아래 옅은 분홍 입술
          const dm = p[1] - mid;
          c = mix(c, [214, 150, 140], smooth(-.06, -.015, dm) * smooth(0, -.02, dm) * .7);
          c = mix(c, [96, 74, 60], smooth(.02, .006, Math.abs(dm)) * .9);
          // 콧구멍 둘
          for (const sd of [-1, 1]) { const d = Math.hypot((p[0] - (b0[0] + .42 * H)) / .05, (p[2] - sd * .1 * H) / .035, (p[1] - (b0[1] + .14 * H)) / .06); c = mix(c, [90, 90, 60], smooth(1.2, .6, d)); c = mix(c, [255, 255, 226], smooth(1, .2, Math.hypot((p[0] - (b0[0] + .28 * H)) / .15, (p[2] - sd * .17 * H) / .045)) * smooth(.4, .9, n[1]) * .32); /* 윗부리 양옆의 윤기 */ }
          c = c.map((v) => v * (.95 + .08 * noise(p[0] * 18, p[1] * 18, p[2] * 18)));
          return c;
        }});
  }
  // ── 접시(정수리 — 옅은 연두색 납작한 원판, 가장자리가 조금 도톰) ──
  {
    const top = add(headSurf(0, Math.PI / 2 - .12, .97), [0, .11 * H, 0]); // 머리칼 덩이 위로 — 정수리에 접시가 보이게
    m.sweep('dish', (s) => { const a = Math.PI * s, e = Math.max(.02, Math.sin(a)); return {c: [top[0] - .3 * H * Math.cos(a), top[1] + .07 /* 오목한 가운데로 머리칼 덩이가 뚫고 올라오지 않게 조금 띄운다 */, 0], u: [0, 1, 0], v: [0, 0, 1], a: .085 * Math.pow(e, .4), b: .34 * H * e, e: 3.2,
      // 2026-12-24 접시답게 — 가장자리는 도톰한 테, 가운데는 오목하게 꺼진다(예전엔 볼록한 원판)
      r: (th) => { if (Math.cos(th) <= 0) return 1; const rho = Math.hypot(Math.cos(a), Math.sin(th) * e); return .45 + .55 * smooth(.42, .88, rho); }}; },
      {ns: 8, nt: 14, island: [.5, .3, .74, .42], bone: 'head', paint: (p, n) => {
        const rho = Math.hypot((p[0] - top[0]) / (.3 * H), p[2] / (.34 * H));
        let c = mix([184, 226, 216], DISH, smooth(.3, .72, rho)); // 가운데는 고인 물빛
        c = c.map((v) => v * (1 - .14 * smooth(.5, .7, rho) * smooth(.8, .7, rho))); // 테 안쪽 그늘
        c = mix(c, [232, 244, 208], smooth(.74, .86, rho) * smooth(.1, .6, n[1])); // 밝은 테
        c = mix(c, DISH.map((v) => v * .7), smooth(.25, -.4, n[1])); // 옆 · 밑은 짙게
        const hl = Math.hypot((p[0] - top[0]) / (.3 * H) - .22, p[2] / (.34 * H) + .26), h2 = Math.hypot((p[0] - top[0]) / (.3 * H) + .3, p[2] / (.34 * H) - .22);
        return mix(c, [255, 255, 255], Math.max(smooth(.2, .1, hl) * .85, smooth(.07, .03, h2) * .7) * smooth(.75, .6, rho)); // 물 위 반짝이
      }});
  }
  // ── 머리칼 — 머리 위를 통째로 덮는 덥수룩한 갈색 덩이(가발처럼) + 가장자리에 늘어진 굵은 가닥 ──
  //   2026-11-26 처음 판은 가는 가닥 마흔여섯이 듬성듬성해 발톱처럼 보였다. 기준 그림의 머리칼은 접시 둘레부터 머리를 덮고
  //   앞머리는 눈 바로 위까지, 옆은 눈높이 아래 뺨까지, 뒤는 목덜미까지 내려오며 끝이 삐죽삐죽하다
  const hairLine = (dirx, dirz) => { const front = Math.max(0, dirx), back = Math.max(0, -dirx); return .5 * front + .08 * (1 - front - back) - .25 * back; };
  {
    const CR = HR.map((v) => v * 1.09);
    m.sweep('hairCap', (s) => { const a = Math.PI * s, e = Math.max(.012, Math.sin(a)), cx = -Math.cos(a); return {c: add(HC, [-CR[0] * Math.cos(a), .03, 0]), u: [0, 1, 0], v: [0, 0, 1], a: CR[1] * e, b: CR[2] * e,
      r: (th) => {
        const yn = Math.cos(th) * e, zn = Math.sin(th) * e, L = Math.hypot(cx, zn) || 1, h = hairLine(-cx / L * -1, zn / L);
        // 끝이 삐죽삐죽 — 둘레 방향으로 톱니
        const ang = Math.atan2(Math.abs(zn), -cx), jag = .1 * Math.abs(Math.sin(ang * 13)) + .05 * Math.cos(ang * 31); // 좌우 대칭
        const on = smooth(h - .005 + jag, h + .025 + jag, yn); // 경계를 좁게 — 넓으면 머리 겉과 겹치는 띠가 반투명하게 비쳤다
        return .78 + (1 - .78) * on + .04 * on * Math.sin(ang * 23 + yn * 9); // 덮지 않는 곳은 머리 속(머리 아래쪽이 좁아 .86 이면 뺨에 갈색이 비쳤다)
      }}; },
      {ns: 20, nt: 28, island: [.5, .42, .75, .62], bone: 'head',
        paint: (p, n, [s, t]) => { const ang = Math.atan2(p[2] - HC[2], p[0] - HC[0]); let c = mix(HAIR, HAIR_D, .35 + .35 * Math.sin(ang * 40 + noise(p[0] * 6, p[1] * 6, p[2] * 6) * 6)); c = mix(c, [204, 156, 100], smooth(.75, .95, Math.sin(ang * 17 + noise(p[0] * 4, p[1] * 4, p[2] * 4) * 5)) * .5); /* 밝은 결 */
          c = mix(c, HAIR_D.map((v) => v * .78), smooth(.82, .97, Math.sin(ang * 71 + noise(p[0] * 9, p[1] * 9, p[2] * 9) * 4)) * .35); // 가는 가닥 골(2026-12-24)
          const dr = Math.hypot((p[0] - HC[0] - .114 * H) / (.3 * H), p[2] / (.34 * H)), up = smooth(.55, .9, (p[1] - HC[1]) / CR[1]); // 접시 둘레에 드리운 그늘
          return c.map((v) => v * (.82 + .3 * smooth(.2, 1, (p[1] - HC[1]) / CR[1]) + .08 * noise(p[0] * 25, p[1] * 25, p[2] * 25)) * (1 - .3 * up * smooth(1.9, 1.05, dr))); }});
    // 가장자리 굵은 가닥 — 덩이 끝에서 아래로 늘어진다(얼굴 앞은 짧게)
    let k = 0; const cnt = 30;
    for (let i = 0; i < cnt; i++) {
      const u = (i + .5) / cnt * Math.PI * 2, dx = Math.cos(u), dz = Math.sin(u), front = Math.max(0, dx), v = Math.asin(clamp(hairLine(dx, dz) + .04, -.9, .9));
      if (front > .55 && Math.abs(dz) < .5) { k++; continue; } // 눈 · 부리 앞은 비운다
      const root = headSurf(u, v, 1.08), out = norm(add(root, HC, -1)), dir = norm(add(out.map((q) => q * .45), [0, -1, 0], 1));
      const len = (.32 + .12 * Math.sin(i * 2.3) + .15 * (1 - front)) * st.hair * H, W = (.16 + .04 * Math.sin(i * 1.7)) * H, tw = norm(cross(dir, out)), nn = norm(cross(tw, dir));
      m.sweep('hair' + k++, (s) => ({c: add(add(root, dir, len * s), out, .04 * Math.sin(s * Math.PI)), u: nn, v: tw, a: .035 * (1 - .6 * s) + .006, b: W * (1 - .9 * Math.pow(s, 1.2)) + .006}),
        {ns: 3, nt: 4, capEnd: .02, capRings: 1, island: [.75 + (k % 5) * .05, .42, .8 + (k % 5) * .05, .5], bone: 'head',
          paint: (p, n, [s, t]) => mix(HAIR, HAIR_D, .3 + .4 * Math.sin(t * Math.PI * 5 + k)).map((q) => q * (.85 + .2 * (1 - s)))});
    }
    // 2026-12-24 안쪽 줄 — 바깥 가닥 뒤로 한 줄 더(짧고 짙다), 옆 · 뒤에만. 가닥 틈으로 초록 머리가 비쳐 듬성듬성해 보였다
    const cnt2 = 12;
    for (let i = 0; i < cnt2; i++) {
      const u = Math.PI * (.42 + 1.16 * (i + .5) / cnt2), dx = Math.cos(u), dz = Math.sin(u), v = Math.asin(clamp(hairLine(dx, dz) + .1, -.9, .9));
      const root = headSurf(u, v, 1.04), out = norm(add(root, HC, -1)), dir = norm(add(out.map((q) => q * .3), [0, -1, 0], 1));
      const len = (.36 + .08 * Math.sin(i * 3.1)) * st.hair * H, W = (.19 + .03 * Math.sin(i * 2.9)) * H, tw = norm(cross(dir, out)), nn = norm(cross(tw, dir));
      m.sweep('hairIn' + i, (s) => ({c: add(add(root, dir, len * s), out, .02 * Math.sin(s * Math.PI)), u: nn, v: tw, a: .03 * (1 - .6 * s) + .006, b: W * (1 - .9 * Math.pow(s, 1.3)) + .006}),
        {ns: 3, nt: 4, capEnd: .02, capRings: 1, island: [.75 + (i % 5) * .05, .5, .8 + (i % 5) * .05, .58], bone: 'head',
          paint: (p, n, [s, t]) => mix(HAIR_D, HAIR, .15 + .2 * Math.sin(t * Math.PI * 5 + i)).map((q) => q * (.72 + .18 * (1 - s)))});
    }
  }
  } // 어린 것 · 새끼의 얼굴 끝

  // ── 팔(가늘고 길다 — 어깨에서 앞옆으로 뻗어 젓는다) · 손(세 갈래 물갈퀴, 끝에 작은 발톱) ──
  const fins = {}, legs = {};
  for (const sd of [-1, 1]) {
    const sh = [1.3, .08, sd * .46], D = norm([.55, -.35, sd * .76]), L = 1.25 * Lm;
    // 2026-12-24 [사용자: "갓파 좀 더 디테일하게 다듬어줘"] — 곧은 관이던 팔에 어깨 볼록 · 팔꿈치 마디 · 아래팔 굴곡 · 가는 손목
    limb(m, 'arm' + sd, sh, D, L, .155, .09, {ns: 10, nt: 8, cap: 0, island: sd < 0 ? [0, .62, .25, .74] : [.25, .62, .5, .74], bone: 'fin' + sd,
      prof: (s) => 1 + .2 * G(s, .06, .13) - .07 * G(s, .32, .1) + .26 * G(s, .5, .06) + .1 * G(s, .68, .11) - .06 * G(s, .95, .08),
      paint: (p, n, [s, t]) => { let c = skin(p, n, s * 3.2, st, smooth(-.35, -.8, n[1]) * .22); c = c.map((v) => v * (1 - .14 * G(s, .5, .035) * smooth(.2, -.4, n[1]))); /* 팔꿈치 안쪽 주름 */ return c.map((v) => v * (1 - .16 * smooth(.12, 0, s))); /* 겨드랑이 그늘 */ }});
    const wrist = add(sh, D, L);
    // 손 — 팔 방향으로 누운 넓적한 손바닥 + 부채처럼 벌린 손가락 셋(끝은 뾰족한 발톱) + 손가락 사이 물갈퀴 막(예전엔 발에만 있었다)
    let HU = Math.abs(D[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; HU = norm(add(HU, D, -(HU[0] * D[0] + HU[1] * D[1] + HU[2] * D[2]))); const HV = norm(cross(D, HU));
    const along = (p, ax) => (p[0] - wrist[0]) * ax[0] + (p[1] - wrist[1]) * ax[1] + (p[2] - wrist[2]) * ax[2];
    m.sweep('palm' + sd, (s) => { const a = Math.PI * s, e = Math.max(.02, Math.sin(a)); return {c: add(wrist, D, .1 - .15 * Math.cos(a)), u: HU, v: HV, a: .055 * Math.pow(e, .6), b: .15 * e}; },
      {ns: 6, nt: 8, island: sd < 0 ? [.5, .62, .58, .7] : [.58, .62, .66, .7], bone: 'fin' + sd, paint: (p, n) => skin(p, n, 0, st, .25 + .35 * smooth(.2, -.6, n[1]), 0)});
    for (let f = -1; f <= 1; f++) {
      const fd = norm(add(add(D, HV, f * .62), HU, -.06));
      limb(m, `finger${sd}_${f}`, add(wrist, D, .14), fd, .36 * Lm, .05, .014, {ns: 3, nt: 6, cap: .012, island: [.66 + (f + 1) * .03, .62, .69 + (f + 1) * .03, .7], bone: 'fin' + sd,
        paint: (p, n, [s]) => mix(skin(p, n, 0, st, .2, 0).map((v) => v * (1 - .16 * G(s, .38, .05))), [240, 236, 214], smooth(.72, .84, s))});
    }
    m.sweep('handweb' + sd, (s) => { const a = Math.PI * s, e = Math.max(.02, Math.sin(a)); return {c: add(wrist, D, .14 + (.14 - .15 * Math.cos(a)) * Lm), u: HU, v: HV, a: .012, b: .16 * Lm * e}; },
      {ns: 5, nt: 8, island: sd < 0 ? [.24, .86, .37, .94] : [.37, .86, .5, .94], bone: 'fin' + sd,
        paint: (p, n) => { const ang = Math.atan2(along(p, HV), Math.max(.02, along(p, D) - .1)); return mix(skin(p, n, 0, st, .5, 0), [198, 216, 122], .32).map((v) => v * (.97 - .13 * smooth(.6, .95, Math.sin(ang * 11)))); }});
    fins[sd < 0 ? 'R' : 'L'] = {root: sh, tip: wrist};
  }
  // ── 다리(뒤로 뻗어 개구리처럼 찬다 — 허벅지 · 정강이, 발은 세 갈래 물갈퀴) ──
  for (const sd of [-1, 1]) {
    const hip = [-1.45, -.1, sd * .3];
    legs[sd < 0 ? 'R' : 'L'] = {root: hip};
    const D1 = norm([-.8, -.15, sd * .45]), L1 = .95 * Lm, knee = add(hip, D1, L1), D2 = norm([-.95, .05, -sd * .12]), L2 = 1.0 * Lm, ankle = add(knee, D2, L2);
    limb(m, 'thigh' + sd, hip, D1, L1, .2, .13, {ns: 8, nt: 8, cap: .12, island: sd < 0 ? [0, .74, .25, .86] : [.25, .74, .5, .86], bone: 'leg' + sd,
      prof: (s) => 1 + .14 * G(s, .3, .22) - .05 * G(s, .72, .12) + .22 * G(s, 1, .09) /* 허벅지 근육 · 무릎 마디(2026-12-24) */, paint: (p, n, [s]) => skin(p, n, s * 2.4, st, smooth(-.35, -.8, n[1]) * .2)});
    limb(m, 'shin' + sd, knee, D2, L2, .13, .08, {ns: 8, nt: 8, cap: 0, island: sd < 0 ? [.5, .74, .75, .86] : [.75, .74, 1, .86], bone: 'leg' + sd,
      prof: (s) => 1 + .22 * G(s, 0, .09) + .2 * G(s, .32, .18) - .04 * G(s, .72, .12) + .2 * G(s, .96, .07) /* 무릎 · 종아리 · 복사뼈 */, paint: (p, n, [s]) => skin(p, n, s * 2.6 + .5, st).map((v) => v * (1 - .12 * G(s, .03, .03)))});
    for (let f = -1; f <= 1; f++) {
      const fd = norm(add(D2, [0, -.05, f * .45], 1));
      limb(m, `toe${sd}_${f}`, ankle, fd, .46 * Lm, .055, .016, {ns: 3, nt: 6, flat: .7, cap: .012, island: [.5 + (f + 1) * .08 + (sd > 0 ? .25 : 0), .86, .56 + (f + 1) * .08 + (sd > 0 ? .25 : 0), .94], bone: 'foot' + sd,
        paint: (p, n, [s]) => mix(skin(p, n, 0, st, .2, 0), [240, 236, 214], smooth(.74, .86, s))});
    }
    // 물갈퀴(발가락 사이 얇은 막)
    ell(m, 'web' + sd, add(ankle, D2, .2 * Lm), .22 * Lm, .02, .22 * Lm, {ns: 6, nt: 8, island: sd < 0 ? [0, .86, .12, .94] : [.12, .86, .24, .94], bone: 'foot' + sd,
      paint: (p, n) => { const fw = (p[0] - ankle[0]) * D2[0] + (p[1] - ankle[1]) * D2[1] + (p[2] - ankle[2]) * D2[2], ang = Math.atan2((p[2] - ankle[2]) - fw * D2[2], Math.max(.02, fw)); return mix(skin(p, n, 0, st, .5, 0), [198, 216, 122], .3).map((v) => v * (.97 - .13 * smooth(.6, .95, Math.sin(ang * 11)))); }}); // 물갈퀴 살(2026-12-24)
  }
  return {m, fins, legs};
}

const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(STAGES);
for (const key of keys) {
  const {m, fins, legs} = build(key);
  if (process.env.PARTS) { const g = {}; for (const p of m.parts) { const k = p.name.replace(/[-\d_]+$/, ''); g[k] = (g[k] ?? 0) + p.I.length / 3; } console.log(key, g); }
  const {glb, tris} = await bake(key, m, {fins, legs, source: 'design/aqua3d-review/polar/kappa-build.mjs', atlas: 2048, compress: {textureSize: 1024}, roughness: STAGES[key].real ? .36 : .5 /* 어른은 젖은 살갗처럼 조금 더 반들거린다 */, weight: (part, g, [s]) => {
    // 손(손바닥 · 손가락 · 손 물갈퀴)은 팔 끝과 같은 몫으로 통째로 — 부위마다 제 s 로 섞으면 손이 손목에서 떨어져 논다(2026-12-24)
    if (/^(palm|finger|handweb)/.test(part.name ?? '')) { const root = part.bone === 'fin1' ? 6 : 8; return [[root, .3], [root + 1, .701]]; }
    if (part.bone === 'head') return [[0, 1]];
    if (part.bone === 'tail') return [[5, 1]];
    // 다리(2026-11-26 — 두 발로 걷게): 다리마다 제 뼈. 허벅지 뿌리는 엉덩이(spine_5)와 섞어 이음매가 벌어지지 않게
    if (/^(leg|foot)/.test(part.bone)) { const li = /1$/.test(part.bone) && !/-1$/.test(part.bone) ? 10 : 11; if (part.bone.startsWith('leg') && /thigh/.test(part.name ?? '')) { const f = Math.min(1, s / .3); return [[li, .35 + .65 * f], [5, .65 * (1 - f) + .001]]; } return [[li, 1]]; }
    if (part.bone === 'fin1' || part.bone === 'fin-1') { const root = part.bone === 'fin1' ? 6 : 8; return [[root, 1 - s * .7], [root + 1, s * .7 + .001]]; }
    return spineWeight(g[0]);
  }});
  if (tris > 8000 || glb.length > 300000) throw Error(`${key} ${tris} tris ${glb.length} bytes`);
  await writeFile(`public/aqua/models/fish/${key}.glb`, glb); console.log(key, tris, 'tris', glb.length, 'bytes');
}
