/** 종마다 하나씩 가진 특기(2026-12-28) [사용자: "독특한 친구들은 특성을 타야해 … 높은 등급부터는 꼭 기믹이 있어야한다고 생각해"]
 *  누구나 하는 몸짓(antics.ts — 횡전 · 급가속 …)과 다르다. 그 종만의 버릇을 실제 동물(또는 전설 속 모습)에서 가져왔다.
 *   - 저절로 한다: 개체마다 30 ~ 42초에 한 번. 누르면 그 자리에서 바로 보여 준다(예전 재주는 눌러야만 나와서 있는 줄 몰랐다)
 *   - (물고기 번호 · 종 · 물고기 시계)만의 함수다 — 난수 없음, 같은 시각 = 두 사람 화면에서 같은 특기
 *   - 자세는 '길 위의 자리에 더할 값'이다. 시작과 끝은 모두 0 이라 헤엄에서 이어지고 헤엄으로 돌아간다
 *  물 밖으로 뛰는 재주(breach.ts)를 가진 종은 그 재주를 저절로도 하게 한다(trickDue). 순수 — three 없음.
 *  2026-12-28 두 번째 [사용자: "특성 기믹은 거의 다 물위로 점프하는게 대부분인거같아 … 그런특성을 말한거야"] — 뛰는 재주로 때우던 종에 그 동물이 실제로 사는 방식
 *  (거품 그물 · 해면 물기 · 알자리 파기 · 서서 자기 · 돌 물어 오기 · 으름장)을 줬다. 누르면 이쪽을 하고, 뛰기는 정말 뛰는 종만 가끔 저절로 한다 */

export type GimmickKind =
  | "headstand" | "bask" | "tilt" | "gulp" | "balloon" | "lure" | "perch" | "dig" | "bury" | "display" | "ascend" | "slash" | "somersault" | "sway"
  | "hang" | "strike" | "whirl" | "gape" | "drill" | "boom" | "sprint" | "plunge" | "flutter" | "dance" | "flash" | "hunch" | "rear" | "tailflip"
  | "waddle" | "coil" | "ram" | "playdead" | "spit" | "clap"
  | "menace" | "bubblenet" | "lunge" | "trapfeed" | "mudroll" | "doze" | "bubblering" | "forage" | "toy" | "fetch" | "redd" | "stem" | "nap" | "snack" | "lodge" | "crack" | "blow";
/** 자세 — pitch · yaw · roll 은 rad(머리 들기 + · 왼쪽 + · 구르기), fwd · side · lift 는 몸길이 배, top · floor 는 수면 · 바닥까지의 몫(0~1),
 *  beat · amp 는 꼬리 박자 · 폭 배율, bend 는 몸 휘기, puff 는 크기 배율, jaw 는 입 벌리기(0~1), 나머지는 효과의 세기(0~1).
 *  back 은 배를 위로 돌린 정도(0~1, 이미 누워 있으면 모자란 만큼만) · face 는 보는 사람 쪽으로 돌아서기(0~1) · steer 는 옆으로 옮겨도 머리를 그쪽으로 돌리지 않기(0~1, 제 yaw 로 도는 특기) · prop 은 입에 문 물건의 크기(0~1) · ring 은 거품 고리 · spout 은 숨구멍으로 뿜는 힘(0~1, 0.5 를 넘는 순간 한 번) */
export type GimmickPose = { pitch: number; yaw: number; roll: number; fwd: number; side: number; lift: number; top: number; floor: number; beat: number; amp: number; bend: number; puff: number; jaw: number; sand: number; bubble: number; spit: number; face: number; steer: number; prop: number; ring: number; back: number; spout: number; sink: number };
export const newGimmickPose = (): GimmickPose => ({ pitch: 0, yaw: 0, roll: 0, fwd: 0, side: 0, lift: 0, top: 0, floor: 0, beat: 1, amp: 1, bend: 0, puff: 1, jaw: 0, sand: 0, bubble: 0, spit: 0, face: 0, steer: 0, prop: 0, ring: 0, back: 0, spout: 0, sink: 0 });

import { TRIP } from "./lodge.ts";
import { sleepBlocks } from "./sleep.ts";
import { CLAM, clamBelly, clamHits } from "./paws.ts";

const TAU = Math.PI * 2;
const S = (x: number) => { const v = x < 0 ? 0 : x > 1 ? 1 : x; return v * v * (3 - 2 * v); };
/** 들어가고 나오는 모양 — 시작 i 초 · 끝 o 초 */
const E = (t: number, d: number, i: number, o: number) => S(t / i) * S((d - t) / o);
/** a ~ b 초 사이만 1 */
const B = (t: number, a: number, b: number, i = 0.3, o = 0.3) => S((t - a) / i) * S((b - t) / o);
const sin = (hz: number, t: number, ph = 0) => Math.sin(TAU * hz * t + ph);
/** 한 번 솟았다 내려오는 통통 뛰기 */
const hop = (t: number, t0: number, s: number) => { const x = (t - t0) / s; return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x); };

