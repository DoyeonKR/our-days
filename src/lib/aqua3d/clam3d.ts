/** 해달의 조개(2026-12-29) — 배 위의 납작한 돌 · 두 짝으로 벌어지는 껍데기 · 속살. 그림 파일 없이 형상과 꼭짓점 색으로 짓는다.
 *  몸길이 1 인 해달에게 맞춘 크기. 껍데기는 경첩이 원점이고 +y 로 자라며, 두 짝이 z 로 갈라진다(A 는 +z · B 는 −z) — 벌리면 책처럼 열린다.
 *  언제 얼마나 벌리고 먹는지는 paws.ts 의 clamProps 가 정한다 */
import * as T from "three";
import type { ClamProps } from "./paws.ts";
import { join, propMaterial, tint } from "./props.ts";

const rnd = (n: number, k = 0) => { const v = Math.sin(n * 91.7 + k * 217.3) * 43758.5453; return v - Math.floor(v); };
const mixC = (a: number, b: number, k: number) => new T.Color(a).lerp(new T.Color(b), Math.min(1, Math.max(0, k)));
/** 껍데기 반지름(몸길이 배) */
export const SHELL_R = 0.062;

/** 껍데기 한 짝 — 부채꼴 윤곽 · 자란 테(동심원) · 안쪽은 젖빛에 보랏빛 테두리 */
function valve(side: 1 | -1): T.BufferGeometry {
  const RINGS = 14, SEG = 34, layer = (inner: boolean) => {
    const pos: number[] = [], idx: number[] = [], col: number[] = [];
    for (let r = 0; r <= RINGS; r++) for (let s = 0; s <= SEG; s++) {
      const u = r / RINGS, a = (s / SEG) * Math.PI * 2, R = SHELL_R * (1 + 0.16 * Math.cos(a) * Math.cos(a)) * (1 - 0.1 * Math.max(0, -Math.sin(a)));
      // 부리(껍데기 꼭지)는 경첩 쪽으로 치우쳐 있다 — 테가 경첩에서 바깥으로 넓어진다
      const x = Math.cos(a) * R * u, y = SHELL_R * 0.9 + Math.sin(a) * R * 0.9 * u - SHELL_R * 0.5 * (1 - u), dome = Math.pow(1 - u * u, 0.62), rib = inner ? 0 : 0.0011 * Math.sin(u * 46) * u;
      pos.push(x, y, side * (inner ? Math.max(0.0008, SHELL_R * 0.36 * dome - 0.0035 * (1 - u)) : 0.0015 + SHELL_R * 0.44 * dome + rib));
      const ring = 0.5 + 0.5 * Math.sin(u * 46 + 0.5 * Math.sin(a * 3)), c = inner ? mixC(0xf4eee2, 0x9a86a8, Math.max(0, u - 0.72) * 2.6) : mixC(mixC(0x7a6146, 0xd8c39c, 0.25 + 0.6 * ring).getHex(), 0x4d3c2c, (rnd(r * 7 + s, 3) - 0.35) * 0.5 + 0.35 * (1 - u));
      col.push(c.r, c.g, c.b);
    }
    for (let r = 0; r < RINGS; r++) for (let s = 0; s < SEG; s++) { const p = r * (SEG + 1) + s, q = p + SEG + 1; if ((side > 0) !== inner) idx.push(p, q, p + 1, q, q + 1, p + 1); else idx.push(p, p + 1, q, q, p + 1, q + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return join([layer(false), layer(true)]);
}
/** 속살 — 두툼한 주황빛 발과 크림빛 외투막 */
function flesh(): T.BufferGeometry {
  const blob = (r: number, sx: number, sy: number, sz: number, x: number, y: number, a: number, b: number) => { const g = new T.SphereGeometry(r, 18, 12); g.scale(sx, sy, sz); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.09 * Math.sin(p.getX(i) * 210 + p.getY(i) * 160); p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k + y, p.getZ(i) * k); } g.computeVertexNormals(); return tint(g, (px, py) => mixC(a, b, 0.5 + 0.5 * Math.sin(px * 150 + py * 120))); };
  return join([blob(SHELL_R * 0.74, 1, 0.82, 0.42, 0, SHELL_R * 0.86, 0xf3d9b0, 0xe9b98a), blob(SHELL_R * 0.4, 1.25, 0.8, 0.8, SHELL_R * 0.08, SHELL_R * 1.02, 0xf08a48, 0xd9622c)]);
}
/** 배 위의 돌 — 납작하고 한 귀퉁이가 닳았다 */
function anvil(): T.BufferGeometry {
  const g = new T.SphereGeometry(0.07, 22, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.07 * Math.sin(x * 62 + 1) * Math.cos(z * 55) + 0.04 * Math.sin(z * 95 + x * 40); p.setXYZ(i, x * 1.12 * k, Math.max(-0.024, Math.min(0.02, y * 0.5)) * k, z * 0.88 * k); }
  g.computeVertexNormals(); return join([tint(g, (x, y, z) => mixC(0x5f676c, 0xa7adac, rnd(Math.round(x * 260), Math.round(z * 260)) * 0.7 + (y > 0.012 ? 0.3 : 0)))]);
}

export type Clam = { root: T.Group; stone: T.Object3D; /** 껍데기 + 속살(경첩이 원점) */ shell: T.Group; set(p: ClamProps): void; dispose(): void };
export function makeClam(): Clam {
  const mat = propMaterial(0.42), wet = propMaterial(0.2), rock = propMaterial(0.9); mat.side = T.DoubleSide;
  const A = new T.Mesh(valve(1), mat), B = new T.Mesh(valve(-1), mat), M = new T.Mesh(flesh(), wet), stone = new T.Mesh(anvil(), rock), root = new T.Group(), shell = new T.Group();
  for (const o of [A, B, M, stone]) o.raycast = () => {};
  shell.add(A, B, M); root.add(stone, shell); root.name = "otter-clam"; root.userData.moving = true;
  return {
    root, stone, shell,
    set(p) {
      const open = 1.12 * p.open * (0.62 + 0.38 * p.meat), crack = 0.012 * p.knocks * (1 - p.open), sink = p.fall * p.fall;
      // 책처럼 벌어진다 — 다 먹은 껍데기는 한 짝씩 양옆으로 떨어진다
      A.rotation.x = open + crack + 0.5 * p.fall; B.rotation.x = -(open + crack + 0.5 * p.fall);
      A.position.set(0, -0.32 * sink, 0.16 * p.fall); B.position.set(0.03 * p.fall, -0.27 * sink, -0.17 * p.fall);
      M.scale.setScalar(Math.max(0.001, p.meat)); M.position.y = SHELL_R * 0.4 * (1 - p.meat); M.visible = p.meat > 0.02 && p.open > 0.03 && p.fall < 0.02;
      stone.visible = p.stone > 0.02; shell.visible = p.shell > 0.02;
    },
    dispose() { for (const o of [A, B, M, stone]) o.geometry.dispose(); mat.dispose(); wet.dispose(); rock.dispose(); },
  };
}
