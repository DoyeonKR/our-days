"use client";

/* 항해 일지(2026-12-27) — 오늘 바다에서 할 일 · 지금까지의 숫자 · 훈장 · 유물 · 배 꾸미기. 규칙은 lib/sealog 한 곳. */
import { useState } from "react";
import { Coin } from "@/components/island/UiIcon";
import { confirmDialog } from "@/lib/confirm";
import { haptic } from "@/lib/haptic";
import { gameNow } from "@/lib/islandsync";
import type { IslandState } from "@/lib/island";
import { kstDate } from "@/lib/kst";
import { PLACES } from "@/lib/voyage";
import type { useIslandAct } from "@/components/voyage/useIslandAct";
import { BADGES, DECOS, EVENT_COINS, EVENT_NAME, EVENT_NEAR, LIGHT_COINS, RELICS, SIDE_COINS, SIDE_R, SIDE_S, TRIAL_COINS, TRIAL_GATES, WRECKS_A_DAY, WRECK_COINS, badgeRows, buyDeco, claimBadge, decoFor, fmtMs, journalOf, nextSeaEvent, seaEventAt, seaLogOf, trialCourseOf, trialKey, wearDeco, wrecksTaken, type DecoItem } from "@/lib/sealog";

type Act = ReturnType<typeof useIslandAct>["act"];
type Paid = { ok: true; state: IslandState; coins: number } | { ok: false; reason: string };
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const clock = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(11, 16);
const swatch = (d: DecoItem) => (d.tint2 === undefined ? hex(d.tint) : `linear-gradient(135deg, ${hex(d.tint)} 0 50%, ${hex(d.tint2)} 50% 100%)`);

