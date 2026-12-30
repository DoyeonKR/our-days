"use client";

/* 바다 낚시 대결 화면(2026-12-18 · 12-21 UX/UI 개선) — 위 점수판(리드 바 · 점수 차) · 가운데 나눔선 · 셈 · 시작! · 상대 상태 배지 · 결과(전적 · 재대결) · 받은/보낸 신청 카운트다운.
 * 규칙은 lib/seaduel, 소켓은 lib/useSeaDuel. 화면 왼쪽이 나, 오른쪽이 상대다(장면은 voyage3d/scene 의 setDuel 이 나눈다). */
import { useEffect, useRef, useState } from "react";
import { ActionButton } from "@/components/AppButtons";
import DuelPlay from "@/components/voyage/DuelPlay";
import { ASK_MS, DUEL_S, FINAL_S, finalOf, leadOf, leadTurn, type DuelPhase, type Lead } from "@/lib/seaduel";
import { duelFishName } from "@/lib/seaphrases";
import { fmtCm } from "@/lib/fishingworld";
import { haptic } from "@/lib/haptic";
import { duelRecord, type SeaDuelApi } from "@/lib/useSeaDuel";

const WHY: Record<string, string> = { left: "상대가 나갔어요 · 이번 판은 기록하지 않아요", quit: "대결을 그만뒀어요 · 이번 판은 기록하지 않아요", link: "상대와 연결되지 않았어요 · 이번 판은 기록하지 않아요" };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const PEER_LABEL: Record<DuelPhase, string> = { idle: "준비 중", power: "던지는 중", fly: "찌 투척", wait: "기다리는 중", bite: "입질 왔다!", fight: "힘겨루기 중!", landed: "낚아 올렸다!", lost: "놓쳤다!" };

