// 갈라파고스 가시랍스터 (Panulirus penicillatus) 정밀 해부학 3D 조각 + 6방향 검수 시트 + 2D 카드 렌더러
// 사용법: node design/aqua3d-review/galapagos/build-gala-lobster.mjs [--save-live]
import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import sharp from 'sharp';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { Model, bake, spineWeight, fbm, noise, mix, smooth, clamp } from '../polar/kit.mjs';

if (typeof globalThis.self === 'undefined') globalThis.self = globalThis;
if (typeof globalThis.createImageBitmap === 'undefined') globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });

const ROOT = resolve(process.cwd());
const V4_DIR = resolve(ROOT, 'design/aqua3d-review/galapagos/v4-refs');
const GLB_DIR = resolve(ROOT, 'public/aqua/models/fish');
const CARD_DIR = resolve(ROOT, 'public/aqua/fish');
mkdirSync(V4_DIR, { recursive: true });

const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mul = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];

const lobsterWeight = (part, g, [s]) => {
  if (part.name === 'fin_L' || part.bone === 6) return [[6, 1 - s * 0.65], [7, s * 0.65]];
  if (part.name === 'fin_R' || part.bone === 8) return [[8, 1 - s * 0.65], [9, s * 0.65]];
  if (part.bone === 0) return [[0, 1]];
  if (part.bone === 5) return [[5, 1]];
  if (typeof part.bone === 'number') return [[part.bone, 1]];
  return spineWeight(g[0]);
};

