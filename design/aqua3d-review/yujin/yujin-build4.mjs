// 유진 3D — 4차 업그레이드(2026-11-27):
//   · 얼굴/머리: 기존 3차 스캔 머리 + 2048 고해상도 얼굴 아틀라스에서 무손실 추출 후
//     (1) 얼굴-스캔 경계 검은 실선 및 튀어나온 회색 조각 제거(경계 z-정합 + 외곽 어두운 선 클린업)
//     (2) 머리카락 아틀라스의 밝은 살구색 점 얼룩 완전 제거 및 자연스러운 결 보강
//   · 몸통 조형:
//     (1) 어깨-소매 직각 분리 해소(어깨 안쪽에서 부드럽게 이어지는 드롭숄더 베지어 경로 + 둥근 델토이드 캡 + 스무스 웨이트)
//     (2) 골반(hips) 하단 둥근 덩어리 노출 제거 — 와이드 청바지 상단과 매끈하게 통합 + 데님 워싱/솔기 디테일
//     (3) 크로스백 끈(strap)이 쇄골에서 끊기던 문제 해결 — 앞가슴 → 어깨 위 → 등 뒤 → 가방 뒤쪽까지 완전한 폐루프 + 연결 고리
//     (4) 손 비율 자연스럽게 보정 + 손톱 셰이딩 버그(smooth(..., 0) → st[0]) 수정
//     (5) 검은 플리스 재킷 입체 음영(목깃·겨드랑이·지퍼·밑단 AO + 하이라이트) 강화
//   · 126개 관절 구조 100% 유지(기존 테스트 호환)
// 실행: node design/aqua3d-review/yujin/yujin-build4.mjs [--debug]
import {writeFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import sharp from 'sharp';
import {Model, bake, spineWeight, clamp, smooth, mix, fbm, norm, add, cross} from '../polar/kit.mjs';

const HERE = new URL('./', import.meta.url);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const lerp = (a, b, t) => a + (b - a) * t;
const cubic = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return [0, 1, 2].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
};

// ── 비율(사람 좌표 — y 위 · 얼굴 +z · 오른쪽 -x) ──
const B = {
  chin: .765, floor: -.76, neck: [-.01, -.235], bodyZ: -.235,
  shoulderY: .655, hemY: .15, crotchY: .07,
  sh: [.175, .60], el: [.228, .40], wr: [.242, .20],
  legX: .094, legR: .088,
};
const FE = {x: -.009, y: .846, rx: .058, rxR: .066, ry: .082, ryUp: .112};
const feOf = (x, y) => Math.hypot((x - FE.x) / (x > FE.x ? FE.rxR : FE.rx), (y - FE.y) / (y > FE.y ? FE.ryUp : FE.ry));
const FACE_MODEL = [[-.046, .884], [.031, .883], [-.012, .829], [-.011, .792], [-.008, .765]];
const FEAT = [
  [FACE_MODEL[0][0], FACE_MODEL[0][1], .025, .013],
  [FACE_MODEL[1][0], FACE_MODEL[1][1], .025, .013],
  [FACE_MODEL[0][0], FACE_MODEL[0][1] + .022, .031, .01],
  [FACE_MODEL[1][0], FACE_MODEL[1][1] + .022, .031, .01],
  [-.012, .83, .022, .015],
  [-.011, .8, .036, .021],
];
const featW = (x, y) => Math.max(...FEAT.map(([cx, cy, rx, ry]) => smooth(1.25, .88, Math.hypot((x - cx) / rx, (y - cy) / ry))));
const lum = (c) => .3 * c[0] + .59 * c[1] + .11 * c[2];

// 얼굴 깊이 더하기(+z = 앞). feat=0 이면 둥글게 감싸기만(머리카락용).
const FC = -.009, EYE_Y = .887, EYES = [-.0475, .028], BROW_Y = .906, NOSE_Y = .838, MOUTH_Y = .806;
const gs = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
function faceRelief(x, y, feat) {
  const u = (x - FC) / .066;
  // 옆으로 감싸기 — 가운데 0, 뺨 끝(볼 가장자리)에서 2.4cm 뒤로. 이마 위 · 턱 아래도 조금 둥글게
  let d = -.024 * Math.min(u * u, 1.6) - .010 * smooth(.9, .965, y) * (1 - .4 * u * u) - .005 * smooth(.79, .765, y);
  if (!feat) return d;
  for (const ex of EYES) {
    const side = Math.sign(ex - FC);
    d -= .0030 * gs(x, y, ex, EYE_Y + .001, .0135, .0095);       // 눈두덩
    d += .0030 * gs(x, y, ex, EYE_Y - .001, .0110, .0062);       // 눈알 · 눈꺼풀
    d += .0024 * gs(x, y, ex + side * .004, BROW_Y, .019, .0075); // 눈썹뼈
    d += .0042 * gs(x, y, FC + side * .036, .862, .016, .013);    // 광대
    d -= .0016 * gs(x, y, FC + side * .021, .816, .006, .016);    // 팔자 주름 자리(얕게)
    d += .0026 * gs(x, y, FC + side * .0105, NOSE_Y - .001, .0055, .0055); // 콧방울
  }
  // 콧대 — 눈 사이에서 코끝으로 갈수록 높아진다
  const t = clamp((EYE_Y + .004 - y) / (EYE_Y + .004 - NOSE_Y));
  d += (.0018 + .0040 * t * t) * gs(x, y, FC, y, .0062, 1) * smooth(NOSE_Y - .004, NOSE_Y + .010, y) * smooth(.895, .885, y);
  d += .0030 * gs(x, y, FC, NOSE_Y + .003, .0072, .0075);        // 코끝
  d -= .0006 * gs(x, y, FC, .824, .014, .006);                    // 코 밑
  d -= .0010 * gs(x, y, FC, .818, .0032, .006);                   // 인중 골
  d += .0028 * gs(x, y, FC - .001, MOUTH_Y + .006, .019, .0045);  // 윗입술
  d += .0034 * gs(x, y, FC - .001, MOUTH_Y - .006, .016, .005);   // 아랫입술
  d -= .0016 * gs(x, y, FC - .001, MOUTH_Y, .02, .0022);          // 입술 사이
  d -= .0018 * gs(x, y, FC, .788, .014, .005);                    // 입술 아래 오목
  d += .0034 * gs(x, y, FC, .773, .013, .009);                    // 턱끝
  return d;
}
// 피부 음영 — 사진은 정면 조명이라 하얗고 평평했다. 깊이를 따라 살짝 그늘 · 혈색을 칠한다(곱하기 · 섞기 비율).
function faceShade(x, y) {
  // 옆 가장자리 → 머리카락 쪽 그늘. 얼굴 조각이 눈 높이에서 옆으로 튀어나와 바깥 스캔 피부(회색빛)와 네모 경계를 이뤘다 —
  // 뺨 옆을 바깥 톤 쪽으로 넓게 어둡게 이어 경계를 지운다(이마 위 · 턱 아래는 빼다 — 가면 테두리처럼 보였다)
  const sideU = Math.abs(x - FC) / .062;
  let k = 1 - .22 * smooth(.62, 1.02, sideU) * smooth(.935, .9, y) * smooth(.8, .83, y);
  let blush = 0;
  for (const ex of EYES) {
    const side = Math.sign(ex - FC);
    k -= .05 * gs(x, y, ex - side * .004, EYE_Y + .007, .014, .006); // 눈두덩 위(쌍꺼풀 자리)
    k -= .06 * gs(x, y, ex - side * .012, EYE_Y - .001, .005, .007); // 눈 안쪽 구석
    k -= .09 * gs(x, y, FC + side * .009, NOSE_Y + .016, .0045, .017); // 콧대 옆
    k -= .07 * gs(x, y, FC + side * .012, NOSE_Y - .001, .005, .005); // 콧방울 옆 주름
    blush += gs(x, y, FC + side * .033, .848, .017, .012);
  }
  k -= .13 * gs(x, y, FC, .827, .012, .0045);                        // 코 밑 그늘
  k -= .11 * gs(x, y, FC, .790, .013, .0045);                        // 아랫입술 밑
  k -= .06 * smooth(.776, .764, y); // 턱 아래
  k += .04 * gs(x, y, FC, NOSE_Y + .02, .004, .02) + .03 * gs(x, y, FC, .915, .02, .015); // 콧대 · 이마 빛
  return {k, blush: Math.min(blush, 1) * .2};
}

const ATLAS = 4096;
const HAIR_N = 12, HAIR_SEG = 6, HAIR_TOP = .79, HAIR_BOT = .46, HAIR_X = .16, HAIR_Z = -.39;

function sampleRaw(img, u, v) {
  const fu = clamp(u, 0, .9999) * (img.w - 1);
  const fv = clamp(v, 0, .9999) * (img.h - 1);
  const x = Math.floor(fu), y = Math.floor(fv), fx = fu - x, fy = fv - y;
  const x1 = Math.min(img.w - 1, x + 1), y1 = Math.min(img.h - 1, y + 1);
  const o00 = (y * img.w + x) * 3, o10 = (y * img.w + x1) * 3, o01 = (y1 * img.w + x) * 3, o11 = (y1 * img.w + x1) * 3;
  return [0, 1, 2].map((c) =>
    (img.d[o00 + c] * (1 - fx) + img.d[o10 + c] * fx) * (1 - fy) +
    (img.d[o01 + c] * (1 - fx) + img.d[o11 + c] * fx) * fy
  );
}

