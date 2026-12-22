// 해변 위 작은 것들(2026-12-22) — 조개 · 조약돌 · 불가사리 · 떠밀려 온 나뭇가지 · 마른 해초.
//  해변을 가까이 보면 무늬만 깔린 빈 모래판이었다. 한 형상으로 합쳐 그리기 1번, 움직이지 않는다(프레임마다 하는 일 없음).
//  자리는 seed 로 정해져 볼 때마다 같다. root 는 축마다 다르게 늘어나므로 조각마다 거꾸로 줄여 월드에서 제 모양을 지킨다.
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type ShoreOpts = {
  /** 놓을 네모(root 안) */ x0: number; x1: number; z0: number; z1: number;
  /** 수면 높이(root 안) */ top: number;
  /** 그 자리 모래 높이(root 안) */ height: (x: number, z: number) => number;
  /** root 의 늘림(x · y · z) */ scale: readonly [number, number, number];
  random: (n: number) => number;
};
/** 조각 수 상한 — 조약돌 · 조개 · 해초 · 불가사리 · 나뭇가지 */
export const SHORE_PARTS = { pebble: 26, shell: 18, wrack: 14, star: 3, stick: 3 } as const;
/** 마른 모래로 치는 높이(수면 위) · 파도가 닿는 띠 */
export const SHORE_DRY = 0.3, SHORE_TIDE = [0.16, 0.34] as const;

const PEBBLE = [0x8f8c84, 0xb9b3a4, 0xd8d3c6, 0x6f6a66, 0xa58f78];
const SHELL = [0xf3e9dc, 0xeecfc4, 0xfaf6ee, 0xe2c7a2, 0xd9b9c2];
const WRACK = [0x3f4a2a, 0x4d3f2a, 0x2f3a26];
const STAR = [0xd9703f, 0xc9553f, 0xe0935a];
const STICK = [0xa59a88, 0x8d806c];

function paint(g: T.BufferGeometry, hex: number, shade: number): T.BufferGeometry {
  const c = new T.Color(hex).multiplyScalar(shade), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new T.BufferAttribute(a, 3)); g.deleteAttribute("uv");
  return g;
}

export function shoreLitter(o: ShoreOpts): T.BufferGeometry | null {
  const [sx, sy, sz] = o.scale, parts: T.BufferGeometry[] = [], m = new T.Matrix4(), rot = new T.Matrix4(), inv = new T.Matrix4().makeScale(1 / sx, 1 / sy, 1 / sz);
  let seed = 11;
  const rnd = () => o.random(seed++ * 1.37 + 3.1);
  /** 조건에 맞는 자리를 찾는다(못 찾으면 null) — lo..hi 는 수면 위 높이 */
  const spot = (lo: number, hi: number): [number, number, number] | null => {
    for (let t = 0; t < 14; t++) {
      const x = o.x0 + rnd() * (o.x1 - o.x0), z = o.z0 + rnd() * (o.z1 - o.z0), h = o.height(x, z), up = (h - o.top) * sy;
      if (up < lo || up > hi) continue;
      // 평평한 자리에만 — 둑 비탈에 박히지 않게
      if (Math.abs(o.height(x + 0.06, z) - h) * sy > 0.05 || Math.abs(o.height(x, z + 0.06) - h) * sy > 0.05) continue;
      return [x, h, z];
    }
    return null;
  };
  const put = (g: T.BufferGeometry, at: [number, number, number], yaw: number, lift: number, hex: number, shade: number) => {
    g.computeVertexNormals();
    const flat = g.index ? g.toNonIndexed() : g; if (flat !== g) g.dispose();
    rot.makeRotationY(yaw); flat.applyMatrix4(rot); flat.applyMatrix4(inv);
    m.makeTranslation(at[0], at[1] + lift / sy, at[2]); flat.applyMatrix4(m);
    parts.push(paint(flat, hex, shade));
  };
  for (let i = 0; i < SHORE_PARTS.pebble; i++) {
    const at = spot(SHORE_DRY, 9); if (!at) continue;
    const r = 0.045 + rnd() ** 2 * 0.09, g = new T.IcosahedronGeometry(1, 1); g.scale(r, r * 0.55, r * (0.7 + rnd() * 0.3));
    put(g, at, rnd() * 6.283, r * 0.3, PEBBLE[i % PEBBLE.length], 0.85 + rnd() * 0.25);
  }
  for (let i = 0; i < SHORE_PARTS.shell; i++) {
    const at = spot(i % 3 ? SHORE_TIDE[0] : SHORE_DRY, i % 3 ? 0.6 : 9); if (!at) continue;
    const r = 0.08 + rnd() * 0.08, g = new T.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    // 부채꼴 조개 — 반구를 눕히고 한쪽 끝을 모아 골을 낸다
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(z, x), rib = 1 + 0.07 * Math.cos(a * 9), pinch = 0.55 + 0.45 * (z * 0.5 + 0.5); p.setXYZ(k, x * rib * pinch, y, z * rib); }
    g.scale(r, r * 0.46, r * 0.9);
    put(g, at, rnd() * 6.283, 0, SHELL[i % SHELL.length], 0.9 + rnd() * 0.15);
  }
  for (let i = 0; i < SHORE_PARTS.wrack; i++) {
    const at = spot(SHORE_TIDE[0], SHORE_TIDE[1]); if (!at) continue;
    const r = 0.10 + rnd() * 0.14, g = new T.IcosahedronGeometry(1, 1); g.scale(r, 0.022, r * (0.3 + rnd() * 0.3));
    put(g, at, rnd() * 6.283, 0.012, WRACK[i % WRACK.length], 0.8 + rnd() * 0.3);
  }
  for (let i = 0; i < SHORE_PARTS.star; i++) {
    const at = spot(SHORE_TIDE[0], 1.2); if (!at) continue;
    // 다섯 팔 — 별 모양을 얇게 밀어 올리고 모서리를 둥글린다
    const r = 0.17 + rnd() * 0.07, sh = new T.Shape();
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, d = k % 2 ? 0.40 : 1; if (k) sh.lineTo(Math.cos(a) * d, Math.sin(a) * d); else sh.moveTo(d, 0); }
    sh.closePath();
    const g = new T.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 2, curveSegments: 1, steps: 1 });
    g.rotateX(-Math.PI / 2); g.scale(r, r, r);
    put(g, at, rnd() * 6.283, r * 0.09, STAR[i % STAR.length], 1);
  }
  for (let i = 0; i < SHORE_PARTS.stick; i++) {
    const at = spot(SHORE_TIDE[1], 9); if (!at) continue;
    const len = 0.7 + rnd() * 0.7, g = new T.CylinderGeometry(0.035, 0.055, len, 6, 3), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); p.setX(k, p.getX(k) + Math.sin(y * 3.1 + i) * 0.05); }
    g.rotateZ(Math.PI / 2 - 0.04);
    put(g, at, rnd() * 6.283, 0.045, STICK[i % STICK.length], 0.9 + rnd() * 0.2);
  }
  if (!parts.length) return null;
  const all = mergeGeometries(parts); parts.forEach(g => g.dispose());
  return all;
}
