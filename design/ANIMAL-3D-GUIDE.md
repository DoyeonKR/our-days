# 수조 동물 3D · 움직임 지침서 — 어떤 AI 든 이대로 하면 된다 (2026-12-03)

[사용자: "너가하는 것 만큼 다른 ai 도 잘할 수 있게 지침서나 프롬프트를 알려줘"]

북극곰(`design/aqua3d-review/polarbear/`)과 바다이구아나(`design/aqua3d-review/marineiguana/`)를 이 순서로 고쳤다. 둘 다 앞 판은 "실제 생체역학 기반 18관절 사족보행"이라고 적혀 있었지만, 실제로 찍어 보면 곰은 앞다리가 셋이고 이구아나는 꼬리 끝으로 서서 걸었다. **적은 말이 아니라 찍은 그림과 잰 숫자로 일한다 — 이 문서의 전부다.**

---

## 1. 복사해서 붙여 넣는 프롬프트

`〈 〉` 안만 바꿔서 쓴다. 이 저장소를 열 수 있는 AI(Codex · Gemini · Claude 등)용이다.

### A. 이미 있는 동물을 고칠 때

```text
이 저장소의 수조 동물 〈갈라파고스 바다사자 / galapagos_sea_lion〉 를 고쳐 줘. 불만: 〈모래사장에서도 헤엄치는 자세 그대로 누워 있어. 실제처럼 앞지느러미로 상체를 세우고 걸어야 해〉

먼저 design/ANIMAL-3D-GUIDE.md 를 처음부터 끝까지 읽고 그 순서(3절)대로 해. 특히:
1. 고치기 전에 tools/shoot.mjs 로 찍은 그림을 네 눈으로 열어 보고, tools/measure.mjs 숫자를 적어. 무엇이 왜 틀렸는지 그림의 어느 칸인지 짚어서 먼저 말해.
2. 몸이 틀렸으면 움직임으로 가리지 말고 몸부터 다시 지어. 어떤 방법으로 지을지는 2절 표에서 골라.
3. 고친 뒤 같은 명령으로 다시 찍고 다시 재서, 전 · 후를 나란히 보여 줘.
4. 4절의 합격 기준을 하나라도 못 넘으면 게임에 넣지 말고 다시 해. 기준이나 테스트 숫자를 낮춰서 통과시키지 마.
5. 안 해 본 것은 "확인 안 함"이라고 써. 찍어 보지 않은 것을 됐다고 하지 마.
끝나면 6절 양식으로 한국어로 보고해.
```

### B. 새로 지을 때 (이미 게임에 등록된 종의 모델)

```text
이 저장소의 수조 동물 〈수달 / otter〉 의 3D 모델과 움직임을 새로 만들어 줘.

design/ANIMAL-3D-GUIDE.md 를 다 읽고 그대로 해.
- 2절 표에서 이 동물에 맞는 방법을 골라. 가장 가까운 예제 빌더를 열어 구조를 따라 해.
- 시작 전에 실제 동물의 몸 비율 · 쉬는 자세 · 걷는 법 · 헤엄치는 법 · 하루에 무엇을 얼마나 하는지를 5줄로 적어. 모르면 모른다고 써.
- 새끼 · 어린 것 · 어른은 서로 다른 몸이어야 해(같은 파일 복사 금지).
- 한 번에 완성하려 하지 마. 짓기 → 일곱 방향 보기 → 고치기를 적어도 세 번 해.
- 3절의 단계마다 찍은 그림을 열어 본 뒤에 다음으로 가.
6절 양식으로 한국어로 보고해.
```

### C. 검수만 시킬 때 (다른 AI 가 만든 것을 확인)

```text
design/ANIMAL-3D-GUIDE.md 의 4절(합격 기준)과 5절(실제로 있었던 실패)만 읽고, 〈marine_iguana〉 를 검수해 줘. 코드는 고치지 마.

node design/aqua3d-review/tools/shoot.mjs motion key=〈marine_iguana〉 pose=rest cols=4
node design/aqua3d-review/tools/shoot.mjs motion key=〈marine_iguana〉 pose=head cols=3
node design/aqua3d-review/tools/shoot.mjs motion key=〈marine_iguana〉 pose=walk
node design/aqua3d-review/tools/shoot.mjs motion key=〈marine_iguana〉 pose=swim
node design/aqua3d-review/tools/measure.mjs 〈marine_iguana〉

그림을 하나씩 열어 보고, 합격 기준마다 "통과 / 실패 / 확인 못 함"과 근거(몇 번째 칸 · 숫자)를 표로 적어. 만든 사람의 설명이나 커밋 메시지는 믿지 마.
```

