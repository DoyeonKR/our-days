"use client";

/* 항해 일지(2026-12-27) — 오늘 바다에서 할 일 · 지금까지의 숫자 · 훈장 · 유물 · 배 꾸미기. 규칙은 lib/sealog 한 곳.
 * 2026-12-30(README 10.132) — 글 목록이던 것을 그림으로: 할 일은 바다 사진 카드, 훈장은 차오르는 고리, 유물은 건진 물건 그림(못 건진 것은 그림자), 깃발 · 물보라는 실제로 달릴 모양. */
import { useState, type CSSProperties } from "react";
import Icon from "@/components/Icon";
import type { IconName } from "@/lib/icons";
import { Coin } from "@/components/island/UiIcon";
import { asset } from "@/lib/base";
import { confirmDialog } from "@/lib/confirm";
import { haptic } from "@/lib/haptic";
import { gameNow } from "@/lib/islandsync";
import type { IslandState } from "@/lib/island";
import { kstDate } from "@/lib/kst";
import { PLACES } from "@/lib/voyage";
import type { useIslandAct } from "@/components/voyage/useIslandAct";
import { BADGES, DECOS, EVENT_COINS, EVENT_NAME, EVENT_NEAR, LIGHT_COINS, RELICS, SIDE_COINS, SIDE_R, SIDE_S, TRIAL_COINS, TRIAL_GATES, WRECKS_A_DAY, WRECK_COINS, badgeRows, buyDeco, claimBadge, decoFor, fmtMs, journalOf, nextSeaEvent, seaEventAt, seaLogOf, trialCourseOf, trialKey, wearDeco, wrecksTaken, type DecoItem, type JournalStat } from "@/lib/sealog";

type Act = ReturnType<typeof useIslandAct>["act"];
type Paid = { ok: true; state: IslandState; coins: number } | { ok: false; reason: string };
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
const clock = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(11, 16);
/** 훈장 가운데 그림 — 무엇을 하면 차는지 한눈에. 물결 · 닻 · 등대는 앱 아이콘에 없어 같은 굵기의 선으로 여기 그린다 */
const STAT_ICON: Readonly<Partial<Record<JournalStat, IconName>>> = { km: "compass", found: "search", rings: "target", relics: "star", stamps: "sparkles", trials: "clock" };
const STAT_LINE: Readonly<Partial<Record<JournalStat, string>>> = {
  combo: "M3 8c3-3 6-3 9 0s6 3 9 0M3 13c3-3 6-3 9 0s6 3 9 0M3 18c3-3 6-3 9 0s6 3 9 0",
  salv: "M12 7.5V21M8 11h8M4 13c0 5 4 8 8 8s8-3 8-8M4 13l-1.5 2.5M20 13l1.5 2.5M12 7.5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8",
  lit: "M9 21l1.2-11h3.6L15 21M7.5 21h9M10 10V6h4v4M9 6h6L12 3zM6.5 8H3M21 8h-3.5M9.7 15h4.6",
};
function Medal({ stat, p }: { stat: JournalStat; p: number }) {
  const icon = STAT_ICON[stat];
  return <span className="voy-medal" style={{ "--p": p } as CSSProperties}>{icon ? <Icon name={icon} /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={STAT_LINE[stat]} /></svg>}</span>;
}

function Pic({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(`/voyage/${src}.webp`)} alt="" loading="lazy" decoding="async" draggable={false} />;
}

