"use client";

/* 우리 수조 › 넓히기(2026-12-30 새로 짬, README 10.132) — 글자 단추 네 줄뿐이라 무엇이 달라지는지 안 보였다.
 * 위: 지금 수조 → 다음 수조를 그림으로 나란히 · 늘어나는 칸은 막대로 · 열한 단계는 작은 그림(누르면 미리 견줘 본다).
 * 아래: 옆 · 앞뒤 · 아래로 늘리기를 유리 상자 그림으로(파랑 = 지금, 노랑 = 늘어날 몫 — 비율은 world.ts 의 실제 배율).
 * 값 · 조건 · 저장은 lib/aquarium 과 부모(act) 그대로다. 여기는 그리기뿐이다. */
import { useState } from "react";
import { ActionButton } from "@/components/AppButtons";
import Icon from "@/components/Icon";
import { Coin } from "@/components/island/UiIcon";
import { DEEP_STEPS, SINK_STEPS, TANKS, WIDE_STEPS, fishCount, tankOf, type AquaState, type TankGateCheck } from "@/lib/aquarium";
import { tankSize } from "@/lib/aqua3d/tiers";
import { deepScale, sinkScale, wideScale } from "@/lib/aqua3d/world";
import { asset } from "@/lib/base";

type Way = "wide" | "deep" | "sink";
type Box = { w: number; h: number; d: number };
const WAYS: readonly { key: Way; name: string; act: string; end: string }[] = [
  { key: "wide", name: "옆으로", act: "옆으로 늘리기", end: "어항을 옆으로 끝까지 늘렸어요" },
  { key: "deep", name: "앞뒤로", act: "앞뒤로 늘리기", end: "어항을 앞뒤로 끝까지 늘렸어요" },
  { key: "sink", name: "아래로", act: "아래로 깊게", end: "어항을 끝까지 깊게 했어요" },
];
const boxOf = (wide: number, deep: number, sink: number): Box => ({ w: 1.5 * wideScale(wide), h: sinkScale(sink), d: deepScale(deep) });

/** 유리 상자 하나 — 앞면 · 윗면 · 옆면. 앞면 왼쪽 위가 (0, 0), 깊이는 오른쪽 위로 간다 */
function GlassBox({ b, k, className }: { b: Box; k: number; className: string }) {
  const w = b.w * k, h = b.h * k, x = b.d * 0.44 * k, y = b.d * 0.3 * k;
  return (
    <g className={className}>
      <path d={`M0 0H${w}V${h}H0Z`} /><path d={`M0 0L${x} ${-y}H${w + x}L${w} 0Z`} /><path d={`M${w} 0L${w + x} ${-y}V${h - y}L${w} ${h}Z`} />
    </g>
  );
}

function GrowBox({ now, next }: { now: Box; next: Box | null }) {
  const big = next ?? now, W = big.w + big.d * 0.44, H = big.h + big.d * 0.3, k = Math.min(108 / W, 72 / H);
  return (
    <svg viewBox="0 0 116 80" className="grow-box" aria-hidden focusable="false">
      <g transform={`translate(${(116 - W * k) / 2} ${(80 - H * k) / 2 + big.d * 0.3 * k})`}>
        {next && <GlassBox b={next} k={k} className="is-next" />}<GlassBox b={now} k={k} className="is-now" />
      </g>
    </svg>
  );
}

function TankPic({ tier }: { tier: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(`/aqua/tank/sm/tank_${tier}.webp`)} alt="" width={320} height={320} loading="lazy" decoding="async" draggable={false} />;
}

