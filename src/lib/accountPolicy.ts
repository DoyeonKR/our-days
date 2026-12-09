// 옛 게임 표(game_*, board_*, tetris_results)는 2026-09-24 뺐다 — migrations/20260924000000_drop_old_game_tables.sql 이
// 표를 내리므로 목록에 남아 있으면 내보내기가 없는 표를 읽다 멈춘다(drop-old-games-sync.test).
export const ACCOUNT_EXPORT_TABLES = [
  "couples",
  "couple_members",
  "pokes",
  "couple_events",
  "couple_photos",
  "mood_checkins",
  "qa_answers",
  // 2026-11-30 오늘의 질문 반응 · 한 줄(§10.30) — 공개 규칙대로 내가 답한 질문의 것만 보인다
  "qa_answer_replies",
  "quiz_responses",
  "deco_entries",
  "couple_bucket",
  // 2026-11-30 같이 정할 날(§10.31) — 커플 공유 · 사람마다 되는 날
  "date_polls",
  "date_poll_picks",
  // 2026-11-13 같이 하는 습관(§10.27) — 습관은 커플 공유, 체크는 커플 두 사람 것이 보인다(계정 삭제 purge_account_data 도 같은 두 표를 안다)
  "couple_habits",
  "habit_checkins",
  "entry_reactions",
  "entry_comments",
  "couple_logs",
  "chat_reads",
  "poke_reactions",
  "log_comments",
  // 2026-11-06 기록 리뷰에서 생긴 표 — 사진 댓글 · 하트, 3초 로그 반응(내보내기 · 삭제 모두 같은 목록)
  "photo_comments",
  "photo_reactions",
  "log_reactions",
  "couple_island",
  "letters", // 편지(UI 는 내려갔지만 실데이터가 남아 있다) — 내보내기·삭제 둘 다 포함 [리뷰 2026-08-26]
  "activity_events",
  "activity_reads",
  "notify_prefs",
  // 2026-11-05 — 게임 기록(낚시 한 마리 · 정원 합치기 최고 · 판마다 기록)이 빠져 있었다. 셋 다 RLS 가 본인 행만 보여 준다
  // (fish_catches_select_own · merge_scores_select_own · merge_runs_select_own) — 순위판의 남의 기록은 RPC 로만 나온다.
  "fish_catches",
  "merge_scores",
  "merge_runs",
  // 2026-12-08 — 합치기 주간 도전판 · 시즌 순위 기록도 내보내기 포함(둘 다 RLS 가 우리 커플 행만 select 허용)
  "merge_weekly_runs",
  "season_runs",
  // 모험 표 넷(adventure_*)은 2026-11-15 모험을 걷으며 내렸다(migration 20261114040000_drop_adventure — 백업은 private.adventure_backup)
  // 2026-11-13 타임캡슐 편지 — RLS 가 내가 쓴 편지와 열린 편지만 보여 준다(봉인된 상대 편지는 내보내기에도 안 온다)
  "time_capsules",
  "push_subscriptions",
  "native_push_tokens",
  "debug_logs",
] as const;

export type AccountExportTable = (typeof ACCOUNT_EXPORT_TABLES)[number];
export type ExportRow = Record<string, unknown>;

export function safeExportMediaPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const path = value.trim().replace(/^\/+/, "");
  if (!path || path.length > 1024 || path.includes("\\") || path.includes("\0")) return null;
  const parts = path.split("/");
  if (parts.some((part) => !part || part === "." || part === "..")) return null;
  return path;
}

function rows(value: unknown): ExportRow[] {
  return Array.isArray(value)
    ? value.filter((row): row is ExportRow => !!row && typeof row === "object")
    : [];
}

/** 내보내기 데이터에서 실제 Storage 파일 경로를 중복 없이 추린다. */
export function collectExportMediaPaths(
  tables: Partial<Record<AccountExportTable, unknown>>,
): string[] {
  const paths = new Set<string>();
  const add = (value: unknown) => {
    const path = safeExportMediaPath(value);
    if (path) paths.add(path);
  };

  for (const row of rows(tables.couple_photos)) {
    add(row.storage_path);
    add(row.thumb_path);
  }
  for (const row of rows(tables.deco_entries)) {
    if (Array.isArray(row.photo_paths)) row.photo_paths.forEach(add);
    if (Array.isArray(row.thumb_paths)) row.thumb_paths.forEach(add); // 2026-11-06 일기 사진 480px 썸네일
  }
  for (const row of rows(tables.couple_logs)) {
    add(row.video_path);
    add(row.poster_path); // 2026-11-06 3초 로그 첫 장면
  }
  return [...paths].sort();
}

/** 타임캡슐 편지 사진 — 사진첩과 다른 버킷(capsule-photos)이라 따로 받는다(README §10.26). */
export function collectExportCapsulePhotoPaths(
  tables: Partial<Record<AccountExportTable, unknown>>,
): string[] {
  const paths = new Set<string>();
  for (const row of rows(tables.time_capsules)) {
    const path = safeExportMediaPath(row.photo_path);
    if (path) paths.add(path);
  }
  return [...paths].sort();
}

export function accountArchiveName(now = new Date()): string {
  return `our-days-export-${now.toISOString().slice(0, 10)}`;
}

export function ourDaysStorageKeys(keys: readonly string[]): string[] {
  // 접두사가 둘이다: 콜론(ourdays:start 등)과 **점**(ourdays.island.solo.v1,
  // ourdays.weather.v2:* 등). 콜론만 지우면 삭제한 계정의 솔로 섬이 다음 계정의
  // 커플 섬으로 승격되고 도시 캐시가 새어간다 [리뷰 2026-08-26].
  return keys.filter((key) => key.startsWith("ourdays:") || key.startsWith("ourdays."));
}
