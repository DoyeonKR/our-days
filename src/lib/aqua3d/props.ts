/** 입에 무는 것들(2026-12-28) — 큰돌고래의 해면 · 알락돌고래의 해초 · 바다사자의 불가사리 · 펭귄의 조약돌 · 갓파의 오이 · 수달의 나뭇가지.
 *  그림 파일 없이 형상과 꼭짓점 색으로 짓는다. 몸길이 1 인 동물에게 맞춘 크기라 부르는 쪽이 몸길이를 곱한다. 앞(+x)이 주둥이 쪽이다. */
import * as T from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { GimmickProp } from "./gimmicks.ts";
import { waterLit } from "./waterlight.ts";

const rnd = (n: number, k = 0) => { const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 꼭짓점마다 색을 칠한다 */
export function tint(g: T.BufferGeometry, paint: (x: number, y: number, z: number, i: number) => T.Color): T.BufferGeometry {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const q = paint(p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; }
  g.setAttribute("color", new T.BufferAttribute(c, 3)); return g;
}
const push = (g: T.BufferGeometry, f: (v: T.Vector3) => void) => { const p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
/** 꼭짓점을 나눠 가진 공 — IcosahedronGeometry 그대로는 면마다 꼭짓점이 따로라 우툴두툴하게 밀면 각진 면이 보인다(해면이 종이접기 같았다) */
const ball = (r: number, detail: number) => { const g = new T.IcosahedronGeometry(r, detail); g.deleteAttribute("uv"); g.deleteAttribute("normal"); return mergeVertices(g, 1e-5); };
const C = new T.Color(), mixC = (a: number, b: number, k: number) => C.setHex(a).lerp(new T.Color(b), k).clone();

const BARK = [0x5a4a3a, 0x6b5a47, 0x4a3c30, 0x7b6d5a] as const, PITH = 0xc9ad82;
/** 나뭇가지 하나 — 길이 1(가운데가 원점, x 를 따라). seed 마다 굽은 모양 · 굵기 · 나무껍질 색이 다르다. 양끝은 이로 갉아 허연 속살 */
export function stickGeometry(seed: number, thick = 0.035, leaves = 0, fine = true): T.BufferGeometry {
  const b = (k: number) => (rnd(seed, k) - 0.5), bend = 0.1;
  const main = new T.CatmullRomCurve3([[-0.5, 0, 0], [-0.2, b(1) * bend, b(2) * bend], [0.15, b(3) * bend, b(4) * bend], [0.5, b(5) * bend * 0.6, b(6) * bend * 0.6]].map((v) => new T.Vector3(...(v as [number, number, number]))));
  const bark = BARK[Math.floor(rnd(seed, 7) * BARK.length)], parts: T.BufferGeometry[] = [];
  const limb = (curve: T.Curve<T.Vector3>, r0: number, r1: number, seg: number) => {
    const N = fine ? 7 : 5, g = new T.TubeGeometry(curve, seg, 1, N, false), p = g.attributes.position, c = new T.Vector3(), v = new T.Vector3();
    for (let s = 0; s <= seg; s++) { curve.getPointAt(s / seg, c); const r = (r0 + (r1 - r0) * (s / seg)) * (0.84 + 0.32 * rnd(seed + s, 11)); for (let k = 0; k <= N; k++) { const i = s * (N + 1) + k; v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return tint(g, (x, y, z) => mixC(bark, rnd(Math.round(x * 9) + seed, 17) > 0.72 ? 0x8b8272 : 0x2c2018, 0.15 + 0.5 * rnd(Math.round(x * 22) + seed, Math.round((y + z) * 60))));
  };
  parts.push(limb(main, thick, thick * 0.62, fine ? 9 : 4));
  for (const [at, sg] of [[0, -1], [1, 1]] as const) { // 갉은 끝
    const e = main.getPointAt(at), k = thick * (at ? 0.62 : 1), g = new T.CylinderGeometry(k * 0.45, k * 0.95, k * 0.8, fine ? 7 : 5); g.rotateZ(sg * -Math.PI / 2 + (rnd(seed, 12 + at) - 0.5) * 0.7); g.translate(e.x + sg * k * 0.28, e.y, e.z); parts.push(tint(g, (x, y, z) => mixC(PITH, 0x8a6a44, 0.25 + 0.6 * rnd(Math.round((x + y) * 90) + seed, Math.round(z * 90)))));
  }
  const twigs = fine ? 1 + Math.floor(rnd(seed, 8) * 2.6) : 0;
  for (let t = 0; t < twigs; t++) {
    const u = 0.35 + 0.45 * rnd(seed, 20 + t), a = main.getPointAt(u), an = rnd(seed, 30 + t) * Math.PI * 2, len = 0.16 + 0.14 * rnd(seed, 40 + t);
    const tip = new T.Vector3(a.x + len * 0.75, a.y + Math.sin(an) * len * 0.7, a.z + Math.cos(an) * len * 0.7);
    parts.push(limb(new T.LineCurve3(a, tip), thick * 0.45, thick * 0.2, 3));
    for (let l = 0; l < leaves; l++) { // 갓 꺾어 온 가지엔 잎이 달려 있다
      const g = new T.SphereGeometry(1, 6, 4); g.scale(0.062, 0.006, 0.024); g.rotateZ((rnd(seed, 50 + l) - 0.3) * 1.2); g.rotateY(rnd(seed, 60 + l + t * 7) * 6.28);
      g.translate(tip.x + (rnd(seed, 70 + l) - 0.6) * 0.11, tip.y + (rnd(seed, 80 + l) - 0.3) * 0.07, tip.z + (rnd(seed, 90 + l) - 0.5) * 0.1); parts.push(tint(g, (x) => mixC(0x4a6a2c, 0x7d9a48, rnd(Math.round(x * 60), seed))));
    }
  }
  return join(parts);
}
/** 색 있는 형상들을 하나로(색인 있고 없음을 맞춘다) */
export function join(parts: T.BufferGeometry[]): T.BufferGeometry {
  const flat = parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(k)) n.deleteAttribute(k); return n; });
  const out = mergeGeometries(flat)!; for (const g of [...parts, ...flat]) g.dispose(); return out;
}
export function propMaterial(rough = 0.85): T.MeshStandardMaterial { const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 }); waterLit(m, false); return m; }

