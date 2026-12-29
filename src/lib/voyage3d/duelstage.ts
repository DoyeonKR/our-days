/* 대결 놀이의 그림(2026-12-29) — 배 앞을 뛰는 물고기 · 뜰채 · 날아가는 문어. 언제 어디에는 전부 lib/duelplay(순수)가 정하고 여기는 그 자리에 그리기만 한다.
 * 자리는 '반쪽 화면의 몫(x · v) + 화면에서의 거리(d)'라 카메라에서 되짚어 세운다 — 두 폰의 화면 크기 · 배 · 카메라가 달라도 같은 때에 같은 자리다.
 * 두 반쪽은 같은 장면을 카메라 둘로 차례로 그린다(scene.halves) — 그래서 반쪽을 그리기 직전에 place 를 불러 그 반쪽 자리로 옮긴다(모델은 한 벌). */
import * as T from "three";
import type { Dir, Guard } from "../duelguard.ts";
import { ANTIC_S, clingAt, HOLD_S, INK_S, inkLeft, LEAP_S, leapAt, offDeck, stuckOf, TOSS_S, tossAt, type Cling, type Hull, type Kind, type Leaper, type Toss } from "../duelplay.ts";
import { catchArt } from "../fishing.ts";
import { paintInk } from "../inkblot.ts";
import type { GlbLibrary } from "../aqua3d/glb.ts";
import { bakeRest, coil, puff, puffRest } from "./critters.ts";
import type { Spray } from "./fx.ts";

/** 장면이 매 프레임 읽는 지금 — T 대결 시계(초) · mine/theirs 건진 번호와 때 · out 내가 던진 것 · inn 나에게 온 것(0 은 바로 앞의 것 — 새것이 닿을 때까지 붙어 있다) · kinds 네 가지를 다 던지는 판 */
export type DuelStage = { T: number; list: readonly Leaper[]; mine: ReadonlyMap<number, number>; theirs: ReadonlyMap<number, number>; out: Toss | null; inn: Toss | null; out0: Toss | null; inn0: Toss | null; kinds: boolean };
type Body = { root: T.Group; move: (time: number, effort: number) => void };
type Kit = { lib: GlbLibrary; wrap: (src: T.Group, family: string, key: string, len: number) => Body; ready: (o: T.Object3D) => Promise<unknown>; scrap: (o: T.Object3D) => void; spray: Spray; ripple: (x: number, z: number, r: number) => void };
/** 뜰채에 담겨 내려가는 시간 · 뛰는 물고기 · 문어의 거리와 길이(m) */
const SCOOP_S = ANTIC_S.scoop, FAR = 2.5, FISH_LEN = 0.56, GOLD_LEN = 0.78, OCTO_LEN = 0.5, OCTO = "octopus";
/** 문어 말고 던지는 것(2026-12-29) — 모델 · 크기(m: 게 너비 · 장어 몸길이 1 의 배율 · 복어 몸길이) */
type Odd = Exclude<Kind, "ink">;
const ODD: Readonly<Record<Odd, { key: string; len: number }>> = { crab: { key: "sally_lightfoot_crab", len: 0.4 }, eel: { key: "ribbon_eel", len: 1 }, puff: { key: "porcupinefish", len: 0.4 } };
/** 한 마리 — pose 는 그리기 직전 모양을 잡는다(장어: 감긴 바퀴와 굵기 · 복어: 부푼 몫) */
type Thing = { root: T.Group; pose: (a: number, b: number) => void; move: (time: number, effort: number) => void; free: () => void };
/** 물고기 그림 key — 여느 것은 어린 물고기, 금빛은 다 큰 것 */
export const leaperKey = (l: Pick<Leaper, "family" | "species">) => catchArt({ family: l.family, stage: l.species ? 2 : 1, species: l.species });

/** 뜰채 — 테 · 그물 · 자루. 가운데가 테의 중심 */
function makeNet() {
  const g = new T.Group(), rim = new T.Mesh(new T.TorusGeometry(0.36, 0.016, 8, 40), new T.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.75, roughness: 0.32 })), pole = new T.Mesh(new T.CylinderGeometry(0.017, 0.022, 1.5, 10), new T.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.2 }));
  pole.position.set(0, -1.1, 0); const pts: number[] = [], R = 0.355, D = 0.34, rows = 7, cols = 20, at = (r: number, c: number) => { const k = r / rows, a = ((c + (r % 2) * 0.5) / cols) * Math.PI * 2, w = R * Math.cos((k * Math.PI) / 2) ** 0.55; return [Math.cos(a) * w, Math.sin(a) * w, -D * Math.sin((k * Math.PI) / 2)]; };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { pts.push(...at(r, c), ...at(r + 1, c), ...at(r, c), ...at(r + 1, r % 2 ? c + 1 : c - 1)); }
  const web = new T.LineSegments(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pts, 3)), new T.LineBasicMaterial({ color: 0xe9f3ee, transparent: true, opacity: 0.85 }));
  g.add(rim, web, pole); g.userData.pole = pole; g.visible = false; g.traverse((o) => { o.frustumCulled = false; }); return g;
}

