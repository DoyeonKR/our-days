# 새 종 170 — 모델 상태표

작성 2026-12-28(사진에서 다시 지은 뒤 새로 씀). 종 목록은 `species.json`, 종 근거는 `CHECK.md`, 찾은 사진 전부는 `SOURCES.md`, 쓴 사진은 `photopick.json`.

| 구분 | 종 수 |
|---|---|
| 게임에 넣음(성체 · 어린 것 · 새끼) | 113 |
| 지었지만 넣지 않음 — 쓸 만한 옆모습 사진이 없음 | 4 |
| 못 지음 — 쓸 사진이 한 장도 없음 | 19 |
| 안 지음 — 물고기 몸이 아님(상어 · 고래 · 가오리 · 장어 · 새우 · 게 · 조개) | 34 |
| 합 | 170 |

## 1. 짓는 법과 검사

첫 판은 우리 카드를 다른 종의 비율로 휜 것이었다. "기준 이미지가 없는 것 같다 · 허접하다"는 지적을 받고 **모두 버렸다**. 지금 판은 종마다 진짜 사진 한 장에서 시작한다.

1. `photopick.json` — 종마다 온몸이 옆으로 보이는 사진 한 장을 고른다(머리 방향 · 등급 · 사용 조건 · 올린 사람).
2. `photocard.mjs` — 사진에서 물고기만 떼어 내 휜 몸을 펴고, 반사광 · 손 · 줄 · 물빛을 걷고, 접히거나 가려진 지느러미 · 수염 · 눈을 새로 그린다. 손질 값은 종마다 `photospec.mjs`.
3. `build170.mjs` — 그 카드로 몸 · 지느러미를 짓는다. 어린 것은 머리와 눈을 키운 다른 파일이다.
4. `check170.mjs` — 숫자 검사. 이어서 사진과 나란히 놓고 옆 · 비스듬히 · 앞 · 위를 본다.

사진 화소를 살갗으로 쓰기로 한 것, 비상업(BY-NC) 사진까지 쓰기로 한 것은 사용자의 결정이다. 그 대가로 **이 물고기들이 들어 있는 동안 앱으로 돈을 벌 수 없다**(광고 · 유료 판매 포함). 종마다의 작가와 조건은 게임의 도감 맨 아래 "물고기 사진 출처"에 있다(`credits.mjs` 가 `src/lib/photocredits.ts` 를 굽는다).

| 검사 | 결과 |
|---|---|
| 숫자(모델 342개) | 삼각형 최대 4,800(상한 8,000) · 파일 최대 107KB(상한 300) · 몸에서 떨어진 조각 0 · 세 나이가 모두 다른 파일 · 걸린 것 0 |
| 사진과 나란히(113종 성체 — 옆 · 비스듬히 · 앞 · 위) | 모두 봤다. 남은 흠은 3절 표 |
| 바닥 종의 높이(`hug`) | 새 모델의 배 높이를 재서 40종을 다시 맞춤 |
| 게임 수조(430×860) | 22종을 가까이서 봤다. 떠 있거나 파묻힌 종 없음 |
| 진짜 폰 | 확인 안 함 |

```bash
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node design/aqua3d-review/spots170/check170.mjs --dir <GLB 폴더> [key…]   # 숫자 검사
node design/aqua3d-review/spots170/credits.mjs --stamp                    # 출처 표와 GLB 안의 저작권 칸
```

사진 원본(76MB)과 카드 원본은 레포에 없다. 다시 지으려면 `SOURCES.md` 의 주소에서 받는다.

## 2. 지었지만 넣지 않은 4종

| 낚시터 | 이름 | key | 까닭 |
|---|---|---|---|
| 남극 세종기지 앞바다 | 남극가시횟대 | `antarctic_spiny_plunderfish` | 비스듬히 위에서 찍은 사진뿐이라 옆모습이 나오지 않음 |
| 울릉도 앞바다 | 청어 | `pacific_herring` | 쓸 만한 옆모습 사진 없음 |
| 봉화 계곡 | 미유기 | `slender_catfish` | 위에서 본 사진뿐 |
| 울릉분지 심해 | 검은삼킴이 | `black_swallower` | 온전한 옆모습 사진 없음 |

옆모습 사진이 한 장 있으면 같은 방법으로 지을 수 있다.

## 3. 넣은 종

"새로 그린 곳"은 사진에서 접히거나 가려져 새로 그린 자리다. "종 근거"의 뜻은 `CHECK.md` 에 있다.

