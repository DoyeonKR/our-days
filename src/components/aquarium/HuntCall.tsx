"use client";

/* 사냥시키기(2026-12-28, lib/huntcall) — 범고래 · 북극곰 카드의 한 줄. 누가 먹힐지 먼저 보여 주고, 버튼을 누르면 확인 뒤 그 한 마리가 정말로 사라진다.
 * 규칙 · 횟수는 lib, 저장은 부모(AquariumGame 의 act). 여기는 그리기뿐이다. */
import { ActionButton } from "@/components/AppButtons";
import { FishArt } from "@/components/AquaArt";
import { fishArtKey, fishCm, fishMorph, fishName, fishNick, speciesOf, familyOf, type AquaFish, type AquaState } from "@/lib/aquarium";
import { fmtCm } from "@/lib/fishingworld";
import { HUNT_CALLS_PER_DAY } from "@/lib/huntcall";
import { josa } from "@/lib/josa";

export function HuntCall({ f, a, prey, left, busy, hunting, onHunt }: {
  f: AquaFish; a: AquaState; prey: AquaFish | null; left: number; busy: boolean;
  /** 사냥 장면이 도는 중 — 끝날 때까지 다음 사냥을 못 시킨다(장면은 한 번에 하나라 건너뛴다) */
  hunting: boolean;
  onHunt: (prey: AquaFish) => void;
}) {
  if (f.stage === 0) return <p className="aqua-note aqua-hunt-note">아직 어려서 사냥을 못 해요 — 자라면 시킬 수 있어요.</p>;
  if (left <= 0) return <p className="aqua-note aqua-hunt-note">배가 불러요 — 오늘은 {HUNT_CALLS_PER_DAY}마리를 다 먹었어요. 내일 다시 사냥해요.</p>;
  if (!prey) return <p className="aqua-note aqua-hunt-note">노려보고 있지만 잡아먹을 만큼 작은 물고기가 없어요.</p>;
  const nick = fishNick(a, prey.id), grade = speciesOf(prey.species)?.grade ?? familyOf(prey.family)?.finals[0].grade;
  return (
    <div className="aqua-hunt" role="group" aria-label="사냥시키기">
      <span className="aqua-thumb"><FishArt artKey={fishArtKey(prey)} morph={fishMorph(a, prey)} /></span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate">다음 먹이 · {nick ?? fishName(prey)}</strong>
        <small className="aqua-note block">제일 약한 한 마리 · {grade} · {fmtCm(fishCm(prey))} · 오늘 {left}번 남음</small>
      </span>
      <ActionButton className="is-danger" disabled={busy || hunting} onClick={() => onHunt(prey)}>{hunting ? "사냥 중" : "사냥시키기"}</ActionButton>
    </div>
  );
}

/** 확인창 글 — 이름을 지어 준 물고기면 그 이름으로 부른다 */
export function huntQuestion(a: AquaState, pred: AquaFish, prey: AquaFish) {
  const nick = fishNick(a, prey.id), name = nick ? `${nick}(${fishName(prey)})` : fishName(prey);
  return {
    message: `${josa(fishNick(a, pred.id) ?? fishName(pred), "이/가")} ${josa(name, "을/를")} 잡아먹게 할까요?`,
    detail: "정말로 수조에서 사라지고 되돌릴 수 없어요. 하트도 받지 않아요. 추모 칸과 도감 기록은 남아요.",
    confirmText: "사냥시키기",
    danger: true,
  };
}
