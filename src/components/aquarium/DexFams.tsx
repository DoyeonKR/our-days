"use client";

/* 도감의 물고기 칸(2026-12-30 새로 짬, README 10.132) — 이름과 '2/5' 만 적힌 띠가 삼백 줄 넘게 이어졌다.
 * 접힌 칸부터 그림이 보인다: 만난 물고기는 지금까지 만난 가장 자란 모습, 못 만난 물고기는 다 큰 모습의 그림자(이벤트 물고기는 물음표).
 * 누르면 예전처럼 그 물고기의 모든 모습 · 특기 · 만나는 법이 펼쳐진다. 무엇을 보여 줄지(거르기)는 부모가 정한다. */
import { FishArt } from "@/components/AquaArt";
import { gradeClass } from "@/components/aquarium/AquaCards";
import { gimmickText, spoutOf } from "@/lib/aqua3d/gimmicks";
import { sleepText } from "@/lib/aqua3d/sleep";
import { ALL_FORMS, FAMILIES, careToOpen, fishName, type AquaForm } from "@/lib/aquarium";
import { eventOf, isEventFamily } from "@/lib/eventfish";
import { SPOTS } from "@/lib/fishing";
import { BOSSES, MOON_FISH, TIMED_FISH, timedLabel } from "@/lib/fishingworld";

const FORMS = new Map<string, AquaForm[]>();
for (const f of ALL_FORMS) { const l = FORMS.get(f.family); if (l) l.push(f); else FORMS.set(f.family, [f]); }
/** 그 물고기의 모든 모습(치어 · 어린 것 · 다 큰 종들) */
export const formsOf = (family: string): readonly AquaForm[] => FORMS.get(family) ?? [];

/** 도감 빈칸의 길잡이 — 어디서 잡히나 · 정성 얼마면 열리나 */
function dexHint(family: string, stage: 0 | 1 | 2, index: number): string {
  if (stage === 2) return index <= 0 ? "다 키우면 만나요" : `정성 ${careToOpen(index)} 넘게 키우면`;
  const spots = SPOTS.filter((s) => s.pool.some(([k]) => k === family)).map((s) => s.name);
  if (spots.length) return `${spots[0]}${spots.length > 1 ? ` 외 ${spots.length - 1}곳` : ""}에서 잡혀요`;
  // 때 손님 · 보름달 손님 · 주인 — 어느 낚시터 · 언제인지까지(2026-11-26 [사용자: "어디서 잡을 수 있어 ? 잡을 수 있는 조건이 안 보여"] — 예전엔 "때 손님 · 주인으로 와요"뿐이었다)
  // 이벤트 물고기 — 어느 낚시터 · 몇 % · 수조에 있는 동안엔 안 온다(lib/eventfish)
  const ev = eventOf(family);
  if (ev) { const sp = SPOTS.find((x) => x.key === ev.spot); return `이벤트 · ${sp?.name ?? ev.spot}(Lv.${sp?.minLevel ?? 1})에서 던질 때마다 ${Math.round(ev.chance * 100)}% · 수조에 있는 동안엔 안 오고, 보내 주면 다시 와요`; }
  const t = TIMED_FISH.find((x) => x.species === family) ?? MOON_FISH.find((x) => x.species === family);
  if (t) { const sp = SPOTS.find((x) => x.key === t.spot); return `${sp?.name ?? t.spot}(Lv.${sp?.minLevel ?? 1}) · ${t.always ? "아무 때나 드물게 오는 손님" : `${timedLabel(t)}에만 오는 손님`}${t.rare ? ` · 와도 ${Math.round(t.rare * 100)}%만 물어요` : ""}`; }
  const boss = BOSSES.find((b) => b.family === family);
  if (boss) return `${SPOTS.find((x) => x.key === boss.spot)?.name ?? boss.spot}의 주인(Lv.${boss.level})`;
  return "때 손님 · 주인으로 와요";
}

/** 만난 수 — 숫자 하나와 막대. 예전엔 설명 세 줄 속에 묻혀 있었다 */
export function DexTop({ met, all, released, combos, comboAll }: { met: number; all: number; released: number; combos: number; comboAll: number }) {
  return (
    <section className="aqua-card aqua-dex-top mt-3">
      <header><strong>만난 물고기</strong><small><b>{met.toLocaleString()}</b> / {all.toLocaleString()}</small></header>
      <i className="aqua-dex-bar" aria-hidden><b style={{ width: `${met / all * 100}%` }} /></i>
      <p className="aqua-note">치어 · 어린 모습 · 다 큰 모습이 각각 한 칸이에요 · 장식 조합 {combos}/{comboAll}{released > 0 && ` · 바다로 보내 준 물고기 ${released}마리`}</p>
    </section>
  );
}

export function DexFamily({ fam, shown, seen, released, open }: {
  fam: (typeof FAMILIES)[number]; shown: readonly AquaForm[]; seen: ReadonlySet<string>; released: number; open: boolean;
}) {
  const forms = formsOf(fam.key), mine = forms.filter((x) => seen.has(x.key)), met = mine.length, event = isEventFamily(fam.key);
  const best = mine.reduce<AquaForm | null>((m, x) => (!m || x.stage > m.stage || (x.stage === m.stage && x.grade > m.grade) ? x : m), null), face = best?.key ?? fam.finals[0].key;
  return (
    <details className={`aqua-card aqua-dex-fam ${met ? "" : "is-unmet"}`} open={open ? true : undefined}>
      <summary>
        <span className="aqua-dex-face">{!met && event ? <b aria-hidden>?</b> : <FishArt artKey={face} />}</span>
        <strong>{fam.name}</strong>
        <span className="aqua-dex-got"><i className="aqua-dex-bar" aria-hidden><b style={{ width: `${met / forms.length * 100}%` }} /></i><small>{met}/{forms.length}</small></span>
      </summary>
      {released > 0 && <p className="aqua-note">바다로 {released}마리 보내 줬어요</p>}
      {met > 0 && gimmickText(fam.key) && <p className="aqua-note aqua-gimmick"><b>특기</b> {gimmickText(fam.key)}</p>}
      {met > 0 && spoutOf(fam.key) && <p className="aqua-note aqua-gimmick"><b>분수</b> {spoutOf(fam.key)?.text}</p>}
      {met > 0 && sleepText(fam.key) && <p className="aqua-note aqua-gimmick"><b>잠</b> {sleepText(fam.key)}</p>}
      <div className="aqua-dex">
        {shown.map((form) => {
          const has = seen.has(form.key), idx = form.species ? fam.finals.findIndex((x) => x.key === form.species) : -1;
          return (
            <div key={form.key} className={has ? "" : "is-hidden"}>
              <span className="aqua-dex-pic">{has ? <FishArt hiRes artKey={form.key} /> : event ? <b aria-hidden>?</b> : <FishArt artKey={form.key} />}</span>
              <small>{has ? fishName(form) : "???"}</small>
              <span className={gradeClass(form.grade)}>{form.grade}</span>
              {event && <span className="aqua-grade is-event">이벤트</span>}
              {!has && <small className="aqua-dex-hint">{dexHint(fam.key, form.stage, idx)}</small>}
            </div>
          );
        })}
      </div>
    </details>
  );
}
