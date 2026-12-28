/** 수달의 나뭇가지 집 — 그림(lodge.ts 의 자리 · 수를 형상으로). 뼈대 가지는 하나로 합친 형상 하나, 갓 물어 온 가지는 몇 개만 따로 둔다. */
import * as T from "three";
import { FRESH, freshSlot, lodgeScale, slotOf, type LodgeSite, type Slot } from "./lodge.ts";
import { join, propMaterial, stickGeometry, tint } from "./props.ts";

const X = new T.Vector3(1, 0, 0), U = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), P = new T.Vector3(), Z = new T.Vector3();
const rnd = (a: number, b = 0) => { const v = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return v - Math.floor(v); };
const place = (s: Slot, r: number) => M.compose(P.set(s.x * r, s.y * r, s.z * r), Q.setFromUnitVectors(X, U.set(s.ux, s.uy, s.uz).normalize()), Z.setScalar(s.len * r));

/** 뼈대 — 진흙 둔덕 · 문 · 가지 n 개(물에 뜬 집은 통나무 뗏목까지) */
function buildHouse(n: number, site: LodgeSite): T.BufferGeometry {
  const r = site.r * lodgeScale(n), parts: T.BufferGeometry[] = [], door = Math.atan2(site.dz, site.dx), dark = new T.Color(0x17100b), mud = new T.Color(0x4b3a2a), moss = new T.Color(0x566331), c = new T.Color();
  // 진흙은 가지 틈으로만 보인다 — 울퉁불퉁하고 어둡다
  const mound = new T.SphereGeometry(r * 0.86, 34, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), p = mound.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + 0.06 * Math.sin(x * 7 + 1) * Math.cos(z * 6) + 0.05 * Math.sin(y * 13 + x * 9) * Math.sin(z * 15) + 0.03 * Math.sin(x * 31) * Math.sin(y * 27 + z * 29); p.setXYZ(i, x * r * k, y * r * 0.8 * k, z * r * k); }
  mound.computeVertexNormals();
  parts.push(tint(mound, (x, y, z, i) => c.copy(mud).lerp(moss, Math.max(0, y / r) * 0.35 * rnd(i, 2)).multiplyScalar(0.45 + 0.5 * rnd(i)).clone()));
  // 잔가지 — 진흙을 덮는 속 켜. 집이 커질수록 촘촘하다
  const fill = 46 + n;
  for (let i = 0; i < fill; i++) { const s = slotOf(i + 0.37, fill); if (s.x * Math.cos(door) + s.z * Math.sin(door) > 0.78 && s.y < 0.42) continue; const g = stickGeometry(900 + i, 0.02 + 0.016 * rnd(i, 14), 0, false); g.applyMatrix4(place({ ...s, x: s.x * 0.95, y: s.y * 0.95, z: s.z * 0.95, len: 0.5 + 0.55 * rnd(i, 15) }, r)); parts.push(g); }
  // 드나드는 문 — 어두운 굴과 둘레의 굵은 가지 테
  const hole = new T.SphereGeometry(r * 0.32, 14, 10); hole.scale(0.4, 0.95, 1); hole.rotateY(-door); hole.translate(Math.cos(door) * r * 0.86, r * 0.16, Math.sin(door) * r * 0.86); parts.push(tint(hole, () => dark.clone()));
  for (let i = 0; i < 7; i++) { const a = Math.PI * (i / 6), w = Math.cos(a) * r * 0.36, h = Math.sin(a) * r * 0.36 + r * 0.14, g = stickGeometry(300 + i, 0.075); g.scale(r * 0.34, r * 0.34, r * 0.34); g.rotateZ(Math.PI / 2 * (i === 3 ? 0 : 1) * (1 - Math.abs(i - 3) / 9)); g.rotateY(Math.PI / 2 - door); g.translate(Math.cos(door) * r * 0.97 - Math.sin(door) * w, h, Math.sin(door) * r * 0.97 + Math.cos(door) * w); parts.push(g); }
  const from = Math.cos(door), to = Math.sin(door);
  for (let i = 0, k = 0; k < n && i < n * 3; i++) { const s = slotOf(i % n + (i >= n ? 0.5 : 0), n); if (s.x * from + s.z * to > 0.72 && s.y < 0.5) continue; const g = stickGeometry(i + 11, 0.032 + 0.022 * rnd(i, 4)); g.applyMatrix4(place(s, r)); parts.push(g); k++; }
  if (!site.beach) for (let i = -2; i <= 2; i++) { const g = stickGeometry(400 + i, 0.085); g.scale(r * 2.5, r * 2.2, r * 2.2); g.translate(rnd(i, 9) * 0.14 * r, -r * 0.12, i * r * 0.36); parts.push(g); }
  return join(parts);
}

