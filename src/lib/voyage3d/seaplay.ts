/* 바다에서 할 거리의 3D(2026-12-27) — 등대 · 난파선 부표 · 깜짝 이벤트(유령선 · 고래 떼 · 별똥별) · 기록 코스의 문 · 내 기록 유령 배 · 깃발.
 *  규칙은 lib/sealog(순수). 여기는 그리기만 한다 — 자리 · 움직임은 받은 값과 시각(now)의 함수라 같은 바다의 폰이 같은 것을 본다.
 *  · 멀리서 찾아야 하는 것(난파선 빛기둥 · 다음 문 · 이벤트 기둥)은 안개를 받지 않는다(beacon.ts 와 같은 규칙).
 *  · 재질 · 모양은 처음 한 번 만들어 나눠 쓴다. 등대는 가까운 것만 보인다(그리는 수를 묶는다).
 *  · node 시험에서 부르지 않는다(document · three). */
import * as T from "three";
import { untoned } from "./post.ts";
import { makeBoat, type BoatModel } from "./boats.ts";
import { makeChest } from "./flotsam.ts";
import { disposeTree } from "./kit.ts";
import type { Spray } from "./fx.ts";
import { PLACES } from "../voyage.ts";
import { EVENT_NEAR, WRECK_R, eventPos, lightSpot, starsAzimuth, type DecoItem, type Gate, type SeaEvent, type Wreck } from "../sealog.ts";

type Y = (x: number, z: number) => number;
const SEE_LIGHT = 1150, SEE_GATE = 1400;
const hash = (i: number, k: number) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(k | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function fadeTex(): T.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 4; c.height = 128; const g = c.getContext("2d");
  if (g) { const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function dotTex(): T.CanvasTexture {
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  if (g) { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.7)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** 유령선의 해진 돛 — 가장자리가 뜯기고 구멍이 난 천(캔버스에 그린다) */
function tatterTex(): T.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d");
  if (g) {
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,.7)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    g.strokeStyle = "rgba(0,0,0,.22)"; g.lineWidth = 1; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 21); g.lineTo(64, i * 21 + 3); g.stroke(); }
    g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
    for (let i = 0; i < 9; i++) { const x = i * 8 - 2, d = 10 + hash(i, 31) * 30; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 4 + hash(i, 32) * 3, 128 - d); g.lineTo(x + 9, 128); g.fill(); }
    for (let i = 0; i < 7; i++) { const y = 14 + i * 16, d = 5 + hash(i, 33) * 16; g.beginPath(); g.moveTo(64, y); g.lineTo(64 - d, y + 5); g.lineTo(64, y + 11); g.fill(); }
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(8 + hash(i, 34) * 44, 16 + hash(i, 35) * 88, 2 + hash(i, 36) * 5, 3 + hash(i, 37) * 8, hash(i, 38) * 3, 0, 6.3); g.fill(); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** 납작한 지느러미 모양(고래) — pts 는 [앞뒤, 옆] 윤곽 */
function finShape(pts: readonly (readonly [number, number])[]): T.BufferGeometry {
  const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath(); return new T.ShapeGeometry(sh);
}
/** 깃발 무늬 — 캔버스에 그린다(그림 파일 없음) */
function flagTex(d: DecoItem): T.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 96; c.height = 64; const g = c.getContext("2d"), hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
  if (g) {
    g.fillStyle = hex(d.tint); g.fillRect(0, 0, 96, 64); g.fillStyle = hex(d.tint2 ?? d.tint); g.strokeStyle = g.fillStyle; g.lineWidth = 5; g.lineCap = "round";
    if (d.mark === "stripe") for (let i = 0; i < 3; i++) g.fillRect(0, 6 + i * 22, 96, 9);
    if (d.mark === "heart") { g.beginPath(); g.moveTo(48, 52); g.bezierCurveTo(14, 30, 28, 6, 48, 22); g.bezierCurveTo(68, 6, 82, 30, 48, 52); g.fill(); }
    if (d.mark === "star") { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 22; g.lineTo(48 + Math.cos(a) * r, 33 + Math.sin(a) * r); } g.closePath(); g.fill(); }
    if (d.mark === "sun") { g.beginPath(); g.arc(48, 64, 24, Math.PI, 0); g.fill(); for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 7; g.beginPath(); g.moveTo(48 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); g.lineTo(48 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); g.stroke(); } }
    if (d.mark === "skull") { g.beginPath(); g.arc(48, 27, 14, 0, Math.PI * 2); g.fill(); g.fillRect(40, 34, 16, 12); g.beginPath(); g.moveTo(22, 46); g.lineTo(74, 58); g.moveTo(74, 46); g.lineTo(22, 58); g.stroke(); g.fillStyle = hex(d.tint); g.beginPath(); g.arc(42, 26, 4, 0, Math.PI * 2); g.arc(54, 26, 4, 0, Math.PI * 2); g.fill(); g.fillRect(46, 38, 1.5, 8); g.fillRect(50, 38, 1.5, 8); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** 배 꽁무니에 다는 깃대와 깃발 — root 를 배 모델에 붙인다. wave 가 천을 흔든다 */
export class Flag {
  readonly root = new T.Group(); readonly id: string;
  private cloth: T.Mesh; private base: Float32Array; private tex: T.CanvasTexture; private mats: T.Material[] = [];
  constructor(d: DecoItem, m: Pick<BoatModel, "stern" | "len" | "spot">) {
    this.id = d.id; const h = 2.1 + m.len * 0.07, w = 1.1 + m.len * 0.035, pole = new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.8 }), knob = new T.MeshStandardMaterial({ color: 0xe8c25a, roughness: 0.4, metalness: 0.5 });
    this.tex = flagTex(d); const cm = new T.MeshStandardMaterial({ map: this.tex, side: T.DoubleSide, roughness: 0.9 }); this.mats.push(pole, knob, cm);
    const p = new T.Mesh(new T.CylinderGeometry(0.035, 0.05, h, 6), pole); p.position.y = h / 2; const k = new T.Mesh(new T.SphereGeometry(0.075, 8, 6), knob); k.position.y = h;
    const g = new T.PlaneGeometry(w, w * 0.64, 10, 4); g.translate(-w / 2, 0, 0); this.base = Float32Array.from(g.attributes.position.array as ArrayLike<number>);
    this.cloth = new T.Mesh(g, cm); this.cloth.position.y = h - w * 0.36; this.cloth.castShadow = true; p.castShadow = true;
    this.root.add(p, k, this.cloth); this.root.position.set(m.stern * 0.9, m.spot.y, 0);
  }
  wave(t: number, wind: number) {
    const a = this.cloth.geometry.attributes.position, b = this.base, n = a.count;
    for (let i = 0; i < n; i++) { const x = b[i * 3], u = -x; a.setZ(i, Math.sin(u * 3.4 - t * (4.2 + wind * 3)) * 0.07 * u * (0.6 + wind) + Math.sin(u * 1.3 - t * 2.1) * 0.05 * u); a.setY(i, b[i * 3 + 1] - u * u * 0.03 * (1 - wind * 0.6)); }
    a.needsUpdate = true;
  }
  dispose() { this.root.removeFromParent(); this.root.traverse((o) => (o as T.Mesh).geometry?.dispose?.()); this.tex.dispose(); for (const m of this.mats) m.dispose(); }
}

