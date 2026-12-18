# 바다 여행 — 다른 사람들과 만나기 (메타버스) 계획

2026-12-18 작성. [사용자: "메타버스처럼 낚시터에 입장해서 다른 사람들과 만나게 하고 싶어" → 누구를 만나나 · 대화 방식 둘 다 "모두 다 진행"]
**정한 것: 모든 사용자와 만난다 + 친구만 보기도 있다 · 정해진 말과 자유 채팅을 둘 다 연다.**
이 문서만 보고 다른 세션이 끝까지 만들 수 있게 썼다. 단계마다 따로 커밋 · 배포한다(한 단계 = main 에 한 번 이상 push + version.json 확인).

---

## 0. 다른 세션에 붙여 넣을 말

```
design/VOYAGE-METAVERSE-PLAN.md 를 읽고 1단계부터 순서대로 만들어 배포해 줘.
단계마다: 테스트 · tsc · eslint 통과 → README 갱신 → 커밋 → git pull --rebase 후 main push →
https://doyeonkr.github.io/our-days/version.json 의 커밋 확인. migration 이 있는 단계는 push 전에
Supabase 커넥터 list_migrations 로 원격 버전을 레포와 맞춰 본다(README §7). 끝난 단계는 이 문서의
'진행 기록'에 한 줄 적는다. 확인 못 한 것은 '확인 안 함'으로 적는다.
```

지켜야 할 것(README · AGENTS.md 의 규칙 중 이 일에 걸리는 것)
- 한국어로 보고. 확인 질문 없이 기본값으로 끝까지. 운영 데이터 삭제 · 되돌릴 수 없는 일만 사람 확인.
- migration = main push 순간 운영 DB 적용(§7). 번호는 레포 마지막 파일(`20261209000000_fish_families_imugi`)보다 크게. `apply_migration` 금지. schema.sql 끝에 원문 한 번(migrationlint.test).
- 새 정책은 `to authenticated` + `(select auth.uid())` + `private.my_couple_ids()` 같은 집합 조회(§5 RLS 규약). 정책을 바꾸면 `scripts/rls-verify.mjs`.
- RPC 오류 코드에 40001 · 40P01 금지 → `PT4xx`(§11 장애 기록).
- DB 변경 구독(postgres_changes)을 새로 늘리지 않는다 — 2026-07-27 Disk IO 사건. 실시간은 브로드캐스트 · presence 로(`src/lib/couplebroadcast.ts` 머리 주석).
- 셰이더 원문은 ASCII. 테스트 문턱을 낮추지 않는다. 바꾼 테스트는 보고에 이름을 적는다.
- 시크릿 · 개인정보를 채널 메시지 · 로그 · 레포에 싣지 않는다(이메일 · 사용자 id 를 남에게 보내지 않는다 — 아래 '익명 번호').

---

## 1. 지금 있는 것 (그대로 쓴다)

