"use client";

/* 사진 출처(2026-12-28) — 낚시터에 더한 물고기의 살갗은 실제 사진에서 옮겼다. 사진마다 작가 · 조건 · 원본 자리를 앱 안에서 볼 수 있어야 한다(CC BY 계열의 약속).
 * 수조 › 도감 맨 아래에서 펼칠 때만 받는다(next/dynamic) — 목록 글이 수조 묶음에 실리지 않게. 목록은 lib/photocredits(구워진 것). */
import { FAMILIES } from "@/lib/aquarium";
import { PHOTO_CREDITS, licenseName, licenseUrl } from "@/lib/photocredits";

const nameOf = new Map(FAMILIES.map((f) => [f.key, f.name]));

export default function PhotoCredits() {
  return (
    <>
      <p className="aqua-note">
        아래 물고기 {PHOTO_CREDITS.length}종은 실제 사진을 오려 색을 고치고, 가려진 지느러미 · 수염 · 눈은 새로 그려 3D 모델과 그림으로 만들었어요. 원본 그대로가 아니에요.
      </p>
      <p className="aqua-note mt-2">
        조건에 SA 가 있는 사진으로 만든 모델과 그림은 같은 조건으로 나눠요. NC 가 있는 사진은 돈을 버는 데 쓰지 않아요.
      </p>
      <ul className="aqua-credits">
        {PHOTO_CREDITS.map((c) => (
          <li key={c.key}>
            <strong>{nameOf.get(c.key) ?? c.key}</strong>
            <span>{c.by ?? "이름을 남기지 않은 분"}{c.note ? ` · ${c.note}` : ""}</span>
            <span>
              <a className="tap" href={c.page} target="_blank" rel="noreferrer" aria-label={`${nameOf.get(c.key) ?? c.key} 원본 사진 보기`}>원본 사진</a>
              <a className="tap" href={licenseUrl(c.license)} target="_blank" rel="noreferrer license">{licenseName(c.license)}</a>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