type Shape = { dur: number; /** 길 위의 시간 — [늦추는 몫(1 = 그 자리에 멈춤, 음수 = 앞질러 달림), 시작 초, 끝 초]. 늦춘 만큼은 끝난 뒤 천천히 따라잡는다(pathLag) */ hold?: readonly [number, number, number]; /** 따라잡는 데 걸리는 시간(초) — 없으면 CATCH_UP */ back?: number; /** 간격 배율 — 오래 걸리는 특기는 드물게 */ every?: number; pose: (t: number, d: number, p: GimmickPose) => void };
const SHAPES: Record<GimmickKind, Shape> = {
  // 물구나무 — 머리를 아래로 세우고 가만히 떠서 천천히 돈다
  headstand: { dur: 9, hold: [1, 0, 9], pose: (t, d, p) => { const e = E(t, d, 1.6, 1.8); p.pitch = -1.35 * e; p.lift = 0.38 * e; p.roll = 0.35 * Math.sin(0.9 * t) * e; p.amp = 1 - 0.5 * e; p.beat = 1 - 0.4 * e; } },
  // 일광욕 — 수면까지 올라가 옆으로 눕는다
  bask: { dur: 14, hold: [0.85, 1, 13], pose: (t, d, p) => { const e = E(t, d, 3.2, 3.4), r = B(t, 2.6, 11.2, 1.5, 1.6); p.top = 0.98 * e; p.roll = 1.4 * r; p.amp = 1 - 0.6 * r; p.beat = 1 - 0.4 * r; } },
  // 기울여 헤엄 — 몸을 60° 눕혀 가다가 반대로
  tilt: { dur: 10, pose: (t, d, p) => { p.roll = 1.05 * E(t, d, 1.2, 1.2) * (1 - 2 * S((t - 4.5) / 1)); } },
  // 수면 뻐끔 — 올라가 입을 내밀고 뻐끔거린다
  gulp: { dur: 8.5, hold: [0.9, 1.2, 7.6], pose: (t, d, p) => { const e = E(t, d, 2.4, 2.4), m = B(t, 2.2, 6.4, 0.3, 0.3); p.top = e; p.pitch = 0.7 * e; p.jaw = m * Math.max(0, sin(0.95, t - 2.2)) * 0.8; p.bubble = m * 0.6; p.beat = 1 - 0.3 * e; } },
  // 부풀리기 — 물을 들이켜 몸을 키웠다가 스르르
  balloon: { dur: 7.5, hold: [0.85, 0, 7], pose: (t, d, p) => { const e = E(t, d, 0.9, 2); p.puff = 1 + 0.36 * e; p.jaw = 0.8 * B(t, 0.1, 1.7, 0.4, 0.6); p.pitch = 0.14 * e; p.roll = 0.08 * Math.sin(3 * t) * e; p.beat = 1 - 0.5 * e; p.amp = 1 - 0.4 * e; } },
  // 낚시 — 가만히 미끼를 까딱이다가 덥석
  lure: { dur: 9.5, hold: [1, 0, 6], pose: (t, d, p) => { const w = B(t, 0.8, 5.9, 0.8, 0.3), l = B(t, 6, 9.5, 0.14, 3); p.pitch = 0.2 * w; p.roll = 0.05 * sin(1.6, t) * w; p.yaw = 0.1 * sin(1.1, t) * w; p.fwd = 0.5 * l; p.jaw = 0.12 * w + 0.88 * B(t, 5.95, 6.75, 0.12, 0.2); p.amp = 1 - 0.7 * w; p.beat = 1 + 1.5 * l; } },
  // 통통 옮겨 앉기 — 가슴지느러미로 바닥을 짚으며 세 번 뛴다
  perch: { dur: 7, hold: [1, 0, 6.6], pose: (t, d, p) => {
    const a = S((t - 0.6) / 0.7), b = S((t - 2.7) / 0.8), c = S((t - 5) / 0.8), h = hop(t, 0.6, 0.7) + hop(t, 2.7, 0.8) * 1.2 + hop(t, 5, 0.8);
    p.side = 0.5 * a - b + 0.5 * c; p.fwd = 0.4 * (b - c); p.lift = 0.3 * h; p.roll = 0.12 * h; p.beat = 1 + h; p.sand = B(t, 1.2, 1.6, 0.05, 0.2) + B(t, 3.4, 3.8, 0.05, 0.2) + B(t, 5.7, 6.1, 0.05, 0.2); } },
  // 바닥 파기 — 내려가 주둥이를 박고 모래를 뒤진다
  dig: { dur: 10, hold: [1, 0.8, 9.2], pose: (t, d, p) => { const e = E(t, d, 2.4, 2.4), w = B(t, 1.8, 7.8, 0.9, 1); p.floor = e; p.pitch = -0.9 * w + 0.16 * sin(1.3, t) * w; p.jaw = 0.35 * w * Math.max(0, sin(1.3, t)); p.beat = 1 + 0.8 * w; p.amp = 1 + 0.3 * w; p.sand = w; } },
  // 모래 덮기 — 바닥에서 온몸을 떨어 모래를 뒤집어쓴다
  bury: { dur: 7, hold: [1, 0.4, 6.6], pose: (t, d, p) => { const e = E(t, d, 1.4, 1.6), w = B(t, 1, 4.4, 0.3, 0.6); p.floor = e; p.roll = 0.09 * sin(4.5, t) * w; p.yaw = 0.05 * sin(3.1, t) * w; p.lift = -0.02 * w; p.amp = 1 + 0.9 * w; p.beat = 1 + 1.4 * w; p.sand = w; } },
  // 뽐내기 — 지느러미를 펴고 활처럼 휘어 파르르
  display: { dur: 7.5, hold: [0.85, 0, 7.2], pose: (t, d, p) => { const e = E(t, d, 0.9, 1.1); p.bend = 0.9 * sin(0.3, t) * e; p.yaw = (0.45 * sin(0.22, t) + 0.035 * sin(5.5, t)) * e; p.roll = 0.18 * sin(0.3, t, 1) * e; p.puff = 1 + 0.06 * e; p.amp = 1 + 0.8 * e; p.beat = 1 + 0.6 * e; } },
  // 승천 — 나선을 그리며 수면까지 치솟는다
  ascend: { dur: 13, hold: [0.6, 0, 12], pose: (t, d, p) => { const e = E(t, d, 1.8, 2.8), w = TAU * 2.5 * S(t / d); p.top = 0.94 * S(t / 5.5) * S((d - t) / 5); p.side = 0.55 * Math.sin(w) * e; p.fwd = 0.45 * (1 - Math.cos(w)) * e; p.roll = TAU * 2 * S((t - 0.8) / 6.5); p.beat = 1 + 0.6 * e; p.bubble = B(t, 0.6, 6, 0.4, 1); } },
  // 베기 — 주둥이를 좌우로 휘두르며 밀고 들어간다
  slash: { dur: 5, hold: [0.4, 0, 4.4], pose: (t, d, p) => { const e = E(t, d, 0.5, 0.8); p.yaw = 0.6 * sin(1.3, t) * e; p.bend = 0.8 * sin(1.3, t, 0.6) * e; p.roll = 0.18 * sin(1.3, t, 1.2) * e; p.fwd = 0.45 * B(t, 0.5, 5, 0.8, 2.4); p.beat = 1 + 0.6 * e; p.jaw = 0.2 * e; } },
  // 공중제비 — 배를 보이며 뒤로 두 바퀴
  somersault: { dur: 7.5, hold: [0.8, 0, 7.2], pose: (t, d, p) => { const a = TAU * 2 * S((t - 0.5) / 6.2); p.pitch = a; p.fwd = 0.3 * Math.sin(a); p.lift = 0.3 * (1 - Math.cos(a)); p.beat = 1.3; } },
  // 흔들흔들 — 물풀처럼 몸을 맡긴다
  sway: { dur: 10, hold: [0.85, 0, 9.6], pose: (t, d, p) => { const e = E(t, d, 1.3, 1.5); p.roll = 0.42 * sin(0.32, t) * e; p.side = 0.2 * sin(0.32, t) * e; p.lift = 0.06 * sin(0.64, t) * e; p.amp = 1 - 0.5 * e; } },
  // 매달려 노리기 — 비스듬히 떠서 기다리다 위로 솟구쳐 문다
  hang: { dur: 9, hold: [1, 0, 6.3], pose: (t, d, p) => { const l = B(t, 6.2, 9, 0.16, 2.3); p.pitch = 0.85 * B(t, 0.4, 7, 1.4, 0.9); p.jaw = 0.2 * B(t, 1.5, 6, 0.6, 0.2) + 0.8 * B(t, 6.05, 6.95, 0.12, 0.25); p.lift = 0.2 * B(t, 0.4, 9, 1.4, 2.3) + 0.4 * l; p.fwd = 0.3 * l; p.amp = 1 - 0.8 * B(t, 1, 6, 0.8, 0.2); p.beat = 1 + 1.6 * l; } },
  // 덥석 — 몸을 S 로 말았다가 튀어 나간다
  strike: { dur: 9, hold: [1, 0, 4.2], pose: (t, d, p) => { const c = B(t, 0.4, 4, 1.3, 0.18), l = B(t, 3.9, 9, 0.28, 4.4); p.bend = 1.2 * c; p.fwd = 0.8 * l - 0.2 * c; p.jaw = B(t, 3.75, 4.6, 0.15, 0.2); p.amp = 1 - 0.6 * c; p.beat = 1 + 2 * l; } },
  // 팽이 — 제자리에서 빙글빙글
  whirl: { dur: 7, hold: [0.9, 0, 6.8], pose: (t, d, p) => { const e = E(t, d, 0.9, 1); p.yaw = TAU * 3 * S((t - 0.4) / 6); p.lift = 0.4 * Math.sin((Math.PI * t) / d) ** 2; p.roll = 0.22 * e; p.beat = 1 + 0.5 * e; } },
  // 입 크게 — 턱이 빠질 듯 벌리고 헤엄친다
  gape: { dur: 7.5, hold: [0.3, 0, 7.2], pose: (t, d, p) => { const e = E(t, d, 1.4, 1.4); p.jaw = e; p.puff = 1 + 0.03 * e; p.pitch = 0.08 * e; } },
  // 회전 뚫기 — 제 몸을 축으로 데굴데굴(장어가 먹이를 뜯는 법)
  drill: { dur: 5.5, hold: [0.5, 0, 5.2], pose: (t, d, p) => { p.roll = TAU * 4 * S((t - 0.3) / 4.6); p.fwd = 0.45 * Math.sin((Math.PI * t) / d) ** 2; p.beat = 1.6; p.bubble = B(t, 0.6, 4.6, 0.3, 0.5); } },
  // 북소리 — 부레를 울려 온몸이 둥둥 떨린다
  boom: { dur: 6.5, hold: [0.9, 0, 6.2], pose: (t, d, p) => { const e = E(t, d, 0.6, 0.9), b = B(t, 0.7, 1.8, 0.08, 0.35) + B(t, 2.4, 3.5, 0.08, 0.35) + B(t, 4.1, 5.2, 0.08, 0.35); p.puff = 1 + 0.045 * sin(6.5, t) * b; p.roll = 0.05 * sin(6.5, t, 0.7) * b; p.pitch = 0.14 * e; p.jaw = 0.25 * b; p.bubble = b * 0.7; p.sand = b * 0.6; } },
  // 질주 — 총알처럼 튀어 나갔다가 무리로 돌아온다
  sprint: { dur: 6.5, hold: [-2.8, 0, 2], pose: (t, d, p) => { p.beat = 1 + 2.2 * B(t, 0, 1.7, 0.2, 0.8); p.amp = 1 + 0.15 * B(t, 0, 1.7, 0.2, 0.8); p.bubble = B(t, 0.05, 1.8, 0.1, 0.6); } },
  // 내리꽂기 — 바닥까지 깊이 잠수했다가 올라온다
  plunge: { dur: 13, pose: (t, d, p) => { p.floor = 0.95 * S(t / 4.2) * S((d - t) / 5); p.beat = 1 + 0.4 * B(t, 0, 4, 0.5, 1); p.bubble = B(t, 0.3, 3.8, 0.3, 0.8) * 0.8; } },
  // 물결 — 위아래로 너울거린다
  flutter: { dur: 7.5, pose: (t, d, p) => { const e = E(t, d, 1, 1.2); p.lift = 0.26 * sin(0.7, t) * e; p.pitch = 0.3 * sin(0.7, t, Math.PI / 2) * e; p.roll = 0.12 * sin(0.35, t) * e; p.amp = 1 + 0.6 * e; p.beat = 1 + 0.4 * e; } },
  // 춤 — 오르내리며 한 바퀴 돈다
  dance: { dur: 10, hold: [0.95, 0, 9.6], pose: (t, d, p) => { const e = E(t, d, 1.2, 1.4); p.yaw = TAU * S((t - 1.6) / 6.6); p.lift = 0.3 * sin(0.25, t) * e; p.side = 0.18 * sin(0.5, t) * e; p.roll = 0.14 * sin(0.5, t, 0.8) * e; p.bend = 0.3 * sin(0.5, t) * e; p.beat = 1 + 0.5 * e; } },
  // 번쩍 — 몸을 뒤집어 옆구리를 두 번 비춘다
  flash: { dur: 5, pose: (t, _d, p) => { p.roll = 1.3 * (B(t, 0.4, 1.7, 0.4, 0.45) - B(t, 2.3, 3.6, 0.4, 0.45)); p.fwd = 0.3 * B(t, 0.3, 4.4, 1, 1.6); p.beat = 1 + 0.5 * B(t, 0.3, 4, 0.4, 0.8); } },
  // 으름장 — 등을 굽히고 고개를 들어 몸을 크게 뒤튼다(상어의 경고)
  hunch: { dur: 7.5, hold: [0.45, 0, 7.2], pose: (t, d, p) => { const e = E(t, d, 0.9, 1.2); p.pitch = 0.36 * e; p.bend = 1 * sin(0.5, t) * e; p.yaw = 0.28 * sin(0.5, t, 0.5) * e; p.amp = 1 + 0.5 * e; } },
  // 치켜들기 — 앞몸을 세우고 위협한다
  rear: { dur: 7.5, hold: [1, 0, 7.2], pose: (t, d, p) => { const e = E(t, d, 0.8, 1.1); p.pitch = 0.55 * e; p.lift = 0.12 * e; p.roll = 0.14 * sin(0.5, t) * e; p.jaw = 0.5 * B(t, 1.6, 5.4, 0.4, 0.6); p.sand = B(t, 0.2, 0.8, 0.1, 0.3); p.amp = 1 - 0.5 * e; } },
  // 꼬리 튕기기 — 꼬리를 접어 뒤로 두 번 튄다
  tailflip: { dur: 6, hold: [0.7, 0, 3], pose: (t, d, p) => { const k = hop(t, 0.5, 0.45) + hop(t, 1.5, 0.45); p.fwd = -(0.75 * S((t - 0.5) / 0.3) + 0.65 * S((t - 1.5) / 0.3)) * S((d - t) / 3); p.lift = 0.22 * k; p.pitch = -0.4 * k; p.bubble = k; p.sand = k; } },
  // 뒤뚱 걷기 — 지느러미 다리로 바닥을 딛는다
  waddle: { dur: 9, hold: [0.9, 0.6, 8.6], pose: (t, d, p) => { const e = E(t, d, 0.8, 1); p.floor = 0.9 * E(t, d, 1.6, 2); p.roll = 0.2 * sin(0.9, t) * e; p.yaw = 0.26 * sin(0.9, t, 1.2) * e; p.fwd = 0.5 * Math.sin((Math.PI * t) / d) ** 2; p.lift = 0.05 * sin(0.9, t) ** 2 * e; p.sand = 0.5 * B(t, 1.6, 7, 0.4, 0.6); } },
  // 몸 말기 — 도넛처럼 동그랗게 만다
  coil: { dur: 9, hold: [1, 0, 8.6], pose: (t, d, p) => { const e = E(t, d, 1.7, 1.9); p.bend = 4.2 * e; p.roll = 0.2 * e; p.amp = 1 - 0.7 * e; p.beat = 1 - 0.6 * e; } },
  // 들이받기 — 물러섰다가 이마로 쿵, 두 번
  ram: { dur: 7, hold: [1, 0, 6.6], pose: (t, d, p) => {
    const b = B(t, 0.3, 1.85, 0.9, 0.3) + B(t, 3, 4.55, 0.9, 0.3), c = B(t, 1.55, 3, 0.3, 1) + B(t, 4.25, 5.8, 0.3, 1.1), h = B(t, 1.7, 2.1, 0.05, 0.25) + B(t, 4.4, 4.8, 0.05, 0.25);
    p.fwd = 0.6 * c - 0.4 * b; p.pitch = -0.16 * c; p.puff = 1 - 0.05 * h; p.beat = 1 + 1.6 * c; p.sand = h; p.bubble = h; } },
  // 죽은 척 — 바닥에 옆으로 누워 꼼짝 않는다
  playdead: { dur: 12, hold: [1, 0.8, 11], pose: (t, d, p) => { const r = B(t, 1.8, 9.4, 1.4, 1.2); p.floor = 0.97 * E(t, d, 3.2, 3); p.roll = 1.5 * r; p.amp = 1 - 0.95 * r; p.beat = 1 - 0.8 * r; } },
  // 물총 — 수면 아래에서 조준해 세 발
  spit: { dur: 9, hold: [1, 1.2, 8], pose: (t, d, p) => { const e = E(t, d, 2.2, 2.4), h = B(t, 2.9, 3.2, 0.08, 0.15) + B(t, 4.2, 4.5, 0.08, 0.15) + B(t, 5.5, 5.8, 0.08, 0.15); p.top = 0.97 * e; p.pitch = 0.75 * B(t, 1.6, 7, 0.8, 1); p.fwd = -0.05 * h; p.jaw = 0.4 * h; p.spit = h; p.amp = 1 - 0.6 * e; } },
  // 탁 닫기 — 껍데기를 여닫아 물을 뿜는다
  clap: { dur: 6, hold: [0.5, 0, 5], pose: (t, d, p) => { const h = B(t, 1, 1.7, 0.08, 0.5) + B(t, 3.2, 4, 0.08, 0.6); p.puff = 1 + 0.05 * E(t, d, 0.8, 1) - 0.12 * h; p.bubble = B(t, 1, 1.9, 0.05, 0.6) + B(t, 3.2, 4.2, 0.05, 0.6); } },
  // ── 2026-12-28 두 번째 — 실제로 사는 방식 ──
  // 노려보기 — 멈춰 서서 이쪽으로 돌아선 뒤, 이빨을 드러내고 두 번 으르렁댄다(범고래 · 북극곰)
  menace: { dur: 7, hold: [1, 0, 6.6], pose: (t, d, p) => { const e = E(t, d, 1.1, 1.3), a = B(t, 1.5, 2.7, 0.22, 0.35), b = B(t, 3.5, 5.3, 0.2, 0.5), w = a + b; p.face = e; p.steer = e; p.fwd = 0.3 * B(t, 1.3, 5.9, 0.7, 1.4); p.jaw = 0.65 * a + b; p.pitch = 0.1 * e - 0.12 * w; p.yaw = 0.07 * sin(1.4, t) * b; p.roll = 0.05 * sin(5.5, t) * w; p.bubble = 0.3 * w; p.amp = 1 - 0.55 * e; } },
  // 거품 그물 — 거품을 뿜으며 한 바퀴 반을 돌아 올라와, 그물 한가운데로 입을 벌리고 솟는다(혹등고래)
  bubblenet: { dur: 15, hold: [1, 0, 13], pose: (t, d, p) => { const w = TAU * 1.5 * S((t - 0.6) / 8), e = B(t, 0.6, 9.6, 1.4, 1.2), l = B(t, 9, 13, 0.9, 1.6); p.steer = B(t, 0.3, 13.4, 0.6, 1.2); p.yaw = w * (1 - S((t - 10.6) / 3.2)) + TAU * 2 * S((t - 10.6) / 3.2); p.fwd = 0.34 * Math.sin(w) * e; p.side = -0.34 * (1 - Math.cos(w)) * e; p.floor = 0.55 * B(t, 0.2, 9.4, 2, 6.4); p.roll = 0.35 * e; p.pitch = 0.85 * l; p.jaw = B(t, 9.2, 11.4, 0.5, 0.4); p.bubble = B(t, 0.8, 8.6, 0.4, 0.6); p.beat = 1 + 0.5 * e; } },
  // 옆으로 누워 들이켜기 — 몸을 90도 눕히고 턱을 벌려 물째 삼킨 뒤, 목을 부풀려 걸러 낸다(수염고래)
  lunge: { dur: 9.5, hold: [-0.7, 0.6, 3], pose: (t, d, p) => { const r = B(t, 0.6, 6.4, 1.3, 1.6); p.roll = 1.35 * r; p.jaw = B(t, 1.9, 4.2, 0.6, 0.5); p.puff = 1 + 0.07 * B(t, 3.9, 8.6, 0.7, 2.4); p.beat = 1 + 1.1 * B(t, 0.2, 2.8, 0.5, 0.7); p.amp = 1 - 0.35 * B(t, 3.2, 8.4, 0.8, 1); p.bubble = B(t, 4.4, 7.6, 0.4, 0.8); p.pitch = 0.08 * Math.sin((Math.PI * t) / d); } },
  // 덫 놓기 — 수면에 서서 입을 벌린 채 가만히 있으면 물고기가 제 발로 들어온다(브라이드고래)
  trapfeed: { dur: 13, hold: [1, 0, 12], pose: (t, d, p) => { const e = E(t, d, 2.8, 2.8), m = B(t, 3, 9.6, 1.1, 0.35); p.top = 0.95 * e; p.pitch = 0.95 * e; p.jaw = m; p.roll = 0.06 * sin(0.3, t) * e; p.amp = 1 - 0.75 * e; p.beat = 1 - 0.4 * e; } },
  // 바닥 훑기 — 옆으로 누워 진흙째 빨아들이고 앞으로 나아간다(귀신고래)
  mudroll: { dur: 13, hold: [0.6, 1, 11.6], pose: (t, d, p) => { const e = E(t, d, 3, 3.2), w = B(t, 2.6, 9.6, 0.8, 1); p.floor = 0.96 * e; p.roll = 1.2 * B(t, 1.6, 10.4, 1.4, 1.6); p.pitch = -0.16 * w; p.jaw = 0.4 * w * Math.max(0, sin(0.7, t)); p.sand = w; p.amp = 1 - 0.3 * w; } },
  // 서서 자기 — 몸을 곧추세우고 꼼짝 않고 떠 있는다(향유고래 · 물범)
  doze: { dur: 14.5, hold: [1, 0, 13.6], pose: (t, d, p) => { const e = E(t, d, 3.2, 3.2); p.pitch = 1.36 * e; p.top = 0.45 * e; p.lift = 0.03 * sin(0.18, t) * e; p.roll = 0.5 * Math.sin(0.22 * t) * e; p.amp = 1 - 0.92 * e; p.beat = 1 - 0.8 * e; } },
  // 거품 고리 — 고리를 두 번 뿜고 그 가운데로 지나간다(벨루가)
  bubblering: { dur: 9, hold: [1, 0, 6.8], pose: (t, d, p) => { const e = E(t, d, 0.9, 1.6), a = B(t, 1.5, 2, 0.12, 0.3) + B(t, 3.1, 3.6, 0.12, 0.3); p.floor = 0.4 * e; p.pitch = 0.12 * e + 0.1 * a; p.jaw = 0.4 * a; p.ring = a; p.fwd = -0.05 * a + 0.75 * B(t, 4.4, 9, 1.3, 2.4); p.roll = 0.7 * Math.sin((Math.PI * S((t - 4.6) / 2.8)) * 2); p.amp = 1 - 0.4 * B(t, 0.4, 4.2, 0.6, 0.5); p.beat = 1 + 0.8 * B(t, 4.3, 6.6, 0.4, 0.8); } },
  // 주둥이 덮개 — 해면을 주둥이에 쓰고 바닥을 헤집어 숨은 물고기를 찾는다(큰돌고래)
  forage: { dur: 13, hold: [0.75, 1.4, 11.4], pose: (t, d, p) => { const e = E(t, d, 2.8, 3), w = B(t, 2.6, 9.4, 0.8, 1); p.prop = B(t, 0.3, 11.4, 0.5, 0.6); p.floor = 0.94 * e; p.pitch = -0.62 * w + 0.12 * sin(1.1, t) * w; p.yaw = 0.2 * sin(0.55, t) * w; p.sand = w; p.beat = 1 + 0.5 * w; } },
  // 장난감 — 물건을 물고 구르며 까분다(알락돌고래의 해초 · 바다사자의 불가사리)
  toy: { dur: 11, hold: [0.5, 0, 10], pose: (t, d, p) => { const e = E(t, d, 1.1, 1.4); p.prop = B(t, 0.3, 9.4, 0.5, 0.5); p.roll = TAU * S((t - 1.6) / 2.6) + TAU * S((t - 5.6) / 2.6); p.lift = 0.3 * sin(0.2, t) * e; p.side = 0.22 * sin(0.4, t) * e; p.pitch = 0.3 * sin(0.4, t, 0.8) * e; p.beat = 1 + 0.6 * e; } },
  // 물어 오기 — 바닥에서 조약돌을 골라 물고 올라온다(젠투 · 아델리펭귄)
  fetch: { dur: 13, hold: [0.8, 0.6, 9], pose: (t, d, p) => { const dn = B(t, 0.4, 5.6, 2.4, 1.8), w = B(t, 2.6, 4.8, 0.5, 0.6); p.floor = 0.95 * dn; p.pitch = -0.85 * w + 0.35 * B(t, 5.6, 9, 1, 1.4); p.prop = B(t, 4.1, 12, 0.18, 0.5); p.sand = B(t, 3, 4.3, 0.2, 0.3); p.top = 0.55 * B(t, 6, 12.6, 3, 2.8); p.beat = 1 + 0.9 * (B(t, 0.4, 2.6, 0.4, 0.6) + B(t, 5.2, 8.6, 0.5, 0.8)); } },
  // 알자리 파기 — 옆으로 누워 꼬리로 자갈을 세 번 퍼낸다(연어)
  redd: { dur: 12, hold: [1, 0.6, 11], pose: (t, d, p) => { const e = E(t, d, 2.2, 2.4), w = B(t, 2.2, 3.7, 0.25, 0.35) + B(t, 4.9, 6.4, 0.25, 0.35) + B(t, 7.6, 9.1, 0.25, 0.35); p.floor = 0.95 * e; p.roll = 1.15 * w; p.fwd = 0.1 * w; p.beat = 1 + 1.6 * w; p.amp = 1 + 1.1 * w; p.sand = -w; p.pitch = 0.1 * w; } },
  // 여울 버티기 — 물살을 맞받아 제자리에서 힘차게 헤엄친다(열목어)
  stem: { dur: 9, hold: [1, 0, 8.6], pose: (t, d, p) => { const e = E(t, d, 0.9, 1.1); p.beat = 1 + 1.5 * e; p.amp = 1 + 0.25 * e; p.fwd = 0.14 * sin(0.33, t) * e; p.side = 0.1 * sin(0.47, t) * e; p.yaw = 0.1 * sin(0.47, t, 1.1) * e; p.pitch = 0.05 * e; p.bubble = 0.6 * e; } },
  // 토막잠 — 몇 초씩 고개를 떨구며 꾸벅꾸벅 존다(턱끈펭귄)
  nap: { dur: 11, hold: [0.9, 0, 10.4], pose: (t, d, p) => { const e = E(t, d, 1, 1.2), n = (a: number) => S((t - a) / 1.1) * (1 - S((t - a - 1.5) / 0.22)), w = n(0.9) + n(3.9) + n(6.9); p.pitch = -0.5 * w + 0.12 * e; p.roll = 0.16 * w; p.lift = -0.07 * w; p.amp = 1 - 0.8 * e; p.beat = 1 - 0.6 * e; } },
  // 간식 — 좋아하는 것을 들고 야금야금 먹는다(갓파의 오이)
  snack: { dur: 10, hold: [0.9, 0, 9.4], pose: (t, d, p) => { const e = E(t, d, 1, 1.2), b = Math.max(0, sin(1.5, t)); p.prop = 1 - 0.55 * S((t - 2) / 6.6); p.prop *= B(t, 0.3, 9.2, 0.4, 0.4); p.pitch = 0.24 * e - 0.05 * b * e; p.roll = 0.14 * sin(0.4, t) * e; p.lift = 0.05 * sin(0.8, t) * e; p.amp = 1 - 0.4 * e; } },
  // 집짓기(수달) — 나뭇가지까지 헤엄쳐 가서 물고 와 집에 밀어 넣는다. 자리 · 방향은 lodge.ts 의 tripPose 가 정하고 여기선 때와 꼬리만
  lodge: { dur: TRIP.dur, hold: [1, 0.02, TRIP.end], back: 44, every: 2.4, pose: (t, d, p) => { p.steer = E(t, d, 0.6, 0.6); p.prop = B(t, TRIP.grab, TRIP.drop + 1.3, 0.45, 0.5); p.bubble = 0.4 * (B(t, 1.2, 3.6, 0.6, 1) + B(t, TRIP.home, TRIP.home + 1.9, 0.2, 0.4)); p.beat = 1 + 0.5 * B(t, 0.6, TRIP.end, 0.8, 1.2); } },
  // 조개 까기(해달) — 물 위에 누워 배 위의 돌에 조개를 내리쳐 깨고, 벌려서 속을 먹는다. 앞발 · 조개의 시간표는 paws.ts 의 CLAM
  // 숨 쉬기 — 물 위로 등을 내고 숨구멍으로 두 번 뿜은 뒤, 등을 둥글게 말아 도로 내려간다(고래 · 돌고래만, SPOUTS)
  blow: { dur: 9.6, pose: (t, d, p) => { const e = E(t, d, 2.9, 2.6), h = B(t, 3, 3.9, 0.35, 0.8) + B(t, 5.5, 6.4, 0.35, 0.8); p.top = e; p.spout = h; p.pitch = 0.07 * B(t, 2.2, 6.6, 0.8, 0.8) - 0.3 * B(t, 6.9, 9.3, 0.9, 1.3); p.beat = 1 - 0.35 * B(t, 2.6, 6.8, 0.6, 0.6); p.amp = 1 + 0.5 * B(t, 6.9, 9.3, 0.8, 1); } },
  crack: { dur: CLAM.dur, hold: [1, 0, CLAM.dur - 0.9], pose: (t, d, p) => { const e = E(t, d, 1.6, 1.4), h = clamHits().reduce((m, x) => Math.max(m, t >= x ? Math.exp(-(t - x) * 7) * S((t - x) / 0.07) : 0), 0); p.back = clamBelly(t); p.top = e; p.prop = B(t, CLAM.take, CLAM.roll, 0.5, 0.5); p.lift = -0.012 * h; p.amp = 1 - 0.8 * p.back; p.beat = 1 - 0.6 * p.back; } },
};
export const GIMMICK_KINDS = Object.keys(SHAPES) as GimmickKind[];
export const gimmickDur = (kind: GimmickKind) => SHAPES[kind].dur;

