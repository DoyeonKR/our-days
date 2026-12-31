/* Deck guns + what they shoot (2026-12-23). Draw-only: who is hit is rolled once by the shooter (lib/seacannon), hull and sinking live in scene.ts. No sound.
   Nine kinds (lib/seaguns): each boat carries an empty mount ("gun"), mountGun() puts the model of one kind in it - so a pooled boat can change guns without a rebuild. */
import * as T from "three";
import { Kit, solid, type Tint } from "./kit.ts";
import { dress, lit } from "./matter.ts";

const IRON = 0x23262c, DARK = 0x2b2f36, STEEL = 0x66707c, BRASS = 0xc9a24a, WOOD = 0x6e4a2c, WOOD2 = 0x4f3420, OAK = 0x8a6238, OCHRE = 0x8a3226, SLATE = 0x3a4350, OLIVE = 0x56663f, RED = 0xb23a2e, WHITE = 0xdfe6ee, NAVY = 0x27364d, COPPER = 0xb5713a, BLACK = 0x070708;
/** Where the gun sits on each boat (boat-local metres, +x = bow; y = the deck surface there, measured by casting down onto the hull) and how big it is. */
export const GUN_AT: Record<string, readonly [number, number, number, number]> = {
  raft: [1.25, 0.3, 0, 0.5], rowboat: [1.8, 0.56, 0, 0.46], tongtong: [2.55, 0.97, 0, 0.6], fisher: [3.3, 1.36, 0, 0.75],
  yacht: [4.55, 1.34, 0, 0.75], speed: [3.05, 1.57, 0, 0.62], explorer: [8.45, 3.13, 0, 1.05], cruise: [13.7, 4.53, 0, 1.4],
  duck: [1.3, 0.86, 0.66, 0.36], rib: [1.95, 0.47, 0, 0.5], catamaran: [3.75, 1.43, 0, 0.75], galleon: [8.1, 2.5, 1.15, 0.95], turtle: [6.2, 5.6, 0, 1],
  snowman: [0.35, 0.8, 0.95, 0.36], giftboat: [2.45, 0.7, 0, 0.5], ginger: [3.25, 0.97, 0, 0.62], sleigh: [4.2, 0.87, 0.06, 0.45], treeship: [5.35, 1.65, 0.75, 0.8], market: [10, 2.4, 0, 1.05],
};
let shared: T.MeshStandardMaterial | null = null;
/* the same dressed surface as the boats (wood grain, worn metal, glossy paint, sea haze) - one program for every gun */
const mat = () => (shared ??= dress(solid({ emissive: 0xffc98a, emissiveIntensity: 0 }), "gun", lit(0)));
/** Night: the boat's lamps light its gun as they light its hull (boats.setNight uses the same share). */
export function gunNight(n: number) { if (shared) shared.emissiveIntensity = n * 0.17; }
const glows = new Map<number, T.MeshBasicMaterial>();
const glow = (hex: number) => { let m = glows.get(hex); if (!m) { m = new T.MeshBasicMaterial({ color: hex, toneMapped: false }); glows.set(hex, m); } return m; };

/** The empty mount baked into a boat (boats.ts). far: boats seen from a distance get the lighter gun builds. Hidden until the sea switch turns the cannon on. */
export function gunMount(key: string, far = false): T.Group | null {
  const at = GUN_AT[key]; if (!at) return null;
  const root = new T.Group(); root.name = "gun"; root.userData.far = far; root.position.set(at[0], at[1], at[2]); root.scale.setScalar(at[3]); root.visible = false; return root;
}

