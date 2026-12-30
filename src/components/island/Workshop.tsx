"use client";

/* 공방 하위 화면 — 레시피북 · 찬장 · 주문 게시판 · 효과 표시줄. [2026-09-23 개편]
 *
 * 예전 공방은 '창고 재료 알약 한 줄 + 조리대'가 전부였다. 만들 수 있는 게 11종이고 결과가
 * 팔기·간식·선물 셋뿐이라 그걸로 충분했지만, 요리가 34종·단계 요리·효과·주문이 붙으면
 * 한 화면에 다 담을 수 없다. 조리대 · 레시피 · 찬장 · 주문 네 칸으로 나눴다(IslandGame 이 탭을 그린다).
 *
 * ⚠ 재료 판정·보상 계산은 전부 엔진(craftCheck·dishPayout·orderReady)을 부른다 — 화면에서 따로
 *   계산하면 '버튼은 켜졌는데 눌러도 아무 일 없는' 사고가 난다(골드비료·전설 씨앗에서 이미 겪었다). */

import { useState } from "react";
import {
  BUFF_LABEL,
  DISH_CAT_LABEL,
  PRODUCTS,
  activeBuffs,
  craftCheck,
  craftReady,
  craftSteps,
  craftSlots,
  MAX_CRAFT_SLOTS,
  cropOf,
  decorDef,
  dishCat,
  barnSellPrice,
  dishPayout,
  effectStarMult,
  effectText,
  farmSkill,
  goodsOf,
  isCropKey,
  isGoodsKey,
  isLegendProduct,
  orderNpc,
  orderReady,
  productOf,
  stockOf,
  todayOrders,
  type BuffKind,
  type DishCat,
  type IslandState,
  type Order,
  type Product,
  type ProductKey,
} from "@/lib/island";
import { CropIcon, ProductIcon } from "@/components/island/CropIcon";
import { Coin, LockMark } from "@/components/island/UiIcon";
import { FilterChips, dur } from "@/components/island/IslandSheet";
import { asset } from "@/lib/base";

const won = (v: number) => v.toLocaleString();

/** 조리대 위에 놓이는 그림 — 도마 · 냄비 · 덮개 */
function StationArt({ k }: { k: "board" | "pot" | "cover" }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={asset(`/island/station-${k}.webp`)} alt="" />;
}

/** 공방 부엌 — 조리대 여섯이 그림 안에 있고, 누르면 그 자리에서 요리를 고른다(2026-12-30, README 10.129).
 *  예전엔 어두운 상자 속 '비어있는 조리대 [만들기]' 한 줄이 전부라 부엌이라는 느낌이 없었다.
 *  그림: design/island-kitchen/kitchen.mjs. 빈 칸 = 도마 · 만드는 중 = 냄비 + 남은 시간 · 완성 = 요리 · 잠김 = 덮개 + 여는 조건 */