| 무엇 | 어디 | 쓰는 법 |
|---|---|---|
| 바다 한 장 | `src/lib/voyage.ts` — `WORLD_R` 2150m, 낚시터 섬 `PLACES`(항구 + 17곳), `zoneOf(p)` 닻 내리는 자리, `placeAt(x,z)` | 방(채널)을 나누는 기준 |
| 배 움직임 | `Sail`(x · z · heading · vx · vz …) · `stepSail` | 내 위치를 보낼 값 |
| 사람 모습 | `Outfit`(몸 · 머리 · 피부 · 옷) · `outfitOf(st, who)` · `voyage3d/hero.ts` 의 `Hero` · `heroSkin()` | 남의 캐릭터를 그대로 그린다 |
| 남을 내 배에 태우기 | `voyage3d/crew.ts` 의 `Crew` · `CREW_AT` | 남의 배 위 캐릭터를 세울 때 참고 |
| 배 모델 | `voyage3d/boats.ts` 의 `makeBoat(key, lite)` — `lite=true` 는 오가는 배용(작은 조각 · 닻 뺌), `life.ts` 의 `copyBoat`(종류마다 한 척 짓고 복사) | 남의 배는 lite 복사본으로 |
| 실시간 채널 | `src/lib/couplebroadcast.ts` — 이름마다 하나 · 참조 수 · 재연결(`onRealtimeRevive`) · presence `track` | 그대로 쓰되 **비공개 채널** 옵션을 더한다(2단계 기반) |
| 함께 끌어올리기 | `lib/fishcoop.ts`(규칙) · `lib/usefishcoop.ts` · `components/voyage/useCoop.ts` | 커플 채널은 그대로 둔다 — 새 바다 채널과 따로 |
| 닉네임 | `ourdays:merge:nick`(이 기기) · 서버 `merge_clean_nick` · 앱 `normalizeNick`(`lib/seasonrank.ts`) | 바다 이름표도 같은 닉네임 · 같은 규칙 |
| 장면 | `voyage3d/scene.ts` — `life.update(...)`(오가는 배 · 고래), 반환 객체에 `crew` · `mate` | 여기에 `others`(남의 배들)를 붙인다 |
| 게임 화면 | `src/components/VoyageGame.tsx` · `voyage.css` · `components/voyage/*` | 이름표 · 말풍선 · 채팅 칸 |

없는 것: 친구 관계 · 신고 · 차단 · 채팅 저장 · 비공개 실시간 채널(realtime.messages RLS).

---

## 2. 전체 구조

```
[내 폰]                                      [Supabase Realtime]                 [다른 사람 폰]
 위치 1초에 1번(움직일 때만) ──broadcast──▶  sea:<방>:<칸>  ──────────▶  보간해서 그린다
 presence { n, look, boat, ... }  ◀────────▶   (비공개 채널)
 인사 · 정해진 말 ──broadcast──▶                              ──────────▶  말풍선
 자유 채팅 ──RPC sea_say()──▶ [DB: 걸러 내기 · 속도 제한 · 저장] ──realtime.send──▶ 말풍선
 신고 · 차단 ──RPC──▶ [DB]
 친구 ──RPC──▶ [DB: sea_friends]
```

- **방 = 바다 구역.** 낚시터 하나(그 섬의 `placeHeight` 가 닿는 곳 + 닻 자리 둘레 250m)가 방 하나, 그 밖의 먼바다는 600m 격자 칸. 방 이름 `sea:<placeKey>` · `sea:g<i>_<j>`. 항구도 낚시터와 같다.
- **칸(shard)** — 한 방에 사람이 많으면 나눈다: 들어갈 때 presence 를 보고 12명 넘은 칸이면 다음 칸(`sea:<방>:1`, `:2` …). 친구가 있는 칸이 있으면 그 칸을 먼저 고른다.
- **방 옮기기** — 배가 구역 경계를 40m 넘게 지나야 옮긴다(경계에서 들락날락 안 하게). 옮길 땐 새 방에 붙은 뒤 옛 방을 닫는다(사람이 잠깐 사라지지 않게).
- **이웃 방도 본다** — 경계 근처(100m 안)면 옆 방도 듣기만 한다(보내지는 않는다). 같은 칸 안에서만 말을 주고받는다.
- 혼자 섬(커플 없음) · 가입 전(익명) 사용자도 **보이고 볼 수 있다.** 자유 채팅 · 친구 맺기는 가입한 사람만(§4.1 처럼 가입 카드).

### 익명 번호 (남에게 보내는 이름표)
- 채널에 사용자 id · 커플 id · 이메일을 싣지 않는다. 대신 `sea_tag` — 서버가 주는 무작위 8자(사람마다 하나, 표 `sea_profiles`). 신고 · 차단 · 친구 신청은 이 값으로.
- presence 값: `{ t: sea_tag, n: 닉네임, l: 차림(Outfit 짧은 꼴), b: 배 key, s: 상태("sail"|"fish"|"anchor"), f: 친구만 보이기 여부 }`. 크기 300바이트 안.

