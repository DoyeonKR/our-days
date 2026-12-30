/* 길 안내 빛기둥(2026-12-18) — 가는 곳(닻 내리는 자리)에 멀리서도 보이는 금빛 기둥 + 물 위 고리.
 *  · 안개를 받지 않는다(멀리서도 방향이 보이게). 가까이 오면(고리 안) 흐려져 사라진다.
 *  · 그리는 것 셋(기둥 · 심 · 고리)뿐이고 재질은 처음 한 번 만든다. */
import * as T from "three";
import { untoned } from "./post.ts";

const H = 190;

function fadeTex(): T.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 4; c.height = 128;
  const g = c.getContext("2d");
  if (g) { const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export class Beacon {
  readonly root = new T.Group();
  private tex = fadeTex();
  private glow = new T.MeshBasicMaterial({ map: this.tex, color: 0xffcf4d, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false });
  private core = new T.MeshBasicMaterial({ map: this.tex, color: 0xfff3c4, transparent: true, opacity: 0.85, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false });
  private ringMat = new T.MeshBasicMaterial({ color: 0xffd65c, transparent: true, opacity: 0.7, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false });
  private ring: T.Mesh;
  private geos: T.BufferGeometry[] = [];

  constructor() {
    const outer = new T.CylinderGeometry(2.8, 3.6, H, 24, 1, true); outer.translate(0, H / 2, 0);
    const inner = new T.CylinderGeometry(0.8, 1.1, H, 12, 1, true); inner.translate(0, H / 2, 0);
    const ring = new T.RingGeometry(0.92, 1, 72); ring.rotateX(-Math.PI / 2);
    this.geos.push(outer, inner, ring);
    const a = untoned(new T.Mesh(outer, this.glow)), b = untoned(new T.Mesh(inner, this.core)); this.ring = untoned(new T.Mesh(ring, this.ringMat));
    for (const m of [a, b, this.ring]) { m.renderOrder = 8; m.frustumCulled = false; this.root.add(m); }
    this.root.visible = false;
  }

  /** at = 가는 곳(없으면 숨김), me = 배 자리 */
  update(at: { x: number; z: number; r: number } | null, me: { x: number; z: number }, t: number, hide: boolean, reduced: boolean) {
    if (!at || hide) { this.root.visible = false; return; }
    const d = Math.hypot(at.x - me.x, at.z - me.z), k = Math.min(1, Math.max(0, (d - at.r * 0.6) / (at.r * 1.4)));
    this.root.visible = k > 0.01; if (!this.root.visible) return;
    const p = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.4);
    this.root.position.set(at.x, 0, at.z);
    this.glow.opacity = (0.32 + 0.18 * p) * k; this.core.opacity = (0.7 + 0.2 * p) * k; this.ringMat.opacity = (0.45 + 0.35 * p) * k;
    const rr = at.r * (0.94 + (reduced ? 0 : 0.06 * p)); this.ring.scale.set(rr, 1, rr); this.ring.position.y = 0.35;
  }

  dispose() { for (const g of this.geos) g.dispose(); this.glow.dispose(); this.core.dispose(); this.ringMat.dispose(); this.tex.dispose(); }
}