export function GrowTab({ a, fx, gate, coins, busy, onTank, onWay }: {
  a: AquaState; fx: { beauty: number; beautyGrow: number; comboGrow: number; hungerHours: number; waterHours: number };
  /** 바로 다음 단계의 조건 */
  gate: TankGateCheck; coins: number; busy: boolean; onTank: () => void; onWay: (way: Way) => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const tier = a.tank, last = tier >= TANKS.length, at = pick != null && pick > tier && pick <= TANKS.length ? pick : last ? tier : tier + 1;
  const cap = (t: number) => tankOf({ ...a, tank: t }), now = cap(tier), view = cap(at), top = tankOf({ ...a, tank: TANKS.length, wide: WIDE_STEPS.length, deepen: DEEP_STEPS.length, sink: SINK_STEPS.length });
  const bars = [
    { label: "물고기", a: now.fish, z: view.fish, top: top.fish, unit: "마리" }, { label: "악세사리", a: now.decor, z: view.decor, top: top.decor, unit: "개" },
    { label: "수조 크기", a: tankSize(tier), z: tankSize(at), top: tankSize(TANKS.length), unit: "배" },
  ];
  const steps = { wide: a.wide ?? 0, deep: a.deepen ?? 0, sink: a.sink ?? 0 }, lists = { wide: WIDE_STEPS, deep: DEEP_STEPS, sink: SINK_STEPS };
  const box = boxOf(steps.wide, steps.deep, steps.sink), price = TANKS[at - 1].price;
  return (
    <>
      <section className="aqua-card gear-card mt-3">
        <header><strong>수조 <span className="fish-step">{tier}/{TANKS.length}단계</span></strong><small>지금 물고기 {fishCount(a)}마리 · 악세사리 {a.placed.length}개</small></header>
        <div className={`gear-show ${last ? "is-top" : ""}`}>
          <div className="gear-item"><span className="gear-pic grow-pic"><TankPic tier={tier} /></span><small>지금 수조</small><strong>{TANKS[tier - 1].name}</strong></div>
          {!last && <>
            <span className="gear-to" aria-hidden><Icon name="chevronRight" /></span>
            <div className="gear-item is-next"><span className="gear-pic grow-pic"><TankPic tier={at} /></span><small>{at === tier + 1 ? "다음 단계" : `${at - tier}단계 뒤`}</small><strong>{TANKS[at - 1].name}</strong></div>
          </>}
        </div>
        <ul className="gear-bars">
          {bars.map((b) => (
            <li key={b.label}><span>{b.label}</span><i aria-hidden><b style={{ width: `${b.z / b.top * 100}%` }} /><em style={{ width: `${b.a / b.top * 100}%` }} /></i><span>{b.a}{b.z !== b.a && <> → <strong>{b.z}</strong></>}{b.unit}</span></li>
          ))}
        </ul>
        {at === tier + 1 && gate.items.length > 0 && (
          <div className={`aqua-gate ${gate.ok ? "is-ok" : ""}`}>
            <strong>{gate.ok ? "조건을 다 채웠어요" : "이 기록이 있어야 열려요"}</strong>
            <ul>
              {gate.items.map((x) => (
                <li key={x.label} className={x.have >= x.need ? "is-done" : ""}>
                  <span>{x.label}</span>
                  <i aria-hidden><b style={{ width: `${Math.min(1, x.have / x.need) * 100}%` }} /></i>
                  <small>{Math.min(x.have, x.need).toLocaleString()}/{x.need.toLocaleString()}</small>
                </li>
              ))}
            </ul>
          </div>
        )}
        {last ? <p className="gear-done">가장 큰 수조예요</p>
          : at > tier + 1 ? <ActionButton wide onClick={() => setPick(null)}>앞 단계부터 넓혀요 · 돌아가기</ActionButton>
          : <ActionButton main wide disabled={busy || coins < price || !gate.ok} onClick={onTank}>
              {!gate.ok ? "기록이 더 필요해요" : coins < price ? "하트가 모자라요" : "수조 넓히기"} <span className="aqua-price"><Coin /> {price.toLocaleString()}</span>
            </ActionButton>}
        <ol className="gear-steps grow-steps">
          {TANKS.map((x, i) => { const n = i + 1; return (
            <li key={x.name}>
              <button type="button" className={`tap ${n < tier ? "is-past" : n === tier ? "is-now" : n === at ? "is-pick" : ""}`} aria-pressed={n === at} disabled={n <= tier} onClick={() => setPick(n > tier + 1 ? n : null)}
                aria-label={`${n}단계 ${x.name} · 물고기 ${cap(n).fish}마리 · ${n < tier ? "지나옴" : n === tier ? "지금 수조" : `${x.price.toLocaleString()} 하트`}`}>
                <TankPic tier={n} />
              </button>
            </li>
          ); })}
        </ol>
      </section>
      <section className="aqua-card">
        <header><strong>한 방향으로 늘리기</strong><small>단계와 따로 사요</small></header>
        <ul className="grow-ways">
          {WAYS.map((v) => { const n = steps[v.key], list = lists[v.key], next = list[n], up = { ...steps, [v.key]: n + 1 }; return (
            <li key={v.key}>
              <GrowBox now={box} next={next ? boxOf(up.wide, up.deep, up.sink) : null} />
              <strong>{v.name}</strong>
              <span className="grow-dots" role="img" aria-label={`${list.length}번 중 ${n}번 늘렸어요`}>{list.map((_, i) => <i key={i} className={i < n ? "is-on" : ""} />)}</span>
              {next ? <>
                <small>물고기 +{next.fish}<br />악세사리 +{next.decor}</small>
                <ActionButton disabled={busy || coins < next.price} onClick={() => onWay(v.key)} aria-label={`${v.act} ${n + 1}/${list.length} · 물고기 +${next.fish} · 악세사리 +${next.decor} · ${next.price.toLocaleString()} 하트`}><Coin /> {next.price.toLocaleString()}</ActionButton>
              </> : <small>{v.end}</small>}
            </li>
          ); })}
        </ul>
        <p className="aqua-note">아름다움 {fx.beauty}{fx.beautyGrow > 0 ? ` · 성장 +${Math.round((fx.beautyGrow + fx.comboGrow) * 100)}%` : ""} · 먹이 한 번에 {Math.round(fx.hungerHours)}시간 · 물 한 번에 {Math.round(fx.waterHours)}시간</p>
      </section>
    </>
  );
}
