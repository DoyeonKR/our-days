/* 내 캐릭터 — 관절은 두 마디 팔다리(손 · 발 자리를 정하면 팔꿈치 · 무릎이 따라온다). 앞 +X, 발바닥 y 0.
 * 자세는 낚시 한 판의 단계(voyageround)와 배 모는 방법에서 나온다. 낚싯대는 힘에 따라 휘고 줄은 실제 찌까지 이어진다. */
import * as T from "three";
import { untoned } from "./post.ts";
import type { RoundPhase } from "../voyageround.ts";
import type { HelmPose } from "./boats.ts";
import type { Outfit } from "../voyagewear.ts";
import { ARM, HIP, LEG, NECK, RODS, ROD_FORM, SHOULDER, armKits, drapesOf, headKit, legKits, torsoKit, smileOf } from "./figure.ts";
import { Drape } from "./drape.ts";
import { caneGeo } from "./noelwear.ts";
import { ANTIC_S, type Antic } from "../duelplay.ts";
import { EMOTE_S, type EmoteKey } from "../seaemotes.ts";
import { asset } from "../base.ts";
import { Kit, clad, solid } from "./kit.ts";
import { dress } from "./matter.ts";

/* 물고기 들기 그림 — 모든 사람이 같은 열쇠면 한 장을 나눠 쓴다. 너무 쌓이면 오래된 것부터 버린다(쓰는 중이면 다음 그리기에 다시 올라간다) */
const CARDS = new Map<string, T.Texture>();
function cardTex(key: string): T.Texture {
  let x = CARDS.get(key); if (x) { CARDS.delete(key); CARDS.set(key, x); return x; }
  x = new T.TextureLoader().load(asset(`/aqua/fish/${key}.webp`)); x.colorSpace = T.SRGBColorSpace; CARDS.set(key, x);
  if (CARDS.size > 16) { const [k0, t0] = CARDS.entries().next().value as [string, T.Texture]; CARDS.delete(k0); t0.dispose(); }
  return x;
}
const DOWN = new T.Vector3(0, -1, 0), A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(), K = new T.Vector3(), Q = new T.Quaternion();
/** Hero.update 전용 자리 벡터 — 한 번에 한 사람만 계산하므로 같이 쓴다(bend 가 쓰는 A · B · D · K 와 따로) */
const HP = new T.Vector3(), FT = new T.Vector3(), PL = new T.Vector3(), RS = new T.Vector3(), LS = new T.Vector3(), DIR = new T.Vector3(), BASE = new T.Vector3(), HR = new T.Vector3(), HL = new T.Vector3(), TMP = new T.Vector3(), PR = new T.Vector3(), PLF = new T.Vector3(), TR = new T.Vector3(), TL = new T.Vector3();
const LEG_Z = [[0, 0.088], [1, -0.088]] as const;
type Limb = { up: T.Object3D; low: T.Object3D; end: T.Object3D; l1: number; l2: number };
/** 어깨(a) · 손(b) · 팔꿈치가 굽는 쪽(pole) → 두 마디를 놓는다 */
function bend(l: Limb, a: T.Vector3, b: T.Vector3, pole: T.Vector3) {
  D.copy(b).sub(a); let d = D.length(); const max = (l.l1 + l.l2) * 0.999; if (d > max) { D.multiplyScalar(max / d); d = max; } D.normalize();
  const c = Math.max(-1, Math.min(1, (l.l1 ** 2 + d ** 2 - l.l2 ** 2) / (2 * l.l1 * Math.max(d, 1e-4)))), h = l.l1 * Math.sqrt(1 - c * c); K.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); const e = A.copy(a).addScaledVector(D, l.l1 * c).addScaledVector(K, h);
  l.up.position.copy(a); l.up.quaternion.setFromUnitVectors(DOWN, B.copy(e).sub(a).normalize()); const end = K.copy(a).addScaledVector(D, d); l.low.position.copy(e); l.low.quaternion.setFromUnitVectors(DOWN, B.copy(end).sub(e).normalize()); l.end.position.copy(end);
}
export type HeroState = { mode: "helm" | "fish"; pose: HelmPose; phase: RoundPhase; t: number; power: number; tension: number; hold: boolean; lean: number; surge: boolean; steer: number; speed: number; boost: boolean; show: number; /** 낚아 올리는 중(줄다리기를 이겨 건질 때) — 처음 0.6초는 낚싯대를 치켜들어 물고기를 뽑아 올린다 */ haul?: boolean; time: number; /** 옷 고르는 중 — 카메라를 보고 편하게 선다 */ model?: boolean; /** 남의 배에 얻어 탄 사람 — 낚싯대 없이 편하게 선다(lib/seacrew) */ rider?: boolean; /** 웃는다 */ glad?: boolean;
  /** 몸짓(seaphrases.EMOTES) — 시작한 지 t 초. 낚싯줄을 당기는 동안(던지기 · 입질 · 싸움 · 끌어올림)엔 하지 않는다 */ emote?: { k: EmoteKey; t: number; /** 움직임 줄이기 — 흔들지 않고 그 자세로 멈춰 선다 */ still?: boolean; /** 물고기 들기 — 든 물고기 그림 열쇠(/aqua/fish/<열쇠>.webp) */ card?: string } | null;
  /** 대결 놀이의 몸짓(2026-12-29) — 왼손과 몸만 쓴다. 오른손은 낚싯대를 놓지 않아 낚는 중에도 한다 */ antic?: Antic | null };
