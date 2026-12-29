# 그림이 없던 3종 — 직접 그려서 지었다 (2026-12-29)

처음엔 여기에 이미지 생성 문장을 적고 그림을 부탁했다. 사용자가 "그림도 이제 니가 직접 그려야 한다고" 라고 해서 부탁을 거두었다. **앞으로 기준 그림이 없으면 부탁하지 않고 직접 그린다.**

| 종 | 그린 그림 | 그리고 짓는 파일 | 지금 상태 |
|---|---|---|---|
| 오로라 가오리 | `design/aqua3d-review/drawn/aurora_ray-drawn.webp` | `drawn/aurora-ray.mjs` → `galapagos/sculpt/rays-build.mjs aurora_ray` | 승인받아 게임에 넣음 |
| 어린 만타(치어 · 중간) | `drawn/manta-drawn.webp` | `drawn/manta.mjs` → `rays-build.mjs fry_manta juv_manta` | 〃 |
| 어린 뱀장어 | `drawn/juv_eel-drawn.webp` | `drawn/eel.mjs juv_eel` | 〃 |

비교 그림(그린 그림 · 새 모델 · 예전 모델 · 비슷한 물고기): `design/aqua3d-review/drawn/review-drawn.webp`

## 그리는 법

- 그림은 사진이 아니라 식으로 칠한 살갗이다. 색은 게임 카드에서 재고(`drawn/kit.mjs` 의 `readCard`), 몸 비율 · 무늬 자리는 실제 종에서 잡는다. 오로라 가오리는 상상의 종이라 몸은 매가오리, 무늬는 카드를 따랐다.
- 위 · 아래 그림을 굽는다: `node design/aqua3d-review/drawn/sheet.mjs design/aqua3d-review/drawn/manta.mjs <나올.png>` · 뱀장어는 `node design/aqua3d-review/drawn/eel.mjs sheet <나올.png>`
- 모델은 그 그림과 **같은 함수**로 칠한다. 그림을 따로 오려 붙이지 않으므로 좌우가 맞고 비스듬한 카드의 뒤틀림이 없다.
- ⚠ `rays-build.mjs` 는 `--out` 이 없으면 `public/` 을 바로 덮는다. 승인 전에는 꼭 `--out design/aqua3d-review/out/<종>` 을 붙인다.

## 등록하며 같이 한 일 — 다음에도 이 순서

1. `galapagos/sculpt/rigs.json` 에 `aurora_ray`(뼈 40 · 텍스처 1024), `fry_manta` · `juv_manta`(뼈 42 · 텍스처 1024) 를 더했다. 이 줄이 없으면 512px 상한에 걸린다.
2. 어린 뱀장어는 게임이 `face-profiles.json` 으로 입속 조각을 덧붙인다(새 모델에서도 겉모습은 그대로다 — 붙인 것과 뺀 것을 나란히 봤다). 그대로 두면 먹을 때 입을 벌린다.
3. `out/<종>/<종>.glb` 를 `public/aqua/models/fish/` 로 옮기고 `tools/register.mjs` 를 빌더마다 차례로 돌린 뒤, 게임 수조에서 다시 봤다.
4. `longbody/straight.mjs` 는 종을 적지 않고 돌리면 옛 커밋의 어린 뱀장어로 `public/` 을 덮는다. 기본 목록에서 `juv_eel` 을 뺐다.