> 사용자가 "○○ 다시 만들어줘"라고만 해도 AI 는 A 나 B 를 스스로 적용한다.

---

## 2. 무엇으로 지을까 — 먼저 고른다

가장 큰 실패 원인은 **방법을 잘못 고른 것**이었다. 자세가 하나뿐인 몸(물고기)과 자세가 바뀌는 몸(네 발 동물)은 방법이 다르다.

| 몸 | 방법 | 따라 할 예제 | 움직임 |
|---|---|---|---|
| **물고기 · 상어 — 옆모습 카드(`public/aqua/fish/<종>.webp`)가 좋다** | **카드에서 바로**(`cardfish/build.mjs` — 윤곽 자동 · 카드를 제자리에 입힘 · 한 모습 0.4초). 윤곽이 틀리면 `cardfish/sheet.mjs` 로 보고 `hints.json` 에 점을 찍는다 | `cardfish/hints.json` | `fishMotion` 이 알아서 |
| **물고기 · 상어 — 카드는 나쁜데 실사 시트가 있다** | **시트의 옆모습 한 칸만 오려 카드 빌더로**(2026-12-05 — 황다랑어 · 트레발리 · 상어 넷). 어린 것 · 새끼는 그 그림에서 머리 · 눈 · 지느러미 비율과 무늬를 바꾼다. `SPEC` 에 칸 좌표(등 · 배 · 가슴지느러미 · 눈)만 찍는다 | `cardfish/sheet-art.mjs`(낫지느러미를 줄이는 다랑어는 `tuna-art.mjs`) | 〃 |
| **물고기 · 상어 — 그 종의 실사 그림이 없는데 닮은 종의 실사 카드 · 시트가 있다** | **닮은 종의 그림을 비율로 휘고 무늬를 바꾼다**(2026-12-05 — 일곱 종). `DERIVE` 에 바탕 · map(몸 자리) · ku/kd(위아래 높이) · paint(무늬)를 적는다 | `cardfish/derive-art.mjs` | 〃. 등 · 뒷지느러미 관절은 `rig` |
| 물고기 · 상어 — 네 방향 시트까지 있다 | 네 방향 그림에서 깎기(V4) + 어린 것 · 새끼는 `sculpt/photo-age.mjs` 로 | `galapagos/v4-build.mjs`, AGENTS.md 의 절차 | `glb.ts fishMotion` 이 알아서(습성 · `anatomy.ts` 표) |
| 물고기 · 상어 · 고래 — **실사 그림이 하나도 없다**(마지막 수단 — 값으로 칠한 몸은 장난감처럼 보인다) | **spec 하나로 짓기**(`sculpt/fishkit.mjs` — 윤곽 · 눈 · 입 · 지느러미 · 무늬를 값으로, 세 나이가 한 번에) | `sculpt/fishes-build.mjs` · `cetaceans-build.mjs` · `longfish-build.mjs` | 보통 `fishMotion`. 등 · 뒷지느러미 물결 · 돛은 `rig` + `finmotion.ts`, 고래 꼬리는 `cetaceanmotion.ts` |
| 가오리 · 해룡 · 해마처럼 얇거나 관절이 많다 | 격자로 직접(`sculpt/meshkit.mjs`) | `sculpt/rays-build.mjs` · `oddfish-build.mjs` | `raymotion.ts` · `oddmotion.ts` |
| **땅도 걷고 물도 헤엄치는 네 발 동물** — 곰 · 이구아나 · 악어 · 개구리 · 거북 | **거리 함수로 조각 · 네 발로 선 자세로 짓기** | `polarbear/bear-build.mjs`(곧은 다리) · `marineiguana/iguana-build.mjs`(벌린 다리) | 전용 파일 + 발 먼저 정하는 IK — `bearmotion.ts` · `iguanamotion.ts` |
| 두 발로 서는 몸 — 펭귄 | 거리 함수로 조각(헤엄 자세 · 발은 45° · 목 관절은 목구멍 쪽) | `galapagos/sculpt/penguin-build.mjs` | `penguinmotion.ts`(물속 비행 · 서기 · 발 딛는 걸음) |
| 사람처럼 선 몸 — 갓파 | 부위로 짓기 | `polar/kappa-build.mjs` | `fishMotion` 의 `HUMAN_WALKERS` |
| 바다사자 · 물개 | 거리 함수로 조각 | `galapagos/sculpt/sealion-build.mjs` | `sealionmotion.ts`(앉기 · 네 발 걷기 · 앞지느러미 비행) |
| 바다사자 · 물개 — 네 방향 시트가 있다 | 시트의 칸에서 윤곽 · 색 · 털결을 재서 조각한 몸에 입힌다(2026-12-29). 종마다 다른 값은 `sealion-sheets.mjs` 한 곳 | `sculpt/sealion-build.mjs` + `sheet-strip.mjs` · `sealion-skin.mjs` | 〃. **어깨 높이는 배 바닥에서 잰다** — 시트의 몸은 배가 깊어 옛 높이면 앞발이 땅에 못 닿아 미끄러진다 |
| 물범 · 바다코끼리 · 수달 · 해달 | 거리 함수로 조각 | `galapagos/sculpt/seal-build.mjs` · `walrus/walrus-build.mjs` · `galapagos/sculpt/otter-build.mjs` · `seaotter-build.mjs` | `sealmotion.ts`(배로 기기 · 뒷지느러미 좌우) · `walrusmotion.ts` · `ottermotion.ts` |
| 리본처럼 긴 몸 — 산갈치 · 이무기어(카드가 휜 자세다) | 카드의 등뼈 선을 따라 살갗을 곧게 펴서 납작한 관에 입힌다. 볏 · 수염은 카드에서 따라 그린 관(2026-12-29) | `longbody/oarfish.mjs` · `longbody/imugi-fish.mjs`(뼈 이름은 `dragon.mjs` 와 같다) | `longbody.ts` |
| 가오리 — 네 방향 시트가 있다 | 위 · 아래 칸에서 윤곽과 색을 바로 잰다(2026-12-29) | `sculpt/rays-build.mjs` 의 `sheet` 칸 + `sculpt/ray-sheet.mjs` | `raymotion.ts` |
| **기준 그림이 아예 없다** — 가오리 · 긴 몸 | **그림을 직접 그린다**(2026-12-29 — 사용자에게 부탁하지 않는다). 살갗을 식으로 칠하는 함수 하나로 기준 그림과 모델을 함께 만든다. 색은 게임 카드에서 재고, 비율 · 무늬 자리는 실제 종에서 | `drawn/kit.mjs` + `drawn/aurora-ray.mjs` · `manta.mjs` · `eel.mjs`(가오리는 `rays-build.mjs` 가 읽는다) | `raymotion.ts` · `longbody.ts` |
| 해파리 | 격자 · 얇은 한 겹 갓(알파 텍스처) | `galapagos/sculpt/jelly-build.mjs` | `jellymotion.ts`(갓 둘레가 접힌다 · 입팔이 늦게) |
| 바다거북 | 조각 + 등딱지 판 | `galapagos/sculpt/turtles-build.mjs` | `seaturtlemotion.ts` |
| 게 · 가재 · 걷는 물고기 | 격자 · 다리마다 뼈 셋 | `galapagos/sculpt/crustaceans-build.mjs` | `legmotion.ts` 의 `Walker`(발 자리를 기억해 미끄러지지 않는다) |
| 문어 · 앵무조개 · 조개 | 격자 · 팔마다 뼈 여섯 | `galapagos/sculpt/molluscs-build.mjs` | `molluscmotion.ts` · 한자리에 사는 종은 습성 `seat` |