/** a 에서 b 까지 매끄럽게 0 → 1 */
const ss = (x: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** 사람에게 쓰는 재질 하나 — 옷을 갈아입어도 다시 만들지 않는다(셰이더를 새로 굽느라 멈칫하지 않게) */
export const heroSkin = () => dress(solid(), "hero", (s) => {
  const f = s.fragmentShader, put = (t: string, a: string, b: string) => { if (!t.includes(a)) throw new Error(`voyage hero: ${a}`); return t.replace(a, () => b); };
  // 사람 살갗의 그림자는 촘촘히 찍는다(2026-12-30) — 엔진 기본(5점)은 화소마다 무작위라 목 · 허벅지에 모래알 같은 점이 박혔다. 사람만 14점
  const soft = T.ShaderChunk.shadowmap_pars_fragment, at = soft.indexOf("shadow = ("), end = soft.indexOf(") * 0.2;", at); if (at < 0 || end < 0) throw new Error("voyage hero: shadow");
  const smooth = soft.slice(0, at) + "shadow = 0.; for ( int i = 0; i < 14; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 14, phi ) * radius * 1.25, shadowCoord.z ) ); shadow /= 14.;" + soft.slice(end + 8);
  // 천 결은 화소보다 촘촘해지면 물결무늬가 된다 — 그만큼 멀어지면 풀고, 큰 구김은 남긴다
  s.fragmentShader = [
    ["#include <shadowmap_pars_fragment>", smooth],
    ["kd==7?1.9:kd==8?2.4:kd==10?1.6", "kd==7?4.6:kd==8?6.:kd==10?4.5"],
    ["c*=(.8+.24*m.b)*(.93+.12*m.g); mR=.95; mH=m.b*.0007;", "float fk=1.-smoothstep(.00025,.0009,max(length(dFdx(g)),length(dFdy(g)))); vec4 m2=texture2D(uMatter,g.xy*.8)*w.z+texture2D(uMatter,g.xz*.8)*w.y+texture2D(uMatter,g.yz*.8)*w.x; c*=mix(.92,.8+.24*m.b,fk)*(.86+.24*m2.g); mR=.95; mH=m.b*.00014*fk+m2.g*.011;"],
    ["c*=.62+.7*m.r; mR=.48; mH=m.r*.004;", "c*=.62+.7*m.r; mR=.68; mH=m.r*.0022;"],
    ["#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float sk=step(7.5,vM.w)*step(vM.w,8.5); float fr=1.-abs(dot(normalize(normal),normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.42,.28)*uSun*sk*(.035+.2*fr*fr)*(1.-uNight)*(1.-uCover*.5); }"],
    ["else if(kd==8){ c*=.965+.06*m.g; mR=.5+.12*m.g; mH=m.g*.0003; }", "else if(kd==8){ float pr=texture2D(uMatter,g.xy*3.1+g.z*2.3).g; c*=(.94+.1*m.g)*(.97+.06*pr); c=mix(c,c*vec3(1.06,.93,.9),.35*smoothstep(.45,.75,m.a)); mR=.44+.16*m.g+.08*pr; mH=m.g*.0003+pr*.00025; }"],
  ].reduce((t, [a, b]) => put(t, a, b), f);
});
export class Hero {
  root = new T.Group(); rod = new T.Group(); tip = new T.Vector3(); hands = new T.Vector3();
  private body = new T.Group(); private head = new T.Group(); private arms: Limb[]; private legs: Limb[]; private rodGeo: T.BufferGeometry; private crank: T.Mesh;
  private s = { pitch: 0.5, yaw: 0, torso: 0, twist: 0, roll: 0, crouch: 0, hipX: 0, headP: 0, headY: 0, bend: 0, reel: 0, fish: 0, pose: 0, calm: 1, look: 0, wrist: 0, emote: 0, antic: 0, grip: 0 };
  private anK: Antic["k"] = "toss"; private anT = 0; /** 쳐내는 쪽 — 화면에서 본 쪽 */ private anD: NonNullable<Antic["dir"]> = "up";
  /** 지금(또는 막 끝난) 몸짓과 그 시각 — 끝난 뒤에도 잠깐 이어 그려 팔이 제자리로 천천히 돌아온다 */
  private emK: EmoteKey = "wave"; private emT = 0; private emStill = false; private emCard = "";
  /** 물고기 들기 때 머리 위에 드는 그림(늘 사진기를 본다) */
  private card = untoned(new T.Sprite(new T.SpriteMaterial({ transparent: true, alphaTest: 0.2, toneMapped: false, depthWrite: false })));
  private mouth: T.Mesh; private smile: (k: number) => void; private smileK = 0; private eyes: T.Mesh; private lids: T.Mesh;
  /** 긴 치마 · 코트 자락 — 두 다리를 함께 감싸는 한 폭(drape.ts) */
  private drapes: Drape[];
  /** 어깨 관절이 벌어진 정도 */
  private wide: number;
  constructor(look: Outfit, m: T.Material) {
    this.wide = SHOULDER.z * (look.body === "f" ? 0.925 : 1);
    const mesh = (k: Kit) => { const x = k.mesh(m); x.castShadow = true; x.receiveShadow = true; return x; }, h = headKit(look);
    this.body.add(mesh(torsoKit(look)), this.head); this.head.position.set(0.0, NECK, 0); const face = mesh(h.head); this.head.add(face, (this.eyes = mesh(h.eyes)), (this.lids = mesh(h.lids)), (this.mouth = mesh(h.mouth))); this.smile = smileOf([face.geometry, this.mouth.geometry]);
    const limb = (a: Kit, b: Kit, e: Kit, l1: number, l2: number): Limb => { const l = { up: mesh(a), low: mesh(b), end: mesh(e), l1, l2 }; this.root.add(l.up, l.low, l.end); return l; };
    this.arms = ([1, -1] as const).map((s) => { const k = armKits(look, s); return limb(k.up, k.low, k.hand, ARM.up, ARM.low + ARM.palm); }); this.legs = ([1, -1] as const).map((s) => { const k = legKits(look, s); return limb(k.up, k.low, k.foot, LEG.up, LEG.low); }); this.drapes = drapesOf(look).map((d) => new Drape(d, m)); for (const d of this.drapes) this.root.add(d.mesh); this.root.add(this.body); this.card.visible = false; this.card.renderOrder = 2; this.root.add(this.card);
    // 낚싯대 — 손잡이 · 릴은 그대로, 대는 매 프레임 휜다
    const [ringC, shaft, tipC, gripC, reelC] = RODS[look.rod[0]] ?? RODS.classic, form = ROD_FORM[look.rod[0]] ?? {}, rs = form.reel ?? 1, grip = new Kit().as("wood").rod([-0.28, 0, 0], [0.02, 0, 0], 0.0145, gripC, 0.0135, 12).rod([0.18, 0, 0], [0.34, 0, 0], 0.0135, gripC, 0.011, 12).as("metal").rod([0.02, 0, 0], [0.18, 0, 0], 0.0105, reelC, 0.0105, 12).rod([-0.295, 0, 0], [-0.275, 0, 0], 0.017, form.butt ?? 0x1d1d20, 0.017, 12);
    if (rs > 0) grip.cyl(0.034 * rs, 0.034 * rs, 0.05 * rs, 22, reelC, { p: [0.115, -0.075, 0], r: [0, 0, Math.PI / 2] }).cyl(0.027 * rs, 0.027 * rs, 0.054 * rs, 22, ringC, { p: [0.115, -0.075, 0], r: [0, 0, Math.PI / 2] }).cyl(0.036 * rs, 0.036 * rs, 0.006, 22, reelC, { p: [0.115 + 0.028 * rs, -0.075, 0], r: [0, 0, Math.PI / 2] }).rod([0.1, 0, 0], [0.105, -0.05, 0], 0.006, reelC).ring(0.04 * rs, 0.003, 0xb9b4a6, { p: [0.115 + 0.035 * rs, -0.075, 0], r: [0, Math.PI / 2, 0] }, 22, Math.PI);
    // 대마다 다른 모양 — 손잡이 감개 · 밑동 마개 · 밑동에 달린 장식(figure.ts ROD_FORM)
    if (form.wrap !== undefined) for (const x of [-0.215, -0.12, 0.245]) grip.as("cloth").rod([x - 0.012, 0, 0], [x + 0.012, 0, 0], 0.0153, form.wrap, 0.0153, 10);
    if (form.butt !== undefined) grip.as("metal").ball(0.021, form.butt, { p: [-0.301, 0, 0] }, 10);
    if (form.charm === "tuft") { grip.as("leaf"); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; grip.rod([-0.292, 0, 0], [-0.375 - (i % 2) * 0.02, Math.cos(a) * 0.022, Math.sin(a) * 0.022], 0.0045, 0xd9cf8a, 0.0012, 5); } }
    else if (form.charm) { const cx = -0.262, cy = -0.062; grip.as("cloth").rod([cx, -0.012, 0], [cx, cy + 0.012, 0], 0.0016, 0xe9e6de, 0.0016, 4);
      if (form.charm === "float") grip.as("paint").ball(0.015, 0xf2efe8, { p: [cx, cy, 0] }, 10).ball(0.0153, 0xc24a3d, { p: [cx, cy - 0.004, 0], s: [1, 0.72, 1] }, 10).rod([cx, cy + 0.012, 0], [cx, cy + 0.026, 0], 0.003, 0xc24a3d, 0.002, 5);
      else if (form.charm === "petal") { grip.as("paint").ball(0.0055, 0xe0b23a, { p: [cx, cy, 0] }, 8); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; grip.ball(0.0085, 0xf4b8c8, { p: [cx + Math.cos(a) * 0.011, cy + Math.sin(a) * 0.011, 0], s: [1, 1, 0.45] }, 8); } }
      else if (form.charm === "star") grip.as("metal").add(new T.OctahedronGeometry(0.015), 0xcda14a, { p: [cx, cy, 0], s: [1, 1.5, 0.5] }).add(new T.OctahedronGeometry(0.015), 0xcda14a, { p: [cx, cy, 0], s: [1.5, 1, 0.5] });
      else if (form.charm === "cane") grip.as("paint").add(caneGeo([[0, -0.03], [0, -0.012], [0, 0.008], [0.004, 0.019], [0.014, 0.022], [0.021, 0.014], [0.021, 0.006]].map(([x, y]) => new T.Vector3(cx + x - 0.006, cy + y - 0.012, 0)), 0.0046, 5, 26, 8), "own");
      else if (form.charm === "bulbs") { for (let i = 0; i < 9; i++) { const x = -0.262 + i * 0.072; grip.as("rubber").rod([x, -0.0165, 0], [x + 0.072, -0.0165 - 0.006 * (i % 2), 0], 0.0012, 0x1f3a2a, 0.0012, 4).as("paint").ball(0.0072, [0xd8402f, 0xf0c040, 0x3f8fd8, 0x58b060][i % 4], { p: [x, -0.026, 0], s: [0.8, 1.25, 0.8] }, 8); } grip.as("metal").ball(0.0105, 0xcda14a, { p: [cx, cy, 0] }, 10); }
      else for (let i = 0; i < 3; i++) grip.as("paint").ball(0.0095 - i * 0.002, 0xf7f3ee, { p: [cx, cy + 0.008 - i * 0.017, 0] }, 10); }
    grip.as(null); this.rod.add(mesh(grip));
    this.crank = mesh(new Kit().as("metal").rod([0, 0, 0.02], [0, 0, 0.06], 0.005, 0xb9b4a6).rod([0, 0, 0.06], [0, 0.052, 0.062], 0.0045, 0xb9b4a6).as("wood").ball(0.011, gripC, { p: [0, 0.052, 0.076], s: [1, 1, 1.4] }, 10)); this.crank.position.set(0.115, -0.075, 0); this.crank.visible = rs > 0; this.rod.add(this.crank);
    const N = 18, R = 6; this.rodGeo = new T.BufferGeometry(); this.rodGeo.setAttribute("position", new T.BufferAttribute(new Float32Array((N + 1) * R * 3), 3)); const col = new Float32Array((N + 1) * R * 3), c = new T.Color(), idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j < R; j++) { c.setHex(form.stripe !== undefined ? ((i + j / R) % 2 < 1 ? form.stripe : shaft) : i % 5 === 1 ? ringC : i > 13 ? tipC : shaft); c.toArray(col, (i * R + j) * 3); if (i < N) { const a = i * R + j, b = i * R + (j + 1) % R; idx.push(a, b, a + R, b, b + R, a + R); } } this.rodGeo.setAttribute("color", new T.BufferAttribute(col, 3)); this.rodGeo.setIndex(idx); clad(this.rodGeo, "paint"); const rodMesh = new T.Mesh(this.rodGeo, m); rodMesh.frustumCulled = false; rodMesh.castShadow = true; this.rod.add(rodMesh); this.root.add(this.rod);
  }
  /** pull — 줄이 당기는 방향(주인공 좌표). dt 초 */
  update(o: HeroState, dt: number, pull: T.Vector3) {
    const s = this.s, go = (k: keyof typeof s, v: number, r: number) => { s[k] += (v - s[k]) * (1 - Math.exp(-dt * r)); }, t = o.time, fish = o.mode === "fish", breathe = Math.sin(t * 1.7) * 0.012;
    const model = !!o.model || !!o.rider; let pitch = 0.62 + breathe * 2, yaw = 0, torso = 0, twist = -0.18, crouch = 0.02, hipX = 0, headP = 0.02, rate = 9, bow = 0, show = 0;
    if (model) { pitch = 1.36; twist = 0; torso = 0; crouch = 0.006; hipX = 0; headP = 0.0; rate = 12; } else if (fish) switch (o.phase) {
      case "power": pitch = 1.15 + 1.35 * o.power; torso = -0.1 - 0.16 * o.power; twist = -0.28 - 0.3 * o.power; crouch = 0.05 * o.power; rate = 13; bow = -0.25 * o.power; break;
      case "fly": pitch = o.t < 0.2 ? 0.1 : 0.42; torso = o.t < 0.3 ? 0.3 : 0.06; twist = o.t < 0.3 ? 0.25 : -0.1; rate = o.t < 0.25 ? 26 : 6; bow = o.t < 0.16 ? -0.85 : 0; break;
      case "wait": pitch = 0.5 + breathe * 2; headP = 0.1; break;
      case "bite": pitch = 0.36; torso = 0.13; headP = 0.15; crouch = 0.05; bow = 0.5; rate = 16; break;
      case "fight": { const pump = o.hold ? 0.13 * Math.sin(t * 5.2) : 0; pitch = 0.92 + pump - (o.surge ? 0.3 : 0); yaw = o.lean * 0.75; /* 2026-12-30 온몸으로 버틴다 — 꼿꼿이 서서 대도 거의 안 휘어 줄다리기로 안 보였다 */ torso = -0.2 - 0.3 * o.tension + (o.surge ? 0.16 : 0); twist = o.lean * 0.5; crouch = 0.13 + 0.09 * o.tension; hipX = -0.09 - 0.09 * o.tension; bow = 0.62 + 0.72 * o.tension + (o.surge ? 0.12 : 0); rate = 11; break; }
      case "landed": if (o.haul && o.t < 0.6) { /* 뽑아 올리기 — 낚싯대를 치켜들고 몸을 젖힌다. 손은 아직 낚싯대에 */ pitch = 1.5; torso = -0.2; twist = -0.1; crouch = 0.04; bow = 0.75 * Math.max(0, 1 - o.t / 0.6); rate = 15; break; } show = 1; pitch = 1.3; torso = -0.05; crouch = 0; rate = 7; break;
      case "lost": pitch = 0.75; torso = 0.16; headP = 0.32; crouch = 0.03; rate = 5; break;
      default: pitch = 0.78 + breathe * 2; headP = 0.04;
    } else { torso = o.pose === "row" ? 0 : 0.06 + Math.min(0.16, o.speed * 0.006) + (o.boost ? 0.1 : 0); twist = o.steer * 0.15; }
    // 가만히 있는 때(서 있기 · 기다리기 · 배 몰기)엔 몸무게를 두 발에 번갈아 싣고, 숨에 어깨가 오르내리고, 가끔 고개를 돌려 둘러본다 — 굳은 마네킹처럼 서 있지 않게
    const still = model || !fish || o.phase === "wait" || o.phase === "idle" || o.phase === "lost"; go("calm", still ? (fish || model ? 1 : Math.max(0.3, 1 - o.speed * 0.04)) : 0, 3);
    const look = fish && o.phase === "wait" ? 0.42 * Math.sin(t * 0.21) * Math.max(0, Math.sin(t * 0.13 + 1)) : model ? 0.16 * Math.sin(t * 0.37) : 0; go("look", look, 2.5);
    go("wrist", fish && o.phase === "fight" ? -0.25 - 0.3 * o.tension : fish && o.phase === "power" ? 0.35 * o.power : fish && o.phase === "bite" ? -0.3 : 0.08, rate);
    go("pitch", pitch, rate); go("yaw", yaw, 8); go("torso", torso, rate * 0.8); go("twist", twist, rate * 0.7); go("crouch", crouch, 8); go("hipX", hipX, 8); go("headP", headP, 7); go("headY", fish ? s.yaw * 0.5 : o.steer * 0.35, 6); go("roll", fish ? 0 : o.steer * 0.12, 5); go("bend", bow, fish && o.phase === "fly" ? 18 : 12); go("fish", Math.max(show, o.show), 6);
    const free = !fish || o.phase === "idle" || o.phase === "wait" || o.phase === "lost", em = free && o.emote && o.emote.t >= 0 && o.emote.t < EMOTE_S ? o.emote : null;
    if (em) { this.emK = em.k; this.emT = em.t; this.emStill = !!em.still; const c = em.k === "fish" ? em.card ?? "" : ""; if (c !== this.emCard) { this.emCard = c; this.card.material.map = c ? cardTex(c) : null; this.card.material.needsUpdate = true; } } else this.emT += dt;
    const fade = em ? Math.min(1, (EMOTE_S - em.t) / 0.35) : 0; go("emote", em ? fade : 0, em && em.t < 0.3 ? 10 : 7); const E = s.emote, ek = this.emK, et = this.emStill ? 0.55 : this.emT, beat = et * Math.PI * 2 * 1.6, dance = ek === "dance" ? E : 0;
    const row = !fish && o.pose === "row", pole = !fish && o.pose === "pole", w = t * (1.5 + Math.min(2.2, o.speed * 0.2)) * 1.6, stroke = Math.sin(w) * Math.min(1, 0.25 + o.speed * 0.12), sit = row ? 0.54 : 0, hipY = HIP - s.crouch - sit - dance * 0.06 * Math.abs(Math.sin(beat)), lean = s.torso + (row ? -0.12 + stroke * 0.34 : pole ? 0.12 + stroke * 0.16 : 0);
    const sway = Math.sin(t * 0.55) * 0.022 * s.calm, lift = Math.sin(t * 1.7) * 0.004 * s.calm;
    // 대결 놀이의 몸짓 — 던지기: 왼팔을 뒤로 젖혔다 몸을 돌리며 휘두른다 · 건지기: 뜰채 쪽으로 몸을 뻗는다 · 먹물 맞기: 뒤로 휘청하고 한 발 물러나 얼굴을 닦는다
    const an = fish ? o.antic ?? null : null; if (an) { this.anK = an.k; this.anT = an.t; this.anD = an.dir ?? "up"; } else this.anT += dt; go("antic", an ? 1 - ss(an.t, ANTIC_S[an.k] - 0.3, ANTIC_S[an.k]) : 0, 26);
    go("grip", fish && o.phase === "fight" && o.hold ? 1 : 0, 14); /* 감는 중에 먹물을 맞으면 손은 릴에 둔다 — 떼면 릴이 혼자 돌았다 */
    const G = s.antic * (1 - s.fish) * (1 - E), ak = this.anK, aT = this.anT, hit = ak === "hit" ? G : 0; let turn = 0, tilt = 0, jolt = 0, rock = 0, shake = 0; const w0 = ss(aT, 0, 0.14), w1 = ss(aT, 0.15, 0.29), w2 = ss(aT, 0.32, 0.52);
    if (G > 0.01) {
      if (ak === "toss") { turn = G * (0.6 * w0 - 1.15 * w1 + 0.35 * w2); tilt = G * (-0.16 * w0 + 0.44 * w1 - 0.16 * w2); }
      else if (ak === "scoop") { turn = -0.42 * G; tilt = 0.2 * G; }
      else if (ak === "bat") { /* 뜰채로 후려친다 — 반대로 살짝 감았다가 치는 쪽으로 몸째 돌린다(카메라를 보고 서서 화면의 왼쪽이 이 사람의 오른쪽) */ const b0 = ss(aT, 0, 0.05), b1 = ss(aT, 0.04, 0.2), b2 = ss(aT, 0.3, 0.6), side = this.anD === "left" ? 1 : this.anD === "right" ? -1 : 0; turn = G * side * (-0.22 * b0 + 0.86 * b1 - 0.4 * b2); tilt = G * (side ? 0.1 * b1 : 0.24 * b0 - 0.5 * b1 + 0.2 * b2); rock = G * side * -0.1 * b1 * (1 - b2); }
      else if (ak === "crab") { /* 게가 손을 물었다 — 깜짝 튀고, 어깨째 턴다(1.1초마다 한 번 크게) */ const u = aT % 1.1, k = ss(u, 0, 0.12) * (1 - ss(u, 0.45, 0.8)); jolt = 0.7 * G * ss(aT, 0, 0.06) * Math.exp(-4 * Math.max(0, aT - 0.06)); rock = G * k * 0.13 * Math.sin(aT * 31); turn = G * k * 0.24 * Math.sin(aT * 23); tilt = 0.13 * G - 0.3 * jolt; shake = G * k * 0.12 * Math.sin(aT * 27); }
      else if (ak === "eel") { /* 장어에 팔이 끌린다 — 몸이 이쪽저쪽으로 휘둘리고 뒤로 버틴다 */ const pull = Math.sin(aT * 3.1) + 0.45 * Math.sin(aT * 7.3 + 1); turn = G * 0.27 * pull; rock = G * 0.13 * Math.sin(aT * 3.1 + 0.9); tilt = G * (0.16 * Math.sin(aT * 4.7) - 0.1); }
      else if (ak === "puff") { /* 부풀수록 몸을 뒤로 뺀다 — 터지기 직전엔 떤다 */ const k = Math.min(1, aT / ANTIC_S.puff); tilt = -G * (0.06 + 0.3 * k * k); turn = G * 0.16 * k; rock = G * 0.035 * k * Math.sin(aT * (14 + 20 * k)); shake = G * 0.05 * k * Math.sin(aT * 24); }
      else { jolt = G * ss(aT, 0, 0.07) * Math.exp(-2.2 * Math.max(0, aT - 0.07)); tilt = -0.46 * jolt; turn = 0.34 * jolt * Math.cos(aT * 8); rock = 0.2 * jolt * Math.sin(aT * 10); shake = 0.3 * G * Math.sin(aT * 17) * ss(aT, 0.3, 0.5) * (1 - ss(aT, 1.1, 1.4)); }
    }
    this.body.position.set(s.hipX - 0.1 * jolt, hipY - Math.abs(sway) * 0.25 - 0.06 * jolt, sway); this.body.rotation.set(s.roll - sway * 1.6 + dance * 0.13 * Math.sin(beat) + rock, -s.twist + dance * 0.22 * Math.sin(beat * 0.5) + turn, -lean - tilt + (ek === "heart" ? E * 0.06 : 0), "YZX"); this.head.rotation.set(sway * 1.3, -s.headY + s.twist * 0.8 + s.look - turn * 0.75 + shake, -s.headP + lean * 0.75 + tilt * 0.5 + 0.42 * jolt + Math.sin(t * 0.9) * 0.012 * s.calm, "YZX");
    // 자리 계산은 미리 만든 벡터에 쓴다(2026-12-21 — 사람마다 매 프레임 Vector3 를 40개 가까이 만들어 버려 GC 로 멈칫했다). bend() 의 A · B · D · K 와 겹치지 않는다
    this.body.updateMatrix(); const bm = this.body.matrix, at = (out: T.Vector3, x: number, y: number, z: number) => out.set(x, y, z).applyMatrix4(bm);
    // 다리
    for (const [i, z] of LEG_Z) { const hip = at(HP, 0, -0.04, z), foot = row ? FT.set(0.62, 0.12, z * 1.7) : model ? FT.set(i ? -0.02 : 0.045, 0.085, z * 1.35) : FT.set(i ? -0.14 - (fish ? 0.05 : 0) - 0.2 * jolt : 0.13, 0.085, z * 1.55); bend(this.legs[i], hip, foot, PL.set(1, 0.15, z * 2)); this.legs[i].end.rotation.set(0, i ? 0.2 : -0.12, row ? 0.5 : 0); }
    for (const d of this.drapes) d.lay(this.body, this.legs, t, dt);
    // 낚싯대 · 팔
    const R = at(RS, -0.005, SHOULDER.y + lift, this.wide), L = at(LS, -0.005, SHOULDER.y + lift, -this.wide), holdFish = s.fish; this.rod.visible = fish && E < 0.4 && !o.rider;
    const dir = DIR.set(Math.cos(s.pitch) * Math.cos(s.yaw), Math.sin(s.pitch), Math.cos(s.pitch) * Math.sin(s.yaw)), base = at(BASE, 0.27 - 0.12 * Math.max(0, s.pitch - 1), 0.08 + 0.16 * Math.max(0, s.pitch - 1), 0.07);
    if (holdFish > 0.02) { /* 잡은 물고기를 두 손으로 드는 동안 낚싯대는 오른쪽 겨드랑이에 끼워 등 뒤로 넘긴다 — 예전엔 아무도 안 잡은 채 몸 옆 허공에 서 있었다(2026-12-22) */ base.lerp(TMP.set(0.05, 1.2 - s.crouch, 0.19), holdFish); dir.lerp(TMP.set(-0.7, 0.66, 0.27), holdFish).normalize(); }
    this.rod.position.copy(base); this.rod.quaternion.setFromUnitVectors(B.set(1, 0, 0), dir); // 손잡이 축은 +X
    const hr = HR.copy(base), hl = HL.copy(base).addScaledVector(dir, 0.16); hl.y -= 0.04;
    if (model) { at(base, 0.1, 0.02, 0.33); this.rod.position.copy(base); hr.copy(base); at(hl, 0.03, -0.115, -0.275 + Math.sin(t * 1.1) * 0.006); }
    if (fish && o.phase === "fight" && o.hold) s.reel += dt * 15; this.crank.rotation.x = s.reel; if (fish && o.phase === "fight") hl.add(TMP.set(0, 0.05 * Math.cos(s.reel) - 0.03, -0.1 + 0.045 * Math.sin(s.reel)).applyQuaternion(this.rod.quaternion));
    if (!fish) {
      if (row) { const x = 0.42 - stroke * 0.24, y = 0.62 + Math.cos(w) * 0.07; hr.set(x, y, 0.2); hl.set(x, y, -0.2); }
      else if (pole) { hr.set(0.12 + stroke * 0.22, 1.05 - stroke * 0.06, 0.26); hl.set(-0.02 + stroke * 0.3, 0.78, 0.22); }
      else { const a = o.steer * 0.9; hr.set(0.44, 1.06 - Math.sin(a) * 0.15, 0.17 * Math.cos(a)); hl.set(0.44, 1.06 + Math.sin(a) * 0.15, -0.17 * Math.cos(a)); }
    } else if (holdFish > 0.02) { hl.lerp(TMP.set(0.36, 1.02, -0.2), holdFish); hr.lerp(TMP.set(0.36, 1.0, 0.2), holdFish); }
    // 몸짓 — 두 손이 갈 자리(주인공 좌표: +x 앞 · +y 위 · +z 오른쪽). 무게 E 만큼 지금 자세에서 옮긴다
    const poleR = PR.set(-0.45, -1, 0.5), poleL = PLF.set(-0.45, -1, -0.5);
    if (E > 0.01) {
      const tr = TR.set(0.03, 0.86, 0.26), tl = TL.set(0.03, 0.86, -0.26);
      // 앉거나 웅크리면 그만큼 몸이 내려간다 — 목표 높이도 같이 내려 팔이 쭉 뻗어 굳지 않게
      const drop = s.crouch + sit;
      if (ek === "wave") tr.set(0.12, 1.78, 0.44 + 0.13 * Math.sin(et * 10));
      else if (ek === "clap") { const c = 0.5 + 0.5 * Math.sin(et * 14); tr.set(0.36, 1.24, 0.025 + 0.1 * c); tl.set(0.36, 1.24, -0.025 - 0.1 * c); }
      else if (ek === "thumb") tr.set(0.5, 1.36 + 0.03 * Math.sin(et * 6), 0.16);
      else if (ek === "fish") { const up = 0.03 * Math.sin(et * 5); tr.set(0.3, 1.6 + up, 0.15); tl.set(0.3, 1.6 + up, -0.15); poleR.lerp(TMP.set(-0.2, -0.3, 1), E); poleL.lerp(TMP.set(-0.2, -0.3, -1), E); }
      else if (ek === "heart") { tr.set(0.06, 1.86, 0.05); tl.set(0.06, 1.86, -0.05); poleR.lerp(TMP.set(0, -0.1, 1.2), E); poleL.lerp(TMP.set(0, -0.1, -1.2), E); }
      else { tr.set(0.18, 1.2 + 0.45 * Math.max(0, Math.sin(beat)), 0.36); tl.set(0.18, 1.2 + 0.45 * Math.max(0, -Math.sin(beat)), -0.36); }
      if (ek === "wave" || ek === "dance") poleR.lerp(TMP.set(0, -0.4, 1), E);
      if (ek === "dance") poleL.lerp(TMP.set(0, -0.4, -1), E);
      tr.y -= drop; tl.y -= drop; hr.lerp(tr, E); hl.lerp(tl, E);
    }
    if (G > 0.01) { // 왼손 하나로 — 낚싯대 · 릴에서 잠깐 떼었다 돌아온다
      const to = TL; if (ak === "toss") to.set(-0.24, 1.7, -0.42).lerp(TMP.set(0.52, 1.66, -0.16), w1).lerp(TMP.set(0.42, 0.98, 0.02), w2);
      else if (ak === "scoop") to.set(0.5, 1.46, -0.04).lerp(TMP.set(0.42, 1.02, -0.1), ss(aT, 0.24, 0.75));
      else if (ak === "bat") { const b = ss(aT, 0.03, 0.2), e = ss(aT, 0.32, 0.62), z = this.anD === "left" ? 1 : this.anD === "right" ? -1 : 0; to.set(0.5, 1.42 - (z ? 0 : 0.2), -0.12 - 0.3 * z).lerp(TMP.set(0.46, z ? 1.5 : 1.86, -0.14 + 0.36 * z), b).lerp(TMP.set(0.4, 1.02, -0.1), e); }
      else if (ak === "crab") to.set(0.5, 1.2 + 0.1 * Math.sin(aT * 29), -0.3 + 0.13 * Math.sin(aT * 23)); // 릴을 안 감고 있으면 앞으로 뻗어 턴다
      else if (ak === "eel") to.set(0.52 + 0.08 * Math.sin(aT * 4.7), 1.18 + 0.12 * Math.sin(aT * 3.1), -0.24 + 0.16 * Math.sin(aT * 3.1 + 1));
      else if (ak === "puff") to.set(0.6, 1.24, -0.26);
      else to.set(0.17 - 0.3 * jolt, 1.56, -0.03 + 0.09 * Math.sin(aT * 17));
      const H = ak !== "toss" && ak !== "scoop" && ak !== "bat" ? G * (1 - s.grip) : G; to.y -= s.crouch; hl.lerp(to, H); poleL.lerp(ak === "toss" ? TMP.set(-0.5, -0.3, -1) : TMP.set(-0.2, -0.7, -0.9), H);
    }
    // 물고기 그림 — 두 손 사이 조금 위. 몸짓이 반쯤 올라왔을 때부터 보인다
    const showCard = ek === "fish" && !!this.card.material.map && E > 0.3; this.card.visible = showCard;
    if (showCard) { const k = Math.min(1, (E - 0.3) / 0.4); this.card.position.copy(hr).add(hl).multiplyScalar(0.5).add(B.set(0.04, 0.26, 0)); this.card.scale.setScalar(0.62 * k); }
    this.hands.set(0.42, 1.08, 0);
    bend(this.arms[0], R, hr, poleR); bend(this.arms[1], L, hl, poleL); for (let i = 0; i < this.arms.length; i++) { const a = this.arms[i]; a.end.quaternion.copy(a.low.quaternion).multiply(Q.setFromAxisAngle(B.set(0, 0, 1), s.wrist * (i ? 0.7 : 1))); }
    const happy = hit < 0.3 && (holdFish > 0.5 || !!o.glad || E > 0.3 || G > 0.3); { const to = happy ? 1 : 0, k = Math.abs(to - this.smileK) < 0.02 ? to : this.smileK + (to - this.smileK) * (1 - Math.exp(-dt * 9)); if (k !== this.smileK) { this.smileK = k; this.smile(k); } } const wink = hit > 0.3 || (t % 4.1) < 0.13; this.lids.visible = wink; this.eyes.visible = !wink;
    // 대 휘기 — 끝으로 갈수록 줄 쪽으로
    const P = this.rodGeo.attributes.position as T.BufferAttribute, N = 18, rr = 6, len = 2.35, local = B.copy(pull).applyQuaternion(Q.copy(this.rod.quaternion).invert()).normalize(), f = Math.max(-1, Math.min(1.35, s.bend)), jitter = fish && o.phase === "fight" ? Math.sin(t * 31) * 0.02 * o.tension : 0;
    let x = 0.34, y = 0, z = 0; const seg = len / N; D.set(1, 0, 0); for (let i = 0; i <= N; i++) { const u = i / N, r = 0.0145 * (1 - u) + 0.0042; for (let j = 0; j < rr; j++) { const a = j / rr * Math.PI * 2; P.setXYZ(i * rr + j, x, y + Math.cos(a) * r, z + Math.sin(a) * r); } const k = Math.min(0.97, u * u * Math.abs(f) * 0.92 + Math.abs(jitter)); K.set(1, 0, 0).lerp(A.copy(local).multiplyScalar(Math.sign(f) || 1), k).normalize(); x += K.x * seg; y += K.y * seg; z += K.z * seg; if (i === N - 1) this.tip.set(x, y, z); }
    P.needsUpdate = true; this.rodGeo.computeVertexNormals(); this.rod.updateMatrix(); this.tip.applyMatrix4(this.rod.matrix);
  }
  /** 왼손이 지금 있는 자리(바다 좌표) — 던지는 문어 · 뜰채 자루가 손에서 이어지게 */
  palm(out: T.Vector3) { this.root.updateWorldMatrix(true, false); return out.copy(this.arms[1].end.position).applyMatrix4(this.root.matrixWorld); }
  /** 왼 팔꿈치(바다 좌표) — 장어가 아래팔을 감는다 */
  elbow(out: T.Vector3) { return out.copy(this.arms[1].low.position).applyMatrix4(this.root.matrixWorld); }
  /** 얼굴 한가운데(바다 좌표) — 문어가 붙고 먹물이 묻는 자리 */
  faceAt(out: T.Vector3) { this.head.updateWorldMatrix(true, false); return out.set(0.03, 0.15, 0).applyMatrix4(this.head.matrixWorld); }
  /* 스프라이트(물고기 그림)는 three 의 모든 Sprite 가 같은 판 하나를 쓴다 — 그걸 지우면 다른 사람 · 이름표 · 말풍선 판이 다음 그림에 다시 올라갔다(2026-12-21) */
  dispose() { this.card.material.dispose(); this.root.traverse((o) => { if ((o as T.Sprite).isSprite) return; (o as T.Mesh).geometry?.dispose?.(); }); }
}
