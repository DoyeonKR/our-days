# 그림 요청 18장 (2026-12-14)

[사용자: "우리 이미지가 필요한 부분이 더 있을까 ? 아니면 개선이 필요한곳에 이미지는 ?" → "모두 다 만들어"]
게임에 빠진 그림은 없다. 아래는 **지금 그림이 틀렸거나 품질이 모자란 곳**을 고치는 그림이다. 이미지 생성은 다른 세션에서 하고, 받은 파일을 표의 경로에 그대로 저장한다(같은 이름의 옛 파일은 덮어쓴다).

| 묶음 | 장 수 | 왜 | 저장 경로 |
|---|---|---|---|
| 1. 해파리 기준 시트 | 2 | 받은 시트가 게임 종과 다르다(`jellyfish` 가 줄무늬 해파리, `moon_jelly` 가 평범한 보름달물해파리) | `design/aqua3d-review/classic/sheets/<key>-sheet.png` |
| 2. 갈라파고스 기준 시트 다시 | 6 | 2026-12-04 V4 검수 탈락 — 지금은 덜 정교한 조각 모델 | `design/aqua3d-review/galapagos/sheets/<key>-sheet.png` |
| 3. 범고래 새끼 · 어린 것 카드 | 2 | 다 큰 범고래 그림의 비율만 바꾼 임시 그림 | `design/aqua3d-review/orca-young/<key>.png` |
| 4. 수조 조명 견본 | 8 | 가게 칸이 CSS 그라디언트뿐 | `design/aqua-light/light_<key>.png` |

**진행(2026-12-14)**: 16/18장 받아 반영 — 남은 것은 수조 조명 `coral` · `glow` 두 장(받으면 `public/aqua/light/<key>.webp` 160px + `src/lib/aqualight.ts` 의 그 줄에 `art: true`). 갈라파고스 화이트팁은 새 시트로도 V4 검수 탈락(주둥이 끝 갈고리) — 옛 모델 그대로.

받은 그림은 눈으로 먼저 본다 — 틀리면 그 점을 프롬프트 끝에 못 박아 다시 뽑는다.

---

## 1 · 2. 기준 시트 (8장)

시트 프롬프트 = **공통 문장 + 고정 문장 + 묶음 문장 + ` Subject: ` + 개체 설명** 을 이어 붙여 한 번에 보낸다.

**공통 문장**(`galapagos-prompts.mjs` 의 `SHEET_STYLE`, 고치지 않는다)

```
Photorealistic natural-history reference sheet, flat even studio light, plain continuous uniform medium-grey #b8bfc9 background with NO vertical divider lines, NO borders, NO text, NO numbers, NO labels, NO shadows, NO water. Strictly ONE SINGLE HORIZONTAL ROW of exactly 4 side-by-side views of the SAME individual animal across the middle (NEVER stack views vertically): column 1 = exact left side view head RIGHT; column 2 = exact top dorsal view vertical head UP; column 3 = exact bottom ventral view vertical head UP; column 4 = exact front view facing camera. Clear empty grey gaps between the 4 columns, identical scale and markings, all fins, flippers and limbs fully spread, nothing cropped, true anatomical body width in the top, bottom and front views.
```

**고정 문장**(지난 시트들의 실패에서 나왔다 — 매번 붙인다)

```
Keep the plain medium-grey background everywhere: no black background, no glow halo spilling onto the background, no mist, no sparkles around the body. Body held dead straight in every view, never curved, twisted or seen at an angle. Every fin, tentacle and tail stays fully inside its own column with a wide empty grey gap; nothing reaches into the next column. Every part is attached to the body; no floating pieces.
```

### 1. 해파리 (2장)

**묶음 문장**

```
For this jellyfish the four columns are: column 1 = exact side view with the bell at the TOP and tentacles and oral arms hanging straight DOWN; column 2 = exact top view looking down onto the round bell; column 3 = exact bottom view looking up into the bell showing the mouth and oral arms; column 4 = side view rotated 90 degrees. Ignore the head-right and head-up rules. The translucent bell must still read clearly against the grey: give it a faint darker rim line and soft inner shading, never let it fade into the background.
```

| key | 이름 | 게임 등급 | Subject |
|---|---|---|---|
| `jellyfish` | 보름달물해파리 | 희귀 | Real adult moon jellyfish (Aurelia aurita): wide shallow translucent milky-white bell, four pale lilac horseshoe-shaped gonad rings clearly visible through the top of the bell, a fringe of very fine short marginal tentacles all around the bell edge, four short frilly oral arms hanging from the centre. NO stripes, NO long trailing thread tentacles, NO crescent moon, NO glow. |
| `moon_jelly` | 달빛 해파리 | 신화 | Mythical moonlight jellyfish designed on a real jellyfish body plan: tall rounded translucent pearly bell with a softly glowing pale-gold crescent moon shape floating inside the bell, faint silver radial canals, a ring of long fine silver thread tentacles hanging straight down about twice the bell height, four slender pearly oral arms in the centre. The glow stays INSIDE the bell only. Believable anatomy, not cartoon. |

