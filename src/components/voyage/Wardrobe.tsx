"use client";

/* 옷장 · 옷 가게 — 가게에서 입어 보고 사면 옷장에 걸리고, 옷장에서는 산 옷과 몸(남자 · 여자 · 살갗 · 머리)만 갈아입는다.
 * 입어 보는 동안은 저장하지 않는다. 닫으면 저장된 차림으로 돌아간다. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, CloseButton } from "@/components/AppButtons";
import { Coin } from "@/components/island/UiIcon";
import { haptic } from "@/lib/haptic";
import type { IslandState } from "@/lib/island";
import { deedsOf, outfitOf, voyageOf } from "@/lib/voyage";
import type { VoyageHandle } from "@/lib/voyage3d/scene";
import { BARE, BODIES, LOOKS, SKINS, SLOTS, SLOT_NAME, dyesOf, fitting, hasWear, needMet, needText, sameOutfit, shuffle, wearOf, wearsOf, withBody, type Body, type Outfit, type Slot } from "@/lib/voyagewear";

type Tab = Slot | "look" | "skin"; type Room = "closet" | "shop";
const CLOTHES = SLOTS.filter((s) => s !== "hair"), TABS: Record<Room, readonly Tab[]> = { closet: ["skin", "hair", ...CLOTHES], shop: ["look", ...CLOTHES] }, tabName = (t: Tab) => (t === "look" ? "한 벌" : t === "skin" ? "몸" : SLOT_NAME[t]);
const focusOf = (t: Tab) => (t === "skin" || t === "hair" || t === "hat" || t === "face" ? "head" : t === "shoes" ? "feet" : t === "back" ? "back" : "all");
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** 칸 그림에 입힐 차림 — 그 물건이 가려지지 않게 겉에 걸친 것을 벗긴다 */
const bare = (o: Outfit, t: Tab): Outfit => (t === "hair" ? { ...o, hat: ["none", 0] } : t === "skin" || t === "face" ? { ...o, hat: ["none", 0] } : t === "top" ? { ...o, vest: ["none", 0], back: ["none", 0] } : t === "vest" ? { ...o, back: ["none", 0] } : o);