export function CraftKitchen({ s, now, busy, onStart }: { s: IslandState; now: number; busy: boolean; onStart: (slot: number) => void }) {
  const steps = craftSteps(s);
  return (
    <section className="craft-kitchen" aria-label="공방 부엌" style={{ backgroundImage: `url(${asset("/island/kitchen-v1.webp")})` }}>
      {Array.from({ length: MAX_CRAFT_SLOTS }, (_, i) => {
        const slot = s.farm.craft[i], p = slot?.product ? productOf(slot.product) : null, done = !!slot && craftReady(slot, now);
        const at = `craft-station is-at-${i}`;
        if (!slot) {
          const step = steps.find((u) => u.slots === i + 1), lack = step?.checks.find((c) => c.have < c.need);
          const need = !lack ? "곧 열려요" : `${lack.label === "농사 레벨" ? "농사" : lack.label === "발견한 요리" ? "요리" : "주문"} ${lack.need}`;
          return <div key={i} className={`${at} is-locked`} role="img" aria-label={`${i + 1}번째 조리대 잠김 — ${lack ? `${lack.label} ${lack.need}부터` : need}`}><StationArt k="cover" /><span className="craft-station-tag"><LockMark />{need}</span></div>;
        }
        if (!p) return <button key={i} type="button" disabled={busy} onClick={() => onStart(i)} aria-label={`${i + 1}번째 조리대에서 만들기`} className={`tap ${at} is-empty`}><StationArt k="board" /><span className="craft-station-tag">만들기</span></button>;
        if (done) return <button key={i} type="button" onClick={() => document.getElementById(`craft-done-${i}`)?.scrollIntoView({ block: "nearest" })} aria-label={`${p.name} 완성 — 어디에 쓸지 고르기`} className={`tap ${at} is-done`}><span className="craft-station-dish"><ProductIcon productKey={p.key} size={64} title={p.name} /></span><span className="craft-station-tag">완성!</span></button>;
        const all = p.days * 86_400_000, gone = Math.max(0, now - (slot.startAt ?? now));
        return <div key={i} className={`${at} is-cooking`} role="img" aria-label={`${p.name} 만드는 중 — ${left(all - gone)} 남음`}><span className="craft-station-steam" aria-hidden><i /><i /><i /></span><StationArt k="pot" /><span className="craft-station-want"><ProductIcon productKey={p.key} size={26} title={p.name} /></span><span className="craft-station-tag"><b style={{ width: `${Math.min(100, (gone / all) * 100)}%` }} /><em>{left(all - gone)}</em></span></div>;
      })}
    </section>
  );
}

export function CraftExpansionBoard({ s, onGoFarm, onGoRecipes, onGoOrders }: {
  s: IslandState;
  onGoFarm: () => void;
  onGoRecipes: () => void;
  onGoOrders: () => void;
}) {
  const upgrades = craftSteps(s);
  const next = upgrades.find((u) => !u.unlocked);
  const lacks = (label: string) => !!next?.checks.some((c) => c.label === label && c.have < c.need);
  const needsOrders = lacks("완료한 주문"), needsMore = needsOrders || lacks("발견한 요리");
  return <section className="craft-expansion" aria-label="조리대 확장">
    <div className="flex items-start justify-between gap-3">
      <div><p className="craft-expansion-kicker">공방 넓히기</p><h3 className="mt-1 text-base font-extrabold text-white">조금 더 넓은 우리의 공방</h3><p className="mt-1 text-xs text-white/70">조건을 채우면 자동 확장 · 하트 소모 없음</p></div>
      <span className="craft-expansion-count">{craftSlots(s)}<small> / {MAX_CRAFT_SLOTS}칸</small></span>
    </div>
    {next ? <div className="craft-expansion-next">
      <div className="flex items-center justify-between gap-2"><p className="text-sm font-bold text-amber-100">다음은 {next.slots}번째 조리대</p><span className="text-xs text-amber-200">{Math.round(next.progress * 100)}%</span></div>
      <p className="mt-1 text-xs text-white/65">{next.name}</p>
      <div role="progressbar" aria-label={`${next.slots}번째 조리대 해금 진행률`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(next.progress * 100)} className="craft-expansion-meter"><span style={{width:`${next.progress * 100}%`}} /></div>
      <ul className="space-y-2">{next.checks.map((check) => <li key={check.label} className="flex items-center justify-between gap-2 text-xs"><span className={check.have >= check.need ? "text-emerald-200" : "text-white/75"}>{check.have >= check.need ? "✓" : "○"} {check.label}</span><span className="font-bold tabular-nums text-white">{check.have} / {check.need}</span></li>)}</ul>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={onGoFarm} className="tap craft-expansion-link">정원 키우기 →</button>{needsMore && <button type="button" onClick={needsOrders ? onGoOrders : onGoRecipes} className="tap craft-expansion-link">{needsOrders ? "주문 확인" : "요리 발견하기"} →</button>}</div>
    </div> : <p role="status" className="mt-4 rounded-lg bg-emerald-300/10 p-3 text-sm font-bold text-emerald-200">모든 조리대가 열렸어요. 이제 여섯 가지 요리를 함께 준비해요!</p>}
    <details className="mt-3 text-xs text-white/75"><summary className="tap min-h-11 cursor-pointer py-3 font-bold">전체 확장 조건 보기</summary><ul className="space-y-3 pb-2">{upgrades.map(u=><li key={u.slots}><p className="font-bold text-white">{u.unlocked ? "✓" : "○"} {u.slots}번째 · {u.name}</p><p className="mt-1 leading-5">{u.checks.map((c) => c.label === "농사 레벨" ? `농사 Lv.${c.need}` : c.label === "발견한 요리" ? `요리 ${c.need}종` : `주문 ${c.need}번`).join(" · ")}</p></li>)}</ul></details>
  </section>;
}