---

## 3. 사용량 (먼저 잰다 — 1단계 시작 전에)

- 제가 알기로 무료 요금제는 동시 접속 약 200, 한 달 메시지 약 200만, 초당 메시지 상한이 있다. **Supabase 문서 · 대시보드(Usage)에서 정확한 값과 '메시지를 어떻게 세는지'(보낸 것 하나인지 받는 사람마다인지)를 먼저 확인해 이 표를 고친다.**
- 위치는 보내는 쪽만 줄일 수 있다: 움직일 때만 1초에 1번(멈춰 있으면 10초에 1번 '살아 있음'), 낚는 중엔 안 보냄(presence 의 `s` 로 충분). 한 메시지 = `[x, z, heading, speed]` 정수 4개.
- 대략(받는 사람마다 센다고 볼 때): 한 칸 10명이 모두 움직이면 1초에 90개 → 하루 2시간씩 놀면 한 달 약 2,000만. 무료 한도를 크게 넘는다 → **다음 셋 중 1단계에서 정한다**:
  1. 위치를 3초에 1번 + 화면에서 길을 예측해 이어 그리기(배는 관성이 커서 3초면 충분히 자연스럽다), 칸 8명 상한.
  2. 유료 요금제(월 약 25달러)로 올린다 — **사람이 결정해야 한다(돈).** 이 세션은 결정하지 않는다. 기본은 1번.
  3. 사용량 스위치: 섬 공유 설정이 아닌 서버 값(`private.app_flags` 의 `sea_on`, `sea_rate_ms`)을 RPC `sea_config()` 로 읽어, 한도가 차 가면 위치 간격을 늘리거나 끈다.
- 측정: 개발 빌드에서 `window.__seaStats()` — 보낸 · 받은 메시지 수 / 분. 배포 뒤 일주일 대시보드 Realtime 사용량을 이 문서 '진행 기록'에 적는다.

---

## 4. 단계

### 1단계 — 같은 바다에 있는 사람 보기
만들 것
- `src/lib/searoom.ts`(순수): `roomOf(x, z)` · `roomsNear(x, z)`(옆 방) · `shouldMove(prev, x, z)`(40m 여유) · `pickShard(counts, friendsIn)` · 위치 압축 `packPos` / `unpackPos` · 보간 `predict(last, prev, now)`(속도 · 방향으로 앞 예측, 0.4초 넘게 어긋나면 부드럽게 끌어당김).
- `src/lib/useSea.ts`(훅): 방 들어가기 · 옮기기 · presence · 위치 보내기 · 받은 사람 목록 `Map<tag, Peer>`. 화면이 숨으면(`document.hidden`) 채널을 떠난다(남의 화면에 멈춘 배가 남지 않게) — 돌아오면 다시.
- `couplebroadcast.ts` 를 넓힌다: 채널 이름 · `private` 여부를 받는 `openBroadcast(topic, { private })`. 커플 채널 동작은 그대로(fishcoop.test 그대로 통과).
- `src/lib/voyage3d/others.ts`: 남의 배 + 캐릭터 + 이름표. 가까운 8명만 그린다(거리 순, 친구 먼저). 배는 `copyBoat`(lite), 캐릭터는 `Hero` — 몸은 한가할 때 하나씩 짓는다(함께 끌어올리기 때 '낚는 도중엔 상대 몸을 안 짓는다'와 같은 규칙). 300m 밖은 배만, 800m 밖은 작은 지도 점만.
- 이름표: 캔버스로 구운 글자 판(sprite) — 닉네임 · 친구면 하트. DOM 이 아니라 3D 에(프레임마다 DOM 위치 계산을 피하려고).
- 큰 지도(`SeaMap`)와 작은 지도에 사람 점(친구는 분홍).
- 화면 위 칩: '이 바다 N명'. 누르면 지금 칸 사람 목록(닉네임 · 배 · 낚는 중).
- 설정: 바다 여행 안 설정 칸에 '다른 사람 보기 켜기/끄기' · '나를 친구에게만 보이기'(기본: 모두에게 보임). 이 기기 저장 + presence `f`.
- 남의 배와 부딪히지 않는다(지나간다). 남의 배는 내 물살 · 상자 · 고리에 영향 없음.
- 개발 손잡이: `window.__seaFake(n)` — 가짜 사람 n명이 내 둘레를 돈다(혼자 화면을 볼 때).

