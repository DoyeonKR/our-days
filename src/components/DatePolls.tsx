"use client";

/* 데이트 날짜 정하기 — 계획 › 일정 맨 위 [2026-11-30, README §10.31]
 *
 * [사용자: "데이트 날짜 고르기 … 진행해"] 한 사람이 후보 날을 몇 개 올리면(날짜 정하기) 둘이 되는 날을 누르고,
 * 둘 다 된 날 하나를 '이 날로 정하기' 하면 그 날 일정이 생긴다(정할 일의 id 그대로 — 둘이 같이 눌러도 일정은 한 줄).
 * 규칙은 lib/datepoll(순수), 저장은 couple.ts(date_polls · date_poll_picks). 표가 아직 없거나(null) 상대가 없으면 칸을 숨긴다. */
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/Icon";
import Sheet from "@/components/Sheet";
import WorldSectionHead from "@/components/WorldSectionHead";
import {
  EventIdTakenError,
  addCoupleEvent,
  closeDatePoll,
  createDatePoll,
  deleteDatePoll,
  listDatePolls,
  saveDatePollPicks,
  subscribeDatePolls,
} from "@/lib/couple";
import {
  type DatePoll,
  POLL_DAYS_MAX,
  POLL_NOTE_MAX,
  POLL_TITLE_MAX,
  pollDayLabel,
  pollDayShort,
  pollDayWithRo,
  pollDraftProblem,
  pollEventInput,
  pollPickerDays,
  pollView,
  togglePick,
  togglePollDay,
  visiblePolls,
} from "@/lib/datepoll";
import { newClientId } from "@/lib/clientid";
import { confirmDialog } from "@/lib/confirm";
import { sendEventPush } from "@/lib/notify";
import { useLocalDayTick } from "@/lib/useDayTick";
import { josa } from "@/lib/josa";

const defaultService = {
  list: listDatePolls,
  create: createDatePoll,
  savePicks: saveDatePollPicks,
  close: closeDatePoll,
  remove: deleteDatePoll,
  watch: subscribeDatePolls,
  addEvent: addCoupleEvent,
  notify: sendEventPush,
};
export type DatePollService = typeof defaultService;

