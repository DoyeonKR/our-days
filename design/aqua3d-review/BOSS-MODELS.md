# Boss model authoring

Two new assets only: `public/aqua/models/boss/boss_sanho.glb` and `boss_geomeun.glb`. Existing fish GLBs and game code are preserved. No commit or game activation is performed.

Built-in image generation prompts and source paths are in `boss-model-prompts.json`; raw wide four-view sheets and registered 1024px masks are in `boss-refs/`. Body reconstruction uses the existing V3 marching-cubes/Taubin/meshoptimizer approach. Thin appendages are authored as closed volumes, merged into one skinned mesh. One embedded 512px WebP atlas and one PBR material per asset.

Run with the bundled Node 22+ executable from the repository root:

1. `node design/aqua3d-review/boss-prepare.mjs`
2. `node design/aqua3d-review/boss-build.mjs`
3. `node design/aqua3d-review/boss-validate.mjs`
4. `node design/aqua3d-review/boss-review-serve.mjs`
5. Open `http://127.0.0.1:4199/design/aqua3d-review/boss-model-viewer.html`, export the actual WebGL renders, then run `node design/aqua3d-review/boss-import-renders.mjs <downloaded-zip>`.

The comparison uses the real code-built green sea turtle, not a substitute GLB. The review server copies and transpiles its read-only TypeScript sources into `boss-runtime/`, recording hashes in `boss-baseline-source.json`. Review-only import-path/catalog changes do not alter its geometry. Water-light shader injection is disabled to compare both models under the same neutral PBR lights.

`boss-models-validation.json` records compressed and expanded Khronos checks, texture dimensions, triangle count, byte size, exact joint names and five deformation poses. The validator cannot fully inspect meshopt data directly, so the second check uses decoded geometry; embedded WebP is decoded losslessly to PNG only in a private validation copy. Shipping assets retain meshopt, quantization and WebP.

See `boss-review-notes.json` for remaining appearance limitations. Visual approval stays pending; no likeness score is assigned.

## V4 주인 10종 (2026-12-07)

sanho · geomeun 뒤의 주인은 위의 boss-build 가 아니라 물고기 V4 빌더로 짓는다(자세가 늘 같은 물고기 몸이라).

| 주인 | 종 | 시트 |
|---|---|---|
| dolsoe 돌쇠 | fullred_guppy | boss-refs/boss_dolsoe-sheet.png |
| neuti 느티나무 잉어 | common_carp | boss-refs/boss_neuti-sheet.png |
| hongryeon 홍련 할멈 | showa_koi | boss-refs/boss_hongryeon-sheet.png |
| dammit 댐 밑의 쏘가리 | mandarin_fish | boss-refs/boss_dammit-sheet.png |
| gwihyang 돌아온 은빛 | salmon | boss-refs/boss_gwihyang-sheet.png |
| eunjasa 계곡의 은둔자 | lenok | boss-refs/boss_eunjasa-sheet.png |
| geurimja 밀림의 그림자 | altum_angel | boss-refs/boss_geurimja-sheet.png |
| eoreum 얼음 밑 산천어 | masu_salmon | boss-refs/boss_eoreum-sheet-prep.png(아래) |
| dodam 도담 가물치 | snakehead | boss-refs/boss_dodam-sheet.png |
| munji 용궁 문지기 | golden_dragonfish | boss-refs/boss_munji-sheet.png |

절차:

1. `node design/aqua3d-review/galapagos/v4-build.mjs boss_<key> <시트> --keep-median-fin` → `galapagos/v4-refs/boss_<key>-inspect.webp` 검수(ART-GUIDE 맨 위 규칙).
2. `node design/aqua3d-review/boss-v4-promote.mjs <key…>` — GLB 를 `public/aqua/models/boss/` 로 복사, 옆모습 카드(512, 기존 주인 카드와 같은 약 390px 채움) + sm, 리비전 출력.
3. 손으로 연결: `fishingworld.ts` BOSSES 의 `art` · `aquaimages.ts` BOSS_IMAGE_KEYS · `aqua3d/bosslook.ts` LOOKS · `aqua3d/model-revisions.ts` BOSS_MODEL_REVISIONS.
4. 게임 렌더러로 확인: `node design/aqua3d-review/tools/shoot.mjs survey keys=boss_<key>,… dir=/public/aqua/models/boss`.