/** 곁들이는 효과 — glint 반짝임 알갱이 · suck 입 앞으로 빨려 드는 플랑크톤 · mist 물안개(흰 알갱이) */
export type GimmickFx = "glint" | "suck" | "mist";
/** 입에 무는 것(props.ts 가 만든다) — sponge 해면 · kelp 해초 · star 불가사리 · pebble 조약돌 · cucumber 오이 · branch 나뭇가지 · clam 조개와 돌(이것만 앞발에 — clam3d.ts) */
export type GimmickProp = "sponge" | "kelp" | "star" | "pebble" | "cucumber" | "branch" | "clam";
export type Gimmick = { kind: GimmickKind; /** 수조 물고기 정보에 보이는 한 줄 */ text: string; fx?: GimmickFx; prop?: GimmickProp };
const g = (kind: GimmickKind, text: string, fx?: GimmickFx, prop?: GimmickProp): Gimmick => ({ kind, text, fx, prop });

/** 종 → 특기. 영웅 이상은 모두 여기나 OWN 에 있어야 한다(gimmicks.test 가 계열 표에서 세어 본다) */
export const GIMMICKS: Readonly<Record<string, Gimmick>> = {
  // 사는 방식(2026-12-28 두 번째) — 예전엔 모두 물 밖으로 뛰는 재주였다
  orca: g("menace", "이빨을 드러내고 노려본다"), polar_bear: g("menace", "이빨을 드러내고 노려본다"),
  humpback_whale: g("bubblenet", "거품 그물로 먹이를 몰아 삼킨다"), blue_whale: g("lunge", "옆으로 누워 크릴을 물째 들이켠다", "suck"), minke_whale: g("lunge", "몸을 눕혀 먹이 떼를 들이켠다", "suck"),
  brydes_whale: g("trapfeed", "입을 벌리고 서서 먹이를 기다린다", "suck"), gray_whale: g("mudroll", "옆으로 누워 바닥 진흙을 훑는다"), sperm_whale: g("doze", "몸을 곧추세운 채 서서 잔다"),
  beluga: g("bubblering", "거품 고리를 뿜고 그 사이로 지난다"), pilot_whale: g("plunge", "오징어를 쫓아 깊이 내리꽂는다"),
  bottlenose_dolphin: g("forage", "해면을 주둥이에 쓰고 바닥을 뒤진다", undefined, "sponge"), spotted_dolphin: g("toy", "해초를 물고 구르며 논다", undefined, "kelp"),
  sea_otter: g("crack", "배 위의 돌에 조개를 내리쳐 까먹는다", undefined, "clam"),
  otter: g("lodge", "나뭇가지를 물어 와 집을 짓는다", undefined, "branch"),
  manatee: g("waddle", "앞지느러미로 바닥을 짚고 걷는다"), dugong: g("dig", "주둥이로 바닥을 갈아 잘피를 캔다"),
  walrus: g("dig", "수염으로 더듬어 조개를 캔다"), spotted_seal: g("doze", "병처럼 물속에 서서 잔다"), fur_seal: g("bask", "수면에 누워 지느러미를 말고 쉰다"),
  steller_sea_lion: g("rear", "가슴을 세우고 포효한다"), japanese_sea_lion: g("drill", "몸을 돌리며 먹이를 쫓는다"),
  galapagos_fur_seal: g("headstand", "거꾸로 떠서 몸을 식힌다"), galapagos_sea_lion: g("toy", "불가사리를 물고 까분다", undefined, "star"),
  emperor_penguin: g("plunge", "깊은 바다까지 잠수한다"), gentoo_penguin: g("fetch", "선물할 조약돌을 골라 물어 온다", undefined, "pebble"), adelie_penguin: g("fetch", "둥지에 쓸 돌을 물어 온다", undefined, "pebble"),
  chinstrap_penguin: g("nap", "몇 초씩 꾸벅꾸벅 토막잠을 잔다"), galapagos_penguin: g("whirl", "빙빙 돌며 작은 물고기를 몬다"),
  kappa: g("snack", "좋아하는 오이를 야금야금 먹는다", undefined, "cucumber"),
  spotted_eagle_ray: g("dig", "주둥이로 모래를 파 조개를 찾는다"), sailfish: g("slash", "돛을 펴고 주둥이로 베어 친다"), blue_marlin: g("ram", "창 같은 주둥이로 들이받는다"), marlin: g("flash", "사냥 전에 줄무늬를 번쩍인다", "glint"),
  great_white: g("hang", "아래에 숨었다가 솟구쳐 덮친다"), arowana: g("gape", "입속에 새끼를 넣어 지킨다", "suck"), unmu_trout: g("dance", "물안개를 피우며 맴돈다", "mist"), lenok: g("stem", "센 여울을 맞받아 버틴다"),
  arapaima: g("gulp", "수면에서 공기를 크게 들이마신다"), dolphinfish: g("flash", "몸빛을 금빛으로 번쩍인다", "glint"), giant_trevally: g("ram", "먹이 떼로 돌진해 들이받는다"),
  sturgeon: g("dig", "수염으로 바닥을 더듬어 빨아들인다"), yellowfin_tuna: g("sprint", "낫 지느러미를 세우고 질주한다"), salmon: g("redd", "꼬리로 자갈을 파 알자리를 만든다"), masu_salmon: g("redd", "꼬리로 자갈을 파 알자리를 만든다"),
  // 태초
  rising: g("ascend", "나선을 그리며 수면까지 승천한다", "glint"),
  astral: g("whirl", "별가루를 흩뿌리며 돈다", "glint"),
  water_imugi: g("ascend", "안개를 두르고 하늘을 향해 솟는다", "mist"),
  kraken: g("whirl", "온몸을 돌려 소용돌이를 일으킨다", "mist"),
  // 신화
  coelacanth: g("headstand", "물구나무를 선 채 떠 있는다"),
  megamouth: g("gape", "큰 입을 벌려 플랑크톤을 걸러 먹는다", "suck"),
  sansin_sturgeon: g("dig", "금빛 가루를 내며 바닥을 뒤진다", "glint"),
  leafy_seadragon: g("sway", "해초인 척 물살에 몸을 맡긴다"),
  leatherback_turtle: g("plunge", "깊은 곳까지 내리꽂듯 잠수한다"),
  napoleon_wrasse: g("dig", "산호 틈의 먹이를 부리로 쪼아 낸다"),
  sailfin_grouper: g("gape", "큰 입을 쩍 벌린다"),
  tiger_shark: g("slash", "머리를 좌우로 휘둘러 베어 문다"),
  striped_jewfish: g("gape", "사람도 삼킬 듯 입을 벌린다"),
  ray: g("bury", "모래를 뒤집어쓰고 숨는다"),
  giant_squid: g("strike", "긴 촉완을 뻗어 먹이를 낚아챈다"),
  // 전설
  angel: g("display", "긴 지느러미를 펴고 자리를 지킨다"),
  discus: g("display", "몸을 떨며 인사한다"),
  koi: g("gulp", "수면에서 입을 뻐끔거려 먹이를 조른다"),
  baengnyeon_koi: g("gulp", "물안개를 피우며 수면에서 뻐끔거린다", "mist"),
  yeouiju_goldfish: g("whirl", "여의주를 품고 빛을 내며 돈다", "glint"),
  striped_jack: g("sprint", "총알처럼 튀어 나간다"),
  toothfish: g("plunge", "얼음 바다 깊이 잠수한다"),
  frilled_shark: g("strike", "뱀처럼 몸을 말았다가 덮친다"),
  anglerfish: g("lure", "불빛 미끼를 흔들다가 덥석 문다"),
  salp: g("whirl", "투명한 몸으로 빙글빙글 돈다"),
  sunfish: g("bask", "수면에 옆으로 누워 햇볕을 쬔다"),
  common_fangtooth: g("gape", "송곳니를 드러내며 입을 벌린다"),
  hammerhead: g("tilt", "몸을 비스듬히 눕혀 헤엄친다"),
  scalloped_hammerhead: g("tilt", "몸을 비스듬히 눕혀 헤엄친다"),
  geumbi_mandarin: g("strike", "금비늘을 번뜩이며 덮친다", "glint"),
  broadbanded_thornyhead: g("perch", "가슴지느러미로 바닥을 짚으며 옮겨 앉는다"),
  manta: g("somersault", "배를 보이며 공중제비를 돈다"),
  swordfish: g("slash", "긴 주둥이를 칼처럼 휘두른다"),
  goliath_grouper: g("boom", "부레를 울려 온몸을 둥둥 떤다"),
  harlequin_wrasse: g("dig", "돌 밑을 들춰 먹이를 찾는다"),
  opah: g("flutter", "가슴지느러미로 날갯짓하듯 너울거린다"),
  sea_turtle: g("flutter", "긴 앞발로 날갯짓하듯 활공한다"),
  electric_eel: g("display", "몸을 떨며 전기를 번쩍인다", "glint"),
  alligator_gar: g("gulp", "수면에 올라 공기를 마신다"),
  nautilus: g("sway", "시소처럼 앞뒤로 흔들린다"),
  giant_clam: g("clap", "껍데기를 탁 닫으며 물을 뿜는다"),
  // 영웅
  goldfish: g("gulp", "수면에서 뻐끔거린다"),
  betta: g("display", "지느러미를 활짝 펴고 뽐낸다"),
  croaker: g("boom", "부레를 울려 '구구' 떤다"),
  naktong_nose_loach: g("dig", "주둥이로 모래를 헤쳐 먹이를 고른다"),
  eel: g("drill", "몸을 축으로 데굴데굴 돈다"),
  bluestriped_angelfish: g("display", "줄무늬를 뽐내며 자리를 지킨다"),
  yellowtail: g("sprint", "총알처럼 튀어 나간다"),
  seahorse: g("dance", "오르내리며 짝을 부르는 춤을 춘다"),
  blue_and_gold_snapper: g("flash", "몸을 뒤집어 금빛을 번쩍인다"),
  barred_knifejaw: g("dig", "부리로 조개를 쪼아 깬다"),
  clione: g("whirl", "날개를 펴고 빙글 돈다"),
  korean_spotted_barbel: g("dig", "잔돌을 물어다 산란탑을 쌓는다"),
  viperfish: g("hang", "비스듬히 매달려 있다가 솟구쳐 문다"),
  king_crab: g("rear", "앞몸을 세워 집게를 치켜든다"),
  shaggy_sea_raven: g("balloon", "물을 들이켜 배를 부풀린다"),
  goosefish: g("lure", "이마의 미끼를 까딱이다 덥석 문다"),
  smooth_lumpsucker: g("perch", "배의 빨판으로 통통 옮겨 붙는다"),
  gulper_eel: g("balloon", "입을 풍선처럼 부풀린다"),
  pygmy_seahorse: g("sway", "산호 가지인 척 흔들린다"),
  red_lipped_batfish: g("waddle", "지느러미 다리로 뒤뚱뒤뚱 걷는다"),
  longsnout_prickleback: g("coil", "몸을 둥글게 만다"),
  galapagos_lobster: g("tailflip", "꼬리를 튕겨 뒤로 튄다"),
  clown_triggerfish: g("dig", "바닥에 물을 뿜어 먹이를 파낸다"),
  hawksbill_turtle: g("dig", "매부리로 해면을 쪼아 먹는다"),
  salmon_snailfish: g("coil", "도넛처럼 몸을 만다"),
  okhotsk_snailfish: g("coil", "도넛처럼 몸을 만다"),
  grouper: g("gape", "입을 크게 벌려 이빨을 보인다"),
  hong_kong_grouper: g("gape", "입을 크게 벌려 이빨을 보인다"),
  antarctic_dragonfish: g("rear", "앞몸을 세우고 노려본다"),
  dokkaebi_ricefish: g("whirl", "도깨비불을 흘리며 맴돈다", "glint"),
  hieroglyphic_hawkfish: g("perch", "바위 위를 통통 옮겨 앉는다"),
  angae_catfish: g("whirl", "안개를 피우며 돈다", "mist"),
  golden_cownose_ray: g("dig", "날개로 모래를 파헤친다"),
  ribbon_eel: g("flutter", "리본처럼 너울거린다"),
  redtail_catfish: g("boom", "몸을 울려 그르렁 떤다"),
  bumphead_parrotfish: g("ram", "이마로 산호를 들이받는다"),
  john_dory: g("strike", "얇은 몸을 세워 다가가 덥석 문다"),
  wahoo: g("sprint", "바다에서 손꼽히는 빠르기로 내달린다"),
  blue_shark: g("plunge", "수면에서 깊은 곳까지 오르내린다"),
  sawshark: g("slash", "톱날 주둥이를 휘두른다"),
  striped_bonito: g("sprint", "떼에서 튀어 나가 내달린다"),
  bluefin: g("sprint", "어뢰처럼 내달린다"),
  silky_shark: g("hunch", "등을 굽혀 으름장을 놓는다"),
  galapagos_shark: g("hunch", "등을 굽혀 으름장을 놓는다"),
  asian_sheepshead_wrasse: g("ram", "혹 난 이마로 들이받는다"),
  puffer: g("balloon", "몸을 공처럼 부풀린다"),
  guineafowl_puffer: g("balloon", "몸을 공처럼 부풀린다"),
  octopus: g("balloon", "외투막을 부풀려 몸집을 키운다"),
  blue_ringed_octopus: g("display", "파란 고리를 번쩍여 경고한다", "glint"),
  roughscale_sole: g("bury", "몸을 떨어 모래를 덮는다"),
  clown: g("dance", "말미잘 사이에서 엉덩이춤을 춘다"),
  marine_iguana: g("dig", "바위의 해초를 뜯어 먹는다"),
  // 폴스만(2026-12-31) — 모두 그 동물이 실제로 하는 짓이다
  red_roman: g("display", "바위 하나를 제 것이라 지킨다"), puffadder_shyshark: g("coil", "겁나면 꼬리로 눈을 가리고 몸을 만다"),
  pyjama_shark: g("strike", "문어 팔을 물고 몸을 비틀어 끊는다"), cape_rock_lobster: g("tailflip", "꼬리를 튕겨 뒤로 달아난다"),
  patchwork_cuttlefish: g("flash", "몸빛을 물결처럼 바꾼다", "glint"), basket_star: g("sway", "그물 같은 팔을 펴 물살을 거른다"),
  african_penguin: g("whirl", "정어리 떼를 빙빙 돌며 몬다"), sevengill_shark: g("hang", "바닥에서 천천히 다가가 덮친다"),
  clawless_otter: g("dig", "맨손으로 바위틈을 더듬어 게를 찾는다"), common_dolphin: g("sprint", "무리 지어 쏜살같이 내달린다"),
  thresher_shark: g("slash", "긴 꼬리를 채찍처럼 휘둘러 친다"), elephant_seal: g("rear", "가슴을 세우고 코를 부풀려 운다"),
  argonaut: g("bubblering", "껍데기에 공기를 담아 떠 있는다"), southern_right_whale: g("headstand", "꼬리를 돛처럼 세우고 바람을 탄다"),
  loggerhead_turtle: g("dig", "단단한 턱으로 조개를 깬다"),
  // 희귀 이하 — 실제로 유난한 버릇이 있는 종
  banded_archerfish: g("spit", "물총을 쏘아 벌레를 떨어뜨린다"),
  mandarinfish: g("dance", "해 질 녘 짝과 함께 떠오르는 춤을 춘다"),
  spotted_trumpetfish: g("headstand", "산호 가지인 척 거꾸로 선다"),
  picasso_triggerfish: g("dig", "바닥에 물을 뿜어 먹이를 파낸다"),
  parrotfish: g("dig", "부리로 산호를 갉아 먹는다"),
  elephantnose_fish: g("dig", "긴 턱으로 진흙을 더듬는다"),
  clown_loach: g("playdead", "옆으로 누워 죽은 척한다"),
  oscar: g("playdead", "삐치면 옆으로 드러눕는다"),
  half_lined_cardinalfish: g("gape", "입속에 품은 알을 뒤적인다"),
  spiny_red_gurnard: g("waddle", "지느러미 손가락으로 바닥을 걷는다"),
  ornate_bichir: g("gulp", "수면에 올라 공기를 마신다"),
  skipjack_tuna: g("sprint", "떼에서 튀어 나가 내달린다"),
  amberjack: g("sprint", "총알처럼 튀어 나간다"),
  yellowtail_amberjack: g("sprint", "총알처럼 튀어 나간다"),
  lionfish: g("display", "독가시를 부채처럼 편다"),
  boxfish: g("whirl", "네모난 몸으로 제자리에서 돈다"),
  porcupinefish: g("balloon", "가시를 세우며 몸을 부풀린다"),
  flounder: g("bury", "몸을 떨어 모래를 덮는다"),
  nurse_shark: g("dig", "바닥을 빨아들이며 먹이를 찾는다"),
  snakehead: g("gulp", "수면에 올라 공기를 마신다"),
  lobster: g("tailflip", "꼬리를 튕겨 뒤로 튄다"),
};