DB(이 단계의 migration — 비공개 채널 · 익명 번호)
- `sea_profiles(user_id pk → auth.users 연쇄, tag text unique, created_at)` + RPC `sea_me()`(없으면 만들어 tag 를 돌려준다, authenticated).
- 비공개 채널 RLS: `realtime.messages` 에 select · insert 정책 — topic 이 `sea:` 로 시작하면 로그인한 사람(authenticated) 누구나. 익명 세션도 authenticated 역할이라 들어온다(§4.1). Supabase 문서의 Realtime Authorization 을 먼저 읽고 정확한 정책 모양을 따른다.
- ⚠ 이 정책이 커플 채널(`fish-coop:*`, 공개 채널)에 영향이 없는지 본다 — 공개 채널은 정책을 안 탄다.

테스트(`searoom.test` · `seaothers.test`): 방 나누기 경계 · 여유 · 칸 고르기 · 압축 왕복 · 예측이 1 · 3초 간격에서 튀지 않음(한 프레임 이동 상한) · 남의 배 8명 상한 · 친구 먼저 · 숨으면 떠남(소스 스캔) · 채널 메시지에 user_id/couple_id/이메일 모양이 없음.
확인: `__seaFake(8)` 로 390 · 320px · 가로 화면, 그리기 시간 증가(PC, 4배 느리게) 기록. 두 브라우저(서로 다른 로그인)로 실제로 서로 보이는지.

### 2단계 — 인사 · 정해진 말
- 동작 6가지(손 흔들기 · 박수 · 엄지 · 하트 · 춤 · 물고기 자랑 들기) — `Hero` 에 동작 상태를 더한다(`hero.ts` 의 `glad` 처럼). 정해진 말 12개(안녕하세요! · 많이 잡으세요 · 대박! · 같이 가요 · 고마워요 · 잘 가요 · 여기 잘 물려요 · 주인 나왔어요! …). 목록은 `src/lib/seaphrases.ts` 한 곳(번호로 보낸다 — 글을 채널에 싣지 않는다).
- 말풍선: 남의 배 위 3.5초, 같은 사람이 연달아 보내면 갈아 끼운다. 보내는 쪽 제한 3초에 1번.
- 화면: 아래 줄에 '인사' 단추 → 동작 · 말 고르기 판(엄지로 닿는 아래쪽).
- 받는 쪽은 차단한 사람 것을 안 그린다(차단은 5단계지만 거르는 자리를 지금 만든다).
- 테스트: 번호 범위 밖 · 모르는 번호 무시, 보내기 제한.

### 3단계 — 자랑 · 함께 기뻐하기
- 같은 칸에 알린다: 영웅 이상 물고기를 끌어올림 · 주인 토벌 · 새 크기 기록 · 바나나킥 퍼펙트. 메시지 `{ k: 종류, f: 계열 key, c: cm }` — 그림은 받는 쪽이 계열 key 로 찾는다.
- 받는 쪽: 그 배 위에 물고기 그림 말풍선 + 작은 축포, 화면 위 한 줄('○○님이 전설 산갈치를 낚았어요'). 누르면 '축하해요' 한 번(정해진 말 번호로).
- 주인이 나와 있는 낚시터에 사람이 여럿이면 칩에 '주인과 싸우는 중 N명'.
- 하트 · 점수 보상은 없다(남이 보낸 값을 믿을 수 없으므로 효과는 화면뿐).