/** 한 번 찍은 칸 그림은 창을 닫았다 열어도 다시 찍지 않는다 */
const shots = new Map<string, string>();
function Shot({ game, outfit, tab }: { game: VoyageHandle | null; outfit: Outfit; tab: Tab }) {
  const o = bare(outfit, tab), key = `${tab}|${o.body}|${JSON.stringify(tab === "shoes" ? [o.shoes, o.bottom, o.skin] : tab === "hat" || tab === "hair" || tab === "face" || tab === "skin" ? [o.hair, o.hat, o.face, o.skin] : tab === "bottom" ? [o.bottom, o.shoes, o.top[0], o.skin] : tab === "rod" ? [o.rod, o.top, o.skin] : o)}`;
  const [made, setMade] = useState<{ key: string; url: string } | null>(null), url = shots.get(key) ?? (made?.key === key ? made.url : null);
  useEffect(() => {
    if (!game || shots.has(key)) return; let on = true;
    void game.snap(o, tab).then((u) => { if (!u) return; if (shots.size > 240) shots.clear(); shots.set(key, u); if (on) setMade({ key, url: u }); });
    return () => { on = false; };
    // o 는 key 로 정해진다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, key, tab]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" draggable={false} /> : <i aria-hidden />;
}

export default function Wardrobe({ game, st, who, onWear, onClose }: { game: VoyageHandle | null; st: IslandState; who: string; onWear: (o: Outfit, bought: boolean) => Promise<boolean>; onClose: () => void }) {
  const saved = useMemo(() => outfitOf(st, who), [st, who]), [draft, setDraft] = useState(saved), [room, setRoom] = useState<Room>(() => (voyageOf(st).closet.length ? "closet" : "shop")), [tab, setTab] = useState<Tab>(() => (voyageOf(st).closet.length ? "top" : "look")), [busy, setBusy] = useState(false);
  const own = voyageOf(st).closet, deeds = useMemo(() => deedsOf(st), [st]), worn = useRef(saved), grid = useRef<HTMLDivElement>(null); useEffect(() => { worn.current = saved; }, [saved]);
  const focus = focusOf(tab);
  useEffect(() => { game?.dress(focus); }, [game, focus]);
  useEffect(() => { game?.setLook(draft); }, [game, draft]);
  useEffect(() => () => { game?.unsnap(); game?.dress(null); game?.setLook(worn.current); }, [game]);
  useEffect(() => { grid.current?.querySelector(".is-on")?.scrollIntoView({ block: "nearest" }); }, [tab, room]);

  const put = (o: Outfit) => { setDraft(o); haptic(12); }, slot = tab === "look" || tab === "skin" ? null : tab, now = slot ? wearOf(slot, draft[slot][0]) : null;
  const fit = fitting(draft, own, deeds, st.coins), same = sameOutfit(draft, saved), dye = now && now.dye !== undefined && slot ? dyesOf(slot) : null;
  const wear = async () => { setBusy(true); worn.current = draft; const ok = await onWear(draft, fit.buy.length > 0); if (!ok) worn.current = saved; setBusy(false); };
  const shop = room === "shop", go = (r: Room, t?: Tab) => { if (r === room) return; game?.unsnap(); setDraft(saved); setRoom(r); setTab(t ?? (r === "closet" ? (tab === "look" ? "top" : tab) : tab === "skin" || tab === "hair" ? "look" : tab)); };
  const rack = slot ? wearsOf(slot).filter((w) => (shop ? w.price > 0 : hasWear(w, own))) : [], empty = !shop && !!slot && slot !== "hair" && rack.every((w) => w.price === 0);
  return <>
    <div className="voy-panel-head"><div className="voy-rooms" role="tablist" aria-label="옷장과 가게">{([["closet", "옷장"], ["shop", "옷 가게"]] as const).map(([r, n]) => <button key={r} type="button" role="tab" aria-selected={room === r} className={room === r ? "is-on" : ""} onClick={() => go(r)}>{n}</button>)}</div><span>{!shop && own.length > 1 && <ActionButton onClick={() => put(shuffle(draft, own, Math.random))}>섞어 입기</ActionButton>}<CloseButton onClose={onClose} /></span></div>
    <div className="voy-tabs" role="tablist" aria-label="옷 갈래">{TABS[room].map((t) => <button key={t} type="button" role="tab" aria-selected={t === tab} className={t === tab ? "is-on" : ""} onClick={(e) => { game?.unsnap(); setTab(t); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}>{tabName(t)}</button>)}</div>
    <div className="voy-racks" ref={grid} key={`${room}${tab}`}>
      {tab === "look" && LOOKS.map((l) => { const o = { ...l.outfit, body: draft.body, skin: draft.skin, hair: draft.hair } as Outfit, f = fitting(o, own, deeds, Infinity); return <button key={l.name} type="button" className={sameOutfit(o, draft) ? "is-on" : ""} onClick={() => put(o)}><Shot game={game} outfit={o} tab="look" /><strong>{l.name}</strong><small>{f.why ? "잠긴 옷이 있어요" : f.cost ? <><Coin /> {f.cost.toLocaleString()}</> : "다 있어요"}</small></button>; })}
      {tab === "skin" && BODIES.map(([b, name]) => <button key={b} type="button" className={draft.body === b ? "is-on" : ""} onClick={() => put(withBody(draft, b))}><Shot game={game} outfit={withBody(draft, b)} tab="look" /><strong>{name}</strong></button>)}
      {tab === "skin" && SKINS.map(([name], i) => <button key={name} type="button" className={draft.skin === i ? "is-on" : ""} onClick={() => put({ ...draft, skin: i })}><Shot game={game} outfit={{ ...draft, skin: i }} tab="skin" /><strong>{name}</strong></button>)}
      {rack.map((w) => { if (!slot) return null; const on = draft[slot][0] === w.key, o = { ...draft, [slot]: on ? draft[slot] : [w.key, w.dye ?? 0] } as Outfit, has = hasWear(w, own), open = needMet(w.need, deeds); return <button key={w.key} type="button" className={`${on ? "is-on" : ""} ${has || open ? "" : "is-far"}`} onClick={() => put(shop && on && saved[slot][0] !== w.key ? { ...draft, [slot]: saved[slot] } : o)}><Shot game={game} outfit={o} tab={slot} /><strong>{w.name}</strong><small>{saved[slot][0] === w.key ? "입는 중" : w.price === 0 ? "" : has ? "내 것" : !open ? needText(w.need!) : <><Coin /> {w.price.toLocaleString()}</>}</small></button>; })}
      {empty && <p className="voy-bare">아직 산 {slot && SLOT_NAME[slot]} 종류가 없어요<ActionButton onClick={() => go("shop", tab)}>가게에서 보기</ActionButton></p>}
    </div>
    {dye && slot && <div className="voy-dyes" role="group" aria-label="색">{dye.map(([name, c], i) => <button key={name} type="button" aria-label={name} aria-pressed={draft[slot][1] === i} style={{ background: hex(c) }} onClick={() => put({ ...draft, [slot]: [draft[slot][0], i] })} />)}</div>}
    {!same && fit.buy.length > 0 && <p className="voy-note">새로 사는 것 · {fit.buy.map((w) => w.name).join(", ")}</p>}
    <div className="voy-wear"><ActionButton disabled={same || busy} onClick={() => put(saved)}>되돌리기</ActionButton><ActionButton main disabled={same || busy || !!fit.why} onClick={() => void wear()}>{same ? (shop ? "입어 볼 옷을 골라요" : "지금 입은 차림이에요") : fit.why ?? (fit.cost ? <><Coin /> {fit.cost.toLocaleString()} 하트로 사고 입기</> : "이대로 입기")}</ActionButton></div>
  </>;
}

/** 처음 한 번 — 남자 · 여자 고르기. 고르면 기본 속옷 차림으로 시작한다 */
export function BodyPick({ game, onPick, onClose }: { game: VoyageHandle | null; onPick: (b: Body) => Promise<boolean>; onClose: () => void }) {
  const [busy, setBusy] = useState(false), box = useRef<HTMLDivElement>(null); useEffect(() => { box.current?.focus(); }, []);
  return <div className="voy-sheet is-pick" ref={box} tabIndex={-1} role="dialog" aria-modal aria-label="내 모습 고르기"><div className="voy-back" aria-hidden /><div className="voy-panel">
    <div className="voy-panel-head"><strong>누구로 떠날까요?</strong><CloseButton onClose={onClose} /></div>
    <div className="voy-pick">{BODIES.map(([b, name]) => <button key={b} type="button" disabled={busy} onClick={() => { setBusy(true); void onPick(b).then((ok) => { if (!ok) setBusy(false); }); }}><Shot game={game} outfit={BARE[b]} tab="look" /><strong>{name}</strong></button>)}</div>
    <p className="voy-note">기본 속옷만 입고 시작해요. 옷과 소품은 하트를 모아 옷 가게에서 사 입어요. 남자 · 여자, 살갗, 머리는 옷장에서 언제든 그냥 바꿔요.</p>
  </div></div>;
}
