"use client";

/* 사냥시키기 · 싸움 붙이기(2026-12-28 · 고르기 2026-12-29, lib/huntcall · lib/brawl) — 물고기 카드의 한 칸.
 * 범고래 · 북극곰은 먹이를 크기 상관없이 고르고(작은 놈은 바로 사냥, 큰 놈은 싸움), 이빨이나 집게가 있는 다른 물고기는 몸집이 비슷한 맞수를 고른다.
 * 누가 사라질 수 있는지 승산과 함께 먼저 보여 주고, 확인창을 지나야 정말로 붙는다. 규칙 · 횟수는 lib, 저장은 부모(AquariumGame 의 act). 여기는 그리기뿐이다. */
import { useState } from "react";
import { ActionButton } from "@/components/AppButtons";
import { FishArt } from "@/components/AquaArt";
import { fishArtKey, fishCm, fishMorph, fishName, fishNick, fighterOf, speciesOf, familyOf, type AquaFish, type AquaState, type FightChoice } from "@/lib/aquarium";
import { isArmed, isEasyPrey, isGentle, oddsWord } from "@/lib/brawl";
import { fmtCm } from "@/lib/fishingworld";
import { HUNT_CALLS_PER_DAY } from "@/lib/huntcall";
import { josa } from "@/lib/josa";

const label = (a: AquaState, f: AquaFish) => fishNick(a, f.id) ?? fishName(f);
/** 바로 사냥인가(싸움 없이) */
const easy = (pred: AquaFish, prey: AquaFish) => isEasyPrey(fighterOf(pred), fighterOf(prey));

export function HuntCall({ f, a, mode, choices, left, busy, hunting, onGo }: {
  f: AquaFish; a: AquaState;
  /** hunt = 범고래 · 북극곰(크기 상관없이) · fight = 그 밖의 무기 있는 물고기(맞수만) */
  mode: "hunt" | "fight";
  /** 고를 수 있는 상대 — 이길 가망이 큰 것부터. 맨 앞이 미리 골라져 있다 */
  choices: FightChoice[];
  left: number; busy: boolean;
  /** 장면이 도는 중 — 끝날 때까지 다음을 못 시킨다(장면은 한 번에 하나라 건너뛴다) */
  hunting: boolean;
  onGo: (target: AquaFish, odds: number) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null), [open, setOpen] = useState(false);
  const hunt = mode === "hunt";
  if (f.stage === 0) return hunt ? <p className="aqua-note aqua-hunt-note">아직 어려서 사냥을 못 해요 — 자라면 시킬 수 있어요.</p> : null;
  if (!choices.length) return hunt ? <p className="aqua-note aqua-hunt-note">노려보고 있지만 사냥할 만한 물고기가 없어요.</p> : null;
  if (left <= 0) return <p className="aqua-note aqua-hunt-note">{hunt ? `배가 불러요 — 오늘은 ${HUNT_CALLS_PER_DAY}번을 다 사냥했어요.` : `지쳤어요 — 오늘은 ${HUNT_CALLS_PER_DAY}번을 다 싸웠어요.`} 내일 다시 할 수 있어요.</p>;
  // 고른 상대가 그 사이 사라졌으면 맨 앞으로 돌아간다
  const now = choices.find((x) => x.fish.id === picked) ?? choices[0], prey = now.fish, brawl = !easy(f, prey);
  const grade = speciesOf(prey.species)?.grade ?? familyOf(prey.family)?.finals[0].grade;
  return (
    <div className="aqua-hunt-box" role="group" aria-label={hunt ? "사냥시키기" : "싸움 붙이기"}>
      <div className="aqua-hunt">
        <span className="aqua-thumb"><FishArt artKey={fishArtKey(prey)} morph={fishMorph(a, prey)} /></span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate">{brawl ? "맞수" : "먹이"} · {label(a, prey)}</strong>
          <small className="aqua-note block">{grade} · {fmtCm(fishCm(prey))} · 오늘 {left}번 남음</small>
          <Odds odds={now.odds} brawl={brawl} />
        </span>
        <ActionButton className="is-danger" disabled={busy || hunting} onClick={() => onGo(prey, now.odds)}>{hunting ? "장면 중" : brawl ? "싸움 붙이기" : "사냥시키기"}</ActionButton>
      </div>
      {choices.length > 1 && (
        <details className="aqua-hunt-pick" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary>{hunt ? "다른 먹이 고르기" : "다른 맞수 고르기"} · {choices.length}마리</summary>
          {open && (
            <div className="aqua-hunt-list" role="radiogroup" aria-label={hunt ? "먹이 고르기" : "맞수 고르기"}>
              {choices.map((x) => (
                <button key={x.fish.id} type="button" role="radio" aria-checked={x.fish.id === prey.id} className={`tap ${x.fish.id === prey.id ? "is-on" : ""}`} onClick={() => setPicked(x.fish.id)}>
                  <span className="aqua-thumb"><FishArt artKey={fishArtKey(x.fish)} morph={fishMorph(a, x.fish)} /></span>
                  <span className="min-w-0 flex-1"><b className="block truncate">{label(a, x.fish)}</b><small className="aqua-note block">{fmtCm(fishCm(x.fish))}</small></span>
                  <Odds odds={x.odds} brawl={!easy(f, x.fish)} />
                </button>
              ))}
            </div>
          )}
        </details>
      )}
    </div>
  );
}

function Odds({ odds, brawl }: { odds: number; brawl: boolean }) {
  if (!brawl) return <span className="aqua-odds">바로 사냥</span>;
  const p = Math.round(odds * 100);
  return <span className={`aqua-odds ${odds >= 0.6 ? "is-good" : odds >= 0.4 ? "is-even" : "is-bad"}`}>{odds >= 1 ? oddsWord(odds) : `승산 ${p}% · ${oddsWord(odds)}`}</span>;
}

/** 확인창 글 — 이름을 지어 준 물고기면 그 이름으로 부른다. 싸움이면 내 쪽이 사라질 수도 있다고 분명히 말한다 */
export function huntQuestion(a: AquaState, pred: AquaFish, prey: AquaFish, odds: number) {
  const me = label(a, pred), nick = fishNick(a, prey.id), name = nick ? `${nick}(${fishName(prey)})` : fishName(prey), keep = "되돌릴 수 없고 하트도 받지 않아요. 추모 칸과 도감 기록은 남아요.";
  if (easy(pred, prey)) return { message: `${josa(me, "이/가")} ${josa(name, "을/를")} 잡아먹게 할까요?`, detail: `정말로 수조에서 사라져요. ${keep}`, confirmText: "사냥시키기", danger: true };
  const p = Math.round(odds * 100);
  return {
    message: `${josa(me, "이/가")} ${josa(name, "과/와")} 싸우게 할까요?`,
    detail: isGentle(prey.family) ? `${josa(name, "은/는")} 순해서 맞서 싸우지 못해요 — 덩치가 커도 ${josa(me, "이/가")} 이겨요. 정말로 수조에서 사라져요. ${keep}`
      : `승산 ${p}% — 지면 ${josa(me, "이/가")} ${isArmed(prey.family) ? "잡아먹혀" : "쓰러져"} 사라져요. 이겨도 ${josa(name, "은/는")} 사라져요. ${keep}`,
    confirmText: "싸움 붙이기", danger: true,
  };
}