### 2. 갈라파고스 6종 (2장 × 3 · 상어 4)

**묶음 문장**(V4 빌드가 깨진 이유를 적었다 — 매번 붙인다)

```
The body colour must contrast with the grey background on every edge: a clearly darker back and a crisp dark outline along the whole silhouette, matte skin, NO white specular highlights or bright reflections that could be mistaken for background. Fins have crisp edges and are joined to the body; the tail is joined to the body with no gap. Mouth closed, no teeth showing, no white patch on the jaw. In the top and bottom views the dorsal and anal fins are seen edge-on as thin lines in the body midline, never splayed sideways; pectoral fins spread flat to the sides.
```

| key | 이름 | 지난 실패 | Subject |
|---|---|---|---|
| `giant_trevally` | 자이언트 트레발리 | 은빛 몸이 배경으로 깎여 구멍 | Real adult giant trevally (Caranx ignobilis): massive deep body with a steep blunt head profile, gunmetal grey-olive back shading to dull pewter-silver flanks (NOT mirror-bright), dark speckles on the flank, a row of dark bony scutes along the tail base, sickle-shaped pectoral fins, dark grey forked tail. |
| `yellowfin_tuna` | 황다랑어 | 낫 지느러미가 위 · 앞 모습에서 옆으로 뻗음 | Real adult yellowfin tuna (Thunnus albacares): streamlined fusiform body, dark metallic blue back, yellow side stripe, dull silver belly with faint vertical lines, very long sickle-shaped yellow second dorsal and anal fins pointing straight up and straight down in the body plane, yellow finlets, crescent tail. In the top view the long fins are only a thin yellow line along the midline and the crescent tail is a thin vertical line. |
| `blacktip_reef_shark` | 블랙팁 리프 상어 | 턱 흰 조각 · 지느러미 번짐 · 꼬리 떨어짐 | Real adult blacktip reef shark (Carcharhinus melanopterus): sleek grey-brown shark, white belly with a soft (not patchy) boundary, short rounded snout, bold black tips on the first dorsal fin and lower tail lobe outlined by a thin pale band, black-tipped pectoral fins. |
| `whitetip_reef_shark` | 화이트팁 리프 상어 | 같음 | Real adult whitetip reef shark (Triaenodon obesus): slender grey shark, short broad blunt snout with small nasal flaps, bright white tips on the first dorsal fin and upper tail lobe with a dark outline so the white tips stay visible against the grey, a few dark spots on the flank, oval eyes. |
| `silky_shark` | 미흑점상어 | 같음 | Real adult silky shark (Carcharhinus falciformis): slim streamlined shark with smooth metallic bronze-grey skin, white belly, long rounded snout, small first dorsal fin set behind the very long narrow sickle-shaped pectoral fins, large eyes. |
| `galapagos_shark` | 갈라파고스 상어 | 같음 | Real adult Galápagos shark (Carcharhinus galapagensis): streamlined requiem shark, bronze-grey back, white belly, faint pale band on the flank, tall slightly falcate first dorsal fin, low interdorsal ridge, long pectoral fins, dusky (not black) fin tips. |

받은 시트 확인: 네 칸 한 줄(옆 · 위 · 아래 · 앞) · 같은 개체 · 같은 무늬 · 잘린 지느러미 없음 · 배경이 고른 회색 · 칸 사이가 비어 있음 · 몸 테두리가 배경과 또렷이 갈림.

---

## 3. 범고래 새끼 · 어린 것 카드 (2장)

프롬프트 = **물고기 공통**(`design/AQUARIUM-ART.md` 의 '물고기 공통', 아래 그대로) + 설명.

```
Photorealistic natural-history aquarium animal photography, scientifically credible anatomy, natural small eyes, real scales and skin microtexture, restrained wet specular highlights and soft upper-left daylight. NOT a character, NOT cartoon, NOT chibi, NOT an illustration, no oversized eyes, no human expressions. Single living animal in a neutral swimming pose, exact side view, HEAD POINTING RIGHT, tail LEFT. Whole body, tail and all fins fully visible, 10% empty padding on every side. True transparent background (PNG alpha), isolated cutout. No water, no bubbles unless stated, no scenery, no ground, no cast shadow, no text, border or watermark. 1024x1024. For mythical species only, use convincing live-action creature VFX anatomy, never cartoon styling.
```

