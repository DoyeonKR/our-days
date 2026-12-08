# 이무기의 못 — 그림 생성 프롬프트 (2026-12-08)

새 낚시터 '이무기의 못 · 제주 용연'에 필요한 그림이다. 이미지 생성은 다른 세션에서 하고, 받은 파일을 아래 경로에 그대로 저장한다.
게임 쪽 뼈대(규칙 · 화면)는 `src/lib/imugi.ts` 의 `IMUGI_ON` 스위치 뒤에 먼저 들어가 있다 — 그림이 다 오면 스위치를 켠다(아래 '받은 뒤').

## 필요한 그림 (10장)

| 무엇 | 파일 | 크기 |
|---|---|---|
| 개체 기준 시트 8장 | `design/aqua3d-review/imugi/sheets/<key>-sheet.png` | 가로로 긴 한 장(네 칸 한 줄) |
| 낚시터 배경 1장 | `design/fishing-review/spot_yongyeon.png` | 1024x1280 |
| 부적 아이콘 1장 | `design/fishing-review/charm_imugi.png` | 1024x1024, 투명 배경 |

시트 한 장으로 성체 · 어린 것 · 치어 모델과 카드가 함께 나온다(V4 빌드). 카드 그림을 따로 그리지 않는다.

## 1. 개체 기준 시트 (8장)

모든 시트는 **공통 문장 + 고정 문장 + ` Subject: ` + 개체 설명** 을 이어 붙여 한 번에 보낸다.

**공통 문장**(갈라파고스 시트와 같은 `SHEET_STYLE`, 고치지 않는다)

```
Photorealistic natural-history reference sheet, flat even studio light, plain continuous uniform medium-grey #b8bfc9 background with NO vertical divider lines, NO borders, NO text, NO numbers, NO labels, NO shadows, NO water. Strictly ONE SINGLE HORIZONTAL ROW of exactly 4 side-by-side views of the SAME individual animal across the middle (NEVER stack views vertically): column 1 = exact left side view head RIGHT; column 2 = exact top dorsal view vertical head UP; column 3 = exact bottom ventral view vertical head UP; column 4 = exact front view facing camera. Clear empty grey gaps between the 4 columns, identical scale and markings, all fins, flippers and limbs fully spread, nothing cropped, true anatomical body width in the top, bottom and front views.
```

**고정 문장**(이번 세션의 실패에서 나왔다 — 매번 붙인다)

```
Keep the plain medium-grey background even though the creature glows or is dark: no black background, no glow halo spilling onto the background, no mist, no sparkles around the body. Body held dead straight in every view, never coiled, curved, twisted or seen at an angle. Every whisker, barbel, fin and tail stays fully inside its own column with a wide empty grey gap; nothing reaches into the next column. Mythical Korean legend creature designed on a real fish body plan, believable anatomy, no legs, no arms, no wings, no human features.
```

**개체 설명**(Subject)

| key | 이름 | 등급 | Subject |
|---|---|---|---|
| `water_imugi` | 이무기 | 태초 | A Korean imugi, a great water serpent that has not yet become a dragon, built on a giant oarfish and moray eel body: very long slender eel body about twelve times longer than deep, smooth jade-green to pearl-white iridescent scales, a continuous low translucent pale-gold dorsal fin ribbon running from head to tail tip, two tiny blunt horn nubs on the head, a short soft beard under the jaw, calm amber eyes, small paired pectoral fins. Body laid out completely straight like a ruler in the side, top and bottom views. |
| `sansin_sturgeon` | 산신령 철갑상어 | 신화 | A mountain-spirit sturgeon built on a real Amur sturgeon body: long armoured body with five rows of bony scutes, pale silver-white skin with faint cloud-like grey marbling, a long pointed snout with four very long flowing white barbels like an old man's beard (barbels hang straight down and stay inside the column), shark-like upturned tail. |
| `unmu_trout` | 운무 산천어 | 신화 | A cloud-mist masu trout built on a real masu salmon (cherry trout) body: slim silver body with soft pale-blue parr marks shaped like drifting clouds, a faint rose-pink lateral stripe, translucent misty white fins, small adipose fin, dark eye. |
| `yeouiju_goldfish` | 여의주 금붕어 | 전설 | A wish-pearl goldfish built on a real oranda goldfish body: rounded deep body with red-orange and gold metallic scales, a smooth pearl-white raised head hood shaped like a single round pearl (the yeouiju) on top of the head, long flowing double tail fanned flat and fully visible, long dorsal fin. |
| `baengnyeon_koi` | 백련 잉어 | 전설 | A white-lotus koi built on a real Nishikigoi koi body: pure snow-white body, a few soft lotus-pink patches shaped like lotus petals along the back, pink-tipped fins with white edges, two short barbels, large clean scales. |
| `geumbi_mandarin` | 금비늘 쏘가리 | 전설 | A golden-scaled mandarin fish built on a real Siniperca scherzeri (Korean mandarin fish, ssogari) body: deep-bodied predatory fish with a big mouth, spiny dorsal fin, the usual leopard-like rosette pattern but in bright metallic gold on a warm brass-yellow body, golden fins with dark rosette dots. |
| `dokkaebi_ricefish` | 도깨비불 송사리 | 영웅 | A goblin-fire ricefish built on a real Korean ricefish (Oryzias) body: tiny slim fish with an upturned mouth and big eyes, translucent pale body with a row of small round blue-green luminous spots along each flank (drawn as coloured spots on the skin, no light spill onto the background), clear fins. |
| `angae_catfish` | 안개 메기 | 영웅 | A fog catfish built on a real Far Eastern catfish (Silurus asotus) body: long flattened head, smoky grey translucent skin with soft darker cloudy blotches, wide mouth with two long barbels and two short chin barbels (barbels point forward and stay inside the column), long low anal fin. |

