"use client";

/* 같이 타기 화면(2026-12-31) — 가까운 사람 칩 · 신청/받기 카드 · 탄 사람의 자리 판 · 같이 타는 동안의 칩과 카드.
 * 규칙은 lib/seacrew, 소식은 lib/useSeaCrew, 배에 앉은 모습은 voyage3d/others · scene 의 ride. */
import { useEffect, useState } from "react";
import { ActionButton } from "@/components/AppButtons";
import { ASK_MS, type CrewNote, type CrewState } from "@/lib/seacrew";
import { seaNow } from "@/lib/searoom";

/** 한 줄로 알릴 말 */
export const crewLine = (k: CrewNote["k"], n: string): string => ({
  no: `${n}님이 다음에 타자고 해요`, busy: `${n}님은 지금 태울 수 없어요`, late: `${n}님이 대답이 없어요`, off: `${n}님이 내렸어요`, lost: `${n}님과 연결이 끊겨 따로 가요`,
  helm: "이제 내가 키를 잡아요", rider: `${n}님이 키를 잡았어요 · 대포와 낚시는 내가 맡아요`, aboard: `${n}님 배에 탔어요 · 대포와 낚시를 맡아요`, guest: `${n}님이 내 배에 탔어요`, wish: `${n}님이 여기서 낚시하재요`,
}[k]);

/** 신청하는 중 · 신청받은 카드 */
export default function SeaCrewCard({ state, nameOf, answer, leave, compact }: { state: CrewState; nameOf: (t: string) => string; answer: (yes: boolean) => void; leave: () => void; compact: boolean }) {
  const at = state.k === "asking" || state.k === "asked" ? state.at : 0, [now, setNow] = useState(0);
  useEffect(() => { if (!at) return; const id = window.setInterval(() => setNow(seaNow()), 250); return () => window.clearInterval(id); }, [at]);
  if (state.k !== "asking" && state.k !== "asked") return null;
  const left = Math.max(0, Math.min(ASK_MS, ASK_MS - Math.max(0, now - at))), sec = Math.max(1, Math.ceil(left / 1000)), bar = <i className="voy-duel-timer" aria-hidden><b style={{ width: `${(left / ASK_MS) * 100}%` }} /></i>;
  if (state.k === "asking") return <div className="voy-duel-ask" role="status"><span>{nameOf(state.to)}님에게 물어보는 중…</span><small>{sec}초</small><ActionButton onClick={leave}>그만두기</ActionButton>{bar}</div>;
  return <div className={`voy-duel-invite ${compact ? "is-compact" : ""}`} role="alertdialog" aria-label="같이 타기 신청">
    <div className="voy-duel-inv-head"><strong>{nameOf(state.from)}님이 내 배에 타고 싶어 해요</strong><em>{sec}초</em></div>
    <p>한 사람은 키를 잡고, 한 사람은 대포와 낚시를 맡아요. 언제든 내릴 수 있어요</p>
    <div className="voy-row"><ActionButton onClick={() => answer(false)}>다음에</ActionButton><ActionButton main onClick={() => answer(true)}>태우기</ActionButton></div>{bar}
  </div>;
}

/** 키를 안 잡은 사람의 자리 — 조이스틱이 있던 곳 */
export function CrewSeat({ name, own, fishHere, onHelm, onLeave, onWish }: { name: string; /** 내 배인가 — 키는 배 주인만 돌려받는다 */ own: boolean; fishHere: boolean; onHelm: () => void; onLeave: () => void; onWish: () => void }) {
  return <div className="voy-seat"><p><b>{name}</b>님이 몰고 있어요</p>{fishHere && <ActionButton main onClick={onWish}>여기서 낚시</ActionButton>}{own && <ActionButton onClick={onHelm}>키 돌려받기</ActionButton>}<ActionButton onClick={onLeave}>내리기</ActionButton></div>;
}

/** 같이 타는 동안 위 칩을 누르면 */
export function CrewSheet({ name, own, drive, helm, leave, close }: { name: string; own: boolean; drive: boolean; helm: () => void; leave: () => void; close: () => void }) {
  return <div className="voy-duel-invite voy-crew-sheet" role="dialog" aria-label="같이 타는 중">
    <div className="voy-duel-inv-head"><strong>{name}님과 같이 타는 중</strong></div>
    <p>{own ? "내 배" : `${name}님 배`} · {drive ? "내가 키를 잡았어요. 대포와 낚시는 상대가 맡아요" : "상대가 키를 잡았어요. 대포와 낚시는 내가 맡아요"}</p>
    <div className="voy-row"><ActionButton onClick={() => { leave(); close(); }}>{own ? "내려 주기" : "내리기"}</ActionButton>{(drive || own) && <ActionButton main onClick={() => { helm(); close(); }}>{drive ? "키 넘기기" : "키 돌려받기"}</ActionButton>}</div>
    <ActionButton wide onClick={close}>계속 가기</ActionButton>
  </div>;
}

/** 끌려가는 대물 — 무엇을 해야 하는지와 지금까지 피한 수 · 부딪힌 수. 판이 끝나면 사라진다 */
export function TowStrip({ steer, line, hits, slips }: { steer: boolean; /** 낚는 화면 — 다이얼 · 줄을 안 가리게 한 줄로 */ line: boolean; hits: number; slips: number }) {
  return <div className={`voy-tow ${line ? "is-line" : ""}`} role="status"><b>{steer ? "바위를 피해요" : "릴을 감아요"}</b><span>{steer ? "대물이 배를 끌고 있어요" : "짝이 바위를 피하고 있어요"}</span><em>피함 {slips} · 부딪힘 {hits}</em></div>;
}
