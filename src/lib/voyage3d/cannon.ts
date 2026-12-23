/* Deck guns + what they shoot (2026-12-23). Draw-only: who is hit is rolled once by the shooter (lib/seacannon), hull and sinking live in scene.ts. No sound.
   Nine kinds (lib/seaguns): each boat carries an empty mount ("gun"), mountGun() puts the model of one kind in it - so a pooled boat can change guns without a rebuild. */
import * as T from "three";
import { Kit, solid } from "./kit.ts";

const IRON = 0x23262c, DARK = 0x2b2f36, STEEL = 0x66707c, BRASS = 0xc9a24a, WOOD = 0x6e4a2c, WOOD2 = 0x4f3420, OLIVE = 0x56663f, RED = 0xb23a2e, WHITE = 0xdfe6ee, NAVY = 0x27364d;
/** Where the gun sits on each boat (boat-local metres, +x = bow; y = the deck surface there, measured by casting down onto the hull) and how big it is. */
export const GUN_AT: Record<string, readonly [number, number, number, number]> = {
  raft: [1.25, 0.3, 0, 0.5], rowboat: [1.8, 0.56, 0, 0.46], tongtong: [2.55, 0.97, 0, 0.6], fisher: [3.3, 1.36, 0, 0.75],
  yacht: [4.55, 1.34, 0, 0.75], speed: [3.05, 1.57, 0, 0.62], explorer: [8.45, 3.13, 0, 1.05], cruise: [13.7, 4.53, 0, 1.4],
};
let shared: T.Material | null = null;
const mat = () => (shared ??= solid({ roughness: 0.55, metalness: 0.35 }));
const glows = new Map<number, T.MeshBasicMaterial>();
const glow = (hex: number) => { let m = glows.get(hex); if (!m) { m = new T.MeshBasicMaterial({ color: hex, toneMapped: false }); glows.set(hex, m); } return m; };

/** The empty mount baked into a boat (boats.ts). far: boats seen from a distance get the lighter gun builds. Hidden until the sea switch turns the cannon on. */
export function gunMount(key: string, far = false): T.Group | null {
  const at = GUN_AT[key]; if (!at) return null;
  const root = new T.Group(); root.name = "gun"; root.userData.far = far; root.position.set(at[0], at[1], at[2]); root.scale.setScalar(at[3]); root.visible = false; return root;
}