export class DuelStage3D {
  root = new T.Group();
  private kit: Kit; private still: boolean; private gone = false; private want = ""; private held: string[] = []; private fish: (Body | null)[] = []; private octo: (Body | null)[] = [null, null]; private odd: Record<Odd, Thing[]> = { crab: [], eel: [], puff: [] }; private used = new Set<Thing>(); private nets = [makeNet(), makeNet(), makeNet(), makeNet()];
  private now: DuelStage | null = null; private time = 0; private dt = 0; private seen = new Set<string>(); private gilt: T.Material[] = []; private from = new T.Vector3(); private f = new T.Vector3(); private stain: (T.Sprite | null)[] = [null, null]; private stainOf = [-1, -1]; /* 왼쪽(나) · 오른쪽(상대) 얼굴의 먹물 */ private c = new T.Vector3(); private h = new T.Vector3(); private x = new T.Vector3(); private y = new T.Vector3(); private z = new T.Vector3();
  private p = new T.Vector3(); private q = new T.Vector3(); private r = new T.Vector3(); private u = new T.Vector3(); private w = new T.Vector3(); private m = new T.Matrix4();
  constructor(kit: Kit, still = false) { this.kit = kit; this.still = still; this.root.add(...this.nets); }

  /** 이 대결의 모델을 미리 받아 둔다 — 첫 떼는 18초 뒤라 넉넉하다 */
  private bring(s: DuelStage) {
    const key = s.list.length ? s.list.map((l) => leaperKey(l) + (l.gold ? "!" : "")).join() + (s.kinds ? "+" : "") : ""; if (key === this.want) return; this.drop(); this.want = key; if (!key) return;
    const want = key, small = s.list.find((l) => !l.gold), gold = s.list.find((l) => l.gold), take = (family: string, k: string, len: number, put: (b: Body) => void, n: number) => {
      this.held.push(k); void this.kit.lib.load("fish", k).then((src) => {
        if (!src || this.gone || this.want !== want) return;
        for (let i = 0; i < n; i++) { const b = this.kit.wrap(src, family, k, len); b.root.visible = false; b.root.traverse((o) => { o.castShadow = false; if (len === GOLD_LEN) this.gild(o); }); const show = () => { if (this.gone || this.want !== want) { this.kit.scrap(b.root); return; } this.root.add(b.root); put(b); }; this.kit.ready(b.root).then(show, show); }
      });
    };
    if (small) { let i = 0; take(small.family, leaperKey(small), FISH_LEN, (b) => { this.fish[i++] = b; }, 3); }
    if (gold) take(gold.family, leaperKey(gold), GOLD_LEN, (b) => { this.fish[3] = b; }, 1);
    let o = 0; take(OCTO, OCTO, OCTO_LEN, (b) => { this.octo[o++] = b; }, 2);
    if (s.kinds) for (const kind of ["crab", "eel", "puff"] as const) {
      const { key: k, len } = ODD[kind]; this.held.push(k); void this.kit.lib.load("fish", k).then((src) => {
        if (!src || this.gone || this.want !== want) return;
        for (let i = 0; i < 2; i++) { const t = this.thing(kind, this.kit.wrap(src, k, k, len), len); if (!t) return; t.root.visible = false; t.root.traverse((m) => { m.castShadow = false; m.frustumCulled = false; }); const show = () => { if (this.gone || this.want !== want) { t.free(); return; } this.root.add(t.root); this.odd[kind].push(t); }; this.kit.ready(t.root).then(show, show); }
      });
    }
  }
  /** 게는 뼈로 발버둥 치고, 장어와 복어는 점을 구워 몸을 바꾼다(critters — 릴 위 그림과 같은 생김새) */
  private thing(kind: Odd, b: Body, len: number): Thing | null {
    if (kind === "crab") return { root: b.root, pose: () => {}, move: b.move, free: () => { this.root.remove(b.root); this.kit.scrap(b.root); } };
    const rest = bakeRest(b.root); this.kit.scrap(b.root); if (!rest) return null; const root = new T.Group(), g = new T.Group(); g.scale.setScalar(len); root.add(g); g.add(new T.Mesh(rest.geo, rest.mat));
    if (kind === "eel") return { root, pose: (turns, wave) => coil(rest, { turns, R: 0.62 / (Math.PI * 2 * Math.max(0.55, turns)) + 0.045, grow: 0.12, pitch: -0.085, fat: 1.45, lift: 0.55, at: wave * 0.35, wave }), move: () => {}, free: () => { this.root.remove(root); rest.geo.dispose(); } };
    const ball = puffRest(rest), horn = new T.MeshStandardMaterial({ color: 0xe9dcb4, roughness: 0.55, flatShading: true }); g.add(new T.Mesh(ball.spikes, horn));
    return { root, pose: (k) => puff(ball, k), move: () => {}, free: () => { this.root.remove(root); rest.geo.dispose(); ball.spikes.dispose(); horn.dispose(); } };
  }
  /** 이 반쪽에서 아직 안 쓴 한 마리 */
  private pick(kind: Odd): Thing | null { const t = this.odd[kind].find((x) => !this.used.has(x)); if (!t) return null; this.used.add(t); t.root.visible = true; return t; }
  /** 금빛 — 재질은 같은 종의 다른 물고기와 나눠 쓰는 것이라 베껴서 물들인다(셰이더 고침 · 캐시 열쇠도 옮긴다) */
  private gild(o: T.Object3D) {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return; const dye = (m: T.Material) => { const g = m.clone() as T.MeshStandardMaterial; g.onBeforeCompile = m.onBeforeCompile; g.customProgramCacheKey = m.customProgramCacheKey; g.color?.multiply(new T.Color(1.5, 1.02, 0.3)); g.emissive?.set(0x4a2c00); this.gilt.push(g); return g; };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(dye) : dye(mesh.material);
  }
  private drop() { for (const m of this.gilt) m.dispose(); this.gilt = []; for (const b of [...this.fish, ...this.octo]) if (b) { this.root.remove(b.root); this.kit.scrap(b.root); } for (const l of Object.values(this.odd)) for (const t of l) t.free(); this.odd = { crab: [], eel: [], puff: [] }; this.fish = []; this.octo = [null, null]; for (const k of this.held) this.kit.lib.release("fish", k); this.held = []; this.want = ""; this.seen.clear(); }