function buildPronghornLobster(stage) {
  const m = new Model();
  // Panulirus penicillatus: dark olive-greenish to reddish-mahogany carapace, ivory spots, white-striped walking legs
  const cOlive = stage === 0 ? hex('#8a7254') : stage === 1 ? hex('#5c3c24') : hex('#2c3b28');
  const cMahog = stage === 0 ? hex('#a87e52') : stage === 1 ? hex('#7c381e') : hex('#632919');
  const cAmber = stage === 0 ? hex('#d8b882') : hex('#b8682c');
  const cCream = hex('#ece3c8');
  const cBelly = hex('#d2c09a');
  const cDark  = hex('#1a1814');

  const paintCarapace = (P, n) => {
    if (n[1] < -0.45) return mul(cBelly, 0.90 + 0.14 * fbm([P[0] * 14, P[2] * 14, 2], 2));
    const f1 = fbm([P[0] * 7, P[1] * 7, P[2] * 7], 3);
    const f2 = fbm([P[0] * 28 + 3, P[1] * 28, P[2] * 28], 2);
    // Smooth natural dark olive-brown to deep mahogany-chestnut gradient (no harsh camo patches)
    const sideWarm = smooth(0.15, 0.75, Math.abs(n[2]));
    let col = mix(cOlive, cMahog, 0.35 + 0.35 * sideWarm + 0.25 * f1);
    // Cervical groove darkening around x ≈ 0.34
    const groove = Math.exp(-(((P[0] - 0.34) / 0.042) ** 2));
    col = mix(col, cDark, groove * 0.38);
    // Fine pale ivory tubercles & warm amber highlights
    const sp = noise(P[0] * 48, P[1] * 48, P[2] * 48);
    if (sp > 0.82 && Math.abs(n[2]) > 0.18) col = mix(col, cCream, 0.62);
    return mul(col, 0.88 + 0.22 * f2);
  };

  // 1. Unified Armored Body: Organic Carapace (s: 0..0.48) + 6 Stepped Overlapping Abdominal Somites (s: 0.48..1.0)
  // Single continuous connected mesh from x = 0.78 -> -0.72 so tail fan, legs, spines & antennae all attach to one hull!
  m.sweep('body', (s) => {
    const x = 0.78 - s * 1.50;
    if (s <= 0.49) {
      const sc = s / 0.49;
      const wProfile = sc < 0.32 ? 0.38 + 0.62 * Math.sin((sc / 0.32) * Math.PI * 0.5)
        : 1.0 - 0.10 * Math.max(0, (sc - 0.72) / 0.28);
      const hProfile = sc < 0.22 ? 0.45 + 0.55 * Math.sin((sc / 0.22) * Math.PI * 0.5)
        : 0.80 + 0.20 * Math.sin(clamp(sc, 0.05, 0.95) * Math.PI);
      const cervical = 1 - 0.045 * Math.exp(-(((sc - 0.52) / 0.065) ** 2));
      const a = (0.032 + 0.142 * hProfile) * cervical;
      const b = (0.042 + 0.182 * wProfile) * cervical;
      return { c: [x, 0.03 + 0.022 * Math.sin(sc * Math.PI), 0], u: [0, 1, 0], v: [0, 0, 1], a, b, e: 2.2 };
    }
    const sa = (s - 0.49) / 0.51; // 0..1 across 6 abdominal somites
    const segPos = (sa * 6) % 1;
    // Crisp stepped overlapping tergite armor profile for each of the 6 segments
    const plateStep = 0.93 + 0.11 * Math.sin(segPos * Math.PI) + 0.035 * (1 - segPos);
    const a = (0.155 * (1 - sa * 0.42)) * plateStep;
    const b = (0.185 * (1 - sa * 0.44)) * plateStep;
    const yDrop = -sa * sa * 0.052;
    return { c: [x, 0.025 + yDrop, 0], u: [0, 1, 0], v: [0, 0, 1], a, b, e: 2.35 };
  }, {
    ns: 48, nt: 14, capStart: 0.022, capEnd: 0.018, island: [0.02, 0.02, 0.48, 0.96], bone: 'body',
    paint: (P, n, [s]) => {
      if (s <= 0.49) return paintCarapace(P, n);
      if (n[1] < -0.42) return cBelly;
      const sa = (s - 0.49) / 0.51;
      const segPos = (sa * 6) % 1;
      const f = fbm([P[0] * 16, P[1] * 16, P[2] * 16], 2);
      let col = mix(cOlive, cMahog, 0.48 + 0.35 * f);
      // Dark articulated joint seam between each abdominal plate
      if (segPos < 0.14 || segPos > 0.88) col = mix(col, cDark, 0.46);
      // Classic Panulirus ivory lateral spots on each somite
      if (Math.abs(n[2]) > 0.56 && segPos > 0.30 && segPos < 0.72) {
        const spot = Math.exp(-(((segPos - 0.52) / 0.12) ** 2));
        col = mix(col, cCream, spot * 0.76);
      }
      return mul(col, 0.90 + 0.18 * f);
    },
  });

  // 2. Iconic Carapace Spines + 4 Pronghorn Rostral Spines (roots embedded inside carapace)
  const spineRows = [
    { x: 0.69, z: 0.024, len: 0.082, r: 0.015, up: 0.042 },
    { x: 0.69, z: -0.024, len: 0.082, r: 0.015, up: 0.042 },
    { x: 0.62, z: 0.052, len: 0.072, r: 0.014, up: 0.038 },
    { x: 0.62, z: -0.052, len: 0.072, r: 0.014, up: 0.038 },
  ];
  for (let i = 0; i < 4; i++) {
    const sx = 0.52 - i * 0.11;
    const zOff = 0.052 + (i % 2) * 0.042;
    spineRows.push(
      { x: sx, z: zOff, len: 0.052, r: 0.012, up: 0.030 },
      { x: sx, z: -zOff, len: 0.052, r: 0.012, up: 0.030 },
    );
  }
  spineRows.forEach((sp, idx) => {
    // Carapace dorsal surface is at y ≈ 0.15..0.19; place s=0 right at the surface and s=0.25 just outside
    const sc = clamp((0.78 - sp.x) / 0.735, 0.05, 0.95);
    const hProf = sc < 0.22 ? 0.45 + 0.55 * Math.sin((sc / 0.22) * Math.PI * 0.5) : 0.80 + 0.20 * Math.sin(sc * Math.PI);
    const aCar = 0.032 + 0.142 * hProf;
    const baseY = 0.03 + 0.022 * Math.sin(sc * Math.PI) + aCar * 0.86 - Math.abs(sp.z) * 0.15;
    m.sweep('csp_' + idx, (s) => ({
      c: [sp.x + s * sp.len, baseY + s * sp.up, sp.z * (1 + s * 0.12)],
      u: [0, 1, 0], v: [0, 0, 1],
      a: sp.r * (1.15 - 0.95 * s), b: sp.r * (1.15 - 0.95 * s),
    }), {
      ns: 4, nt: 4, capEnd: 0.003, island: [0.50, 0.02, 0.68, 0.22], bone: 'body',
      paint: (P, n, [s]) => mix(cMahog, cCream, smooth(0.45, 0.95, s)),
    });
  });

  // 4. Broad 5-Blade Ribbed Tail Fan (Telson + 2 Inner + 2 Outer Uropods): rooted right at tail tip x = -0.70
  const fanAngles = [-0.62, -0.30, 0, 0.30, 0.62];
  fanAngles.forEach((ang, idx) => {
    const isCenter = idx === 2;
    const len = isCenter ? 0.34 : Math.abs(ang) < 0.4 ? 0.36 : 0.35;
    const wid = isCenter ? 0.095 : 0.088;
    m.sweep('tfan_' + idx, (s) => {
      const rx = -0.70 - Math.cos(ang) * (s * len);
      const rz = Math.sin(ang) * (0.02 + s * len * 0.82);
      const ry = -0.028 - s * 0.026;
      const wBlade = wid * (0.42 + 0.72 * Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.72));
      return {
        c: [rx, ry, rz],
        u: [0, 1, 0],
        v: [-Math.sin(ang), 0, Math.cos(ang)],
        a: 0.015 * (1 - 0.52 * s),
        b: wBlade,
        e: 2.2,
      };
    }, {
      ns: 6, nt: 6, capStart: 0.008, capEnd: 0.008, island: [0.50, 0.24, 0.98, 0.52], bone: 'body',
      paint: (P, n, [s]) => {
        const rib = 0.90 + 0.12 * Math.sin(P[2] * 95);
        const base = mix(cMahog, cAmber, smooth(0.42, 0.92, s));
        const rim = s > 0.84 ? mix(base, cCream, 0.55) : base;
        return mul(rim, rib);
      },
    });
  });

  // 5. Eyes, Supraorbital Brow Horns, Thick Spiny Antennae & Inner Antennules
  const fins = {};
  for (const sd of [1, -1]) {
    // Sweeping supraorbital brow horn arching over the eye (rooted right on frontal carapace)
    m.sweep('horn_' + sd, (s) => ({
      c: [0.68 + s * 0.20, 0.145 + Math.sin(s * Math.PI * 0.75) * 0.068, sd * (0.055 + s * 0.045)],
      u: [0, 1, 0], v: [0, 0, 1],
      a: 0.024 * (1 - 0.82 * s), b: 0.020 * (1 - 0.82 * s),
    }), {
      ns: 5, nt: 5, capEnd: 0.004, island: [0.50, 0.02, 0.68, 0.22], bone: 0,
      paint: (P, n, [s]) => Math.sin(s * 18) > 0.2 ? cCream : cMahog,
    });

    // Glossy black stalked compound eye (on frontal carapace)
    m.sphere('eye_' + sd, [0.73, 0.105, sd * 0.075], 0.036, {
      island: [0.88, 0.88, 0.98, 0.98], bone: 0,
      paint: (P, n) => n[0] > 0.2 || Math.abs(n[2]) > 0.4 ? [14, 16, 20] : cAmber,
    });

    // Long thick tapering spiny antenna (rooted right on head front)
    m.sweep('ant_' + sd, (s) => {
      const ax = 0.75 + s * 0.62 - s * s * 0.18;
      const ay = 0.060 + Math.sin(s * Math.PI * 0.72) * 0.14;
      const az = sd * (0.048 + Math.pow(s, 1.25) * 0.55);
      const rad = Math.max(0.006, 0.038 * Math.pow(1 - s * 0.84, 1.25));
      return { c: [ax, ay, az], u: [0, 1, 0], v: [0, 0, 1], a: rad, b: rad };
    }, {
      ns: 12, nt: 6, capStart: 0.020, capEnd: 0.005, island: [0.70, 0.02, 0.98, 0.22], bone: 0,
      paint: (P, n, [s]) => {
        const ring = Math.sin(s * 54) > 0.62 ? 0.52 : 0;
        return mix(mix(cMahog, cAmber, s * 0.45), cCream, ring * (1 - s * 0.35));
      },
    });

    // Slender inner antennule pointing forward (rooted right at rostrum tip)
    m.sweep('antn_' + sd, (s) => ({
      c: [0.76 + s * 0.34, 0.048 + s * 0.038, sd * (0.022 + s * 0.092)],
      u: [0, 1, 0], v: [0, 0, 1],
      a: Math.max(0.005, 0.013 * (1 - 0.72 * s)), b: Math.max(0.005, 0.013 * (1 - 0.72 * s)),
    }), {
      ns: 5, nt: 4, capEnd: 0.004, island: [0.70, 0.02, 0.98, 0.22], bone: 0,
      paint: (P, n, [s]) => mix(cAmber, cCream, s * 0.45),
    });

    // 6. 5 Pairs of Naturally Angled Multi-Jointed Walking Legs with Crisp Longitudinal Ivory Stripes!
    const paintLeg = (P, n, [s]) => {
      if (s > 0.88) return cAmber;
      const base = mix(cOlive, cMahog, 0.28 + s * 0.35);
      const pinstripe = smooth(0.58, 0.82, Math.abs(n[1])) * (1 - smooth(0.84, 0.92, s));
      const joint = Math.exp(-(((s - 0.46) / 0.045) ** 2)) * 0.35;
      return mix(mix(base, cCream, pinstripe * 0.85), cDark, joint);
    };

    // Leg pair 0 (front-most walking legs -> fin_L / fin_R, rooted right on carapace flank)
    const r0 = [0.56, -0.02, sd * 0.16], t0 = [0.88, -0.20, sd * 0.42];
    m.sweep(sd > 0 ? 'fin_L' : 'fin_R', (s) => {
      const kneeY = s < 0.45 ? (s / 0.45) * 0.065 : 0.065 * (1 - (s - 0.45) / 0.55) - ((s - 0.45) / 0.55) * 0.20;
      const bowZ = Math.sin(s * Math.PI) * 0.14;
      const x = r0[0] + (t0[0] - r0[0]) * Math.pow(s, 0.92);
      const z = r0[2] + (t0[2] - r0[2]) * s + sd * bowZ;
      const segBulge = 1 + 0.16 * Math.sin(s * Math.PI * 2);
      const rad = Math.max(0.008, 0.030 * (1 - 0.62 * s) * segBulge);
      return { c: [x, r0[1] + kneeY, z], u: [0, 1, 0], v: [1, 0, 0], a: rad, b: rad * 0.9 };
    }, {
      ns: 8, nt: 5, capStart: 0.015, capEnd: 0.006, island: [0.50, 0.54, 0.98, 0.96],
      bone: sd > 0 ? 6 : 8, paint: paintLeg,
    });
    fins[sd > 0 ? 'L' : 'R'] = { root: r0, tip: t0 };

    // Walking legs pairs 1..4 (roots right on carapace flank z = sd*0.18)
    const legSpecs = [
      { rx: 0.45, dx: 0.28, spread: 0.40, bowX: 0.08, bowZ: 0.12, drop: 0.22 },
      { rx: 0.34, dx: 0.10, spread: 0.46, bowX: 0.07, bowZ: 0.10, drop: 0.24 },
      { rx: 0.22, dx: -0.14, spread: 0.44, bowX: 0.05, bowZ: 0.10, drop: 0.23 },
      { rx: 0.11, dx: -0.32, spread: 0.36, bowX: 0.02, bowZ: 0.09, drop: 0.21 },
    ];
    legSpecs.forEach((ls, k) => {
      m.sweep(`leg_${sd}_${k}`, (s) => {
        const kneeY = s < 0.44 ? (s / 0.44) * 0.075 : 0.075 * (1 - (s - 0.44) / 0.56) - ((s - 0.44) / 0.56) * ls.drop;
        const x = ls.rx + ls.dx * s + Math.sin(s * Math.PI) * ls.bowX;
        const z = sd * (0.18 + s * ls.spread + Math.sin(s * Math.PI) * ls.bowZ);
        const segBulge = 1 + 0.15 * Math.sin(s * Math.PI * 2);
        const rad = Math.max(0.007, 0.027 * (1 - 0.65 * s) * segBulge);
        return { c: [x, -0.02 + kneeY, z], u: [0, 1, 0], v: [1, 0, 0], a: rad, b: rad * 0.88 };
      }, {
        ns: 7, nt: 5, capStart: 0.012, capEnd: 0.005, island: [0.50, 0.54, 0.98, 0.96],
        bone: 'body', paint: paintLeg,
      });
    });
  }

  return { m, fins, roughness: 0.36, weight: lobsterWeight };
}

