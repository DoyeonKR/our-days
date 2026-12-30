// 홈 '오늘의 우리' — 어느 줄을 펼쳐 둘지. 화면(TodayTogether)과 시험이 같은 규칙을 쓴다. [2026-12-30 홈 개편]
//
// 내가 고른 것 > 손댄 줄(kept) > 아직 안 한 첫 줄(next). 셋이 다 답하기 전에는 아무 줄도 저절로 펴지 않는다 —
// 먼저 온 카드만 보고 펴면 이미 한 줄이 폈다가 접힌다.

export type FoldStep = { done: boolean; ready: boolean };

/** 저절로 펼칠 줄 — 아직 안 한 첫 줄. 하나라도 서버 답을 못 받았거나 다 했으면 null. */
export function nextRow<K extends string>(order: readonly K[], steps: Record<K, FoldStep>): K | null {
  if (!order.every((k) => steps[k].ready)) return null;
  return order.find((k) => !steps[k].done) ?? null;
}

export function rowOpen<K extends string>(k: K, next: K | null, pick: Partial<Record<K, boolean>>, kept: readonly K[]): boolean {
  return pick[k] ?? (k === next || kept.includes(k));
}