const SHAPES: Record<Exclude<GimmickProp, "clam">, () => T.BufferGeometry> = {
  // 원뿔 해면 — 주둥이에 덮어쓴다. 구멍이 숭숭한 겉
  sponge: () => { const g = ball(0.075, 9); push(g, (v) => { const n = v.clone().normalize(), pore = Math.sin(n.x * 21) * Math.sin(n.y * 19 + 1) * Math.sin(n.z * 23 + 2); v.multiplyScalar(1 + 0.16 * pore + 0.1 * Math.sin(n.y * 5 + n.x * 3)); v.x *= 1.25; if (v.x < 0) v.multiplyScalar(0.92); }); return tint(g, (x, y, z) => { const n = new T.Vector3(x / 1.25, y, z).normalize(), pore = Math.sin(n.x * 21) * Math.sin(n.y * 19 + 1) * Math.sin(n.z * 23 + 2); return mixC(0x8a5a2c, 0xe0a552, Math.min(1, Math.max(0, 0.6 + pore * 1.6))); }); },
  // 해초 — 입가에서 뒤로 나부끼는 띠 셋
  kelp: () => join([0, 1, 2].map((k) => {
    const g = new T.PlaneGeometry(0.5 - k * 0.09, 0.05, 18, 2); g.translate(-(0.5 - k * 0.09) / 2 + 0.04, 0, 0);
    push(g, (v) => { const u = Math.max(0, 0.04 - v.x), edge = v.y; v.y = edge * (1 - 0.5 * u) + 0.05 * Math.sin(u * 13 + k * 2) * u * 2 - k * 0.03 * u * 4; v.z = 0.05 * Math.sin(u * 16 + k * 1.7 + edge * 30) * (0.3 + u * 2) + (k - 1) * u * 0.22; });
    return tint(g, (x) => mixC(0x4d6b1f, 0x9fb23c, Math.min(1, Math.max(0, -x * 1.7 + 0.1 * k)))); })),
  // 불가사리 — 오돌토돌한 다섯 팔
  star: () => { const g = new T.SphereGeometry(0.095, 40, 14); push(g, (v) => { const a = Math.atan2(v.y, v.x), r = Math.hypot(v.x, v.y), arm = 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.cos(5 * a), 1.6); v.x *= arm; v.y *= arm; v.z *= 0.22 + 0.16 * (1 - r / 0.095); v.z += 0.0035 * Math.sin(a * 25) * Math.sin(r * 260) * Math.sign(v.z || 1); }); return tint(g, (x, y) => mixC(0xc7461f, 0xf0a04a, Math.pow(0.5 + 0.5 * Math.sin(x * 190) * Math.sin(y * 190), 2))); },
  pebble: () => { const g = new T.IcosahedronGeometry(0.034, 3); push(g, (v) => { v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 70 + 1) * Math.cos(v.z * 60)); v.y *= 0.72; v.x *= 1.15; }); return tint(g, (x, y, z) => mixC(0x7c8790, 0xc8cdd0, rnd(Math.round(x * 240), Math.round(y * 240 + z * 170)))); },
  // 오이 — 살짝 굽고 오돌토돌한 줄무늬
  cucumber: () => { const g = new T.CapsuleGeometry(0.027, 0.17, 6, 18, 22); g.rotateZ(Math.PI / 2); push(g, (v) => { const a = Math.atan2(v.y, v.z), bump = Math.sin(a * 6) * Math.sin(v.x * 190); const k = 1 + 0.07 * bump; v.y *= k; v.z *= k; v.y += 1.6 * v.x * v.x; }); return tint(g, (x, y, z) => { const a = Math.atan2(y - 1.6 * x * x, z); return mixC(0x2f6a27, 0xa9cc62, Math.min(1, 0.45 * Math.pow(0.5 + 0.5 * Math.cos(a * 7), 4) + 0.75 * Math.max(0, (Math.abs(x) - 0.075) / 0.04))); }); },
  branch: () => stickGeometry(5, 0.022, 3),
};
/** 무는 법 — 물건을 돌려 놓는 각(주둥이 기준) */
const TURN: Partial<Record<GimmickProp, [number, number, number]>> = { cucumber: [0, 1.25, 0.12], branch: [0, 1.45, 0], star: [0.5, 0.35, 0.2] };