**헤엄치는 그림에서 네 발 동물을 깎지 않는다.** 다리가 몸에 붙은 그림이라 다리가 몸과 한 덩어리로 굳고, 관절을 아무리 넣어도 걷지 못한다. 북극곰 2판 · 바다이구아나 2판이 둘 다 이래서 실패했고, 지금은 `v4-build.mjs` 가 두 종을 거절한다.

조각 도구는 `design/aqua3d-review/polar/sculpt-kit.mjs` 하나다: `profiler`(몸통 윤곽) · `roundCone` · `ellipsoid`(다리 · 살) · `smin`(이음매 없이 잇기) · `surface`(그물) · `simplify` · `unwrap` · `paintTexture`(3D 자리로 칠하기) · `writeModel`(뼈 · 압축). 새 동물은 이구아나 빌더를 복사해 `spec`(비율) · `makeSdf`(모양) · `skeleton` · `painter`(색) 넷을 바꾸면 된다.

갈라파고스에서 쓴 도구는 `design/aqua3d-review/galapagos/sculpt/` 에 있다(2026-12-04): `deps.mjs`(전부 여기서 import) · `creature.mjs`(납작한 관 · 가지 가중치 · 눈 · 비늘 칸) · `fishkit.mjs` · `meshkit.mjs` · `photo-age.mjs`. 새로 지은 종은 `rigs.json` 에 관절 수 · 텍스처 한 줄을 더한다(테스트가 읽는다). 전용 움직임은 `src/lib/aqua3d/rigpose.ts`(시계 · 빠르기 · 두 뼈 IK)로 시작한다. 팔다리가 여럿이면 `skinWeights` 의 `gate` 에서 **다른 다리와의 거리도 견준다** — 안 그러면 첫 다리가 옆 다리 살까지 가져간다.