| key | 이름 | 설명 |
|---|---|---|
| `fry_orca` | 범고래 치어 | Real newborn killer whale calf (Orcinus orca): short rounded body, proportionally large head and flippers, small curved dorsal fin, the white areas tinged pale orange-peach as in real newborn calves, black elsewhere, faint fetal fold lines on the flank. Matte skin with no white specular streaks. Same art direction as an adult orca photographed side-on. |
| `juv_orca` | 범고래 어린 물고기 | Real juvenile killer whale (Orcinus orca), about one third grown: longer body than the calf, white patches now clean white, small upright dorsal fin not yet tall, faint grey saddle behind the dorsal fin. Matte skin with no white specular streaks. |

---

## 4. 수조 조명 견본 (8장)

가게의 둥근 네모 칸(44px · 2배 화면이면 88px)에 들어간다. 작게 보여도 빛깔이 바로 읽혀야 한다.

**공통 문장**

```
Photorealistic close-up of the inside of an empty home aquarium lit by a special coloured light, square 1:1 (512x512). Clear water, fine pale sand floor in the bottom 25%, one small smooth stone and a single small plant silhouette at the side, light shafts and caustics coming from above. NO fish, NO animals, NO people, NO text, NO frame, NO glass reflections, NO border. The whole picture is dominated by the light colour described below so it reads instantly even when shown 44 pixels wide. Real underwater photography, not cartoon or illustration.
```

| key | 이름 | 가격 | 설명(빛) |
|---|---|---|---|
| `morning` | 아침 햇살 | 30,000 | Clean early-morning sunlight slanting in from the upper left: pale cream-yellow light at the top fading to clear sky-blue water and teal depths. |
| `sunset` | 노을 | 60,000 | Warm sunset light spreading across the water surface: golden orange at the top, coral-pink in the middle, deep plum-violet shadows below. |
| `moon` | 달빛 | 100,000 | Blue night with soft moonlight: one cool silvery-white beam from above, deep indigo-blue water, dark navy floor. |
| `coral` | 산호빛 | 160,000 | Light reflected off pink coral: soft blush-pink glow throughout, rose highlights on the sand, raspberry-magenta shadows. |
| `aurora` | 오로라 | 250,000 | Aurora light rippling through the water: mint-green ribbons and violet ribbons of light crossing, deep purple shadows at the bottom. |
| `glow` | 심해 발광 | 380,000 | Deep-sea bioluminescence: very dark water, glowing cyan-teal light rising from the sand in soft spots, faint floating cyan specks. |
| `galaxy` | 별빛 은하 | 600,000 | Starry purple night above the water: lavender light, tiny white star-like sparkles reflected on the surface, deep violet-black water below. |
| `palace` | 황금 용궁 | 900,000 | Golden light of an undersea dragon palace: rich warm gold glow from above, honey-amber water, deep bronze shadows, faint distant golden palace roof silhouette far in the background. |

받은 그림 확인: 물고기 · 글자 없음, 44px 로 줄여도 여덟 장이 서로 다른 색으로 읽힘.

---

## 받은 뒤 (그림을 받고 Claude 세션이 할 일)

| 묶음 | 할 일 |
|---|---|
| 1. 해파리 | 해파리는 V4 가 아니라 조각 빌더다 — `design/aqua3d-review/galapagos/sculpt/jelly-build.mjs` 를 새 시트에 맞춰 다시 짓고(새끼 · 어린 것 · 다 큰 셋), 카드 · 등록(`tools/card.mjs` → `tools/register.mjs`) |
| 2. 갈라파고스 6종 | `node design/aqua3d-review/galapagos/v4-build.mjs <key> <시트>` → `v4-refs/<key>-inspect.webp` 6방향 검수(`design/ART-GUIDE.md` 맨 위 규칙) → 통과한 것만 `promote-v4-batch.mjs <key…>`. 상어는 여전히 실패하면 지금 조각 모델을 그대로 둔다 |
| 3. 범고래 | 512px 투명 WebP + sm 192px 로 `public/aqua/fish/fry_orca.webp` · `juv_orca.webp`(+ `sm/`)를 덮고, 모델은 `orca-young-build.mjs` 그대로(비율 모델) |
| 4. 수조 조명 | 256px WebP 로 `public/aqua/light/<key>.webp`, `src/lib/aqualight.ts` 에 그림 경로 칸, 가게 칸(`.aqua-light-swatch`)이 그림을 쓰고 CSS 그라디언트는 그림이 없을 때만 |
| 공통 | aqua3d · 낚시 테스트 · `tsc --noEmit` · eslint → `design/ART-GUIDE.md` D10 진행 줄 → 사용자가 "배포"라고 하면 커밋 · push · Pages 확인 |

**롤백**: 그림 · 모델 파일과 앱 코드만 바뀐다. 되돌리는 커밋 하나를 main 에 올리면 옛 그림 · 모델로 돌아간다. 저장 데이터는 건드리지 않는다.