/** 특기가 다른 파일에 있는 종 — ride: 큰 물고기에 붙어 다닌다(rider.ts) · trick: 물 밖 재주(breach.ts, 저절로도 한다) · escort: 물고기 떼를 몰고 다니며 입을 벌려 거른다(고래상어)
 *  · stand: 몸을 세우고 쉬거나 지느러미로 선다(habits 의 stand / hug) */
export type OwnRef = "ride" | "trick" | "escort" | "stand";
export const OWN: Readonly<Record<string, { ref: OwnRef; text: string }>> = {
  live_sharksucker: { ref: "ride", text: "머리의 빨판으로 상어 · 고래 · 거북에 붙어 다닌다" },
  whale_shark: { ref: "escort", text: "작은 물고기 떼를 데리고 다니며 플랑크톤을 거른다" },
  oarfish: { ref: "stand", text: "몸을 곧게 세우고 떠 있는다" },
  tripod_fish: { ref: "stand", text: "세 가닥 지느러미로 바닥에 선다" },
  // 뛰거나 누워 노는 것이 정말 그 동물의 버릇인 종만 남았다
  mobula_ray: { ref: "trick", text: "날개를 펴고 물 위로 날아오른다" }, japanese_flyingfish: { ref: "trick", text: "날개 지느러미로 물 위를 난다" },
  yujin: { ref: "trick", text: "빙글 돌고 춤춘다" },
};
export const gimmickOf = (family: string): Gimmick | null => (Object.hasOwn(GIMMICKS, family) ? GIMMICKS[family] : null);
/** 물고기 정보에 보이는 특기 한 줄 — 없으면 null */
export const gimmickText = (family: string): string | null => gimmickOf(family)?.text ?? (Object.hasOwn(OWN, family) ? OWN[family].text : null);