const protos = new Map<string, T.Group>();
/** One gun kind in gun-local units (about 1.2 long): "gun-turn" turns toward the target, "gun-barrel" inside it tilts and recoils. far: no rings, fewer sides. Built once per kind, cloned per boat (geometry and materials are shared). */
export function gunModel(kind: string, far = false): T.Group {
  const id = `${kind}|${far ? 1 : 0}`, had = protos.get(id); if (had) return had;
  const turn = new T.Group(), barrel = new T.Group(); turn.name = "gun-turn"; barrel.name = "gun-barrel";
  const c = new Kit(), b = new Kit().as("metal"), n = far ? 8 : 14, w = far ? 8 : 12, lit: T.Mesh[] = [];
  let tilt = 0.16, by = 0.72, mx = 1.1, mz = 0, kick = 0.34;
  /* the old wooden carriage: bed, two cheeks, four wheels */
  const carriage = (bed: number, cheek: number, wheel: number, half = 0.27) => {
    c.as("wood").box(1.15, 0.14, half * 2 + 0.08, bed, { p: [-0.05, 0.2, 0] });
    for (const z of [-half, half]) c.box(1.05, 0.34, 0.09, cheek, { p: [-0.05, 0.4, z] }).box(0.5, 0.16, 0.09, cheek, { p: [0.2, 0.62, z] });
    c.as("metal"); for (const x of [-0.42, 0.34]) for (const z of [-half - 0.09, half + 0.09]) c.cyl(0.17, 0.17, 0.09, w, wheel, { p: [x, 0.17, z], r: [Math.PI / 2, 0, 0] });
  };
  /* a round pedestal with a yoke for the newer guns */
  const turret = (r: number, h: number, tint: number) => {
    c.as("metal").cyl(r * 1.3, r * 1.3, 0.08, far ? 8 : 16, IRON, { p: [0, 0.08, 0] }).cyl(r * 1.15, r, h, far ? 8 : 16, tint, { p: [0, 0.12 + h / 2, 0] });
    for (const z of [-0.33, 0.33]) c.box(0.34, 0.46, 0.07, IRON, { p: [0, 0.12 + h + 0.16, z] });
  };
  const trunnion = (half = 0.34) => b.rod([-0.12, 0, -half], [-0.12, 0, half], 0.06, IRON, 0.06, 8);
  const ring = (x: number, r: number, tint: number, t = 0.03) => { if (!far) b.ring(r, t, tint, { p: [x, 0, 0], r: [0, Math.PI / 2, 0] }, 14); };
  const lamp = (g: T.BufferGeometry, hex: number, x: number) => { const m = new T.Mesh(g, glow(hex)); m.position.x = x; lit.push(m); };
  if (kind === "iron") {
    carriage(IRON, 0x30343c, 0x15171a);
    b.rod([-0.66, 0, 0], [1, 0, 0], 0.23, DARK, 0.15, n).rod([1, 0, 0], [1.16, 0, 0], 0.19, DARK, 0.19, n); if (!far) b.ball(0.13, DARK, { p: [-0.78, 0, 0] }, 10);
    for (const x of [-0.5, -0.1, 0.35, 0.75]) ring(x, 0.24 - (x + 0.66) * 0.047, STEEL, 0.035); trunnion(); mx = 1.18;
  } else if (kind === "brass") {
    carriage(0x3a2616, 0x5a3a20, BRASS);
    b.rod([-0.62, 0, 0], [0.98, 0, 0], 0.2, BRASS, 0.13, n).rod([0.98, 0, 0], [1.14, 0, 0], 0.13, BRASS, 0.2, n); if (!far) b.ball(0.12, BRASS, { p: [-0.72, 0, 0] }, 10);
    for (const x of [-0.45, 0.1, 0.62]) ring(x, 0.205 - (x + 0.62) * 0.044, IRON); trunnion(); mx = 1.16;
  } else if (kind === "twin") {
    carriage(WOOD2, WOOD, IRON, 0.4); c.as("wood").box(0.9, 0.3, 0.08, WOOD, { p: [-0.05, 0.42, 0] });
    for (const z of [-0.19, 0.19]) { b.rod([-0.6, 0, z], [1, 0, z], 0.17, IRON, 0.12, n).rod([1, 0, z], [1.1, 0, z], 0.15, IRON, 0.15, n); if (!far) for (const x of [-0.3, 0.45]) b.ring(0.175 - (x + 0.6) * 0.032, 0.028, BRASS, { p: [x, 0, z], r: [0, Math.PI / 2, 0] }, 12); }
    trunnion(0.46); mx = 1.12; mz = 0.19;
  } else if (kind === "long") {
    carriage(DARK, 0x3a4350, IRON);
    b.rod([-0.7, 0, 0], [0.3, 0, 0], 0.2, IRON, 0.15, n).rod([0.3, 0, 0], [1.78, 0, 0], 0.12, DARK, 0.09, n).rod([1.78, 0, 0], [1.94, 0, 0], 0.14, IRON, 0.14, n);
    ring(0.3, 0.16, BRASS); ring(1.05, 0.115, STEEL, 0.025); if (!far) b.box(0.34, 0.06, 0.06, BRASS, { p: [-0.1, 0.24, 0] }).ball(0.11, IRON, { p: [-0.8, 0, 0] }, 10);
    trunnion(); mx = 1.96; tilt = 0.12;
  } else if (kind === "rocket") {
    turret(0.26, 0.3, OLIVE); by = 0.84; tilt = 0.3; kick = 0.1; mx = 0.78;
    b.box(1.2, 0.5, 0.56, OLIVE, { p: [0.1, 0, 0] }).box(0.06, 0.44, 0.5, IRON, { p: [-0.52, 0, 0] });
    for (const y of [-0.12, 0.12]) for (const z of [-0.14, 0.14]) b.rod([0.69, y, z], [0.74, y, z], 0.1, IRON, 0.1, far ? 6 : 10);
    if (!far) b.box(0.09, 0.52, 0.58, RED, { p: [0.4, 0, 0] }).box(0.5, 0.05, 0.3, IRON, { p: [0, 0.27, 0] });
  } else if (kind === "mortar") {
    c.as("metal").cyl(0.52, 0.52, 0.08, far ? 8 : 16, IRON, { p: [0, 0.1, 0] }).rod([0.52, 0.12, -0.3], [0.4, 0.86, -0.06], 0.035, STEEL, 0.035, 6).rod([0.52, 0.12, 0.3], [0.4, 0.86, 0.06], 0.035, STEEL, 0.035, 6);
    by = 0.3; tilt = 1; kick = 0.2; mx = 1.06;
    b.rod([-0.08, 0, 0], [0.95, 0, 0], 0.2, 0x3a4038, 0.19, n).rod([0.95, 0, 0], [1.03, 0, 0], 0.23, IRON, 0.23, n).ball(0.2, IRON, { p: [-0.08, 0, 0] }, far ? 6 : 10);
    ring(0.5, 0.2, STEEL, 0.035);
  } else if (kind === "rail") {
    turret(0.3, 0.26, NAVY); by = 0.78; tilt = 0.06; kick = 0.16; mx = 1.56;
    b.box(0.7, 0.36, 0.48, 0x2f3f5a, { p: [-0.25, 0, 0] }).box(1.3, 0.05, 0.2, IRON, { p: [0.6, -0.1, 0] });
    for (const z of [-0.13, 0.13]) b.box(1.6, 0.13, 0.07, STEEL, { p: [0.72, 0, z] });
    for (const x of far ? [0.6] : [0.3, 0.72, 1.14]) lamp(new T.TorusGeometry(0.2, 0.035, 6, far ? 8 : 16).rotateY(Math.PI / 2), 0x6fe8ff, x);
  } else if (kind === "laser") {
    turret(0.3, 0.24, WHITE); by = 0.76; tilt = 0.05; kick = 0; mx = 1.24;
    b.box(0.9, 0.42, 0.48, WHITE, { p: [-0.12, 0, 0] }).box(0.5, 0.1, 0.52, NAVY, { p: [-0.12, 0.24, 0] }).rod([0.33, 0, 0], [1.05, 0, 0], 0.15, 0xb9c4d0, 0.12, n).rod([1.05, 0, 0], [1.2, 0, 0], 0.17, IRON, 0.17, n);
    if (!far) for (const z of [-0.27, 0.27]) b.box(0.6, 0.3, 0.03, NAVY, { p: [-0.2, 0, z] });
    lamp(new T.CylinderGeometry(0.13, 0.13, 0.03, far ? 8 : 14).rotateZ(Math.PI / 2), 0xff4d7a, 1.21); if (!far) lamp(new T.TorusGeometry(0.16, 0.028, 6, 16).rotateY(Math.PI / 2), 0xff4d7a, 0.68);
  } else {
    carriage(WOOD2, WOOD, IRON);
    b.rod([-0.62, 0, 0], [0.95, 0, 0], 0.2, IRON, 0.135, n).rod([0.95, 0, 0], [1.08, 0, 0], 0.17, IRON, 0.17, n); if (!far) b.ball(0.11, IRON, { p: [-0.72, 0, 0] }, 10);
    for (const x of [-0.5, 0.05, 0.6]) ring(x, 0.205 - (x + 0.62) * 0.04, BRASS); trunnion();
  }
  const cm = c.mesh(mat()), bm = b.mesh(mat()); cm.castShadow = bm.castShadow = !far; cm.receiveShadow = true;
  barrel.position.set(0, by, 0); barrel.rotation.z = tilt; barrel.add(bm, ...lit); turn.add(cm, barrel); turn.userData = { mx, mz, kick };
  protos.set(id, turn); return turn;
}

