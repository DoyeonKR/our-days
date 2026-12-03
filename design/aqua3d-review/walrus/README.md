# 바다코끼리(`walrus`) 22관절 조각 · 움직임 업그레이드 (2026-12-03)

## 무엇이 틀렸었나
- 옛 모델(`polar/walrus-build.mjs`, 10관절)은 목·손목·뒷지느러미 관절이 없어 해변 걷기 8칸(`walrus-before-walk.jpg`)이 전부 정지된 박제처럼 보였고, `measure.mjs`에서도 네발 뼈가 없어 걸음을 잴 수 없었다.
- 수중 유영(`walrus-before-swim.jpg`)도 뒷지느러미 좌우 교대 추진이 거의 보이지 않았다.

## 바꾼 것
- **몸** (`design/aqua3d-review/walrus/walrus-build.mjs`): SDF 조각 + 22관절(`spine_0`, `neck_1..2`, `spine_1..5`, `fin/fin_tip/paw/blade` × 2, `leg/ankle/toe` × 2), `1024×1024` 텍스처. 어른(`6788 tris`, 152KB)·어린 것(`6788 tris`, 145KB)·새끼(`6368 tris`, 149KB, 엄니 없음·큰 둥근 머리·짙은 솜털) 3나이 별도 생성.
- **움직임** (`src/lib/aqua3d/walrusmotion.ts`): 땅에서는 뒷지느러미를 앞으로 돌려 네 지느러미로 상체를 세우고 두 뼈 IK로 발이 미끄러지지 않게 사족 보행(`WALRUS_DUTY = 0.68`). 물속에서는 넓은 뒷지느러미 좌우 교대 추진 + 하체 S자 파동, 앞지느러미 조향.
- **길** (`src/lib/shrimp.ts`): `walk: true, fours: true, landStand: 0.55, restThick: 1, speed: 0.16, pace: 0.65`.

## 전 → 후 (`measure.mjs walrus`)
- 네발 관절: 10관절(측정 불가) → **22관절** (떠 있는 부품 0)
- 딛은 발 미끄러짐(가운데값): 측정 불가 → **0.01배** (어른·어린 것·새끼 모두, 기준 `< 0.1배`)
- 몸 맨 아래 높이: 측정 불가 → **-0.13 ~ -0.13** (길 높이 `0.12 ~ 0.13` 일치)
- 발 들린 높이: 0 → **0.028 / 0.029 / 0.009 / 0.011**
- 꼿꼿이 선 몫(`upright`): **0%**
- 6단계 헤엄 빠르기 가운데: `0.00` → **`0.11` 몸길이/초**
- 9단계 뭍에서 걷는 몫: `12%` → **`28%`** (걷는 빠르기 `0.39` → **`0.06`** 묵직한 보행)

## 검수 시트
- `design/aqua3d-review/walrus/review-1203.webp` (7방향 쉬는 자세 · 6방향 머리 확대 · 8칸 걷기 · 8칸 헤엄)

## 확인 안 한 것
- 진짜 휴대폰 화면, 로컬 dev 브라우저 직접 플레이, Khronos `glTF-Validator` (VM에 미설치).

## 되돌리는 법
- `git revert <commit>` 또는 옛 `node design/aqua3d-review/polar/walrus-build.mjs` 재실행 후 `register.mjs` 재등록.
