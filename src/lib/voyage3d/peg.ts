/* 옷걸이 — 옷장 칸에 걸 작은 그림. 실제로 입은 몸을 화면 한쪽에 한 장 그려 베끼고, 바로 이어 그리는 바다가 덮는다(같은 rAF 안이라 안 보인다).
 * 그래서 새 캔버스도, 새 셰이더도 없다 — 조명 갈래 수를 바다 장면과 맞춰 둔 것도 그 때문이다. */
import * as T from "three";
import { seesAll } from "./post.ts";
import type { Outfit, Slot } from "../voyagewear.ts";
import { Hero } from "./hero.ts";

export type Shelf = Slot | "look" | "skin";
/** [바라보는 높이, 화면에 담는 높이, 도는 각, 옆으로] */
const FRAME: Record<Shelf, readonly [number, number, number, number]> = { look: [0.97, 2.08, -0.4, 0], skin: [1.64, 0.36, -0.4, 0], hair: [1.65, 0.46, -0.6, 0], hat: [1.69, 0.5, -0.5, 0], face: [1.645, 0.27, -0.35, 0], top: [1.2, 0.86, -0.35, 0], vest: [1.2, 0.86, -0.35, 0], bottom: [0.56, 1.14, -0.4, 0], shoes: [0.21, 0.58, -0.75, 0], back: [1.22, 1.02, 2.35, 0], rod: [1.1, 0.5, -0.5, 0.3] };
const PX = 132;
export class Peg {
  private scene = new T.Scene(); private cam = seesAll(new T.PerspectiveCamera(16, 1, 0.5, 30)); private spin = new T.Group(); private queue: { o: Outfit; s: Shelf; done: (url: string) => void }[] = []; private pad: HTMLCanvasElement | null = null;
  constructor(shadow: boolean) {
    const key = new T.DirectionalLight(0xfff2e0, 2.6), fill = new T.HemisphereLight(0xdfefff, 0x9a8a78, 0.55); key.position.set(3, 8, 2.4); key.target.position.set(0, 4, 0); key.castShadow = shadow; key.shadow.mapSize.set(256, 256); key.shadow.normalBias = 0.03; const c = key.shadow.camera; c.left = c.bottom = -1.4; c.right = c.top = 1.4; c.far = 12;
    this.scene.background = new T.Color(0x2c5a74); this.spin.position.y = 3; this.scene.add(key, key.target, fill, new T.PointLight(0, 0, 1), this.spin);
  }
  ask(o: Outfit, s: Shelf): Promise<string> { return new Promise((done) => this.queue.push({ o, s, done })); }
  /** 안 보게 된 칸의 주문을 거둔다 */
  clear() { for (const q of this.queue.splice(0)) q.done(""); }
  /** 바다를 그리기 직전에 한 장씩 */
  step(r: T.WebGLRenderer, env: T.Texture | null, m: T.Material, w: number, h: number) {
    const q = this.queue.shift(); if (!q) return; const [y, tall, a, z] = FRAME[q.s], hero = new Hero(q.o, m), side = Math.min(PX / r.getPixelRatio(), w, h), far = tall / 2 / Math.tan(Math.PI / 180 * 8);
    hero.update({ mode: "fish", pose: "wheel", phase: "idle", t: 0, power: 0, tension: 0, hold: false, lean: 0, surge: false, steer: 0, speed: 0, boost: false, show: 0, time: 1, model: true }, 10, new T.Vector3(0, -1, 0)); if (q.s !== "rod" && q.s !== "look") hero.rod.visible = false;
    this.spin.add(hero.root); this.spin.rotation.y = a; this.scene.environment = env; const off = z ? new T.Vector3(0.1, 0, z).applyAxisAngle(this.spin.up, a) : new T.Vector3(); this.cam.position.set(far + off.x, 3 + y + far * 0.05, off.z); this.cam.lookAt(off.x, 3 + y, off.z);
    r.setViewport(0, 0, side, side); r.render(this.scene, this.cam); r.setViewport(0, 0, w, h);
    const pad = (this.pad ??= document.createElement("canvas")), n = Math.round(side * r.getPixelRatio()); pad.width = pad.height = PX; pad.getContext("2d")?.drawImage(r.domElement, 0, r.domElement.height - n, n, n, 0, 0, PX, PX); this.spin.remove(hero.root); hero.dispose(); q.done(pad.toDataURL("image/webp", 0.9));
  }
  dispose() { this.clear(); this.scene.traverse((o) => { if (o instanceof T.DirectionalLight) o.shadow.dispose(); }); }
}
