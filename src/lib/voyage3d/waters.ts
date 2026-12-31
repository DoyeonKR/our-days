/* 자리마다 다른 물빛(2026-12-30) — 낮에는 열일곱 곳이 모두 같은 청록이라 어디에 와 있는지 물만 보고는 몰랐다.
   시각표(sky.ts)의 물색에 곱하는 물감 하나다. 해 · 비 · 밤은 시각표가 그대로 정하고, 모랫바닥 색은 건드리지 않는다.
   ⚠ 섬 사이 한가운데에 닿기 전에 원래 물빛으로 돌아온다 — 다음 섬의 물감으로 건너뛰는 순간이 없게(waters.test) */
import { PLACES } from "../voyage.ts";

/** 빨강 · 초록 · 파랑에 곱하는 값. 1 이면 원래 물빛. 빨강은 원래가 아주 작아서 크게 곱해야 흙빛이 난다 */
export const WATERS: Readonly<Record<string, readonly [number, number, number]>> = {
  brook: [1.5, 1.2, 0.86],       // 청계천 — 바닥이 비치는 맑은 옥빛
  dumulmeori: [2.7, 0.98, 0.66], // 두물머리 — 잿빛 도는 올리브
  pond: [3.3, 0.92, 0.36],       // 우포늪 — 개구리밥 뜬 녹갈색
  soyang: [0.8, 0.82, 0.62],     // 소양호 — 깊은 솔빛
  seomjin: [2.7, 1.22, 0.9],     // 섬진강 — 모래가 비치는 옅은 물
  bonghwa: [0.9, 1.16, 0.72],    // 봉화 계곡 — 에메랄드
  jungle: [4.4, 0.9, 0.36],      // 국립생태원 밀림 — 낙엽이 우러난 찻물빛
  hwacheon: [2.9, 1.12, 1.36],   // 화천천 — 얼음 녹은 희뿌연 하늘빛
  harbor: [1.9, 0.8, 0.92],      // 통영 항구 — 가라앉은 잿빛
  sanriver: [2.3, 1.04, 0.56],   // 남한강 — 풀빛
  reef: [0.5, 1.2, 1.46],        // 문섬 — 산호 바다의 밝은 하늘색
  ocean: [0.6, 0.58, 1.3],       // 울릉도 — 짙은 쪽빛
  palace: [0.8, 1.2, 1.12],      // 용궁사 앞바다 — 옥빛
  sejong: [1.5, 0.68, 1.24],     // 남극 — 차가운 남색
  starsea: [1.7, 0.66, 1.42],    // 거진항 — 남보라가 도는 밤바다의 낮
  abyss: [0.5, 0.36, 0.84],      // 심해 — 검푸른 물
  galapagos: [0.4, 1.1, 1.14],   // 갈라파고스 — 진한 청록
  falsebay: [0.62, 1.12, 0.98],  // 폴스만 — 다시마 숲이 비치는 차가운 초록
};
/** 물감이 다 드는 곳(섬 물가 바깥, m) · 거기서 원래 물빛으로 돌아오는 폭 */
export const TINT_FULL = 62, TINT_FADE = 120;
/** 두 섬까지의 거리가 같아지는 금 앞에서 물감을 거두는 폭(m) — 가까운 섬이 바뀌는 순간에는 늘 원래 물빛이다 */
const BORDER = 44;
const ease = (u: number) => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };

/** 이 자리의 물감을 out 에 적는다 — 프레임마다 부르므로 새로 만드는 것이 없다. night 는 0~1(밤에는 물빛이 거의 안 보여 반만) */
export function waterAt(x: number, z: number, night: number, out: { set(r: number, g: number, b: number): unknown }): void {
  let near = Infinity, next = Infinity, key = "";
  for (const p of PLACES) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < near) { next = near; near = d; key = p.key; } else if (d < next) next = d; }
  const t = WATERS[key]; if (!t || near >= TINT_FULL + TINT_FADE) { out.set(1, 1, 1); return; }
  const k = (1 - ease((near - TINT_FULL) / TINT_FADE)) * ease((next - near) / BORDER) * (1 - 0.5 * night);
  out.set(1 + (t[0] - 1) * k, 1 + (t[1] - 1) * k, 1 + (t[2] - 1) * k);
}