---

## 3. 순서

> ⚠ **빌더는 `--out` 을 빼면 게임 폴더(`public/aqua/models/fish`)를 바로 덮어쓴다. `--help` 도 짓는다.** 승인 전에는 늘 `--out design/aqua3d-review/out/<종>` 을 붙이고, 끝나면 `git status --short public` 이 비었는지 본다(2026-12-29 에 매너티 셋을 덮었다가 되살렸다).

> **게임 한도(테스트가 막는다)**: 모델 그림은 512px 까지 — 더 크게 쓰려면 `sculpt/rigs.json`(긴 몸은 `longbody/rigs.json`)에 그 종의 줄이 있어야 한다. 새끼(`fry_`)는 넓힌 계열이면 삼각형 3,000 까지. 한도를 올리지 말고 모델을 줄인다.
>
> **승인 전 모델로 게임 테스트를 돌리려면** 레포를 다른 폴더로 복사해 그쪽에서 등록한다. 진짜 `public/` 은 건드리지 않는다.
>
> **미끄러짐은 가운데값만 보지 않는다** — 가운데값이 0 이어도 열 칸 중 하나가 크게 끌릴 수 있다. 90% 값과 미끄러진 칸의 몫을 옛 모델과 같은 조건으로 견준다(2026-12-29).

Node 는 **22.18 이상**이어야 한다(`.ts` 를 바로 읽는다). 이 PC 의 기본 `node` 는 20 이라 안 되고, `~/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe`(24)를 쓴다. 아래 `node` 는 전부 그것이다. 크롬이나 엣지가 있으면 그림 도구가 창 없이 돈다.

1. **받는다** — `git pull --rebase --autostash`. 여러 AI 가 같은 파일(`glb.ts` · `habits.ts` · `fishstep.ts` · GLB)을 고친다. 오래 들고 있지 말고 종 하나가 끝나면 바로 올린다.
2. **지금 상태를 찍고 잰다** — 고치기 전에 반드시.
   ```
   node design/aqua3d-review/tools/shoot.mjs motion key=<종> pose=rest cols=4 cell=420
   node design/aqua3d-review/tools/shoot.mjs motion key=<종> pose=head cols=3 cell=420 hh=.3 hy=.1
   node design/aqua3d-review/tools/shoot.mjs motion key=<종> pose=walk n=8
   node design/aqua3d-review/tools/shoot.mjs motion key=<종> pose=swim n=8
   node design/aqua3d-review/tools/measure.mjs <종>
   ```
   그림은 `design/aqua3d-review/out/*.jpg`. **파일이 생겼다고 넘어가지 말고 열어서 본다.** 무엇이 틀렸는지 칸 번호로 적는다("걷기 옆 3/8 — 뒷발이 공중에 있다").
3. **원인을 나눈다** — 몸(모델) · 움직임(관절) · 길(어디서 무엇을 얼마나 하나) 셋 중 어디인가. 몸이 틀렸으면 몸부터다.
   - 몸: 쉬는 자세 그림이 이미 이상하다.
   - 움직임: 쉬는 자세는 괜찮은데 걷기 · 헤엄 칸이 이상하다.
   - 길: 칸은 괜찮은데 게임에서 이상하다 — `measure.mjs` 의 헤엄 몫 · 빠르기 · 수면 몫 · 꼿꼿이 선 몫을 본다.