// Software rasterizer for 6-view inspect sheet AND studio top-down 2D card
async function loadMeshData(glbBuf) {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await new Promise((res, rej) => loader.parse(glbBuf.buffer.slice(glbBuf.byteOffset, glbBuf.byteOffset + glbBuf.byteLength), '', res, rej));
  let mesh = null;
  gltf.scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  const g = mesh.geometry;
  const imgBytes = gltf.parser.json.images?.[0]?.bufferView != null
    ? new Uint8Array(await gltf.parser.getDependency('bufferView', gltf.parser.json.images[0].bufferView))
    : null;
  const texRaw = await sharp(Buffer.from(imgBytes)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { g, texData: texRaw.data, texInfo: texRaw.info };
}

function rasterView(g, texData, texInfo, size, rot, bgRgba = [232, 238, 245, 255], padScale = 0.84) {
  const pos = g.attributes.position, nrm = g.attributes.normal, uv = g.attributes.uv, idx = g.index;
  const nV = pos.count;
  const RP = new Array(nV), RN = new Array(nV), UV = new Array(nV);
  let px0 = 1e9, px1 = -1e9, py0 = 1e9, py1 = -1e9;
  const rotPt = (x, y, z) => {
    let X = x, Y = y, Z = z;
    if (rot.yaw) { const c = Math.cos(rot.yaw), s = Math.sin(rot.yaw); const nx = X * c + Z * s, nz = -X * s + Z * c; X = nx; Z = nz; }
    if (rot.pitch) { const c = Math.cos(rot.pitch), s = Math.sin(rot.pitch); const ny = Y * c - Z * s, nz = Y * s + Z * c; Y = ny; Z = nz; }
    return [X, Y, Z];
  };
  for (let i = 0; i < nV; i++) {
    const p = rotPt(pos.getX(i), pos.getY(i), pos.getZ(i));
    RP[i] = p;
    RN[i] = rotPt(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    UV[i] = [uv.getX(i), uv.getY(i)];
    if (p[0] < px0) px0 = p[0]; if (p[0] > px1) px1 = p[0];
    if (p[1] < py0) py0 = p[1]; if (p[1] > py1) py1 = p[1];
  }
  const scale = (size * padScale) / Math.max(px1 - px0, py1 - py0, 0.001);
  const pcx = (px0 + px1) * 0.5, pcy = (py0 + py1) * 0.5;
  const R = RP.map((r) => [size * 0.5 + (r[0] - pcx) * scale, size * 0.5 - (r[1] - pcy) * scale, r[2]]);
  const rgba = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    rgba[i * 4] = bgRgba[0]; rgba[i * 4 + 1] = bgRgba[1]; rgba[i * 4 + 2] = bgRgba[2]; rgba[i * 4 + 3] = bgRgba[3];
  }
  const zbuf = new Float32Array(size * size).fill(-1e9);
  const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const L1 = norm3([0.35, 0.65, 0.72]), L2 = norm3([-0.45, -0.25, 0.85]);

  for (let t = 0; t < idx.count; t += 3) {
    const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
    const p0 = R[i0], p1 = R[i1], p2 = R[i2];
    const den = (p1[1] - p2[1]) * (p0[0] - p2[0]) + (p2[0] - p1[0]) * (p0[1] - p2[1]);
    if (Math.abs(den) < 1e-4) continue;
    const minx = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0]))), maxx = Math.min(size - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const miny = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1]))), maxy = Math.min(size - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((p1[1] - p2[1]) * (px - p2[0]) + (p2[0] - p1[0]) * (py - p2[1])) / den;
      const w1 = ((p2[1] - p0[1]) * (px - p2[0]) + (p0[0] - p2[0]) * (py - p2[1])) / den;
      const w2 = 1 - w0 - w1;
      if (w0 < -0.002 || w1 < -0.002 || w2 < -0.002) continue;
      const z = p0[2] * w0 + p1[2] * w1 + p2[2] * w2;
      if (z <= zbuf[y * size + x]) continue;
      zbuf[y * size + x] = z;
      const rn = norm3([RN[i0][0] * w0 + RN[i1][0] * w1 + RN[i2][0] * w2, RN[i0][1] * w0 + RN[i1][1] * w1 + RN[i2][1] * w2, RN[i0][2] * w0 + RN[i1][2] * w1 + RN[i2][2] * w2]);
      if (rn[2] < 0) { rn[0] = -rn[0]; rn[1] = -rn[1]; rn[2] = -rn[2]; }
      const u = clamp(UV[i0][0] * w0 + UV[i1][0] * w1 + UV[i2][0] * w2);
      const v = clamp(UV[i0][1] * w0 + UV[i1][1] * w1 + UV[i2][1] * w2);
      const tx = Math.min(texInfo.width - 1, Math.floor(u * texInfo.width));
      const ty = Math.min(texInfo.height - 1, Math.floor(v * texInfo.height));
      const to = (ty * texInfo.width + tx) * 4;
      const diff = Math.max(0, rn[0] * L1[0] + rn[1] * L1[1] + rn[2] * L1[2]);
      const spec = Math.pow(Math.max(0, rn[2] * 0.78 + rn[1] * 0.42 + rn[0] * 0.25), 22) * 34;
      const l = 0.56 + diff * 0.48 + Math.max(0, rn[0] * L2[0] + rn[1] * L2[1] + rn[2] * L2[2]) * 0.14;
      const o = (y * size + x) * 4;
      rgba[o] = clamp(Math.round(texData[to] * l + spec), 0, 255);
      rgba[o + 1] = clamp(Math.round(texData[to + 1] * l + spec), 0, 255);
      rgba[o + 2] = clamp(Math.round(texData[to + 2] * l + spec), 0, 255);
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

const saveLive = process.argv.includes('--save-live');
const stages = [
  { key: 'galapagos_lobster', stage: 2 },
  { key: 'juv_galapagos_lobster', stage: 1 },
  { key: 'fry_galapagos_lobster', stage: 0 },
];

for (const { key, stage } of stages) {
  const res = buildPronghornLobster(stage);
  const { glb, tris } = await bake(key, res.m, {
    fins: res.fins,
    weight: res.weight,
    source: 'galapagos-pronghorn-lobster-v2',
    atlas: 512,
    roughness: res.roughness,
    compress: { webpQuality: 92 },
  });
  if (tris > 8000 || glb.length > 300000) throw new Error(`Budget ${key}: ${tris} tris, ${glb.length}B`);
  writeFileSync(resolve(V4_DIR, `${key}.glb`), glb);
  if (saveLive) writeFileSync(resolve(GLB_DIR, `${key}.glb`), glb);

  const { g, texData, texInfo } = await loadMeshData(glb);

  // Render clean studio top-down 2D card (slightly oblique dorsal-top so carapace, spines, antennae & all 10 legs shine!)
  const cardHi = rasterView(g, texData, texInfo, 1024, { yaw: 0, pitch: 1.38 }, [0, 0, 0, 0], stage === 0 ? 0.76 : stage === 1 ? 0.82 : 0.88);
  const card512 = await sharp(cardHi, { raw: { width: 1024, height: 1024, channels: 4 } })
    .resize(512, 512, { kernel: 'lanczos3' })
    .webp({ quality: 92, alphaQuality: 95 })
    .toBuffer();
  writeFileSync(resolve(V4_DIR, `${key}-card.webp`), card512);
  if (saveLive) {
    writeFileSync(resolve(CARD_DIR, `${key}.webp`), card512);
    await sharp(card512).resize(192, 192).webp({ quality: 88, alphaQuality: 92 }).toFile(resolve(CARD_DIR, 'sm', `${key}.webp`));
  }

  if (stage === 2) {
    const S = 384, W = S * 3, H = S * 2;
    const views = [
      { label: 'SIDE',     col: 0, row: 0, rot: { yaw: 0, pitch: 0 } },
      { label: '3/4 HERO', col: 1, row: 0, rot: { yaw: -0.58, pitch: 0.42 } },
      { label: 'TOP',      col: 2, row: 0, rot: { yaw: 0, pitch: Math.PI / 2 } },
      { label: 'FRONT',    col: 0, row: 1, rot: { yaw: -Math.PI / 2, pitch: 0.12 } },
      { label: 'REAR 3/4', col: 1, row: 1, rot: { yaw: 2.55, pitch: 0.36 } },
      { label: 'BOTTOM',   col: 2, row: 1, rot: { yaw: 0, pitch: -Math.PI / 2 } },
    ];
    const composites = [];
    for (const v of views) {
      const buf = rasterView(g, texData, texInfo, S, v.rot);
      composites.push({ input: await sharp(buf, { raw: { width: S, height: S, channels: 4 } }).png().toBuffer(), left: v.col * S, top: v.row * S });
    }
    const labelSvg = Buffer.from(
      `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">` +
      views.map((v) => `<text x="${v.col * S + 14}" y="${v.row * S + 26}" font-family="sans-serif" font-size="16" font-weight="bold" fill="#223044">${v.label}</text>`).join('') +
      `</svg>`,
    );
    composites.push({ input: labelSvg, left: 0, top: 0 });
    await sharp({ create: { width: W, height: H, channels: 4, background: '#e8eef5' } })
      .composite(composites)
      .webp({ quality: 92 })
      .toFile(resolve(V4_DIR, 'galapagos_lobster-inspect.webp'));
  }
  console.log(`[lobster] ${key}: ${tris} tris, ${(glb.length / 1024).toFixed(1)} KB`);
}
