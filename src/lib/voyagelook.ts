/* 바다 여행 화면 — 새 화면(글자를 바다 위에 얹은 항해 화면 · 나침반 고리 · 빛 효과) 하나뿐이다.
 * 2026-12-22 [사용자: "구버전은 아예 없애 무조건 신규버전으로만"] 예전 화면과 고르는 스위치(지도의 단추 · 주소의 look 값 · 기기에 기억하던 값)를 없앴다.
 * 그래픽이 끊기거나 장면을 못 지으면 빛 효과(후처리)만 그 실행 동안 끄고 다시 짓는다(VoyageGame 의 fxRef) — 화면은 그대로다. */

const WINDS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"] as const;
/** 뱃머리 각(라디안 · 0 이 동쪽 · 시계 방향으로 남쪽)을 나침반 방위로 — 북이 0도. 예: "북동 45°" */
export function bearingOf(heading: number): number { const d = Math.round((heading * 180) / Math.PI + 90); return ((d % 360) + 360) % 360; }
export function bearingText(heading: number): string { const d = bearingOf(heading); return `${WINDS[Math.round(d / 45) % 8]} ${d}°`; }