4. **실제 동물을 적는다** — 비율(머리 · 몸통 · 꼬리 · 다리 길이의 비), 쉬는 자세, 걸음 순서, 헤엄칠 때 무엇으로 나아가고 나머지 다리는 어떻게 두는지, 하루의 몫. 사진은 **퍼블릭 도메인 · CC0 만** 픽셀로 쓰고, 그 밖은 눈으로 비율만 본다(출처를 `SOURCES.md` 에). 예외: 낚시터 113종(`spots170/`, 2026-12-28)은 사용자 결정으로 CC BY · BY-SA · BY-NC 사진까지 살갗으로 쓴다 — 작가 · 조건을 게임 안에 적고, 그 물고기들이 있는 동안 앱으로 돈을 벌지 않는다. 변경 금지(ND) 사진은 쓰지 않는다.
5. **짓는다 → 본다 → 고친다, 세 번 이상.** 게임 폴더에 넣기 전에 `--out design/aqua3d-review/out/<종>` 으로 짓고 `shoot.mjs … dir=/design/aqua3d-review/out/<종>` 으로 본다. 첫 판에서 멈추지 않는다.
6. **움직임** — 아래 4절의 규칙. 걷기 · 헤엄 칸을 다시 찍고 `measure.mjs` 로 미끄러짐을 잰다.
7. **등록** — 한 명령이다. 빼먹으면 휴대폰이 옛 모델을 계속 보여 준다.
   ```
   node design/aqua3d-review/tools/card.mjs <종> juv_<종> fry_<종>        # 카드 그림도 모델에서 찍을 때만(2D 카드가 새 몸과 다르면)
   node design/aqua3d-review/tools/register.mjs --sheet <검수 그림.webp> --by "<빌더 경로>" <종> juv_<종> fry_<종>
   ```
8. **게임에서 본다** — `npm run dev` 로 로컬 수조를 열고(로그인 없이 보려면 Supabase 환경 변수를 비운다) 그 동물을 눌러 따라가며 헤엄 · 물가 · 뭍을 각각 본다. 개발 빌드에선 수조 칸의 `__aquaStep(초)` 로 시간을 흘릴 수 있다. 검수 그림에선 멀쩡한데 게임에서만 이상한 일이 있다(다른 갈래가 몸을 세운다 · 바닥에 묻힌다).
9. **테스트로 잠근다** — `polarbear.test.ts` · `iguana.test.ts` 를 본떠, 사용자가 불만을 말한 그것을 숫자로 잠근다. 그다음 전부:
   ```
   TZ=Asia/Seoul node --test "src/**/*.test.ts"
   node node_modules/typescript/bin/tsc --noEmit -p .
   node node_modules/eslint/bin/eslint.js <고친 파일>
   node design/aqua3d-review/floating-parts-node.mjs <종>      # 아무것도 안 나와야 한다
   ```
10. **적고 올린다** — `README.md`(전 · 후 숫자 · 파일 · 못 본 것 · 되돌리는 법)와 `design/ART-GUIDE.md`. 커밋은 **고친 파일만 이름으로** 더한다(`git add .` 금지 — 다른 작업의 파일이 섞여 있다). main 에 올린 뒤 `https://doyeonkr.github.io/our-days/version.json` 이 내 커밋으로 바뀐 것까지 본다.

---

## 4. 합격 기준 — 하나라도 실패면 게임에 넣지 않는다

### 몸

| 본다 | 합격 |
|---|---|
| 일곱 방향(옆 · 3/4 · 앞 · 뒤 3/4 · 위 · 아래 · 뒤) | 어느 쪽에서도 그 동물로 보인다. 다리 수가 맞고, 다리 사이에 틈이 있고, 몸에 붙은 덩어리가 없다 |
| 뼈를 입힌 걷기 · 헤엄 칸 | 관절에서 살이 찢어지거나 흰 조각이 안 보인다. 어깨 · 엉덩이가 접히지 않는다 |
| 세 나이 | 파일이 서로 다르다. 새끼는 머리가 크고 주둥이 · 다리가 짧다 |
| 얼굴 확대 | 눈 · 코 · 입이 제자리. 눈에 흰 점(반짝임)이 있다 |
| 규격 | 머리 +X · 길이 2 · 삼각형 8,000 안 · 300KB 안 · 떠 있는 부품 0 |
| 텍스처 | 기본 512. 1024 는 가까이서 보는 큰 몸만(`assets-compress.test.ts` 에 이름을 더한다). ⚠ `compressGLB` 에 `textureSize` 를 안 주면 1024 로 그려도 **512 로 줄어 나간다** |