/** 깃발 그림 — 바다의 배에 달리는 무늬(seaplay 의 flagTex)와 같은 자리 · 같은 색, 바람에 접힌 결만 더했다 */
function Flag({ d }: { d: DecoItem }) {
  const ink = hex(d.tint2 ?? d.tint), id = `voy-flag-${d.id}`;
  const star = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 9 : 22; return `${(48 + Math.cos(a) * r).toFixed(1)},${(33 + Math.sin(a) * r).toFixed(1)}`; }).join(" ");
  return (
    <svg viewBox="-7 -4 108 72" aria-hidden>
      <defs>
        <clipPath id={id}><path d="M0 3 Q24 -3 48 3 T96 3 V61 Q72 67 48 61 T0 61 Z" /></clipPath>
        <linearGradient id={`${id}-fold`}><stop offset="0" stopColor="#000" stopOpacity=".22" /><stop offset=".25" stopColor="#fff" stopOpacity=".2" /><stop offset=".5" stopColor="#000" stopOpacity=".16" /><stop offset=".75" stopColor="#fff" stopOpacity=".18" /><stop offset="1" stopColor="#000" stopOpacity=".14" /></linearGradient>
      </defs>
      <rect x="-6" y="-4" width="4" height="72" rx="2" fill="#d9c7a2" />
      <g clipPath={`url(#${id})`}>
        <rect y="-4" width="96" height="72" fill={hex(d.tint)} />
        {d.mark === "stripe" && [0, 1, 2].map((i) => <rect key={i} y={6 + 22 * i} width="96" height="9" fill={ink} />)}
        {d.mark === "heart" && <path d="M48 52 C14 30 28 6 48 22 C68 6 82 30 48 52" fill={ink} />}
        {d.mark === "star" && <polygon points={star} fill={ink} />}
        {d.mark === "sun" && <g stroke={ink} strokeWidth="5"><circle cx="48" cy="64" r="24" fill={ink} stroke="none" />{Array.from({ length: 7 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 6; return <line key={i} x1={48 + Math.cos(a) * 30} y1={64 + Math.sin(a) * 30} x2={48 + Math.cos(a) * 44} y2={64 + Math.sin(a) * 44} />; })}</g>}
        {d.mark === "skull" && <><path d="M22 46 L74 58 M74 46 L22 58" stroke={ink} strokeWidth="5" /><circle cx="48" cy="27" r="14" fill={ink} /><rect x="40" y="34" width="16" height="12" fill={ink} /><circle cx="42" cy="26" r="4" fill={hex(d.tint)} /><circle cx="54" cy="26" r="4" fill={hex(d.tint)} /></>}
        <rect y="-4" width="96" height="72" fill={`url(#${id}-fold)`} />
      </g>
    </svg>
  );
}