export default function SeaLog({ st, who, act, say, trial, onTrial, sideOn }: { st: IslandState; who: string; act: Act; say: (text: string, big?: boolean) => void; trial: number | null; onTrial: (course: number | null) => void; sideOn: boolean }) {
  const [now] = useState(() => gameNow()), [busy, setBusy] = useState(false);
  const today = kstDate(now), log = seaLogOf(st), j = journalOf(st), rows = badgeRows(st), deco = decoFor(st, who);
  const course = trialCourseOf(today), best = log.best[trialKey(course)], ev = seaEventAt(now), nx = nextSeaEvent(now), taken = wrecksTaken(log, today).length, paid = log.day === today;
  const ready = rows.filter((r) => r.done && !r.got), going = rows.filter((r) => !r.done).sort((a, b) => b.value / b.badge.goal - a.value / a.badge.goal).slice(0, 5), got = rows.filter((r) => r.got).length;
  const run = (make: (x: IslandState) => Paid, done: (r: Paid) => void) => { if (busy) return; setBusy(true); void act(make).then((r) => { setBusy(false); if (r) done(r); }); };
  const claim = (id: string, label: string) => run((x) => claimBadge(x, id), (r) => { if (r.ok) { haptic([20, 30, 60]); say(`훈장 '${label}' · 하트 ${r.coins}`, true); } else say(r.reason); });
  const buy = async (d: DecoItem) => { if (!(await confirmDialog({ message: `${d.name} 살까요?`, detail: `하트 ${d.price.toLocaleString()}개를 써요. 사면 바로 달아요. 되팔 수 없어요.`, confirmText: "사기" }))) return; run((x) => buyDeco(x, who, d.id), (r) => { if (r.ok) { haptic([20, 30, 60]); say(`${d.name}${d.slot === "flag" ? " 깃발을 달았어요" : " 물보라로 바꿨어요"}`, true); } else say(r.reason); }); };
  const wear = (d: DecoItem, on: boolean) => run((x) => wearDeco(x, who, d.slot, on ? d.id : null), (r) => { if (!r.ok) say(r.reason); else haptic(12); });
  const stats: [string, string][] = [["항해", `${j.km.toFixed(1)}km`], ["찾은 곳", `${j.found}/${PLACES.length - 1}`], ["물길 최고", `${j.combo}번`], ["지난 고리", `${j.rings}개`], ["건진 난파선", `${j.salv}척`], ["유물", `${j.relics}/${RELICS.length}`], ["켠 등대", `${j.lit}/${PLACES.length}`], ["이벤트 도장", `${j.stamps}/3`]];
  return (
    <div className="voy-log">
      <section aria-label="오늘 바다에서">
        <h3>오늘 바다에서</h3>
        <ul className="voy-log-today">
          <li><b>난파선 인양</b><span>{taken}/{WRECKS_A_DAY}</span><small>청록 빛기둥 아래 부표에 배를 세우고 줄을 감아요 · 한 척에 하트 {WRECK_COINS[0]}~{WRECK_COINS[2]}</small></li>
          <li><b>깜짝 이벤트</b><span>{ev ? `지금 ${EVENT_NAME[ev.kind]}` : `${clock(nx.start)} ${EVENT_NAME[nx.kind]}`}</span><small>유령선 · 고래 떼는 {EVENT_NEAR}m 안에서, 별똥별은 바다 어디서나 도장 · 하루 한 번 하트 {EVENT_COINS}{paid && log.evPaid ? " (오늘 받음)" : ""}</small></li>
          <li><b>기록 코스</b><span>{best ? `최고 ${fmtMs(best)}` : "기록 없음"}</span><small>오늘은 {course + 1}번 코스 · 문 {TRIAL_GATES}개를 차례로 · 끝까지 달리면 하루 한 번 하트 {TRIAL_COINS}{paid && log.trialPaid ? " (오늘 받음)" : ""} · 내 최고 기록이 유령 배로 같이 달려요</small>
            <button type="button" className={`voy-autobtn${trial === course ? " is-on" : ""}`} onClick={() => { haptic(16); onTrial(trial === course ? null : course); }}>{trial === course ? "코스 그만두기" : "코스 도전하기"}</button></li>
          {sideOn && <li><b>나란히 달리기</b><span>{paid && log.sidePaid ? "오늘 받음" : `하트 ${SIDE_COINS}`}</span><small>다른 배와 {SIDE_R}m 안에서 {SIDE_S}초 함께 달리면 하루 한 번</small></li>}
          <li><b>등대 켜기</b><span>{j.lit}/{PLACES.length}</span><small>가 본 곳에 닿아 속도를 줄이면 등대를 켤 수 있어요 · 하나에 하트 {LIGHT_COINS}(한 번만) · 켠 등대는 둘이 같이 봐요</small></li>
        </ul>
      </section>
      <section aria-label="지금까지">
        <h3>지금까지</h3>
        <dl className="voy-log-stats">{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section aria-label="훈장">
        <h3>훈장 <small>{got}/{BADGES.length}</small></h3>
        <ul className="voy-log-badges">
          {ready.map((r) => <li key={r.badge.id} className="is-ready"><b>{r.badge.label}</b><button type="button" className="tap aqua-btn is-on" disabled={busy} onClick={() => claim(r.badge.id, r.badge.label)}><Coin /> {r.badge.coins} 받기</button></li>)}
          {going.map((r) => <li key={r.badge.id}><b>{r.badge.label}</b><span>{r.value}/{r.badge.goal} · 하트 {r.badge.coins}</span><i><u style={{ transform: `scaleX(${Math.min(1, r.value / r.badge.goal)})` }} /></i></li>)}
          {!ready.length && !going.length && <li><b>훈장을 모두 받았어요</b></li>}
        </ul>
      </section>
      <section aria-label="건진 유물">
        <h3>건진 유물 <small>{log.relics.length}/{RELICS.length}</small></h3>
        <ul className="voy-log-relics">{RELICS.map((r) => { const has = log.relics.includes(r.key); return <li key={r.key} className={`is-t${r.tier}${has ? " is-has" : ""}`}>{has ? r.name : "?"}</li>; })}</ul>
      </section>
      <section aria-label="배 꾸미기">
        <h3>배 꾸미기 <small>내 배에만 달려요</small></h3>
        {(["flag", "wake"] as const).map((slot) => <div key={slot} className="voy-log-deco"><p>{slot === "flag" ? "깃발" : "물보라 색"}</p><ul>{DECOS.filter((d) => d.slot === slot).map((d) => { const own = deco.own.includes(d.id), on = deco[slot] === d.id; return (
          <li key={d.id} className={on ? "is-on" : ""}><i style={{ background: swatch(d) }} aria-hidden /><b>{d.name}</b>{own ? <button type="button" className={`tap aqua-btn${on ? "" : " is-on"}`} disabled={busy} onClick={() => wear(d, !on)}>{on ? "떼기" : "달기"}</button> : <button type="button" className="tap aqua-btn" disabled={busy || st.coins < d.price} onClick={() => void buy(d)}><Coin /> {d.price.toLocaleString()}</button>}</li>); })}</ul></div>)}
        <p className="voy-note">능력치는 없어요. 되팔 수 없어요. 다른 사람 화면에는 아직 보이지 않아요.</p>
      </section>
    </div>
  );
}