/** 숨 쉬러 올라와 물을 뿜는 고래 · 돌고래(2026-12-29 [사용자: "고래들은 분수도 뿜는 기믹이있어야함"]) — 분수의 모양은 종마다 실제가 다르다.
 *  size 높이 배율 · twin 두 갈래(수염고래의 V 자) · lean 머리 쪽으로 기운 정도 · after 특기를 먼저 하고 나서 뿜는다(누르면 바로 으르렁대야 하는 범고래) */
export type Spout = { text: string; size: number; twin?: boolean; lean?: number; after?: boolean };
export const SPOUTS: Record<string, Spout> = {
  blue_whale: { text: "곧고 가장 높은 분수를 뿜는다", size: 1.25 }, humpback_whale: { text: "넓게 퍼지는 두 갈래 분수를 뿜는다", size: 0.95, twin: true },
  gray_whale: { text: "하트 모양 두 갈래 분수를 뿜는다", size: 0.9, twin: true }, sperm_whale: { text: "앞으로 비스듬한 분수를 뿜는다", size: 0.95, lean: 0.6 },
  brydes_whale: { text: "가늘고 높은 분수를 뿜는다", size: 1.05 }, minke_whale: { text: "낮고 옅은 분수를 뿜는다", size: 0.7 },
  orca: { text: "낮고 굵은 분수를 뿜는다", size: 0.85, after: true }, pilot_whale: { text: "낮고 짙은 분수를 뿜는다", size: 0.75 },
  beluga: { text: "낮은 물안개를 뿜는다", size: 0.6 }, bottlenose_dolphin: { text: "훅 하고 짧게 물안개를 뿜는다", size: 0.55 }, spotted_dolphin: { text: "훅 하고 짧게 물안개를 뿜는다", size: 0.5 },
  southern_right_whale: { text: "V 자로 갈라진 분수를 뿜는다", size: 0.95, twin: true }, common_dolphin: { text: "뛰어오르며 짧게 물안개를 뿜는다", size: 0.5 },
};
export const spoutOf = (family: string): Spout | null => (Object.hasOwn(SPOUTS, family) ? SPOUTS[family] : null);
/** 한 번에 이어서 하는 것들 — 고래는 숨을 쉬고(blow) 내려가 제 특기를 한다. off 는 시작부터의 초 */
type Part = { kind: GimmickKind; off: number };
type Run = { parts: readonly Part[]; dur: number };
const runs = new Map<string, { plain: Run; full: Run }>();
function runOf(family: string, kind: GimmickKind) {
  let r = runs.get(family); if (r) return r;
  const d = SHAPES[kind].dur, b = SHAPES.blow.dur, sp = spoutOf(family), plain: Run = { parts: [{ kind, off: 0 }], dur: d };
  runs.set(family, r = { plain, full: !sp ? plain : sp.after ? { parts: [{ kind, off: 0 }, { kind: "blow", off: d }], dur: d + b } : { parts: [{ kind: "blow", off: 0 }, { kind, off: b }], dur: d + b } }); return r;
}

