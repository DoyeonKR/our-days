/* 같은 바다의 다른 사람들(2026-12-18 바다에서 만나기 1단계) — 배 · 사람 · 이름표만 그린다. 위치 이어 그리기는 lib/searoom 의 Track, 소켓은 lib/useSea.
 *  · 배는 오가는 배(SeaLife)의 원본 · 남는 배를 빌려 쓴다 — 셰이더를 따로 짜지 않는다(§10.55).
 *  · 사람은 내 캐릭터와 같은 재질(heroSkin)이라 새 셰이더가 없다. 몸은 한 프레임에 하나만 짓는다(멈칫 방지).
 *  · 가까운 boats 척만, 그중 300m 안의 heroes 명만 사람을 태운다. 남의 배와는 부딪히지 않는다(그림일 뿐). */
import { Cord, cordMaterial } from "./cord.ts";
import * as T from "three";
import { untoned } from "./post.ts";
import type { Outfit } from "../voyagewear.ts";
import type { Pos } from "../searoom.ts";
import { Hero, type HeroState } from "./hero.ts";
import { furlSails, hulkOf, makeBoat, type BoatModel } from "./boats.ts";
import { crewSpot, rideSpot } from "./crew.ts";
import { Wreck } from "./wreck.ts";
import { listOf, sagOf } from "../seawreck.ts";
import { disposeTree } from "./kit.ts";
import { mountGun, type Gun } from "./cannon.ts";
import type { SeaLife } from "./life.ts";
import type { RoundPhase } from "../voyageround.ts";
import type { Antic } from "../duelplay.ts";
import type { EmoteKey } from "../seaemotes.ts";
import { loopRate } from "./sealoop.ts";
import { HOIST_S, handSpot, hoistPath } from "./landing.ts";
import { farSpot, farText } from "../seafollow.ts";
import { Lurch } from "../seabump.ts";

export type OtherSrc = { t: string; n: string; l: Outfit; b: string; /** gun kind (lib/seaguns) - missing = the first gun */ g?: string; /** hull left, percent 0-100 - missing = unknown (an older screen): no bar */ hp?: number; /** 구멍 자리(lib/seawreck) — 옛 화면은 없다 */ wd?: string; s: "sail" | "fish"; track: { step(now: number, dt: number): Pos };
  /** 바다에서 낚시하는 몸짓(대결 밖에서도 — 2026-12-18) · 가라앉는 중이면 그 진행(초)과 뒤집히는 쪽, 다 가라앉아 집으로 가는 동안은 gone */
  /** 남의 배에 탔으면 그 배를 모는 사람(lib/seacrew) — 제 배는 그리지 않는다 */ on?: () => string | null;
  act?: () => OtherAct | null; fishing?: () => boolean; /** 고리를 넷 넘게 이어 돌고래가 붙었나 */ pod?: () => boolean; sink?: () => { t: number; roll: number; gone: boolean } | null };
type Y = (x: number, z: number) => number;
type Gear = { cord: Cord; line: T.Mesh; bob: T.Mesh; cast: number };
type Slot = { boat: BoatModel; hero: Hero | null; look: string; label: T.Sprite; name: string; t: number; bub: T.Sprite | null; until: number; glad: number; em: { k: EmoteKey; at: number; a?: string } | null; gear: Gear | null; pitch: number; roll: number; /** 부딪혀 기우뚱하는 몫(seabump) */ rock: Lurch; fresh: boolean; gun?: Gun | null; /** 돛을 접은 몫 · 낚시하는 쪽 난간을 내린 몫(0 ~ 1) */ furl: number; rail: number; /** 대결 상대라 가까이 보는 모델로 바꾼 배인가 — 빌린 배가 아니라 내려놓을 때 치운다 */ own?: boolean; /** 남의 배에 탄 사람이면 그 배 — boat.root 는 그 배에 붙인 빈 자리다 */ seat?: BoatModel; /** 부서진 겉모습(wreck) · 기운 각 · 내려앉은 깊이 */ wreck?: Wreck; list: number; sag: number };
/** 사람을 태우는 거리 · 배를 그리는 거리 */
export const HERO_RANGE = 300, BOAT_RANGE = 800;
/** 품질 단계(0 좋음 ~ 3 낮음)마다 그리는 남의 배 · 사람 수. 사람은 낮은 단계에서도 가장 가까운 몇은 그린다(2026-12-22) —
 *  예전엔 2단계부터 0명이라, 느려진 폰에선 이름표 달린 빈 배만 떠 있어 '같이 접속해도 사람이 안 보였다'. 배는 그대로(3단계 3척) */
export const otherCap = (level: number): { boats: number; heroes: number } => ({ boats: level > 2 ? 3 : 8, heroes: level > 2 ? 2 : level > 1 ? 3 : 6 });
const DOWN = new T.Vector3(0, -1, 0), V = new T.Vector3(), W = new T.Vector3(), TIP = new T.Vector3(), FROM = new T.Vector3();
/** 가라앉는 데 걸리는 시간 — scene.SINK_S 와 같다(scene 이 이 파일을 부르므로 거꾸로 부르지 않는다) */
export const SINK_S = 4.2;
/** 대결 상대 배의 난간을 내리는 깊이(m) — scene.RAIL_DROP 과 같다 */
const RAIL_DROP = 1.3;
/** 대결 상대가 물고기를 들어 올리는 물 자리 — 사람 앞으로 out, 카메라가 선 옆으로 side(m). 세로 화면의 반쪽은 좌우 7도 남짓이라
 *  사람과 카메라(scene.FACE)를 잇는 선 위(side / out = FACE.side / FACE.out)라야 보인다 */