V4 GLB 는 boss_geomeun 과 뼈 10개 이름 · 길이 정규화 · 앞 방향(+x) · 압축이 같아 `glb.load("boss")` → fishMotion 을 그대로 탄다.

**eoreum 시트 손질**: 은빛 배가 연회색 배경과 거의 같아 빌더의 배경 채우기가 배까지 먹었다(배에 구멍 · 떠 있는 지느러미). `boss-refs/sheet-bg-prep.mjs <시트> <출력> 3` 이 이웃 색 차이 3 이하로 배경만 따라 칠해 남색 기운이 도는 검정(8,8,26)으로 바꾼다. 무채색으로 칠하면 안 된다 — 빌더가 94% 넘게 무채색 배경인 세로줄을 칸 구분선으로 보고 지워서 얇은 지느러미 · 꼬리가 사라진다(채도 18 이면 배경으로는 채워지되 구분선으로는 안 센다). `v4-build.mjs` 는 고치지 않았다.

## 나머지 5종 (2026-12-08, README §10.43)

| 주인 | 방법 |
|---|---|
| baetmeori 뱃머리 영감 | V4 · `boss-refs/boss_baetmeori-sheet.png` |
| darwin 다윈의 청새치 | V4 · `boss-refs/boss_darwin-sheet-prep.png` — `node design/aqua3d-review/boss-refs/sheet-respace.mjs boss_darwin-sheet.png boss_darwin-sheet-prep.png 614,1289,1638,2066`(칸이 x 로 겹쳐 벌렸다) |
| byeol 별을 삼킨 자 | V4 · `boss-refs/boss_byeol-sheet-prep.png` — `sheet-bg-prep.mjs … 3`(어두운 배경) |
| bingbyeok 빙벽 밑의 대왕오징어 | `sheet-side-card.mjs boss_bingbyeok-sheet.png bingbyeok 1150`(카드) → `node design/aqua3d-review/ceph-v3-build.mjs boss_bingbyeok` → `ceph-v3/stage/boss_bingbyeok.glb` 를 `public/aqua/models/boss/` 로 복사, 리비전은 직접 sha256 앞 12자 |
| simyeon 심연의 크라켄 | 카드만 — `sheet-side-card.mjs boss_simyeon-sheet.png simyeon 760` |

## 다시 지은 둘 (2026-12-29, README §10.117 — 승인받아 게임에 넣음)

| 주인 | 방법 |
|---|---|
| geomeun 검은 파도 | 시트의 옆모습 한 칸(`boss-refs/boss_geomeun-side.png`)을 카드 빌더로 — `node design/aqua3d-review/boss-refs/card-boss.mjs --out design/aqua3d-review/out/boss_geomeun boss_geomeun`. V4 는 칸 순서(옆 · 앞 · 위 · 뒤)를 못 읽어 앞모습이 등에 붙는다 |
| sanho 산호 여왕 | 바다거북 빌더 + 등 위 산호(`boss-refs/coral-crown.mjs`) — `node design/aqua3d-review/galapagos/sculpt/turtles-build.mjs boss_sanho --out design/aqua3d-review/out/boss_sanho`. 뼈가 바다거북이라 `turtle.ts` 가 `seaturtlemotion.ts` 로 넘긴다 |

다시 넣을 때: GLB 를 `public/aqua/models/boss/` 로 복사하고 `model-revisions.ts` 의 BOSS_MODEL_REVISIONS(sha256 앞 12자)를 고친 뒤 `bosslook` · `bossart` · `crownseat` 테스트. 그림이 512px 를 넘으면 테스트가 막는다.

**입 다물리기(2026-12-31)** — boss_gwihyang(돌아온 은빛)은 시트대로 입을 벌린 채 지어져 있었다. 벌린 원본은 git `5f18aa2b` 의 `public/aqua/models/boss/boss_gwihyang.glb` 다. 값은 `mouths/shut.json`, 굽기는 `node design/aqua3d-review/mouths/shut-mouth.mjs <나올 폴더> boss_gwihyang`(원본은 도구가 그 커밋에서 꺼낸다). 구운 뒤 리비전과 `src/lib/aqua3d/mouth-lines.json` 의 선을 같이 고친다. 다문 것을 또 다물리지 않는다.