  /** 한 프레임에 한 번 — 지금을 받아 두고 뼈를 움직인다. null 이면 대결이 아니다 */
  update(s: DuelStage | null, time: number, dt: number) {
    this.now = s; this.time = time; this.dt = dt; this.hide(); if (!s) { if (this.want) this.drop(); return; } this.bring(s); if (s.T < 0) return;
    for (const l of s.list) if (s.T >= l.at && s.T <= l.at + LEAP_S + SCOOP_S) this.body(l)?.move(time + l.j * 0.7, 1.7);
    [s.out, s.inn].forEach((o, i) => { if (o && s.T - o.at < TOSS_S + SCOOP_S) this.octo[i]?.move(time + i, 1.4); }); this.odd.crab.forEach((t, i) => t.move(time + i * 0.4, 2.2));
  }
  private body(l: Leaper) { return this.fish[l.gold ? 3 : l.j % 3] ?? null; }
  hide() { this.used.clear(); for (const l of Object.values(this.odd)) for (const t of l) t.root.visible = false; for (const b of this.fish) if (b) b.root.visible = false; for (const b of this.octo) if (b) b.root.visible = false; for (const n of this.nets) n.visible = false; for (const st of this.stain) if (st) st.visible = false; }

  /** 반쪽 화면의 몫 → 그 카메라 앞 d(m)의 자리 */
  private spot(cam: T.PerspectiveCamera, x: number, v: number, d: number, out: T.Vector3) { out.set(x * 2 - 1, v * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize(); cam.getWorldDirection(this.w); return out.multiplyScalar(d / Math.max(0.2, out.dot(this.w))).add(cam.position); }
  /** 몸을 세운다 — 머리(+x)가 p → q 로, 등이 화면 위로, 옆구리가 보는 사람에게 */
  private face(b: T.Object3D, cam: T.PerspectiveCamera, roll: number, yaw = 0) { this.r.copy(this.q).sub(this.p).normalize(); this.w.copy(cam.position).sub(this.p).normalize(); this.u.crossVectors(this.w, this.r).normalize(); this.w.crossVectors(this.r, this.u); this.m.makeBasis(this.r, this.u, this.w); b.quaternion.setFromRotationMatrix(this.m); b.rotateY(yaw); b.rotateX(roll); b.position.copy(this.p); }

  /** 그 반쪽을 그리기 직전 — side: mine(왼쪽 · 나) · foe(오른쪽 · 상대) · palm · face · elbow 그 반쪽에 선 사람의 왼손 · 얼굴 · 왼 팔꿈치(바다 좌표) */
  place(side: "mine" | "foe", cam: T.PerspectiveCamera, palm: T.Vector3 | null = null, face: T.Vector3 | null = null, hull: Hull | null = null, elbow: T.Vector3 | null = null) {
    this.hide(); const s = this.now; if (!s || s.T < 0) return; cam.updateMatrixWorld(); const hand = palm ? this.h.copy(palm) : this.spot(cam, 0.5, 0.42, 3.3, this.h); cam.getWorldDirection(this.c); if (face) this.f.copy(face).addScaledVector(this.z.copy(cam.position).sub(face).normalize(), 0.17); else this.spot(cam, 0.5, 0.62, 3.1, this.f); const deep = Math.max(2, Math.min(5, this.z.copy(hand).sub(cam.position).dot(this.c))); const right = side === "foe", got = right ? s.theirs : s.mine, X = (x: number) => (right ? 1 - x : x); let nets = 0;
    const spray = this.kit.spray, drip = (n: number) => { if (this.still || this.dt <= 0) return; for (let i = 0; i < n; i++) if (Math.random() < this.dt * 40) { const a = Math.random() * 6.283; spray.emit(this.p.x + Math.cos(a) * 0.12, this.p.y - 0.04 + Math.random() * 0.1, this.p.z + Math.sin(a) * 0.12, Math.cos(a) * 0.4, 0.2 + Math.random() * 0.5, Math.sin(a) * 0.4, 0.006 + Math.random() * 0.012, 0.35 + Math.random() * 0.25); } };
    const once = (k: string, f: () => void) => { const id = `${side}:${k}`; if (this.seen.has(id)) return; this.seen.add(id); if (!this.still) f(); };
    /** 뜰채로 건지기 — 자루는 그 사람의 왼손에서 뻗는다. 옆에서 휘둘러 담고(k 0 ~ 0.22) 손을 가운데로 돌려 발치로 내린다. 건진 자리는 this.from */
    const scoop = (b: { root: T.Group }, k: number) => {
      cam.getWorldDirection(this.c); const d = Math.max(0.5, this.z.copy(this.from).sub(cam.position).dot(this.c));
      const n = this.nets[nets++ % this.nets.length], pole = n.userData.pole as T.Mesh, far = Math.max(d, deep - 0.3), big = far / d, fit = Math.min(big, 1.3), swing = k < 0.22 ? 1 - k / 0.22 : 0, dip = k < 0.22 ? 0 : ((k - 0.22) / 0.78) ** 1.7, last = k > 0.84 ? Math.max(0.01, 1 - (k - 0.84) / 0.16) : 1;
      this.from.sub(cam.position).multiplyScalar(far / d).add(cam.position); this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.y.setFromMatrixColumn(cam.matrixWorld, 1);
      const caught = this.z.copy(this.from).sub(hand), rx = caught.dot(this.x), ry = caught.dot(this.y), rz = caught.dot(this.c), r0 = Math.max(0.45, Math.hypot(rx, ry)), a0 = Math.atan2(ry, rx), to = right ? -1 : -2.14; let da = to - a0; da -= Math.PI * 2 * Math.round(da / (Math.PI * 2));
      const a = a0 + da * dip + (right ? -1 : 1) * swing * 0.7, r = (r0 + (0.85 - r0) * dip) * last; n.position.copy(hand).addScaledVector(this.x, Math.cos(a) * r).addScaledVector(this.y, Math.sin(a) * r).addScaledVector(this.c, rz);
      // 자루(-y)는 손으로, 테는 보는 사람 쪽으로
      const up = this.u.copy(n.position).sub(hand), long = up.length(); up.normalize(); const face = this.w.copy(this.c).negate().addScaledVector(up, this.c.dot(up)).normalize(); this.r.crossVectors(up, face); this.m.makeBasis(this.r, up, face); n.quaternion.setFromRotationMatrix(this.m);
      const size = fit * last, len = Math.max(0.12, long / size - 0.36 + 0.14); pole.scale.y = len / 1.5; pole.position.y = -0.36 - len / 2; n.scale.setScalar(size); n.visible = true;
      if (swing > 0) this.p.copy(this.from); else this.p.copy(n.position).addScaledVector(this.c, 0.1);
      this.q.copy(this.p).addScaledVector(this.x, 0.1).addScaledVector(this.y, 0.024); this.face(b.root, cam, Math.sin(this.time * 34) * 0.5 * (1 - k), Math.sin(this.time * 27) * 0.35 * (1 - k)); b.root.scale.setScalar((fit + (big - fit) * swing) * last); b.root.visible = true;
    };
    /** 뜰채로 쳐내기 — 맞은 자리(this.from)를 지나 쪽(sx · sy, 이 반쪽에서 보이는 쪽)으로 휙 지나가고 손으로 내려온다. 담지 않는다 */
    const bat = (sx: number, sy: number, k: number) => {
      const d = Math.max(0.5, this.z.copy(this.from).sub(cam.position).dot(cam.getWorldDirection(this.c))), n = this.nets[nets++ % this.nets.length], pole = n.userData.pole as T.Mesh, far = Math.max(d, deep - 0.3), fit = Math.min(far / d, 1.3);
      const wide = d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect, hitK = Math.min(1, k / 0.3), go = Math.min(0.6, wide) * (-0.5 + 1.15 * hitK * (2 - hitK)), /* 반쪽 화면의 폭에 맞춰 — 넓게 휘두르면 세로 화면에서 뜰채가 밖으로 나가 안 보였다 */ dip = k < 0.3 ? 0 : ((k - 0.3) / 0.7) ** 1.6, last = k > 0.84 ? Math.max(0.01, 1 - (k - 0.84) / 0.16) : 1;
      this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.y.setFromMatrixColumn(cam.matrixWorld, 1); n.position.copy(this.from).sub(cam.position).multiplyScalar(far / d).add(cam.position).addScaledVector(this.x, sx * go * far / d).addScaledVector(this.y, sy * go * far / d);
      this.u.copy(hand).addScaledVector(this.y, -0.5).addScaledVector(this.x, sx * 0.3); n.position.lerp(this.u, dip);
      const up = this.u.copy(n.position).sub(hand), long = Math.max(0.3, up.length()); if (up.lengthSq() < 1e-6) up.copy(this.y); up.normalize(); const face = this.w.copy(this.c).negate().addScaledVector(up, this.c.dot(up)).normalize(); this.r.crossVectors(up, face); this.m.makeBasis(this.r, up, face); n.quaternion.setFromRotationMatrix(this.m); n.rotateY((sx || 0.4) * 0.9 * (hitK - 0.5) * (1 - dip));
      const size = fit * last, len = Math.max(0.12, long / size - 0.36 + 0.14); pole.scale.y = len / 1.5; pole.position.y = -0.36 - len / 2; n.scale.setScalar(size); n.visible = true;
    };
    /** 물방울 흩뿌리기 — 한 점에서 잔 방울이 튀어 금방 떨어진다(spray.burst 는 한 방울이 커서 가까이서 솜뭉치로 보였다) */
    const fling = (p: T.Vector3, n: number, power: number, up: number, size: number, color = 0xffffff) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = Math.sqrt(Math.random()), k = 0.5 + Math.random() * 0.5; spray.emit(p.x + Math.cos(a) * 0.07 * w, p.y, p.z + Math.sin(a) * 0.07 * w, Math.cos(a) * w * power, up * k * (1 - w * 0.35), Math.sin(a) * w * power, size * (0.35 + Math.random()), 0.5 + Math.random() * 0.35, 0, color); } };
    /** 물을 뚫고 나오거나 떨어질 때 — 물고기 아래에서 카메라 쪽으로, 갑판을 벗어난 첫 물에서 솟는 물보라와 물결. 카메라 앞까지 다 갑판이면(큰 배) 물이 안 보이므로 하지 않는다 */
    const splash = (x: number, n: number, big: number) => {
      const p = this.spot(cam, Math.max(0.06, Math.min(0.94, x)), 0.37, FAR + 0.2, this.z), dx = -this.c.x, dz = -this.c.z, w = Math.hypot(dx, dz) || 1, k = offDeck(p.x, p.z, dx, dz, hull); if (k === null) return;
      p.x += (dx / w) * k; p.z += (dz / w) * k; p.y = 0.06; const up = Math.sqrt(19.6 * Math.max(0.8, this.f.y - 0.7)) * big; /* 갑판이 높을수록 높이 솟아야 사람 허리께에서 보인다 */
      fling(p, n, 0.75, up, 0.022); fling(p, n >> 1, 1.5, up * 0.5, 0.014); this.kit.ripple(p.x, p.z, 0.9);
    };
    for (const l of s.list) {
      const b = this.body(l); if (!b || s.T < l.at || s.T > l.at + LEAP_S + SCOOP_S) continue; const net = got.get(l.j), d = l.gold ? FAR + 0.2 : FAR;
      if (net !== undefined) { const c = leapAt(l, Math.max(l.at, Math.min(l.at + LEAP_S, net))), k = (s.T - net) / SCOOP_S; if (!c || k < 0 || k > 1) continue; this.spot(cam, X(c.x), c.v, d, this.from); scoop(b, k); once(`n${l.j}`, () => { fling(this.p, 46, 1.3, 1.8, 0.016); spray.sparkle(this.p.x, this.p.y, this.p.z, l.gold ? 34 : 12, l.gold ? 0xffd34d : 0xbfeaff, l.gold ? 1.5 : 0.9); }); continue; }
      const a = leapAt(l, s.T), z = leapAt(l, Math.min(l.at + LEAP_S, s.T + 0.04)); if (!a || !z) continue;
      if (a.f < 0.4) once(`u${l.j}`, () => splash(X(a.x), l.gold ? 80 : 54, l.gold ? 1.12 : 1)); else if (a.f > 0.9) once(`d${l.j}`, () => splash(X(a.x), l.gold ? 70 : 46, 0.86));
      b.root.scale.setScalar(1); this.spot(cam, X(a.x), a.v, d, this.p); this.spot(cam, X(z.x), z.v, d, this.q); if (this.q.distanceToSquared(this.p) < 1e-8) { this.q.copy(this.p); this.q.y -= 0.01; } this.face(b.root, cam, this.still ? 0 : Math.sin(a.f * 9 + l.j) * 0.38, this.still ? 0 : Math.sin(this.time * 15) * 0.16); b.root.visible = true;
      drip(l.gold ? 3 : 2); if (l.gold && !this.still && this.dt > 0 && Math.random() < this.dt * 22) spray.sparkle(this.p.x, this.p.y, this.p.z, 1, 0xffd34d, 0.5);
    }
    const reelX = cam.aspect > 0.75 ? 0.72 : 0.5;
    /** 문어의 자리 — 내 쪽에서는 내 화면으로 날아들고, 상대 쪽에서는 그 사람 얼굴로 날아든다(같은 때에 닿는다) */
    const octoAt = (age: number, half: "from" | "to", out: T.Vector3, goal = this.f, guard?: Guard) => { const c = tossAt(age, half, guard); if (!c) return null; const aim = right && half === "to", own = !right && half === "to" ? Math.max(0, (c.f - 0.6) / 0.4) ** 2 : 0; /* 내 화면에서는 릴 자리로 떨어진다(DuelPlay 의 먹물과 같은 곳) */ this.spot(cam, X(c.x) + (reelX - 0.5) * own, c.v + (0.24 - c.v) * own, aim ? 2.9 : c.d, out); if (aim) { const k = Math.max(0, (c.f - 0.5) / 0.5); out.lerp(goal, k * k * (3 - 2 * k)); } return c; };
    // 내가 던진 것(out)은 왼쪽에서 떠나 오른쪽에 닿고, 나에게 온 것(inn)은 거꾸로
    [s.out, s.inn].forEach((o, i) => {
      const half = (i === 0) === right ? "to" : "from"; if (half === "to") { const on = stuckOf(o, i === 0 ? s.out0 : s.inn0, s.T), c = clingAt(on, s.T); if (on && c && c.kind !== "ink") this.cling(c.kind, c, hand, elbow, right, cam, (k, f) => once(`${k}${i}:${on.n}`, f), splash); else if (on && c && on !== o) this.splat(on, this.octo[i], right, s.T - on.at - TOSS_S, inkLeft(on, s.T), cam, () => {}); }
      if (!o || o.dud) return; const kind = o.kind ?? "ink", hold = o.block, age = s.T - o.at, b = kind === "ink" ? this.octo[i] : age <= TOSS_S + 0.02 || hold !== null ? this.pick(kind) : null; if (b && kind !== "ink") { b.root.visible = false; (b as Thing).pose(kind === "eel" ? 1.02 : 0.1, this.time * 5); }
      const at = (t: number, out: T.Vector3) => octoAt(Math.min(TOSS_S, Math.max(0, t)), half, out, kind === "ink" ? this.f : hand, o.guard), side = (d: Dir): [number, number] => [(d === "left" ? -1 : d === "right" ? 1 : 0) * (right ? -1 : 1), d === "up" ? 1 : d === "down" ? -1 : 0];
      if (half === "to" && o.miss && s.T >= o.miss.at && s.T - o.miss.at <= ANTIC_S.bat && at(o.miss.at - o.at, this.from)) { /* 헛쳤다 — 뜰채가 엉뚱한 쪽을 지나가고, 날아온 것은 제 길을 간다 */ const [sx, sy] = side(o.miss.dir); this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.y.setFromMatrixColumn(cam.matrixWorld, 1); this.from.addScaledVector(this.x, sx * 0.34).addScaledVector(this.y, sy * 0.34); bat(sx, sy, (s.T - o.miss.at) / ANTIC_S.bat); }
      if (hold !== null && s.T >= hold && o.away) { /* 받지는 못하고 물로 쳐냈다 — 친 쪽으로 빙글빙글 날아가 빠진다 */
        const u = s.T - hold; if (half !== "to" || u > 1.1 || !at(hold - o.at, this.from)) return; const [sx, sy] = side(o.guard?.way.at(-1) ?? "up"); if (u <= ANTIC_S.bat) bat(sx, sy, u / ANTIC_S.bat); if (!b) return;
        this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.c.copy(this.from).sub(cam.position).normalize(); this.p.copy(this.from).addScaledVector(this.x, sx * (0.5 + 1.6 * u) * u).addScaledVector(this.c, 3.6 * u); this.p.y += (sy > 0 ? 3.6 : 2) * u - 4.9 * u * u;
        once(`a${i}:${o.n}`, () => fling(this.from, 40, 1.5, 1.6, 0.015)); if (this.p.y < 0.05) { once(`w${i}:${o.n}`, () => { this.p.y = 0.06; fling(this.p, 46, 0.8, 3.2, 0.018); this.kit.ripple(this.p.x, this.p.z, 0.8); }); return; }
        this.q.copy(this.p).addScaledVector(this.x, 0.1); this.face(b.root, cam, this.still ? 0 : u * 15 * (sx || 1), this.still ? 0 : u * 11); b.root.scale.setScalar(1); b.root.visible = true; return;
      }
      if (hold !== null && s.T >= hold) { if (half !== "to" || !b) return; const k = (s.T - hold) / SCOOP_S; if (k > 1 || !at(hold - o.at, this.from)) return; scoop(b, k); once(`b${i}:${o.n}`, () => fling(this.p, 34, 1.2, 1.5, 0.016)); return; }
      if (half === "to" && age > TOSS_S) { if (kind !== "ink") return; this.splat(o, b, right, age - TOSS_S, inkLeft(o, s.T), cam, () => once(`h${i}:${o.n}`, () => { if (!right) this.spot(cam, reelX, 0.24, 1.1, this.p); fling(this.p, right ? 60 : 36, right ? 1.5 : 0.9, right ? 1.7 : 1, right ? 0.022 : 0.014, 0x0b0a16); })); return; }
      const goal = kind === "ink" ? this.f : hand; if (!b || !octoAt(age, half, this.p, goal, o.guard)) return; if (!octoAt(Math.min(TOSS_S, age + 0.02), half, this.q, goal, o.guard) || this.q.distanceToSquared(this.p) < 1e-8) this.q.copy(this.p).addScaledVector(this.x.setFromMatrixColumn(cam.matrixWorld, 0), 0.05);
      if (half === "from") { /* 손에 쥐고 있다가 팔이 다 돌았을 때 떠난다 */ const k = Math.max(0, Math.min(1, (age - 0.17) / 0.33)), off = this.z.copy(hand).sub(this.p).multiplyScalar(1 - k * k * (3 - 2 * k)); this.p.add(off); this.q.add(off); }
      const f = age / TOSS_S; if (kind === "eel") { /* 고리가 되어 빙글빙글 날아간다 */ b.root.position.copy(this.p); b.root.quaternion.copy(cam.quaternion); b.root.rotateX(this.still ? 0 : 0.5 * Math.sin(f * 6)); b.root.rotateZ(this.still ? 0 : -f * 15); } else this.face(b.root, cam, this.still ? 0 : f * 5, this.still ? 0 : f * 9); b.root.scale.setScalar(1); b.root.visible = true;
      if (!this.still && this.dt > 0 && Math.random() < this.dt * 30) spray.emit(this.p.x, this.p.y, this.p.z, (Math.random() - 0.5) * 0.4, 0.1, (Math.random() - 0.5) * 0.4, kind === "ink" ? 0.012 + Math.random() * 0.02 : 0.004 + Math.random() * 0.006, 0.5, 0, kind === "ink" ? 0x14102a : 0xe4f7ff);
    });
  }
  /** 릴 잡은 손에 붙은 게 · 장어 · 가시복 — 두 반쪽이 같은 때(맞은 때 · 떨어진 때)만 보고 그려서 두 폰에서 같은 모습이다 */
  private cling(kind: Odd, c: Cling, hand: T.Vector3, elbow: T.Vector3 | null, right: boolean, cam: T.PerspectiveCamera, once: (k: string, f: () => void) => void, splash: (x: number, n: number, big: number) => void) {
    const t = this.pick(kind); if (!t) return; const time = this.still ? 0 : this.time, off = c.off, side = right ? 1 : -1, land = this.still ? 1 : Math.min(1, 0.35 + c.t / 0.14) + 0.25 * Math.max(0, 1 - Math.abs(c.t - 0.16) / 0.1); this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.y.setFromMatrixColumn(cam.matrixWorld, 1); const near = this.from.copy(cam.position).sub(hand).normalize(); this.p.copy(hand);
    if (off !== null && this.still) { t.root.visible = false; return; }
    /** 떨어져 나가 물에 빠진다 — 옆으로 튕겨 포물선 */
    const fall = (out: number, up: number) => { const u = off ?? 0; this.p.addScaledVector(this.x, side * out * u); this.p.y += up * u - 4.9 * u * u; if (u > 0.8) once("w", () => splash((this.w.copy(this.p).project(cam).x + 1) / 2, 34, 0.6)); };
    /** 사방으로 터지는 물 — 뭉쳐 보이지 않게 몸 둘레에서 떠난다 */
    const pop = (n: number, power: number, r: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = Math.random() * 2 - 1, w = Math.sqrt(1 - v * v), k = power * (0.35 + Math.random() * 0.65), dx = Math.cos(a) * w, dz = Math.sin(a) * w; this.kit.spray.emit(this.p.x + dx * r, this.p.y + v * r, this.p.z + dz * r, dx * k, v * k + power * 0.3, dz * k, 0.004 + Math.random() * 0.011, 0.45 + Math.random() * 0.4, 0, 0xe4f7ff); } };
    if (kind === "crab") {
      const u = c.t % 1.1, shake = Math.max(0, 1 - Math.abs(u - 0.3) / 0.35); this.p.addScaledVector(near, 0.09).addScaledVector(this.y, -0.05); if (off !== null) fall(1.5, 1.9);
      this.q.copy(this.p).addScaledVector(this.y, 1).addScaledVector(this.x, 0.35 * Math.sin(time * 3.1) + shake * 0.6 * Math.sin(time * 27)); this.face(t.root, cam, 0); if (off !== null) t.root.rotateZ(off * 13 * side); t.root.rotateX(1.15); t.root.scale.setScalar(land);
    } else if (kind === "eel") {
      /* 아래팔을 축으로 감는다 — 손목에서 팔꿈치 쪽으로 */ const loose = off === null ? 0 : Math.min(1, off / 0.35); if (elbow) this.w.copy(elbow).sub(hand); else { this.w.copy(this.f).sub(hand); this.w.y -= 0.42; } this.w.normalize(); this.p.addScaledVector(this.w, 0.17); if (off !== null && off > 0.2) fall(0.9, 1.3);
      t.pose(2.5 - 1.7 * loose, time * (2.6 + 6 * loose)); this.r.copy(near).addScaledVector(this.w, -near.dot(this.w)).normalize(); this.u.crossVectors(this.w, this.r); this.m.makeBasis(this.r, this.u, this.w); /* 머리가 손 쪽 — 몸은 -z(팔꿈치 쪽)로 이어지므로 축을 뒤집는다 */ t.root.quaternion.setFromRotationMatrix(this.m); t.root.position.copy(this.p); if (loose > 0) t.root.rotateX(loose * 0.9); t.root.scale.setScalar(land * (1 + 0.035 * Math.sin(time * 9)));
    } else {
      const k = off === null ? Math.min(1, c.t / HOLD_S.puff) ** 0.8 : 0, last = Math.max(0, k - 0.75) * 4; this.p.addScaledVector(near, 0.13 + 0.1 * k).addScaledVector(this.y, 0.04);
      if (off !== null) { /* 바람 빠진 풍선 — 물을 뿜으며 휘젓고 솟는다 */ const u = off, w = c.wiped ? 0.6 : 1; if (!c.wiped) once("b", () => { pop(150, 3.4, 0.17); pop(60, 1.6, 0.12); }); else once("o", () => pop(44, 1.7, 0.12)); this.p.addScaledVector(this.x, side * w * (Math.sin(u * 12) * 0.5 * u + 0.5 * u)).addScaledVector(this.y, w * (1.9 * u + 0.18 * Math.sin(u * 19)) - 1.6 * u * u); if (this.dt > 0) pop(2, 0.6, 0.04); t.pose(Math.max(0, (c.wiped ? 0.55 : 1) - u * 7), 0); if (u > 0.92) t.root.visible = false; }
      else t.pose(k, 0);
      /* 얼굴이 보는 사람 쪽 비스듬히 — 등은 늘 위로 */ this.r.copy(near).multiplyScalar(0.72).addScaledVector(this.x, side * -0.7).normalize(); this.u.copy(this.y).addScaledVector(this.r, -this.y.dot(this.r)).normalize(); this.w.crossVectors(this.r, this.u); this.m.makeBasis(this.r, this.u, this.w); t.root.quaternion.setFromRotationMatrix(this.m); t.root.position.copy(this.p); if (off === null) t.root.rotateX(Math.sin(time * 2) * 0.12); else { t.root.rotateZ(side * off * 14); t.root.rotateX(off * 9); } if (last > 0) { t.root.position.addScaledVector(this.x, Math.sin(time * 70) * 0.008 * last); } t.root.scale.setScalar(land * (1 + 0.45 * k + 0.03 * Math.sin(time * (6 + 14 * k))));
    }
    once("h", () => pop(34, 1.4, 0.1));
  }
  /** 못 막은 문어 — 상대 쪽이면 얼굴에 철썩 붙었다가(0.45초) 떼어 내 떨어지고, 얼굴에 먹물이 남아 흘러내린다. t 는 맞은 뒤 초 · left 남은 먹물(1 → 0) */
  private splat(o: Toss, b: Body | null, right: boolean, t: number, left: number, cam: T.PerspectiveCamera, hit: () => void) {
    if (t >= INK_S) return; this.p.copy(this.f); hit(); const spray = this.kit.spray;
    if (left > 0) {
      const h = right ? 1 : 0; let st = this.stain[h]; if (!st) { st = this.stain[h] = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(document.createElement("canvas")), transparent: true, depthWrite: false, toneMapped: false })); st.center.set(0.5, 0.58); st.renderOrder = 5; this.root.add(st); }
      const m = st.material; if (this.stainOf[h] !== o.n) { this.stainOf[h] = o.n; m.map?.dispose(); const c = document.createElement("canvas"); paintInk(c, o.n * 11 + 5, { width: 200, height: 300 }); m.map = new T.CanvasTexture(c); m.map.colorSpace = T.SRGBColorSpace; m.needsUpdate = true; }
      const pop = this.still ? 1 : Math.min(1, t / 0.09); m.opacity = Math.min(1, left * 1.8); st.position.copy(this.f); st.scale.set(0.5 * pop, 0.75 * pop, 1); st.visible = true;
      if (!this.still && this.dt > 0 && left > 0.3 && Math.random() < this.dt * 9) spray.emit(this.f.x + (Math.random() - 0.5) * 0.2, this.f.y - 0.15, this.f.z + (Math.random() - 0.5) * 0.2, 0, -0.1, 0, 0.012 + Math.random() * 0.014, 0.5, 0, 0x0b0a16);
    }
    if (!right || !b || t > SCOOP_S || this.still) return; // 내 쪽 문어는 릴 위에서 터진다 — 얼굴에는 먹물만 튄다(상대 화면과 같다)
    const off = Math.max(0, t - 0.45); this.x.setFromMatrixColumn(cam.matrixWorld, 0); this.p.addScaledVector(this.z.copy(cam.position).sub(this.p).normalize(), 0.08).addScaledVector(this.x, off * 1.5); this.p.y += off * 1.1 - 4.9 * off * off; this.q.copy(this.p).addScaledVector(this.x, 0.1); this.q.y -= 0.16;
    this.face(b.root, cam, Math.sin(this.time * 30) * 0.22 + off * 6, 0.4 + off * 5); b.root.scale.setScalar(t < 0.12 ? 1 + 0.35 * Math.sin((t / 0.12) * Math.PI) : 1); b.root.visible = true;
  }
  dispose() { this.gone = true; this.drop(); for (const st of this.stain) if (st) { this.root.remove(st); st.material.map?.dispose(); st.material.dispose(); } this.stain = [null, null]; for (const n of this.nets) n.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments) { o.geometry.dispose(); (o.material as T.Material).dispose(); } }); }
}