### 4단계 — 친구
- 친구는 `sea_tag` 로 맺는다. 커플 상대는 늘 친구(따로 맺지 않는다 — 같은 커플이면 서버가 친구로 본다).
- DB: `sea_friends(a uuid, b uuid, state text check in ('ask','ok'), created_at, primary key(a,b))` — a 가 보낸 사람. RPC `sea_friend_ask(tag)` · `sea_friend_answer(tag, ok)` · `sea_friend_drop(tag)` · `sea_friends_list()`(tag · 닉네임 · 마지막으로 본 때만 — user_id 는 안 내보낸다). 신청 하루 30번(PT429), 친구 200명.
- 화면: 사람 목록 · 이름표를 누르면 '친구 신청'. 받은 신청은 바다 여행 안 알림 + 활동함 한 줄(새 종류 `sea_friend`, `activityRoute` 에 경로 — switch 의 never 가 잡는다).
- '친구에게 가기': 친구가 지금 바다에 있으면 그 방으로 빠르게 가는 길(물길 고리 안내 — 순간 이동은 안 한다).
- '친구만 보기' 거르기(사람 목록 · 3D 둘 다), 1단계의 '나를 친구에게만 보이기'를 실제로 거른다(받는 쪽이 presence `f` 와 친구 목록으로).
- 계정 삭제 · 내보내기: `purge_account_data` 에 sea 표 줄을 더하거나 `auth.users` 연쇄로(연쇄면 함수 재정의 불필요 — 그쪽을 고른다). `ACCOUNT_EXPORT_TABLES` 에 `sea_friends`(내 줄만 보이게 정책).
- 테스트: RLS(남의 친구 목록 안 보임 · 남 행세 신청 불가 · anon 0행) — `scripts/rls-verify.mjs` 에 표 추가.

### 5단계 — 자유 채팅 · 신고 · 차단
자유 채팅은 브로드캐스트로 바로 보내지 않는다 — 서버를 거쳐야 걸러 내고 신고할 수 있다.
- DB:
  - `sea_chat(id bigint identity, room text, user_id → auth.users 연쇄, tag, nick, body text check(1~60자, 앞뒤 공백 없음), created_at)`. 직접 읽기 · 쓰기 권한 없음(RPC 로만). 24시간 지나면 지운다(`purge-old-logs-daily` 와 같은 크론 함수에 한 줄) — 신고된 줄은 신고 표에 사본을 남긴다.
  - RPC `sea_say(room, body)`: 로그인 · 가입한 사람만(`is_anonymous` 이면 PT403) · 길이 · 주소/연락처 모양(전화번호 · 링크 · 카톡 아이디 꼴) 금지 PT422 · 금지어(`private.sea_banned` 표 — 처음 목록은 욕설 · 성적 표현 기본 몇십 개, 표라서 운영 중 SQL 로 늘린다) 걸리면 PT422 · 사람마다 5초에 1번 · 1분 8번 · 하루 300번 PT429 · 채팅 정지된 사람 PT403. 통과하면 `realtime.send(payload, 'say', 'sea:'||room, true)` 로 그 방 비공개 채널에 보낸다(DB 변경 구독이 아니다 — Supabase 문서의 `realtime.send` 를 확인).
  - `sea_blocks(user_id, blocked_tag, created_at)` — 내 줄만. 받는 쪽 화면이 거른다 + `sea_say` 결과는 그대로(남의 화면 차단은 각자).
  - `sea_reports(id, reporter, target_tag, chat_id, body_copy, reason, created_at)` — 신고 3명(서로 다른 사람) 넘으면 그 사람 채팅 24시간 정지(`sea_profiles.muted_until`). 신고는 하루 20번.
  - 운영자 보기: 대시보드 SQL 로만(앱 화면 없음). README 에 확인 쿼리를 적는다.