/** 재료 한 칸(작물 · 생산 재료 · 제품) 아이콘. 생산 재료(꿀·달걀·우유)의 도트는 제품 표에 같이 산다. */
export function ItemIcon({ k, size = 18 }: { k: string; size?: number }) {
  return isCropKey(k) ? (
    <CropIcon cropKey={k} stage={3} size={size} title={cropOf(k).name} />
  ) : (
    <ProductIcon productKey={k} size={size} title={itemName(k)} />
  );
}
export const itemName = (k: string): string =>
  isCropKey(k) ? cropOf(k).name : isGoodsKey(k) ? goodsOf(k).name : productOf(k as ProductKey).name;
/** 모자란 재료를 **어디서** 구하나 — 작물은 정원, 생산 재료는 꾸미기의 생산 장식, 제품은 공방. */
export const itemSource = (k: string): string =>
  isCropKey(k) ? "정원에서 키워요" : isGoodsKey(k) ? `꾸미기의 ${decorDef(goodsOf(k).producer).name}에서 모여요` : "공방에서 먼저 만들어요";

/** 남은 시간 "3시간" / "40분" */
const left = (ms: number) => (ms >= 3_600_000 ? `${Math.ceil(ms / 3_600_000)}시간` : `${Math.max(1, Math.ceil(ms / 60_000))}분`);

/** 켜진 요리 효과 — 섬 어디서든 한 줄로(정원·공방 위). 효과가 없으면 아무것도 그리지 않는다. */
export function BuffStrip({ s, now }: { s: IslandState; now: number }) {
  const list = activeBuffs(s, now);
  if (!list.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="켜진 요리 효과">
      {list.map((b) => {
        const l = BUFF_LABEL[b.kind as BuffKind];
        return (
          <span key={b.kind} className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-bold text-emerald-200 ring-1 ring-emerald-300/35">
            {l.emoji} {l.name} {b.kind === "quality" ? `+${b.amount}` : `+${b.amount}%`} · {left(b.leftMs)}
          </span>
        );
      })}
    </div>
  );
}

type RecipeFilter = "can" | "all" | DishCat;

