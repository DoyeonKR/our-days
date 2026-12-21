"use client";

/* 바다 위 함께 끌어올리기(2026-12-17) — 규칙(lib/fishcoop) · 소켓(lib/usefishcoop)은 옛 낚시 화면과 같은 것이고 채널도 같다(한 사람이 옛 화면이어도 만난다).
 * 여기는 바다 여행의 판에 맞춰 언제 부르고 · 언제 접고 · 보너스를 언제까지 쥐는지만 정한다.
 *  · 배 위에서는 빨리 감겨 상대의 결과가 대개 건진 뒤에 온다 — 그래서 건졌다고 접지 않고, 담기 · 팔기를 누르거나 놓쳤을 때 접는다.
 *  · 담기를 누르면 협동을 접으므로 보너스는 이 판 동안 kept 로 쥔다(저장이 실패해 다시 눌러도 남게).
 *  · 저장은 낚는 사람 화면만 한다. 이 파일은 아무것도 저장하지 않는다. */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { coopBonus, coopRoundId, wantHelp } from "@/lib/fishcoop";
import { useFishCoop } from "@/lib/usefishcoop";
import { seaNow } from "@/lib/searoom";

const REST_MS = 180_000;
/** 부르기는 1분에 한 번(2026-12-21 [사용자 선택: "1분 쉬고 · 도우면 경험치"]) — 판마다 불러 상대 항해가 1분에도 몇 번씩 끊겼다. 시계는 seaNow(폰 시계를 뒤로 돌려도 앞으로만) */
export const ASK_GAP_MS = 60_000;
const LINE = { accepted: "상대가 뜰채를 들고 왔어요!", helped: "상대가 뜰채로 받쳤어요!", missed: "상대가 놓쳤어요 · 혼자 힘으로 담아요", fallback: "상대가 오지 못했어요", partnerLeft: "상대가 바다를 떠났어요", partnerDone: "상대가 먼저 끝냈어요" } as const;

export function useCoop({ coupleId, who, ready, rootRef, say }: { coupleId: string | null; who: string; /** 부탁을 받을 수 있다 — 내 판이 안 돌고 덮는 창이 없다 */ ready: boolean; rootRef: RefObject<HTMLElement | null>; say: (t: string, big?: boolean) => void }) {
  const [rest, setRest] = useState(false), link = useFishCoop({ coupleId, me: who, ready: ready && !rest, rootRef }), { coop, note, partner, stateRef, partnerRef, close, ask: send } = link;
  const asked = useRef<string | null>(null), lastAsk = useRef(-Infinity), [round, setRound] = useState<string | null>(null), [kept, setKept] = useState(false), met = useRef(false);
  /** 힘겨루기 끝자락이면 한 판에 한 번 부른다 — 꽝 · 유리병도 거르지 않는다(거르면 안 부르는 것만으로 정체가 드러난다) */
  const ask = useCallback((dist: number) => {
    if (!wantHelp({ linked: partnerRef.current.present, partnerReady: partnerRef.current.ready, method: "float", boss: false, dist, coop: stateRef.current, asked: asked.current !== null })) return;
    if (seaNow() - lastAsk.current < ASK_GAP_MS) return; lastAsk.current = seaNow();
    const id = coopRoundId(who, Date.now(), Math.random()); asked.current = id; setRound(id); send(id); say("도와줘! 상대를 불렀어요");
  }, [who, send, say, partnerRef, stateRef]);
  const lost = useCallback(() => { if (asked.current) close("lost"); }, [close]);
  /** 새 판 — 묵은 번호 · 보너스를 비운다 */
  const clear = useCallback(() => { if (asked.current) close("done"); asked.current = null; setRound(null); setKept(false); }, [close]);
  const helped = kept || coopBonus(coop, round);
  /** 담기 · 팔기를 눌렀다 */
  const keep = () => { setKept(helped); if (asked.current) close("done"); };
  useEffect(() => { if (note) say(LINE[note.note], note.note === "helped"); }, [note, say]);
  useEffect(() => { if (!partner.present || met.current) return; met.current = true; say("상대도 바다에 나와 있어요 · 대물은 함께 끌어올려요", true); }, [partner.present, say]);
  const mine = !!round && coop.k !== "idle" && coop.round === round, waiting = mine && (coop.k === "askSent" || coop.k === "helping"), helping = coop.k === "prompt" || ((coop.k === "helping" || coop.k === "result") && coop.role === "helper");
  /** 배 위에 선 상대의 몸짓 */
  const act: "reach" | "cheer" | "miss" | null = helped ? "cheer" : mine && coop.k === "helping" ? "reach" : mine && coop.k === "result" ? "miss" : null;
  /** 괜찮아요 — 상대가 낚을 때마다 창이 떠서 내 항해가 끊기지 않게 3분은 다시 묻지 않는다 */
  const decline = () => { link.decline(); setRest(true); say("3분 동안은 묻지 않을게요"); };
  useEffect(() => { if (!rest) return; const id = window.setTimeout(() => setRest(false), REST_MS); return () => window.clearTimeout(id); }, [rest]);
  return { ...link, decline, ask, lost, clear, keep, helped, waiting, helping, act };
}