// ── 얼굴 피부 바탕 고르기(2026-12-07) — 사진 아틀라스의 눈썹 ~ 눈 밑에 주변보다 회색빛이 도는 직사각형 띠가 있어
//    정면에서 눈 옆에 네모난 경계로 보였다(예전 스캔에서 눈 부분만 덧붙인 자국). 피부의 저주파 색(작게 흐린 값)을
//    얼굴 전체에 맞춘 매끄러운 다항식 색으로 바꾸고, 잔결(점 · 모공)과 진한 부위(눈 · 눈썹 · 속눈썹 · 콧구멍) · 입술은 원본 그대로 둔다.
function evenFaceSkin(atlas) {
  const W = atlas.w, X1 = Math.round(W * .4), Y1 = Math.round(atlas.h * .6);
  const N = X1 * Y1, src = atlas.d;
  const at = (x, y) => (y * W + x) * 3;
  // 1) 피부로 볼 점 — 밝기가 얼굴 중간값 근처이고 붉지 않은 점
  const L = new Float32Array(N);
  for (let y = 0; y < Y1; y++) for (let x = 0; x < X1; x++) { const o = at(x, y); L[y * X1 + x] = .3 * src[o] + .59 * src[o + 1] + .11 * src[o + 2]; }
  const sample = []; for (let i = 0; i < N; i += 7) sample.push(L[i]);
  sample.sort((a, b) => a - b);
  const med = sample[Math.floor(sample.length * .6)];
  const skin = new Float32Array(N);
  for (let y = 0; y < Y1; y++) for (let x = 0; x < X1; x++) {
    const i = y * X1 + x, o = at(x, y), red = src[o] - src[o + 1];
    skin[i] = L[i] > med * .82 && L[i] < med * 1.15 && red < 48 ? 1 : 0;
  }
  // 2) 작게 흐린 피부색(가려 낸 점만, 상자 흐림 두 번 ≈ 지름 3mm)
  const blur = (vals, mask, r) => {
    const tmpV = new Float32Array(N), tmpM = new Float32Array(N), outV = new Float32Array(N), outM = new Float32Array(N);
    for (let y = 0; y < Y1; y++) { let sv = 0, sm = 0; for (let x = -r; x < X1 + r; x++) {
      const xa = x + r, xb = x - r - 1;
      if (xa >= 0 && xa < X1) { sv += vals[y * X1 + xa] * mask[y * X1 + xa]; sm += mask[y * X1 + xa]; }
      if (xb >= 0 && xb < X1) { sv -= vals[y * X1 + xb] * mask[y * X1 + xb]; sm -= mask[y * X1 + xb]; }
      if (x >= 0 && x < X1) { tmpV[y * X1 + x] = sv; tmpM[y * X1 + x] = sm; } } }
    for (let x = 0; x < X1; x++) { let sv = 0, sm = 0; for (let y = -r; y < Y1 + r; y++) {
      const ya = y + r, yb = y - r - 1;
      if (ya >= 0 && ya < Y1) { sv += tmpV[ya * X1 + x]; sm += tmpM[ya * X1 + x]; }
      if (yb >= 0 && yb < Y1) { sv -= tmpV[yb * X1 + x]; sm -= tmpM[yb * X1 + x]; }
      if (y >= 0 && y < Y1) { outV[y * X1 + x] = sv; outM[y * X1 + x] = sm; } } }
    return {v: outV, m: outM};
  };
  const ch = [0, 1, 2].map((c) => { const v = new Float32Array(N); for (let i = 0; i < N; i++) v[i] = src[at(i % X1, Math.floor(i / X1)) + c]; return v; });
  const R = Math.max(4, Math.round(W / 220));
  const local = ch.map((v) => { const a = blur(v, skin, R), b = blur(a.m.map((m, i) => (m ? a.v[i] / m : 0)), a.m.map((m) => (m > 0 ? 1 : 0)), R); return b.v.map((s, i) => (b.m[i] ? s / b.m[i] : 0)); });
  const cover = blur(skin, new Float32Array(N).fill(1), R).v.map((s) => s / ((2 * R + 1) ** 2));
  // 3) 얼굴 전체에 맞춘 매끄러운 색(4차 다항식, 피부 점만으로 최소제곱)
  const terms = (u, v) => { const t = []; for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) t.push(u ** a * v ** b); return t; };
  const K = terms(0, 0).length;
  const fit = [0, 1, 2].map((c) => {
    const A = Array.from({length: K}, () => new Float64Array(K + 1));
    for (let y = 0; y < Y1; y += 3) for (let x = 0; x < X1; x += 3) {
      const i = y * X1 + x; if (!skin[i] || cover[i] < .6) continue;
      const t = terms(x / X1 - .5, y / Y1 - .5), val = local[c][i];
      for (let p = 0; p < K; p++) { for (let q = 0; q < K; q++) A[p][q] += t[p] * t[q]; A[p][K] += t[p] * val; }
    }
    for (let p = 0; p < K; p++) { A[p][p] += 1e-6; let piv = p; for (let r = p + 1; r < K; r++) if (Math.abs(A[r][p]) > Math.abs(A[piv][p])) piv = r; [A[p], A[piv]] = [A[piv], A[p]];
      for (let r = 0; r < K; r++) if (r !== p) { const f = A[r][p] / A[p][p]; for (let q = p; q <= K; q++) A[r][q] -= f * A[p][q]; } }
    return A.map((row, p) => row[K] / row[p]);
  });
  // 4) 다시 칠하기 — 피부 바탕만 바꾸고 진한 부위 · 입술은 그대로
  const d = Buffer.from(src);
  for (let y = 0; y < Y1; y++) for (let x = 0; x < X1; x++) {
    const i = y * X1 + x, o = at(x, y);
    const t = terms(x / X1 - .5, y / Y1 - .5);
    const tgt = fit.map((f) => f.reduce((s, k, p) => s + k * t[p], 0));
    const loc = local.map((v) => v[i]);
    if (!(loc[0] > 0)) continue;
    const dark = smooth(.86, .7, L[i] / (.3 * loc[0] + .59 * loc[1] + .11 * loc[2]));
    const lip = smooth(10, 24, (src[o] - src[o + 1]) - (tgt[0] - tgt[1]));
    const keep = Math.max(dark, lip, 1 - smooth(.25, .6, cover[i]));
    for (let c = 0; c < 3; c++) {
      const fixed = src[o + c] * clamp(tgt[c] / loc[c], .75, 1.3);
      d[o + c] = Math.round(clamp(lerp(fixed, src[o + c], keep), 0, 255));
    }
  }
  return {d, w: atlas.w, h: atlas.h};
}