type Tower = { key: string; g: T.Group; lamp: T.Mesh; beam: T.Group; halo: T.Sprite; glow: T.Mesh; x: number; z: number; y: number; lit: boolean; a0: number };
type Buoy = { id: number; g: T.Group; x: number; z: number; ring: T.Mesh; col: T.Mesh };
type Hoop = { g: T.Group; x: number; z: number; ring: T.Mesh; col: T.Mesh };

export class SeaPlay {
  readonly root = new T.Group();
  private spray: Spray; private low: boolean; private geos: T.BufferGeometry[] = []; private mats: T.Material[] = []; private texs: T.Texture[] = [];
  private towers: Tower[] = []; private lampOn: T.MeshBasicMaterial; private lampOff: T.MeshStandardMaterial; private beamMat: T.MeshBasicMaterial; private haloMat: T.SpriteMaterial; private towerGlow: T.MeshBasicMaterial; private glade: T.Mesh; private gladeMat: T.MeshBasicMaterial;
  private buoys: Buoy[] = []; private buoyGeo: T.BufferGeometry; private buoyMat: T.MeshStandardMaterial; private colGeo: T.BufferGeometry; private wreckCol: T.MeshBasicMaterial; private ringGeo: T.BufferGeometry; private wreckRing: T.MeshBasicMaterial; private bubbling: number | null = null;
  private chest: T.Group | null = null; private chestAt = -1; private chestXZ = { x: 0, z: 0 };
  private ev: SeaEvent | null = null; private evRoot = new T.Group(); private ship: BoatModel | null = null; private ghostHull: T.MeshStandardMaterial; private ghostSail: T.MeshBasicMaterial; private wispMat: T.SpriteMaterial; private mistMat: T.SpriteMaterial; private seaGlow: T.MeshBasicMaterial; private discGeo: T.BufferGeometry; private wisps: T.Sprite[] = []; private mists: T.Sprite[] = []; private wu: number[] = []; private starHead: T.MeshBasicMaterial; private heads: T.Mesh[] = []; private evCol: T.Mesh; private evColMat: T.MeshBasicMaterial; private evRing: T.Mesh; private whales: T.Group[] = []; private stars: T.Mesh[] = []; private starMat: T.MeshBasicMaterial; private starGeo: T.BufferGeometry;
  private hoops: Hoop[] = []; private hoopGeo: T.BufferGeometry; private hoopNext: T.MeshBasicMaterial; private hoopLater: T.MeshBasicMaterial; private gateCol: T.MeshBasicMaterial; private next = -1;
  private pace: BoatModel | null = null; private paceKey = ""; private paceMat: T.MeshBasicMaterial; private samples: readonly number[] | null = null;
  private M = new T.Matrix4(); private A = new T.Vector3(); private B = new T.Vector3(); private C = new T.Vector3();