const mix = (a: number, b: number) => { let h = Math.imul((a | 0) ^ Math.imul((b | 0) + 0x4cf5ad43, 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** 한 마리의 특기 간격(초) */
export const GIMMICK_MIN = 30, GIMMICK_MAX = 42;
/** 늦춘 시간을 되찾는 데 걸리는 시간(초) — 이동안 길을 1.4배쯤으로 간다. 가장 짧은 칸(30초)보다 짧아 바로 앞 칸까지만 보면 된다 */
export const CATCH_UP = 22;
/** 양끝이 r 초 동안 비스듬한 사다리꼴(높이 1 · 밑변 w)의 넓이 — 길의 빠르기가 뚝 바뀌지 않는다 */
const area = (x: number, w: number, r: number) => (x <= 0 ? 0 : x < r ? (x * x) / (2 * r) : x < w - r ? x - r / 2 : x < w ? w - r - ((w - x) * (w - x)) / (2 * r) : w - r);
/** 시작한 지 s 초인 특기가 늦춘 길 시간(초) */
export function holdLag(kind: GimmickKind, s: number): number {
  const { hold, dur, back = CATCH_UP } = SHAPES[kind]; if (!hold || s <= 0 || s >= dur + back) return 0;
  const [k, a, b] = hold, w = b - a, r = Math.min(0.9, w * 0.35);
  return k * area(s - a, w, r) * (1 - area(s - dur, back, 3) / (back - 3));
}
/** 길 시간이 다 돌아올 때까지(초) — 눌러서 시작한 때를 이만큼 들고 있는다 */
export const settleOf = (family: string) => { const r = gimmickOf(family); return r ? runOf(family, r.kind).full.dur + (SHAPES[r.kind].back ?? CATCH_UP) : 0; };
/** 칸을 제 시계로 나누는 종(수달 — 뭍에 오르내리는 한 바퀴가 한 칸). turn = 시각이 든 칸 번호, start = 그 칸에서 시작하는 때(쉬는 칸이면 NaN). 시계 · 번호만의 함수여야 두 폰이 같다 */
export type GimmickPlan = { turn: (t: number) => number; start: (n: number, dur: number) => number };
export type GimmickNow = { kind: GimmickKind; /** 시작한 때(물고기 시계) */ t0: number; dur: number };
/** 저절로 하는 칸 — 고래는 두 칸에 한 번만 숨부터 쉰다(칸마다 하면 늘 물 위에 모인다). 누르면 늘 이어서 한다 */
const runAt = (id: number, family: string, kind: GimmickKind, n: number): Run => { const r = runOf(family, kind); return (n & 1) === (mix(id, 903) < 0.5 ? 0 : 1) ? r.full : r.plain; };
/** 시각 t 가 든 칸의 특기 구간 — 칸 길이는 개체마다 고정이라 칸 번호만으로 정해진다 */
function slotOf(id: number, kind: GimmickKind, n: number, W: number, dur: number, out: GimmickNow, plan?: GimmickPlan) {
  out.kind = kind; out.dur = dur; out.t0 = plan ? plan.start(n, dur) : (n - mix(id, 901)) * W + mix(id, 7000 + n) * (W - dur - 1);
  return out;
}
const turnOf = (id: number, t: number, W: number, plan?: GimmickPlan) => plan ? plan.turn(t) : Math.floor(t / W + mix(id, 901));
const widthOf = (id: number, kind: GimmickKind) => (GIMMICK_MIN + mix(id, 902) * (GIMMICK_MAX - GIMMICK_MIN)) * (SHAPES[kind].every ?? 1);
/** 이어서 하는 것 중 지금 하는 것 */
function partAt(run: Run, start: number, t: number, out: GimmickNow) {
  for (const { kind, off } of run.parts) { const t0 = start + off, dur = SHAPES[kind].dur; if (t >= t0 && t < t0 + dur) { out.kind = kind; out.dur = dur; out.t0 = t0; return out; } }
  return null;
}
/** 지금 하고 있는 특기(없으면 null). 물고기 시계 · 번호 · 종만의 함수 */
export function gimmickAt(id: number, family: string, t: number, out: GimmickNow = { kind: "sway", t0: 0, dur: 1 }, forced?: readonly number[], plan?: GimmickPlan): GimmickNow | null {
  const row = gimmickOf(family); if (!row) return null;
  const full = runOf(family, row.kind).full;
  if (forced) for (const f of forced) if (partAt(full, f, t, out)) return out;
  const W = widthOf(id, row.kind), n = turnOf(id, t, W, plan), run = runAt(id, family, row.kind, n);
  slotOf(id, row.kind, n, W, run.dur, out, plan);
  return !skipped(id, family, row.kind, out.t0, full.dur, forced) ? partAt(run, out.t0, t, out) : null;
}
const CLASH: GimmickNow = { kind: "sway", t0: 0, dur: 1 };
/** 눌러서 시작한 특기(시작한 때들)와 겹쳐 시작하는 칸은 통째로 건너뛴다 */
const beaten = (t0: number, dur: number, forced?: readonly number[]) => { if (forced) for (const f of forced) if (t0 >= f && t0 < f + dur + 0.5) return true; return false; };
/** 저절로 하는 칸을 건너뛰나 — 눌러서 한 것과 겹치거나, 자는 시간(sleep.ts)에 걸리거나, 잠들 때까지 길을 다 되찾지 못한다 */
const skipped = (id: number, family: string, kind: GimmickKind, t0: number, dur: number, forced?: readonly number[]) => beaten(t0, dur, forced) || sleepBlocks(id, family, t0, t0 + dur, SHAPES[kind].hold ? SHAPES[kind].back ?? CATCH_UP : 1);
/** 이 시간 사이에 특기가 조금이라도 겹치나 — 겹치는 흔한 몸짓(antics)은 처음부터 하지 않는다(중간에 끊기면 툭 튄다) */
export function gimmickClash(id: number, family: string, a: number, b: number, forced?: readonly number[], plan?: GimmickPlan): boolean {
  const row = gimmickOf(family); if (!row) return false;
  const W = widthOf(id, row.kind), full = runOf(family, row.kind).full.dur;
  if (forced) for (const f of forced) if (f < b && f + full > a) return true;
  for (let n = turnOf(id, a, W, plan), end = turnOf(id, b, W, plan); n <= end; n++) { slotOf(id, row.kind, n, W, runAt(id, family, row.kind, n).dur, CLASH, plan); if (CLASH.t0 < b && CLASH.t0 + CLASH.dur > a && !skipped(id, family, row.kind, CLASH.t0, full, forced)) return true; }
  return false;
}
/** 이 시각까지 시작한 최근 특기들의 시작한 때(새것부터 count 개) — 저절로 하는 칸만. 수달이 갓 얹은 가지를 되짚는 데 쓴다 */
export function lastGimmicks(id: number, family: string, t: number, count: number, forced?: readonly number[], plan?: GimmickPlan): number[] {
  const row = gimmickOf(family), out: number[] = []; if (!row) return out;
  const W = widthOf(id, row.kind);
  const n0 = turnOf(id, t, W, plan);
  // 쉬는 칸이 섞인다 — 40칸까지만 되짚는다
  for (let n = n0; out.length < count && n > n0 - 40; n--) { slotOf(id, row.kind, n, W, SHAPES[row.kind].dur, CLASH, plan); if (CLASH.t0 <= t && !skipped(id, family, row.kind, CLASH.t0, runOf(family, row.kind).full.dur, forced)) out.push(CLASH.t0); }
  return out;
}
const runLag = (run: Run, s: number) => { let lag = 0; for (const { kind, off } of run.parts) lag += holdLag(kind, s - off); return lag; };
/** 길 시간을 얼마나 늦추나(초, 앞지르면 음수) — 머무는 특기 동안 길을 멈췄다가 끝난 뒤 따라잡는다. 시계 · 번호 · 종(과 눌러서 시작한 때)만의 함수 */
export function pathLag(id: number, family: string, t: number, forced?: readonly number[], plan?: GimmickPlan): number {
  const row = gimmickOf(family); if (!row || !SHAPES[row.kind].hold) return 0;
  const W = widthOf(id, row.kind), n = turnOf(id, t, W, plan), full = runOf(family, row.kind).full.dur; let lag = 0;
  for (let k = n - 1; k <= n; k++) { const run = runAt(id, family, row.kind, k); slotOf(id, row.kind, k, W, run.dur, CLASH, plan); if (CLASH.t0 <= t && !skipped(id, family, row.kind, CLASH.t0, full, forced)) lag += runLag(run, t - CLASH.t0); }
  return lag + forcedLag(family, t, forced);
}
/** 눌러서 시작한 몫만 — 뭍에 오르는 시계도 이만큼 늦춘다(눌린 수달이 가지를 찾다 말고 모래사장으로 가 버리지 않게) */
export function forcedLag(family: string, t: number, forced?: readonly number[]): number {
  const row = gimmickOf(family); let lag = 0; if (row && forced) for (const f of forced) lag += runLag(runOf(family, row.kind).full, t - f);
  return lag;
}
/** 시작한 지 s 초의 자세 */
export function gimmickPose(kind: GimmickKind, s: number, p: GimmickPose): GimmickPose {
  const d = SHAPES[kind].dur;
  p.pitch = p.yaw = p.roll = p.fwd = p.side = p.lift = p.top = p.floor = p.bend = p.jaw = p.sand = p.bubble = p.spit = p.face = p.steer = p.prop = p.ring = p.back = p.spout = p.sink = 0; p.beat = p.amp = p.puff = 1;
  if (s > 0 && s < d) SHAPES[kind].pose(s, d, p);
  return p;
}
/** 특기를 할 수 있는 정도(0~1) — 먹이를 먹거나 뭍에 있거나 몸을 세우고 쉬면 안 한다 */
export function gimmickFree(c: { feed?: number; land?: number; stand?: number }, haulRest: number): number {
  return Math.max(0, 1 - Math.max((c.feed ?? 0) * 3, (c.land ?? 0) * 20, haulRest * 20, (c.stand ?? 0) * 3));
}

/** 물 밖 재주(breach.ts)를 저절로 하는 때 — 그 재주가 특기인 종은 60 ~ 95초, 다른 특기가 따로 있는 종(rare)은 2분 반 ~ 4분에 한 번.
 *  지금이 그 순간(0.6초 안)이면 몇 번째 칸인지, 아니면 -1. 부르는 쪽이 같은 번호를 두 번 하지 않는다 */
export function trickDue(id: number, t: number, rare = false): number {
  const W = (60 + mix(id, 911) * 35) * (rare ? 2.5 : 1), s = mix(id, 912), n = Math.floor(t / W + s), t0 = (n - s) * W + mix(id, 9000 + n) * (W - 12);
  return t >= t0 && t < t0 + 0.6 ? n : -1;
}
