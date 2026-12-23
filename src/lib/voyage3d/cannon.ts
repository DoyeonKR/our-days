/* Deck gun + cannonballs (2026-12-23). Draw-only: who is hit is rolled once by the shooter (lib/seacannon), hull and sinking live in scene.ts. No sound. */
import * as T from "three";
import { Kit, solid } from "./kit.ts";

const IRON = 0x23262c, BRASS = 0xc9a24a, WOOD = 0x6e4a2c, WOOD2 = 0x4f3420;
/** Where the gun sits on each boat (boat-local metres, +x = bow; y = the deck surface there, measured by casting down onto the hull) and how big it is. */
export const GUN_AT: Record<string, readonly [number, number, number, number]> = {
  raft: [1.25, 0.3, 0, 0.5], rowboat: [1.8, 0.56, 0, 0.46], tongtong: [2.55, 0.97, 0, 0.6], fisher: [3.3, 1.36, 0, 0.75],
  yacht: [4.55, 1.34, 0, 0.75], speed: [3.05, 1.57, 0, 0.62], explorer: [8.45, 3.13, 0, 1.05], cruise: [13.7, 4.53, 0, 1.4],
};
let shared: T.Material | null = null;
const mat = () => (shared ??= solid({ roughness: 0.55, metalness: 0.35 }));

/** Build the gun group. Parts are found again by name (gunOf), so a cloned boat keeps a working gun. far: the lighter build for boats seen from a distance (no rings, fewer sides). */
export function makeGun(key: string, far = false): T.Group | null {
  const at = GUN_AT[key]; if (!at) return null;
  const root = new T.Group(), turn = new T.Group(), barrel = new T.Group(); root.name = "gun"; turn.name = "gun-turn"; barrel.name = "gun-barrel";
  const c = new Kit();
  c.as("wood").box(1.15, 0.14, 0.62, WOOD2, { p: [-0.05, 0.2, 0] });
  for (const z of [-0.27, 0.27]) c.box(1.05, 0.34, 0.09, WOOD, { p: [-0.05, 0.4, z] }).box(0.5, 0.16, 0.09, WOOD, { p: [0.2, 0.62, z] });
  c.as("metal"); for (const x of [-0.42, 0.34]) for (const z of [-0.36, 0.36]) c.cyl(0.17, 0.17, 0.09, far ? 8 : 12, IRON, { p: [x, 0.17, z], r: [Math.PI / 2, 0, 0] });
  const b = new Kit().as("metal");
  const sides = far ? 8 : 14; b.rod([-0.62, 0, 0], [0.95, 0, 0], 0.2, IRON, 0.135, sides).rod([0.95, 0, 0], [1.08, 0, 0], 0.17, IRON, 0.17, sides); if (!far) b.ball(0.11, IRON, { p: [-0.72, 0, 0] }, 10);
  if (!far) for (const x of [-0.5, 0.05, 0.6]) b.ring(0.205 - (x + 0.62) * 0.04, 0.03, BRASS, { p: [x, 0, 0], r: [0, Math.PI / 2, 0] }, 14);
  b.rod([-0.12, 0, -0.34], [-0.12, 0, 0.34], 0.06, IRON, 0.06, 8);
  const cm = c.mesh(mat()), bm = b.mesh(mat()); cm.castShadow = bm.castShadow = true; cm.receiveShadow = true; barrel.position.set(0, 0.72, 0); barrel.rotation.z = 0.16; barrel.add(bm); turn.add(cm, barrel); root.add(turn);
  root.position.set(at[0], at[1], at[2]); root.scale.setScalar(at[3]); root.visible = false; return root;
}

export type Gun = { root: T.Object3D; /** turn toward a boat-local yaw (0 = bow, + = toward +z) */ aim(yaw: number, snap?: boolean): void; kick(): void; step(dt: number): void; muzzle(out: T.Vector3): T.Vector3 };
/** Handle for the gun inside a boat (null when the boat has none). */
export function gunOf(boat: T.Object3D): Gun | null {
  const root = boat.getObjectByName("gun"), turn = root?.getObjectByName("gun-turn"), barrel = root?.getObjectByName("gun-barrel"); if (!root || !turn || !barrel) return null;
  let want = 0, back = 0, idle = 9;
  return {
    root, aim(yaw, snap) { want = yaw; idle = 0; if (snap) turn.rotation.y = -yaw; }, kick() { back = 1; },
    step(dt) { idle += dt; if (idle > 4) want = 0; let d = -want - turn.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); turn.rotation.y += d * (1 - Math.exp(-dt * 9)); back *= Math.exp(-dt * 5); barrel.position.x = -back * 0.34; },
    muzzle(out) { barrel.updateWorldMatrix(true, false); return barrel.localToWorld(out.set(1.1, 0, 0)); },
  };
}

type Ball = { m: T.Mesh; from: T.Vector3; to: T.Vector3; aim: () => { x: number; y: number; z: number } | null; off: { x: number; z: number }; left: number; total: number; high: number; done: (at: T.Vector3) => void };
/** A small pool of cannonballs. Each one flies a fixed time toward wherever its target is drawn on this screen, so it lands at the same instant everywhere. */
export class Shots {
  root = new T.Group(); private spare: T.Mesh[] = []; private live: Ball[] = []; private geo = new T.SphereGeometry(0.34, 12, 8); private skin = new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.45, metalness: 0.6 });
  private still: boolean;
  /** still: reduced motion - nothing is drawn, only the landing is timed */
  constructor(n: number, still = false) { this.still = still; for (let i = 0; i < n; i++) { const m = new T.Mesh(this.geo, this.skin); m.visible = false; m.castShadow = true; this.root.add(m); this.spare.push(m); } }
  fire(from: T.Vector3, aim: Ball["aim"], off: { x: number; z: number }, left: number, total: number, done: Ball["done"]) {
    const m = this.spare.pop() ?? this.live.shift()?.m; if (!m) return; const a = aim(), to = new T.Vector3(a?.x ?? from.x, a?.y ?? 0, a?.z ?? from.z);
    this.live.push({ m, from: from.clone(), to, aim, off, left: Math.max(0.05, left), total, high: Math.min(15, 2.2 + Math.hypot(to.x - from.x, to.z - from.z) * 0.13), done });
  }
  /** trail: called with each flying ball's position (smoke) */
  update(dt: number, trail?: (p: T.Vector3) => void) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]; b.left -= dt; const a = b.aim(); if (a) b.to.set(a.x + b.off.x, a.y, a.z + b.off.z);
      const u = Math.min(1, 1 - b.left / b.total); b.m.position.lerpVectors(b.from, b.to, u); b.m.position.y += 4 * u * (1 - u) * b.high;
      if (b.left <= 0) { b.m.visible = false; this.spare.push(b.m); this.live.splice(i, 1); b.done(b.m.position); continue; }
      b.m.visible = !this.still; if (!this.still) trail?.(b.m.position);
    }
  }
  dispose() { this.geo.dispose(); this.skin.dispose(); }
}