  constructor(spray: Spray, low: boolean) {
    this.spray = spray; this.low = low;
    const fade = fadeTex(), dot = dotTex(); this.texs.push(fade, dot);
    const basic = (color: number, opacity: number, o: T.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false, ...o }); this.mats.push(m); return m; };
    const keep = <G extends T.BufferGeometry>(g: G) => { this.geos.push(g); return g; };

    /* ── 등대 ── 몸통은 회전체 하나(높이로 색을 칠한다) + 등 + 돌아가는 빛 두 갈래 */
    /* color is set per profile point (a lathe has vertices only at profile points): band edges are doubled points 4 mm apart so the red bands stay crisp */
    const ST = 0x8d8b86, WH = 0xf3efe6, RD = 0xc9463c, DK = 0x2c3340, RF = 0xb3332c, rAt = (y: number) => 1.45 - 0.4 * (y - 0.5) / 7.7, band = (y: number, a: number, b: number) => [[rAt(y), y, a], [rAt(y), y + 0.004, b]];
    const pts = [[1.9, 0, ST], [1.9, 0.5, ST], [1.45, 0.5, ST], [1.45, 0.504, WH], ...band(2.4, WH, RD), ...band(4.2, RD, WH), ...band(6, WH, RD), ...band(7.6, RD, WH), [1.05, 8.2, WH], [1.05, 8.204, DK], [1.55, 8.21, DK], [1.55, 8.55, DK], [0.22, 8.56, DK], [0.22, 10.1, DK], [0.22, 10.104, RF], [1.25, 10.11, RF], [0.12, 11.5, RF], [0.05, 12.4, RF]];
    const prof = pts.map(([r, y]) => new T.Vector2(r, y));
    const body = keep(new T.LatheGeometry(prof, low ? 10 : 16)), col = new Float32Array(body.attributes.position.count * 3), c = new T.Color();
    for (let i = 0; i < body.attributes.position.count; i++) { c.set(pts[i % pts.length][2]); col.set([c.r, c.g, c.b], i * 3); }
    body.setAttribute("color", new T.BufferAttribute(col, 3));
    const towerMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }); this.mats.push(towerMat);
    const lampGeo = keep(new T.CylinderGeometry(0.78, 0.78, 1.5, 10, 1, true)), beamGeo = keep(new T.CylinderGeometry(7.5, 0.3, 150, 14, 1, true)); beamGeo.rotateZ(-Math.PI / 2); beamGeo.translate(75.6, 0, 0); // 등 쪽이 좁고 밝다 — 예전엔 거꾸로(넓고 투명한 끝이 등 쪽)라 빛줄기가 안 보였다
    this.lampOn = basic(0xfff0b0, 1, { transparent: false, fog: true, side: T.FrontSide }); this.lampOff = new T.MeshStandardMaterial({ color: 0x55606c, roughness: 0.3, metalness: 0.2 }); this.mats.push(this.lampOff);
    this.beamMat = basic(0xffe7a0, 0.12, { map: fade, blending: T.AdditiveBlending }); this.haloMat = new T.SpriteMaterial({ map: dot, color: 0xffe9a8, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, toneMapped: false }); this.mats.push(this.haloMat);
    fade.wrapS = fade.wrapT = T.ClampToEdgeWrapping;
    /* 밤에 불 켠 등대는 제 불빛을 받는다(검은 그림자로 남지 않게) + 물 위에 비친 빛길 하나(가장 가까운 켜진 등대) */
    this.towerGlow = basic(0xffdcae, 0, { vertexColors: true, blending: T.AdditiveBlending, fog: true, side: T.FrontSide });
    const GS = 10, gp = new Float32Array((GS + 1) * 6), gu = new Float32Array((GS + 1) * 4), gi: number[] = []; for (let k = 0; k <= GS; k++) { gu.set([0, k / GS, 1, k / GS], k * 4); if (k < GS) gi.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
    const gladeGeo = keep(new T.BufferGeometry()); gladeGeo.setAttribute("position", new T.BufferAttribute(gp, 3)); gladeGeo.setAttribute("uv", new T.BufferAttribute(gu, 2)); gladeGeo.setIndex(gi);
    this.gladeMat = basic(0xffe2a0, 0, { map: fade, blending: T.AdditiveBlending }); this.glade = untoned(new T.Mesh(gladeGeo, this.gladeMat)); this.glade.frustumCulled = false; this.glade.renderOrder = 6; this.glade.visible = false; this.root.add(this.glade);
    for (const [i, p] of PLACES.entries()) {
      const s = lightSpot(p), g = new T.Group(), tower = new T.Mesh(body, towerMat), lamp = new T.Mesh(lampGeo, this.lampOff), beam = new T.Group(), halo = untoned(new T.Sprite(this.haloMat)), glow = untoned(new T.Mesh(body, this.towerGlow)); glow.scale.set(1.012, 1, 1.012); glow.visible = false;
      tower.castShadow = !low; lamp.position.y = 9.32; beam.position.y = 9.32; halo.position.y = 9.32;
      for (const k of [0, 1]) { const b = untoned(new T.Mesh(beamGeo, this.beamMat)); b.rotation.y = k * Math.PI; b.renderOrder = 8; beam.add(b); }
      beam.visible = false; halo.visible = false; halo.renderOrder = 9; g.add(tower, glow, lamp, beam, halo); g.position.set(s.x, s.y - 0.35, s.z); g.scale.setScalar(1.15); g.visible = false;
      this.root.add(g); this.towers.push({ key: p.key, g, lamp, beam, halo, glow, x: s.x, z: s.z, y: s.y, lit: false, a0: hash(i, 3) * 6.28 });
    }

    /* ── 난파선 부표 ── 떠 있는 부표 + 청록 빛기둥 + 줄 내리는 자리 고리 */
    const bp = [[0.05, -0.5], [0.5, -0.35], [0.62, 0], [0.5, 0.32], [0.16, 0.5], [0.07, 0.56], [0.07, 2.3], [0.02, 2.36]].map(([r, y]) => new T.Vector2(r, y));
    this.buoyGeo = keep(new T.LatheGeometry(bp, 12)); const bc = new Float32Array(this.buoyGeo.attributes.position.count * 3);
    for (let i = 0; i < this.buoyGeo.attributes.position.count; i++) { const y = this.buoyGeo.attributes.position.getY(i); c.set(y > 0.52 ? 0x3a3f46 : y > 0.05 ? 0xf2efe8 : 0xf07a2a); bc.set([c.r, c.g, c.b], i * 3); }
    this.buoyGeo.setAttribute("color", new T.BufferAttribute(bc, 3)); this.buoyMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }); this.mats.push(this.buoyMat);
    this.colGeo = keep(new T.CylinderGeometry(1, 1.4, 1, 16, 1, true)); this.colGeo.translate(0, 0.5, 0);
    this.wreckCol = basic(0x62f0dc, 0.42, { map: fade }); this.ringGeo = keep(new T.RingGeometry(0.95, 1, 64)); this.ringGeo.rotateX(-Math.PI / 2); this.wreckRing = basic(0x8ff7e6, 0.55);

    /* ── 이벤트 ── */
    /* 유령선 — 어두운 몸에 청록 빛이 배어 나오고(낮에도 모양이 읽힌다), 돛은 해졌고, 등불과 안개가 따라다닌다 */
    const tatter = tatterTex(); this.texs.push(tatter);
    this.ghostHull = new T.MeshStandardMaterial({ color: 0x1c3035, emissive: 0x35d9b4, emissiveIntensity: 0.3, roughness: 0.92, transparent: true, opacity: 0.9, side: T.DoubleSide }); this.mats.push(this.ghostHull);
    this.ghostSail = basic(0xc9ffee, 0.6, { map: tatter, fog: true });
    this.wispMat = new T.SpriteMaterial({ map: dot, color: 0x7dffd9, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, toneMapped: false }); this.mistMat = new T.SpriteMaterial({ map: dot, color: 0xc8fff0, opacity: 0.08, transparent: true, depthWrite: false, fog: false, toneMapped: false }); this.mats.push(this.wispMat, this.mistMat);
    this.discGeo = keep(new T.CircleGeometry(1, 28)); this.discGeo.rotateX(-Math.PI / 2); this.seaGlow = basic(0x4dffd0, 0.26, { map: dot, blending: T.AdditiveBlending });
    this.evColMat = basic(0x8dfcd8, 0.3, { map: fade });
    this.evCol = untoned(new T.Mesh(this.colGeo, this.evColMat)); this.evCol.scale.set(5, 260, 5); this.evCol.renderOrder = 8; const evRingGeo = keep(new T.RingGeometry(0.989, 1, 96)); evRingGeo.rotateX(-Math.PI / 2); this.evRing = untoned(new T.Mesh(evRingGeo, basic(0xb8ffe9, 0.3))); /* 도장 테두리 — 난파선 고리 모양을 130m 로 키우면 띠 폭이 6m 라 배를 덮는 흰 판이 됐다. 제 모양(폭 1.4m)을 따로 둔다 */ this.evRing.scale.setScalar(EVENT_NEAR); this.evRing.renderOrder = 8;
    this.starGeo = keep(new T.PlaneGeometry(1, 1)); this.starMat = basic(0xffffff, 1, { map: fade, blending: T.AdditiveBlending }); this.starHead = basic(0xfff6d8, 1, { map: dot, blending: T.AdditiveBlending });
    this.evRoot.visible = false; this.root.add(this.evRoot);

    /* ── 기록 코스 ── */
    this.hoopGeo = keep(new T.TorusGeometry(8.5, 0.28, 6, low ? 28 : 44)); this.hoopNext = basic(0xffd65c, 0.95); this.hoopLater = basic(0xffffff, 0.3); this.gateCol = basic(0xffd65c, 0.4, { map: fade });
    this.paceMat = basic(0xffffff, 0.22, { fog: true, side: T.FrontSide });
  }

  /* 등대 */
  setLit(keys: readonly string[]) { for (const t of this.towers) { const lit = keys.includes(t.key); if (lit === t.lit) continue; t.lit = lit; t.lamp.material = lit ? this.lampOn : this.lampOff; t.beam.visible = lit; t.halo.visible = lit; t.glow.visible = lit; } }
  /** 방금 켠 등대 — 불꽃이 인다 */
  flare(key: string) { const t = this.towers.find((x) => x.key === key); if (!t) return; for (const [i, col] of [0xffe9a0, 0xfff6d8, 0xffc84a].entries()) this.spray.sparkle(t.x, t.g.position.y + 11 + i * 1.6, t.z, 26, col, 5 + i * 2); }

  /* 난파선 */
  setWrecks(list: readonly Wreck[], taken: readonly number[]) {
    const want = list.filter((w) => !taken.includes(w.id));
    for (const b of this.buoys) if (!want.some((w) => w.id === b.id && w.x === b.x && w.z === b.z)) { this.root.remove(b.g); }
    this.buoys = this.buoys.filter((b) => b.g.parent);
    for (const w of want) if (!this.buoys.some((b) => b.id === w.id)) {
      const g = new T.Group(), f = new T.Mesh(this.buoyGeo, this.buoyMat), col = untoned(new T.Mesh(this.colGeo, this.wreckCol)), ring = untoned(new T.Mesh(this.ringGeo, this.wreckRing));
      f.scale.setScalar(1.5); f.castShadow = !this.low; col.scale.set(1.3, 120, 1.3); col.renderOrder = 8; ring.scale.setScalar(WRECK_R); ring.renderOrder = 8; ring.position.y = 0.25; g.add(f, col, ring); g.position.set(w.x, 0, w.z); g.userData.f = f; this.root.add(g); this.buoys.push({ id: w.id, g, x: w.x, z: w.z, ring, col });
    }
  }
  /** 줄을 감는 동안 그 자리에 물거품(null = 그만) */
  bubble(id: number | null) { this.bubbling = id; }
  /** 건져 올린 상자가 떠오른다 */
  raise(x: number, z: number, t: number) { if (!this.chest) { this.chest = makeChest(); this.chest.scale.setScalar(1.5); this.root.add(this.chest); } this.chest.visible = true; this.chestAt = t; this.chestXZ = { x, z }; this.spray.burst(x, 0.2, z, 60, 7, 1.2); this.spray.sparkle(x, 2, z, 40, 0xffd36b, 5); }

  /* 이벤트 */
  setEvent(e: SeaEvent | null) {
    if ((e?.id ?? "") === (this.ev?.id ?? "")) return;
    for (const w of this.whales) { this.evRoot.remove(w); } this.whales = []; this.wu = []; for (const s of [...this.stars, ...this.heads]) this.evRoot.remove(s); this.stars = []; this.heads = []; this.wisps = []; this.mists = [];
    if (this.ship) { this.evRoot.remove(this.ship.root); this.ship.root.traverse((o) => { const me = o as T.Mesh; if (!me.isMesh) return; me.geometry.dispose(); if (me.name === "lid") (me.material as T.Material).dispose(); }); this.ship = null; }
    this.evRoot.remove(this.evCol, this.evRing); this.ev = e; this.evRoot.visible = !!e; if (!e) return;
    if (e.kind !== "stars") this.evRoot.add(this.evCol, this.evRing);
    if (e.kind === "ghost") {
      const m = makeBoat("yacht", true), sails = new Set<T.Object3D>(m.sails), old = new Set<T.Material>();
      m.root.traverse((o) => {
        const me = o as T.Mesh; if (!me.isMesh || me.name === "lid") return; for (const x of Array.isArray(me.material) ? me.material : [me.material]) old.add(x); me.castShadow = false; me.receiveShadow = false;
        if (sails.has(me)) { /* 돛은 제 크기에 맞춰 해진 천 무늬를 입힌다 */ const g = me.geometry.clone(); g.computeBoundingBox(); const bb = g.boundingBox!, p = g.attributes.position, uv = new Float32Array(p.count * 2), w = Math.max(0.01, bb.max.x - bb.min.x), h = Math.max(0.01, bb.max.y - bb.min.y); for (let i = 0; i < p.count; i++) uv.set([(p.getX(i) - bb.min.x) / w, (p.getY(i) - bb.min.y) / h], i * 2); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); me.geometry.dispose(); me.geometry = g; me.material = this.ghostSail; me.renderOrder = 5; }
        else me.material = this.ghostHull;
      });
      for (const x of old) x.dispose();
      for (const [i, q] of ([[6.1, 2.4, 0], [-5.9, 2.7, 0], [0.9, 14.3, 0], [0.9, 6.6, 1.5], [0.9, 6.6, -1.5]] as const).entries()) { if (this.low && i > 2) break; const sp = untoned(new T.Sprite(this.wispMat)); sp.position.set(q[0], q[1], q[2]); sp.scale.setScalar(i === 2 ? 2.4 : 1.7); sp.renderOrder = 9; m.root.add(sp); this.wisps.push(sp); }
      for (let i = 0; i < (this.low ? 2 : 4); i++) { const sp = untoned(new T.Sprite(this.mistMat)); sp.scale.set(10, 3.6, 1); sp.renderOrder = 6; m.root.add(sp); this.mists.push(sp); }
      const disc = untoned(new T.Mesh(this.discGeo, this.seaGlow)); disc.scale.setScalar(9); disc.position.y = 0.5; /* 물결 위 — 물에 잠기면 파도와 만나는 자리가 흰 줄로 끊겨 보였다 */ disc.renderOrder = 5; m.root.add(disc);
      m.root.scale.setScalar(3); this.ship = m; this.evRoot.add(m.root); this.evColMat.color.set(0x8dfcd8);
    }
    if (e.kind === "whales") { this.evColMat.color.set(0x9fd8ff); const n = this.low ? 4 : 6; for (let i = 0; i < n; i++) { const w = this.whale(i === n - 1 ? 0.85 : 1.3 + hash(i, 7) * 0.9); this.whales.push(w); this.wu.push(-1); this.evRoot.add(w); } }
    if (e.kind === "stars") for (let i = 0; i < (this.low ? 22 : 36); i++) { const s = untoned(new T.Mesh(this.starGeo, this.starMat)), h = untoned(new T.Mesh(this.starGeo, this.starHead)); for (const x of [s, h]) { x.matrixAutoUpdate = false; x.frustumCulled = false; x.renderOrder = 9; x.visible = false; this.evRoot.add(x); } this.stars.push(s); this.heads.push(h); }
  }
  private whaleGeo: T.BufferGeometry | null = null; private whaleMat: T.MeshStandardMaterial | null = null; private finMat: T.MeshStandardMaterial | null = null; private flukeGeo: T.BufferGeometry | null = null; private bladeGeo: T.BufferGeometry | null = null;
  /** 혹등고래 — 몸통(등은 짙고 배는 희다) · 꼬리(물 밖으로 치켜든다) · 긴 가슴지느러미 · 등지느러미. 머리가 +x */
  private whale(scale: number): T.Group {
    if (!this.whaleGeo) {
      const g = new T.SphereGeometry(1, this.low ? 14 : 22, this.low ? 9 : 14), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color();
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = x < 0 ? 1 - Math.pow(-x, 2.2) * 0.86 : 1 - Math.pow(x, 3) * 0.45, jaw = x > 0.35 && y < 0 ? 1 + (x - 0.35) * 0.5 : 1; p.setXYZ(i, x * 7.2, y * 1.6 * k * jaw + (x < -0.6 ? (-x - 0.6) * 1.6 : 0), z * 1.75 * k); const pleat = y < -0.2 && x > -0.1 ? (Math.sin(z * 26) > 0.2 ? 0.05 : -0.03) : 0; c.set(y < -0.3 ? 0xc3ccd0 : 0x27343f).offsetHSL(0, 0, (hash(i, 1) - 0.5) * 0.04 + pleat); col.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute("color", new T.BufferAttribute(col, 3)); g.computeVertexNormals(); this.whaleGeo = g; this.geos.push(g);
      const fl = finShape([[0, 0], [0.5, 0.7], [1.0, 1.9], [1.55, 2.75], [1.3, 1.5], [1.02, 0.5], [0.9, 0], [1.02, -0.5], [1.3, -1.5], [1.55, -2.75], [1.0, -1.9], [0.5, -0.7]]); fl.rotateX(Math.PI / 2); fl.rotateY(Math.PI); this.flukeGeo = fl; this.geos.push(fl);
      const bl = finShape([[0, 0], [0.55, 0.3], [0.8, 1.6], [0.7, 3.3], [0.35, 4.5], [0.05, 4.1], [-0.15, 2.4], [-0.2, 0.8]]); this.bladeGeo = bl; this.geos.push(bl);
      this.whaleMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.05 }); this.finMat = new T.MeshStandardMaterial({ color: 0x212d37, roughness: 0.35, side: T.DoubleSide }); this.mats.push(this.whaleMat, this.finMat);
    }
    const g = new T.Group(), b = new T.Mesh(this.whaleGeo, this.whaleMat!), tail = new T.Group(), fl = new T.Mesh(this.flukeGeo!, this.finMat!), dz = new T.Mesh(this.bladeGeo!, this.finMat!);
    tail.position.set(-6.9, 0.62, 0); fl.scale.setScalar(1.45); tail.add(fl); dz.position.set(-2.6, 1.42, 0); dz.scale.set(1.1, 0.26, 1); dz.rotation.z = 0.5; g.add(b, tail, dz); g.userData.tail = tail;
    for (const s of [-1, 1]) { const pf = new T.Mesh(this.bladeGeo!, this.finMat!); pf.position.set(2.7, -0.55, s * 1.3); pf.rotation.set(s * (Math.PI / 2 + 0.45), 0, -0.3, "YXZ"); pf.scale.setScalar(1.05); g.add(pf); }
    g.scale.setScalar(scale); return g;
  }

  /* 기록 코스 */
  setTrial(gates: readonly Gate[] | null, next: number) {
    if (!gates) { for (const h of this.hoops) this.root.remove(h.g); this.hoops = []; this.next = -1; return; }
    if (this.hoops.length !== gates.length || this.hoops.some((h, i) => h.x !== gates[i].x || h.z !== gates[i].z)) {
      for (const h of this.hoops) this.root.remove(h.g); this.hoops = gates.map((gt) => {
        const g = new T.Group(), ring = untoned(new T.Mesh(this.hoopGeo, this.hoopLater)), col = untoned(new T.Mesh(this.colGeo, this.gateCol)); ring.position.y = 5.4; ring.rotation.y = Math.PI / 2; ring.renderOrder = 8; col.scale.set(1.6, 170, 1.6); col.renderOrder = 8; g.add(ring, col);
        for (const s of [-1, 1]) { const f = new T.Mesh(this.buoyGeo, this.buoyMat); f.position.z = s * 8.5; f.scale.setScalar(1.3); g.add(f); }
        g.position.set(gt.x, 0, gt.z); g.rotation.y = -gt.a; this.root.add(g); return { g, x: gt.x, z: gt.z, ring, col };
      });
    }
    this.next = next; this.hoops.forEach((h, i) => { h.g.visible = i >= next; h.ring.material = i === next ? this.hoopNext : this.hoopLater; h.col.visible = i === next; });
  }
  /** 내 최고 기록의 유령 배 — samples 는 [초, x, z, heading] 이 이어진 배열. null 이면 치운다 */
  setGhost(key: string | null, samples: readonly number[] | null) {
    if (!key || !samples || samples.length < 8) { if (this.pace) this.pace.root.visible = false; this.samples = null; return; }
    if (!this.pace || this.paceKey !== key) { if (this.pace) { this.root.remove(this.pace.root); disposeTree(this.pace.root); } const m = makeBoat(key, true); m.root.traverse((o) => { const me = o as T.Mesh; if (me.isMesh) { me.material = this.paceMat; me.castShadow = false; } }); this.pace = m; this.paceKey = key; this.root.add(m.root); }
    this.samples = samples; this.pace.root.visible = false;
  }
  /** 유령 배를 달린 지 sec 초의 자리에 — 음수면 숨긴다 */
  ghostAt(sec: number, y: Y) {
    const g = this.pace, a = this.samples; if (!g || !a) return; const n = a.length / 4;
    if (sec < 0 || sec > a[(n - 1) * 4]) { g.root.visible = false; return; }
    let i = 0; while (i < n - 2 && a[(i + 1) * 4] < sec) i++;
    const t0 = a[i * 4], t1 = a[(i + 1) * 4], k = t1 > t0 ? Math.min(1, Math.max(0, (sec - t0) / (t1 - t0))) : 0, x = a[i * 4 + 1] + (a[(i + 1) * 4 + 1] - a[i * 4 + 1]) * k, z = a[i * 4 + 2] + (a[(i + 1) * 4 + 2] - a[i * 4 + 2]) * k;
    let dh = a[(i + 1) * 4 + 3] - a[i * 4 + 3]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); g.root.visible = true; g.root.position.set(x, y(x, z) * 0.5, z); g.root.rotation.set(0, -(a[i * 4 + 3] + dh * k), 0);
  }

  update(dt: number, t: number, now: number, me: { x: number; z: number }, y: Y, night: number, reduced: boolean) {
    /* 등대 — 가까운 것만. 빛은 시각으로 돈다(두 폰이 같은 방향) */
    const dark = 0.25 + night * 0.75; this.beamMat.opacity = 0.05 + night * 0.17; /* 더하기 섞기라 진하면 딱딱한 흰 쐐기가 된다 */ this.haloMat.opacity = 0.4 + night * 0.6; this.towerGlow.opacity = night * 0.36;
    let near: Tower | null = null, nearD = 620, nearFlash = 0;
    for (const tw of this.towers) {
      const d = Math.hypot(tw.x - me.x, tw.z - me.z); tw.g.visible = d < SEE_LIGHT; if (!tw.g.visible || !tw.lit) continue;
      const a = reduced ? tw.a0 : tw.a0 + now / 1000 * 0.55, dot = d > 1 ? (Math.cos(a) * (me.x - tw.x) - Math.sin(a) * (me.z - tw.z)) / d : 0, flash = reduced ? 0.3 : Math.pow(dot * dot, 7); // 빛줄기가 나를 스칠 때 번쩍인다
      tw.beam.rotation.y = a; tw.halo.scale.setScalar((7 + dark * 12) * (1 + flash * 0.9) * (1 + (reduced ? 0 : Math.sin(t * 2.2 + tw.a0) * 0.06)));
      if (d < nearD && d > 30) { near = tw; nearD = d; nearFlash = flash; }
    }
    /* 물 위의 빛길 — 등대 발치에서 나를 향해. 파도 높이를 따라 눕힌다 */
    const gl = near && night > 0.2 ? near : null; this.glade.visible = !!gl;
    if (gl) {
      const dx = (me.x - gl.x) / nearD, dz = (me.z - gl.z) / nearD, len = Math.min(nearD - 14, 170), pos = this.glade.geometry.attributes.position as T.BufferAttribute, GS = pos.count / 2 - 1;
      for (let k = 0; k <= GS; k++) { const u = k / GS, r = 5 + len * u, w = (0.9 + 3.4 * u) * (1 + (reduced ? 0 : Math.sin(t * 3.1 + k * 1.7) * 0.22)), cx = gl.x + dx * r, cz = gl.z + dz * r, hy = y(cx, cz) + 0.16; pos.setXYZ(k * 2, cx - dz * w, hy, cz + dx * w); pos.setXYZ(k * 2 + 1, cx + dz * w, hy, cz - dx * w); }
      pos.needsUpdate = true; this.gladeMat.opacity = (night - 0.2) * 0.9 * (1 - nearD / 620) * (0.4 + 0.6 * nearFlash);
    }
    /* 난파선 부표 */
    const pulse = reduced ? 0.5 : 0.5 + Math.sin(t * 2.4) * 0.5; this.wreckRing.opacity = 0.3 + pulse * 0.35;
    for (const b of this.buoys) { const f = b.g.userData.f as T.Mesh, h = y(b.x, b.z); f.position.y = h + 0.1; f.rotation.set(Math.sin(t * 1.3 + b.id) * 0.14, 0, Math.cos(t * 1.1 + b.id * 2) * 0.14); b.ring.position.y = h + 0.3; const bd = Math.hypot(b.x - me.x, b.z - me.z); b.ring.visible = bd < 160; b.col.scale.x = b.col.scale.z = Math.max(0.3, Math.min(1.3, bd / 45), bd / 170); /* 멀수록 굵게 — 1km 밖에서도 한 줄로 사라지지 않는다 */
      if (this.bubbling === b.id && !reduced && Math.random() < dt * 22) { const a = Math.random() * 6.28, r = Math.random() * 3; this.spray.burst(b.x + Math.cos(a) * r, 0.1, b.z + Math.sin(a) * r, 3, 1.6, 0.5); } }
    if (this.chest?.visible) { const u = t - this.chestAt, { x, z } = this.chestXZ; if (u > 6) this.chest.visible = false; else { const up = Math.min(1, u / 1.1), e = 1 - (1 - up) * (1 - up); this.chest.position.set(x, y(x, z) - 2.2 + e * 2.7 + Math.sin(t * 2) * 0.08, z); this.chest.rotation.set(Math.sin(t * 1.4) * 0.12, t * 0.5, Math.cos(t * 1.2) * 0.1); } }
    /* 이벤트 */
    const e = this.ev;
    if (e) {
      const live = now >= e.start && now < e.end; this.evRoot.visible = live;
      if (live && e.kind !== "stars") {
        const p = eventPos(e, now), near = Math.hypot(p.x - me.x, p.z - me.z), cw = Math.max(5, near / 110); this.evCol.position.set(p.x, 0, p.z); this.evCol.scale.set(cw, 260, cw); this.evRing.position.set(p.x, y(p.x, p.z) + 0.4, p.z); this.evColMat.opacity = Math.min(0.34, Math.max(0, (near - 90) / 500));
        if (this.ship) {
          const bob = reduced ? 0 : Math.sin(t * 0.7) * 0.5, pulse = reduced ? 0.5 : 0.5 + Math.sin(t * 1.7) * 0.5; this.ship.root.position.set(p.x, y(p.x, p.z) * 0.4 + 0.5 + bob, p.z); this.ship.root.rotation.set(reduced ? 0 : Math.sin(t * 0.5) * 0.07, -p.heading, reduced ? 0 : Math.sin(t * 0.37) * 0.035, "YZX");
          this.ghostHull.emissiveIntensity = 0.22 + night * 0.5 + pulse * 0.12; this.ghostSail.opacity = 0.5 + pulse * 0.14; this.seaGlow.opacity = 0.05 + night * 0.26 + pulse * 0.05; this.wispMat.opacity = 0.75 + pulse * 0.25; this.mistMat.opacity = 0.05 + night * 0.07;
          this.wisps.forEach((sp, i) => { const k = (i === 2 ? 2.4 : 1.7) * (1 + (reduced ? 0 : Math.sin(t * 6.3 + i * 2.1) * 0.16 + Math.sin(t * 13.7 + i) * 0.07)); sp.scale.setScalar(k); });
          this.mists.forEach((sp, i) => { const a = i * 1.571 + (reduced ? 0 : t * 0.11), r = 6.5 + Math.sin(t * 0.23 + i * 2) * 1.6; sp.position.set(Math.cos(a) * r, 2.9 + Math.sin(t * 0.31 + i) * 0.5, Math.sin(a) * r * 0.55); }); /* 물결보다 높이 — 물에 닿으면 안개가 칼로 자른 듯 끊긴다 */
          if (!reduced && near < 500 && Math.random() < dt * 9) this.spray.sparkle(p.x + (Math.random() - 0.5) * 30, 1 + Math.random() * 26, p.z + (Math.random() - 0.5) * 30, 2, 0x8dfcd8, 1.4);
        }
        const sec = now / 1000, ch = Math.cos(p.heading), sh = Math.sin(p.heading);
        this.whales.forEach((w, i) => {
          const s = w.scale.x, off = hash(i, 11) * 6.28, rr = 16 + hash(i, 12) * 50, cyc = 9 + hash(i, 13) * 5, ph = sec / cyc + hash(i, 14), n = Math.floor(ph), u = ph - n, leap = !reduced && (n + i) % 3 === 0, tail = w.userData.tail as T.Group;
          const wx = p.x + Math.cos(off) * rr + ch * (u - 0.5) * 24, wz = p.z + Math.sin(off) * rr + sh * (u - 0.5) * 24, base = y(wx, wz), was = this.wu[i]; this.wu[i] = u;
          if (leap) {
            /* 뛰어오른다 — 머리부터 솟아 몸을 틀며 옆으로 떨어진다(주기의 앞 34%) */
            const b = u / 0.34, in1 = b < 1, h = in1 ? Math.sin(b * Math.PI) : 0;
            w.position.set(wx, base - 3.4 * s + h * 9.4 * s, wz); w.rotation.set(in1 ? b * b * 1.5 : 0, -p.heading, in1 ? 1.1 - b * 1.75 : 0, "YZX"); tail.rotation.z = 0;
            if (near < 700 && was >= 0 && in1) { if (was / 0.34 < 0.1 && b >= 0.1) this.spray.burst(wx + ch * 3 * s, 0.4, wz + sh * 3 * s, 46, 8, 1.3); if (was / 0.34 < 0.84 && b >= 0.84) { for (const q of [-4, 0, 4]) this.spray.burst(wx + ch * q * s, 0.4, wz + sh * q * s, 60, 13, 1.9); } }
          } else {
            /* 등을 내밀고 숨을 뿜은 뒤, 꼬리를 치켜들고 잠긴다 */
            const up = u < 0.42 ? Math.sin(u / 0.42 * Math.PI) : 0, dive = u > 0.26 && u < 0.5 ? Math.sin((u - 0.26) / 0.24 * Math.PI) : 0;
            w.position.set(wx, base - 2.7 * s + up * 3.3 * s + dive * 0.6 * s, wz); w.rotation.set(0, -p.heading, (u < 0.42 ? Math.cos(u / 0.42 * Math.PI) * 0.3 : 0) - dive * 0.42, "YZX"); tail.rotation.z = -dive * 0.95;
            if (!reduced && u > 0.1 && u < 0.2 && near < 700 && Math.random() < dt * 95) this.spray.emit(wx + ch * 4.4 * s, base + 1.2 * s, wz + sh * 4.4 * s, (Math.random() - 0.5) * 2.2, 10 + Math.random() * 7, (Math.random() - 0.5) * 2.2, 1.5, 1.7);
          }
        });
      }
      if (live && e.kind === "stars") {
        /* 별똥별 — 수평선 위 낮은 하늘(배를 모는 눈높이에서 보이는 띠)에 떨어진다. 열에 여섯은 그 이벤트의 방향(starsAzimuth — 칩의 화살표)에서 쏟아진다.
           자리 · 방향은 시각의 함수라 같은 바다의 폰이 같은 쪽 하늘에서 같은 별을 본다 */
        const sec = now / 1000, az0 = starsAzimuth(e); this.stars.forEach((s, i) => {
          const hd = this.heads[i], L = 1.7 + (i % 9) * 0.31, k = Math.floor(sec / L + i * 0.37), u = sec / L + i * 0.37 - k, life = 1.15 / L; if (u > life || reduced && i > 5) { s.visible = false; hd.visible = false; return; } s.visible = true; hd.visible = true;
          const p = u / life, az = hash(k, i * 7 + 5) < 0.62 ? az0 + (hash(k, i * 7 + 1) - 0.5) * 1.7 : hash(k, i * 7 + 1) * 6.283, el = 0.075 + hash(k, i * 7 + 2) * 0.2, R = 760, dir = az + (hash(k, i * 7 + 6) < 0.5 ? 1.5708 : -1.5708) + (hash(k, i * 7 + 3) - 0.5) * 0.9, len = 70 + hash(k, i * 7 + 4) * 90, A = this.A, B = this.B, C = this.C;
          A.set(Math.cos(dir) * Math.cos(0.24), -Math.sin(0.24), Math.sin(dir) * Math.cos(0.24)); B.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); const run = (p - 0.5) * 190, px = me.x + B.x * R + A.x * run, py = B.y * R + A.y * run, pz = me.z + B.z * R + A.z * run;
          C.crossVectors(B, A).normalize(); const fadeK = Math.sin(p * Math.PI), w = 4.6 * fadeK + 0.6, hs = 11 * fadeK + 2;
          this.M.set(C.x * w, -A.x * len, B.x, px, C.y * w, -A.y * len, B.y, py, C.z * w, -A.z * len, B.z, pz, 0, 0, 0, 1); s.matrix.copy(this.M); s.matrixWorldNeedsUpdate = true;
          const hx = px + A.x * len * 0.5, hy = py + A.y * len * 0.5, hz = pz + A.z * len * 0.5; this.M.set(C.x * hs, A.x * hs, B.x, hx, C.y * hs, A.y * hs, B.y, hy, C.z * hs, A.z * hs, B.z, hz, 0, 0, 0, 1); hd.matrix.copy(this.M); hd.matrixWorldNeedsUpdate = true;
        });
      }
    }
    /* 기록 코스 — 다음 문만 밝게 뛴다 */
    if (this.hoops.length) { this.hoopNext.opacity = 0.7 + pulse * 0.3; for (const [i, h] of this.hoops.entries()) { if (i < this.next) continue; const hy = y(h.x, h.z); h.g.position.y = hy * 0.5; const gd = Math.hypot(h.x - me.x, h.z - me.z); h.g.visible = gd < SEE_GATE; h.col.scale.x = h.col.scale.z = Math.max(1.6, gd / 150); if (i === this.next && !reduced) h.ring.scale.setScalar(1 + pulse * 0.05); } }
  }

  dispose() {
    this.setEvent(null); if (this.pace) disposeTree(this.pace.root); if (this.chest) disposeTree(this.chest);
    for (const g of this.geos) g.dispose(); for (const m of this.mats) m.dispose(); for (const t of this.texs) t.dispose(); this.root.clear();
  }
}
