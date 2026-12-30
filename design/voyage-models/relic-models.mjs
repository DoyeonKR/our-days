/* 건진 유물 12가지(2026-12-30, README 10.132) — 항해 일지에 놓을 그림. 사진 · 남의 그림을 쓰지 않고 여기서 3D 로 짓는다.
   relic-photos.mjs 가 이 파일을 브라우저에서 열어 한 가지씩 찍는다. 종류 · 이름은 src/lib/sealog.ts 의 RELICS. */
import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
const std = (color, roughness = 0.6, metalness = 0, more = {}) => new T.MeshStandardMaterial({color, roughness, metalness, ...more});
/* 같은 자리 = 같은 값인 잡음 — 녹 · 나뭇결 · 때 */
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(h3(i, j, k), h3(i + 1, j, k), u), m(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), m(m(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), m(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); };
/** 두 색을 잡음으로 섞어 꼭짓점에 칠한다 */
const paint = (g, a, b, scale = 6, bias = 0.5, stretch = [1, 1, 1]) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), A = new T.Color(a), B = new T.Color(b), C = new T.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i) * scale * stretch[0], y = p.getY(i) * scale * stretch[1], z = p.getZ(i) * scale * stretch[2], n = noise(x, y, z) * 0.6 + noise(x * 2.7, y * 2.7, z * 2.7) * 0.4; C.lerpColors(A, B, Math.min(1, Math.max(0, (n - bias) * 3 + 0.5))); C.toArray(c, i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const put = (g, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) => { const m = new T.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); if (Array.isArray(scale)) m.scale.set(...scale); else m.scale.setScalar(scale); g.add(m); return m; };
const lathe = (pts, seg = 64) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
const smooth = (pts, n = 60) => new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(n).map((p) => [Math.max(0, p.x), p.y]);
const tube = (pts, r, seg = 60, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), closed), seg, r, 10, closed);
/** 굵기가 변하는 관 — r(u) */
const taper = (pts, r, seg = 80, rad = 18) => { const c = new T.CatmullRomCurve3(pts.map((p) => V(...p))), g = new T.TubeGeometry(c, seg, 1, rad, false), p = g.attributes.position; for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = r(i / seg); for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * k, o.y + (p.getY(n) - o.y) * k, o.z + (p.getZ(n) - o.z) * k); } } g.computeVertexNormals(); return g; };
const canvas = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const plate = (shape, depth, bevel = 0.02) => { const g = new T.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 40}); g.translate(0, 0, -depth / 2); return g; };
const poly = (pts) => { const s = new T.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

const brass = () => std(0xffffff, 0.34, 0.95, {vertexColors: true}), gold = std(0xf2b63c, 0.24, 1), steel = std(0xd7dee6, 0.2, 1), shell = std(0xa99c82, 0.95, 0, {flatShading: true});
const barnacles = (g, list) => { for (const [x, y, z, s, rx = 0, rz = 0] of list) { const b = new T.Group(); put(b, new T.CylinderGeometry(0.026, 0.085, 0.11, 7, 1), shell); put(b, new T.CylinderGeometry(0.014, 0.014, 0.02, 7), std(0x6d6250, 1), [0, 0.048, 0]); put(b, new T.CylinderGeometry(0.018, 0.056, 0.07, 6, 1), shell, [0.1, -0.02, 0.02], [0.1, 0.5, -0.25]); b.position.set(x, y, z); b.rotation.set(rx, 0, rz); b.scale.setScalar(s); g.add(b); } };

export const RELICS = {
  anchor(g) {
    const rust = std(0xffffff, 0.85, 0.35, {vertexColors: true}), P = (x) => paint(x, 0x4b2a1d, 0xb4582a, 7, 0.5);
    put(g, P(new T.CylinderGeometry(0.075, 0.1, 1.75, 20, 24)), rust, [0, 0.1, 0]);
    put(g, P(new T.TorusGeometry(0.19, 0.05, 14, 40)), rust, [0, 1.16, 0]);
    put(g, P(new T.CylinderGeometry(0.06, 0.06, 1.05, 16, 20)), rust, [0, 0.72, 0], [0, 0, PI / 2]); for (const s of [-1, 1]) put(g, P(new T.SphereGeometry(0.1, 18, 14)), rust, [s * 0.54, 0.72, 0]);
    put(g, P(new T.TorusGeometry(0.78, 0.095, 16, 60, PI * 0.86)), rust, [0, 0.02, 0], [0, 0, PI + PI * 0.07]);
    for (const s of [-1, 1]) put(g, P(plate(poly([[0, 0.34], [0.2, -0.12], [0, -0.04], [-0.2, -0.12]]), 0.05)), rust, [s * 0.77, -0.08, 0], [0, 0, -s * 0.22]);
    barnacles(g, [[0.07, -0.25, 0.09, 1.1, 1.3], [-0.05, 0.3, 0.1, 0.9, 1.5], [0.42, -0.72, 0.1, 1.2, 1.4], [0.55, -0.6, 0.08, 0.8, 1.2], [-0.3, 0.76, 0.06, 0.8, 1.3]]);
    put(g, tube([[0, 1.16, 0.06], [0.3, 0.9, 0.16], [0.16, 0.45, 0.17], [-0.17, 0.2, 0.15], [-0.16, -0.12, -0.12], [0.16, -0.3, -0.05], [0.24, -0.5, 0.18], [0.5, -0.95, 0.24]], 0.036, 120), std(0xa88a5c, 0.95));
    return [0.12, -0.5];
  },
  jar(g) {
    const clay = std(0xffffff, 0.72, 0, {vertexColors: true, side: T.DoubleSide}), prof = smooth([[0.3, -0.9], [0.42, -0.84], [0.72, -0.3], [0.78, 0.15], [0.6, 0.56], [0.36, 0.72], [0.34, 0.84], [0.44, 0.94]]);
    put(g, paint(lathe([[0, -0.9], ...prof, [0.39, 0.93], [0.29, 0.82], [0.3, 0.7]], 80), 0x7a4a2c, 0xb97a48, 3.2, 0.5, [1, 2.4, 1]), clay);
    for (const y of [0.3, 0.36]) { const r = prof.reduce((m, p) => (Math.abs(p[1] - y) < Math.abs(m[1] - y) ? p : m))[0]; put(g, new T.TorusGeometry(r + 0.004, 0.014, 8, 80), std(0x4d2d1a, 0.8), [0, y, 0], [PI / 2, 0, 0]); }
    for (const s of [-1, 1]) put(g, paint(tube([[s * 0.62, 0.52, 0], [s * 0.86, 0.6, 0], [s * 0.9, 0.36, 0], [s * 0.75, 0.2, 0]], 0.055), 0x7a4a2c, 0xb97a48, 4), clay);
    const on = (a, y, o = 0.006) => { const r = prof.reduce((m, p) => (Math.abs(p[1] - y) < Math.abs(m[1] - y) ? p : m))[0] + o; return [Math.sin(a) * r, y, Math.cos(a) * r]; }, crack = std(0x1d0f08, 1);
    const line = (pts, r) => { for (let i = 0; i + 1 < pts.length; i++) put(g, new T.TubeGeometry(new T.LineCurve3(V(...on(...pts[i])), V(...on(...pts[i + 1]))), 1, r, 6), crack); };
    line([[0.12, 0.68], [0.26, 0.5], [0.1, 0.34], [0.3, 0.12], [0.16, -0.08], [0.28, -0.3], [0.2, -0.46]], 0.016); line([[0.3, 0.12], [0.5, 0.02], [0.58, -0.14]], 0.012); line([[0.1, 0.34], [-0.1, 0.26], [-0.18, 0.12]], 0.011); line([[0.16, -0.08], [0, -0.18]], 0.01);
    return [0.24, 0.05];
  },
  compass(g) {
    const B = (x) => paint(x, 0x6f7f52, 0xd29a3e, 5, 0.42), body = new T.Group();
    put(body, B(lathe([[0, -0.16], [0.7, -0.16], [0.8, -0.1], [0.84, 0.06], [0.84, 0.14], [0.76, 0.17], [0.72, 0.13], [0.72, 0.05]], 90)), brass());
    const face = canvas(512, (c, n) => { const m = n / 2; c.fillStyle = '#efe2bf'; c.fillRect(0, 0, n, n); c.translate(m, m); c.strokeStyle = '#5a4528'; c.lineWidth = 5; for (const r of [240, 178]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); } for (let i = 0; i < 32; i++) { c.save(); c.rotate(i * PI / 16); c.lineWidth = i % 4 ? 4 : 10; c.beginPath(); c.moveTo(0, -238); c.lineTo(0, i % 4 ? -212 : -190); c.stroke(); c.restore(); } for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * PI / 4); const L = i % 2 ? 110 : 172; c.fillStyle = i % 2 ? '#a98a55' : '#31516b'; c.beginPath(); c.moveTo(0, -L); c.lineTo(26, -26); c.lineTo(0, 0); c.fill(); c.fillStyle = i % 2 ? '#d9c190' : '#8fb0c6'; c.beginPath(); c.moveTo(0, -L); c.lineTo(-26, -26); c.lineTo(0, 0); c.fill(); c.restore(); } });
    put(body, new T.CircleGeometry(0.72, 80), std(0xffffff, 0.7, 0, {map: face}), [0, 0.055, 0], [-PI / 2, 0, 0]);
    put(body, plate(poly([[0, 0.56], [0.075, 0], [-0.075, 0]]), 0.012, 0.006), std(0xd8362c, 0.4), [0, 0.1, 0], [-PI / 2, 0, -0.5]); put(body, plate(poly([[0, -0.56], [0.075, 0], [-0.075, 0]]), 0.012, 0.006), std(0xf4f4f0, 0.4), [0, 0.1, 0], [-PI / 2, 0, -0.5]);
    put(body, new T.SphereGeometry(0.055, 20, 14), gold, [0, 0.12, 0]); put(body, B(new T.TorusGeometry(0.15, 0.036, 12, 40)), brass(), [0, 0.02, -0.98], [PI / 2, 0, 0]);
    barnacles(body, [[0.62, 0.17, 0.5, 1.9], [0.74, 0.15, 0.32, 1.4], [0.48, 0.17, 0.66, 1.3], [0.8, 0.13, 0.12, 1], [-0.7, 0.17, 0.4, 1.4], [-0.6, 0.16, 0.54, 1]]);
    body.rotation.x = 0.95; g.add(body); return [0.12, -0.3];
  },
  bell(g) {
    const B = (x) => paint(x, 0x7d7440, 0xe0a63e, 3.4, 0.36);
    put(g, B(lathe([[0, 0.72], [0.2, 0.72], [0.36, 0.62], ...smooth([[0.42, 0.5], [0.48, 0.1], [0.58, -0.32], [0.82, -0.66]], 30), [0.86, -0.74], [0.8, -0.78], [0.72, -0.7]], 90)), brass());
    for (const [r, y] of [[0.455, 0.34], [0.465, 0.27], [0.67, -0.47], [0.71, -0.53]]) put(g, B(new T.TorusGeometry(r, 0.018, 10, 80)), brass(), [0, y, 0], [PI / 2, 0, 0]);
    put(g, B(new T.TorusGeometry(0.15, 0.05, 14, 40)), brass(), [0, 0.88, 0]); put(g, new T.SphereGeometry(0.16, 24, 18), std(0x5a4630, 0.5, 0.8), [0.05, -0.82, 0.05]);
    put(g, tube([[0.05, -0.9, 0.05], [0.12, -1.06, 0.1], [0.02, -1.2, 0.14], [0.14, -1.34, 0.1]], 0.036, 50), std(0xc9a970, 0.95)); put(g, new T.SphereGeometry(0.075, 16, 12), std(0xc9a970, 0.95), [0.14, -1.34, 0.1]);
    return [-0.08, 0.2];
  },
  float(g) {
    put(g, new T.SphereGeometry(0.86, 64, 48), new T.MeshPhysicalMaterial({color: 0x4fb79a, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.72, clearcoat: 1, envMapIntensity: 1.5}));
    put(g, new T.SphereGeometry(0.8, 48, 32), new T.MeshBasicMaterial({color: 0x9ff0d2, transparent: true, opacity: 0.22, side: T.BackSide}));
    const rope = std(0xc79a5c, 0.95), R = 0.885;
    for (let k = 0; k < 4; k++) put(g, new T.TorusGeometry(R, 0.03, 10, 90), rope, [0, 0, 0], [0, k * PI / 4 + 0.2, 0]);
    for (const y of [-0.42, 0, 0.42]) put(g, new T.TorusGeometry(Math.sqrt(R * R - y * y), 0.03, 10, 90), rope, [0, y, 0], [PI / 2, 0, 0]);
    for (const y of [-0.42, 0, 0.42]) for (let k = 0; k < 8; k++) { const r = Math.sqrt(R * R - y * y), a = k * PI / 4 + 0.2 + PI / 2; put(g, new T.SphereGeometry(0.055, 12, 10), rope, [Math.sin(a) * r, y, Math.cos(a) * r]); }
    put(g, new T.TorusGeometry(0.13, 0.036, 10, 40), rope, [0, 1.0, 0]);
    return [0.2, 0];
  },
  spyglass(g) {
    const s = new T.Group(), B = (x) => paint(x, 0xa06d24, 0xf0bb4c, 4, 0.4), leather = paint(new T.CylinderGeometry(0.3, 0.33, 0.86, 48, 20), 0x4a2616, 0x74401f, 9, 0.5);
    put(s, leather, std(0xffffff, 0.7, 0, {vertexColors: true}), [0, 0.55, 0]); put(s, B(new T.CylinderGeometry(0.235, 0.235, 0.8, 48, 10)), brass(), [0, -0.2, 0]); put(s, B(new T.CylinderGeometry(0.18, 0.18, 0.7, 48, 10)), brass(), [0, -0.86, 0]);
    for (const [r, y, t] of [[0.36, 1.0, 0.1], [0.345, 0.1, 0.08], [0.275, -0.58, 0.07], [0.22, -1.2, 0.09]]) { put(s, B(new T.CylinderGeometry(r, r, t, 48)), brass(), [0, y, 0]); put(s, B(new T.TorusGeometry(r, 0.022, 10, 60)), brass(), [0, y + t / 2, 0], [PI / 2, 0, 0]); }
    put(s, new T.SphereGeometry(0.42, 40, 20, 0, PI * 2, 0, 0.78), new T.MeshPhysicalMaterial({color: 0x9fd8ff, roughness: 0.03, clearcoat: 1, envMapIntensity: 2}), [0, 0.76, 0]);
    s.rotation.set(0.5, 0, -0.95); g.add(s); return [0.05, -0.12];
  },
  celadon(g) {
    const art = canvas(1024, (c, n) => { const m = n / 2; c.fillStyle = '#5f9c80'; c.fillRect(0, 0, n, n); c.translate(m, m); const W = '#eef6ea', D = '#41685a'; c.strokeStyle = W; c.lineWidth = 9; for (const r of [470, 330, 312]) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
      for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * PI / 8); c.lineWidth = 8; c.beginPath(); c.moveTo(-58, -352); c.quadraticCurveTo(-50, -440, 0, -458); c.quadraticCurveTo(50, -440, 58, -352); c.stroke(); c.restore(); }
      const crane = (x, y, a, k) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.fillStyle = W; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(s * 70, -92, s * 150, -60); c.quadraticCurveTo(s * 96, -30, s * 110, -8); c.quadraticCurveTo(s * 60, 10, 0, 22); c.fill(); } c.beginPath(); c.ellipse(0, 8, 24, 52, 0, 0, 7); c.fill(); c.lineWidth = 13; c.strokeStyle = W; c.beginPath(); c.moveTo(0, -30); c.quadraticCurveTo(-22, -74, 4, -112); c.stroke(); c.beginPath(); c.arc(6, -118, 13, 0, 7); c.fill(); c.strokeStyle = D; c.lineWidth = 7; c.beginPath(); c.moveTo(14, -122); c.lineTo(42, -134); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 6, 52); c.lineTo(s * 12, 116); c.stroke(); } c.fillStyle = '#c0453a'; c.beginPath(); c.arc(4, -127, 7, 0, 7); c.fill(); c.restore(); };
      crane(-104, -70, -0.4, 1.05); crane(112, 92, 2.6, 0.92);
      c.fillStyle = W; for (const [x, y, k] of [[130, -130, 1], [-150, 140, 0.9], [10, 220, 0.6]]) { c.beginPath(); c.arc(x, y, 26 * k, 0, 7); c.arc(x + 32 * k, y + 8 * k, 20 * k, 0, 7); c.arc(x - 32 * k, y + 8 * k, 20 * k, 0, 7); c.fill(); c.fillRect(x - 52 * k, y + 10 * k, 104 * k, 15 * k); } });
    const d = new T.Group(), prof = [[0, 0], [0.45, 0.0], [0.62, 0.05], [0.82, 0.17], [0.96, 0.24]], top = lathe(smooth(prof, 40), 96), p = top.attributes.position, uv = top.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 1.96, 0.5 - p.getZ(i) / 1.96);
    const glaze = (o) => new T.MeshPhysicalMaterial({roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, side: T.DoubleSide, ...o}); put(d, top, glaze({map: art}));
    put(d, lathe([[0, -0.07], [0.44, -0.07], [0.5, -0.05], [0.84, 0.13], [0.975, 0.23], [0.96, 0.25]], 96), glaze({color: 0x5a957a})); put(d, new T.TorusGeometry(0.965, 0.02, 10, 120), glaze({color: 0x86bfa2}), [0, 0.24, 0], [PI / 2, 0, 0]);
    d.rotation.x = 1.18; g.add(d); return [0.05, -0.2];
  },
  coins(g) {
    const coin = canvas(256, (c, n) => { c.fillStyle = '#dfe5ea'; c.fillRect(0, 0, n, n); c.translate(n / 2, n / 2); c.strokeStyle = '#8b959e'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 100, 0, 7); c.stroke(); c.fillStyle = '#939da6'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 26 : 66, a = i * PI / 5 - PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); });
    const rim = std(0xd8dee4, 0.28, 1), face = std(0xffffff, 0.34, 0.85, {map: coin}), cg = new T.CylinderGeometry(0.2, 0.2, 0.045, 40), add = (x, y, z, rx = 0, rz = 0, ry = 0) => { const m = new T.Mesh(cg, [rim, face, face]); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); };
    const sack = lathe(smooth([[0, -0.72], [0.45, -0.7], [0.66, -0.4], [0.58, 0.02], [0.3, 0.34], [0.17, 0.46], [0.28, 0.62], [0.36, 0.74]], 60), 72), p = sack.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + Math.sin(a * 9 + y * 2) * 0.035 * (y > -0.3 ? 1.6 : 0.5) + (noise(x * 3, y * 3, z * 3) - 0.5) * 0.12; p.setXYZ(i, x * k, y, z * k); } sack.computeVertexNormals();
    put(g, paint(sack, 0x6b4526, 0x9c6c3d, 5, 0.5), std(0xffffff, 0.92, 0, {vertexColors: true, side: T.DoubleSide}), [-0.3, 0.05, -0.15]); put(g, new T.TorusGeometry(0.2, 0.04, 12, 50), std(0xd9b06a, 0.9), [-0.3, 0.5, -0.15], [PI / 2, 0, 0]); put(g, tube([[-0.14, 0.5, 0.0], [0, 0.36, 0.14], [0.02, 0.16, 0.24]], 0.03, 30), std(0xd9b06a, 0.9));
    for (let i = 0; i < 6; i++) add(0.62 + Math.sin(i * 2) * 0.02, -0.64 + i * 0.05, 0.1 + Math.cos(i * 3) * 0.02, 0, 0, i); for (let i = 0; i < 3; i++) add(0.36 + Math.sin(i) * 0.02, -0.64 + i * 0.05, 0.48, 0, 0, i);
    add(0.74, -0.6, 0.52, 0.12, 0.05); add(0.05, -0.62, 0.66, 0.1, -0.08); add(0.16, -0.46, 0.5, 1.15, 0.2, 0.4); add(0.98, -0.52, 0.26, 1.2, 0.3, -0.5);
    return [0.36, 0];
  },
  figure(g) {
    const W = (x) => paint(x, 0x6a3f20, 0xb67a41, 5, 0.5, [1, 0.35, 1]), wood = std(0xffffff, 0.62, 0, {vertexColors: true}), gild = std(0xe9b040, 0.32, 0.95);
    put(g, W(taper([[-0.55, -1.05, 0], [-0.25, -0.75, 0], [0.12, -0.35, 0], [0.2, 0.1, 0], [-0.02, 0.45, 0], [0.02, 0.78, 0], [0.26, 0.92, 0]], (u) => 0.34 * (1 - u) + 0.15)), wood);
    put(g, W(new T.SphereGeometry(0.235, 36, 28)), wood, [0.27, 0.93, 0], [0, 0, 0], [1.15, 0.95, 0.9]); put(g, new T.ConeGeometry(0.115, 0.46, 28), gild, [0.68, 0.82, 0], [0, 0, -PI / 2 - 0.3], [1, 1, 0.75]);
    for (const s of [-1, 1]) { put(g, new T.SphereGeometry(0.05, 18, 14), std(0x14100c, 0.2), [0.4, 0.99, s * 0.17]); put(g, new T.TorusGeometry(0.066, 0.016, 10, 30), gild, [0.4, 0.99, s * 0.178], [0, s * 0.3, 0]);
      for (let k = 0; k < 5; k++) put(g, W(taper([[0.0 - k * 0.03, -0.34 - k * 0.1, s * 0.27], [-0.3 - k * 0.06, -0.2 - k * 0.12, s * (0.42 - k * 0.02)], [-0.72 - k * 0.02, -0.02 - k * 0.2, s * (0.36 - k * 0.03)]], (u) => 0.1 * Math.sin(PI * (0.16 + 0.8 * u)) + 0.012, 30, 12)), wood, [0, 0, 0], [0, 0, 0]);
      put(g, tube(Array.from({length: 26}, (_, i) => { const a = i * 0.42, r = 0.2 * (1 - i / 30); return [-0.36 + Math.cos(a) * r, -0.86 + Math.sin(a) * r, s * 0.315]; }), 0.026, 100), gild); }
    for (let k = 0; k < 4; k++) put(g, new T.ConeGeometry(0.05, 0.24 - k * 0.02, 16), gild, [0.3 - k * 0.12, 1.2 - k * 0.055, 0], [0, 0, 0.12 + k * 0.32]);
    put(g, new T.TorusGeometry(0.2, 0.034, 12, 50), gild, [0.03, 0.62, 0], [PI / 2, 0.1, 0]);
    return [0.06, -0.5];
  },
  logbook(g) {
    const b = new T.Group(), L = (x) => paint(x, 0x3d1c12, 0x74331d, 4, 0.5), leather = std(0xffffff, 0.66, 0, {vertexColors: true}), cover = (z) => put(b, L(new T.BoxGeometry(1.24, 1.62, 0.07, 30, 40, 2)), leather, [0.02, 0, z]);
    cover(0.2); cover(-0.2); put(b, L(new T.CylinderGeometry(0.235, 0.235, 1.62, 40, 40, false, PI, PI)), leather, [-0.59, 0, 0]);
    const page = canvas(256, (c, n) => { c.fillStyle = '#e9d9b2'; c.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(120,88,44,.32)' : 'rgba(255,248,224,.5)'; c.fillRect(0, i * n / 90, n, 1.4); } }); put(b, new T.BoxGeometry(1.14, 1.5, 0.34), std(0xffffff, 0.95, 0, {map: page}), [0.02, 0, 0]);
    for (const y of [-0.5, 0, 0.5]) put(b, L(new T.TorusGeometry(0.24, 0.03, 10, 40, PI)), leather, [-0.59, y, 0], [PI / 2, 0, PI / 2]);
    for (const [x, y] of [[-0.48, 0.7], [0.55, 0.7], [-0.48, -0.7], [0.55, -0.7]]) put(b, plate(poly([[0, 0], [Math.sign(x) * -0.24, 0], [0, Math.sign(y) * -0.24]]), 0.02, 0.01), gold, [x + Math.sign(x) * 0.07, y + Math.sign(y) * 0.09, 0.25]);
    for (const r of [0.33, 0.27]) put(b, new T.TorusGeometry(r, 0.014, 10, 60), gold, [0.04, 0.08, 0.24]); for (let k = 0; k < 8; k++) put(b, plate(poly([[0, k % 2 ? 0.16 : 0.26], [0.05, 0.04], [0, 0], [-0.05, 0.04]]), 0.014, 0.006), gold, [0.04, 0.08, 0.245], [0, 0, k * PI / 4]);
    put(b, L(new T.BoxGeometry(0.18, 0.3, 0.5)), leather, [0.62, -0.02, 0]); put(b, new T.TorusGeometry(0.075, 0.024, 10, 36), gold, [0.53, -0.02, 0.27]); put(b, tube([[0.3, -0.72, 0.03], [0.33, -0.95, 0.06], [0.28, -1.08, 0.1]], 0.05, 20), std(0xb8322c, 0.8));
    b.rotation.set(-0.12, 0.52, -0.1); g.add(b); return [0.12, 0];
  },
  sextant(g) {
    const A0 = -PI / 2 - 0.62, A1 = -PI / 2 + 0.62, s = new T.Shape(); s.absarc(0, 0, 1.5, A0, A1, false); s.absarc(0, 0, 1.28, A1, A0, true); const body = new T.Group();
    put(body, plate(s, 0.06), gold); for (const a of [A0 + 0.05, A1 - 0.05]) put(body, new T.CylinderGeometry(0.055, 0.055, 1.4, 18), gold, [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0], [0, 0, a + PI / 2]);
    put(body, new T.TorusGeometry(0.8, 0.035, 12, 40, 1.14), gold, [0, 0, 0], [0, 0, A0 + 0.05]); put(body, new T.CylinderGeometry(0.17, 0.17, 0.14, 40), gold, [0, 0, 0], [PI / 2, 0, 0]);
    for (let k = 0; k <= 24; k++) { const a = A0 + 0.04 + (A1 - A0 - 0.08) * k / 24, L = k % 4 ? 0.07 : 0.13; put(body, new T.BoxGeometry(0.014, L, 0.01), std(0x4a3310, 0.8), [Math.cos(a) * (1.47 - L / 2), Math.sin(a) * (1.47 - L / 2), 0.056], [0, 0, a + PI / 2]); }
    const a = -PI / 2 + 0.24; put(body, new T.BoxGeometry(0.12, 1.56, 0.035), std(0xffd778, 0.2, 1), [Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0.09], [0, 0, a + PI / 2]); put(body, new T.BoxGeometry(0.34, 0.2, 0.09), std(0xffd778, 0.2, 1), [Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.1], [0, 0, a + PI / 2]); put(body, new T.CylinderGeometry(0.06, 0.06, 0.16, 24), std(0x2b2016, 0.5), [Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0.1], [PI / 2, 0, 0]);
    put(body, new T.BoxGeometry(0.3, 0.3, 0.03), new T.MeshPhysicalMaterial({color: 0xbfe6ff, roughness: 0.03, metalness: 0.6, clearcoat: 1}), [0.0, 0.03, 0.17], [0, 0.7, 0]); put(body, new T.BoxGeometry(0.24, 0.24, 0.03), std(0x2f7f6a, 0.1, 0.3), [-0.4, -0.52, 0.12], [0, 0.7, 0]);
    for (const [y, r, L] of [[0, 0.115, 0.72], [0.4, 0.15, 0.14], [-0.4, 0.13, 0.1]]) put(body, new T.CylinderGeometry(r, r, L, 36), y ? gold : std(0x3a2718, 0.55), [0.5 + y, -0.42, 0.2], [0, 0, PI / 2]);
    body.position.y = 0.7; g.add(body); return [0.1, -0.42];
  },
  sword(g) {
    const s = new T.Group(), blade = plate(poly([[-0.1, 0], [0.1, 0], [0.105, 1.7], [0, 2.0], [-0.105, 1.7]]), 0.03, 0.022); put(s, blade, steel); put(s, new T.BoxGeometry(0.03, 1.6, 0.085), std(0xaab6c2, 0.3, 1), [0, 0.86, 0]);
    const wave = Array.from({length: 40}, (_, i) => { const u = i / 39; return [Math.sin(u * 13) * 0.052 * (1 - u * 0.3), 0.14 + u * 1.36, 0.05]; }); put(s, taper(wave, (u) => 0.024 * (1 - u * 0.65), 180, 10), gold); put(s, new T.SphereGeometry(0.05, 18, 14), gold, [wave[0][0], 0.13, 0.05], [0, 0, 0], [1, 1.35, 0.6]); for (let k = 3; k < 34; k += 3) for (const q of [-1, 1]) put(s, new T.ConeGeometry(0.012, 0.055, 8), gold, [wave[k][0] + q * 0.026, wave[k][1], 0.05], [0, 0, -q * 1.1]);
    put(s, new T.CapsuleGeometry(0.075, 0.5, 8, 24), gold, [0, -0.06, 0], [0, 0, PI / 2], [1, 1, 0.9]); for (const q of [-1, 1]) { put(s, new T.TorusGeometry(0.1, 0.036, 12, 36, PI * 1.4), gold, [q * 0.36, 0.02, 0], [0, 0, q > 0 ? -PI * 0.7 : PI * 0.3]); put(s, new T.SphereGeometry(0.045, 16, 12), std(0xc8202c, 0.12), [q * 0.2, -0.06, 0.07]); } put(s, new T.SphereGeometry(0.07, 20, 16), std(0x18a079, 0.1), [0, -0.06, 0.07]);
    put(s, new T.CylinderGeometry(0.07, 0.07, 0.56, 24), std(0x7d1f22, 0.7), [0, -0.4, 0]); for (let k = 0; k < 7; k++) put(s, new T.TorusGeometry(0.073, 0.013, 8, 30), gold, [0, -0.17 - k * 0.077, 0], [PI / 2 + 0.3, 0, 0]);
    put(s, new T.SphereGeometry(0.115, 28, 20), gold, [0, -0.76, 0], [0, 0, 0], [1, 0.9, 0.8]); put(s, tube([[0, -0.84, 0], [0.12, -0.98, 0.04], [0.06, -1.1, 0.06]], 0.024, 24), std(0xc8202c, 0.8)); put(s, new T.ConeGeometry(0.075, 0.34, 18), std(0xc8202c, 0.9), [0.06, -1.24, 0.06]);
    s.position.y = -0.4; s.rotation.z = -0.72; g.add(s); return [0, -0.1];
  },
};

/** 한 가지를 size 정사각 투명 그림으로 */
export async function shoot(key, size) {
  const r = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}); r.setSize(size, size); r.setPixelRatio(1); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.98;
  const sc = new T.Scene(), pm = new T.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; sc.environmentIntensity = 0.75;
  const key1 = new T.DirectionalLight(0xfff0d8, 2.6); key1.position.set(2.5, 4, 4); const rim = new T.DirectionalLight(0x9fdcff, 2.2); rim.position.set(-3.5, 1.5, -2.5); sc.add(key1, rim);
  const g = new T.Group(), [rx, ry] = RELICS[key](g); g.rotation.set(rx, ry, 0); sc.add(g); g.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(g, true), c = box.getCenter(V(0, 0, 0)), d = box.getSize(V(0, 0, 0)), cam = new T.PerspectiveCamera(22, 1, 0.1, 50), half = Math.max(d.x, d.y) / 2 * 1.05; cam.position.set(c.x, c.y, c.z + half / Math.tan(11 * PI / 180) + d.z / 2); cam.lookAt(c); r.render(sc, cam);
  const out = await new Promise((ok) => r.domElement.toBlob(ok, 'image/png')); r.dispose(); r.forceContextLoss(); return out;
}