export type Gun = { root: T.Object3D; kind: string; /** turn toward a boat-local yaw (0 = bow, + = toward +z) */ aim(yaw: number, snap?: boolean): void; kick(): void; step(dt: number): void; /** side: -1 / 1 = the left / right barrel of a twin gun */ muzzle(out: T.Vector3, side?: number): T.Vector3 };
/** Put this kind of gun on the boat's mount (swapping the model only when the kind changed) and return a handle to it. null when the boat has no mount. */
export function mountGun(boat: T.Object3D, kind: string): Gun | null {
  const root = boat.getObjectByName("gun"); if (!root) return null;
  if (root.userData.kind !== kind) { for (const ch of [...root.children]) root.remove(ch); root.add(gunModel(kind, !!root.userData.far).clone(true)); root.userData.kind = kind; }
  const turn = root.getObjectByName("gun-turn"), barrel = turn?.getObjectByName("gun-barrel"); if (!turn || !barrel) return null;
  const u = turn.userData as { mx: number; mz: number; kick: number }; let want = 0, back = 0, idle = 9;
  return {
    root, kind, aim(yaw, snap) { want = yaw; idle = 0; if (snap) turn.rotation.y = -yaw; }, kick() { back = 1; },
    step(dt) { idle += dt; if (idle > 4) want = 0; let d = -want - turn.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); turn.rotation.y += d * (1 - Math.exp(-dt * 9)); back *= Math.exp(-dt * 5); barrel.position.x = -back * u.kick; },
    muzzle(out, side = 0) { barrel.updateWorldMatrix(true, false); return barrel.localToWorld(out.set(u.mx, 0, u.mz * side)); },
  };
}

