/* 대결 놀이의 그림(2026-12-29) — 배 앞을 뛰는 물고기 · 뜰채 · 날아가는 문어. 언제 어디에는 전부 lib/duelplay(순수)가 정하고 여기는 그 자리에 그리기만 한다.
 * 자리는 '반쪽 화면의 몫(x · v) + 화면에서의 거리(d)'라 카메라에서 되짚어 세운다 — 두 폰의 화면 크기 · 배 · 카메라가 달라도 같은 때에 같은 자리다.
 * 두 반쪽은 같은 장면을 카메라 둘로 차례로 그린다(scene.halves) — 그래서 반쪽을 그리기 직전에 place 를 불러 그 반쪽 자리로 옮긴다(모델은 한 벌). */
import * as T from "three";
import { ANTIC_S, INK_S, inkLeft, LEAP_S, leapAt, TOSS_S, tossAt, type Leaper, type Toss, type Hull, offDeck } from "../duelplay.ts";
import { catchArt } from "../fishing.ts";
import { paintInk } from "../inkblot.ts";
import type { GlbLibrary } from "../aqua3d/glb.ts";
import type { Spray } from "./fx.ts";

/** 장면이 매 프레임 읽는 지금 — T 대결 시계(초) · mine/theirs 건진 번호와 때 · out 내가 던진 문어 · inn 나에게 온 문어 */
export type DuelStage = { T: number; list: readonly Leaper[]; mine: ReadonlyMap<number, number>; theirs: ReadonlyMap<number, number>; out: Toss | null; inn: Toss | null };
type Body = { root: T.Group; move: (time: number, effort: number) => void };
type Kit = { lib: GlbLibrary; wrap: (src: T.Group, family: string, key: string, len: number) => Body; ready: (o: T.Object3D) => Promise<unknown>; scrap: (o: T.Object3D) => void; spray: Spray; ripple: (x: number, z: number, r: number) => void };
/** 뜰채에 담겨 내려가는 시간 · 뛰는 물고기 · 문어의 거리와 길이(m) */
const SCOOP_S = ANTIC_S.scoop, FAR = 2.5, FISH_LEN = 0.56, GOLD_LEN = 0.78, OCTO_LEN = 0.5, OCTO = "octopus";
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
  private kit: Kit; private still: boolean; private gone = false; private want = ""; private held: string[] = []; private fish: (Body | null)[] = []; private octo: (Body | null)[] = [null, null]; private nets = [makeNet(), makeNet(), makeNet(), makeNet()];
  private now: DuelStage | null = null; private time = 0; private dt = 0; private seen = new Set<string>(); private gilt: T.Material[] = []; private from = new T.Vector3(); private f = new T.Vector3(); private stain: (T.Sprite | null)[] = [null, null]; private stainOf = [-1, -1]; /* 왼쪽(나) · 오른쪽(상대) 얼굴의 먹물 */ private c = new T.Vector3(); private h = new T.Vector3(); private x = new T.Vector3(); private y = new T.Vector3(); private z = new T.Vector3();
  private p = new T.Vector3(); private q = new T.Vector3(); private r = new T.Vector3(); private u = new T.Vector3(); private w = new T.Vector3(); private m = new T.Matrix4();
  constructor(kit: Kit, still = false) { this.kit = kit; this.still = still; this.root.add(...this.nets); }

  /** 이 대결의 모델을 미리 받아 둔다 — 첫 떼는 18초 뒤라 넉넉하다 */
  private bring(s: DuelStage) {
    const key = s.list.length ? s.list.map((l) => leaperKey(l) + (l.gold ? "!" : "")).join() : ""; if (key === this.want) return; this.drop(); this.want = key; if (!key) return;
    const want = key, small = s.list.find((l) => !l.gold), gold = s.list.find((l) => l.gold), take = (family: string, k: string, len: number, put: (b: Body) => void, n: number) => {
      this.held.push(k); void this.kit.lib.load("fish", k).then((src) => {
        if (!src || this.gone || this.want !== want) return;
        for (let i = 0; i < n; i++) { const b = this.kit.wrap(src, family, k, len); b.root.visible = false; b.root.traverse((o) => { o.castShadow = false; if (len === GOLD_LEN) this.gild(o); }); const show = () => { if (this.gone || this.want !== want) { this.kit.scrap(b.root); return; } this.root.add(b.root); put(b); }; this.kit.ready(b.root).then(show, show); }
      });
    };
    if (small) { let i = 0; take(small.family, leaperKey(small), FISH_LEN, (b) => { this.fish[i++] = b; }, 3); }
    if (gold) take(gold.family, leaperKey(gold), GOLD_LEN, (b) => { this.fish[3] = b; }, 1);
    let o = 0; take(OCTO, OCTO, OCTO_LEN, (b) => { this.octo[o++] = b; }, 2);
  }
  /** 금빛 — 재질은 같은 종의 다른 물고기와 나눠 쓰는 것이라 베껴서 물들인다(셰이더 고침 · 캐시 열쇠도 옮긴다) */
  private gild(o: T.Object3D) {
    const mesh = o as T.Mesh; if (!mesh.isMesh) return; const dye = (m: T.Material) => { const g = m.clone() as T.MeshStandardMaterial; g.onBeforeCompile = m.onBeforeCompile; g.customProgramCacheKey = m.customProgramCacheKey; g.color?.multiply(new T.Color(1.5, 1.02, 0.3)); g.emissive?.set(0x4a2c00); this.gilt.push(g); return g; };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(dye) : dye(mesh.material);
  }
  private drop() { for (const m of this.gilt) m.dispose(); this.gilt = []; for (const b of [...this.fish, ...this.octo]) if (b) { this.root.remove(b.root); this.kit.scrap(b.root); } this.fish = []; this.octo = [null, null]; for (const k of this.held) this.kit.lib.release("fish", k); this.held = []; this.want = ""; this.seen.clear(); }

  /** 한 프레임에 한 번 — 지금을 받아 두고 뼈를 움직인다. null 이면 대결이 아니다 */
  update(s: DuelStage | null, time: number, dt: number) {
    this.now = s; this.time = time; this.dt = dt; this.hide(); if (!s) { if (this.want) this.drop(); return; } this.bring(s); if (s.T < 0) return;
    for (const l of s.list) if (s.T >= l.at && s.T <= l.at + LEAP_S + SCOOP_S) this.body(l)?.move(time + l.j * 0.7, 1.7);
    [s.out, s.inn].forEach((o, i) => { if (o && s.T - o.at < TOSS_S + SCOOP_S) this.octo[i]?.move(time + i, 1.4); });
  }
  private body(l: Leaper) { return this.fish[l.gold ? 3 : l.j % 3] ?? null; }
  hide() { for (const b of this.fish) if (b) b.root.visible = false; for (const b of this.octo) if (b) b.root.visible = false; for (const n of this.nets) n.visible = false; for (const st of this.stain) if (st) st.visible = false; }

  /** 반쪽 화면의 몫 → 그 카메라 앞 d(m)의 자리 */
  private spot(cam: T.PerspectiveCamera, x: number, v: number, d: number, out: T.Vector3) { out.set(x * 2 - 1, v * 2 - 1, 0.5).unproject(cam).sub(cam.position).normalize(); cam.getWorldDirection(this.w); return out.multiplyScalar(d / Math.max(0.2, out.dot(this.w))).add(cam.position); }
  /** 몸을 세운다 — 머리(+x)가 p → q 로, 등이 화면 위로, 옆구리가 보는 사람에게 */
  private face(b: T.Object3D, cam: T.PerspectiveCamera, roll: number, yaw = 0) { this.r.copy(this.q).sub(this.p).normalize(); this.w.copy(cam.position).sub(this.p).normalize(); this.u.crossVectors(this.w, this.r).normalize(); this.w.crossVectors(this.r, this.u); this.m.makeBasis(this.r, this.u, this.w); b.quaternion.setFromRotationMatrix(this.m); b.rotateY(yaw); b.rotateX(roll); b.position.copy(this.p); }

  /** 그 반쪽을 그리기 직전 — side: mine(왼쪽 · 나) · foe(오른쪽 · 상대) · palm · face 그 반쪽에 선 사람의 왼손 · 얼굴(바다 좌표) */
  place(side: "mine" | "foe", cam: T.PerspectiveCamera, palm: T.Vector3 | null = null, face: T.Vector3 | null = null, hull: Hull | null = null) {
    this.hide(); const s = this.now; if (!s || s.T < 0) return; cam.updateMatrixWorld(); const hand = palm ? this.h.copy(palm) : this.spot(cam, 0.5, 0.42, 3.3, this.h); cam.getWorldDirection(this.c); if (face) this.f.copy(face).addScaledVector(this.z.copy(cam.position).sub(face).normalize(), 0.17); else this.spot(cam, 0.5, 0.62, 3.1, this.f); const deep = Math.max(2, Math.min(5, this.z.copy(hand).sub(cam.position).dot(this.c))); const right = side === "foe", got = right ? s.theirs : s.mine, X = (x: number) => (right ? 1 - x : x); let nets = 0;
    const spray = this.kit.spray, drip = (n: number) => { if (this.still || this.dt <= 0) return; for (let i = 0; i < n; i++) if (Math.random() < this.dt * 40) { const a = Math.random() * 6.283; spray.emit(this.p.x + Math.cos(a) * 0.12, this.p.y - 0.04 + Math.random() * 0.1, this.p.z + Math.sin(a) * 0.12, Math.cos(a) * 0.4, 0.2 + Math.random() * 0.5, Math.sin(a) * 0.4, 0.006 + Math.random() * 0.012, 0.35 + Math.random() * 0.25); } };
    const once = (k: string, f: () => void) => { const id = `${side}:${k}`; if (this.seen.has(id)) return; this.seen.add(id); if (!this.still) f(); };
    /** 뜰채로 건지기 — 자루는 그 사람의 왼손에서 뻗는다. 옆에서 휘둘러 담고(k 0 ~ 0.22) 손을 가운데로 돌려 발치로 내린다. 건진 자리는 this.from */
    const scoop = (b: Body, k: number) => {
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
    const octoAt = (age: number, half: "from" | "to", out: T.Vector3) => { const c = tossAt(age, half); if (!c) return null; const aim = right && half === "to", own = !right && half === "to" ? Math.max(0, (c.f - 0.6) / 0.4) ** 2 : 0; /* 내 화면에서는 릴 자리로 떨어진다(DuelPlay 의 먹물과 같은 곳) */ this.spot(cam, X(c.x) + (reelX - 0.5) * own, c.v + (0.24 - c.v) * own, aim ? 2.9 : c.d, out); if (aim) { const k = Math.max(0, (c.f - 0.5) / 0.5); out.lerp(this.f, k * k * (3 - 2 * k)); } return c; };
    // 내가 던진 것(out)은 왼쪽에서 떠나 오른쪽에 닿고, 나에게 온 것(inn)은 거꾸로
    [s.out, s.inn].forEach((o, i) => {
      if (!o || o.dud) return; const b = this.octo[i], half = (i === 0) === right ? "to" : "from", hold = o.block, age = s.T - o.at;
      if (hold !== null && s.T >= hold) { if (half !== "to" || !b) return; const k = (s.T - hold) / SCOOP_S; if (k > 1 || !octoAt(Math.min(TOSS_S, Math.max(0, hold - o.at)), "to", this.from)) return; scoop(b, k); once(`b${i}:${o.n}`, () => fling(this.p, 34, 1.2, 1.5, 0.016)); return; }
      if (half === "to" && age > TOSS_S) { this.splat(o, b, right, age - TOSS_S, inkLeft(o, s.T), cam, () => once(`h${i}:${o.n}`, () => { if (!right) this.spot(cam, reelX, 0.24, 1.1, this.p); fling(this.p, right ? 60 : 36, right ? 1.5 : 0.9, right ? 1.7 : 1, right ? 0.022 : 0.014, 0x0b0a16); })); return; }
      if (!b || !octoAt(age, half, this.p)) return; if (!octoAt(Math.min(TOSS_S, age + 0.02), half, this.q) || this.q.distanceToSquared(this.p) < 1e-8) this.q.copy(this.p).addScaledVector(this.x.setFromMatrixColumn(cam.matrixWorld, 0), 0.05);
      if (half === "from") { /* 손에 쥐고 있다가 팔이 다 돌았을 때 떠난다 */ const k = Math.max(0, Math.min(1, (age - 0.17) / 0.33)), off = this.z.copy(hand).sub(this.p).multiplyScalar(1 - k * k * (3 - 2 * k)); this.p.add(off); this.q.add(off); }
      const f = age / TOSS_S; this.face(b.root, cam, this.still ? 0 : f * 5, this.still ? 0 : f * 9); b.root.scale.setScalar(1); b.root.visible = true;
      if (!this.still && this.dt > 0 && Math.random() < this.dt * 30) spray.emit(this.p.x, this.p.y, this.p.z, (Math.random() - 0.5) * 0.4, 0.1, (Math.random() - 0.5) * 0.4, 0.012 + Math.random() * 0.02, 0.5, 0, 0x14102a);
    });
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