받은 시트는 눈으로 확인한다: 네 칸 한 줄(옆 · 위 · 아래 · 앞), 같은 개체 · 같은 무늬, 잘린 지느러미 없음, 배경이 고른 회색, 칸 사이가 비어 있음. 틀리면 그 점을 Subject 끝에 영어로 못 박아 다시 뽑는다.

## 2. 낚시터 배경 (1장)

**공통 문장 + 설명** 을 이어 붙인다.

**공통 문장**(`design/FISHING-ART.md` 의 낚시터 공통, 고치지 않는다)

```
Premium hand-painted mobile fishing game background, portrait 4:5 (1024x1280), viewed from the shore looking out over the water. Horizon at about 34% from the top: scenery and sky above it, a wide calm open water surface filling the lower 66%. The water surface must stay open and uncluttered because the bobber, fishing line and fish shadow are drawn on top in the game. No people, no fishing rod, no boats in the middle, no fish, no text, no UI, no border, no watermark.
```

| key | 이름 | 설명 |
|---|---|---|
| `spot_yongyeon` | 이무기의 못 · 제주 용연 | Real Korean place: Yongyeon pond in Jeju City, the deep "dragon pool" of the Hancheon stream where, in legend, a dragon lived. A still jade-green pool held between tall dark volcanic basalt cliffs draped with green vines and pine trees, the gentle arch of the Yongyeon suspension footbridge far in the distance, soft morning mist lying low over the far water, a few pale stone lanterns on the far cliff top, cool quiet light with a faint mysterious glow under the far mist. No dragon or creature visible in the picture. |

## 3. 부적 아이콘 (1장)

**공통 문장 + 설명.**

**공통 문장**(`design/FISHING-ART.md` 의 장비 공통, 고치지 않는다)

```
Premium hand-painted mobile game item icon, cute but believable, glossy rich shading, soft light from the upper left, clean readable silhouette at 52 pixels. Single object drawn diagonally, whole object inside the image with 10% empty padding on all sides. True transparent background (PNG alpha). No hands, no water, no scenery, no cast shadow, no text, no border, no watermark. 1024x1024.
```

| key | 이름 | 설명 |
|---|---|---|
| `charm_imugi` | 부적 | A traditional Korean yellow paper talisman (bujeok) with bold red brush-stroke symbols that are abstract swirls and a stylised dragon-cloud shape (no readable letters or characters), tied with a short red cord to a small fishing hook, the paper slightly curled. |

## 받은 뒤 (그림을 받고 Claude 세션이 할 일)

1. 시트 8장: 종마다 `node design/aqua3d-review/galapagos/v4-build.mjs <key> design/aqua3d-review/imugi/sheets/<key>-sheet.png` → `v4-refs/<key>-inspect.webp` 검수(`design/ART-GUIDE.md` 맨 위 규칙) → `promote-v4-batch.mjs <key…>`. 어두운 개체가 배경으로 깎이면 `boss-refs/sheet-bg-prep.mjs`, 칸이 겹치면 `boss-refs/sheet-respace.mjs` 를 먼저 쓴다(README §10.43).
2. 배경 · 아이콘: `node scripts/fishing-art.mjs` 의 처리와 같은 크기 · 형식으로 `public/fishing/spot_yongyeon.webp` · `charm_imugi.webp`. ⚠ `sync` 는 릴 그림을 지우므로 돌리지 않는다(§10.43).
3. `src/lib/imugi.ts` 의 `IMUGI_ON = true` 와, 그 파일 머리 주석의 켜는 순서(그림 · 모델 목록, 서버 계열 목록 migration).