type Aim = () => { x: number; y: number; z: number } | null;
/** How each projectile looks: size, how high it arcs (x the ball's arc), how stretched along its path, which skin (0 iron, 1 rocket, 2 bolt). */
const LOOKS: Record<string, { s: number; arc: number; len: number; skin: number }> = {
  ball: { s: 1, arc: 1, len: 1, skin: 0 }, twin: { s: 0.82, arc: 1, len: 1, skin: 0 }, shell: { s: 1.55, arc: 1.9, len: 1, skin: 0 }, rocket: { s: 0.7, arc: 0.28, len: 3.4, skin: 1 }, bolt: { s: 0.55, arc: 0.03, len: 8, skin: 2 },
};
type Ball = { m: T.Mesh; from: T.Vector3; to: T.Vector3; aim: Aim; off: { x: number; z: number }; left: number; total: number; high: number; look: string; done: (at: T.Vector3) => void };
/** A small pool of projectiles. Each one flies a fixed time toward wherever its target is drawn on this screen, so it lands at the same instant everywhere. */
export class Shots {
  root = new T.Group(); private spare: T.Mesh[] = []; private live: Ball[] = []; private geo = new T.SphereGeometry(0.34, 12, 8); private ahead = new T.Vector3();
  private skins: T.Material[] = [new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.45, metalness: 0.6 }), new T.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.5, metalness: 0.3, emissive: 0x552200 }), new T.MeshBasicMaterial({ color: 0x9ff2ff, toneMapped: false })];
  private still: boolean;
  /** still: reduced motion - nothing is drawn, only the landing is timed */
  constructor(n: number, still = false) { this.still = still; for (let i = 0; i < n; i++) { const m = new T.Mesh(this.geo, this.skins[0]); m.visible = false; m.castShadow = true; this.root.add(m); this.spare.push(m); } }
  fire(from: T.Vector3, aim: Aim, off: { x: number; z: number }, left: number, total: number, done: Ball["done"], look = "ball") {
    const m = this.spare.pop() ?? this.live.shift()?.m; if (!m) return; const a = aim(), to = new T.Vector3(a?.x ?? from.x, a?.y ?? 0, a?.z ?? from.z), L = LOOKS[look] ?? LOOKS.ball;
    m.material = this.skins[L.skin]; m.scale.set(L.s, L.s, L.s * L.len); m.rotation.set(0, 0, 0); m.castShadow = L.skin !== 2;
    this.live.push({ m, from: from.clone(), to, aim, off, left: Math.max(0.05, left), total: Math.max(0.05, total), high: Math.min(15, 2.2 + Math.hypot(to.x - from.x, to.z - from.z) * 0.13) * L.arc, look: LOOKS[look] ? look : "ball", done });
  }
  private at(b: Ball, u: number, out: T.Vector3) { out.lerpVectors(b.from, b.to, u); out.y += 4 * u * (1 - u) * b.high; return out; }
  /** trail: called with each flying projectile's position and look (smoke) */
  update(dt: number, trail?: (p: T.Vector3, look: string) => void) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]; b.left -= dt; const a = b.aim(); if (a) b.to.set(a.x + b.off.x, a.y, a.z + b.off.z);
      const u = Math.min(1, 1 - b.left / b.total); this.at(b, u, b.m.position);
      if (b.left <= 0) { b.m.visible = false; this.spare.push(b.m); this.live.splice(i, 1); b.done(b.m.position); continue; }
      if (LOOKS[b.look].len > 1) b.m.lookAt(this.at(b, Math.min(1, u + 0.03), this.ahead));
      b.m.visible = !this.still; if (!this.still) trail?.(b.m.position, b.look);
    }
  }
  dispose() { this.geo.dispose(); for (const s of this.skins) s.dispose(); }
}