/** 레시피북 — 조리대에 올릴 요리를 고른다. slot 이 null 이면 빈 조리대를 알아서 쓴다. */
export function RecipeBook({
  s,
  busy,
  onCook,
  onGoFarm,
}: {
  s: IslandState;
  busy: boolean;
  /** 농사 레벨이 모자란 레시피 — 레벨이 오르는 곳(정원)으로. 없으면 버튼을 안 그린다. */
  onGoFarm?: () => void;
  /** 만들기 — 어느 조리대에 올릴지는 부르는 쪽이 정한다(빈 칸이 없으면 버튼이 꺼진다). */
  onCook: (key: ProductKey) => void;
}) {
  const skill = farmSkill(s.farm.skillXp);
  const freeSlot = s.farm.craft.some((c) => !c.product);
  const can = (p: Product) => craftCheck(s, p).ok;
  const nCan = PRODUCTS.filter(can).length;
  const [filter, setFilter] = useState<RecipeFilter>(nCan > 0 ? "can" : "all");
  const cats: DishCat[] = ["korean", "bakery", "dessert", "drink", "basic", "ingredient", "legend"];
  const list = PRODUCTS.filter((p) =>
    filter === "can" ? can(p) : filter === "all" ? true : dishCat(p) === filter,
  ).sort((a, b) => Number(can(b)) - Number(can(a)) || a.minSkill - b.minSkill || a.sell - b.sell);

  return (
    <div>
      <FilterChips
        value={filter}
        onChange={setFilter}
        label="레시피 분류"
        options={[
          { k: "can", label: "지금 가능", n: nCan },
          { k: "all", label: "전체", n: PRODUCTS.length },
          ...cats.map((k) => ({ k, label: DISH_CAT_LABEL[k], n: PRODUCTS.filter((p) => dishCat(p) === k).length })),
        ]}
      />
      {!freeSlot && (
        <p className="mb-2 rounded-lg bg-amber-300/10 px-3 py-2 text-xs font-bold text-amber-200 ring-1 ring-amber-300/25">
          조리대가 다 찼어요, 완성된 요리를 먼저 꺼내요
        </p>
      )}
      <div className="space-y-2">
        {list.length === 0 && (
          <p className="py-6 text-center text-sm text-white/45">
            {filter === "can" ? "지금 재료로 만들 수 있는 요리가 없어요. 정원에서 거둬 와요" : "이 분류에 요리가 없어요"}
          </p>
        )}
        {list.map((p) => {
          const chk = craftCheck(s, p);
          const pay = dishPayout(p.key, 3);
          const legend = isLegendProduct(p);
          return (
            <div
              key={p.key}
              className={`rounded-xl p-2.5 ring-1 ${
                chk.ok ? "bg-emerald-400/10 ring-emerald-300/35" : legend ? "bg-amber-300/10 ring-amber-300/30" : "bg-white/[0.05] ring-white/10"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-black/20">
                  <ProductIcon productKey={p.key} size={36} title={p.name} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1 text-sm font-extrabold">
                    {p.name}
                    <span className="rounded-full bg-white/10 px-1.5 text-xs font-bold text-white/60">{DISH_CAT_LABEL[dishCat(p)]}</span>
                    {legend && <span className="rounded-full bg-amber-300/20 px-1.5 text-xs text-amber-200">✦전설</span>}
                  </p>
                  {/* 재료 — 가진 수/필요 수. 모자라면 붉게 */}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {Object.entries(p.recipe).map(([k, n]) => {
                      const have = stockOf(s, k).qty;
                      const enough = have >= (n ?? 0);
                      return (
                        <span key={k} className={`inline-flex items-center gap-0.5 ${enough ? "text-white/80" : "text-rose-300"}`}>
                          <ItemIcon k={k} size={16} />
                          {itemName(k)} {Math.min(have, n ?? 0)}/{n}
                        </span>
                      );
                    })}
                  </p>
                  <p className="mt-0.5 text-xs text-white/50">
                    {dur(p.days)} · 판매 ~{won(p.sell)}<Coin /> · 간식 성장 +{won(pay.careXp)}
                  </p>
                  {p.effect && <p className="mt-0.5 text-xs font-bold text-emerald-200">먹이면 {effectText(p.effect)}</p>}
                  {p.cat === "ingredient" && <p className="mt-0.5 text-xs text-sky-200">다른 요리의 재료예요(찬장에 보관해 두세요)</p>}
                  {!chk.skill ? (
                    <p className="mt-0.5 text-xs font-bold text-rose-300">
                      <LockMark />농사 Lv.{p.minSkill}부터 (지금 Lv.{skill})
                      {onGoFarm && (
                        <button onClick={onGoFarm} className="tap ml-1 font-bold text-emerald-200 underline underline-offset-2">
                          정원에서 올려요 →
                        </button>
                      )}
                    </p>
                  ) : chk.missing ? (
                    <p className="mt-0.5 text-xs font-bold text-amber-300">
                      {itemName(chk.missing.key)} {chk.missing.need}개 더 — {itemSource(chk.missing.key)}
                    </p>
                  ) : null}
                </div>
                <button
                  disabled={busy || !chk.ok || !freeSlot}
                  onClick={() => onCook(p.key)}
                  className="tap shrink-0 self-center rounded-lg bg-amber-300 px-3 py-2 text-xs font-extrabold text-[var(--ink-on-light)] disabled:bg-white/10 disabled:text-white/40"
                >
                  만들기
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** 찬장 — 창고(작물) + 찬장(요리). 요리는 여기서 먹이기·팔기·선물한다. */
export function PantryView({
  s,
  busy,
  onUse,
  onSellBarn,
}: {
  s: IslandState;
  busy: boolean;
  onUse: (key: ProductKey, use: "sell" | "treat" | "gift") => void;
  /** 창고 재료 팔기(qty 개) */
  onSellBarn?: (key: string, qty: number) => void;
}) {
  const barn = Object.entries(s.farm.barn).filter(([, v]) => v.qty > 0);
  const pantry = Object.entries(s.farm.pantry ?? {}).filter(([, v]) => v.qty > 0);
  return (
    <div className="space-y-3">
      <section className="island-panel p-3" aria-label="찬장 요리">
        <p className="island-section-kicker">찬장</p>
        <p className="mb-2 text-sm font-bold text-white/85">찬장 · 보관한 요리 {pantry.reduce((a, [, v]) => a + v.qty, 0)}</p>
        {pantry.length === 0 ? (
          <p className="text-xs text-white/45">조리대에서 완성된 요리를 “보관”하면 여기 모여요. 주문·단계 요리 재료로 쓸 수 있어요.</p>
        ) : (
          <div className="space-y-2">
            {pantry.map(([k, v]) => {
              const p = productOf(k as ProductKey);
              const pay = dishPayout(p.key, v.star);
              return (
                <div key={k} className="rounded-xl bg-white/[0.05] p-2.5 ring-1 ring-white/10">
                  <div className="flex items-center gap-2">
                    <ProductIcon productKey={k} size={30} title={p.name} />
                    <p className="min-w-0 flex-1 text-sm font-extrabold">
                      {p.name} <span className="text-xs text-amber-300">{"★".repeat(Math.max(1, v.star))}</span>
                      <span className="ml-1 text-xs font-bold text-white/55">×{v.qty}</span>
                    </p>
                  </div>
                  {p.effect && (
                    <p className="mt-1 text-xs text-emerald-200">
                      먹이면 {effectText(p.effect)}
                      {v.star > 1 && ` (★${v.star} ×${effectStarMult(v.star)})`}
                    </p>
                  )}
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button disabled={busy} onClick={() => onUse(p.key, "treat")} className="tap rounded-lg bg-emerald-400/15 py-1.5 text-xs font-extrabold text-emerald-200 ring-1 ring-emerald-300/30 disabled:opacity-40">
                      먹이기<span className="block font-normal opacity-80">성장 +{won(pay.careXp)}</span>
                    </button>
                    <button disabled={busy} onClick={() => onUse(p.key, "sell")} className="tap rounded-lg bg-amber-300/15 py-1.5 text-xs font-extrabold text-amber-200 ring-1 ring-amber-300/30 disabled:opacity-40">
                      팔기<span className="block font-normal opacity-80">+{won(pay.coins)}<Coin /></span>
                    </button>
                    <button disabled={busy} onClick={() => onUse(p.key, "gift")} className="tap rounded-lg bg-pink-400/15 py-1.5 text-xs font-extrabold text-pink-200 ring-1 ring-pink-300/30 disabled:opacity-40">
                      선물<span className="block font-normal opacity-80">유대 +{won(pay.bondXp)}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      <section className="island-panel p-3" aria-label="창고 재료">
        <p className="island-section-kicker">창고</p>
        <p className="mb-1 text-sm font-bold text-white/85">창고 · 거둔 재료</p>
        <p className="mb-2 text-xs text-white/50">남는 재료는 그냥 팔 수 있어요 — 요리해서 팔면 더 받아요</p>
        {barn.length === 0 ? (
          <p className="text-xs text-white/45">비었어요, 정원에서 수확해요</p>
        ) : (
          <div className="space-y-1.5">
            {barn.map(([k, v]) => {
              const each = barnSellPrice(k, v.star);
              return (
                <div key={k} className="flex items-center gap-2 rounded-xl bg-white/[0.05] px-2 py-1.5 ring-1 ring-white/10">
                  <ItemIcon k={k} size={22} />
                  <p className="min-w-0 flex-1 truncate text-sm font-bold">
                    {itemName(k)} <span className="text-xs text-amber-300">{"★".repeat(Math.max(1, v.star))}</span>
                    <span className="ml-1 text-xs text-white/55">×{v.qty}</span>
                  </p>
                  {onSellBarn && (
                    <>
                      <button disabled={busy} onClick={() => onSellBarn(k, 1)} className="tap shrink-0 rounded-lg bg-amber-300/15 px-2 py-1 text-xs font-extrabold text-amber-200 ring-1 ring-amber-300/30 disabled:opacity-40">
                        1개 +{won(each)}<Coin />
                      </button>
                      {v.qty > 1 && (
                        <button disabled={busy} onClick={() => onSellBarn(k, v.qty)} className="tap shrink-0 rounded-lg bg-amber-300/25 px-2 py-1 text-xs font-extrabold text-amber-100 ring-1 ring-amber-300/40 disabled:opacity-40">
                          모두 +{won(each * v.qty)}<Coin />
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/** 주문 게시판 — 오늘 손님 세 명의 주문. */
export function OrderBoard({
  s,
  now,
  busy,
  onFulfill,
}: {
  s: IslandState;
  now: number;
  busy: boolean;
  onFulfill: (id: string) => void;
}) {
  const list = todayOrders(s, now);
  const count = s.orderCount ?? 0;
  const every = 5;
  return (
    <div className="space-y-2">
      <p className="text-xs text-white/55">
        손님이 하루 세 건 주문해요. 그냥 팔 때보다 후하게 쳐 주고, {every}건마다 골드비료를 줘요.
        <span className="ml-1 font-bold text-amber-200">처리 {count}건 · 다음 선물까지 {every - (count % every)}건</span>
      </p>
      {list.length === 0 && (
        <p className="rounded-xl bg-white/[0.05] px-3 py-6 text-center text-sm text-white/45">오늘 주문을 받는 중이에요, 섬을 다시 열어 보세요</p>
      )}
      {list.map((o: Order, i) => {
        const npc = orderNpc(o.npc);
        const ready = orderReady(s, o);
        return (
          <div
            key={o.id}
            className={`rounded-xl p-3 ring-1 ${
              o.done ? "bg-white/[0.03] opacity-60 ring-white/10" : ready ? "bg-sky-400/12 ring-sky-300/40" : "bg-white/[0.06] ring-white/10"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xl">{npc.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">
                  {npc.name} {i === 2 && <span className="ml-1 rounded-full bg-amber-300/20 px-1.5 text-xs text-amber-200">큰 주문</span>}
                </p>
                <p className="truncate text-xs text-white/50">“{npc.line}”</p>
              </div>
              {o.done && <span className="text-xs font-bold text-emerald-300">완료 ✓</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {o.items.map((it) => {
                const st = stockOf(s, it.key);
                const ok = st.qty >= it.qty && st.star >= it.star;
                return (
                  <span
                    key={it.key}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ring-1 ${
                      ok ? "bg-emerald-400/15 text-emerald-100 ring-emerald-300/35" : "bg-white/[0.06] text-white/75 ring-white/10"
                    }`}
                  >
                    <ItemIcon k={it.key} size={18} />
                    {itemName(it.key)} {Math.min(st.qty, it.qty)}/{it.qty}
                    {it.star > 1 && <span className={st.star >= it.star ? "text-amber-300" : "text-rose-300"}>★{it.star}+</span>}
                  </span>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-xs text-white/60">
                보상 <b className="text-amber-200">+{won(o.coins)}<Coin /></b> · 섬 경험치 +{o.xp}
                {o.bond > 0 && ` · 유대 +${o.bond}`}
              </p>
              {!o.done && (
                <button
                  disabled={busy || !ready}
                  onClick={() => onFulfill(o.id)}
                  className="tap shrink-0 rounded-lg bg-sky-300 px-3 py-1.5 text-xs font-extrabold text-[var(--ink-on-light)] disabled:bg-white/10 disabled:text-white/40"
                >
                  건네기
                </button>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-xs text-white/40">요리 주문은 찬장에 “보관”해 둔 것으로 채워요. 작물은 창고에서 꺼내요.</p>
    </div>
  );
}
