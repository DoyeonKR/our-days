"use client";

/* 바다 낚시 대결 화면(2026-12-18) — 위 점수판 · 가운데 나눔선 · 셈 · 결과 · 받은 신청 · 보낸 신청. 규칙은 lib/seaduel, 소켓은 lib/useSeaDuel.
 * 화면 왼쪽이 나, 오른쪽이 상대다(장면은 voyage3d/scene 의 setDuel 이 나눈다). */
import { useEffect, useRef } from "react";
import { ActionButton } from "@/components/AppButtons";
import { ASK_MS, DUEL_S } from "@/lib/seaduel";
import { duelFishName } from "@/lib/seaphrases";
import { fmtCm } from "@/lib/fishingworld";
import type { SeaDuelApi } from "@/lib/useSeaDuel";

const WHY: Record<string, string> = { left: "상대가 나갔어요 · 이번 판은 기록하지 않아요", quit: "대결을 그만뒀어요 · 이번 판은 기록하지 않아요", link: "상대와 연결되지 않았어요 · 이번 판은 기록하지 않아요" };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** busy — 내 판이 도는 중(던짐 · 기다림 · 입질 · 힘겨루기). 받은 신청을 화면 가운데가 아니라 위에 작게 띄운다 — 힘겨루기를 가렸다(2026-12-21) */
export default function SeaDuel({ api, nameOf, say, busy = false }: { api: SeaDuelApi; nameOf: (tag: string) => string; say: (text: string, big?: boolean) => void; busy?: boolean }) {
  const { duel } = api, s = duel.state, now = api.at, left = duel.left(now), sc = duel.score(), peer = "peer" in s ? nameOf(s.peer) : "";
  // 상대가 낚으면 한 줄 · 거절당하면 한 줄
  const seen = useRef({ id: "", n: 0 }), id = "id" in s ? s.id : "";
  useEffect(() => {
    // 대결마다 따로 센다 — 끝난 뒤 · 다음 대결에 지난 물고기를 다시 알리지 않는다
    if (seen.current.id !== id) seen.current = { id, n: 0 };
    const t = s.k === "play" || s.k === "end" ? duel.latest().theirs : null;
    if (t && t.i + 1 > seen.current.n) { seen.current.n = t.i + 1; say(`${peer} · ${duelFishName(t.family, t.species)} ${fmtCm(t.cm)}!`); }
    if (api.takeDeclined()) say("상대가 지금은 대결하지 않아요");
  });
  if (s.k === "idle") return null;

  if (s.k === "asking") return <div className="voy-duel-ask" role="status"><span>{peer}님에게 대결을 신청했어요</span><small>{Math.ceil(ASK_MS / 1000)}초 안에 답이 없으면 거둬요</small><ActionButton onClick={api.quit}>거두기</ActionButton></div>;
  if (s.k === "asked") return <div className={`voy-duel-invite ${busy ? "is-compact" : ""}`} role="alertdialog" aria-label="낚시 대결 신청">
    <strong>{peer}님이 낚시 대결을 신청했어요</strong>
    <p>{DUEL_S}초 동안 낚은 물고기 크기를 더해 겨뤄요. 화면이 반으로 나뉘어 서로의 낚시가 보여요. 하트는 걸지 않아요</p>
    <div className="voy-row"><ActionButton onClick={() => api.answer(false)}>다음에</ActionButton><ActionButton main onClick={() => api.answer(true)}>좋아요</ActionButton></div>
  </div>;
  if (s.k === "linking") return <div className="voy-duel-ask" role="status"><span>{peer}님과 연결하는 중…</span><ActionButton onClick={api.quit}>그만두기</ActionButton></div>;

  const board = <div className="voy-duel-board" aria-live="off">
    <div className="is-me"><small>나</small><strong>{fmtCm(sc.mine.sum)}</strong><span>{sc.mine.n}마리</span></div>
    <b className={left !== null && left >= 0 && left < 10 ? "is-hot" : ""}>{left === null ? "끝" : left < 0 ? "준비" : clock(left)}</b>
    <div className="is-you"><small>{peer}</small><strong>{fmtCm(sc.theirs.sum)}</strong><span>{sc.theirs.n}마리</span></div>
  </div>;
  if (s.k === "count" || s.k === "play" || s.k === "end") return <>
    {board}<i className="voy-duel-split" aria-hidden />
    {s.k === "count" && left !== null && <div className="voy-duel-count" key={Math.ceil(-left)} aria-live="assertive">{Math.ceil(-left) || "시작!"}</div>}
    {s.k === "play" && <button type="button" className="voy-duel-quit" onClick={async () => { api.quit(); }}>그만두기</button>}
    {s.k === "end" && <div className="voy-duel-count is-small" role="status">상대 점수를 기다리는 중…</div>}
  </>;

  // 끝 — 결과
  const r = s.result, title = r === "win" ? "이겼어요!" : r === "lose" ? "아쉽게 졌어요" : r === "draw" ? "비겼어요" : "대결이 멈췄어요";
  const best = (b: typeof sc.mine.best) => (b ? `${duelFishName(b.family, b.species)} ${fmtCm(b.cm)}` : "없음");
  return <>{board}<i className="voy-duel-split" aria-hidden />
    <div className={`voy-duel-result is-${r}`} role="dialog" aria-label="대결 결과">
      <strong>{title}</strong>
      {r === "void" ? <p>{WHY[s.why] ?? "이번 판은 기록하지 않아요"}</p> : <table><thead><tr><th /><th>나</th><th>{peer}</th></tr></thead><tbody>
        <tr><th>크기 합</th><td>{fmtCm(s.mine.sum)}</td><td>{fmtCm(s.theirs.sum)}</td></tr>
        <tr><th>마리</th><td>{s.mine.n}</td><td>{s.theirs.n}</td></tr>
        <tr><th>가장 큰</th><td>{best(s.mine.best)}</td><td>{best(s.theirs.best)}</td></tr>
      </tbody></table>}
      <ActionButton main wide onClick={api.reset}>닫기</ActionButton>
    </div>
  </>;
}
