<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## 수조 동물 3D 모델 — "○○ 만들어줘 / 다시 만들어줘" 라고만 해도 이 절차를 끝까지 따른다

사용자는 종 이름만 말한다. 프롬프트를 되묻지 말고 아래를 스스로 해서 **갈라파고스 V4 1차 12종(2026-11-30, 커밋 c3de519a)과 같은 품질**로 끝낸다.

1. **종 설명** — `design/aqua3d-review/galapagos/galapagos-prompts.mjs` 의 `GALAPAGOS_ART[key]`(성체 · 치어 · 어린 것). 없거나 "Real adult <이름>" 수준이면 학명 · 몸 모양 · 무늬 · 지느러미 · 보는 방향을 실제 종대로 먼저 쓴다(다른 바다의 비슷한 종으로 바꾸지 않는다). 갈라파고스 밖의 종이면 그 계열의 프롬프트 파일에 같은 수준으로 쓴다.
2. **기준 시트** — `SHEET_STYLE` + ` Subject: ` + 성체 설명(`sheetPrompt(key)`)으로 이미지 생성 → `design/aqua3d-review/galapagos/sheets/<key>-sheet.png`. 받으면 눈으로 확인: 네 칸 한 줄(옆 · 위 · 아래 · 앞), 같은 개체 · 같은 무늬, 잘린 지느러미 없음. 틀리면 그 점을 프롬프트에 못 박아 다시 뽑는다(세로로 쌓이면 "NEVER stack views vertically" 등).
   - **실사 사진 · 박제 · 손그림을 오려 쓰지 않는다**(1판이 허접했던 원인 — `galapagos/REMAKE.md`).
3. **빌드** — `node design/aqua3d-review/galapagos/v4-build.mjs <key> <시트>` → `v4-refs/<key>-inspect.webp` 를 본다.
4. **검수** — `design/ART-GUIDE.md` 맨 위 "3D 모델 검수 규칙". 옆 · 3/4 · 위 · 앞 · 뒤 3/4 · 아래 모두 시트와 맞아야 한다(위에서 막대처럼 얇음 · 지느러미 깎임 · 무늬 번짐 · 떠 있는 부품 = 실패). 실패면 원인(시트 / 빌드)을 고쳐 다시 — 통과 못 한 모델은 게임에 넣지 않는다.
5. **반영** — `node design/aqua3d-review/galapagos/promote-v4-batch.mjs <key…>`(성체 · 치어 · 어린 것 GLB + 2D 카드 + models.json 등 메타데이터, Khronos 오류 0).
6. **확인 · 배포** — aqua3d 테스트 · `tsc --noEmit` · `eslint` 통과 → `design/ART-GUIDE.md` D10 진행 줄 갱신 → 커밋 · main push → GitHub Pages 배포 성공과 `/our-days/version.json` 의 커밋을 확인.
7. **보고** — 사용자에게 짧게: 한 종 · 통과 여부 · 남은 어색한 점 · 배포 커밋. 이미지 생성 할당량이 끝나면 멈춘 자리와 다시 시작할 종을 적어 두고 알린다.

게임 규칙(새 종 등록 · 가격 · 서버 migration)이 필요한 "새 종 추가"는 모델만으로 끝나지 않는다 — 그때는 무엇이 더 필요한지 먼저 사용자에게 말한다.