### 움직임

| 잰다(`measure.mjs`) | 합격 |
|---|---|
| 딛은 발 미끄러짐(가운데값) | 몸 빠르기의 0.1배 아래(곰 0.08 · 이구아나 0.03) |
| 몸 맨 아래 높이 | 위아래 차이가 몸길이 0.02 안, 값이 길의 몸 높이와 같다 |
| 발 들린 높이 | 네 발 모두 들렸다 놓인다 |
| 꼿꼿이 선 몫 | 네 발 동물은 0% |

걸음 숫자는 네발 뼈(`paw_L/R` · `ankle_L/R`)가 있는 모델에서만 나온다 — 새 네발 동물은 두 예제와 같은 뼈 이름을 쓴다.

지키는 법:

- **발이 먼저다.** 관절 각도를 sin 곡선으로 돌리면 발이 반드시 미끄러진다. 발이 놓일 자리를 정하고 → 몸이 나아간 만큼만 뒤로 보내고 → 관절은 거기에 맞춰 푼다(두 뼈 IK).
- **걸음 박자는 시간이 아니라 나아간 거리로** 센다(`walk += 빠르기 / 보폭 × dt`). 멈추면 발도 멈춘다.
- **척추도 걷는다.** 골반과 어깨가 서로 반대로 돌고, 꼬리는 그 물결을 늦게 이어받는다. 몸통이 막대기면 다리를 아무리 잘 움직여도 로봇이다.
- **뿌리 뼈가 머리다**(`spine_0`). 머리를 돌리면 몸 전체가 돈다 — 어깨 · 골반이 제자리에 오게 뿌리를 옮긴다(두 예제 파일의 `P` 계산).
- **헤엄칠 때 안 쓰는 다리는 쉬게 한다.** 북극곰은 앞발만 젓고 뒷다리는 끈다. 이구아나는 네 다리를 몸에 붙이고 꼬리로만 간다. 네 다리를 다 젓는 건 대개 틀렸다.
- **평평한 바닥에서만 재지 않는다.** `measure.mjs` 는 평평한 바닥 · 제 크기 몸이다. 해변을 걷는 종은 `node design/aqua3d-review/tools/landwalk.mjs <종> --max 2500` 으로 비탈 · 작게 그려진 몸까지 잰다(`--json` 은 시험이 읽는 꼴). 틈은 몸길이 0.04 안, 어긋남은 2° 안.
- **발은 `footplant.ts` 로 딛는다.** 디딘 발은 자리를 기억하고 몸이 나아간 만큼 · 돈 만큼만 뒤로 간다. 두 발로 걷는 사람 몸은 `humanstep.ts`.
- **긴 몸은 관절 수부터 본다.** 등뼈가 대여섯 마디면 물결을 아무리 잘 줘도 막대기로 보인다. `longbody/`(`kit.mjs` · `straight.mjs` 곧은 몸 · `dragon.mjs` 용)로 14마디로 다시 엮고, `longbody.ts` 의 물결을 쓴다. 사진 살갗의 출처는 `kit.mjs` 의 `carry` 가 옮긴다.
- **다른 갈래가 덮지 않는지 본다.** `glb.ts` 는 종 이름 정규식(`PENGUIN_WALKERS` · `MAMMAL` …)으로 갈라진다. 전용 움직임은 `fishMotion` 맨 앞에서 돌려주고, 겹치는 목록에서 그 종을 뺀다.

### 길(무엇을 얼마나 하나)

- 실제 동물이 하는 몫과 맞춘다. 북극곰: 헤엄 71 ~ 82% · 그중 수면 64 ~ 74% · 몸길이 0.3배/초. 바다이구아나: 뭍 절반 남짓, 그중 걷는 시간 40%, 나머지는 햇볕 쬐기.
- 길은 **시각만의 함수**다(`Math.random` 금지 — 두 사람 폰에서 같은 때 같은 자리여야 한다).
- 한 프레임에 튀지 않는다. 물가를 넘을 때 날아가거나 모래에 묻히지 않는다.

