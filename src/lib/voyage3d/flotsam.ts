/* 바다에 뜬 유리병 · 낚아 올린 보물 상자(2026-12-17) — 그림 파일이 없는 것이라 코드로 짓는다. 앞 +X */
import * as T from "three";
import { Kit, solid } from "./kit.ts";

/** 유리병 — 누운 병 · 코르크 · 속에 말린 편지. 멀리서도 보이게 제 빛이 조금 있다 */
export function makeBottle(): T.Group {
  const g = new T.Group(), glass = new T.Mesh(new T.LatheGeometry([[0, -0.62], [0.2, -0.6], [0.24, -0.5], [0.24, 0.12], [0.2, 0.26], [0.09, 0.4], [0.085, 0.62], [0.11, 0.64], [0.11, 0.7], [0, 0.7]].map(([x, y]) => new T.Vector2(x, y)), 18), new T.MeshStandardMaterial({ color: 0x9fe6ea, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.5, emissive: 0x3fb7c4, emissiveIntensity: 0.35, side: T.DoubleSide, forceSinglePass: true, depthWrite: false }));
  const inside = new Kit().cyl(0.1, 0.1, 0.72, 12, 0xf6e7bd, { p: [0, -0.2, 0] }).ring(0.105, 0.022, 0xd2453c, { p: [0, -0.2, 0], r: [Math.PI / 2, 0, 0] }, 14).cyl(0.075, 0.09, 0.2, 10, 0xb0793f, { p: [0, 0.72, 0] }).mesh(solid({ emissive: 0xffe2a0, emissiveIntensity: 0.18 }));
  glass.renderOrder = 13; g.add(inside, glass); g.rotation.z = -Math.PI / 2 + 0.22; const out = new T.Group(); out.add(g); return out;
}
/** 보물 상자 — 나무 몸 · 둥근 뚜껑 · 금테 */
export function makeChest(): T.Group {
  const k = new Kit().slab(0.9, 0.42, 0.56, 0.03, 0x7c4f28); for (const x of [-0.34, 0, 0.34]) k.box(0.07, 0.45, 0.6, 0xd9a944, { p: [x, 0, 0] });
  k.add(new T.CylinderGeometry(0.28, 0.28, 0.9, 18, 1, false, 0, Math.PI), 0x8f5d31, { p: [0, 0.21, 0], r: [0, 0, Math.PI / 2] }); for (const x of [-0.34, 0, 0.34]) k.add(new T.CylinderGeometry(0.3, 0.3, 0.07, 18, 1, false, 0, Math.PI), 0xd9a944, { p: [x, 0.21, 0], r: [0, 0, Math.PI / 2] });
  k.box(0.14, 0.18, 0.05, 0xf0c95a, { p: [0, 0.16, 0.3] }); const g = new T.Group(); g.add(k.mesh(solid({ roughness: 0.6 }))); return g;
}