const LIFT = { out: 1.5, side: 0.95, /** 갑판이 높은 배(탐험선 · 크루즈)에선 물이 아니라 갑판 이만큼 아래에서 솟는다 — 물에서부터 오르면 난간을 넘기 전에 바닥을 뚫고 지났다(그 아래는 화면 밖이다) */ deck: 1 };
/** 남의 배 프로펠러 · 바퀴 — 바다 시계로 돈다(한 바퀴에 정수 번 — 2시간마다 튀지 않게, 2026-12-21) */
const SPIN = loopRate(2.4);
/* 옷 열쇠는 옷 객체마다 한 번만 만든다(2026-12-21 — 예전엔 사람마다 매 프레임 JSON.stringify). useSea 는 옷이 바뀌면 새 객체로 갈아 끼운다 */
const LOOK = new WeakMap<Outfit, string>();
const lookKey = (l: Outfit): string => { let k = LOOK.get(l); if (k === undefined) { k = JSON.stringify(l); LOOK.set(l, k); } return k; };
/** 대결 상대의 낚시 몸짓(lib/seaduel 의 Motion + 그 단계에 들어선 뒤 시간) */
export type OtherAct = { phase: RoundPhase; t: number; power: number; tension: number; hold: boolean; lean: number };
/** 대결 상대를 그리는 법 — focus 는 늘 배 · 사람을 그린다(느린 기기에서도) */
/** 나와 한 배에 탄 사람 — 내 배(rig) 위에 그린다. drives = 그 사람이 키를 잡았다 · side = 낚는 뱃전 */
export type Mate = { t: string; root: T.Object3D; model: BoatModel; drives: boolean; side: 1 | -1; /** 내 배의 뱃머리 · 빠르기 */ h: number; v: number; /** 배가 가라앉는 중 — 사람을 거둔다 */ gone: boolean };
export type OtherCap = { boats: number; mate?: Mate | null; heroes: number; hide: boolean; /** 대포를 보인다(바다 스위치) */ gun?: boolean; /** 내가 겨눈 배 — 이름표 아래에 체력 막대를 그린다 */ aim?: string | null; focus?: string | null; act?: (tag: string) => OtherAct | null; /** 대결 상대가 지금 하는 놀이 몸짓 */ antic?: Antic | null; /** 대결 상대가 물고기를 낚아 들고 있나 — 모르면(쓰레기 · 세지 않는 물고기) 빈손을 들지 않고 편하게 선다 */ holds?: boolean; /** 그 물고기 모델이 다 왔나 — 올 때까지는 낚싯대를 치켜든 채 기다린다(빈손을 들지 않는다) */ got?: boolean; /** 움직임 줄이기 */ still?: boolean; /** 먼 사람 이름표를 거둔다 — 낚시 판이 도는 동안(가까이 당긴 화면에서 내 캐릭터 · 잡은 물고기를 덮지 않게) */ quiet?: boolean };

/** 말풍선 — 흰 판에 짙은 글씨 + 아래 꼬리(2 · 3단계) */
function bubbleTag(text: string, big: boolean): T.Sprite {
  const c = document.createElement("canvas"); c.width = 384; c.height = 112;
  const g = c.getContext("2d");
  if (g) {
    g.font = "700 34px system-ui, -apple-system, sans-serif"; const w = Math.min(368, g.measureText(text).width + 44), x = (384 - w) / 2;
    g.fillStyle = big ? "#ffe9a8" : "#ffffff"; g.beginPath(); g.roundRect(x, 6, w, 74, 30); g.fill();
    g.beginPath(); g.moveTo(178, 78); g.lineTo(192, 104); g.lineTo(206, 78); g.fill();
    g.fillStyle = "#16283a"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 192, 44, 330);
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = untoned(new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false })));
  s.renderOrder = 21; return s;
}
/** 이름표 그림 — 둥근 판에 닉네임 */
function nameTag(text: string): T.Sprite {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  if (g) {
    g.font = "600 30px system-ui, -apple-system, sans-serif"; const w = Math.min(244, g.measureText(text).width + 34), x = (256 - w) / 2;
    g.fillStyle = "rgba(10,28,44,.62)"; g.beginPath(); g.roundRect(x, 8, w, 48, 24); g.fill();
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 33, 220);
  }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
  const s = untoned(new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false })));
  s.renderOrder = 20; return s;
}
function dropTag(s: T.Sprite) { s.material.map?.dispose(); s.material.dispose(); }
/** 체력 막대의 한 겹 — 단색 띠(이름표와 같은 겹 순서) */
function barTag(color: number, opacity: number, order: number): T.Sprite { const s = untoned(new T.Sprite(new T.SpriteMaterial({ color, opacity, transparent: true, depthWrite: false, toneMapped: false, fog: false }))); s.renderOrder = order; s.visible = false; return s; }
/** 남은 체력의 색 — 넉넉하면 풀빛, 절반 아래 노랑, 3분의 1 아래 빨강 */
export const hpTint = (pct: number): number => (pct > 50 ? 0x6fe08a : pct > 33 ? 0xffd27a : 0xff6b5e);