// ── 3차 원본 GLB(3e9ded87)에서 머리 · 얼굴 메시와 2048px 아틀라스 무손실 추출 ──
async function loadBaseHead() {
  const glbBuf = execFileSync('git', ['show', '3e9ded87:public/aqua/models/fish/yujin.glb'], {maxBuffer: 20 * 1024 * 1024});
  // 내장 WebP 아틀라스 추출
  const jsonLen = glbBuf.readUInt32LE(12);
  const gltf = JSON.parse(glbBuf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8;
  const bv = gltf.bufferViews[gltf.images[0].bufferView];
  const webpBuf = glbBuf.subarray(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength);
  const {data, info} = await sharp(webpBuf).removeAlpha().raw().toBuffer({resolveWithObject: true});
  const atlas = {d: data, w: info.width, h: info.height};

  // Three.js GLTFLoader로 디코딩 (Meshopt 복원)
  await MeshoptDecoder.ready;
  const webpExt = {name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture())};
  const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(() => webpExt)
    .parseAsync(glbBuf.buffer.slice(glbBuf.byteOffset, glbBuf.byteOffset + glbBuf.byteLength), '');
  g.scene.updateMatrixWorld(true);

  const wp = (n) => g.scene.getObjectByName(n).getWorldPosition(new T.Vector3());
  const hBone = wp('head'), lBone = wp('leg_L');
  const S = (hBone.x - lBone.x) / (0.735 - 0.13);
  const M0 = 0.735 - hBone.x / S;
  const M1 = 0.235 - hBone.y / S;
  const toH = (vx, vy, vz) => [-(vz / S), vx / S + M0, -(vy / S + M1)];

  let mesh;
  g.scene.traverse((o) => { if (o.isMesh) mesh = o; });
  const uv = mesh.geometry.attributes.uv;
  const idx = mesh.geometry.index;

  const extractSub = (pred, u0, v0, u1, v1) => {
    const P = [], ST = [], I = [], map = new Map();
    const pad = 6 / ATLAS;
    const iu0 = u0 + pad, iv0 = v0 + pad, iu1 = u1 - pad, iv1 = v1 - pad;
    const tmp = new T.Vector3();
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      const mu = (uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3;
      const mv = (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3;
      if (!pred(mu, mv)) continue;
      for (const k of [a, b, c]) {
        if (!map.has(k)) {
          map.set(k, P.length);
          mesh.getVertexPosition(k, tmp).applyMatrix4(mesh.matrixWorld);
          P.push(toH(tmp.x, tmp.y, tmp.z));
          const s = clamp((uv.getX(k) - iu0) / (iu1 - iu0));
          const t = clamp((uv.getY(k) - iv0) / (iv1 - iv0));
          ST.push([s, t]);
        }
        I.push(map.get(k));
      }
    }
    return {P, ST, I};
  };

  const face = extractSub((u, v) => v <= 0.601 && u <= 0.401, 0, 0, .4, .6);
  const head = extractSub((u, v) => v <= 0.601 && u > 0.401, .4, 0, 1, .6);

  // ── 얼굴 입체(2026-12-07) — 스캔 얼굴은 폭 13cm 에 앞뒤 굴곡이 1cm 남짓인 평판이라 사진을 붙인 종이처럼 보였다.
  //    사진의 눈 · 코 · 입 자리(아틀라스 어두운 점으로 잰 값)에 맞춰 깊이를 더한다. 감싸기는 얼굴 둘레 머리카락에도
  //    같이 줘서 얼굴 가장자리가 머리 안으로 숨지 않게 하고, 경계 정합(아래)은 바뀐 깊이로 다시 맞춘다.
  // 스캔 얼굴엔 눈 높이에 살짝 솟은 직사각형 띠(덧붙인 자국)가 있어 빛을 받으면 네모로 보였다 →
  // 얼굴 깊이의 잔 굴곡을 먼저 펴고(가장자리 점은 머리와 맞물리게 고정) 그 위에 굴곡을 얹는다.
  {
    const nb = face.P.map(() => new Set()), edgeCount = new Map();
    for (let t = 0; t < face.I.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = face.I[t + k], b = face.I[t + (k + 1) % 3];
      nb[a].add(b); nb[b].add(a);
      const key = a < b ? a + '_' + b : b + '_' + a; edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
    }
    const fixed = new Uint8Array(face.P.length);
    for (const [key, c] of edgeCount) if (c === 1) for (const v of key.split('_')) fixed[+v] = 1;
    const z0 = face.P.map((p) => p[2]);
    let z = z0.slice();
    for (let it = 0; it < 60; it++) {
      z = z.map((v, i) => { if (fixed[i] || !nb[i].size) return v; let sum = 0; for (const j of nb[i]) sum += z[j]; return lerp(v, sum / nb[i].size, .6); });
    }
    // 가장자리 근처는 원래 깊이로 서서히 돌아가게(머리 스캔과의 맞물림 유지)
    face.P.forEach((p, i) => { p[2] = lerp(z0[i], z[i], smooth(1.0, .85, feOf(p[0], p[1]))); });
  }
  for (const p of face.P) p[2] += faceRelief(p[0], p[1], 1);
  for (const p of head.P) {
    if (p[2] < -.215) continue;
    const w = smooth(1.5, 1.0, feOf(p[0], p[1]));
    if (w > 0) p[2] += faceRelief(p[0], p[1], 0) * w;
  }

  // 0) 얼굴 조각 가장자리가 머리 스캔보다 앞으로 나온 곳(왼쪽 눈 높이 — 3 ~ 6mm)은 눈 옆에 네모난 턱으로 빛을 받았다 →
  //    가장자리에서 1.2cm 안쪽까지 바깥 머리 표면 높이로 서서히 내린다(뒤에 있는 곳은 머리가 덮으니 그대로)
  {
    const cnt = new Map();
    for (let t = 0; t < face.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = face.I[t + k], b = face.I[t + (k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; cnt.set(key, (cnt.get(key) || 0) + 1); }
    const bs = new Set(); for (const [key, c] of cnt) if (c === 1) for (const v of key.split('_')) bs.add(+v);
    const outside = head.P.filter((p) => p[2] > -.2);
    const edge = [...bs].map((b) => {
      const q = face.P[b]; let bd = 9, bz = 0;
      for (const p of outside) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bz = p[2]; } }
      return {x: q[0], y: q[1], dz: bd < .012 ? Math.min(.007, Math.max(0, q[2] - bz + .0008)) : 0};
    });
    const dz = face.P.map((p) => {
      let bd = 9, sum = 0, w = 0;
      for (const e of edge) { const d = Math.hypot(e.x - p[0], e.y - p[1]); if (d < bd) bd = d; }
      for (const e of edge) { const d = Math.hypot(e.x - p[0], e.y - p[1]); if (d < bd + .006) { const ww = 1 / (d + .002); sum += e.dz * ww; w += ww; } }
      return w ? sum / w * smooth(.012, 0, bd) : 0;
    });
    face.P.forEach((p, i) => { p[2] -= dz[i]; });
  }
  // ── 얼굴-머리 경계 정합 (검은 틈 & 튀어나온 회색 스캔 조각 제거) ──
  // 1) 얼굴 면의 2D 깊이 격자 구축
  const G = 0.004, x0 = -0.10, y0 = 0.74, nx = 50, ny = 65;
  const fz = new Float32Array(nx * ny).fill(-9);
  for (const p of face.P) {
    const i = Math.round((p[0] - x0) / G), j = Math.round((p[1] - y0) / G);
    if (i >= 0 && j >= 0 && i < nx && j < ny) fz[j * nx + i] = Math.max(fz[j * nx + i], p[2]);
  }
  const faceZ = (x, y) => {
    const i = clamp(Math.round((x - x0) / G), 0, nx - 1), j = clamp(Math.round((y - y0) / G), 0, ny - 1);
    return fz[j * nx + i];
  };

  // 2) 스캔 머리(head)에서 얼굴 타원 안쪽/경계로 삐져나온 회색 조각 정점을 얼굴 뒤로 매끄럽게 밀기
  for (const p of head.P) {
    const e = feOf(p[0], p[1]);
    if (e < 1.4 && p[2] > -0.215 && p[1] > B.chin + 0.005) {
      const zf = faceZ(p[0], p[1]);
      if (zf > -8 && p[2] > zf - 0.0014) {
        // 얼굴 조각은 눈 높이에서 타원(e=1)보다 넓다 — 조각이 덮는 자리의 머리 점은 e 와 상관없이 뒤로(계단 모양 겹침 제거)
        const cover = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => faceZ(p[0] + a * G, p[1] + b * G) > -8).length / 4;
        // 눈 높이 옆에서만 — 이마 위로 올리면 앞머리를 뒤로 밀어 얼굴 조각의 찢어진 윗변이 드러났다
        const band = smooth(BROW_Y + .010, BROW_Y - .004, p[1]) * smooth(NOSE_Y - .020, NOSE_Y - .004, p[1]);
        const push = Math.max(smooth(1.02, 0.93, e), cover * cover * band);
        p[2] = lerp(p[2], zf - 0.0018, push);
      }
    }
  }

  // 3) 얼굴 패치(face) 가장자리 — 이마/턱 경계가 톱니처럼 뜨지 않게 스캔 머리카락 속으로 부드럽게 수렴
  for (const p of face.P) {
    const e = feOf(p[0], p[1]);
    if (e > 0.96) {
      p[2] -= 0.0005 * smooth(0.96, 1.07, e);
    }
  }

  return {atlas, faceAtlas: evenFaceSkin(atlas), face, head};
}

function skeleton(arms, legs, bagTop) {
  const E = [{name: 'head', parent: 'spine_0', at: [B.neck[0], .735, B.neck[1]]}];
  for (let h = 0; h < HAIR_N; h++) {
    const x = lerp(-HAIR_X, HAIR_X, h / (HAIR_N - 1)) + B.neck[0];
    for (let k = 0; k < HAIR_SEG; k++) {
      E.push({name: `hair_${h}_${k}`, parent: k ? `hair_${h}_${k - 1}` : 'head', at: [x, lerp(HAIR_TOP, HAIR_BOT, k / HAIR_SEG), HAIR_Z + .01 * k]});
    }
  }
  for (const [side, fin] of [['R', 'fin_L'], ['L', 'fin_R']]) {
    const a = arms[side];
    E.push({name: 'wrist_' + side, parent: fin + '_tip', at: a.wr}, {name: 'palm_' + side, parent: 'wrist_' + side, at: a.hand0});
    a.fingers.forEach((fg, fi) => fg.joints.forEach((j, k) => E.push({name: `f${fi}_${k}_${side}`, parent: k ? `f${fi}_${k - 1}_${side}` : 'palm_' + side, at: j})));
  }
  for (const [side, leg] of [['R', 'leg_L'], ['L', 'leg_R']]) {
    const l = legs[side];
    E.push({name: 'knee_' + side, parent: leg, at: l.knee}, {name: 'ankle_' + side, parent: 'knee_' + side, at: l.ank}, {name: 'toe_' + side, parent: 'ankle_' + side, at: l.toe});
  }
  E.push({name: 'bag', parent: 'spine_1', at: bagTop});
  return E;
}

