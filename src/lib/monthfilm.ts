/* 한 달 3초 필름 만들기(브라우저 전용) [2026-11-30]
 *
 * 보관함(LogArchive)과 매달 팝업(MonthlyRecapPopup)이 같이 쓴다. 계획은 logreview.monthFilmPlan(순수),
 * 그리기는 logmontage.composeClips — 여기는 둘을 잇고(영상 서명 · 진행 · 취소) 결과를 공유 시트나 내려받기로 넘긴다.
 * 서버로 보내지 않는다(이 기기에서 이어 붙인다). */
import { type CoupleLog, listCoupleLogs, signLogMedia } from "./couple.ts";
import { MONTAGE_SIZE, exportFileName, monthFilmPlan, type MontageClip } from "./logreview.ts";
import { composeClips, shareOrDownload } from "./logmontage.ts";

/** 그 달(YYYY-MM)의 영상 로그 — 팝업처럼 보관함 목록이 없는 곳에서. */
export async function listMonthClips(coupleId: string, month: string): Promise<CoupleLog[]> {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const rows = await listCoupleLogs(coupleId, `${month}-01`, `${month}-${String(last).padStart(2, "0")}`);
  return rows.filter((r) => r.video_path);
}

export type MonthFilmResult = "shared" | "downloaded" | "cancelled";

/** 한 달 필름을 만들어 공유(또는 내려받기)한다. 취소는 AbortError 로 던진다. */
export async function makeMonthFilm(opts: {
  month: string;
  clips: readonly MontageClip[];
  myUid: string | null;
  myName: string;
  partnerName: string;
  signal: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}): Promise<MonthFilmResult> {
  const plan = monthFilmPlan(opts.clips, opts.myUid, { me: opts.myName, partner: opts.partnerName }, opts.month);
  if (!plan.segments.length) throw new Error("이 달엔 남아 있는 영상이 없어요.");
  opts.onProgress?.(0, plan.segments.length);
  const urls = await signLogMedia(plan.segments.flatMap((s) => s.clips.map((c) => c.video_path ?? "")));
  const segments = plan.segments
    .map((s) => {
      const ok = s.clips.map((c, k) => ({ url: urls[c.video_path ?? ""], label: s.labels[k] })).filter((x) => !!x.url);
      return { sources: ok.map((x) => x.url as string), labels: ok.map((x) => x.label), caption: s.caption };
    })
    .filter((s) => s.sources.length);
  if (!segments.length) throw new Error("영상을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  const out = await composeClips(segments, {
    ...MONTAGE_SIZE,
    perClipMs: plan.perClipMs,
    signal: opts.signal,
    onProgress: opts.onProgress,
    layout: "pip",
    intro: plan.intro,
    outro: plan.outro,
  });
  return shareOrDownload(out.blob, exportFileName("month", opts.month, out.mime), `우리의 3초 필름 ${opts.month.replace("-", ".")}`);
}