const protos = new Map<string, T.Group>();
/** One gun kind in gun-local units (about 1.2 long): "gun-turn" turns toward the target, "gun-barrel" inside it tilts and recoils. far: no small fittings, fewer sides. Built once per kind, cloned per boat (geometry and materials are shared - the meshes are marked glbShared so a boat swap does not dispose them). */
export function gunModel(kind: string, far = false): T.Group {
  const id = `${kind}|${far ? 1 : 0}`, had = protos.get(id); if (had) return had;
  const turn = new T.Group(), barrel = new T.Group(); turn.name = "gun-turn"; barrel.name = "gun-barrel";
  const c = new Kit(), b = new Kit(), n = far ? 8 : 16, w = far ? 8 : 14, lit: T.Mesh[] = [], Q = Math.PI / 2;
  let tilt = 0.16, by = 0.72, mx = 1.1, mz = 0, kick = 0.34;
  /* a block with softened edges up close, a plain box from afar */
  const blk = (k: Kit, x: number, y: number, z: number, tint: Tint, p: readonly [number, number, number], bev = 0.018) => (far ? k.box(x, y, z, tint, { p }) : k.slab(x, y, z, bev, tint, { p }));
  /* a turned shape: [x, radius] pairs spun around the x axis. bore: everything inside that radius ahead of x = from is painted black (the mouth) */
  const tube = (k: Kit, prof: readonly (readonly [number, number])[], tint: number, z = 0, bore = 0, from = 0) =>
    k.lathe(prof.map(([x, r]) => [r, x] as const), n, bore ? (p) => (p.x > from && Math.hypot(p.y, p.z - z) < bore * 1.04 ? BLACK : tint) : tint, { p: [0, 0, z], r: [0, 0, -Q] });
  /* a cast gun barrel from breech x0 to muzzle x1: cascabel knob, base ring, raised bands of the same metal, a swelling muzzle with a black bore. hoops: thin bands of another metal at u = 0..1 */
  const cast = (x0: number, x1: number, rb: number, rm: number, tint: number, o: { z?: number; bands?: readonly number[]; hoops?: readonly (readonly [number, number])[]; bore?: number } = {}) => {
    const L = x1 - x0, z = o.z ?? 0, bore = o.bore ?? rm * 0.62, k = rb * 0.42;
    const P: [number, number][] = [[x0 - k * 1.9, 0], [x0 - k * 1.75, k * 0.6], [x0 - k * 1.3, k], [x0 - k * 0.8, k], [x0 - k * 0.45, k * 0.55], [x0 - 0.02, k * 0.55], [x0, rb * 1.08], [x0 + L * 0.04, rb * 1.12], [x0 + L * 0.055, rb]];
    if (!far) for (const u of o.bands ?? []) { const r = rb + (rm - rb) * u, x = x0 + L * u; P.push([x - 0.012, r], [x, r + 0.013], [x + 0.03, r + 0.013], [x + 0.042, r * 0.99]); }
    P.push([x1 - L * 0.1, rm], [x1 - L * 0.045, rm * 1.2], [x1 - 0.015, rm * 1.3], [x1, rm * 1.2], [x1, bore], [x1 - 0.14, bore], [x1 - 0.14, 0]);
    tube(b, P, tint, z, bore, x1 - 0.2);
    if (far) return;
    for (const [u, h] of o.hoops ?? []) { const r = rb + (rm - rb) * u + 0.012; b.cyl(r, r, 0.035, n, h, { p: [x0 + L * u, 0, z], r: [0, 0, Q] }); }
    b.cyl(0.017, 0.017, 0.02, 6, BLACK, { p: [x0 + L * 0.1, rb + 0.003, z] }); /* the touch hole */
  };
  /* the old truck carriage: plank bed, stepped cheeks, a transom, a quoin under the breech, two axles with four trucks. mw: iron trucks, paint: a painted carriage */
  const carriage = (bed: number, cheek: number, wheel: number, half = 0.27, o: { fit?: number; paint?: boolean; mw?: boolean; hub?: number } = {}) => {
    const fit = o.fit ?? IRON, body = o.paint ? "paint" : "wood";
    c.as(body); blk(c, 1.2, 0.11, half * 2 + 0.1, bed, [-0.1, 0.225, 0]);
    for (const z of [-half, half]) { blk(c, 0.62, 0.41, 0.085, cheek, [0.1, 0.475, z]); blk(c, 0.3, 0.28, 0.085, cheek, [-0.34, 0.41, z]); blk(c, 0.22, 0.17, 0.085, cheek, [-0.58, 0.355, z]); }
    c.box(0.09, 0.26, half * 2 - 0.08, cheek, { p: [0.34, 0.42, 0] }).box(0.3, 0.07, 0.16, bed, { p: [-0.5, 0.32, 0], r: [0, 0, 0.1] });
    for (const x of [-0.47, 0.3]) {
      c.as("metal").rod([x, 0.17, -half - 0.15], [x, 0.17, half + 0.15], 0.04, fit, 0.04, 6);
      for (const z of [-half - 0.1, half + 0.1]) {
        c.as(o.mw ? "metal" : "wood").cyl(0.17, 0.17, 0.085, w, wheel, { p: [x, 0.17, z], r: [Q, 0, 0] });
        if (!far) c.as("metal").cyl(0.176, 0.176, 0.028, w, fit, { p: [x, 0.17, z], r: [Q, 0, 0] }).cyl(0.055, 0.055, 0.11, 8, o.hub ?? fit, { p: [x, 0.17, z], r: [Q, 0, 0] });
      }
    }
    if (far) return;
    c.as("metal");
    for (const z of [-half, half]) {
      const s = Math.sign(z);
      c.ring(0.075, 0.017, fit, { p: [-0.12, 0.695, z] }, 8, Math.PI); /* the cap square over the trunnion */
      c.ring(0.04, 0.011, fit, { p: [0.22, 0.42, z + s * 0.05] }, 8).ring(0.04, 0.011, fit, { p: [-0.36, 0.4, z + s * 0.05] }, 8);
      for (const [x, y] of [[0.34, 0.6], [-0.1, 0.34], [-0.26, 0.5], [-0.56, 0.4]]) c.cyl(0.016, 0.016, 0.014, 6, fit, { p: [x, y, z + s * 0.045], r: [Q, 0, 0] });
    }
  };
  /* a round pedestal with a bolted flange and a yoke for the newer guns (set by before calling: the yoke reaches the pivot) */
  const turret = (r: number, h: number, tint: number, arm = 0.33) => {
    const top = 0.13 + h, t16 = far ? 8 : 18, up = by - top + 0.14;
    c.as("metal").lathe([[0, 0.03], [r * 1.5, 0.03], [r * 1.5, 0.09], [r * 1.22, 0.12]], t16, IRON);
    c.as("paint").lathe([[r * 1.22, 0.12], [r * 1.12, 0.12 + h * 0.25], [r, top - 0.03], [r * 0.96, top], [0, top]], t16, tint);
    c.as("metal").box(0.3, 0.06, arm * 2 + 0.07, IRON, { p: [0, top + 0.01, 0] });
    for (const z of [-arm, arm]) { blk(c, 0.3, up, 0.07, IRON, [0, top + up / 2 - 0.02, z]); c.cyl(0.085, 0.085, 0.09, far ? 6 : 10, STEEL, { p: [0, by, z], r: [Q, 0, 0] }); }
    if (!far) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.39; c.cyl(0.022, 0.022, 0.03, 6, STEEL, { p: [Math.cos(a) * r * 1.36, 0.1, Math.sin(a) * r * 1.36] }); }
  };
  const trunnion = (half = 0.34, tint = IRON) => b.as("metal").rod([-0.12, 0, -half], [-0.12, 0, half], 0.06, tint, 0.06, 8);
  const lamp = (g: T.BufferGeometry, hex: number, x: number, y = 0, z = 0) => { const m = new T.Mesh(g, glow(hex)); m.position.set(x, y, z); lit.push(m); };
  b.as("metal");
  if (kind === "iron") { /* a heavy black gun on a dark, iron-strapped carriage with iron trucks */
    carriage(0x33271d, 0x45331f, 0x1b1d21, 0.27, { mw: true });
    if (!far) for (const z of [-0.27, 0.27]) for (const x of [-0.02, 0.26]) c.as("metal").box(0.045, 0.43, 0.097, IRON, { p: [x, 0.475, z] });
    cast(-0.66, 1.16, 0.23, 0.15, DARK, { bands: [0.22, 0.45, 0.68], hoops: [[0.13, STEEL], [0.34, STEEL], [0.57, STEEL], [0.8, STEEL]] }); trunnion(); mx = 1.18;
  } else if (kind === "brass") { /* a polished bronze gun with lifting dolphins on a red-painted carriage */
    carriage(0x5a2219, OCHRE, WOOD2, 0.27, { paint: true, hub: BRASS });
    b.as("paint"); /* polished: the glossy coat mirrors the sky */ cast(-0.62, 1.14, 0.2, 0.13, 0xd8a838, { bands: [0.26, 0.5, 0.76], hoops: [[0.14, 0x9a7426], [0.9, 0x9a7426]] }); trunnion(0.34, BRASS); mx = 1.16; b.as("paint");
    if (!far) for (const z of [-0.055, 0.055]) b.ring(0.06, 0.015, BRASS, { p: [0.02, 0.17, z] }, 8, Math.PI);
  } else if (kind === "twin") { /* two barrels side by side on one wide carriage */
    carriage(WOOD2, WOOD, WOOD2, 0.4); c.as("wood"); blk(c, 0.9, 0.3, 0.08, WOOD, [-0.05, 0.42, 0]);
    for (const z of [-0.19, 0.19]) cast(-0.6, 1.1, 0.17, 0.12, IRON, { z, bands: [0.42], hoops: [[0.2, BRASS], [0.64, BRASS]] });
    trunnion(0.46); mx = 1.12; mz = 0.19;
  } else if (kind === "long") { /* a long nine: a slender barrel with sights on a slate-painted carriage */
    carriage(0x2c3440, SLATE, IRON, 0.27, { paint: true, mw: true });
    cast(-0.7, 1.94, 0.2, 0.1, DARK, { bands: [0.16, 0.3, 0.5, 0.72], hoops: [[0.23, BRASS], [0.9, BRASS]], bore: 0.06 }); trunnion(); mx = 1.96; tilt = 0.12;
    if (!far) b.box(0.02, 0.06, 0.012, BRASS, { p: [1.86, 0.15, 0] }).box(0.05, 0.06, 0.09, BRASS, { p: [-0.58, 0.24, 0] });
  } else if (kind === "rocket") { /* a six-tube pod on a pedestal */
    by = 0.84; tilt = 0.3; kick = 0.1; mx = 0.78; turret(0.26, 0.3, OLIVE);
    b.as("paint"); blk(b, 1.2, 0.5, 0.56, OLIVE, [0.1, 0, 0], 0.03);
    b.as("metal").box(0.05, 0.46, 0.52, IRON, { p: [0.715, 0, 0] }).box(0.06, 0.44, 0.5, IRON, { p: [-0.52, 0, 0] });
    for (const y of [-0.12, 0.12]) for (const z of [-0.17, 0, 0.17]) { b.cyl(0.075, 0.075, 0.06, far ? 6 : 10, STEEL, { p: [0.745, y, z], r: [0, 0, Q] }); if (!far) b.cyl(0.055, 0.055, 0.062, 8, BLACK, { p: [0.747, y, z], r: [0, 0, Q] }).cyl(0.05, 0.065, 0.05, 8, BLACK, { p: [-0.565, y, z], r: [0, 0, Q] }); }
    if (!far) {
      b.as("paint").box(0.09, 0.515, 0.575, RED, { p: [0.4, 0, 0] }); for (const x of [-0.32, -0.06]) b.box(0.03, 0.52, 0.58, 0x47552f, { p: [x, 0, 0] });
      b.as("metal").box(0.5, 0.04, 0.26, IRON, { p: [0, 0.27, 0] }).box(0.18, 0.09, 0.09, DARK, { p: [-0.12, 0.335, 0.17] }).rod([-0.3, 0.29, -0.2], [0.3, 0.29, -0.2], 0.018, STEEL, 0.018, 6);
      lamp(new T.CircleGeometry(0.03, 8).rotateY(Q), 0x8fe0ff, -0.028, 0.335, 0.17);
    }
  } else if (kind === "mortar") { /* a fat tube on a ribbed base plate, held up by a braced bipod */
    by = 0.3; tilt = 1; kick = 0.2; mx = 1.06;
    c.as("metal").lathe([[0, 0.03], [0.56, 0.03], [0.56, 0.07], [0.5, 0.11], [0.2, 0.13], [0, 0.13]], far ? 8 : 18, IRON);
    for (const z of [-1, 1]) { c.rod([0.62, 0.06, z * 0.36], [0.36, 0.82, z * 0.2], 0.03, STEEL, 0.03, 6); if (!far) c.cyl(0.075, 0.075, 0.03, 8, IRON, { p: [0.62, 0.045, z * 0.36] }); }
    if (!far) {
      c.rod([0.497, 0.42, -0.284], [0.497, 0.42, 0.284], 0.018, STEEL, 0.018, 6).rod([0.497, 0.42, 0], [0.3, 0.63, 0], 0.022, DARK, 0.022, 6).rod([0.497, 0.42, 0.06], [0.497, 0.42, 0.16], 0.035, BRASS, 0.035, 8);
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.52; c.box(0.3, 0.035, 0.03, DARK, { p: [Math.cos(a) * 0.36, 0.118, Math.sin(a) * 0.36], r: [0, -a, 0] }); }
    }
    tube(b, [[-0.2, 0], [-0.17, 0.12], [-0.08, 0.19], [0, 0.2], [0.9, 0.19], [0.91, 0.225], [1.02, 0.225], [1.03, 0.2], [1.03, 0.15], [0.85, 0.15], [0.85, 0]], 0x3a4038, 0, 0.15, 0.8);
    b.cyl(0.208, 0.208, 0.06, n, STEEL, { p: [0.62, 0, 0], r: [0, 0, Q] });
    if (!far) b.cyl(0.198, 0.198, 0.03, n, 0xc9a93a, { p: [0.3, 0, 0], r: [0, 0, Q] }).box(0.06, 0.1, 0.05, DARK, { p: [0.62, 0.08, 0.24] }).box(0.12, 0.03, 0.03, STEEL, { p: [0.62, 0, 0.21] });
  } else if (kind === "rail") { /* two long rails with copper faces out of a finned capacitor housing */
    by = 0.78; tilt = 0.06; kick = 0.16; mx = 1.56; turret(0.3, 0.26, NAVY);
    b.as("paint"); blk(b, 0.72, 0.38, 0.5, 0x2f3f5a, [-0.25, 0, 0], 0.03);
    b.as("metal"); for (const z of [-0.13, 0.13]) blk(b, 1.62, 0.13, 0.07, STEEL, [0.72, 0, z], 0.012);
    b.box(1.3, 0.04, 0.2, IRON, { p: [0.6, -0.09, 0] });
    if (!far) {
      for (const z of [-0.092, 0.092]) b.box(1.5, 0.07, 0.012, COPPER, { p: [0.74, 0, z] });
      for (const x of [0.51, 0.93, 1.35]) for (const y of [-0.085, 0.085]) b.box(0.05, 0.035, 0.36, DARK, { p: [x, y, 0] });
      for (const z of [-0.13, 0.13]) b.box(0.07, 0.16, 0.09, IRON, { p: [1.52, 0, z] }).rod([0.08, 0.13, z * 1.5], [0.3, 0.06, z * 1.3], 0.02, BLACK, 0.02, 6);
      b.box(0.04, 0.3, 0.42, IRON, { p: [-0.63, 0, 0] }); b.as("paint"); for (let i = 0; i < 5; i++) b.box(0.52, 0.06, 0.03, 0x24324a, { p: [-0.25, 0.215, -0.16 + i * 0.08] });
      lamp(new T.BoxGeometry(0.012, 0.05, 0.22), 0x6fe8ff, -0.618, 0.05, 0);
    }
    for (const x of far ? [0.6] : [0.3, 0.72, 1.14]) lamp(new T.TorusGeometry(0.175, far ? 0.03 : 0.016, 6, far ? 8 : 18).rotateY(Q), 0x6fe8ff, x);
  } else if (kind === "laser") { /* a white housing with radiator fins and a hooded emitter */
    by = 0.76; tilt = 0.05; kick = 0; mx = 1.24; turret(0.3, 0.24, WHITE);
    b.as("paint"); blk(b, 0.9, 0.42, 0.48, WHITE, [-0.12, 0, 0], 0.04); blk(b, 0.5, 0.08, 0.5, NAVY, [-0.12, 0.235, 0], 0.02);
    b.as("metal"); tube(b, [[0.3, 0], [0.3, 0.17], [0.42, 0.17], [0.44, 0.14], [0.6, 0.135], [0.62, 0.155], [0.7, 0.155], [0.72, 0.125], [1, 0.12], [1.02, 0.17], [1.2, 0.18], [1.2, 0.14], [1.12, 0.14], [1.12, 0]], 0xb9c4d0, 0, 0.14, 1.05);
    if (!far) {
      b.as("paint"); for (const z of [-0.25, 0.25]) for (let i = 0; i < 5; i++) b.box(0.035, 0.3, 0.035, NAVY, { p: [-0.42 + i * 0.13, 0, z] });
      b.as("metal").cyl(0.04, 0.04, 0.32, 8, DARK, { p: [0, 0.315, 0.13], r: [0, 0, Q] }).box(0.05, 0.26, 0.3, DARK, { p: [-0.59, 0, 0] }).rod([-0.6, -0.08, 0.1], [-0.36, -0.34, 0.06], 0.022, BLACK, 0.022, 6);
      lamp(new T.TorusGeometry(0.162, 0.012, 6, 18).rotateY(Q), 0xff4d7a, 0.66); lamp(new T.CircleGeometry(0.03, 8).rotateY(Q), 0xff4d7a, 0.162, 0.315, 0.13);
    }
    lamp(new T.CircleGeometry(0.138, far ? 8 : 16).rotateY(Q), 0xff4d7a, 1.13);
  } else { /* the first gun: a plain iron barrel on a raw oak carriage with wooden trucks */
    carriage(WOOD, OAK, WOOD2, 0.27);
    cast(-0.62, 1.08, 0.2, 0.13, IRON, { bands: [0.5], hoops: [[0.14, BRASS], [0.36, BRASS], [0.72, BRASS]] }); trunnion();
  }
  const cm = c.mesh(mat()), bm = b.mesh(mat()); cm.castShadow = bm.castShadow = !far; cm.receiveShadow = bm.receiveShadow = true;
  for (const m of [cm, bm, ...lit]) m.userData.glbShared = true;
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
/** How each projectile looks: size, how high it arcs (x the ball's arc), how stretched along its path, which skin (0 iron, 1 painted, 2 bolt), which shape (0 ball, 1 rocket, 2 mortar bomb) and whether it points along its path. */
const LOOKS: Record<string, { s: number; arc: number; len: number; skin: number; geo: number; turn: boolean }> = {
  ball: { s: 0.66, arc: 1, len: 1, skin: 0, geo: 0, turn: false }, twin: { s: 0.56, arc: 1, len: 1, skin: 0, geo: 0, turn: false }, shell: { s: 1.15, arc: 1.9, len: 1, skin: 1, geo: 2, turn: true },
  rocket: { s: 1.05, arc: 0.28, len: 1, skin: 1, geo: 1, turn: true }, bolt: { s: 0.55, arc: 0.03, len: 8, skin: 2, geo: 0, turn: true },
};
/* both point along +z (lookAt turns +z toward where they fly) */
function rocketGeo() {
  const k = new Kit(), X = Math.PI / 2; k.as("paint").cyl(0.13, 0.13, 1.1, 10, WHITE, { r: [X, 0, 0] }).cyl(0.132, 0.132, 0.14, 10, RED, { p: [0, 0, 0.3], r: [X, 0, 0] }).cone(0.13, 0.36, 10, RED, { p: [0, 0, 0.73], r: [X, 0, 0] });
  k.as("metal").cyl(0.1, 0.075, 0.12, 8, IRON, { p: [0, 0, -0.6], r: [X, 0, 0] }); for (let i = 0; i < 4; i++) k.box(0.34, 0.02, 0.3, OLIVE, { p: [0, 0, -0.42], r: [0, 0, i * Math.PI / 4] });
  return k.build();
}
function bombGeo() {
  const k = new Kit(), X = Math.PI / 2; k.as("paint").lathe([[0, 0.42], [0.09, 0.4], [0.2, 0.28], [0.25, 0.1], [0.25, -0.06], [0.2, -0.24], [0.09, -0.4], [0.06, -0.62], [0, -0.62]], 10, (p) => (p.z > 0.3 ? BRASS : Math.abs(p.z - 0.02) < 0.05 ? 0xc9a93a : 0x3a4038), { r: [X, 0, 0] });
  k.as("metal"); for (let i = 0; i < 4; i++) k.box(0.36, 0.018, 0.2, DARK, { p: [0, 0, -0.56], r: [0, 0, i * Math.PI / 4] }); k.ring(0.17, 0.014, DARK, { p: [0, 0, -0.64] }, 10);
  return k.build();
}
type Ball = { m: T.Mesh; from: T.Vector3; to: T.Vector3; aim: Aim; off: { x: number; z: number }; left: number; total: number; high: number; look: string; done: (at: T.Vector3) => void };
/** A small pool of projectiles. Each one flies a fixed time toward wherever its target is drawn on this screen, so it lands at the same instant everywhere. */
export class Shots {
  root = new T.Group(); private spare: T.Mesh[] = []; private live: Ball[] = []; private geo = new T.SphereGeometry(0.34, 12, 8); private geos: T.BufferGeometry[]; private ahead = new T.Vector3();
  private skins: T.Material[] = [new T.MeshStandardMaterial({ color: 0x17191d, roughness: 0.45, metalness: 0.6 }), solid({ roughness: 0.5, metalness: 0.25 }), new T.MeshBasicMaterial({ color: 0x9ff2ff, toneMapped: false })];
  private still: boolean;
  /** still: reduced motion - nothing is drawn, only the landing is timed */
  constructor(n: number, still = false) { this.still = still; this.geos = still ? [this.geo, this.geo, this.geo] : [this.geo, rocketGeo(), bombGeo()]; for (let i = 0; i < n; i++) { const m = new T.Mesh(this.geo, this.skins[0]); m.visible = false; m.castShadow = true; this.root.add(m); this.spare.push(m); } }
  fire(from: T.Vector3, aim: Aim, off: { x: number; z: number }, left: number, total: number, done: Ball["done"], look = "ball") {
    const m = this.spare.pop() ?? this.live.shift()?.m; if (!m) return; const a = aim(), to = new T.Vector3(a?.x ?? from.x, a?.y ?? 0, a?.z ?? from.z), L = LOOKS[look] ?? LOOKS.ball;
    m.geometry = this.geos[L.geo]; m.material = this.skins[L.skin]; m.scale.set(L.s, L.s, L.s * L.len); m.rotation.set(0, 0, 0); m.castShadow = L.skin !== 2;
    this.live.push({ m, from: from.clone(), to, aim, off, left: Math.max(0.05, left), total: Math.max(0.05, total), high: Math.min(15, 2.2 + Math.hypot(to.x - from.x, to.z - from.z) * 0.13) * L.arc, look: LOOKS[look] ? look : "ball", done });
  }
  private at(b: Ball, u: number, out: T.Vector3) { out.lerpVectors(b.from, b.to, u); out.y += 4 * u * (1 - u) * b.high; return out; }
  /** trail: called with each flying projectile's position and look (smoke) */
  update(dt: number, trail?: (p: T.Vector3, look: string) => void) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const b = this.live[i]; b.left -= dt; const a = b.aim(); if (a) b.to.set(a.x + b.off.x, a.y, a.z + b.off.z);
      const u = Math.min(1, 1 - b.left / b.total); this.at(b, u, b.m.position);
      if (b.left <= 0) { b.m.visible = false; this.spare.push(b.m); this.live.splice(i, 1); b.done(b.m.position); continue; }
      if (LOOKS[b.look].turn) { if (u < 0.97) b.m.lookAt(this.at(b, u + 0.03, this.ahead)); }
      b.m.visible = !this.still; if (!this.still) trail?.(b.m.position, b.look);
    }
  }
  dispose() { for (const g of new Set(this.geos)) g.dispose(); for (const s of this.skins) s.dispose(); }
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