async function build() {
  const {atlas, faceAtlas, face: FM, head: HM} = await loadBaseHead();
  // 기본 색상 팔레트 (기존 3차 아틀라스 피부톤 기준 샘플링)
  const SKIN = sampleRaw(atlas, 0.21, 0.24); // 볼 중앙 피부톤
  const SKL = lum(SKIN);
  // 2026-12-21 [사용자: "유진 옷과 얼굴 쪽 더 진짜 사람같이"] — 사진 얼굴은 푸른 기가 도는 분홍(G/R .84 · B/R .81)이라 마네킹처럼 보였다.
  //   얼굴 · 머리 스캔 전체에 같은 곱하기 색(따뜻하게 — 파랑을 줄인다)을 걸어 이음매가 새로 생기지 않게 하고, 넓은 혈색 얼룩을 조금 얹는다
  const WARM = [1.0, .952, .912];
  const warm = (c, p) => { const r = n3(p, 9, 2) - .5; return c.map((v, k) => v * WARM[k] * (1 + [.035, -.01, -.02][k] * r * 2)); };
  const JACKET = [24, 24, 29];
  const JEANS = [110, 123, 134], JEANS_LT = [162, 173, 182];
  const BAG = [216, 208, 186];
  const HAIR = [22, 19, 18];

  const m = new Model();
  const n3 = (p, f, o = 3) => fbm([p[0] * f, p[1] * f, p[2] * f], o);
  const hairCol = (p) => {
    const strand = fbm([p[0] * 220, p[1] * 16, p[2] * 220], 3);
    const sheen = smooth(.58, .92, fbm([p[0] * 28, p[1] * 4, p[2] * 28], 2));
    return HAIR.map((v, k) => v * (.72 + .65 * strand) + [34, 27, 24][k] * sheen * .38);
  };
  const fleece = (p, n) => {
    const g = n3(p, 165, 3), cl = n3(p, 22, 2);
    // 목깃 아래 · 겨드랑이 · 밑단 AO 및 상단 부드러운 하이라이트
    const neckAO = 1 - .22 * smooth(.72, .66, p[1]) * smooth(.15, .08, Math.hypot(p[0] - B.neck[0], p[2] - B.bodyZ));
    const hemAO = 1 - .18 * smooth(.21, .15, p[1]);
    const topHi = .92 + .22 * smooth(-.3, .85, n[1]) + .08 * smooth(.2, .9, n[2]);
    // 2026-12-07 [사용자: "옷들의 디테일을 조금 더 업그레이드해줘 너무 단조로워"] — 플리스 털뭉치(위쪽이 밝고 아래가 어두운 작은 혹) · 섞인 회색 올
    const h0 = n3(p, 240, 2), h1 = n3([p[0], p[1] + .0022, p[2]], 240, 2);
    const nub = clamp((h1 - h0) * 7, -1, 1);
    const fleck = smooth(.74, .84, n3([p[0] * 1.7, p[1] * .6, p[2] * 1.7], 300, 1));
    const base = JACKET.map((v, k) =>
      v * (.76 + .48 * g + .22 * (cl - .5)) * topHi * neckAO * hemAO * (1 + .16 * nub) +
      [8, 8, 11][k] * smooth(.58, .95, g)
    );
    return mix(base, [74, 74, 82], fleck * .4);
  };
  // 나일론 덧댐(어깨 요크 · 가슴 주머니) — 매끈하고 빛을 받으면 길게 반짝인다
  const NYLON = [46, 50, 58], ACCENT = [158, 58, 52], TOPST = [118, 118, 124];
  const nylon = (p, n) => NYLON.map((v) => v * (.82 + .3 * smooth(-.2, .9, n[1]) + .06 * n3(p, 40, 2)) + 26 * smooth(.55, .95, n[1]) * smooth(.3, .9, n[2]));
  const band = (d, w) => smooth(w, w * .35, Math.abs(d));

  // ── 1) 얼굴 면 (기존 고해상도 아틀라스 + 외곽 검은 실선 클린업) ──
  const pad = 6 / ATLAS;
  m.parts.push({
    name: 'face', P: FM.P, ST: FM.ST, I: FM.I,
    island: [0, 0, .4, .6],
    paint: (p, n, st) => {
      const u = pad + (.4 - 2 * pad) * st[0], v = pad + (.6 - 2 * pad) * st[1];
      let c = sampleRaw(faceAtlas, u, v);
      const e = feOf(p[0], p[1]);
      // 외곽(뺨 끝 · 이마 끝)에서 눈/눈썹/코/입 밖의 어두운 실선/그늘 제거
      if (e > 0.84) {
        const r = lum(c) / SKL;
        const dark = smooth(.72, .45, r) * smooth(.84, .96, e) * (1 - featW(p[0], p[1]));
        if (dark > 0) {
          // 안쪽 방향으로 살짝 당겨 샘플링한 피부톤과 자연스럽게 블렌딩
          const uIn = lerp(u, .20, .06), vIn = lerp(v, .28, .04);
          const cleanSkin = mix(sampleRaw(faceAtlas, uIn, vIn), SKIN, .35);
          c = mix(c, cleanSkin, dark * .92);
        }
      }
      const sh = faceShade(p[0], p[1]);
      c = mix(c.map((v) => v * sh.k), [226, 148, 146], sh.blush);
      return warm(c, p);
    },
    bone: 'face', B: [], keepWinding: true, weld: 'face',
  });

  // ── 2) 스캔 머리/머리카락 (아틀라스 살구색 점 얼룩 완전 제거 + 자연스러운 결) ──
  m.parts.push({
    name: 'head', P: HM.P, ST: HM.ST, I: HM.I,
    island: [.4, 0, 1, .6],
    paint: (p, n, st) => {
      const dn = Math.hypot(p[0] - B.neck[0], p[2] - B.neck[1]);
      if (p[1] < B.chin - .008 && dn < .125 && p[2] > -.33) return fleece(p, n);
      const u = .4 + pad + (.6 - 2 * pad) * st[0], v = pad + (.6 - 2 * pad) * st[1];
      let c = sampleRaw(atlas, u, v);
      const e = feOf(p[0], p[1]), L = lum(c);
      // 머리카락 영역(얼굴 외곽 충분히 바깥 · 뒤통수 · 옆머리)에 박힌 살구색/밝은 점 얼룩 제거
      const isHairZone = e > 1.18 || p[2] < -.248 || n[2] < .10 || p[1] > .965;
      if (isHairZone && L > 78) {
        const blotch = smooth(78, 120, L);
        c = mix(c, hairCol(p), blotch);
      }
      // 2026-12-21 — 뒤에서 보면 검은 머리와 검은 플리스가 한 덩어리였다. 머리카락(어두운 점)에 가닥 결과
      //   정수리 둘레 빛 띠(윗면이 위를 볼 때) · 긴 머리 가닥 사이 잔빛을 넣어 옷과 떨어져 보이게 한다
      if (isHairZone && lum(c) < 70) {
        const st = fbm([p[0] * 260, p[1] * 14, p[2] * 260], 2), st2 = fbm([p[0] * 90, p[1] * 5, p[2] * 90], 2);
        const crown = smooth(.12, .45, n[1]) * smooth(.92, .6, n[1]);
        const len = smooth(-.15, -.6, n[2]) * smooth(.86, .7, p[1]) * .45;
        const sheen = .75 * (crown + len) * (.35 + .9 * st) * (.6 + .6 * st2);
        c = c.map((v, k) => v * (.8 + .4 * st) + [38, 37, 41][k] * sheen); // 갈색으로 보이지 않게 중성 회색빛(검은 머리 그대로)
      }
      return warm(c, p);
    },
    bone: 'head', B: [], keepWinding: true, weld: 'head',
  });

  // ── 3) 지은 몸통 부위 슬롯 ──
  let slot = 0;
  const SLOTS = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 10; c++) SLOTS.push([c / 10, .6 + r * .4 / 5, (c + 1) / 10, .6 + (r + 1) * .4 / 5]);
  // 몸통은 둘레 방향 해상도가 모자라(칸 높이 = 둘레) 주머니 · 지퍼가 옆으로 번졌다 → 두 줄 높이 칸을 따로 준다
  const TORSO_ISL = [SLOTS[0][0], SLOTS[0][1], SLOTS[3][2], SLOTS[13][3]];
  for (const k of [13, 12, 11, 10, 3, 2, 1, 0]) SLOTS.splice(k, 1);
  const isl = () => SLOTS[slot++];
  const big = (n = 2) => { const a = SLOTS[slot], b = SLOTS[slot + n - 1]; slot += n; return [a[0], a[1], b[2], b[3]]; };

  const zip = (p) => smooth(.0065, .0022, Math.abs(p[0] - B.neck[0])) * (p[2] > B.bodyZ ? 1 : 0);
  const zipShadow = (p) => smooth(.018, .006, Math.abs(p[0] - B.neck[0])) * (p[2] > B.bodyZ ? 1 : 0);
  const yokeY = (x) => .585 - .05 * Math.abs(x - B.neck[0]);   // 어깨 요크 경계 — 가운데가 높고 어깨 끝으로 내려간다
  const POCKET = {x: .078, y: .505, w: .036, h: .028};        // 왼쪽 가슴(+x) 지퍼 주머니
  // 2026-12-21 [사용자: "옷 … 더 진짜 사람같이"] — 플리스가 주름 하나 없는 판처럼 보였다. 팔꿈치 안쪽 · 겨드랑이 아래 · 밑단 위에
  //   천이 접힌 주름(빛 받는 등성이 + 그 아래 그늘)과 크로스백 끈이 눌러 생긴 그늘을 칠한다(모양은 그대로 — 색만)
  const fold = (ph) => { const s0 = Math.sin(ph); return .30 * Math.max(0, s0) ** 2 - .38 * Math.max(0, -s0) ** 3; };
  let strapPts = null;
  const strapShade = (p) => {
    if (!strapPts) strapPts = Array.from({length: 240}, (_, i) => strapPt(i / 239));
    let d = 1; for (const q of strapPts) { const dd = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (dd < d) d = dd; }
    return smooth(.03, .012, d);
  };
  const jacketFolds = (p) => {
    let k = 1;
    for (const sd of [-1, 1]) {
      // 팔꿈치 — 팔 둘레를 도는 주름 몇 줄(팔꿈치에서 멀어질수록 옅게)
      const el = [sd * B.el[0], B.el[1], B.bodyZ + .012], de = Math.hypot(p[0] - el[0], p[1] - el[1], p[2] - el[2]);
      k += fold(de * 170 + 3 * n3(p, 30, 1)) * smooth(.085, .02, de);
      // 겨드랑이 아래 — 옆구리로 비스듬히 늘어진 주름
      const ax = sd * (p[0] - B.neck[0]);
      if (ax > .1) k += fold((p[1] * 1.0 + (ax - .1) * 2.2) * 150 + 2 * n3(p, 25, 1)) * smooth(.1, .15, ax) * smooth(.6, .54, p[1]) * smooth(.36, .44, p[1]);
    }
    // 밑단 위 — 고무 밑단이 조여 위로 몰린 가로 주름
    k += fold(p[1] * 230 + 5 * Math.sin(p[0] * 38) + 2 * n3(p, 30, 1)) * smooth(B.hemY + .09, B.hemY + .025, p[1]) * smooth(B.hemY - .005, B.hemY + .015, p[1]);
    return k;
  };
  const jacketPaint = (p, n) => {
    let col = fleece(p, n).map((v) => v * jacketFolds(p));
    col = col.map((v) => v * (1 - .5 * strapShade(p)));
    const front = p[2] > B.bodyZ + .02, ax = Math.abs(p[0] - B.neck[0]);
    // 어깨 요크 나일론 덧댐 + 경계 박음질
    const yy = yokeY(p[0]);
    if (p[1] > yy - .004) col = mix(col, nylon(p, n), smooth(yy - .004, yy + .002, p[1]));
    col = mix(col, TOPST, band(p[1] - (yy - .007), .0016) * .55);
    // 옆선 솔기(앞뒤가 만나는 곳) — 몸통 옆면에서 어둡게 한 줄
    if (ax > .12 && p[1] < .6) col = col.map((v) => v * (1 - .35 * band(p[2] - (B.bodyZ + .012), .005)));
    // 가슴 주머니 — 나일론 판 · 테두리 박음질 · 위 가로 지퍼 · 빨간 지퍼 끈
    if (front) {
      const dx = p[0] - POCKET.x, dy = p[1] - POCKET.y;
      const inside = smooth(POCKET.w + .002, POCKET.w, Math.abs(dx)) * smooth(POCKET.h + .002, POCKET.h, Math.abs(dy));
      if (inside > 0) col = mix(col, nylon(p, n).map((v) => v * .92), inside);
      const edge = Math.max(band(Math.abs(dx) - POCKET.w + .003, .0013) * (Math.abs(dy) < POCKET.h ? 1 : 0),
        band(Math.abs(dy) - POCKET.h + .003, .0013) * (Math.abs(dx) < POCKET.w ? 1 : 0));
      col = mix(col, TOPST, edge * .7);
      const zy = POCKET.y + POCKET.h - .008, onZip = band(p[1] - zy, .0022) * (Math.abs(dx) < POCKET.w - .004 ? 1 : 0);
      col = mix(col, Math.sin(p[0] * 2600) > 0 ? [150, 152, 158] : [34, 34, 38], onZip * .9);
      const pull = smooth(.006, .003, Math.hypot(dx - POCKET.w + .012, (p[1] - zy + .008) * .5));
      col = mix(col, ACCENT, pull);
      // 왼쪽 아래 밑단 위 작은 직조 라벨
      const lab = smooth(.0012, 0, Math.abs(p[0] - .13) - .011) * smooth(.0012, 0, Math.abs(p[1] - .2) - .007);
      col = mix(col, ACCENT.map((v) => v * (.9 + .15 * Math.sin(p[1] * 3000))), lab);
    }
    // 지퍼 — 양옆 미세 음영 · 테이프 · 엇갈린 이빨
    col = col.map((v) => v * (1 - .14 * zipShadow(p)));
    const tape = smooth(.0075, .0055, Math.abs(p[0] - B.neck[0])) * (p[2] > B.bodyZ ? 1 : 0);
    col = mix(col, [30, 30, 34], tape * .9);
    const teeth = Math.sin(p[1] * 1900 + (p[0] > B.neck[0] ? Math.PI : 0)) > 0 ? [168, 170, 176] : [70, 70, 76];
    return mix(col, teeth, zip(p) * .92);
  };

  // 몸통 — 자연스러운 드롭숄더 어깨 경사 & 허리 실루엣
  const torsoW = (y) => {
    const t = clamp((B.shoulderY - y) / (B.shoulderY - B.hemY));
    return {
      a: .205 + .010 * Math.sin(t * Math.PI) - .008 * smooth(.7, 1, t),
      b: lerp(.118, .128, t) + .012 * Math.sin(t * Math.PI * .8),
      dz: .012 * Math.sin(t * Math.PI),
    };
  };
  m.sweep('torso', (s) => {
    const y = lerp(B.shoulderY + .055, B.hemY, s);
    const w = torsoW(y);
    const k = smooth(B.shoulderY + .055, B.shoulderY - .055, y);
    return {
      c: [B.neck[0], y, B.bodyZ + w.dz],
      u: [0, 0, 1], v: [1, 0, 0],
      a: lerp(.082, w.b, Math.pow(k, .55)),
      b: lerp(.088, w.a, Math.sin(k * Math.PI / 2)),
      e: lerp(2.0, 2.5, k),
      r: (th) => 1 + k * .014 * Math.sin(th * 9 + y * 22) * smooth(.45, .18, y),
    };
  }, {ns: 34, nt: 48, capStart: .02, capRings: 3, island: TORSO_ISL, bone: 'body', paint: jacketPaint});

  m.sweep('collar', (s) => ({
    c: [B.neck[0], lerp(B.shoulderY + .005, B.chin - .02, s), B.neck[1] + .005],
    u: [0, 0, 1], v: [1, 0, 0],
    a: .085 - .008 * s, b: .088 - .01 * s, e: 2.2,
    r: (th) => 1 + .02 * Math.sin(th * 14),
  }), {ns: 6, nt: 36, capEnd: .01, capRings: 2, island: isl(), bone: 'body', paint: jacketPaint});

  // 지퍼 손잡이 — 메탈릭 대비 강화
  {
    const zc = [B.neck[0], B.chin - .044, B.neck[1] + .094];
    m.sweep('zipper', (s) => ({
      c: add(zc, [0, -.024 * s, .0025 * s]),
      u: [0, 0, 1], v: [1, 0, 0],
      a: .0028, b: .006 * (1 - .3 * s) + .0012, e: 3,
    }), {ns: 4, nt: 8, capStart: .002, capEnd: .002, capRings: 1, island: isl(), bone: 'body', paint: () => [175, 178, 185]});
  }

  // 밑단 시보리
  m.sweep('hem', (s) => {
    const w = torsoW(B.hemY);
    return {
      c: [B.neck[0], lerp(B.hemY + .03, B.hemY - .015, s), B.bodyZ + w.dz],
      u: [0, 0, 1], v: [1, 0, 0],
      a: w.b - .006 * s, b: w.a - .01 * s, e: 2.5,
      r: (th) => 1 + .006 * Math.sin(th * 120),
    };
  }, {ns: 4, nt: 96, island: isl(), bone: 'body', paint: (p, n) => fleece(p, n).map((v) => v * (.84 + .22 * Math.max(0, Math.sin(Math.atan2(p[0], p[2] - B.bodyZ) * 120))))});

  // ── 4) 팔 · 어깨 드롭숄더 연결 · 손 · 손가락 ──
  const arms = {};
  const skin = (p) => SKIN.map((v, k) => v * (.89 + .09 * n3(p, 140, 2)) * [.94, .86, .80][k]);
  for (const [side, sd] of [['R', -1], ['L', 1]]) {
    // 어깨 안쪽 깊숙이 시작 → 둥근 어깨선 → 팔꿈치 → 손목 (직각 분리 제거!)
    const shIn = [sd * .128, .615, B.bodyZ + .004];
    const shMid = [sd * .198, .585, B.bodyZ + .006];
    const el = [sd * B.el[0], B.el[1], B.bodyZ + .012];
    const wr = [sd * B.wr[0], B.wr[1], B.bodyZ + .046];
    const sh = [sd * B.sh[0], B.sh[1], B.bodyZ]; // 본 기준점 유지

    const path = (s) => (s < .5
      ? cubic(shIn, [sd * .175, .615, B.bodyZ + .005], shMid, el, s / .5)
      : mix(el, wr, (s - .5) / .5));

    m.sweep('sleeve' + side, (s) => {
      const c = path(s);
      // 어깨 상단(s=0..0.18)을 둥글고 자연스럽게 부풀려 몸통과 매끄럽게 접합
      const shCap = .012 * Math.sin(clamp(s / .22) * Math.PI);
      const r = lerp(.076, .064, s) + shCap + .005 * Math.sin(s * Math.PI * 2) * (1 - s);
      const d = norm(sub(path(Math.min(1, s + .02)), path(Math.max(0, s - .02))));
      let u = norm(cross(d, [1, 0, 0]));
      if (u[2] < 0) u = u.map((x) => -x);
      const v = cross(d, u);
      return {
        c, u, v, a: r * .94, b: r, e: 2,
        r: (th) => 1 + .03 * Math.sin(th * 3 + s * 30) * Math.exp(-(((s - .5) / .12) ** 2)),
      };
    }, {ns: 32, nt: 24, capStart: .042, capRings: 4, island: big(2), bone: 'sleeve' + side, paint: jacketPaint});

    const cuffD = norm(sub(wr, el));
    m.sweep('cuff' + side, (s) => ({
      c: add(wr, cuffD, lerp(-.01, .044, s)),
      u: [0, 0, 1], v: [1, 0, 0],
      a: .056 - .01 * s, b: .058 - .01 * s, e: 2,
      r: (th) => 1 + .02 * Math.max(0, Math.sin(th * 18)),
    }), {ns: 4, nt: 36, island: isl(), bone: 'cuff' + side, paint: (p, n) => fleece(p, n).map((v) => v * (.82 + .22 * Math.max(0, Math.sin(Math.atan2(p[0] - wr[0], p[2] - wr[2]) * 18))))});

    // 손 — 1.08배 비율 보정 + 손톱 셰이딩 버그 수정
    const hand0 = add(wr, cuffD, .038), hd = norm(add(cuffD, [0, -.45, .05], 1)), hx = [sd, 0, 0], hw = norm(cross(hd, hx));
    m.sweep('palm' + side, (s) => ({
      c: add(hand0, hd, s * .060),
      u: hx, v: hw,
      a: .015 - .002 * s, b: .031 + .004 * Math.sin(s * Math.PI), e: 2.4,
    }), {ns: 8, nt: 14, capStart: .009, capEnd: .006, capRings: 2, island: isl(), bone: 'palm' + side, paint: skin});

    const fingers = [];
    for (let fi = 0; fi < 5; fi++) {
      const thumb = fi === 0;
      const off = thumb ? .030 : lerp(.022, -.024, (fi - 1) / 3);
      const len = thumb ? .044 : [0, .056, .062, .058, .048][fi];
      const r0 = thumb ? .0092 : .0074;
      const base = thumb ? add(add(hand0, hd, .020), hw, .030) : add(add(hand0, hd, .056), hw, off);
      const dir = thumb ? norm(add(hd, hw, .6)) : norm(add(hd, hx, -.12 * sd));
      const curl = (s) => add(add(base, dir, s * len), hx, -sd * .006 * s * s);
      fingers.push({joints: [base, curl(.38), curl(.72)]});
      m.sweep(`finger${fi}${side}`, (s) => ({
        c: curl(s), u: hx, v: hw,
        a: r0 * (1 - .25 * s), b: r0 * (1.05 - .25 * s), e: 2,
      }), {
        ns: 6, nt: 8, capEnd: r0 * .8, capRings: 2, island: isl(), bone: `finger${fi}${side}`,
        // 버그 수정: st[0] 사용으로 손끝 손톱 톤 정상 표현
        paint: (p, n, st) => mix(skin(p), [232, 198, 192], smooth(.74, .95, st[0]) * .75),
      });
    }
    arms[side] = {sh, el, wr, hand0, fingers};
  }

  // ── 5) 와이드 청바지 · 골반 통합(기저귀 덩어리 제거) · 신발 ──
  const denim = (p, n, light = 0) => {
    const tw = Math.sin(p[1] * 1100 + p[0] * 1100 + p[2] * 360) * .5 + .5;
    const g = n3(p, 70, 3);
    // 재킷 밑단 아래 은은한 그림자(AO)
    const waistAO = 1 - .14 * smooth(.09, .16, p[1]);
    const base = mix(JEANS, JEANS_LT, clamp(light + .32 * (g - .5)));
    return base.map((v) => v * (.88 + .1 * tw + .09 * (n3(p, 9, 2) - .5)) * (.92 + .1 * smooth(-.6, .6, n[1])) * waistAO);
  };
  // 청 디테일 — 앞주머니 곡선 · 리벳 · 지퍼 앞섶 J 박음질 · 뒷주머니 · 수염 주름 · 오렌지 스티치 · 닳은 자국
  const STITCH = [204, 146, 70], RIVET = [176, 128, 74];
  const jeanDetail = (p, n, col) => {
    const ax = Math.abs(p[0] - B.neck[0]), front = p[2] > B.bodyZ + .015, back = p[2] < B.bodyZ - .015;
    if (front) {
      // 앞주머니 입구 — 허리선 가까이에서 옆으로 휘는 곡선, 안쪽은 그늘 · 바깥쪽 박음질
      const f = (ax - .062) / .085;
      if (f > -.05 && f < 1.05) {
        const cy = .158 - .062 * Math.pow(clamp(f), 1.5);
        col = col.map((v) => v * (1 - .45 * band(p[1] - cy, .0024)));
        col = mix(col, STITCH, band(p[1] - (cy - .0062), .0011) * .8);
        if (p[1] > cy) col = col.map((v) => v * .9);
      }
      col = mix(col, RIVET.map((v) => v * (.9 + .3 * smooth(-.3, .8, n[1]))), smooth(.0035, .002, Math.hypot(ax - .145, p[1] - .098)));
      // 앞섶 J 박음질
      const fx = p[0] - B.neck[0] - .017;
      const jy = .118 + .01 * smooth(.0, .017, -fx);
      col = mix(col, STITCH, band(fx, .0011) * (p[1] > jy ? 1 : 0) * .8);
      col = col.map((v) => v * (1 - .3 * band(p[0] - B.neck[0], .0018) * (p[1] > .11 ? 1 : 0)));
      // 수염 주름 — 사타구니 위쪽 앞면에 비스듬한 밝은 줄
      const wm = smooth(.025, .045, ax) * smooth(.12, .075, ax) * smooth(.085, .1, p[1]) * smooth(.15, .13, p[1]);
      const wh = smooth(.7, .98, Math.sin((p[1] + .5 * ax) * 330 + n3(p, 40, 1) * 2)) * wm;
      col = mix(col, JEANS_LT.map((v) => v * 1.06), wh * .3);
      // 허벅지 앞 닳은 자국(오른쪽 다리만 — 양쪽이 똑같으면 인쇄처럼 보인다)
      const abr = smooth(.62, .8, n3([p[0], p[1] * .6, p[2]], 60, 2)) * smooth(.04, .03, Math.abs(p[1] - .045)) * (p[0] < B.neck[0] ? 1 : 0) * smooth(.3, .8, n[2]);
      col = mix(col, [214, 220, 224], abr * .55);
    }
    if (back) {
      // 뒷주머니 — 테두리 박음질 · 안쪽 V 장식 박음질
      const dx = ax - .085, dy = p[1] - .1;
      const inP = Math.abs(dx) < .038 && dy < .028 && dy > -.04 + .02 * Math.abs(dx) / .038;
      if (inP) col = col.map((v) => v * .94);
      const bot = -.04 + .02 * Math.abs(dx) / .038;
      const rim = (Math.abs(Math.abs(dx) - .036) < .0014 && dy < .028 && dy > bot) || (Math.abs(dy - .026) < .0014 && Math.abs(dx) < .038) || (Math.abs(dy - bot - .002) < .0014 && Math.abs(dx) < .037);
      if (rim) col = mix(col, STITCH, .75);
      if (inP && Math.abs(dy - (-.008 + .5 * Math.abs(dx))) < .0011) col = mix(col, STITCH, .7);
    }
    // 바깥 옆선 오렌지 박음질
    col = mix(col, STITCH, band(Math.abs(p[2] - B.bodyZ) - .004, .001) * smooth(.1, .13, ax) * .6);
    return col;
  };
  // hips: 바지통 상단 안쪽으로 매끄럽게 수렴(앞면 둥근 캡 노출 제거!)
  m.sweep('hips', (s) => ({
    c: [0, lerp(B.hemY + .05, B.crotchY + .048, s), B.bodyZ],
    u: [0, 0, 1], v: [1, 0, 0],
    a: lerp(.088, .068, s),
    b: lerp(.158, .132, s),
    e: 2.2,
  }), {ns: 8, nt: 36, capEnd: .010, capRings: 2, island: isl(), bone: 'hips', paint: (p, n) => jeanDetail(p, n, denim(p, n, .16))});

  const legs = {};
  for (const [side, sd] of [['R', -1], ['L', 1]]) {
    const top = [sd * B.legX, B.crotchY + .085, B.bodyZ];
    const ank = [sd * (B.legX + .008), B.floor + .042, B.bodyZ + .01];
    const knee = mix(top, ank, .5);
    const toe = [sd * (B.legX + .01), B.floor + .03, B.bodyZ + .132];
    const heel = [sd * (B.legX + .008), B.floor + .035, B.bodyZ - .07];
    legs[side] = {root: [sd * B.legX, B.crotchY + .06, B.bodyZ], knee, ank: [ank[0], B.floor + .06, ank[2]], toe: mix(heel, toe, .7)};

    // 2026-12-07 [사용자: "유진 바지를 짧은 반바지로 변경해줄 수 있어 ?"] — 와이드 청바지 → 짧은 청반바지 + 맨다리.
    //   다리(leg) 는 살갗으로 허벅지 → 무릎 → 종아리 → 발목까지 가늘어지고, 반바지(shorts) 는 그 위 가랑이 바로 아래까지 덮는 따로 된 통이다
    //   (다리와 같은 뼈를 따라 움직여 걸을 때도 떠 있지 않다). 발목엔 짧은 흰 양말 테
    const LEN = top[1] - ank[1], HEM = (top[1] - (B.crotchY - .068)) / LEN; // 반바지 밑단 = 다리 길이의 몇 할(약 .19)
    // 2026-12-07 [사용자: "신발은 컨버스 하이 로 해주고 양말은 무릎 아래까지 오는 패션으로"] — 무릎 아래까지 오는 흰 니삭스(SOCK_S 위 끝에 고무단),
    //   발목을 덮는 캔버스 하이탑(SHAFT_S 아래 — 다리 끝을 신발 통 굵기로 키운다)
    const SOCK_S = .55, SHAFT_S = .855, shaftY = top[1] - LEN * SHAFT_S, sockY = top[1] - LEN * SOCK_S;
    const legR = (s) => {
      const thigh = lerp(.064, .052, smooth(0, .44, s)), knee = .041, calf = .047, ankR = .027;
      let r;
      if (s < .44) r = thigh;
      else if (s < .52) r = lerp(.052, knee, smooth(.44, .52, s));
      else if (s < .66) r = lerp(knee, calf, smooth(.52, .66, s));
      else r = lerp(calf, ankR, smooth(.66, .97, s));
      r += .0025 * smooth(SOCK_S - .03, SOCK_S - .005, s) * smooth(SOCK_S + .025, SOCK_S + .005, s); // 양말 고무단
      if (s > SOCK_S) r += .0012; // 양말 두께
      r += (.038 - r) * smooth(SHAFT_S - .03, SHAFT_S - .005, s); // 하이탑 통
      r += .0025 * smooth(SHAFT_S - .025, SHAFT_S - .008, s) * smooth(SHAFT_S + .015, SHAFT_S - .002, s); // 발목 테 쿠션
      return r;
    };
    m.sweep('leg' + side, (s) => {
      const c = mix(top, ank, s);
      c[0] -= sd * .012 * Math.sin(Math.PI * clamp(s / .55)); // 허벅지 · 무릎이 조금 안으로
      const calfBump = Math.exp(-(((s - .64) / .1) ** 2));
      c[2] -= .007 * calfBump; // 종아리는 뒤로 볼록
      const r = legR(s);
      return {
        c, u: [0, 0, 1], v: [1, 0, 0],
        a: r * (.96 + .06 * calfBump), b: r * .97, e: 2.0,
      };
    }, {
      ns: 32, nt: 22, capStart: .02, capRings: 2, island: big(3), bone: 'leg' + side,
      paint: (p, n) => {
        const kneeY = top[1] - LEN * .5;
        const kneeTint = Math.exp(-(((p[1] - kneeY) / .03) ** 2)) * smooth(0, .6, n[2]);
        const sock = smooth(sockY + .004, sockY - .002, p[1]);
        let col = skin(p).map((v) => v * (.95 + .07 * smooth(-.5, .7, n[1])));
        col = mix(col, [226, 176, 160], kneeTint * .35);
        // 니삭스 — 세로 골지, 고무단은 더 촘촘한 골 · 그 아래 가는 색 줄 둘, 종아리 뒤는 살짝 늘어난 결
        const ang = Math.atan2(p[0] - sd * (B.legX + .008), p[2] - B.bodyZ);
        const cuff = smooth(sockY - .034, sockY - .028, p[1]);
        const rib = .9 + .1 * Math.sin(ang * (cuff > .5 ? 56 : 36));
        let sockCol = [238, 236, 231].map((v) => v * (.93 + .06 * n3(p, 120, 2)) * rib * (1 - .05 * smooth(sockY - .02, sockY - .1, p[1]) * smooth(.2, -.6, n[2])));
        sockCol = mix(sockCol, [52, 62, 96], Math.max(band(p[1] - (sockY - .042), .0022), band(p[1] - (sockY - .051), .0022)) * .85);
        col = mix(col, sockCol, sock);
        // 하이탑 캔버스 통 — 검정 캔버스 결 · 앞 끈 · 금속 끈 구멍 · 안쪽 복사뼈 동그란 패치 · 위 테 박음질
        const shaft = smooth(shaftY + .002, shaftY - .002, p[1]);
        if (shaft > 0) {
          const weave = .92 + .08 * Math.sin(p[1] * 2400) * Math.sin((p[0] + p[2]) * 2400);
          let cv = [40, 40, 45].map((v) => v * weave * (.9 + .14 * n3(p, 90, 2)));
          const fz = p[2] - (B.bodyZ + .01), fx = p[0] - sd * (B.legX + .008);
          const front = smooth(.02, .032, fz), mid = smooth(.009, .003, Math.abs(fx));
          const lace = front * mid * smooth(.25, .75, Math.abs(Math.sin(p[1] * 260 + fx * 300)));
          cv = mix(cv, [240, 239, 234], lace);
          const eyeY = ((p[1] - shaftY) * 260 / Math.PI) % 1;
          const eyelet = front * smooth(.0028, .0016, Math.min(Math.abs(Math.abs(fx) - .011), .01)) * smooth(.2, .05, Math.abs(Math.abs(eyeY) - .5));
          cv = mix(cv, [178, 180, 186], eyelet * .9);
          const inner = sd * fx < 0 ? 1 : 0, patchY = shaftY - .03;
          const dPatch = Math.hypot(p[1] - patchY, Math.abs(fz + .005) * 1.1);
          cv = mix(cv, [232, 230, 224], inner * smooth(.0118, .0106, dPatch) * smooth(-.3, .2, -Math.abs(n[2])));
          cv = mix(cv, [120, 118, 116], inner * band(dPatch - .0116, .0007) * .7);
          cv = mix(cv, [226, 224, 218], smooth(shaftY - .004, shaftY - .001, p[1]) * .85); // 테 안감
          cv = mix(cv, [150, 150, 154], band(p[1] - (shaftY - .007), .0008) * .7);
          col = mix(col, cv.map((v) => v * (.94 + .08 * smooth(-.5, .7, n[1]))), shaft);
        }
        return col;
      },
    });
    m.sweep('shorts' + side, (s) => {
      const ls = s * HEM, c = mix(top, ank, ls);
      c[0] -= sd * .012 * Math.sin(Math.PI * clamp(ls / .55)) + sd * .006 * smooth(.25, 0, s);
      c[1] += .02 * (1 - s); // 위는 골반 통 안으로 조금 올라가 틈이 없다
      const r = .086 + .006 * smooth(.6, 1, s) + .008 * smooth(.25, 0, s);
      return {c, u: [0, 0, 1], v: [1, 0, 0], a: r * .95, b: r, e: 2.1,
        r: (th) => 1 + .02 * Math.sin(th * 5 + s * 9) * smooth(.5, 1, s)};
    }, {
      ns: 12, nt: 26, capRings: 2, island: isl(), bone: 'shorts' + side,
      paint: (p, n, st) => {
        const hem = smooth(.86, .97, st[0]), fray = smooth(.95, 1, st[0]);
        const sideSeam = smooth(.022, .005, Math.abs(Math.abs(p[0]) - (B.legX + .082)));
        let col = jeanDetail(p, n, denim(p, n, .2 + .2 * hem));
        col = mix(col, JEANS.map((v) => v * .76), sideSeam * .6);
        // 밑단 두 줄 박음질 · 해진 올(둘레 방향으로 가는 흰 실)
        col = mix(col, STITCH, Math.max(band(st[0] - .9, .0035), band(st[0] - .925, .0035)) * .6);
        const thread = .5 + .5 * Math.sin(st[1] * Math.PI * 2 * 70 + n3(p, 300, 1) * 6);
        col = mix(col, [218, 222, 226], fray * (.35 + .45 * thread));
        return col;
      },
    });

    m.sweep('shoe' + side, (s) => {
      const c = mix(heel, toe, s);
      const w = .046 * Math.sin(Math.PI * (.08 + .84 * s)) ** .5 + .006;
      return {c: add(c, [0, -.008 * s * s, 0]), u: [0, 1, 0], v: [1, 0, 0], a: .034 * (1 - .35 * s) + .004, b: w, e: 2.6};
    }, {
      ns: 14, nt: 16, capStart: .02, capEnd: .025, capRings: 3, island: isl(), bone: 'shoe' + side,
      paint: (p, n) => {
        // 캔버스 하이탑 아랫부분 — 검정 캔버스 · 두툼한 흰 고무 밑창(가는 검정 줄) · 흰 고무 앞코(잔 무늬) · 흰 끈 · 금속 끈 구멍 · 뒤꿈치 고무 띠
        const along = (p[2] - heel[2]) / (toe[2] - heel[2]), lx = Math.abs(p[0] - sd * (B.legX + .009));
        const sole = smooth(B.floor + .03, B.floor + .024, p[1]);
        const weave = .92 + .08 * Math.sin(p[1] * 2400) * Math.sin((p[0] + p[2]) * 2400);
        let col = [40, 40, 45].map((v) => v * weave * (.9 + .14 * n3(p, 90, 2)));
        const top = smooth(B.floor + .05, B.floor + .06, p[1]) * smooth(.018, .008, lx);
        const laceOn = top * smooth(.3, .38, along) * smooth(.74, .68, along);
        col = mix(col, [240, 239, 234], laceOn * smooth(.25, .75, Math.abs(Math.sin(along * 70 + (p[0] - sd * B.legX) * 260))));
        const eye = smooth(.0024, .0012, Math.hypot((lx - .011), ((along * 70) % 2 - 1) * .006)) * smooth(.3, .35, along) * smooth(.74, .7, along) * smooth(B.floor + .045, B.floor + .05, p[1]);
        col = mix(col, [178, 180, 186], eye);
        col = mix(col, [150, 150, 154], band(along - .76, .004) * (1 - sole) * .5); // 앞코 둘레 박음질
        let soleCol = [236, 234, 226].map((v) => v * (.95 + .05 * n3(p, 200, 1)));
        soleCol = mix(soleCol, [30, 30, 34], band(p[1] - (B.floor + .019), .0013) * .9);
        soleCol = mix(soleCol, [96, 94, 92], smooth(B.floor + .006, B.floor + .002, p[1]));
        // 앞코 고무 — 밑창에서 이어지는 흰 덮개, 잔 다이아몬드 결
        const cap = smooth(.8, .84, along) * smooth(B.floor + .052, B.floor + .046, p[1]);
        const dia = .93 + .07 * Math.sign(Math.sin(p[0] * 900 + p[2] * 900) * Math.sin(p[0] * 900 - p[2] * 900));
        col = mix(col, soleCol.map((v) => v * dia), cap);
        // 뒤꿈치 고무 띠
        col = mix(col, [226, 224, 216], smooth(.08, .05, along) * smooth(B.floor + .05, B.floor + .045, p[1]) * smooth(.014, .008, lx));
        return mix(col, soleCol, sole).map((v) => v * (.94 + .08 * smooth(-.4, .8, n[1])));
      },
    });
  }

  // ── 6) 크로스백 + 어깨를 넘어 등 뒤까지 이어지는 완전 폐루프 스트랩 ──
  const frontZ = (x, y) => {
    const w = torsoW(y), ex = clamp((x - B.neck[0]) / (w.a + .01), -.99, .99);
    return B.bodyZ + w.dz + (w.b + .011) * (1 - Math.abs(ex) ** 2.5) ** (1 / 2.5);
  };
  const backZ = (x, y) => {
    const w = torsoW(y), ex = clamp((x - B.neck[0]) / (w.a + .01), -.99, .99);
    return B.bodyZ + w.dz - (w.b + .011) * (1 - Math.abs(ex) ** 2.5) ** (1 / 2.5);
  };
  const bagC = [-.215, .22, B.bodyZ + .085];
  const strapPt = (s) => {
    // 0.00 ~ 0.44: 가방 앞쪽 → 앞가슴 사선 → 왼쪽 쇄골
    // 0.44 ~ 0.56: 왼쪽 어깨 위를 둥글게 넘음
    // 0.56 ~ 1.00: 등 뒤 사선 → 가방 뒤쪽
    if (s <= .44) {
      const t = s / .44;
      const x = lerp(-.20, .112, t), y = lerp(.29, B.shoulderY - .005, t);
      return [x, y, frontZ(x, y) + .005];
    }
    if (s <= .56) {
      const t = (s - .44) / .12;
      const x = .112 + .005 * Math.sin(t * Math.PI);
      const y = B.shoulderY - .005 + .032 * Math.sin(t * Math.PI);
      const zF = frontZ(.112, B.shoulderY - .005) + .005;
      const zB = backZ(.112, B.shoulderY - .005) - .005;
      return [x, y, lerp(zF, zB, t)];
    }
    const t = (s - .56) / .44;
    const x = lerp(.112, -.212, t), y = lerp(B.shoulderY - .005, .28, t);
    return [x, y, backZ(x, y) - .005];
  };
  m.sweep('strap', (s) => {
    const c = strapPt(s);
    const d = norm(sub(strapPt(Math.min(1, s + .01)), strapPt(Math.max(0, s - .01))));
    // 법선 방향(몸통 바깥쪽)을 얇게, 띠 폭을 넓게
    const out = norm([c[0] - B.neck[0], s > .42 && s < .58 ? .6 : 0, c[2] - B.bodyZ]);
    let v = norm(cross(d, out));
    if (Math.hypot(...v) < .1) v = [1, 0, 0];
    const u = norm(cross(v, d));
    return {c, u, v, a: .0055, b: .0155, e: 3};
  }, {
    ns: 56, nt: 8, island: isl(), bone: 'strap',
    paint: (p, n, st) => {
      // 웨빙 끈 — 촘촘한 결 · 양쪽 가장자리 박음질 · 가슴 앞 금속 길이 조절 고리
      const across = Math.abs(Math.sin(2 * Math.PI * st[1]));
      const weave = .9 + .1 * Math.sin(st[0] * 900 + across * 8);
      let col = [196, 186, 162].map((v) => v * weave);
      col = mix(col, [150, 136, 108], smooth(.8, .9, across) * .7);
      col = mix(col, [236, 230, 214], band(across - .72, .05) * .5);
      const slider = smooth(.012, .006, Math.abs(st[0] - .3));
      return mix(col, [178, 166, 124].map((v) => v * (.85 + .3 * smooth(-.2, .8, n[1]))), slider);
    },
  });

  // 가방 본체 + 상단 연결 고리
  const bagPaint = (p, n) => {
    // 누빔 가방 — 마름모 누빔(볼록한 칸 · 골 박음질) · 앞 덮개 · 금속 잠금쇠 · 위 지퍼 · 가장자리 파이핑
    const q = [(p[0] - bagC[0]) * 46, (p[1] - bagC[1]) * 46];
    const quilt = Math.abs(Math.sin(q[0] + q[1]) * Math.sin(q[0] - q[1]));
    const seam = smooth(.12, .03, Math.min(Math.abs(Math.sin(q[0] + q[1])), Math.abs(Math.sin(q[0] - q[1]))));
    let col = BAG.map((v) => v * (.8 + .26 * Math.sqrt(quilt)) * (.94 + .1 * smooth(-.4, .8, n[1])));
    col = mix(col, [160, 150, 126], seam * .6);
    const front = p[2] > bagC[2] + .012, dy = p[1] - bagC[1];
    if (front) {
      const flapEdge = .012 - .012 * ((p[0] - bagC[0]) / .07) ** 2;
      if (dy > flapEdge) col = col.map((v) => v * 1.04);
      col = col.map((v) => v * (1 - .3 * band(dy - flapEdge, .0022)));
      col = mix(col, [190, 176, 140], band(dy - flapEdge - .004, .001) * .6);
      const clasp = Math.hypot(p[0] - bagC[0], dy - flapEdge + .002);
      col = mix(col, [196, 170, 104].map((v) => v * (.85 + .3 * smooth(-.2, .9, n[1]))), smooth(.0085, .007, clasp));
      col = mix(col, [120, 100, 58], band(clasp - .0045, .0008));
    }
    col = mix(col, Math.sin(p[0] * 2400) > 0 ? [190, 180, 150] : [96, 88, 70], band(dy - .071, .0016) * .85);
    const rimZ = Math.abs(p[2] - bagC[2]);
    return mix(col, [150, 132, 100], band(rimZ - .003, .0025) * smooth(.02, .05, Math.abs(p[0] - bagC[0])) * .7);
  };
  m.sweep('bag', (s) => ({
    c: add(bagC, [0, lerp(.075, -.075, s), 0]),
    u: [0, 0, 1], v: [1, 0, 0],
    a: .035 * Math.sin(Math.PI * (.1 + .8 * s)) ** .5 + .006,
    b: .07 * Math.sin(Math.PI * (.08 + .84 * s)) ** .4 + .008,
    e: 2.4,
    r: (th) => 1 + .03 * Math.abs(Math.sin(th * 4 + s * 12)),
  }), {ns: 14, nt: 24, capStart: .01, capEnd: .01, capRings: 2, island: isl(), bone: 'bag', paint: bagPaint});

  m.sweep('bagRing', (s) => ({
    c: add(bagC, [.008, .078 + .018 * s, 0]),
    u: [0, 0, 1], v: [1, 0, 0],
    a: .012, b: .015, e: 2.4,
  }), {ns: 4, nt: 10, capStart: .004, capEnd: .004, capRings: 1, island: isl(), bone: 'bag', paint: () => [165, 160, 148]});

  console.log('slots used', slot, '/', SLOTS.length);

  // ── 7) 게임 좌표 · 126개 본 스켈레톤 ──
  const G = (p) => [p[1], -p[2], -p[0]], H = (g) => [-g[2], g[0], -g[1]];
  for (const part of m.parts) {
    part.H = part.P;
    part.P = part.P.map(G);
    const f = part.paint;
    part.paint = (p, n, st) => f(H(p), H(n), st);
  }
  const fins = {L: {root: G(arms.R.sh), tip: G(arms.R.el)}, R: {root: G(arms.L.sh), tip: G(arms.L.el)}};
  const legsG = {L: {root: G(legs.R.root)}, R: {root: G(legs.L.root)}, parent: 3};
  const E = skeleton(arms, legs, [bagC[0], bagC[1] + .08, bagC[2]]).map((e) => ({...e, at: G(e.at)}));
  return {m, fins, legs: legsG, E};
}