---

## 5. 실제로 있었던 실패 — 같은 실수를 하지 않는다

| 실패 | 왜 | 막는 법 |
|---|---|---|
| 북극곰 앞다리가 셋 · 엉덩이에 조각 덩어리 | 헤엄치는 그림에서 깎았다 | 2절 표대로 고른다 · 아래 · 뒤 방향을 본다 |
| 이구아나가 꼬리 끝으로 서서 걷는다 | 네발 걸음 코드를 넣었지만 펭귄 목록에 남아 있어 그 위에서 몸을 세웠다 | 검수 그림에 `upright: 1` 을 넣고 찍는다(도구가 그렇게 한다) · 게임에서 본다 |
| 새끼 · 어린 · 어른이 같은 파일 | 하나 짓고 복사 | 테스트가 세 파일이 다른지 본다 |
| "1024 고해상도"라고 적었는데 나간 건 512 | 압축이 줄였다 | `register.mjs` 가 실제 파일의 크기를 적는다 |
| 옆에서는 완벽, 위에서 보면 납작한 판 | 옆모습만 봤다 | 일곱 방향을 다 연다 |
| 수영을 거의 안 한다 | 움직임만 고치고 길은 안 쟀다 | `measure.mjs` 의 헤엄 몫 |
| 고쳤는데 휴대폰에서 그대로 | `model-revisions.ts` 해시를 안 바꿨다 | `register.mjs` |
| 테스트가 실패하자 기준 숫자를 낮췄다 | 통과가 목표가 됐다 | 실패하면 움직임을 고친다. 기준이 정말 틀렸을 때만 이유를 적고 바꾼다 |
| 수조는 새 모습인데 목록 · 낚시 · 도감은 옛 그림 | 큰 카드만 바꾸고 `sm/`(192)을 빠뜨렸다 | `register.mjs` 가 같이 굽는다 · `aquasm.test` |
| 검증기를 안 돌리고 "Khronos 오류 0" | 옛 값을 복사했다 | 안 돌린 것은 "안 돌림"이라고 적는다 |
| 가시 · 이빨이 위에서 검게 보인다 | 삼각형 감는 방향이 뒤집혀 양면 재질이 법선을 반대로 돌렸다 | 얇은 부품은 위에서 찍어 본다 · 검으면 꼭짓점 차례를 바꾼다 |
| 값으로 칠한 황다랑어가 플라스틱 장난감 같다(사용자가 발견) | 실사 시트가 있는데 V4 가 실패했다고 시트를 통째로 버렸다 · 옆 종과 나란히 안 봤다 | 시트에서 쓸 수 있는 칸만 쓴다 · 같은 무리의 실사 종(참다랑어) 옆에 놓고 찍는다 |
| 팔이 움직이는데 들리지 않고 비틀리기만 한다 | 돌리는 축이 팔 방향과 나란했다(뼈 자리와 움직임 코드의 각이 90° 달랐다) | 끝점이 실제로 어디로 가는지 숫자로 잰다(`clionemotion.test` 의 불가사리) |
| 발은 닿는데도 떠 보인다 | 그림자가 수평이라 비탈에 묻혔고, 가운데만 진해 배 밑에 가렸다 | 발 숫자만 믿지 말고 진짜 수조 화면을 본다 · 그림자는 `floorShade` |
| 누운 자세를 찍었는데 고친 게 안 보인다 | `pose=rest` 는 움직임을 안 입힌 원본이다 | `pose=swim speed=0 set=belly:1,hover:1 flip=1 water=<높이>` |
| 뭍 걸음은 멀쩡한데 바다에서 올라올 때 모래를 뚫고 나온다 | 걷는 구간만 쟀다(물에 잠긴 자리는 재는 도구가 건너뛴다) | 오르내리는 구간도 잰다 — `landwalk.test.ts` 의 마지막 시험 |
| 남의 작업 파일까지 커밋 | `git add .` | 파일 이름으로 더한다 |

---

## 6. 보고 양식