- 화면: 채팅 칸(접히는 한 줄 입력 · 최근 20줄, 말풍선도 배 위에) · 메시지를 길게 누르면 '신고' · '차단'. 한글 조합 중 Enter 는 보내지 않는다(§10.24 규칙). 설정: '자유 채팅 보기'(기본 켬) · '모르는 사람 채팅 숨기기'(기본 끔, 친구 · 커플만 보임).
- 가입 전 사용자: 채팅 칸 대신 가입 카드(`GuestSignup`).
- 개인정보 안내(`src/app/privacy` · docs/PRIVACY.md): 바다 채팅은 같은 바다 사람들에게 보이고 24시간 보관 · 신고된 글은 30일 보관을 적고 '마지막 변경' 날짜를 바꾼다(settingsfix.test 가 날짜를 본다).
- 테스트: `sea_say` 거절 경로 전부(PGlite) · 정지 · 신고 3명 · 차단 거르기 · 조합 중 Enter · 받은 글을 HTML 로 넣지 않음(textContent 만 — 소스 스캔).
- ⚠ 이 단계는 모르는 사람끼리 글을 주고받는다 — 배포 전에 금지어 목록 · 신고 처리 쿼리를 README 에 적고, 보고에 "운영자가 신고를 볼 화면은 없다(SQL)"를 꼭 쓴다.

### 6단계 (나중) — 같이 하는 것
지금 계획에는 넣지 않는다. 1~5단계가 자리 잡은 뒤 사용자에게 고를 것으로 보고만 한다: 여러 사람 주인 레이드(체력을 나눠 깎기 — 저장 권한 문제로 서버 판정 필요) · 낚시터 소모임 대회(같은 칸 30분 크기 겨루기) · 친구 배에 같이 타기(함께 끌어올리기를 친구로 넓힘).

---

## 5. 성능 · 안정 규칙

- 남의 배 그리기는 8척 · 캐릭터 6명까지. 느린 기기(`createPacer` 단계 2 이상)면 캐릭터를 끄고 배만, 단계 3 이면 3척.
- 남의 몸 · 배는 한 프레임에 하나만 짓는다(멈칫 방지 — §10.55 의 '종류마다 하나 짓고 복사').
- 받은 위치는 한 번에 화면에 반영하지 않고 예측 · 보간(`predict`). 2초 넘게 소식 없으면 흐리게, 15초면 지운다.
- 채널 메시지는 모양을 꼭 검사한다(숫자 범위 · 길이) — 남이 보낸 값으로 화면이 깨지거나 멈추면 안 된다.
- 끊김 · 앱 복귀: `onRealtimeRevive` 로 다시 짓기(커플 채널과 같은 길).

## 6. 롤백

- 앱: 되돌리는 커밋 하나. 서버 스위치 `sea_on=false` 로 즉시 끌 수 있게 1단계에서 만든다(앱이 읽고 채널을 안 연다).
- DB: 표는 남겨 둬도 옛 앱과 무관하다. 걷어야 하면 단계마다 README 에 drop SQL(백업 먼저)을 적는다.

## 7. 진행 기록

| 단계 | 커밋 | 날짜 | 메모(사용량 · 확인 안 함) |
|---|---|---|---|
| 계획 | (이 커밋) | 2026-12-18 | 계획만 — 코드 없음 |
| 1단계 · 2 · 3단계 일부 | (미배포) | 2026-12-18 | 2단계는 정해진 말 12가지만(동작 6가지 없음), 3단계는 영웅 이상 · 주인 자랑 말풍선만(축하 보내기 · 축포 · 크기 기록 · 바나나킥 · 주인 칩 없음). 계획과 다른 점: 비공개 채널 대신 공개 방송 채널 + 기기의 무작위 이름표(서버 표 `sea_profiles` 없음 · migration 없음), 칸 상한 12 → 8, 보내는 간격은 방 인원에 따라 3초부터(`sendEvery`), 꺼 두는 스위치는 DB 가 아니라 `public/sea.json`. 이웃 방 듣기 · 친구 칸 고르기 · 차단 거르기 자리는 안 했다. 사용량 · 두 기기 실제 연결은 확인 안 함 — README §10.60 |
