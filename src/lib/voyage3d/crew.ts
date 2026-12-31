/* 함께 끌어올리는 상대(2026-12-17) — 도와주겠다고 하면 내 배에 뛰어올라 옆에서 뜰채를 댄다. 그림일 뿐이고 규칙은 lib/fishcoop 에 있다.
 * 몸 · 옷은 내 캐릭터와 같은 Hero 이고(재질도 같은 것이라 셰이더를 새로 짜지 않는다), 낚싯대 자리에 뜰채를 쥔다. */
import * as T from "three";
import type { Outfit } from "../voyagewear.ts";
import { Hero, type HeroState } from "./hero.ts";
import { Kit } from "./kit.ts";

/** reach — 물 위로 뜰채를 뻗었다 · cheer — 건졌다 · miss — 놓쳤다 */
export type CrewAct = "reach" | "cheer" | "miss";
/** 뜰채 — 손잡이 축 +X, 테는 눕고 그물은 아래로 처진다 */
function net(m: T.Material): T.Mesh {
  const k = new Kit(), cx = 1.52, R = 0.27, deep = 0.4, N = 20, M = 6, at = (a: number, u: number): [number, number, number] => { const r = R * Math.cos(u * 1.25); return [cx + Math.cos(a) * r, -deep * Math.sin(u * 1.5), Math.sin(a) * r]; };
  k.as("wood").rod([-0.3, 0, 0], [0.45, 0, 0], 0.0165, 0x8a5a34, 0.015, 12).as("metal").rod([0.45, 0, 0], [cx - R, 0, 0], 0.0115, 0xc9ced2, 0.01, 12).ring(R, 0.0115, 0xd7dde0, { p: [cx, 0, 0], r: [Math.PI / 2, 0, 0] }, 30).as("cloth");
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; for (let j = 0; j < M; j++) for (const s of [1, -1]) k.rod(at(a + (j % 2) * Math.PI / N, j / M), at(a + ((j % 2) + s) * Math.PI / N, (j + 1) / M), 0.0022, 0xe9efe6, 0.0022, 3); }
  const x = k.mesh(m); x.castShadow = true; return x;
}
const DOWN = new T.Vector3(0, -1, 0), OUT = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.3);
/** 도와주러 온 상대가 서는 자리(배 좌표 x · 발밑 y · z) — 낚시꾼의 오른쪽, 화면에서 빈 쪽. [오른쪽 뱃전으로 낚을 때, 왼쪽 뱃전으로 낚을 때].
 * 갑판은 뱃머리로 갈수록 높아지고 널 · 해치 · 돛대가 있어 한 값으로는 발이 묻혔다 — 배 모델을 재서 고른 자리고, 배를 고치면 voyagecoop.test 가 어긋난 것을 알려 준다 */