type Ray = { core: T.Mesh; halo: T.Mesh; from: (out: T.Vector3) => T.Vector3; aim: Aim; off: { x: number; z: number }; left: number; total: number };
/** Laser beams: a bright line from a muzzle to wherever its target is drawn right now, gone in a third of a second. It arrives at once, so there is nothing to time. */
export class Beams {
  root = new T.Group(); private spare: Ray[] = []; private live: Ray[] = []; private a = new T.Vector3(); private b = new T.Vector3();
  private geo = new T.CylinderGeometry(1, 1, 1, 8, 1, true).rotateX(Math.PI / 2);
  private mats = [new T.MeshBasicMaterial({ color: 0xfff2f6, toneMapped: false }), new T.MeshBasicMaterial({ color: 0xff2f6a, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })];
  private still: boolean;
  /** still: reduced motion - no beam is drawn */
  constructor(n: number, still = false) { this.still = still; for (let i = 0; i < n; i++) { const core = new T.Mesh(this.geo, this.mats[0]), halo = new T.Mesh(this.geo, this.mats[1]); core.visible = halo.visible = false; core.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; this.root.add(core, halo); this.spare.push({ core, halo, from: (o) => o, aim: () => null, off: { x: 0, z: 0 }, left: 0, total: 1 }); } }
  fire(from: Ray["from"], aim: Aim, off: { x: number; z: number }, life = 0.34) {
    if (this.still) return; const r = this.spare.pop() ?? this.live.shift(); if (!r) return;
    r.from = from; r.aim = aim; r.off = off; r.left = r.total = life; this.live.push(r); this.place(r);
  }
  private place(r: Ray) {
    const a = r.from(this.a), p = r.aim(); if (!p) { r.left = 0; return; } const b = this.b.set(p.x + r.off.x, r.off.x || r.off.z ? 0.2 : p.y, p.z + r.off.z), len = a.distanceTo(b), u = 1 - r.left / r.total;
    const w = (u < 0.18 ? 0.5 + u * 5 : 1.4 * (1 - u) + 0.05) * 0.16;
    for (const [m, k] of [[r.core, 1], [r.halo, 3.2]] as const) { m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); m.scale.set(w * k, w * k, len); m.visible = true; }
  }
  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) { const r = this.live[i]; r.left -= dt; if (r.left > 0) this.place(r); if (r.left <= 0) { r.core.visible = r.halo.visible = false; this.spare.push(r); this.live.splice(i, 1); } }
  }
  dispose() { this.geo.dispose(); for (const m of this.mats) m.dispose(); }
}