export type Props = { mesh(kind: Exclude<GimmickProp, "clam">): T.Object3D; dispose(): void };
/** 한 수조의 물건들 — 형상 · 재질은 종류마다 하나를 나눠 쓴다 */
export function makeProps(): Props {
  const geo = new Map<GimmickProp, T.BufferGeometry>(), mats: T.Material[] = []; let mat: T.MeshStandardMaterial | null = null, leaf: T.MeshStandardMaterial | null = null;
  return {
    mesh(kind) {
      let g = geo.get(kind); if (!g) geo.set(kind, (g = SHAPES[kind]()));
      if (!mat) { mat = propMaterial(); leaf = propMaterial(0.55); leaf.side = T.DoubleSide; mats.push(mat, leaf); }
      const o = new T.Mesh(g, kind === "kelp" ? leaf! : mat), root = new T.Group(), t = TURN[kind]; if (t) o.rotation.set(...t);
      o.raycast = () => {}; root.add(o); root.userData.moving = true; root.name = `prop-${kind}`; return root;
    },
    dispose() { for (const g of geo.values()) g.dispose(); for (const m of mats) m.dispose(); geo.clear(); mats.length = 0; mat = leaf = null; },
  };
}

export type Rings = { root: T.Group; /** 입 앞에서 고리 하나 — (dx, dz) 는 가는 쪽(단위) */ puff(x: number, y: number, z: number, dx: number, dy: number, dz: number, L: number, now: number): void; step(now: number, surface: number): void; dispose(): void };
/** 흰고래가 뿜는 거품 고리 — 은빛 도넛이 앞으로 나아가며 커지다가 잔거품으로 흩어진다(뿜은 때만 들고 자리는 시각으로 계산) */
export function makeRings(): Rings {
  const root = new T.Group(), geo = new T.TorusGeometry(1, 0.085, 10, 56), live: { m: T.Mesh; t0: number; x: number; y: number; z: number; dx: number; dy: number; dz: number; L: number }[] = [], LIFE = 6.5;
  root.name = "bubble-rings"; root.userData.moving = true;
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), r = Math.hypot(x, y), k = 1 + 0.35 * Math.sin(a * 9) * Math.sin(a * 5 + 1); p.setXYZ(i, Math.cos(a) * (1 + (r - 1) * k), Math.sin(a) * (1 + (r - 1) * k), p.getZ(i) * k); } geo.computeVertexNormals();
  const end = (n: number) => { const o = live.splice(n, 1)[0]; o.m.removeFromParent(); (o.m.material as T.Material).dispose(); };
  return {
    root,
    puff(x, y, z, dx, dy, dz, L, now) {
      const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0xf2fdff, emissive: 0x9fd8e6, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0, depthWrite: false }));
      m.raycast = () => {}; m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(dx, dy, dz).normalize()); m.renderOrder = 3; root.add(m); live.push({ m, t0: now, x, y, z, dx, dy, dz, L });
      while (live.length > 6) end(0);
    },
    step(now, surface) {
      for (let n = live.length - 1; n >= 0; n--) {
        const o = live[n], s = now - o.t0, u = s / LIFE; if (s < 0 || u >= 1) { end(n); continue; }
        const go = o.L * 0.62 * (1 - Math.exp(-s * 0.8)); o.m.position.set(o.x + o.dx * go, Math.min(surface - 0.05, o.y + o.dy * go + 0.018 * o.L * s), o.z + o.dz * go);
        o.m.scale.setScalar(o.L * (0.035 + 0.15 * (1 - Math.exp(-s * 0.75)))); (o.m.material as T.MeshStandardMaterial).opacity = 0.78 * Math.min(1, s * 5) * (1 - u) ** 0.8;
      }
    },
    dispose() { while (live.length) end(0); geo.dispose(); root.removeFromParent(); },
  };
}