### 서울 청계천 — 8종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 참붕어 | `stone_moroko` | 흔함 | [Emőke Dénes](https://commons.wikimedia.org/wiki/File:Hal_-_Pseudorasbora_parva_-_1.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 확인 | - |
| 돌고기 | `striped_shiner` | 흔함 | [Totti](https://commons.wikimedia.org/wiki/File:Pungtungia_herzi_Nakagawa1.jpg) · CC BY-SA 4.0 | 수염 · 가슴지느러미 | 확인 | - |
| 밀어 | `amur_goby` | 흔함 | [Diagyu](https://commons.wikimedia.org/wiki/File:Male_and_Female_Rhinogobius_brunneus.png) · CC BY 4.0 | 가슴지느러미 | 확인 | - |
| 몰개 | `short_barbel_gudgeon` | 보통 | [r-fujii](https://www.inaturalist.org/observations/388041152) · CC BY-NC | 지느러미 3 · 수염 · 가슴지느러미 | 확인 | - |
| 민물검정망둑 | `river_tripletooth_goby` | 보통 | [tridentiger_1091](https://www.inaturalist.org/observations/386245548) · CC BY-NC | 지느러미 1 · 가슴지느러미 | 확인 | - |
| 참마자 | `longnose_barbel` | 고급 | [Totti](https://commons.wikimedia.org/wiki/File:Hemibarbus_longirostris_Sunshine.jpg) · CC BY-SA 4.0 | 수염 · 가슴지느러미 | 확인 | - |
| 가시납지리 | `khanka_spiny_bitterling` | 고급 | [Yvan Chen](https://www.inaturalist.org/observations/322258662) · CC BY-NC | 가슴지느러미 | 확인 | - |
| 줄납자루 | `korean_striped_bitterling` | 고급 | [Dahyun-Cha](https://www.inaturalist.org/observations/189237318) · CC BY-NC | 지느러미 2 · 수염 · 가슴지느러미 | 확인 | - |

### 양평 두물머리 — 9종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 버들매치 | `chinese_false_gudgeon` | 흔함 | [Zinogre](https://commons.wikimedia.org/wiki/File:Abbottina_rivularis_32751796.jpg) · CC BY-SA 4.0 | 지느러미 1 · 수염 | 확인 | - |
| 긴몰개 | `korean_slender_gudgeon` | 흔함 | [Seokin Yang](https://www.inaturalist.org/observations/220408512) · CC BY-NC | 지느러미 1 · 수염 · 가슴지느러미 | 확인 | - |
| 돌마자 | `stone_gudgeon` | 흔함 | [신승엽](https://www.inaturalist.org/observations/421728068) · CC BY-NC | 지느러미 2 · 수염 · 가슴지느러미 | 확인 | - |
| 쌀미꾸리 | `eightbarbel_loach` | 보통 | [天才贝斯手广町七深](https://www.inaturalist.org/observations/367411095) · CC BY-NC | 지느러미 1 · 수염 · 가슴지느러미 | 확인 | - |
| 점줄종개 | `lutheri_spined_loach` | 보통 | [昆虫学liuye](https://www.inaturalist.org/observations/322901784) · CC BY-NC | 지느러미 1 · 수염 | 확인 | - |
| 떡붕어 | `japanese_white_crucian` | 보통 | [Sang-Hyeon Jin](https://www.inaturalist.org/observations/400004630) · CC BY-NC | 가슴지느러미 | 확인 | - |
| 누치 | `barbel_steed` | 고급 | [이름 표기 없음](https://www.inaturalist.org/observations/204544219) · CC0 | 수염 · 가슴지느러미 | 확인 | - |
| 백연어 | `silver_carp` | 고급 | [Dezidor](https://commons.wikimedia.org/wiki/File:Hypophthalmichthys_molitrix_%282%29.jpg) · CC BY 3.0 | 지느러미 1 · 가슴지느러미 | 확인 | - |
| 한강납줄개 | `hangang_bitterling` | 희귀 | [신승엽](https://www.inaturalist.org/observations/403509741) · CC BY-NC | 지느러미 1 · 가슴지느러미 | 인접 | - |

### 창녕 우포늪 — 7종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 왜몰개 | `chinese_bleak` | 흔함 | [opencage http://opencage.info/pics/](https://commons.wikimedia.org/wiki/File:%E3%83%92%E3%83%8A%E3%83%A2%E3%83%AD%E3%82%B3%EF%BC%88%E9%9B%9B%E8%AB%B8%E5%AD%90%E3%80%81Chinese_bleak%EF%BC%89_Aphyocypris_chinensis_2.jpg) · CC BY-SA 2.5 | 가슴지느러미 | 확인 | - |
| 흰줄납줄개 | `rosy_bitterling` | 흔함 | [kary](https://www.inaturalist.org/observations/367961912) · CC BY-NC | 가슴지느러미 | 인접 | - |
| 참몰개 | `korean_gudgeon` | 흔함 | [r-fujii](https://www.inaturalist.org/observations/364611779) · CC BY-NC | 지느러미 2 · 수염 · 가슴지느러미 | 인접 | - |
| 좀구굴치 | `swinhoe_sleeper` | 보통 | [kary](https://www.inaturalist.org/observations/367962040) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 버들붕어 | `roundtail_paradise_fish` | 보통 | [Zinogre](https://commons.wikimedia.org/wiki/File:Macropodus_ocellatus_28365944.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 납지리 | `kanehira_bitterling` | 보통 | [Daiju Azuma](https://commons.wikimedia.org/wiki/File:Acheilognathus_rhombeus_by_DaijuAzuma.jpg) · CC BY-SA 4.0 | 수염 · 가슴지느러미 | 인접 | - |
| 떡납줄갱이 | `spotfin_bitterling` | 보통 | [신승엽](https://www.inaturalist.org/observations/403509448) · CC BY-NC | 가슴지느러미 | 불확실 | - |

### 춘천 소양호 — 6종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 참중고기 | `korean_oily_shiner` | 흔함 | [r-fujii](https://www.inaturalist.org/observations/380946034) · CC BY-NC | 수염 · 가슴지느러미 | 확인 | 사진이 일본 아종 |
| 갈문망둑 | `barcheek_goby` | 흔함 | [Σ64](https://commons.wikimedia.org/wiki/File:Rhinogobius_giurinus_03.jpg) · CC BY 4.0 | 지느러미 3 | 확인 | - |
| 중고기 | `rainbow_gudgeon` | 보통 | [H.T.Cheng](https://www.inaturalist.org/observations/62399797) · CC BY-NC | - | 확인 | - |
| 큰납지리 | `bigfin_bitterling` | 보통 | [Tse Chung Yi](https://www.inaturalist.org/observations/187796100) · CC BY-NC | 지느러미 1 · 수염 · 가슴지느러미 | 불확실 | - |
| 찬넬동자개 | `channel_catfish` | 고급 | [이름 표기 없음](https://www.inaturalist.org/observations/71029303) · CC0 | 지느러미 1 · 수염 · 가슴지느러미 | 확인 | - |
| 브라운송어 | `brown_trout` | 희귀 | [USDAgov](https://commons.wikimedia.org/wiki/File:95cs2032_%2849699975643%29_%28cropped%29.jpg) · Public domain | 가슴지느러미 | 인접 | - |

### 하동 섬진강 — 7종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 숭어 | `flathead_grey_mullet` | 흔함 | [이름 표기 없음](https://www.inaturalist.org/observations/118265233) · CC0 | 지느러미 2 · 가슴지느러미 | 확인 | - |
| 전어 | `dotted_gizzard_shad` | 흔함 | [TANIGAKI Taketo](https://www.inaturalist.org/observations/382902708) · CC BY-NC | 지느러미 1 · 가슴지느러미 | 기억 | - |
| 큰줄납자루 | `large_striped_bitterling` | 흔함 | [Dahyun-Cha](https://www.inaturalist.org/observations/192683297) · CC BY-NC | 수염 · 가슴지느러미 | 확인 | - |
| 줄종개 | `fourline_spined_loach` | 보통 | [Seokin Yang](https://www.inaturalist.org/observations/224134515) · CC BY-NC | 수염 · 가슴지느러미 | 기억 | - |
| 섬진자가사리 | `somjin_torrent_catfish` | 보통 | [taek-guen-im](https://www.inaturalist.org/observations/13315839) · CC BY-NC | 수염 · 가슴지느러미 | 기억 | - |
| 황어 | `japanese_dace` | 고급 | [r-fujii](https://www.inaturalist.org/observations/348904401) · CC BY-NC | 가슴지느러미 | 확인 | - |
| 모래주사 | `korean_sand_gudgeon` | 희귀 | [kieun_kim](https://www.inaturalist.org/observations/209387730) · CC BY-NC | 지느러미 3 · 수염 | 확인 | 옆구리 얼룩이 옅음 |

### 봉화 계곡 — 6종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 기름종개 | `hankuk_spined_loach` | 흔함 | [hyun-geun20](https://www.inaturalist.org/observations/396843892) · CC BY-NC | 수염 · 가슴지느러미 | 확인 | - |
| 자가사리 | `southern_torrent_catfish` | 흔함 | [Amaël Borzée](https://www.inaturalist.org/observations/4363525) · CC BY-NC | 지느러미 1 · 수염 · 가슴지느러미 | 기억 | - |
| 둑중개 | `korean_sculpin` | 고급 | [윤영진](https://www.inaturalist.org/observations/313749566) · CC BY-NC | 가슴지느러미 | 확인 | - |
| 흰수마자 | `naktong_barbel_gudgeon` | 희귀 | [신승엽](https://www.inaturalist.org/observations/415406195) · CC BY-NC | 지느러미 2 · 수염 · 가슴지느러미 | 인접 | - |
| 꼬치동자개 | `korean_stumpy_bullhead` | 희귀 | [taek-guen-im](https://www.inaturalist.org/observations/52093318) · CC BY-NC | 수염 · 가슴지느러미 | 불확실 | - |
| 얼룩새코미꾸리 | `naktong_nose_loach` | 영웅 | [summerju](https://www.inaturalist.org/observations/227233497) · CC BY-NC | 수염 · 가슴지느러미 | 확인 | - |

### 서천 국립생태원 — 10종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 수마트라 | `tiger_barb` | 흔함 | [Mark Henry Sabaj](https://www.inaturalist.org/observations/122864910) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 라스보라 헤테로모르파 | `harlequin_rasbora` | 흔함 | [Juan R. Lascorz](https://commons.wikimedia.org/wiki/File:01.Rasbora_heteromorpha.jpg) · CC BY-SA 3.0 | 가슴지느러미 | 기억 | - |
| 소드테일 | `swordtail` | 흔함 | [Corydoras-adolfoi](https://commons.wikimedia.org/wiki/File:DSC_0690_-_Edited.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 클라운로치 | `clown_loach` | 보통 | [BACbKA](https://commons.wikimedia.org/wiki/File:2015-09-13-223-Tiger-loach.jpg) · CC BY-SA 4.0 | 수염 · 가슴지느러미 | 기억 | - |
| 글라스캣피시 | `glass_catfish` | 보통 | [Iman Akbar](https://www.inaturalist.org/observations/283528164) · CC BY-NC-SA | 수염 · 가슴지느러미 | 기억 | 등지느러미가 따로 없음(진짜도 아주 작다) |
| 물총고기 | `banded_archerfish` | 고급 | [Ltshears](https://commons.wikimedia.org/wiki/File:ArcherFish01.jpg) · CC BY-SA 3.0 | 가슴지느러미 | 기억 | - |
| 코끼리코고기 | `elephantnose_fish` | 고급 | [David (Flickr 191928339@N02)](https://commons.wikimedia.org/wiki/File:Elefantenr%C3%BCsselfisch_%28Gnathonemus_petersii%29.jpg) · CC BY-SA 2.0 | - | 기억 | - |
| 클라운나이프피시 | `clown_knifefish` | 희귀 | [Mattia Nocciola](https://commons.wikimedia.org/wiki/File:Chitala_ornata_Natural_History_Museum_University_of_Pisa.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 폴립테루스 오르나티핀니스 | `ornate_bichir` | 희귀 | [Bloopityboop](https://commons.wikimedia.org/wiki/File:Polypterus_ornatipinnis_VA_01.jpg) · CC BY-SA 4.0 | 지느러미 11 | 기억 | - |
| 앨리게이터가 | `alligator_gar` | 영웅 | [Deskana](https://commons.wikimedia.org/wiki/File:Alligator_gar_%28Atractosteus_spatula%29_2013-09-13_11-40.jpg) · CC BY-SA 3.0 | 지느러미 3 · 가슴지느러미 | 기억 | - |

### 화천 화천천 — 5종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 대륙종개 | `siberian_stone_loach` | 흔함 | [Dahyun-Cha](https://www.inaturalist.org/observations/188770885) · CC BY-NC | 수염 · 가슴지느러미 | 인접 | - |
| 참종개 | `korean_spined_loach` | 보통 | [National Institute of Ecology](https://commons.wikimedia.org/wiki/File:Iksookimia_koreensis.jpg) · KOGL Type 1 | 지느러미 4 · 수염 | 기억 | - |
| 새미 | `tachanovsky_gudgeon` | 보통 | [Danila Melentev](https://www.inaturalist.org/observations/357974542) · CC BY-NC | 수염 · 가슴지느러미 | 인접 | - |
| 퉁가리 | `korean_torrent_catfish` | 보통 | [National Institute of Ecology](https://commons.wikimedia.org/wiki/File:Liobagrus_andersoni.jpg) · KOGL Type 1 | 수염 · 가슴지느러미 | 인접 | - |
| 끄리 | `korean_piscivorous_chub` | 고급 | [Ffish.asia](https://commons.wikimedia.org/wiki/File:Hasu-Q08924-DSC7484.jpg) · CC BY 4.0 | 가슴지느러미 | 인접 | - |

### 통영 항구 — 7종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 전갱이 | `japanese_horse_mackerel` | 보통 | [indianaspeciesfishing](https://www.inaturalist.org/observations/399443890) · CC BY-NC | 지느러미 4 | 기억 | - |
| 청보리멸 | `japanese_whiting` | 보통 | [Totti](https://commons.wikimedia.org/wiki/File:Sillago_japonica_Kagoshima.jpg) · CC BY-SA 4.0 | 지느러미 2 · 가슴지느러미 | 기억 | - |
| 망상어 | `temminck_surfperch` | 보통 | [タウナギ](https://commons.wikimedia.org/wiki/File:Ditrema_temmincki_temmincki_Oarai.jpg) · CC0 | 가슴지느러미 | 기억 | - |
| 쥐노래미 | `fat_greenling` | 고급 | [Wensen Wang](https://www.inaturalist.org/observations/378004155) · CC BY-SA 4.0 | 지느러미 2 · 가슴지느러미 | 기억 | - |
| 용치놀래기 | `multicolor_rainbowfish` | 고급 | [Totti](https://commons.wikimedia.org/wiki/File:Halichoeres_poecilopterus_Kinosaki.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 문치가자미 | `marbled_flounder` | 고급 | [sakai](https://www.inaturalist.org/observations/252213431) · CC BY-NC | - | 기억 | - |
| 성대 | `spiny_red_gurnard` | 고급 | [Daderot](https://commons.wikimedia.org/wiki/File:Chelidonichthys_spinosus_-_National_Museum_of_Nature_and_Science,_Tokyo_-_DSC06873.JPG) · CC0 | - | 기억 | - |

### 단양 남한강 — 9종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 됭경모치 | `jeon_stone_gudgeon` | 흔함 | [kieun_kim](https://www.inaturalist.org/observations/318688547) · CC BY-NC | 지느러미 3 · 수염 · 가슴지느러미 | 기억 | - |
| 살치 | `common_sharpbelly` | 흔함 | [Yung-Lun Lin](https://commons.wikimedia.org/wiki/File:Hemiculter_leucisculus_-_Yung-Lun_Lin_-_586203784.jpeg) · CC BY 4.0 | 지느러미 2 · 가슴지느러미 | 인접 | - |
| 배가사리 | `longfin_stone_gudgeon` | 보통 | [김대환, 이선미](https://www.inaturalist.org/observations/310401137) · CC BY-NC | 수염 | 인접 | - |
| 새코미꾸리 | `white_nose_loach` | 보통 | [김대환, 이선미](https://www.inaturalist.org/observations/310408092) · CC BY-NC | 지느러미 3 · 수염 · 가슴지느러미 | 인접 | - |
| 연준모치 | `eurasian_minnow` | 보통 | [Karelj](https://commons.wikimedia.org/wiki/File:Phoxinus_phoxinus_Prague_Vltava_2.jpg) · Public domain | 지느러미 1 · 가슴지느러미 | 인접 | - |
| 눈불개 | `barbel_chub` | 고급 | [Gaeho77](https://commons.wikimedia.org/wiki/File:Squaliobarbus_curriculus,_Seocheon.jpg) · CC BY-SA 4.0 | 수염 · 가슴지느러미 | 불확실 | - |
| 돌상어 | `shortbarbel_gudgeon` | 희귀 | [Seokin Yang](https://www.inaturalist.org/observations/220408509) · CC BY-NC | 지느러미 2 · 수염 | 인접 | - |
| 꾸구리 | `bighead_eightbarbel_gudgeon` | 희귀 | [kieun_kim](https://www.inaturalist.org/observations/196334210) · CC BY-NC | 지느러미 1 · 수염 · 가슴지느러미 | 인접 | - |
| 어름치 | `korean_spotted_barbel` | 영웅 | [김대환, 이선미](https://www.inaturalist.org/observations/310400416) · CC BY-NC | 수염 · 가슴지느러미 | 인접 | - |

### 서귀포 문섬 — 8종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 자리돔 | `pearl_spot_chromis` | 고급 | [ゆうき315](https://commons.wikimedia.org/wiki/File:Chromis_notata.jpg) · CC BY-SA 3.0 | 가슴지느러미 | 기억 | - |
| 줄도화돔 | `half_lined_cardinalfish` | 고급 | [indianaspeciesfishing](https://www.inaturalist.org/observations/398636579) · CC BY-NC | 지느러미 3 · 가슴지느러미 | 기억 | - |
| 파랑돔 | `neon_damselfish` | 고급 | [Diego Delso](https://commons.wikimedia.org/wiki/File:Damisela_ne%C3%B3n_%28Pomacentrus_coelestis%29,_Anilao,_Filipinas,_2023-08-23,_DD_45.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 금강바리 | `sea_goldie` | 희귀 | [Wolf Meusel](https://commons.wikimedia.org/wiki/File:05-01-29_D%C3%BCsseldorf_Aqua_Zoo_31.JPG) · Public domain | 지느러미 1 · 가슴지느러미 | 기억 | - |
| 범돔 | `stripey` | 희귀 | [Kuknam kim](https://commons.wikimedia.org/wiki/File:K230921%EB%B2%94%EB%8F%94.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 벵에돔 | `largescale_blackfish` | 희귀 | [Rakurakuda](https://commons.wikimedia.org/wiki/File:%E3%83%A1%E3%82%B8%E3%83%8A.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 청줄돔 | `bluestriped_angelfish` | 영웅 | [Photo by and (C)2007 Derek Ramsey (Ram-Man)](https://commons.wikimedia.org/wiki/File:Bluestriped_angelfish_Chaetodontoplus_septentrionalis_Side_1883px.jpg) · CC BY-SA 2.5 | 가슴지느러미 | 기억 | - |
| 붉바리 | `hong_kong_grouper` | 영웅 | [Totti](https://commons.wikimedia.org/wiki/File:Epinephelus_akaara_Toba.jpg) · CC BY-SA 4.0 | 지느러미 2 · 가슴지느러미 | 기억 | - |

### 울릉도 앞바다 — 6종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 불볼락 | `goldeye_rockfish` | 고급 | [Totti](https://commons.wikimedia.org/wiki/File:Sebastes_thompsoni_Asamushi3.jpg) · CC BY-SA 4.0 | 가슴지느러미 | 기억 | - |
| 임연수어 | `okhotsk_atka_mackerel` | 고급 | [sergeymakeev](https://www.inaturalist.org/observations/145409373) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 날치 | `japanese_flyingfish` | 희귀 | [taiwan_habu](https://www.inaturalist.org/observations/323769640) · CC BY-NC | 지느러미 2 · 가슴지느러미 | 기억 | - |
| 빨간횟대 | `elkhorn_sculpin` | 희귀 | [Paul Kim](https://www.inaturalist.org/observations/150897122) · CC BY-NC | 지느러미 1 | 기억 | - |
| 부시리 | `yellowtail_amberjack` | 희귀 | [S McKnight](https://www.inaturalist.org/observations/194577496) · CC BY-NC | - | 기억 | 사진이 자매종(*Seriola dorsalis*) |
| 혹돔 | `asian_sheepshead_wrasse` | 영웅 | [ふうけ](https://commons.wikimedia.org/wiki/File:Kobudai1501-2.jpg) · CC BY-SA 4.0 | - | 기억 | - |

### 기장 용궁사 앞바다 — 5종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 줄삼치 | `striped_bonito` | 영웅 | [huilanfeng77](https://www.inaturalist.org/observations/155301260) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 달고기 | `john_dory` | 영웅 | [Pierre Corbrion](https://www.inaturalist.org/observations/251442716) · CC BY-NC-SA | 가슴지느러미 | 기억 | - |
| 빨판상어 | `live_sharksucker` | 영웅 | [Mark Rosenstein](https://www.inaturalist.org/observations/10644232) · CC BY-NC | - | 기억 | - |
| 붉평치 | `opah` | 전설 | [Gonzalo Mucientes Sandoval](https://www.inaturalist.org/observations/200822175) · CC BY-NC | 가슴지느러미 | 인접 | - |
| 돗돔 | `striped_jewfish` | 신화 | [ゆうき315](https://commons.wikimedia.org/wiki/File:Stereolepis_doederleini.jpg) · CC BY-SA 4.0 | 지느러미 3 · 가슴지느러미 | 기억 | - |

### 남극 세종기지 앞바다 — 4종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 남극대구 | `black_rockcod` | 희귀 | [Sarka Masova](https://www.inaturalist.org/observations/45839264) · CC BY 4.0 | 지느러미 1 · 가슴지느러미 | 인접 | - |
| 에메랄드암치 | `emerald_rockcod` | 희귀 | [Zureks](https://commons.wikimedia.org/wiki/File:Emerald_rockcod,_Trematomus_bernacchii.jpg) · CC BY-SA 3.0 | - | 불확실 | - |
| 대리석암치 | `marbled_rockcod` | 희귀 | [Heran Wang](https://www.inaturalist.org/observations/398155766) · CC BY-NC | 가슴지느러미 | 인접 | - |
| 남극용고기 | `antarctic_dragonfish` | 영웅 | [Cristian Lagger](https://www.inaturalist.org/observations/38855682) · CC BY-NC | 지느러미 4 | 인접 | - |

### 고성 거진항 — 5종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 뚝지 | `smooth_lumpsucker` | 영웅 | [Erin McKittrick](https://www.inaturalist.org/observations/45638972) · CC BY 4.0 | 지느러미 3 · 가슴지느러미 | 기억 | - |
| 삼세기 | `shaggy_sea_raven` | 영웅 | [YockeyT](https://commons.wikimedia.org/wiki/File:Hemitripterus_villosus.jpg) · CC BY-SA 4.0 | 지느러미 1 | 기억 | - |
| 미거지 | `okhotsk_snailfish` | 영웅 | [sergeymakeev](https://www.inaturalist.org/observations/145377950) · CC BY-NC | - | 기억 | - |
| 홍살치 | `broadbanded_thornyhead` | 전설 | [alexei1969](https://www.inaturalist.org/observations/385948354) · CC BY-NC | 지느러미 1 | 불확실 | - (사진의 벌린 입을 다물려 그림) |
| 줄가자미 | `roughscale_sole` | 전설 | [신승엽](https://www.inaturalist.org/observations/419708808) · CC BY-NC | - | 기억 | - |

### 울릉분지 심해 — 4종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 가시베도라치 | `longsnout_prickleback` | 영웅 | [Institute of Marine Biology, Vladivostok (BOLD, 22220)](https://www.gbif.org/occurrence/2249154578) · CC BY 4.0 | 지느러미 2 | 인접 | - |
| 분홍꼼치 | `salmon_snailfish` | 영웅 | [taiwan_habu](https://www.inaturalist.org/observations/323600309) · CC BY-NC | - | 기억 | 아래 지느러미가 따로 없음 |
| 송곳니고기 | `common_fangtooth` | 전설 | [Ken Graham](https://www.inaturalist.org/observations/101595326) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 삼발이고기 | `tripod_fish` | 전설 | [Australian National Fish Collection, CSIRO](https://images.ala.org.au/image/7e6c7983-f94d-4f08-8dc9-64423da3eddd) · CC BY-NC-SA 3.0 | 지느러미 5 | 불확실 | 표본 사진이라 산 것과 빛이 다를 수 있음 |

### 갈라파고스 제도 — 7종

| 이름 | key | 등급 | 사진 | 새로 그린 곳 | 종 근거 | 남은 흠 |
|---|---|---|---|---|---|---|
| 면도날양쥐돔 | `razor_surgeonfish` | 희귀 | [Chris Kirby-Lambert](https://www.inaturalist.org/observations/331109531) · CC BY 4.0 | 지느러미 1 | 기억 | - |
| 바버피시 | `barberfish` | 희귀 | [Coughdrop12](https://commons.wikimedia.org/wiki/File:Barberfish-Aquarium-of-the-Pacific.png) · CC BY-SA 4.0 | - | 기억 | - |
| 청황줄퉁돔 | `blue_and_gold_snapper` | 영웅 | [Billy Bensted-Smith](https://www.inaturalist.org/observations/197419706) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 상형문자호크피시 | `hieroglyphic_hawkfish` | 영웅 | [Alberto Alcalá](https://commons.wikimedia.org/wiki/File:Cirrhitus_rivulatus_246775813.jpg) · CC BY 4.0 | 지느러미 2 | 기억 | - |
| 뿔닭복 | `guineafowl_puffer` | 영웅 | [Chris Spain](https://commons.wikimedia.org/wiki/File:Arothron_meleagris_449742970.jpg) · CC0 | 가슴지느러미 | 기억 | - |
| 할리퀸놀래기 | `harlequin_wrasse` | 전설 | [Malcolm Francis](https://www.inaturalist.org/observations/237404218) · CC BY-NC | 가슴지느러미 | 기억 | - |
| 돛지느러미바리 | `sailfin_grouper` | 신화 | [Daniel Z](https://commons.wikimedia.org/wiki/File:Mycteroperca_olfax_378001338.jpg) · CC BY 4.0 | 지느러미 1 | 기억 | - |

## 4. 죽은 물고기 · 표본 사진으로 지은 종

살아 있는 빛깔과 조금 다를 수 있다.

| 사진 | 종 |
|---|---|
| 박물관 · 연구 표본 | 성대 · 송곳니고기 · 가시베도라치 · 삼발이고기 · 돗돔(박제로 보임) |
| 잡은 물고기 · 시장 | 백연어 · 부시리 · 줄삼치 · 붉평치 · 벵에돔 · 숭어 · 전갱이 · 임연수어 · 전어 · 홍살치 · 문치가자미 · 날치 · 자리돔 |
| 물 밖 · 손 위 | 글라스캣피시 · 떡붕어 · 뚝지 · 꼬치동자개 · 줄도화돔 · 모래주사(그물 안) |

## 5. 사진이 없어 못 지은 19종

iNaturalist · Wikimedia Commons 두 곳에 사진이 없거나 내려받기가 거절됐다. 기억으로 그리면 다른 종이 되기 쉬워 짓지 않았다. 옆모습 사진이나 그림이 한 장 있으면 같은 방법으로 지을 수 있다.

| 낚시터 | 이름 | key | 학명 |
|---|---|---|---|
| 서울 청계천 | 줄몰개 | `manchurian_gudgeon` | *Gnathopogon strigatus* |
| 서울 청계천 | 얼룩동사리 | `korean_spotted_sleeper` | *Odontobutis interrupta* |
| 양평 두물머리 | 눈동자개 | `korean_bagrid` | *Pseudobagrus koreanus* |
| 창녕 우포늪 | 백조어 | `shortfin_culter` | *Culter brevicauda* |
| 춘천 소양호 | 치리 | `korean_sharpbelly` | *Hemiculter eigenmanni* |
| 춘천 소양호 | 납자루 | `slender_bitterling` | *Acheilognathus lanceolata intermedia* |
| 춘천 소양호 | 대농갱이 | `ussuri_catfish` | *Leiocassis ussuriensis* |
| 하동 섬진강 | 왕종개 | `king_spined_loach` | *Iksookimia longicorpa* |
| 하동 섬진강 | 임실납자루 | `imsil_bitterling` | *Acheilognathus somjinensis* |
| 봉화 계곡 | 칼납자루 | `korean_oily_bitterling` | *Acheilognathus koreensis* |
| 봉화 계곡 | 수수미꾸리 | `multiband_loach` | *Kichulchoia multifasciata* |
| 화천 화천천 | 금강모치 | `kumgang_fat_minnow` | *Rhynchocypris kumgangensis* |
| 화천 화천천 | 왜매치 | `korean_dwarf_gudgeon` | *Abbottina springeri* |
| 화천 화천천 | 묵납자루 | `korean_black_bitterling` | *Acheilognathus signifer* |
| 화천 화천천 | 가는돌고기 | `slender_shiner` | *Pseudopungtungia tenuicorpa* |
| 서귀포 문섬 | 쏠종개 | `striped_eel_catfish` | *Plotosus japonicus* |
| 남극 세종기지 앞바다 | 남극은어 | `antarctic_silverfish` | *Pleuragramma antarctica* |
| 울릉분지 심해 | 주먹물수배기 | `whitetail_fathead_sculpin` | *Malacocottus gibber* |
| 갈라파고스 제도 | 태평양크레올피시 | `pacific_creolefish` | *Paranthias colonus* |

## 6. 아직 손대지 않은 34종(물고기 몸이 아님)

| 몸 | 종 | 필요한 것 |
|---|---|---|
| 상어 · 은상어 10 | 두툽상어(`cloudy_catshark`) · 괭이상어(`japanese_bullhead_shark`) · 큰눈환도상어(`bigeye_thresher`) · 돌묵상어(`basking_shark`) · 청상아리(`shortfin_mako`) · 곱상어(`north_pacific_spiny_dogfish`) · 악상어(`salmon_shark`) · 은상어(`silver_chimaera`) · 마귀상어(`goblin_shark`) · 갈라파고스괭이상어(`galapagos_bullhead_shark`) | `cardfish/build.mjs` 의 상어 몸이나 V4 — 기준 그림 필요 |
| 고래 · 돌고래 8 | 낫돌고래(`pacific_whitesided_dolphin`) · 상괭이(`finless_porpoise`) · 참돌고래(`common_dolphin`) · 큰머리돌고래(`rissos_dolphin`) · 모래시계돌고래(`hourglass_dolphin`) · 참고래(`fin_whale`) · 까치돌고래(`dalls_porpoise`) · 큰부리고래(`bairds_beaked_whale`) | V4 — 네 방향 기준 그림 필요 |
| 긴 몸(장어 · 드렁허리 · 칠성장어) 7 | 드렁허리(`swamp_eel`) · 다묵장어(`far_eastern_brook_lamprey`) · 붕장어(`whitespotted_conger`) · 벌레문치(`tanaka_eelpout`) · 청자갈치(`porous_head_eelpout`) · 도요새장어(`slender_snipe_eel`) · 호랑이물뱀(`tiger_snake_eel`) | V4 또는 긴 몸 전용 — 기준 그림 필요 |
| 가오리 · 홍어 3 | 노랑가오리(`red_stingray`) · 나비가오리(`japanese_butterfly_ray`) · 맥케인홍어(`mccains_skate`) | `sculpt/meshkit.mjs` |
| 새우 · 게 · 가재 · 조개 · 크릴 6 | 귀이빨대칭이(`cockscomb_pearl_mussel`) · 징거미새우(`oriental_river_prawn`) · 동남참게(`japanese_mitten_crab`) · 가재(`korean_crayfish`) · 줄새우(`lake_prawn`) · 남극크릴(`antarctic_krill`) | `crustaceans-build.mjs` · `molluscs-build.mjs` |
