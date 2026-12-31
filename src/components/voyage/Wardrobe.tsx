"use client";

/* 내 캐릭터 · 옷장 · 옷 가게 — 셋 다 사람마다 따로다. 캐릭터에서는 남자 · 여자 · 피부 · 머리를 값 없이 정하고, 가게에서 입어 보고 사면 내 옷장에 걸린다(상대 옷장엔 안 걸린다).
 * 입어 보는 동안은 저장하지 않는다. 닫으면 저장된 차림으로 돌아간다. */
import { useEffect, useMemo, useRef, useState } from "react";
import { ActionButton, CloseButton } from "@/components/AppButtons";
import { Coin } from "@/components/island/UiIcon";
import { haptic } from "@/lib/haptic";
import type { IslandState } from "@/lib/island";
import { closetOf, deedsOf, outfitOf } from "@/lib/voyage";
import type { VoyageHandle } from "@/lib/voyage3d/scene";
import { BARE, BODIES, LOOKS, NOEL_WEARS, SKINS, SLOTS, SLOT_NAME, dyesOf, fitting, hasWear, isNoelLook, needMet, needText, sameOutfit, shuffle, wearOf, wearsOf, withBody, type Body, type Outfit, type Slot } from "@/lib/voyagewear";

type Tab = Slot | "noel" | "look" | "body" | "skin"; type Room = "me" | "closet" | "shop";
const CLOTHES = SLOTS.filter((s) => s !== "hair"), TABS: Record<Room, readonly Tab[]> = { me: ["body", "hair", "skin"], closet: CLOTHES, shop: ["noel", "look", ...CLOTHES] }, tabName = (t: Tab) => (t === "noel" ? "크리스마스" : t === "look" ? "한 벌" : t === "body" ? "남자 · 여자" : t === "skin" ? "피부" : SLOT_NAME[t]);
const FIRST: Record<Room, Tab> = { me: "body", closet: "top", shop: "look" };
const focusOf = (t: Tab) => (t === "skin" || t === "hair" || t === "hat" || t === "face" ? "head" : t === "shoes" ? "feet" : t === "back" ? "back" : "all");
const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
/** 칸 그림에 입힐 차림 — 그 물건이 가려지지 않게 겉에 걸친 것을 벗긴다 */
const bare = (o: Outfit, t: Exclude<Tab, "body" | "noel">): Outfit => (t === "hair" ? { ...o, hat: ["none", 0] } : t === "skin" || t === "face" ? { ...o, hat: ["none", 0] } : t === "top" ? { ...o, vest: ["none", 0], back: ["none", 0] } : t === "vest" ? { ...o, back: ["none", 0] } : o);

