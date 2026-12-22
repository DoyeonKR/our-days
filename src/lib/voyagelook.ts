/* 바다 여행 새 화면 미리보기 — 후처리(빛 번짐 · 색 보정)와 새 항해 화면을 스위치 하나로 켠다.
 * 주소에 ?look=2 를 한 번 붙이면 이 기기에 기억하고, ?look=1 이면 끈다. 스위치가 꺼져 있으면 예전 화면 그대로다. */
export const LOOK_KEY = "voy:look";
export type VoyageLook = 1 | 2;

/** 주소의 값이 있으면 그것을 따르고 기억한다. 없으면 기억해 둔 값. 모르는 값은 무시한다 */
export function pickLook(search: string, saved: string | null): { look: VoyageLook; save: "1" | "2" | null } {
  const q = /(?:^|[?&])look=([^&]*)/.exec(search)?.[1];
  if (q === "2" || q === "1") return { look: q === "2" ? 2 : 1, save: q };
  return { look: saved === "2" ? 2 : 1, save: null };
}

export function voyageLook(): VoyageLook {
  if (typeof window === "undefined") return 1;
  let saved: string | null = null; try { saved = window.localStorage.getItem(LOOK_KEY); } catch { /* 못 읽으면 예전 화면 */ }
  const r = pickLook(window.location.search, saved);
  if (r.save) { try { window.localStorage.setItem(LOOK_KEY, r.save); } catch { /* 못 남겨도 이번엔 켠다 */ } }
  return r.look;
}
/** 스위치를 바꾼다 */
/** 주소에서 look 값만 뺀다 — 스위치로 바꾼 뒤에도 주소의 값이 다시 이기지 않게 */
export function dropLook(search: string): string { const kept = search.replace(/^\?/, "").split("&").filter((p) => p && !/^look=/.test(p)); return kept.length ? `?${kept.join("&")}` : ""; }
export function setVoyageLook(look: VoyageLook) {
  try { window.localStorage.setItem(LOOK_KEY, String(look)); } catch { /* 못 남기면 그대로 */ }
  try { const { pathname, search, hash } = window.location, next = dropLook(search); if (next !== search) window.history.replaceState(window.history.state, "", pathname + next + hash); } catch { /* 주소를 못 바꿔도 이번 화면은 바뀐다 */ }
}
/** 새 화면을 끈다 — 그래픽이 멈춰 스스로 예전 화면으로 돌아갈 때. 장면을 지을 때 읽는 값(ref)과 기억한 값을 함께 내린다 */
export function lookOff(ref: { current: boolean }) { ref.current = false; setVoyageLook(1); }

const WINDS = ["북", "북동", "동", "남동", "남", "남서", "서", "북서"] as const;
/** 뱃머리 각(라디안 · 0 이 동쪽 · 시계 방향으로 남쪽)을 나침반 방위로 — 북이 0도. 예: "북동 45°" */
export function bearingOf(heading: number): number { const d = Math.round((heading * 180) / Math.PI + 90); return ((d % 360) + 360) % 360; }
export function bearingText(heading: number): string { const d = bearingOf(heading); return `${WINDS[Math.round(d / 45) % 8]} ${d}°`; }