export class Others {
  /** 배 · 사람(물에 비치는 판에도 넣는다) */
  root = new T.Group();
  /** 이름표(물에 비치지 않게 따로) */
  labels = new T.Group();
  private slots = new Map<string, Slot>();
  private life: SeaLife; private mat: T.Material; private warm: (o: T.Object3D) => void; private warmed = false;
  /** 대결 상대의 낚싯줄 · 찌 */
  /** 끌려가는 대물 — 같이 탄 짝의 줄은 앞에서 끄는 물고기로 간다 */ pull: { x: number; z: number } | null = null;
  private cord = new Cord(14, cordMaterial(0xf4f1e8, 0.8, 1.8)); private line = this.cord.mesh;
  private bob = new T.Mesh(new T.SphereGeometry(0.13, 12, 8), new T.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.5 }));
  /** 대결 상대 줄 · 찌(던진 거리까지) — 매 프레임 새 객체를 만들지 않게 하나를 둔다 */
  private fg: Gear = { cord: this.cord, line: this.line, bob: this.bob, cast: 12 };
  private fa = { x: 0, y: 0, z: 0, dx: 0, dz: 0 }; private focusAt: { x: number; y: number; z: number; dx: number; dz: number } | null = null;
  /** 이번 프레임에 그린 대결 상대 사람(가라앉아 숨었으면 null) */
  private fh: Hero | null = null;
  constructor(life: SeaLife, mat: T.Material, warm: (o: T.Object3D) => void) {
    this.life = life; this.mat = mat; this.warm = warm;
    this.line.frustumCulled = false; this.line.visible = this.bob.visible = false; this.root.add(this.line, this.bob);
  }
  /** 이번 프레임에 그린 남의 배 — 돌고래 · 날치를 그 배에도 붙인다(scene · life) */
  seen: { t: string; x: number; z: number; /** 부딪혀 밀려나는 빠르기(m/s) */ wx: number; wz: number; h: number; v: number; len: number; beam: number; /** 닻을 내린 배 — 밀리지 않는다 */ fish: boolean; pod: boolean; hp?: number }[] = [];
  /** 대결 상대 사람의 자리와 던지는 쪽(물 위 평면) — 없으면 null */
  focus() { return this.focusAt; }
  private fboat: BoatModel | null = null;
  /** 대결 상대 배의 등불 자리 — 밤 대결에서 상대 쪽 반을 그리는 동안 등불 빛을 이리로 옮긴다(2026-12-30) */
  lampAt(out: T.Vector3) { const m = this.focusAt && this.fboat; return m ? m.root.localToWorld(out.copy(m.lamp)) : null; }
  /** 대결 상대의 왼손 자리 — 아직 안 그렸으면 null */
  palm(out: T.Vector3) { return this.fh && this.focusAt ? this.fh.palm(out) : null; }
  /** 대결 상대의 왼 팔꿈치 */
  elbow(out: T.Vector3) { return this.fh && this.focusAt ? this.fh.elbow(out) : null; }
  /** 대결 상대의 얼굴 자리 */
  faceAt(out: T.Vector3) { return this.fh && this.focusAt ? this.fh.faceAt(out) : null; }
  /** 대결 상대가 건져 올린 물고기의 자리 — 뱃전 앞 물에서 두 손까지. 찌는 카메라 뒤(물 위에서 앞모습을 본다)라 거기서 오면 끝 순간에만 툭 나타났다.
   *  건지는 동안은 줄도 물고기까지 잇는다. 그릴 사람이 없으면 false */
  catchAt(tt: number, len: number, lively: boolean, yAt: Y, out: T.Vector3): boolean {
    const h = this.fh, f = this.focusAt; if (!h || !f) return false;
    FROM.set(f.x + f.dx * LIFT.out + f.dz * LIFT.side, 0, f.z + f.dz * LIFT.out - f.dx * LIFT.side); FROM.y = Math.max(yAt(FROM.x, FROM.z), f.y - LIFT.deck);
    h.root.localToWorld(handSpot(len, out)); hoistPath(FROM, out.x, out.y, out.z, tt, lively, out);
    if (lively && tt < HOIST_S && h.rod.visible) { const tip = h.root.localToWorld(TIP.copy(h.tip)); this.cord.hang(tip.x, tip.y, tip.z, out.x, out.y, out.z); this.line.visible = true; }
    return true;
  }

  /** 그 사람 배 위에 말풍선(보이는 사람만 — 멀리 있으면 버린다). big = 자랑(노란 판 · 사람이 기뻐한다) */
  bubble(tag: string, text: string, ms: number, big = false): boolean {
    const s = this.slots.get(tag); if (!s) return false;
    if (s.bub) { this.labels.remove(s.bub); dropTag(s.bub); }
    s.bub = bubbleTag(text, big); s.until = Date.now() + ms; if (big) s.glad = 2.4; this.labels.add(s.bub); return true;
  }
  /** 그 사람이 몸짓을 한다(사람을 그리는 거리 안일 때만 보인다) */
  emote(tag: string, k: EmoteKey, a?: string): boolean { const s = this.slots.get(tag); if (!s) return false; s.em = { k, at: Date.now(), a }; s.glad = Math.max(s.glad, 1.2); return !!s.hero; }
  /** 그 사람 배의 자리(세상 좌표) — 축포를 띄울 곳. 그리지 않는 사람이면 null */
  spot(tag: string, out: T.Vector3): T.Vector3 | null { const s = this.slots.get(tag); if (!s || !s.boat.root.visible) return null; return s.boat.root.getWorldPosition(out); }
  /** 모든 사람의 지금 자리(그리지 않는 사람도 — 대포가 겨눌 곳 · 포탄이 나오는 곳, 2026-12-23). down 은 가라앉는 중 · 사라진 배 */
  private pos = new Map<string, { t: string; x: number; z: number; h: number; v: number; down: boolean; hp?: number; wd?: string; sk?: { t: number; roll: number; gone: boolean } | null }>();
  wreckOf(tag: string) { return this.slots.get(tag)?.wreck ?? null; }
  where(tag: string) { return this.pos.get(tag) ?? null; }
  /** 그리고 있는 그 배의 길이(m) — 그리지 않는 배면 돛단배쯤 */
  lengthOf(tag: string) { return this.slots.get(tag)?.boat.len ?? 8; }
  /** 그리고 있는 배가 부딪혀 기우뚱한다 — (nx, nz) 밀리는 쪽 · k 세기 · shove 그림만 밀려나는 빠르기(m/s, 진짜 자리는 그 사람 소식이 온다) */
  knock(tag: string, nx: number, nz: number, k: number, shove: number) { const s = this.slots.get(tag); if (s && s.boat.root.visible) s.rock.kick(nx, nz, -s.boat.root.rotation.y, k, s.boat.len, shove); }
  /** 맞닿은 채 밀려난다 — 기우뚱과 달리 연출이 아니라 막히지 않으려는 것이라 움직임 줄이기에서도 한다 */
  shove(tag: string, dx: number, dz: number, vx: number, vz: number) { this.slots.get(tag)?.rock.push(dx, dz, vx, vz); }
  /** 그리고 있는 배의 대포(안 그리면 null) */
  gun(tag: string): Gun | null { const s = this.slots.get(tag); return s && s.boat.root.visible ? s.gun ?? null : null; }
  everyone(): ReadonlyMap<string, { t: string; x: number; z: number; h: number; v: number; down: boolean; hp?: number }> { return this.pos; }
  /** 확인용 — 지금 그리는 배 · 사람 수 */
  shown() { let heroes = 0; for (const s of this.slots.values()) if (s.hero) heroes++; return { boats: this.slots.size, heroes, far: this.far.size }; }
  /** 배를 그리지 않는 사람(800m 밖 · 칸이 모자라 밀린 사람)의 이름표 — tag → 지금 적힌 글 */
  private far = new Map<string, { label: T.Sprite; text: string }>();
  /** 겨눈 배의 체력 막대(2026-12-23) — 이름표 바로 아래 한 줄. 체력을 알려 주지 않는 배(옛 화면)는 그리지 않는다 */
  private hpBar: [T.Sprite, T.Sprite] | null = null;
  private aimBar(at: { x: number; y: number; z: number; k: number; hp: number } | null) {
    if (!at) { if (this.hpBar) this.hpBar[0].visible = this.hpBar[1].visible = false; return; }
    if (!this.hpBar) { this.hpBar = [barTag(0x0a1c2c, 0.7, 21), barTag(0xffffff, 1, 22)]; this.labels.add(this.hpBar[0], this.hpBar[1]); }
    const [bg, fill] = this.hpBar, w = at.k * 2.6, h = at.k * 0.2, f = Math.max(0.02, Math.min(1, at.hp / 100));
    bg.visible = fill.visible = true; bg.position.set(at.x, at.y, at.z); bg.scale.set(w + h * 0.5, h * 1.5, 1);
    // 채운 띠는 같은 자리에 두고 닻점(center)만 옮겨 왼쪽 끝을 맞춘다 - 카메라가 어디를 보든 왼쪽부터 줄어든다
    fill.position.set(at.x, at.y, at.z); fill.scale.set(w * f, h, 1); fill.center.set(0.5 / f, 0.5); fill.material.color.setHex(hpTint(at.hp));
  }

  update(list: readonly OtherSrc[], now: number, dt: number, t: number, me: { x: number; z: number }, y: Y, night: number, cap: OtherCap) {
    this.root.visible = this.labels.visible = !cap.hide;
    // 자리는 모두 이어 그린다(보이지 않는 사람도 — 다시 보일 때 튀지 않게)
    const at = list.map((o) => ({ o, p: o.track.step(now, dt) })), mate = cap.mate ?? null, aboard: { o: OtherSrc; p: { x: number; z: number; h: number; v: number }; host: string | null }[] = [];
    // 남의 배에 탄 사람(lib/seacrew) — 제 배는 그리지 않고 모는 사람의 자리를 제 자리로 쓴다. 모는 사람이 아직 안 보이면 예전처럼 제 배로
    for (let i = at.length - 1; i >= 0; i--) { const e = at[i], on = mate?.t === e.o.t ? null : e.o.on?.() ?? null; if (mate?.t === e.o.t) { aboard.push({ o: e.o, p: mate.drives ? e.p : { x: me.x, z: me.z, h: mate.h, v: mate.v }, host: null }); at.splice(i, 1); } else if (on) { const h = at.find((q) => q.o.t === on) ?? (mate?.t === on ? aboard.find((q) => q.o.t === on) : undefined); if (h && !h.o.on?.()) { aboard.push({ o: e.o, p: h.p, host: on }); at.splice(i, 1); } } }
    const all = at.map((e) => ({ ...e, d: Math.hypot(e.p.x - me.x, e.p.z - me.z) })), near = all.filter((e) => e.d < BOAT_RANGE).sort((a, b) => a.d - b.d).slice(0, cap.boats);
    // 대결 상대는 멀어도 · 칸이 차도 늘 그린다(맨 앞에 — 사람을 먼저 짓는다)
    this.pos.clear(); for (const e of all) this.pos.set(e.o.t, { t: e.o.t, x: e.p.x, z: e.p.z, h: e.p.h, v: e.p.v, down: !!e.o.sink?.(), hp: e.o.hp, wd: e.o.wd });
    for (const e of aboard) this.pos.set(e.o.t, { t: e.o.t, x: e.p.x, z: e.p.z, h: e.p.h, v: e.p.v, down: true, hp: e.o.hp, wd: e.o.wd, sk: e.o.sink?.() ?? null }); // 탄 사람은 겨누지 않는다 — 배를 모는 쪽만
    const fo = cap.focus ? all.find((e) => e.o.t === cap.focus) : undefined; if (fo) { const i = near.indexOf(fo); if (i >= 0) near.splice(i, 1); near.unshift(fo); }
    this.focusAt = null; this.fh = null; this.line.visible = this.bob.visible = false; this.seen = [];
    const keep = new Set(near.map((e) => e.o.t)); for (const e of aboard) if (e.host === null || keep.has(e.host)) keep.add(e.o.t);
    for (const [tag, s] of this.slots) if (!keep.has(tag)) this.drop(tag, s);
    this.farTags(all, keep, me, y, cap.hide || !!cap.focus || !!cap.quiet);
    if (cap.hide) { for (const r of this.slots.values()) if (r.seat) r.boat.root.visible = false; this.aimBar(null); return; }
    let built = false, heroes = 0, aimAt: { x: number; y: number; z: number; k: number; hp: number } | null = null;
    for (const { o, p, d } of near) {
      let s = this.slots.get(o.t);
      if (s && s.boat.key !== o.b) { this.drop(o.t, s); s = undefined; }
      if (!s) {
        const had = this.life.has(o.b), boat = this.life.lend(o.b, !built); if (!boat) continue; if (!had) built = true;
        const label = nameTag(o.n); s = { boat, hero: null, look: "", label, name: o.n, t: 0, bub: null, until: 0, glad: 0, em: null, gear: null, pitch: 0, roll: 0, rock: new Lurch(), fresh: true, furl: 0, rail: 0, list: listOf(o.wd ?? "", o.hp), sag: sagOf(o.hp, boat.len) }; this.slots.set(o.t, s); this.root.add(boat.root); this.labels.add(label);
        if (!this.warmed) { this.warmed = true; this.warm(label); }
      }
      if (s.name !== o.n) { this.labels.remove(s.label); dropTag(s.label); s.label = nameTag(o.n); s.name = o.n; this.labels.add(s.label); }
      // 배 — 그 사람 화면의 자기 배와 같은 식으로 물결에 얹는다(앞뒤 · 좌우 물 높이로 기울이고 같은 빠르기로 따라간다 — scene.place3d)
      if (o.t === cap.focus && !s.own) this.closeUp(s, o.b);
      const m = s.boat, e0 = m.len * 0.36, bw = m.beam * 0.42, hx = Math.cos(p.h), hz = Math.sin(p.h), a0 = y(p.x + hx * e0, p.z + hz * e0), a1 = y(p.x - hx * e0, p.z - hz * e0), b0 = y(p.x - hz * bw, p.z + hx * bw), b1 = y(p.x + hz * bw, p.z - hx * bw), yc = y(p.x, p.z), big = m.len > 15;
      const trim = (o.b === "speed" ? 0.13 : o.b === "raft" ? 0.02 : 0.045) * Math.min(1, p.v / 20), wantP = Math.atan2(a0 - a1, e0 * 2) + trim, wantR = Math.atan2(b0 - b1, bw * 2) * 0.8;
      if (s.fresh) { s.pitch = wantP; s.roll = wantR; s.fresh = false; } s.pitch += (wantP - s.pitch) * (1 - Math.exp(-dt * (big ? 2.2 : 6))); s.roll += (wantR - s.roll) * (1 - Math.exp(-dt * (big ? 2 : 5)));
      s.rock.step(dt); m.root.position.set(p.x + s.rock.sx, (a0 + a1) / 2 * 0.6 + yc * 0.4, p.z + s.rock.sz); m.root.rotation.set(s.roll + s.rock.r, -p.h, s.pitch + s.rock.p, "YZX"); m.setNight(night); for (const r of m.spin) if (r.userData.rate) r.rotation.y = t * loopRate(r.userData.rate); else r.rotation.y = t * SPIN; { const gk = o.g ?? "wood"; if (s.gun === undefined || s.gun?.kind !== gk) s.gun = mountGun(m.root, gk); } if (s.gun) { s.gun.root.visible = !!cap.gun; s.gun.step(dt); }
      // 가라앉기 — 그 사람 화면과 같은 몸짓(처음 1.4초에 옆으로 뒤집히고 점점 빨리 물속으로), 다 가라앉으면 집에서 다시 나올 때까지 숨긴다
      const sk = o.sink?.() ?? null; m.root.visible = !sk?.gone; if (!sk) this.seen.push({ t: o.t, x: p.x + s.rock.sx, z: p.z + s.rock.sz, wx: s.rock.wx, wz: s.rock.wz, h: p.h, v: p.v, len: m.len, beam: m.beam, fish: o.s === "fish" || !!o.fishing?.(), pod: !!o.pod?.(), hp: o.hp });
      if (sk && !sk.gone) { const k = Math.min(1, sk.t / SINK_S), r = Math.min(1, sk.t / 1.4); m.root.position.y -= k * k * (m.len * 0.35 + 3.5); m.root.rotation.x += r * r * (3 - 2 * r) * 1.35 * sk.roll; m.root.rotation.z += Math.min(1, sk.t / 2.5) * 0.45; }
      // 부서진 배 — 그 사람이 알려 준 체력(q)과 구멍 자리(d)로, 그 사람 화면과 같은 모습
      { const pct = cap.gun ? o.hp ?? 100 : 100, wd = o.wd ?? "", still = o.s === "fish" || !!o.fishing?.(); s.list += (listOf(wd, pct) * (still ? 0.4 : 1) - s.list) * (1 - Math.exp(-dt * 1.6)); s.sag += (sagOf(pct, m.len) - s.sag) * (1 - Math.exp(-dt * 1.2)); m.root.rotation.x += s.list; m.root.position.y -= s.sag; if (pct < 100 || s.wreck) { s.wreck ??= new Wreck(hulkOf(m)); s.wreck.set(wd, pct); s.wreck.place(); } }
      // 사람 — 가까운 사람만, 한 프레임에 한 명만 짓는다
      const isFocus = o.t === cap.focus; this.trim(s, o.s === "fish" || isFocus || !!o.fishing?.(), isFocus, dt, !!cap.still);
      const want = isFocus || (d < HERO_RANGE && heroes < cap.heroes), key = want ? lookKey(o.l) : "";
      if (s.hero && (!want || s.look !== key)) { m.root.remove(s.hero.root); s.hero.dispose(); s.hero = null; s.look = ""; }
      if (want && !s.hero && (!built || isFocus)) { built = true; s.hero = new Hero(o.l, this.mat); s.look = key; m.root.add(s.hero.root); }
      // 줄 · 찌는 먼저 거두고 place() 가 낚는 중일 때만 다시 켠다 — 사람을 내리거나 대결 상대가 되면 남의 줄이 바다에 굳어 남았다(2026-12-21)
      if (s.gear) s.gear.line.visible = s.gear.bob.visible = false;
      if (s.hero) {
        // 낚는 사람인가 — presence 값(o.s)이 늦거나 빠져도 대결 상대 · 낚시 몸짓 소식으로 안다(2026-12-19 대결 상대가 서 있기만 하던 것)
        heroes++; s.t += dt; const fish = o.s === "fish" || isFocus || !!o.fishing?.(), at3 = fish ? m.spot : m.helm;
        s.hero.root.position.copy(at3); if (fish) s.hero.root.position.z = Math.abs(at3.z); s.hero.root.rotation.y = fish ? -Math.PI / 2 : 0;
        s.glad = Math.max(0, s.glad - dt); const act = fish ? (isFocus ? cap.act?.(o.t) ?? null : null) ?? o.act?.() ?? null : null;
        // 대결 상대의 두 손(2026-12-28) — 낚은 물고기를 알면 내 쪽과 같은 박자로 뽑아 올려 들고, 모르면(쓰레기 · 세지 않는 물고기) 빈손을 들지 않는다
        const up = act?.phase === "landed", bare = up && isFocus && !cap.holds, hold = up && isFocus && !!cap.holds, late = hold && !cap.got;
        const hs: HeroState = { mode: fish ? "fish" : "helm", pose: m.pose, phase: act ? (bare || (late && cap.still) ? "idle" : act.phase) : fish ? "wait" : "idle", t: act ? (late ? Math.min(0.45, act.t) : act.t) : s.t, power: act?.power ?? 0, tension: act?.tension ?? 0, hold: act?.hold ?? false, lean: act?.lean ?? 0, surge: false, steer: 0, speed: p.v, boost: false, show: !act || !up || bare || late ? 0 : hold ? Math.min(1, Math.max(0, (act.t - 0.55) / 0.5)) : Math.min(1, act.t * 1.5), haul: hold && !cap.still, time: t + p.x * 0.01, glad: s.glad > 0 || (up && !bare && !late), emote: s.em ? { k: s.em.k, t: (now - s.em.at) / 1000, still: !!cap.still, card: s.em.a } : null, antic: isFocus && !cap.still ? cap.antic ?? null : null };
        s.hero.update(hs, dt, DOWN);
        if (isFocus || act) this.place(s, s.hero, act, t, y, isFocus); if (isFocus) this.fh = m.root.visible ? s.hero : null; // 몸 · 찌의 흔들림은 바다 시계(t) — 두 화면이 같게. 2시간 넘김에 한 번 살짝 튀는 것은 받아들인다(2026-12-21)
      }
      // 이름표 — 멀어도 읽히게 거리만큼 키운다 · 배를 맞댈 만큼 가까우면 그만큼 작게(1.4 로 두었더니 화면 절반을 덮었다). 10 은 카메라가 내 배 뒤에 선 거리
      const k = Math.max(0.5, Math.min(16, (d + 10) * 0.032)); s.label.scale.set(k * 4, k, 1); const lx = p.x + s.rock.sx, lz = p.z + s.rock.sz; /* 밀려난 배를 따라간다 */ s.label.position.set(lx, m.len * 0.18 + 3.4 + k * 0.6, lz);
      if (cap.gun && cap.aim === o.t && typeof o.hp === "number" && o.hp > 0 && s.boat.root.visible) aimAt = { x: lx, y: s.label.position.y - k * 0.66, z: lz, k, hp: o.hp };
      if (s.bub) { if (now > s.until) { this.labels.remove(s.bub); dropTag(s.bub); s.bub = null; } else { const bk = Math.max(Math.min(2.4, k * 1.7), k); s.bub.scale.set(bk * 3.4, bk, 1); s.bub.position.set(lx, s.label.position.y + (k + bk) * 0.55, lz); } }
    }
    for (const e of aboard) built = this.sit(e.o, e.p, e.host, mate, me, built, now, dt, t, y, cap) || built;
    this.aimBar(aimAt);
  }
  /** 남의 배(또는 내 배)에 탄 사람 — 그 배 위에 사람만 세운다. 말풍선 · 몸짓 · 이름표 · 낚싯줄은 제 배에 있을 때와 같은 칸을 쓴다. 새로 지었으면 true */
  private sit(o: OtherSrc, p: { x: number; z: number }, host: string | null, mate: Mate | null, me: { x: number; z: number }, built: boolean, now: number, dt: number, t: number, y: Y, cap: OtherCap): boolean {
    const hs0 = host === null ? null : this.slots.get(host), m = host === null ? mate?.model : hs0?.boat, up0 = host === null ? mate?.root : hs0?.boat.root; let s = this.slots.get(o.t);
    if (s && (!m || s.seat !== m)) { this.drop(o.t, s); s = undefined; } if (!m || !up0) return false;
    if (!s) { const root = new T.Group(), label = nameTag(o.n); up0.add(root); s = { boat: { ...m, root, spin: [], sails: [], oars: [], rails: [] }, seat: m, hero: null, look: "", label, name: o.n, t: 0, bub: null, until: 0, glad: 0, em: null, gear: null, pitch: 0, roll: 0, rock: new Lurch(), fresh: true, furl: 0, rail: 0, list: 0, sag: 0 }; this.slots.set(o.t, s); this.labels.add(label); }
    if (s.name !== o.n) { this.labels.remove(s.label); dropTag(s.label); s.label = nameTag(o.n); s.name = o.n; this.labels.add(s.label); }
    const d = Math.hypot(p.x - me.x, p.z - me.z), want = d < HERO_RANGE, key = want ? lookKey(o.l) : ""; let made = false;
    if (s.hero && (!want || s.look !== key)) { s.boat.root.remove(s.hero.root); s.hero.dispose(); s.hero = null; s.look = ""; }
    if (want && !s.hero && !built) { made = true; s.hero = new Hero(o.l, this.mat); s.look = key; s.t = 0; s.boat.root.add(s.hero.root); }
    s.boat.root.visible = !(host === null && mate?.gone); if (s.gear) s.gear.line.visible = s.gear.bob.visible = false;
    const drives = host === null && !!mate?.drives, side = host === null ? mate?.side ?? 1 : 1, k = Math.max(0.5, Math.min(16, (d + 10) * 0.032)); let lx = p.x, ly = (hs0 ? hs0.label.position.y + k * 1.05 : 4), lz = p.z;
    if (s.hero) {
      s.t += dt; s.glad = Math.max(0, s.glad - dt); const h = s.hero, fish = o.s === "fish" || !!o.fishing?.(), act = fish ? o.act?.() ?? null : null, up = act?.phase === "landed", hop = cap.still ? 1 : Math.min(1, s.t / 0.55);
      if (drives) h.root.position.copy(fish ? m.spot : m.helm); else if (fish) crewSpot(m.key, side, h.root.position); else rideSpot(m.key, h.root.position);
      if (drives && fish) h.root.position.z = Math.abs(m.spot.z) * side; h.root.position.y += Math.sin(hop * Math.PI) * 0.55;
      h.root.rotation.y = fish ? -side * Math.PI / 2 : drives || cap.still ? 0 : Math.sin(t * 0.31 + 1) * 0.4; // 서서 주위를 둘러본다
      const hs: HeroState = { mode: fish || !drives ? "fish" : "helm", rider: !fish && !drives, pose: m.pose, phase: act ? act.phase : "idle", t: act ? act.t : s.t, power: act?.power ?? 0, tension: act?.tension ?? 0, hold: act?.hold ?? false, lean: act?.lean ?? 0, surge: false, steer: 0, speed: 0, boost: false, show: up ? Math.min(1, act!.t * 1.5) : 0, time: t + 3, glad: s.glad > 0 || up, emote: s.em ? { k: s.em.k, t: (now - s.em.at) / 1000, still: !!cap.still, card: s.em.a } : null, antic: null };
      h.update(hs, dt, DOWN); if (act) this.place(s, h, act, t, y, false, host === null ? this.pull : null); if (host === null) { h.root.updateWorldMatrix(true, false); h.root.getWorldPosition(V); lx = V.x; ly = V.y + 2.15 + k * 0.6; lz = V.z; }
    }
    s.label.scale.set(k * 4, k, 1); s.label.position.set(lx, ly, lz);
    if (s.bub) { if (now > s.until) { this.labels.remove(s.bub); dropTag(s.bub); s.bub = null; } else { const bk = Math.max(Math.min(2.4, k * 1.7), k); s.bub.scale.set(bk * 3.4, bk, 1); s.bub.position.set(lx, ly + (k + bk) * 0.55, lz); } }
    return made;
  }
  /** 낚시하는 사람의 자리 · 던지는 쪽, 그리고 낚싯줄 · 찌 — 대결 상대는 화면 나누기용 자리도 남긴다. 줄 · 찌는 사람마다 따로(바다에서 낚시하는 사람 모두) */
  private place(s: Slot, h: Hero, act: OtherAct | null, t: number, yAt: Y, focus: boolean, to: { x: number; z: number } | null = null) {
    h.root.updateWorldMatrix(true, false); h.root.getWorldPosition(V); W.set(1, 0, 0).transformDirection(h.root.matrixWorld); W.y = 0; W.normalize();
    if (focus) { this.fboat = s.boat; const f = this.fa; f.x = V.x; f.y = V.y; f.z = V.z; f.dx = W.x; f.dz = W.z; this.focusAt = f; }
    const gear = focus ? this.fg : (s.gear ??= this.makeGear());
    const P = act?.phase; if (!P || P === "idle" || P === "landed" || P === "lost") return;
    if (P === "power") { gear.cast = 6 + Math.max(0, Math.min(1, act.power)) * 16; return; }
    const tip = h.root.localToWorld(TIP.copy(h.tip)), fly = P === "fly" ? Math.min(1, act.t / 0.9) : 1;
    let r = gear.cast * fly; if (P === "fight") r *= 0.55 + 0.45 * (1 - Math.min(1, act.tension));
    const bx = to ? to.x : V.x + W.x * r + (P === "fight" ? Math.sin(t * 3.1) * 0.6 : 0), bz = to ? to.z : V.z + W.z * r, dip = P === "bite" ? (Math.sin(t * 17) > 0.2 ? 0.12 : 0) : P === "fight" ? 0.1 : 0;
    const sea = yAt(bx, bz), by = P === "fly" ? tip.y + Math.sin(fly * Math.PI) * 3 + fly * (sea - tip.y) : sea + 0.06 - dip;
    gear.bob.position.set(bx, by, bz); gear.cord.hang(tip.x, tip.y, tip.z, bx, by, bz, P === "fight" ? 0.12 * (1 - Math.min(1, act.tension)) : P === "fly" ? 0.4 : 0.9, sea + 0.03);
    gear.bob.visible = true; gear.line.visible = h.rod.visible; // 몸짓 중 대를 내려놓으면 줄도 거둔다
  }
  private makeGear(): Gear {
    const cord = new Cord(8, this.cord.mesh.material), line = cord.mesh, bob = new T.Mesh(this.bob.geometry, this.bob.material);
    line.frustumCulled = false; line.visible = bob.visible = false; this.root.add(line, bob); return { cord, line, bob, cast: 12 };
  }
  /** 바다 어디에 있든 보이게(2026-12-22) — 배를 그리지 않는 사람은 그 사람 쪽에 '이름 · 거리' 이름표를 세운다. 멀면 그 방향 FAR_TAG_AT 에(그 거리의 배는 점보다 작다).
      섬 · 내 배에 가리지 않게 깊이를 보지 않는다. 옷 갈아입기 · 대결 중엔 거둔다 */
  private farTags(all: readonly { o: OtherSrc; p: { x: number; z: number }; d: number }[], keep: ReadonlySet<string>, me: { x: number; z: number }, y: Y, off: boolean) {
    const want = new Map<string, { text: string; x: number; z: number; d: number }>();
    if (!off) for (const e of all) { if (keep.has(e.o.t) || e.o.sink?.()?.gone) continue; const at = farSpot(me, e.p); want.set(e.o.t, { text: farText(e.o.n, e.d), x: at.x, z: at.z, d: at.d }); }
    for (const [tag, f] of this.far) if (!want.has(tag)) { this.labels.remove(f.label); dropTag(f.label); this.far.delete(tag); }
    for (const [tag, w] of want) {
      let f = this.far.get(tag);
      if (!f || f.text !== w.text) { if (f) { this.labels.remove(f.label); dropTag(f.label); } const label = nameTag(w.text); label.material.depthTest = false; f = { label, text: w.text }; this.far.set(tag, f); this.labels.add(label); }
      const k = Math.max(1.4, w.d * 0.032); f.label.scale.set(k * 4, k, 1); f.label.position.set(w.x, y(w.x, w.z) + 5 + k * 0.9, w.z);
    }
  }
  /** 낚시하는 배는 돛을 접는다(그 사람 화면의 자기 배와 같게 — scene.place3d). 대결 상대 배는 낚시하는 쪽 난간도 내린다 — 대결 화면은 물 쪽에서 앞모습을 봐서
   *  펼친 돛이 화면을 벽처럼 막고 난간이 다리 앞을 지났다(2026-12-27). 빌려 쓴 배라 돌려줄 때(drop) 되돌린다 */
  private trim(s: Slot, fish: boolean, focus: boolean, dt: number, still: boolean) {
    const m = s.boat, e = still ? 1 : 1 - Math.exp(-dt * 2.2), was = s.furl, wasR = s.rail; s.furl += ((fish ? 1 : 0) - s.furl) * e; s.rail += ((focus ? 1 : 0) - s.rail) * (still ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(s.furl - was) > 1e-5) { furlSails(m, s.furl); }
    if (Math.abs(s.rail - wasR) > 1e-5) { const r = m.rails[1], k = s.rail * s.rail * (3 - 2 * s.rail); if (r) { r.position.y = -RAIL_DROP * k; r.visible = s.rail < 0.999; } } /* 사람은 늘 +z 쪽 뱃전에 선다(아래 at3) */
  }
  /** 접은 돛 · 내린 난간을 처음대로 — 빌린 배를 돌려주기 전에 */
  private untrim(s: Slot) { if (s.furl <= 0 && s.rail <= 0) return; s.furl = 0; s.rail = 0; const m = s.boat; furlSails(m, 0); const r = m.rails[1]; if (r) { r.position.y = 0; r.visible = true; } }
  /** 대결 상대의 배는 가까이서 보는 모델로 바꾼다(2026-12-27) — 오가는 배(far)는 난간이 뱃몸과 한 통이라 내릴 수 없고 잔부품도 빠져 있는데, 대결 화면은 상대를 바로 앞에서 본다.
   *  한 번 짓는 값은 대결 3초 세기 동안 치른다. 재질 종류는 내 배와 같아 셰이더를 새로 굽지 않는다. 그림자는 오가는 배처럼 드리우지 않는다 */
  private closeUp(s: Slot, key: string) {
    const old = s.boat, nb = makeBoat(key); this.clearSeats(old); nb.root.traverse((o) => { o.castShadow = false; });
    if (s.hero) { old.root.remove(s.hero.root); nb.root.add(s.hero.root); } if (s.gun) s.gun.root.visible = false; s.gun = undefined;
    this.untrim(s); s.wreck?.free(); s.wreck = undefined; nb.root.position.copy(old.root.position); nb.root.rotation.copy(old.root.rotation); old.root.visible = true; this.root.remove(old.root); this.life.give(old); this.root.add(nb.root); s.boat = nb; s.own = true;
  }
  /** 이 배에 탄 사람부터 내린다 — 빌린 배를 돌려줄 때 사람이 붙은 채 남지 않게 */
  private clearSeats(b: BoatModel) { for (const [tag, r] of [...this.slots]) if (r.seat === b) this.drop(tag, r); }
  private drop(tag: string, s: Slot) {
    if (s.seat) s.boat.root.removeFromParent(); else this.clearSeats(s.boat);
    this.untrim(s); s.wreck?.free(); s.wreck = undefined;
    if (s.hero) { s.boat.root.remove(s.hero.root); s.hero.dispose(); }
    if (s.bub) { this.labels.remove(s.bub); dropTag(s.bub); }
    if (s.gear) { this.root.remove(s.gear.line, s.gear.bob); s.gear.line.geometry.dispose(); }
    if (s.gun) s.gun.root.visible = false; s.boat.root.visible = true; this.root.remove(s.boat.root); if (s.own) disposeTree(s.boat.root); else if (!s.seat) this.life.give(s.boat); this.labels.remove(s.label); dropTag(s.label); this.slots.delete(tag);
  }
  dispose() { for (const [tag, s] of [...this.slots]) this.drop(tag, s); for (const f of this.far.values()) { this.labels.remove(f.label); dropTag(f.label); } this.far.clear(); if (this.hpBar) { for (const b of this.hpBar) { this.labels.remove(b); b.material.dispose(); } this.hpBar = null; } this.line.geometry.dispose(); (this.line.material as T.Material).dispose(); this.bob.geometry.dispose(); (this.bob.material as T.Material).dispose(); }
}
