"use client";

/* 낚시 가게(2026-12-17) [사용자: "추천 순서대로 다 진행하고 배포까지 해줘"] — 옛 낚시 화면이 닫히며 들어갈 길이 없어진 것들의 새 자리.
 * 장비(능력치 · 낚싯대 · 뜰채 · 강화 · 꾸미기 · 미끼 만들기) · 목표(의뢰 · 오늘 · 원정 · 낚시 목표 · 주인) · 수집(대회 · 기록 · 편지 · 보물 · 숙련도) · 랭킹.
 * 칸은 전부 옛 낚시의 것을 그대로 쓴다(규칙 · 값이 갈라지지 않게). 바다 여행은 찌낚시 하나라 여기서 효과가 없는 것(봉돌 · 낚싯대 색)과 심해 릴은 팔지 않는다 — 이미 산 릴은 힘겨루기 감기에 든다(voyageround.reelBoost, 장비 탭에 보인다).
 * 저장은 부르는 쪽의 act(줄 서기 · 저장 표식)로만, 저장이 끝날 때까지 단추를 잠근다 — 두 번 눌러 두 단계가 사지지 않게. */
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FishTabProps } from "@/components/FishCollect";
import FishCollect from "@/components/FishCollect";
import FishCraft from "@/components/FishCraft";
import FishLooks from "@/components/FishLooks";
import FishRank from "@/components/FishRank";
import { FishAbility, FishGear, FishStats } from "@/components/FishingPanels";
import { GameHead } from "@/components/GameHead";
import { sendPoke } from "@/lib/couple";
import { REELS, buyBait, buyNet, buyRod, claimFishGoal, expedFor, fishingOf, reelOf, spendPoint, type FishResult, type GearResult } from "@/lib/fishing";
import { reelBoost } from "@/lib/voyageround";
import { claimableGoals } from "@/lib/fishinggoals";
import { todayRequests } from "@/lib/fishrequest";
import { gearStats } from "@/lib/fishlooks";
import { gameNow } from "@/lib/islandsync";
import { kstDate } from "@/lib/kst";
import { sendPokePush } from "@/lib/push";
import type { IslandState } from "@/lib/island";
import { useBackClose } from "@/lib/useBackClose";
import { useDialogFocus } from "@/lib/useDialogFocus";

export type TackleTab = "gear" | "goal" | "more" | "rank";
const TABS: readonly (readonly [TackleTab, string])[] = [["gear", "장비"], ["goal", "목표"], ["more", "수집"], ["rank", "랭킹"]];
type Act = (make: (st: IslandState) => FishResult | GearResult) => Promise<(FishResult | GearResult) | null>;

export default function Tackle({ st, who, coupleId, myName, act, note, onClose, first = "gear" }: { st: IslandState; who: string; coupleId: string | null; myName: string; act: Act; /** 저장이 안 된 까닭 · 알림 한 줄 */ note: string | null; onClose: () => void; first?: TackleTab }) {
  const [tab, setTab] = useState<TackleTab>(first), [busy, setBusy] = useState(false), [cheered, setCheered] = useState(false), [msg, setMsg] = useState<string | null>(null);
  const [now, setNow] = useState(() => gameNow()), today = kstDate(now);
  useBackClose(onClose);
  const box = useDialogFocus(true, onClose);
  const lock = useRef(false); // 다시 그려지기 전의 두 번째 누르기까지 막는다(state 만 보면 그 사이 두 단계가 사졌다)
  const save = useCallback(async (make: (s: IslandState) => FishResult | GearResult) => {
    if (lock.current) return null;
    lock.current = true; setBusy(true); setMsg(null);
    try { return await act(make); } finally { lock.current = false; setBusy(false); setNow(gameNow()); }
  }, [act]);
  const fs = fishingOf(st), eff = gearStats(st, fs, now), couple = !!coupleId, exped = expedFor(fs, today, couple), goals = claimableGoals(fs, today);
  const props: FishTabProps = { st, fs, who, couple, busy, today, now, myName, act: save, noDeep: true };
  const cheer = async () => {
    if (!coupleId || cheered) return;
    const text = `이번 주 낚시 원정 같이 가자! 지금 ${exped.count}/${exped.need.count}마리야`;
    setCheered(true);
    try { await sendPoke(coupleId, "custom", text); sendPokePush(coupleId, text); setMsg("쿡! 원정 응원을 보냈어요"); }
    catch (e) { setCheered(false); setMsg(e instanceof Error ? e.message : "보내지 못했어요"); }
  };
  const ability = <FishAbility fs={fs} eff={eff} busy={busy} onSpend={(k) => void save((s) => spendPoint(s, k))} />;
  const line = msg ?? note;
  return createPortal(
    <div ref={box} tabIndex={-1} className="aqua-shell fish-shell voy-tackle fixed inset-0 z-[92] overflow-y-auto" role="dialog" aria-modal aria-label="낚시 가게">
      <GameHead title="낚시 가게" coins={st.coins} onClose={onClose} />
      <div className="mx-auto w-full max-w-md px-4">
        <div className="aqua-tabs" role="tablist" aria-label="낚시 가게">
          {TABS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={`tap ${tab === k ? "is-on" : ""}`} onClick={() => { setTab(k); setMsg(null); }}>{label}{k === "gear" && fs.points > 0 ? ` (+${fs.points})` : ""}{k === "goal" && goals > 0 ? ` (${goals})` : ""}</button>)}
        </div>
        {line && <p className="aqua-msg" role="status">{line}</p>}
        {tab === "gear" && <>
          {fs.points > 0 && ability}
          <FishGear fs={fs} coins={st.coins} busy={busy} today={today} onBuyRod={() => void save(buyRod)} onBuyNet={() => void save(buyNet)} onBuyBait={(key) => void save((s) => buyBait(s, key, kstDate(gameNow())))} />
          {reelOf(st) > 0 && <p className="aqua-note">릴 {reelOf(st)}단계({REELS[reelOf(st)].name}) · 감기 +{Math.round(reelBoost(reelOf(st)) * 100)}% — 예전 심해 낚시에서 산 릴이 힘겨루기에 그대로 들어요. 바다 여행 가게에선 팔지 않아요</p>}
          {fs.points <= 0 && ability}
          <FishLooks {...props} kinds={["bobber", "line"]} />
          <FishCraft {...props} />
        </>}
        {tab === "goal" && <FishStats fs={fs} busy={busy} today={today} who={who} exped={exped} couple={couple} cheered={cheered} requests={todayRequests(st, today)} onCheer={() => void cheer()} onClaim={(id) => void save((s) => claimFishGoal(s, id, kstDate(gameNow())))} />}
        {tab === "more" && <FishCollect {...props} />}
        {tab === "rank" && <FishRank myName={myName} onContest={() => setTab("more")} />}
      </div>
    </div>,
    document.body,
  );
}