const debug = process.argv.includes('--debug');
const {m, fins, legs, E} = await build();
const NAMES = ['spine_0', 'spine_1', 'spine_2', 'spine_3', 'spine_4', 'spine_5', 'fin_L', 'fin_L_tip', 'fin_R', 'fin_R_tip', 'leg_L', 'leg_R', ...E.map((e) => e.name)];
const BI = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const FIN = {R: 'fin_L', L: 'fin_R'}, LEG = {R: 'leg_L', L: 'leg_R'};
const W2 = (a, b, t) => [[BI[a], 1 - t + 1e-4], [BI[b], t + 1e-4]];

const {glb, tris} = await bake('yujin', m, {
  fins, legs, extraBones: E, atlas: ATLAS, roughness: .60,
  compress: {textureSize: 2048, uvBits: 14},
  source: 'design/aqua3d-review/yujin/yujin-build4.mjs (4차 업그레이드 + 2026-12-07 청반바지 · 맨다리 · 얼굴 입체 — 얼굴 경계 정합 · 머리 얼룩 제거 · 드롭숄더 · 폐루프 크로스백 · 관절 126)',
  weight: (part, g, st, k) => {
    const s = st[0], h = part.H?.[k];
    const sideOf = (nm) => nm.slice(-1);
    if (part.name.startsWith('sleeve')) {
      const sd = sideOf(part.name);
      const w = smooth(.42, .58, s);
      // 어깨 안쪽(s=0..0.28)은 몸통 척추와 부드럽게 블렌딩해 팔을 들어올려도 꺾임/분리 방지
      const sw = smooth(.05, .28, s);
      return [
        [BI[FIN[sd] + '_tip'], w * sw + 1e-4],
        [BI[FIN[sd]], (1 - w) * sw + 1e-4],
        ...spineWeight(g[0]).slice(0, 2).map(([b, x]) => [b, x * (1 - sw) + 1e-5]),
      ];
    }
    if (part.name.startsWith('cuff')) { const sd = sideOf(part.name); return W2(FIN[sd] + '_tip', 'wrist_' + sd, smooth(.2, .9, s)); }
    if (part.name.startsWith('palm')) { const sd = sideOf(part.name); return W2('wrist_' + sd, 'palm_' + sd, smooth(.1, .6, s)); }
    if (part.name.startsWith('finger')) {
      const fi = +part.name[6], sd = sideOf(part.name);
      const j = s < .38 ? 0 : s < .72 ? 1 : 2;
      const t = j === 0 ? smooth(.28, .42, s) : j === 1 ? smooth(.62, .76, s) : 1;
      return j === 2 ? [[BI[`f${fi}_2_${sd}`], 1]] : W2(`f${fi}_${j}_${sd}`, `f${fi}_${j + 1}_${sd}`, t);
    }
    if (part.name.startsWith('leg')) {
      const sd = sideOf(part.name), top = smooth(0, .14, s);
      if (s < .42) return [[BI[LEG[sd]], top + 1e-4], [3, 1 - top + 1e-4]];
      return s < .58 ? W2(LEG[sd], 'knee_' + sd, smooth(.42, .58, s)) : s < .92 ? [[BI['knee_' + sd], 1]] : W2('knee_' + sd, 'ankle_' + sd, smooth(.92, 1, s));
    }
    if (part.name.startsWith('shorts')) { const sd = sideOf(part.name), top = smooth(0, .7, s); return [[BI[LEG[sd]], top + 1e-4], [3, 1 - top + 1e-4]]; }
    if (part.name.startsWith('shoe')) { const sd = sideOf(part.name); return W2('ankle_' + sd, 'toe_' + sd, smooth(.55, .8, s)); }
    if (part.name === 'bag' || part.name === 'bagRing') return [[BI.bag, 1]];
    if (part.name === 'strap') {
      // 가방에 가까운 양 끝(s < 0.16 또는 s > 0.84)만 bag 본과 부드럽게 블렌딩, 어깨/몸통 구간은 spine_1 고정
      const nearBag = Math.max(smooth(.20, 0, s), smooth(.80, 1, s));
      return W2('spine_1', 'bag', nearBag * .7);
    }
    if ((part.name === 'head' || part.name === 'face') && h) {
      const neckW = smooth(.725, .755, h[1]);
      if (h[2] < -.27 && h[1] < HAIR_TOP + .01 && h[1] > HAIR_BOT - .05) {
        const fx = clamp((h[0] - B.neck[0] + HAIR_X) / (2 * HAIR_X)) * (HAIR_N - 1);
        const a = Math.min(HAIR_N - 2, Math.floor(fx)), ta = fx - a;
        const fy = clamp((HAIR_TOP - h[1]) / (HAIR_TOP - HAIR_BOT)) * HAIR_SEG;
        const kk = Math.min(HAIR_SEG - 1, Math.floor(fy)), k2 = Math.min(HAIR_SEG - 1, kk + 1), tk = fy - kk, root = smooth(0, .6, fy);
        const w = [
          [BI[`hair_${a}_${kk}`], (1 - ta) * (1 - tk) * root],
          [BI[`hair_${a + 1}_${kk}`], ta * (1 - tk) * root],
          [BI[`hair_${a}_${k2}`], (1 - ta) * tk * root],
          [BI[`hair_${a + 1}_${k2}`], ta * tk * root],
        ];
        return root < .999 ? [[BI.head, 1 - root + 1e-4], ...w.slice(0, 3)] : w;
      }
      return [[BI.head, neckW + 1e-4], [0, 1 - neckW + 1e-4]];
    }
    return spineWeight(g[0]);
  },
});

console.log('bones', NAMES.length, 'tris', tris, 'bytes', glb.length);
if (tris > 45000 || glb.length > 3000000) throw Error(`yujin ${tris} tris ${glb.length} bytes`);
if (debug) await writeFile(new URL('source/debug-yujin.glb', HERE), glb);
else for (const key of ['yujin', 'juv_yujin', 'fry_yujin']) await writeFile(`public/aqua/models/fish/${key}.glb`, glb);
console.log('Saved yujin / juv_yujin / fry_yujin GLB successfully.');