/** 한 번 찍은 칸 그림은 창을 닫았다 열어도 다시 찍지 않는다 */
const shots = new Map<string, string>();
function Shot({ game, outfit, tab }: { game: VoyageHandle | null; outfit: Outfit; tab: Exclude<Tab, "body" | "noel"> }) {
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

export default function Wardrobe({ game, st, who, couple, onWear, onClose }: { game: VoyageHandle | null; st: IslandState; who: string; couple: boolean; onWear: (o: Outfit, bought: boolean, body: boolean) => Promise<boolean>; onClose: () => void }) {
  const saved = useMemo(() => outfitOf(st, who), [st, who]), [draft, setDraft] = useState(saved), [room, setRoom] = useState<Room>(() => (closetOf(st, who).length ? "closet" : "me")), [tab, setTab] = useState<Tab>(() => (closetOf(st, who).length ? "top" : "body")), [busy, setBusy] = useState(false);
  const own = useMemo(() => closetOf(st, who), [st, who]), deeds = useMemo(() => deedsOf(st), [st]), worn = useRef(saved), grid = useRef<HTMLDivElement>(null); useEffect(() => { worn.current = saved; }, [saved]);
  const focus = focusOf(tab);
  useEffect(() => { game?.dress(focus); }, [game, focus]);
  useEffect(() => { game?.setLook(draft); }, [game, draft]);
  useEffect(() => () => { game?.unsnap(); game?.dress(null); game?.setLook(worn.current); }, [game]);
  useEffect(() => { grid.current?.querySelector(".is-on")?.scrollIntoView({ block: "nearest" }); }, [tab, room]);

  const put = (o: Outfit) => { setDraft(o); haptic(12); }, slot = tab === "noel" || tab === "look" || tab === "skin" || tab === "body" ? null : tab, now = slot ? wearOf(slot, draft[slot][0]) : null;
  const fit = fitting(draft, own, deeds, st.coins), same = sameOutfit(draft, saved), dye = now && now.dye !== undefined && slot ? dyesOf(slot) : null;
  const wear = async () => { setBusy(true); worn.current = draft; const ok = await onWear(draft, fit.buy.length > 0, room === "me"); if (!ok) worn.current = saved; setBusy(false); if (ok && room === "me") { setRoom(own.length ? "closet" : "shop"); setTab(own.length ? "top" : "look"); } };
  const shop = room === "shop", go = (r: Room, t?: Tab) => { if (r === room) return; game?.unsnap(); setDraft((d) => ({ ...saved, body: d.body, skin: d.skin, hair: d.hair })); setRoom(r); // 고른 몸 · 머리는 값이 없으니 칸을 옮겨도 남긴다(입어 본 옷만 벗는다)
    setTab(t ?? (TABS[r].includes(tab) ? tab : FIRST[r])); };
  const rack = tab === "noel" ? NOEL_WEARS : slot ? wearsOf(slot).filter((w) => (shop ? w.price > 0 : hasWear(w, own))) : [], empty = room === "closet" && !!slot && rack.every((w) => w.price === 0);
  return <>
    <div className="voy-panel-head"><div className="voy-rooms" role="tablist" aria-label="내 캐릭터 · 옷장 · 가게">{([["me", "캐릭터"], ["closet", "옷장"], ["shop", "옷 가게"]] as const).map(([r, n]) => <button key={r} type="button" role="tab" aria-selected={room === r} className={room === r ? "is-on" : ""} onClick={() => go(r)}>{n}</button>)}</div><span>{room === "closet" && own.length > 1 && <ActionButton onClick={() => put(shuffle(draft, own, Math.random))}>섞기</ActionButton>}<CloseButton onClose={onClose} /></span></div>
    <div className="voy-tabs" role="tablist" aria-label="옷 갈래">{TABS[room].map((t) => <button key={t} type="button" role="tab" aria-selected={t === tab} className={t === tab ? "is-on" : ""} onClick={(e) => { game?.unsnap(); setTab(t); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}>{tabName(t)}</button>)}</div>
    <div className="voy-racks" ref={grid} key={`${room}${tab}`}>
      {(tab === "look" || tab === "noel") && LOOKS.filter((l) => tab === "look" || isNoelLook(l.outfit)).map((l) => { const o = { ...l.outfit, body: draft.body, skin: draft.skin, hair: draft.hair } as Outfit, f = fitting(o, own, deeds, Infinity); return <button key={l.name} type="button" className={sameOutfit(o, draft) ? "is-on" : ""} onClick={() => put(o)}><Shot game={game} outfit={o} tab="look" /><strong>{l.name}</strong><small>{f.why ? "잠긴 옷이 있어요" : f.cost ? <><Coin /> {f.cost.toLocaleString()}</> : "다 있어요"}</small></button>; })}
      {tab === "body" && BODIES.map(([b, name]) => <button key={b} type="button" className={draft.body === b ? "is-on" : ""} onClick={() => put(withBody(draft, b))}><Shot game={game} outfit={withBody(draft, b)} tab="look" /><strong>{name}</strong></button>)}
      {tab === "skin" && SKINS.map(([name], i) => <button key={name} type="button" className={draft.skin === i ? "is-on" : ""} onClick={() => put({ ...draft, skin: i })}><Shot game={game} outfit={{ ...draft, skin: i }} tab="skin" /><strong>{name}</strong></button>)}
      {rack.map((w) => { const slot = w.slot, on = draft[slot][0] === w.key, o = { ...draft, [slot]: on ? draft[slot] : [w.key, w.dye ?? 0] } as Outfit, has = hasWear(w, own), open = needMet(w.need, deeds); return <button key={`${slot}${w.key}`} type="button" className={`${on ? "is-on" : ""} ${has || open ? "" : "is-far"}`} onClick={() => put(shop && on && saved[slot][0] !== w.key ? { ...draft, [slot]: saved[slot] } : o)}><Shot game={game} outfit={o} tab={slot} /><strong>{w.name}</strong><small>{saved[slot][0] === w.key ? (slot === "hair" ? "지금" : "입는 중") : w.price === 0 ? "" : has ? "내 것" : !open ? needText(w.need!) : <><Coin /> {w.price.toLocaleString()}</>}</small></button>; })}
      {empty && <p className="voy-bare">아직 산 {slot && SLOT_NAME[slot]} 종류가 없어요<ActionButton onClick={() => go("shop", tab)}>가게에서 보기</ActionButton></p>}
    </div>
    {dye && slot && <div className="voy-dyes" role="group" aria-label="색">{dye.map(([name, c], i) => <button key={name} type="button" aria-label={name} aria-pressed={draft[slot][1] === i} style={{ background: hex(c) }} onClick={() => put({ ...draft, [slot]: [draft[slot][0], i] })} />)}</div>}
    {room === "me" && <p className="voy-note">{couple ? "내 캐릭터예요. 상대의 캐릭터 · 옷장과는 따로예요" : "언제든 값 없이 바꿔요"}</p>}
    {!same && fit.buy.length > 0 && <p className="voy-note">새로 사는 것 · {fit.buy.map((w) => w.name).join(", ")}</p>}
    <div className="voy-wear"><ActionButton disabled={same || busy} onClick={() => put(saved)}>되돌리기</ActionButton><ActionButton main disabled={same || busy || !!fit.why} onClick={() => void wear()}>{same ? (shop ? "입어 볼 옷을 골라요" : room === "me" ? "지금 내 캐릭터예요" : "지금 입은 차림이에요") : fit.why ?? (fit.cost ? <><Coin /> {fit.cost.toLocaleString()} 하트로 사고 입기</> : room === "me" ? "이 캐릭터로 정하기" : "이대로 입기")}</ActionButton></div>
  </>;
}

/** 처음 한 번 — 남자 · 여자 고르기. 고르면 기본 속옷 차림으로 시작한다 */
export function BodyPick({ game, couple, onPick, onClose }: { game: VoyageHandle | null; couple: boolean; onPick: (b: Body) => Promise<boolean>; onClose: () => void }) {
  const [busy, setBusy] = useState(false), box = useRef<HTMLDivElement>(null); useEffect(() => { box.current?.focus(); }, []);
  return <div className="voy-sheet is-pick" ref={box} tabIndex={-1} role="dialog" aria-modal aria-label="내 캐릭터 고르기"><div className="voy-back" aria-hidden /><div className="voy-panel">
    <div className="voy-panel-head"><strong>내 캐릭터를 골라요</strong><CloseButton onClose={onClose} /></div>
    <div className="voy-pick">{BODIES.map(([b, name]) => <button key={b} type="button" disabled={busy} onClick={() => { setBusy(true); void onPick(b).then((ok) => { if (!ok) setBusy(false); }); }}><Shot game={game} outfit={BARE[b]} tab="look" /><strong>{name}</strong></button>)}</div>
    <p className="voy-note">{couple ? "둘이 각자 자기 캐릭터를 정하고 꾸며요. " : ""}기본 속옷만 입고 시작하고, 옷은 하트로 옷 가게에서 사 입어요. 남자 · 여자, 피부, 머리는 캐릭터 단추에서 언제든 값 없이 바꿔요.</p>
  </div></div>;
}
