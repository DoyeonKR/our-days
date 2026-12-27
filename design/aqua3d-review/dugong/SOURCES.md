# 듀공(*Dugong dugon*) — 기준 사진 출처

2026-12-28 [사용자: "듀공도 만들어서 배포해 그리고 기준이미지에 머델 나한테 보여줘"].
사진은 **비율 · 자세 · 색을 눈으로 보는 데만** 썼다. 픽셀 · 텍스처로 쓰지 않았고, 사진 파일은 저장소에 넣지 않았다.
모델은 `dugong-build.mjs`(SDF 조각 → `galapagos/sculpt/fishkit.mjs`)가 숫자로 짓는다.

| 본 것 | 파일(Wikimedia Commons) | 찍은 이 | 사용 허락 |
|---|---|---|---|
| 온몸 옆모습 | https://commons.wikimedia.org/wiki/File:Dugong_dugon.jpg | Geoff Spiby | CC BY-SA 3.0 |
| 머리 · 주둥이 | https://commons.wikimedia.org/wiki/File:Dugong_dugon_in_Egypt_168378319.jpg | Jean-Paul Boerekamps | CC0 |
| 어미와 새끼 | https://commons.wikimedia.org/wiki/File:Dugong.jpg | Ranveig | 퍼블릭 도메인 |
| 꼬리 | https://commons.wikimedia.org/wiki/File:Dugong._Seekuh._Дюгонь._Rotes_Meer.._DSCF0899WI.jpg · 같은 이름의 `DSCF0900WI` | Kora27 | CC BY-SA 4.0 |

## 사진에서 가져온 특징

- 매너티와 다른 점: 갈라진 돌고래 꼬리(주걱 꼬리가 아니다) · 아래로 꺾인 넓은 주둥이 · 발톱 없는 짧은 앞지느러미발 · 등지느러미 없음 · 매끈하고 날씬한 몸.
- 색: 갈회색, 배는 조금 밝다. 어른은 등에 옅은 흉터, 새끼는 더 밝고 흉터가 없다.

## 다시 짓기

```bash
node design/aqua3d-review/dugong/dugong-build.mjs dugong juv_dugong fry_dugong
```

지은 뒤 `tools/card.mjs` → `tools/register.mjs --sheet design/aqua3d-review/dugong/review-dugong.webp --by design/aqua3d-review/dugong/dugong-build.mjs dugong juv_dugong fry_dugong`.