export default function SeaLog({ st, who, act, say, trial, onTrial, sideOn }: { st: IslandState; who: string; act: Act; say: (text: string, big?: boolean) => void; trial: number | null; onTrial: (course: number | null) => void; sideOn: boolean }) {
  const [now] = useState(() => gameNow()), [busy, setBusy] = useState(false);
  const today = kstDate(now), log = seaLogOf(st), j = journalOf(st), rows = badgeRows(st), deco = decoFor(st, who);
  const course = trialCourseOf(today), best = log.best[trialKey(course)], ev = seaEventAt(now), nx = nextSeaEvent(now), taken = wrecksTaken(log, today).length, paid = log.day === today;
  const ready = rows.filter((r) => r.done && !r.got), going = rows.filter((r) => !r.done).sort((a, b) => b.value / b.badge.goal - a.value / a.badge.goal).slice(0, 6), got = rows.filter((r) => r.got);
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
          <li className="is-wide">
            <span className="voy-log-pic"><Pic src="log/trial" /><em>{best ? `최고 ${fmtMs(best)}` : "첫 기록에 도전"}</em></span>
            <b>기록 코스 {course + 1}번</b><strong>{paid && log.trialPaid ? "오늘 받음" : <><Coin /> {TRIAL_COINS}</>}</strong>
            <small>빛기둥 {TRIAL_GATES}개를 차례로 지나요{best ? " · 내 최고 기록이 유령 배로 같이 달려요" : ""}</small>
            <button type="button" className={`voy-autobtn${trial === course ? " is-on" : ""}`} onClick={() => { haptic(16); onTrial(trial === course ? null : course); }}>{trial === course ? "코스 그만두기" : "코스 도전하기"}</button>
          </li>
          <li className={sideOn ? "" : "is-wide"}>
            <span className="voy-log-pic"><Pic src={`log/${(ev ?? nx).kind}`} /><em className={ev ? "is-now" : ""}>{ev ? "지금 나타났어요" : `${clock(nx.start)}에 와요`}</em></span>
            <b>{EVENT_NAME[(ev ?? nx).kind]}</b><strong>{paid && log.evPaid ? "오늘 받음" : <><Coin /> {EVENT_COINS}</>}</strong>
            <small>{(ev ?? nx).kind === "stars" ? "바다 어디서나 올려다보면 도장" : `${EVENT_NEAR}m 안까지 다가가면 도장`}</small>
          </li>
          <li>
            <span className="voy-log-pic"><Pic src="log/wreck" /><em>{taken}/{WRECKS_A_DAY}척</em></span>
            <b>난파선 인양</b><strong><Coin /> {WRECK_COINS[0]}~{WRECK_COINS[2]}</strong>
            <small>청록 빛기둥에 배를 세우고 줄을 감아요</small>
          </li>
          {sideOn && <li>
            <span className="voy-log-pic"><Pic src="log/side" /><em>{SIDE_S}초 함께</em></span>
            <b>나란히 달리기</b><strong>{paid && log.sidePaid ? "오늘 받음" : <><Coin /> {SIDE_COINS}</>}</strong>
            <small>다른 배와 {SIDE_R}m 안에서 나란히</small>
          </li>}
          <li>
            <span className="voy-log-pic"><Pic src="log/light" /><em>{j.lit}/{PLACES.length}곳</em></span>
            <b>등대 켜기</b><strong><Coin /> {LIGHT_COINS}</strong>
            <small>가 본 곳에 천천히 닿으면 켜요 · 둘이 같이 봐요</small>
          </li>
        </ul>
      </section>
      <section aria-label="지금까지">
        <h3>지금까지</h3>
        <dl className="voy-log-stats">{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section aria-label="훈장">
        <h3>훈장 <small>{got.length}/{BADGES.length}</small></h3>
        <ul className="voy-log-badges">
          {ready.map((r) => <li key={r.badge.id} className="is-ready"><Medal stat={r.badge.stat} p={1} /><b>{r.badge.label}</b><button type="button" className="tap aqua-btn is-on" disabled={busy} onClick={() => claim(r.badge.id, r.badge.label)}><Coin /> {r.badge.coins} 받기</button></li>)}
          {going.map((r) => <li key={r.badge.id}><Medal stat={r.badge.stat} p={r.value / r.badge.goal} /><b>{r.badge.label}</b><span>{r.value}/{r.badge.goal}</span><small><Coin /> {r.badge.coins}</small></li>)}
          {got.map((r) => <li key={r.badge.id} className="is-got"><Medal stat={r.badge.stat} p={1} /><b>{r.badge.label}</b></li>)}
        </ul>
      </section>
      <section aria-label="건진 유물">
        <h3>건진 유물 <small>{log.relics.length}/{RELICS.length}</small></h3>
        <ul className="voy-log-relics">{RELICS.map((r) => { const has = log.relics.includes(r.key); return <li key={r.key} className={`is-t${r.tier}${has ? " is-has" : ""}`}><Pic src={`relics/${r.key}`} /><b>{has ? r.name : "아직 못 건짐"}</b></li>; })}</ul>
      </section>
      <section aria-label="배 꾸미기">
        <h3>배 꾸미기 <small>내 배에만 달려요</small></h3>
        {(["flag", "wake"] as const).map((slot) => <div key={slot} className={`voy-log-deco is-${slot}`}><p>{slot === "flag" ? "깃발" : "물보라 색"}</p><ul>{DECOS.filter((d) => d.slot === slot).map((d) => { const own = deco.own.includes(d.id), on = deco[slot] === d.id; return (
          <li key={d.id} className={on ? "is-on" : ""}><span className="voy-log-pic">{slot === "flag" ? <Flag d={d} /> : <Pic src={`wake/${d.id.replace("wake_", "")}`} />}</span><b>{d.name}</b>{own ? <button type="button" className={`tap aqua-btn${on ? "" : " is-on"}`} disabled={busy} onClick={() => wear(d, !on)}>{on ? "떼기" : "달기"}</button> : <button type="button" className="tap aqua-btn" disabled={busy || st.coins < d.price} onClick={() => void buy(d)}><Coin /> {d.price.toLocaleString()}</button>}</li>); })}</ul></div>)}
        <p className="voy-note">능력치는 없어요. 되팔 수 없어요. 다른 사람 화면에는 아직 보이지 않아요.</p>
      </section>
    </div>
  );
}
