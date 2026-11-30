"use client";

/* 매달 '지난달의 우리' 팝업 — 사진 네 장 · 이야기 · 숫자 · 기분. 공유 카드와 같은 달을 보여 준다.
 * [2026-11-30] 그 달에 3초 로그가 있으면 '3초 필름 만들기'도 — 한 달 필름은 기록 › 3초 로그 › 보관함 깊숙이 있어서
 * 있는 줄 몰랐다. 영상은 90일 뒤 정리되니 지난달 필름을 만들 수 있는 때가 바로 이 팝업이 뜨는 때다. */
import { useEffect, useMemo, useRef, useState } from "react";
import { getMonthRecap, listMonthPhotos, photoInteractionCounts, signedPhotoUrls } from "@/lib/couple";
import { kstDate } from "@/lib/kst";
import { shiftedMonthKey, type MonthlyRecap } from "@/lib/memories";
import { bestPhotos } from "@/lib/photoalbum";
import { markRecapPopupSeen, recapHighlights } from "@/lib/recappopup";
import { shareMonthCard } from "@/lib/recapshare";
import { useBackClose } from "@/lib/useBackClose";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { CloseButton } from "@/components/AppButtons";
import { listMonthClips, makeMonthFilm } from "@/lib/monthfilm";
import { MoodGlyph } from "@/components/PixelGlyph";

export default function MonthlyRecapPopup({ coupleId, myUserId, month, onOpenMemories, myName = "", partnerName = "" }: { coupleId: string; myUserId: string | null; month: string; onOpenMemories: () => void; myName?: string; partnerName?: string }) {
  const [recap, setRecap] = useState<MonthlyRecap | null>(null);
  const [lines, setLines] = useState<string[]>([]);
  // null = 아직 받는 중 — 받은 뒤엔 공유 카드가 이 주소를 그대로 쓴다(다시 받지 않게)
  const [urls, setUrls] = useState<string[] | null>(null);
  const [open, setOpen] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [film, setFilm] = useState<{ done: number; total: number } | null>(null);
  const filmAbort = useRef<AbortController | null>(null);
  useEffect(() => () => filmAbort.current?.abort(), []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const r = await getMonthRecap(coupleId, month);
      if (cancelled) return;
      // 기록이 없는 달은 띄우지 않는다 — 다음 달까지 묻지 않게 본 것으로 친다
      if (r.total === 0) {
        markRecapPopupSeen(coupleId, myUserId, month);
        setOpen(false);
        return;
      }
      setRecap(r);
      const [before, photos] = await Promise.all([
        getMonthRecap(coupleId, shiftedMonthKey(`${month}-01`, -1)).catch(() => null),
        listMonthPhotos(coupleId, month).catch(() => []),
      ]);
      if (cancelled) return;
      setLines(recapHighlights(r, before, photos.map((p) => kstDate(Date.parse(p.shotAt)))));
      const { hearts, comments } = await photoInteractionCounts(photos.map((p) => p.id)).catch(() => ({ hearts: new Map<string, number>(), comments: new Map<string, number>() }));
      const best = bestPhotos(photos, hearts, comments);
      const signed = await signedPhotoUrls(best.map((p) => p.thumbPath || p.path)).catch(() => ({} as Record<string, string>));
      if (!cancelled) setUrls(best.map((p) => signed[p.thumbPath || p.path]).filter(Boolean));
    })().catch(() => {
      if (!cancelled) setOpen(false); // 다음에 열 때 다시 시도한다
    });
    return () => {
      cancelled = true;
    };
  }, [coupleId, myUserId, month]);

  const close = () => {
    filmAbort.current?.abort();
    markRecapPopupSeen(coupleId, myUserId, month);
    setOpen(false);
  };
  async function makeFilm() {
    if (film || busy) return;
    const controller = new AbortController();
    filmAbort.current = controller;
    setNote(null);
    setFilm({ done: 0, total: 0 });
    try {
      const clips = await listMonthClips(coupleId, month);
      if (controller.signal.aborted) return;
      if (!clips.length) {
        setNote("이 달엔 남아 있는 영상이 없어요.");
        return;
      }
      const how = await makeMonthFilm({
        month,
        clips,
        myUid: myUserId,
        myName,
        partnerName,
        signal: controller.signal,
        onProgress: (done, total) => setFilm({ done, total }),
      });
      setNote(how === "shared" ? "필름을 공유했어요" : how === "downloaded" ? "필름을 기기에 저장했어요" : null);
    } catch (e) {
      if ((e as { name?: string })?.name !== "AbortError") setNote(e instanceof Error ? e.message : "필름을 만들지 못했어요.");
    } finally {
      if (filmAbort.current === controller) filmAbort.current = null;
      setFilm(null);
    }
  }
  if (!open || !recap) return null;
  return <Card recap={recap} lines={lines} urls={urls ?? []} busy={busy} note={note} onClose={close}
    film={film} onFilm={recap.logs > 0 ? makeFilm : undefined} onStopFilm={() => filmAbort.current?.abort()}
    onMore={() => { close(); onOpenMemories(); }}
    onShare={async () => {
      setBusy(true);
      setNote(null);
      try {
        setNote((await shareMonthCard(coupleId, recap, urls ?? undefined)) === "saved" ? "카드를 저장했어요" : null);
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) setNote("카드를 만들지 못했어요. 다시 시도해 주세요.");
      } finally {
        setBusy(false);
      }
    }} />;
}