export default function DatePolls({
  coupleId,
  myUserId,
  partnerId,
  myName,
  partnerName,
  onOpenEvent,
  service = defaultService,
}: {
  coupleId: string | null;
  myUserId: string | null;
  partnerId: string | null;
  myName: string;
  partnerName: string;
  /** 정한 일정으로 — 달력이 그 날을 연다. */
  onOpenEvent: (eventId: string) => void;
  /** 화면 검사용 저장소(목업) — 운영은 늘 couple.ts. */
  service?: DatePollService;
}) {
  const today = useLocalDayTick();
  const [polls, setPolls] = useState<DatePoll[] | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const refreshRef = useRef<() => void>(() => {});
  // 고르는 중인 내 되는 날(낙관) — 서버에 보내는 동안 화면이 옛 값으로 튀지 않게. 보내면 비운다.
  const [localPicks, setLocalPicks] = useState<Record<string, string[]>>({});
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pickedOnce = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!coupleId || !partnerId) return;
    let cancelled = false;
    let rev = 0;
    const refresh = () => {
      const r = ++rev;
      service.list(coupleId)
        .then((p) => {
          if (!cancelled && r === rev) setPolls(p);
        })
        .catch((e) => {
          if (!cancelled && r === rev) setErr(e instanceof Error ? e.message : "불러오지 못했어요.");
        });
    };
    refreshRef.current = refresh;
    refresh();
    const unsub = service.watch(coupleId, refresh);
    const timers = saveTimers.current;
    return () => {
      cancelled = true;
      unsub();
      for (const t of Object.values(timers)) clearTimeout(t);
    };
  }, [coupleId, partnerId, service]);

  // 지금 시각 대신 오늘 날짜(렌더는 순수해야 한다) — 정한 지 3일 판정은 하루 단위면 충분하다
  const shown = useMemo(() => visiblePolls(polls ?? [], Date.parse(`${today}T23:59:59`)), [polls, today]);
  // 상대가 없거나(혼자 쓰는 공간 · 가입 전) 표가 아직 없으면 칸을 숨긴다
  if (!coupleId || !partnerId || !myUserId || polls === null) return null;

  const pname = partnerName || "상대";

  function withLocal(p: DatePoll): DatePoll {
    const mine = localPicks[p.id];
    return mine && myUserId ? { ...p, picks: { ...p.picks, [myUserId]: mine } } : p;
  }

  function toggleMyDay(p: DatePoll, day: string) {
    if (!coupleId || !myUserId) return;
    const cur = localPicks[p.id] ?? p.picks[myUserId] ?? [];
    const next = togglePick(p, cur, day);
    setLocalPicks((m) => ({ ...m, [p.id]: next }));
    clearTimeout(saveTimers.current[p.id]);
    // 연달아 누르면 마지막 것만 보낸다(0.6초)
    saveTimers.current[p.id] = setTimeout(() => {
      const first = !p.picks[myUserId] && !pickedOnce.current.has(p.id);
      service.savePicks(coupleId, p.id, next)
        .then(() => {
          if (first) {
            pickedOnce.current.add(p.id);
            void service.notify(coupleId, "event", `🗓️ ${myName || "상대"}님이 되는 날을 골랐어요`, `${p.title} — 겹치는 날을 확인해 보세요`, "poll");
          }
          refreshRef.current();
        })
        .catch((e) => setErr(e instanceof Error ? e.message : "저장하지 못했어요."))
        .finally(() =>
          setLocalPicks((m) => {
            if (m[p.id] !== next) return m;
            const rest = { ...m };
            delete rest[p.id];
            return rest;
          }),
        );
    }, 600);
  }

  async function decide(p: DatePoll, day: string) {
    if (!coupleId || busy) return;
    const ok = await confirmDialog({
      message: `${pollDayWithRo(day)} 정할까요?`,
      detail: `계획 › 일정에 ${josa(p.title, "이/가")} 생기고 ${pname}에게도 알려요.`,
      confirmText: "이 날로 정하기",
    });
    if (!ok) return;
    setBusy(p.id);
    setErr(null);
    try {
      const ev = await service.addEvent(coupleId, pollEventInput(p, day));
      const closed = await service.close(p.id, day, ev?.id ?? p.id);
      if (closed) {
        void service.notify(coupleId, "event", "📅 날짜가 정해졌어요", `${p.title} · ${pollDayLabel(day)}`, "event", ev?.id ?? p.id);
      }
      refreshRef.current();
    } catch (e) {
      if (e instanceof EventIdTakenError) setErr(`${josa(pname, "이/가")} 먼저 다른 날로 정했어요.`);
      else setErr(e instanceof Error ? e.message : "정하지 못했어요. 다시 시도해 주세요.");
      refreshRef.current();
    } finally {
      setBusy(null);
    }
  }

  async function remove(p: DatePoll) {
    const ok = await confirmDialog({ message: `${josa(p.title, "을/를")} 지울까요?`, detail: "고른 날도 같이 지워져요. 이미 만든 일정은 남아요.", confirmText: "지우기", danger: true });
    if (!ok) return;
    try {
      await service.remove(p.id);
      refreshRef.current();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "지우지 못했어요.");
    }
  }

  return (
    <section className="reading mx-auto max-w-md px-5 pt-5" aria-label="같이 정할 날">
      <WorldSectionHead
        title="같이 정할 날"
        action={
          <button
            type="button"
            onClick={() => setSheet(true)}
            className="tap flex min-h-10 items-center gap-1 rounded-full bg-rose/12 px-3.5 text-sm font-bold text-rose-deep"
          >
            <Icon name="plus" size={15} strokeWidth={2.25} />
            날짜 정하기
          </button>
        }
      />
      {err && (
        <p role="alert" className="mb-2 text-xs text-rose-deep">
          {err}
        </p>
      )}
      {polls === undefined && <p className="text-center text-xs text-muted">불러오는 중…</p>}
      {polls && shown.length === 0 && (
        <button type="button" onClick={() => setSheet(true)} className="tap poll-empty">
          <span className="font-bold text-ink">언제 볼지 같이 정해요</span>
          <span className="text-xs text-muted">가능한 날을 몇 개 올리면 {josa(pname, "이/가")} 되는 날을 골라요. 겹친 날을 누르면 바로 일정이 돼요.</span>
        </button>
      )}
      <ul className="space-y-3">
        {shown.map((raw) => {
          const p = withLocal(raw);
          const v = pollView(p, myUserId, partnerId, today);
          const creator = p.created_by === myUserId ? "내가" : josa(pname, "이/가");
          if (v.phase === "closed") {
            return (
              <li key={p.id} className="poll-card is-closed">
                <p className="poll-title">{p.title}</p>
                <p className="mt-1 flex items-center gap-1 text-sm text-ink">
                  <Icon name="circleCheck" size={14} className="shrink-0 text-rose-deep" />
                  {p.chosen_day ? `${pollDayWithRo(p.chosen_day)} 정했어요` : "정했어요"}
                  {p.at_time ? ` · ${p.at_time}` : ""}
                </p>
                {p.event_id && (
                  <button type="button" className="tap poll-link" onClick={() => onOpenEvent(p.event_id!)}>
                    일정 보기 <Icon name="chevronRight" size={14} />
                  </button>
                )}
              </li>
            );
          }
          return (
            <li key={p.id} className="poll-card">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="poll-title">{p.title}</p>
                  <p className="text-xs text-muted">
                    {creator} 올렸어요{p.at_time ? ` · ${p.at_time}` : ""}
                  </p>
                </div>
                <button type="button" className="tap poll-del" aria-label={`${p.title} 지우기`} onClick={() => void remove(p)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
              {p.note && <p className="mt-1.5 text-sm text-ink">{p.note}</p>}
              <p className="poll-legend" aria-hidden>
                <span className="poll-dot is-me" /> 나 <span className="poll-dot is-partner" /> {pname}
              </p>
              <div className="poll-days" role="group" aria-label="되는 날 고르기">
                {p.days.map((d) => {
                  const s = pollDayShort(d);
                  const me = v.mine.includes(d);
                  const them = v.partner.includes(d);
                  const past = d < today;
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={past}
                      aria-pressed={me}
                      aria-label={`${pollDayLabel(d)} — ${me ? "나 됨" : "나 안 됨"} · ${pname} ${them ? "됨" : "안 됨"}`}
                      onClick={() => toggleMyDay(raw, d)}
                      className={`tap poll-day ${me && them ? "is-both" : me ? "is-me" : ""} ${s.weekend ? "is-weekend" : ""}`}
                    >
                      <span className="poll-day-md">{s.md}</span>
                      <span className="poll-day-dow">{s.dow}</span>
                      <span className="poll-day-dots" aria-hidden>
                        <span className={`poll-dot is-me ${me ? "" : "is-off"}`} />
                        <span className={`poll-dot is-partner ${them ? "" : "is-off"}`} />
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="poll-status">
                {v.phase === "pick-me" && "되는 날을 눌러 골라 주세요"}
                {v.phase === "wait-partner" && `${josa(pname, "이/가")} 고르면 겹치는 날이 보여요`}
                {v.phase === "no-overlap" && "겹치는 날이 없어요 — 날을 더 고르거나 새로 올려 보세요"}
                {v.phase === "past" && "후보 날이 다 지났어요 — 지우고 새로 올려 주세요"}
                {v.phase === "overlap" && `둘 다 되는 날 ${v.overlap.length}일`}
              </p>
              {v.phase === "overlap" && (
                <div className="poll-decide">
                  {v.overlap.map((d) => (
                    <button key={d} type="button" disabled={!!busy} onClick={() => void decide(raw, d)} className="tap poll-decide-btn">
                      {busy === p.id ? "정하는 중…" : `${pollDayWithRo(d)} 정하기`}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {sheet && (
        <PollSheet
          today={today}
          partnerName={pname}
          onClose={() => setSheet(false)}
          onCreate={async (draft) => {
            await service.create(coupleId, draft);
            void service.notify(coupleId, "event", `🗓️ ${myName || "상대"}님이 같이 정할 날짜를 올렸어요`, `${draft.title} — 되는 날을 골라 주세요`, "poll");
            refreshRef.current();
          }}
        />
      )}
    </section>
  );
}

function PollSheet({
  today,
  partnerName,
  onClose,
  onCreate,
}: {
  today: string;
  partnerName: string;
  onClose: () => void;
  onCreate: (draft: { id: string; title: string; note: string | null; days: string[]; time: string | null }) => Promise<void>;
}) {
  // id 는 시트를 연 때 한 번 — 응답을 잃고 다시 눌러도 같은 정할 일(서버가 중복을 막고 성공으로 친다)
  const [id] = useState(() => newClientId());
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [time, setTime] = useState("");
  const [days, setDays] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const grid = useMemo(() => pollPickerDays(today), [today]);
  const problem = pollDraftProblem(title, days, note);

  async function submit() {
    if (busy) return;
    if (problem) {
      setErr(problem);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await onCreate({ id, title: title.trim(), note: note.trim() || null, days, time: time || null });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "올리지 못했어요. 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      title="같이 정할 날짜 올리기"
      onClose={onClose}
      footer={
        <>
          {(err || (problem && (title.trim() || days.length))) && (
            <p role="alert" className="reading mb-2 text-sm leading-relaxed text-rose-deep">
              {err ?? problem}
            </p>
          )}
          <button
            type="button"
            disabled={busy || !!problem}
            aria-busy={busy}
            onClick={() => void submit()}
            className="tap w-full rounded-2xl bg-brand py-3.5 font-bold text-white shadow-[var(--shadow-md)] disabled:opacity-40"
          >
            {busy ? "올리는 중…" : days.length ? `${partnerName}에게 보내기 · 후보 ${days.length}일` : `${partnerName}에게 보내기`}
          </button>
        </>
      }
    >
      <label className="block">
        <span className="text-sm font-bold text-ink">무엇을 정할까요?</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={POLL_TITLE_MAX}
          placeholder="예: 크리스마스 데이트, 바다 보러 가기"
          className="mt-1.5 w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-rose"
        />
      </label>
      <div>
        <p className="text-sm font-bold text-ink">
          내가 되는 날 <span className="font-normal text-muted">({days.length}/{POLL_DAYS_MAX})</span>
        </p>
        <p className="text-xs text-muted">누른 날이 후보가 돼요. {josa(partnerName, "이/가")} 이 중에서 되는 날을 골라요.</p>
        <div className="poll-picker mt-2" role="group" aria-label="후보 날 고르기">
          {["일", "월", "화", "수", "목", "금", "토"].map((d) => (
            <span key={d} className="poll-picker-dow" aria-hidden>
              {d}
            </span>
          ))}
          {grid.map((c) => {
            const on = days.includes(c.iso);
            const [, m, d] = c.iso.split("-").map(Number);
            return (
              <button
                key={c.iso}
                type="button"
                disabled={c.past}
                aria-pressed={on}
                aria-label={pollDayLabel(c.iso)}
                onClick={() => setDays((cur) => togglePollDay(cur, c.iso))}
                className={`tap poll-picker-day ${on ? "is-on" : ""} ${c.iso === today ? "is-today" : ""}`}
              >
                {c.monthStart || c.iso === grid.find((g) => !g.past)?.iso ? <small>{m}월</small> : null}
                {d}
              </button>
            );
          })}
        </div>
      </div>
      <label className="block">
        <span className="text-sm font-bold text-ink">
          시간 <span className="font-normal text-muted">(선택)</span>
        </span>
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-rose"
        />
      </label>
      <label className="block">
        <span className="text-sm font-bold text-ink">
          메모 <span className="font-normal text-muted">(선택)</span>
        </span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={POLL_NOTE_MAX}
          rows={2}
          placeholder="예: 저녁 먹고 영화 어때?"
          className="mt-1.5 w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-rose"
        />
      </label>
    </Sheet>
  );
}