/** busy — 내 판이 도는 중(던짐 · 기다림 · 입질 · 힘겨루기). 받은 신청을 화면 가운데가 아니라 위에 작게 띄운다 — 힘겨루기를 가렸다(2026-12-21) */
export default function SeaDuel({ api, nameOf, say, busy = false, onAskQuit, onRematch, canRematch }: {
  api: SeaDuelApi; nameOf: (tag: string) => string; say: (text: string, big?: boolean) => void; busy?: boolean;
  onAskQuit?: () => Promise<boolean>; onRematch?: (peer: string) => void; canRematch?: (peer: string) => boolean;
}) {
  const { duel } = api, s = duel.state, now = api.at, left = duel.left(now), sc = duel.score(), peer = "peer" in s ? nameOf(s.peer) : "";
  const askLeft = duel.askLeft(now), askSec = askLeft !== null ? Math.max(1, Math.ceil(askLeft)) : Math.ceil(ASK_MS / 1000);
  const askPct = askLeft !== null ? Math.max(0, Math.min(100, (askLeft / (ASK_MS / 1000)) * 100)) : 100;
  const goFlash = duel.goFlash(now), tm = duel.theirMotion;

  const [peerFeed, setPeerFeed] = useState<{ k: number; text: string } | null>(null);
  const [mineFeed, setMineFeed] = useState<{ k: number; text: string } | null>(null);
  const [turn, setTurn] = useState<{ k: number; dir: "up" | "down" } | null>(null);
  const seen = useRef({ id: "", mn: 0, tn: 0, cnt: 0, go: false, doneId: "", held: 0 as Lead, turns: 0, fin: false, last: 0 });
  const fin = finalOf(s.k === "play" ? left : null), lead = leadOf(sc.mine.sum, sc.theirs.sum);
  const id = "id" in s ? s.id : "", sResult = s.k === "done" ? s.result : "";

  useEffect(() => {
    if (seen.current.id !== id) {
      seen.current = { id, mn: 0, tn: 0, cnt: 0, go: false, doneId: "", held: 0, turns: 0, fin: false, last: 0 };
      setPeerFeed(null); setMineFeed(null); setTurn(null);
    }
    const lat = s.k === "play" || s.k === "end" ? duel.latest() : null;
    if (lat?.theirs && lat.theirs.i + 1 > seen.current.tn) {
      seen.current.tn = lat.theirs.i + 1;
      setPeerFeed({ k: lat.theirs.i + 1, text: `${duelFishName(lat.theirs.family, lat.theirs.species)} +${fmtCm(lat.theirs.cm)}` });
      haptic(12);
    }
    if (lat?.mine && lat.mine.i + 1 > seen.current.mn) {
      seen.current.mn = lat.mine.i + 1;
      setMineFeed({ k: lat.mine.i + 1, text: `+${fmtCm(lat.mine.cm)}` });
    }
    const why = duel.takeDeclineWhy();
    if (why === "timeout") say("상대가 답하지 않아 신청을 거뒀어요");
    else if (why === "no") say("상대가 지금은 대결하지 않아요");

    if (s.k === "count" && left !== null) {
      const n = Math.ceil(-left);
      if (n > 0 && seen.current.cnt !== n) { seen.current.cnt = n; haptic(14); }
    }
    if (s.k === "play" && goFlash && !seen.current.go) { seen.current.go = true; haptic([25, 35, 60]); }
    // 역전 — 앞서던 쪽이 바뀐 순간 한 번(내가 뒤집으면 길게, 뒤집히면 묵직하게 두 번)
    if (s.k === "play") {
      const t = leadTurn(seen.current.held, lead); seen.current.held = t.held;
      if (t.turn) { seen.current.turns += 1; setTurn({ k: seen.current.turns, dir: t.turn }); haptic(t.turn === "up" ? [30, 30, 30, 30, 110] : [80, 50, 80]); }
      // 막판 — 들어서는 순간 한 번, 마지막 5초는 초마다(마지막 1초는 세게)
      if (fin.on && !seen.current.fin) { seen.current.fin = true; haptic([20, 40, 20, 40, 60]); }
      if (fin.count > 0 && seen.current.last !== fin.count) { seen.current.last = fin.count; haptic(fin.count === 1 ? 60 : 22); }
    }
    if (s.k === "done" && seen.current.doneId !== id) {
      seen.current.doneId = id;
      haptic(sResult === "win" ? [40, 40, 40, 40, 140] : sResult === "draw" ? [25, 35, 25] : 50);
    }
  }, [api.rev, id, s.k, sResult, duel, say, left, goFlash, lead, fin.on, fin.count]);

  useEffect(() => {
    if (!turn) return;
    const t = window.setTimeout(() => setTurn((v) => (v?.k === turn.k ? null : v)), 1900);
    return () => window.clearTimeout(t);
  }, [turn]);

  useEffect(() => {
    if (!peerFeed) return;
    const t = window.setTimeout(() => setPeerFeed((v) => (v?.k === peerFeed.k ? null : v)), 2800);
    return () => window.clearTimeout(t);
  }, [peerFeed]);
  useEffect(() => {
    if (!mineFeed) return;
    const t = window.setTimeout(() => setMineFeed((v) => (v?.k === mineFeed.k ? null : v)), 2200);
    return () => window.clearTimeout(t);
  }, [mineFeed]);

  // Esc 로 받은 신청 거절 · 결과 창 닫기
  useEffect(() => {
    if (s.k !== "asked" && s.k !== "done") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (s.k === "asked") api.answer(false); else api.reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s.k, api]);

  if (s.k === "idle") return null;

  if (s.k === "asking") return <div className="voy-duel-ask" role="status">
    <span>{peer}님에게 대결을 신청했어요</span>
    <small>{askSec}초 안에 답이 없으면 거둬요</small>
    <ActionButton onClick={api.quit}>거두기</ActionButton>
    <i className="voy-duel-timer" aria-hidden><b style={{ width: `${askPct}%` }} /></i>
  </div>;
  if (s.k === "asked") return <div className={`voy-duel-invite ${busy ? "is-compact" : ""}`} role="alertdialog" aria-label="낚시 대결 신청">
    <div className="voy-duel-inv-head"><strong>{peer}님이 낚시 대결을 신청했어요</strong><em>{askSec}초</em></div>
    <p>{DUEL_S}초 동안 낚은 물고기 크기를 더해 겨뤄요. 뛰는 물고기는 눌러서 건지고, 문어를 던져 방해할 수 있어요. 하트는 걸지 않아요</p>
    <div className="voy-row"><ActionButton onClick={() => api.answer(false)}>다음에</ActionButton><ActionButton main onClick={() => api.answer(true)}>좋아요</ActionButton></div>
    <i className="voy-duel-timer" aria-hidden><b style={{ width: `${askPct}%` }} /></i>
  </div>;
  if (s.k === "linking") return <div className="voy-duel-ask" role="status"><span>{peer}님과 연결하는 중…</span><ActionButton onClick={api.quit}>그만두기</ActionButton></div>;

  const diff = Math.round((sc.mine.sum - sc.theirs.sum) * 10) / 10;
  const total = sc.mine.sum + sc.theirs.sum;
  const minePct = total > 0 ? Math.max(12, Math.min(88, (sc.mine.sum / total) * 100)) : 50;
  const meLead = diff >= 0.05, youLead = diff <= -0.05;
  const diffTxt = total === 0 ? "첫 물고기를 노려요" : meLead ? `+${fmtCm(diff)} 앞섬` : youLead ? `${fmtCm(-diff)} 뒤짐` : "동점";

  const board = <div className={`voy-duel-board ${fin.on ? "is-final" : ""}`} aria-live="off">
    <div className={`is-me ${meLead ? "is-lead" : ""}`}><small>나{mineFeed && <em key={mineFeed.k} className="voy-duel-delta">{mineFeed.text}</em>}</small><strong key={sc.mine.n}>{fmtCm(sc.mine.sum)}</strong><span>{sc.mine.n}마리</span></div>
    <b className={left !== null && left >= 0 && left < 10 ? "is-hot" : ""}>{left === null ? "끝" : left < 0 ? "준비" : clock(left)}</b>
    <div className={`is-you ${youLead ? "is-lead" : ""}`}><small>{peer}</small><strong key={sc.theirs.n}>{fmtCm(sc.theirs.sum)}</strong><span>{sc.theirs.n}마리</span></div>
    <div className="voy-duel-meter" aria-hidden><i className="voy-duel-bar"><b style={{ width: `${minePct}%` }} /></i><em className={meLead ? "is-me" : youLead ? "is-you" : ""}>{diffTxt}</em></div>
  </div>;

  const quitSafe = async () => { if (onAskQuit && !(await onAskQuit())) return; api.quit(); };
  const peerHot = tm.phase === "bite" || tm.phase === "fight";
  const peerSt = tm.phase === "fight" && tm.tension > 0.7 ? "팽팽한 힘겨루기!" : PEER_LABEL[tm.phase];

  if (s.k === "count" || s.k === "play" || s.k === "end") return <>
    {board}<i className={`voy-duel-split ${turn ? `is-${turn.dir}` : ""}`} key={turn ? `t${turn.k}` : "t"} aria-hidden />
    {fin.on && <i className={`voy-duel-heat ${lead > 0 ? "is-me" : lead < 0 ? "is-you" : ""}`} aria-hidden />}
    {s.k === "play" && turn && <div className={`voy-duel-turn is-${turn.dir}`} key={`turn${turn.k}`} role="status"><b>{turn.dir === "up" ? "역전!" : "역전당했어요"}</b><small>{turn.dir === "up" ? `${peer}님을 앞질렀어요` : "다시 뒤집어 봐요"}</small></div>}
    {fin.fresh && !turn && <div className="voy-duel-turn is-final" key="final" role="status"><b>막판 {FINAL_S}초!</b><small>{lead > 0 ? "끝까지 지켜요" : lead < 0 ? "한 마리면 뒤집을 수 있어요" : "먼저 낚는 쪽이 앞서요"}</small></div>}
    {fin.count > 0 && <div className="voy-duel-count is-last" key={`l${fin.count}`} aria-hidden>{fin.count}</div>}
    {(s.k === "count" || s.k === "play") && <DuelPlay key={id} api={api} counting={s.k === "count"} />}
    {(s.k === "count" || s.k === "play") && <button type="button" className="voy-duel-quit" onClick={() => void quitSafe()}>그만두기</button>}
    {s.k === "count" && left !== null && <div className="voy-duel-count" key={`c${Math.ceil(-left)}`} aria-live="assertive">{Math.ceil(-left)}<small>잠시 후 시작해요</small></div>}
    {s.k === "play" && goFlash && <div className="voy-duel-count is-go" key="go" aria-live="assertive">시작!</div>}
    {s.k === "play" && <div className="voy-duel-peer" aria-live="polite">
      {peerFeed && <span key={peerFeed.k} className="voy-duel-peer-catch">{peerFeed.text}</span>}
      <span className={`voy-duel-peer-st ${peerHot ? "is-hot" : tm.phase === "landed" ? "is-good" : ""}`}>{peer} · {peerSt}</span>
    </div>}
    {s.k === "end" && <div className="voy-duel-count is-small" role="status">상대 점수를 기다리는 중…</div>}
  </>;

  // 끝 — 결과(분할선 · 2분할은 내려서 깔끔하게 본다)
  const r = s.result, title = r === "win" ? "이겼어요!" : r === "lose" ? "아쉽게 졌어요" : r === "draw" ? "비겼어요" : "대결이 멈췄어요";
  const gap = Math.round(Math.abs(s.mine.sum - s.theirs.sum) * 10) / 10;
  const sub = r === "win" ? `${fmtCm(gap)} 차이로 앞섰어요` : r === "lose" ? `${fmtCm(gap)} 차이였어요` : r === "draw" ? "크기 합이 똑같았어요" : "";
  const net = api.duel.play.mine.size, foeNet = api.duel.play.theirs.size;
  const best = (b: typeof sc.mine.best) => (b ? `${duelFishName(b.family, b.species)} ${fmtCm(b.cm)}` : "없음");
  const rec = duelRecord(), recTotal = rec.w + rec.l + rec.d;
  const rematchOk = !!onRematch && (!canRematch || canRematch(s.peer));
  return <div className={`voy-duel-result is-${r}`} role="dialog" aria-modal aria-label="대결 결과">
    <span className="voy-duel-badge" aria-hidden>{r === "win" ? "WIN" : r === "lose" ? "NEXT" : r === "draw" ? "DRAW" : "STOP"}</span>
    <strong>{title}</strong>
    {sub && <small className="voy-duel-sub">{sub}</small>}
    {r === "void" ? <p>{WHY[s.why] ?? "이번 판은 기록하지 않아요"}</p> : <>
      <div className="voy-duel-final" role="img" aria-label={`크기 합 — 나 ${fmtCm(s.mine.sum)}, ${peer} ${fmtCm(s.theirs.sum)}`}>
        <div className={s.mine.sum > s.theirs.sum ? "is-hi" : ""}><small>나</small><b>{fmtCm(s.mine.sum)}</b></div>
        <div className={s.theirs.sum > s.mine.sum ? "is-hi" : ""}><small>{peer}</small><b>{fmtCm(s.theirs.sum)}</b></div>
        <i><u style={{ width: `${s.mine.sum + s.theirs.sum > 0 ? Math.min(92, Math.max(8, (s.mine.sum / (s.mine.sum + s.theirs.sum)) * 100)) : 50}%` }} /></i>
      </div>
      <table><caption className="sr-only">왼쪽이 나, 오른쪽이 {peer}</caption><tbody>
        <tr><td className={s.mine.n > s.theirs.n ? "is-hi" : ""}>{s.mine.n}마리</td><th scope="row">잡은 수</th><td className={s.theirs.n > s.mine.n ? "is-hi" : ""}>{s.theirs.n}마리</td></tr>
        {api.duel.play.on && <tr><td className={net > foeNet ? "is-hi" : ""}>{net}마리</td><th scope="row">뜰채로</th><td className={foeNet > net ? "is-hi" : ""}>{foeNet}마리</td></tr>}
        <tr><td>{best(s.mine.best)}</td><th scope="row">가장 큰</th><td>{best(s.theirs.best)}</td></tr>
      </tbody></table>
    </>}
    {r !== "void" && s.trust === false && <small className="voy-duel-rec">이번 판은 전적에 기록되지 않아요</small>}
    {recTotal > 0 && <small className="voy-duel-rec">이 기기 누적 전적 · {rec.w}승 {rec.l}패{rec.d ? ` ${rec.d}무` : ""}</small>}
    {rematchOk ? <div className="voy-row"><ActionButton onClick={api.reset}>닫기</ActionButton><ActionButton main onClick={() => onRematch(s.peer)}>다시 겨루기</ActionButton></div>
      : <ActionButton main wide onClick={api.reset}>닫기</ActionButton>}
  </div>;
}