type Spot3 = readonly [number, number, number];
export const CREW_AT: Readonly<Record<string, readonly [Spot3, Spot3]>> = {
  raft: [[-1.95, 0.29, 0.5], [0.7, 0.27, -0.4]], rowboat: [[-0.55, 0.15, -0.05], [1.47, 0.45, -0.15]], tongtong: [[0.2, 0.82, 0.45], [1.92, 0.87, -0.55]], fisher: [[0.53, 0.93, 0.6], [2.35, 1.4, -0.7]],
  yacht: [[2.37, 1.27, 0.62], [3.97, 1.3, -0.62]], speed: [[-2.65, 0.92, 0.55], [-0.95, 0.92, -0.55]], explorer: [[4.98, 2.63, 1.35], [6.62, 3.1, -1.05]], cruise: [[10.38, 4.2, 1.7], [12.02, 4.34, -1.7]],
  duck: [[-1.12, 0.29, 0.3], [-1.12, 0.29, -0.3]], rib: [[-2.05, 0.36, 0.5], [1.02, 0.41, -0.1]], catamaran: [[-4.2, 1.3, 2.62], [-4.2, 1.3, -2.62]], galleon: [[0.75, 1.98, 1.7], [3.4, 2.14, -1.75]], turtle: [[-10.3, 2.29, 1.9], [-7.6, 2.28, -2.0]],
  snowman: [[-1.15, 0.32, 0.45], [0.25, 0.35, -0.5]], giftboat: [[-2.25, 0.5, 0.6], [-0.8, 0.45, -0.7]], ginger: [[-3.75, 0.7, 0.3], [-2.2, 0.62, -0.85]], sleigh: [[-1.5, 0.58, 0.8], [-1.5, 0.58, -0.8]], treeship: [[-5.3, 1.17, 1.15], [-3.7, 1.12, -1.2]], market: [[-10.9, 1.88, 1.85], [-9.2, 1.82, -1.85]],
};
/** 달리는 동안 얻어 탄 사람이 서는 자리(lib/seacrew) — 위의 두 자리(발밑을 재 둔 자리) 가운데 키를 잡은 사람과 겹치지 않는 쪽 */
const FORE: ReadonlySet<string> = new Set(["raft", "rowboat", "rib", "turtle", "giftboat", "ginger", "sleigh"]);
export const rideSpot = (boat: string, out: T.Vector3) => out.fromArray((CREW_AT[boat] ?? CREW_AT.raft)[FORE.has(boat) || !CREW_AT[boat] ? 1 : 0] as [number, number, number]);
export const crewSpot = (boat: string, side: 1 | -1, out: T.Vector3) => out.fromArray((CREW_AT[boat] ?? CREW_AT.raft)[side > 0 ? 0 : 1] as [number, number, number]);
export class Crew {
  root = new T.Group(); act: CrewAct | null = null; /** 물고기가 이미 배에 올라왔다 — 뜰채를 세워 든다(앞에서 보는 화면을 가리지 않게) */ landed = false;
  private hero: Hero | null = null; private look = ""; private on = 0; private t = 0;
  private m: T.Material;
  constructor(m: T.Material) { this.m = m; this.root.visible = false; }
  /** look 만 주면 미리 지어 숨겨 둔다(부르는 순간 멈칫하지 않게) · act 를 주면 올라탄다 · 둘 다 없으면 내린다 */
  set(look: Outfit | null, act: CrewAct | null) {
    const key = look ? JSON.stringify(look) : ""; if (key !== this.look) { this.drop(); this.look = key; if (look) { const h = this.hero = new Hero(look, this.m); for (const c of h.rod.children) c.visible = false; h.rod.add(net(this.m)); this.root.add(h.root); } }
    if (act !== this.act) { if (!this.act) this.on = 0; this.act = act; this.t = 0; }
  }
  /** where — 배 위에 설 자리(배 좌표) · yaw — 물을 보는 쪽 · still — 움직임 줄이기 */
  update(dt: number, time: number, where: T.Vector3 | null, yaw: number, still: boolean) {
    const h = this.hero, show = !!h && !!this.act && !!where; this.root.visible = show; if (!show || !h || !where) { this.on = 0; return; }
    this.on = still ? 1 : Math.min(1, this.on + dt / 0.55); this.t += dt; const u = this.on, hop = Math.sin(u * Math.PI) * 0.55; this.root.position.copy(where); this.root.position.y += hop; this.root.rotation.y = yaw; this.root.scale.setScalar(0.6 + 0.4 * Math.min(1, u * 2.5));
    const a = this.act, s: HeroState = { mode: "fish", pose: "wheel", phase: a === "miss" ? "lost" : a === "reach" && !this.landed ? "bite" : "power", t: this.t, power: a === "reach" ? 0.12 : 0.2 + (still ? 0 : Math.abs(Math.sin(this.t * 5)) * 0.22 * Math.max(0, 1 - this.t / 4)), tension: 0, hold: false, lean: 0, surge: false, steer: 0, speed: 0, boost: false, show: 0, time: time + 1.7, glad: a === "cheer" }; h.update(s, dt, DOWN); if (s.phase === "power") h.rod.quaternion.premultiply(OUT); // 세워 든 자루가 얼굴 앞을 지나지 않게 바깥으로
  }
  private drop() { const h = this.hero; if (!h) return; this.root.remove(h.root); h.dispose(); this.hero = null; }
  dispose() { this.drop(); this.look = ""; }
}