```text
■ 무엇이 틀렸었나 — (그림 칸 · 숫자로 2~4줄)
■ 무엇을 바꿨나 — 몸 / 움직임 / 길 (각 1~2줄)
■ 전 → 후
  발 미끄러짐 0.00 → 0.00배 · 헤엄 몫 00% → 00% · …
■ 그림 — 전 / 후 검수 시트 경로
■ 확인한 것 — 테스트 수 · 게임 화면에서 본 장면 · 배포된 커밋
■ 확인 안 한 것 — 진짜 휴대폰 · Khronos 검증 · …
■ 바꾼 파일 — (다른 AI 가 받아야 할 것)
```

## 7. 지금 고칠 것 (2026-12-04)

**갈라파고스 50종은 끝났다** — 42종은 새로 짓고(sculpt/ · marineiguana/), 사진풍 8종(자리돔 · 만다린 · 깃대돔 · 킹 엔젤 · 호그피쉬 · 혹머리 비늘돔 · 골리앗 그루퍼 · 나폴레옹)은 어른 모델을 두고 어린 것 · 새끼를 만들었다. 이 여덟은 가슴지느러미 그림이 몸에도 남아 있고(작은 판이 따로 있다) 등지느러미 살 관절이 없다 — 더 올리려면 `fishkit` 으로 다시 짓는다.

**갈라파고스 밖도 2026-12-05 로 목록이 비었다.** 네 발 · 지느러미발 · 날개 · 갓으로 움직이는 종은 전부 조각한 몸과 전용 움직임이다(아래 8절). 새로 눈에 띄는 것이 있으면 여기에 한 줄로 적고 고친 뒤 지운다 — 더 올릴 만한 것은:

| 순서 | 종 | 무엇이 모자란가 | 프롬프트 |
|---|---|---|---|
| 1 | 카드 그림으로 지은 물고기 97계열(`cardfish/`) | 옆모습 · 무늬는 카드 그대로지만 입 · 아가미가 그림이고 지느러미 살 관절이 없다. 몸은 그대로 두고 입 · 지느러미 관절만 더한다(`fishkit` 으로 다시 짓지 않는다 — 실사 무늬를 잃는다) | B |
| 2 | 베타 · 엔젤피시 · 별빛류(`build-stage1` 의 옛 몸) | 지느러미가 몸보다 커서 cardfish 로 지으면 지금보다 못하다(2026-12-05 에 지어 보고 되돌렸다). 조각한 몸에 큰 지느러미 판 + 살 관절(`finmotion`)로 따로 짓는다 | B |
| 3 | 사진풍 8종(위 줄) | 가슴지느러미 그림이 몸에도 남아 있다 | B |
| 4 | 모두 | 진짜 폰 · 터널(10단계) · 돔(11단계)에서 보기 | C |

## 8. 파일 지도

| 무엇 | 어디 |
|---|---|
| 검수 그림 · 수치 · 등록 | `design/aqua3d-review/tools/` — `shoot.mjs` · `measure.mjs` · `register.mjs`(쓰는 법은 각 파일 맨 위) |
| 조각 도구 · 예제 | `design/aqua3d-review/polar/sculpt-kit.mjs` · `polarbear/bear-build.mjs` · `marineiguana/iguana-build.mjs` · `galapagos/sculpt/`(물고기 · 가오리 · 거북 · 게 · 문어 · 펭귄 · 고래 …) |
| 움직임 | `src/lib/aqua3d/glb.ts`(`fishMotion` — 갈래) · `bearmotion.ts` · `iguanamotion.ts` · `sealionmotion` · `raymotion` · `seaturtlemotion` · `legmotion` · `molluscmotion` · `longmotion` · `oddmotion` · `penguinmotion` · `ottermotion`(수달 · 해달) · `sealmotion` · `walrusmotion` · `jellymotion` · `clionemotion` · `cetaceanmotion` · `finmotion`(.ts) · 공용 `rigpose.ts` · `anatomy.ts`(종 목록) |
| 길 · 습성 | `src/lib/aqua3d/habits.ts`(높이 · 빠르기 · 쉬기 · 물가) · `bearcourse.ts`(전용 길) · `fishstep.ts`(한 프레임) · `src/lib/galapagos.ts` · `shrimp.ts`(종마다 값) |
| 그림 · 나머지 규칙 | `design/ART-GUIDE.md` · 새 종 등록에 필요한 것은 AGENTS.md |