function Card({ recap, lines, urls, busy, note, onClose, onMore, onShare, film, onFilm, onStopFilm }: { recap: MonthlyRecap; lines: string[]; urls: string[]; busy: boolean; note: string | null; onClose: () => void; onMore: () => void; onShare: () => void; film: { done: number; total: number } | null; onFilm?: () => void; onStopFilm: () => void }) {
  useBackClose(onClose);
  const ref = useDialogFocus(true, onClose);
  const [y, m] = recap.monthKey.split("-");
  const stats = useMemo(() => [["일기", recap.diaries], ["사진", recap.photos], ["로그", recap.logs], ["답변", recap.answers]] as const, [recap]);
  return (
    <div className="recap-pop-back fixed inset-0 z-[80]" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${y}년 ${Number(m)}월의 우리`} className="recap-pop reading" onClick={(e) => e.stopPropagation()}>
        <p className="recap-pop-kicker">지난달의 우리</p>
        <h2>{y}년 {Number(m)}월의 우리</h2>
        {urls.length > 0 && (
          <div className={`recap-pop-photos is-${Math.min(urls.length, 4)}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {urls.slice(0, 4).map((u) => <img key={u} src={u} alt="" />)}
          </div>
        )}
        <ul className="recap-pop-lines">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
        <dl className="recap-pop-stats">
          {stats.map(([label, n]) => <div key={label}><dd>{n}</dd><dt>{label}</dt></div>)}
        </dl>
        {recap.moods.length > 0 && (
          <div className="recap-pop-moods" aria-label="이 달의 기분">
            {recap.moods.slice(0, 5).map((x) => <span key={x.emoji}><MoodGlyph e={x.emoji} size={24} /> {x.count}</span>)}
          </div>
        )}
        {note && <p role="status" className="recap-pop-note">{note}</p>}
        {onFilm && (
          <div className="recap-pop-film">
            {film ? (
              <>
                <p role="status">3초 필름 만드는 중… {film.total ? `${film.done}/${film.total}` : "영상 모으는 중"}</p>
                <button type="button" className="tap" onClick={onStopFilm}>그만 만들기</button>
              </>
            ) : (
              <button type="button" className="tap" onClick={onFilm} disabled={busy}>
                {Number(m)}월의 3초 필름 만들기 ({recap.logs}편)
              </button>
            )}
            <p className="recap-pop-film-hint">표지 · 날짜 자막을 넣어 이 기기에서 한 편으로 만들어요 · 화면을 켜 둔 채 기다려 주세요</p>
          </div>
        )}
        <div className="recap-pop-actions">
          <button type="button" className="tap" onClick={onShare} disabled={busy || !!film}>{busy ? "만드는 중…" : "카드로 공유"}</button>
          <button type="button" className="tap" onClick={onMore}>추억 보기</button>
          <CloseButton onClose={onClose} />
        </div>
      </div>
    </div>
  );
}