export type Lodge = { root: T.Group; /** 가지 수 · 자리가 바뀌면 다시 짓는다 */ set(site: LodgeSite, sticks: number): void; /** 갓 물어 온 가지들(번호 · 보이는 크기) */ fresh(list: readonly { seed: number; k: number }[]): void; /** 물고 나르는 가지 하나 */ carry(key: number): T.Mesh; drop(key: number): void; slot(seed: number, out: { at: T.Vector3; q: T.Quaternion }): number; dispose(): void };
export function makeLodge(): Lodge {
  const root = new T.Group(), house = new T.Mesh(new T.BufferGeometry(), propMaterial(0.92)), mat = propMaterial(0.8), pile = Array.from({ length: FRESH + 1 }, () => new T.Mesh(new T.BufferGeometry(), mat));
  root.name = "otter-lodge"; root.userData.moving = true; root.add(house, ...pile); for (const m of [house, ...pile]) m.raycast = () => {};
  const twig = new Map<number, T.BufferGeometry>(), carried = new Map<number, T.Mesh>(); let site: LodgeSite | null = null, sticks = -1, key = "";
  const branch = (seed: number) => { const v = Math.abs(Math.round(seed)) % 6; let g = twig.get(v); if (!g) twig.set(v, (g = stickGeometry(700 + v * 13, 0.034, 4))); return g; };
  return {
    root,
    set(s, n) { const k = `${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)},${s.r.toFixed(2)},${n}`; if (k === key) return; key = k; site = s; sticks = n; house.geometry.dispose(); house.geometry = buildHouse(n, s); root.position.set(s.x, s.y, s.z); root.updateMatrixWorld(true); },
    fresh(list) { pile.forEach((m, i) => { const f = list[i]; m.visible = !!f && f.k > 0.02 && !!site; if (!m.visible || !site) return; m.geometry = branch(f.seed); const s = freshSlot(f.seed, site); place(s, site.r * lodgeScale(sticks)); m.matrixAutoUpdate = true; M.decompose(m.position, m.quaternion, m.scale); m.position.multiplyScalar(0.75 + 0.25 * f.k); m.scale.multiplyScalar(0.55 + 0.45 * f.k); }); },
    carry(k) { let m = carried.get(k); if (!m) { m = new T.Mesh(branch(k), mat); m.raycast = () => {}; m.userData.moving = true; carried.set(k, m); root.parent?.add(m); } return m; },
    drop(k) { const m = carried.get(k); if (m) { m.removeFromParent(); carried.delete(k); } },
    slot(seed, out) { if (!site) return 1; const s = freshSlot(seed, site), r = site.r * lodgeScale(sticks); place(s, r).decompose(out.at, out.q, Z); out.at.add(root.position); return s.len * r; },
    dispose() { house.geometry.dispose(); (house.material as T.Material).dispose(); mat.dispose(); for (const g of twig.values()) g.dispose(); for (const m of carried.values()) m.removeFromParent(); root.removeFromParent(); carried.clear(); twig.clear(); },
  };
}
