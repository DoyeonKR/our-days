# 낚시터별 새 종 170 — 점검 메모

작성 2026-12-27. 대상 파일은 `design/aqua3d-review/spots170/species.json` (17곳 x 10종). 이 문서를 쓸 때는 게임에 아무것도 넣지 않았다. 2026-12-28 에 이 가운데 113종을 게임에 넣었다(`STATUS.md` · README §10.110).

근거 열의 머리표는 아래 네 가지다.

| 머리표 | 뜻 | 종 수 |
| --- | --- | --- |
| 확인 | 그 낚시터(그 하천 · 호수) 조사나 기사에서 이름을 봤다 | 36 |
| 인접 | 같은 수계 · 같은 섬의 이웃 구간 조사에서 이름을 봤다 | 37 |
| 기억 | 일반 분포 지식으로 넣었다. 이번에 검색으로 확인하지 않았거나 못 했다 | 87 |
| 불확실 | 그 장소에 산다는 근거가 약하다. 바꿀 후보 | 10 |

논문 PDF 는 읽을 도구가 없어 초록과 검색 요약만 봤다. "확인"과 "인접"도 종 목록 전문을 본 것이 아니다.

## 1. 낚시터별 표

### 서울 청계천 (brook)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `stone_moroko` | 참붕어 | Pseudorasbora parva | 흔함 | fish | [확인] 서울시설공단 · 서울시 미디어허브 기사 |
| `striped_shiner` | 돌고기 | Pungtungia herzi | 흔함 | fish | [확인] 서울시 미디어허브 기사 |
| `amur_goby` | 밀어 | Rhinogobius brunneus | 흔함 | fish | [확인] 서울시 미디어허브 기사 |
| `manchurian_gudgeon` | 줄몰개 | Gnathopogon strigatus | 보통 | fish | [확인] 한국환경생태학회지 2013 초록 · 미디어허브 기사 |
| `short_barbel_gudgeon` | 몰개 | Squalidus japonicus coreanus | 보통 | fish | [확인] 한국환경생태학회지 2013 초록 |
| `river_tripletooth_goby` | 민물검정망둑 | Tridentiger brevispinis | 보통 | fish | [확인] 한국환경생태학회지 2013 초록 |
| `korean_spotted_sleeper` | 얼룩동사리 | Odontobutis interrupta | 보통 | fish | [확인] 서울시 미디어허브 기사 |
| `longnose_barbel` | 참마자 | Hemibarbus longirostris | 고급 | fish | [확인] 한국환경생태학회지 2013 초록 · 미디어허브 기사 |
| `khanka_spiny_bitterling` | 가시납지리 | Acheilognathus chankaensis | 고급 | fish | [확인] 한국환경생태학회지 2013 초록 |
| `korean_striped_bitterling` | 줄납자루 | Acheilognathus yamatsutae | 고급 | fish | [확인] 한국환경생태학회지 2013 초록 |

### 양평 두물머리 (dumulmeori)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `chinese_false_gudgeon` | 버들매치 | Abbottina rivularis | 흔함 | fish | [확인] 한국물환경학회지 2008 초록 |
| `korean_slender_gudgeon` | 긴몰개 | Squalidus gracilis majimae | 흔함 | fish | [확인] 한국물환경학회지 2008 초록 |
| `stone_gudgeon` | 돌마자 | Microphysogobio yaluensis | 흔함 | fish | [확인] 한국물환경학회지 2008 초록 |
| `eightbarbel_loach` | 쌀미꾸리 | Lefua costata | 보통 | fish | [확인] 한국물환경학회지 2008 초록 |
| `lutheri_spined_loach` | 점줄종개 | Cobitis lutheri | 보통 | fish | [확인] 한국물환경학회지 2008 초록 |
| `japanese_white_crucian` | 떡붕어 | Carassius cuvieri | 보통 | fish | [확인] 한국물환경학회지 2008 초록 |
| `korean_bagrid` | 눈동자개 | Pseudobagrus koreanus | 보통 | fish | [확인] 한국물환경학회지 2008 초록 |
| `barbel_steed` | 누치 | Hemibarbus labeo | 고급 | fish | [확인] 팔당호 어업대상 어류 논문(koreascholar 388305) |
| `silver_carp` | 백연어 | Hypophthalmichthys molitrix | 고급 | fish | [확인] 한국물환경학회지 2008 초록 |
| `hangang_bitterling` | 한강납줄개 | Rhodeus pseudosericeus | 희귀 | fish | [인접] 양평 흑천(남한강 지류) 서식 논문(한국어류학회지 2017 · 2018, 검색 요약) — 두물머리 합류부 자료는 아님 |

### 창녕 우포늪 (pond)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `chinese_bleak` | 왜몰개 | Aphyocypris chinensis | 흔함 | fish | [확인] 경남신문 우포늪 기사 |
| `rosy_bitterling` | 흰줄납줄개 | Rhodeus ocellatus | 흔함 | fish | [인접] 낙동강 하류 원동습지 조사(한국어류학회지 2001) · 우포늪 목록은 못 봄 |
| `korean_gudgeon` | 참몰개 | Squalidus chankaensis tsuchigae | 흔함 | fish | [인접] 낙동강 하류 원동습지 조사 · 우포늪 목록은 못 봄 |
| `swinhoe_sleeper` | 좀구굴치 | Micropercops swinhonis | 보통 | fish | [기억] 우포늪 기록은 확인 못 함 |
| `roundtail_paradise_fish` | 버들붕어 | Macropodus ocellatus | 보통 | fish | [기억] 우포늪 기록은 확인 못 함 |
| `kanehira_bitterling` | 납지리 | Acheilognathus rhombeus | 보통 | fish | [인접] 낙동강 하류 원동습지 조사 · 우포늪 목록은 못 봄 |
| `spotfin_bitterling` | 떡납줄갱이 | Rhodeus notatus | 보통 | fish | [불확실] 낙동강 수계 분포는 기억 · 우포늪 검색에서 이름을 못 찾음 |
| `swamp_eel` | 드렁허리 | Monopterus albus | 고급 | eel | [기억] 우포늪 기록은 확인 못 함 |
| `shortfin_culter` | 백조어 | Culter brevicauda | 고급 | fish | [확인] 목포늪 조사 기사(검색 요약) |
| `cockscomb_pearl_mussel` | 귀이빨대칭이 | Cristaria plicata | 희귀 | other | [기억] 우포늪 서식은 널리 알려졌으나 이번에 검색 확인 못 함 |

### 춘천 소양호 (soyang)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `korean_oily_shiner` | 참중고기 | Sarcocheilichthys variegatus wakiyae | 흔함 | fish | [확인] 한국환경생태학회지 2015 소양호 조사(검색 요약) |
| `korean_sharpbelly` | 치리 | Hemiculter eigenmanni | 흔함 | fish | [확인] 한국환경생태학회지 2015 초록 |
| `barcheek_goby` | 갈문망둑 | Rhinogobius giurinus | 흔함 | fish | [확인] 한국환경생태학회지 2015 초록 |
| `rainbow_gudgeon` | 중고기 | Sarcocheilichthys nigripinnis morii | 보통 | fish | [확인] 한국환경생태학회지 2015 소양호 조사(검색 요약) |
| `oriental_river_prawn` | 징거미새우 | Macrobrachium nipponense | 보통 | other | [확인] 소양호 쏘가리 식성 논문 2017(검색 요약) |
| `slender_bitterling` | 납자루 | Acheilognathus lanceolata intermedia | 보통 | fish | [기억] 한강 수계 분포는 기억 · 소양호 검색에서 이름을 못 찾음 |
| `bigfin_bitterling` | 큰납지리 | Acheilognathus macropterus | 보통 | fish | [불확실] 한강 수계 분포는 기억 · 소양호 검색에서 이름을 못 찾음 |
| `ussuri_catfish` | 대농갱이 | Leiocassis ussuriensis | 고급 | fish | [확인] 한국환경생태학회지 2015 초록 |
| `channel_catfish` | 찬넬동자개 | Ictalurus punctatus | 고급 | fish | [확인] 한국환경생태학회지 2015 초록 |
| `brown_trout` | 브라운송어 | Salmo trutta | 희귀 | fish | [인접] 소양강 브라운송어 정착 논문 2022 · 2024(검색 요약) — 호수가 아니라 댐 아래 소양강 |

### 하동 섬진강 (seomjin)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `flathead_grey_mullet` | 숭어 | Mugil cephalus | 흔함 | fish | [확인] 섬진강 하구 어류 조사(검색 요약) |
| `dotted_gizzard_shad` | 전어 | Konosirus punctatus | 흔함 | fish | [기억] 하구 조사 요약에서는 이름을 못 봄 |
| `large_striped_bitterling` | 큰줄납자루 | Acheilognathus majusculus | 흔함 | fish | [확인] 섬진강 하구 어류 조사(검색 요약) |
| `fourline_spined_loach` | 줄종개 | Cobitis tetralineata | 보통 | fish | [기억] 섬진강 고유종이라는 것은 기억 · 하동 구간 기록은 확인 못 함 |
| `king_spined_loach` | 왕종개 | Iksookimia longicorpa | 보통 | fish | [기억] 하동 구간 기록은 확인 못 함 |
| `somjin_torrent_catfish` | 섬진자가사리 | Liobagrus somjinensis | 보통 | fish | [기억] 하동 구간 기록은 확인 못 함 |
| `japanese_dace` | 황어 | Pseudaspius hakonensis | 고급 | fish | [확인] 섬진강 하구 어류 조사(검색 요약) |
| `japanese_mitten_crab` | 동남참게 | Eriocheir japonica | 고급 | other | [기억] 섬진강 참게가 동남참게라는 것은 기억 |
| `korean_sand_gudgeon` | 모래주사 | Microphysogobio koreensis | 희귀 | fish | [확인] 한국환경생물학회지 2015 섬진강 초록 |
| `imsil_bitterling` | 임실납자루 | Acheilognathus somjinensis | 영웅 | fish | [인접] 섬진강 조사 초록에 기록 · 주 서식지는 상류(임실 · 순창)라 하동과는 거리가 있음 |

### 봉화 계곡 (bonghwa)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `hankuk_spined_loach` | 기름종개 | Cobitis hankugensis | 흔함 | fish | [확인] 봉화군 2010~2011 어류 조사(검색 요약) |
| `southern_torrent_catfish` | 자가사리 | Liobagrus mediadiposalis | 흔함 | fish | [기억] 봉화 기록은 검색에서 못 찾음 |
| `korean_oily_bitterling` | 칼납자루 | Acheilognathus koreensis | 보통 | fish | [불확실] 낙동강 수계 고유종(남강 조사에서 12.6%, 검색 요약) — 봉화 계곡 구간 기록은 못 찾음 |
| `korean_crayfish` | 가재 | Cambaroides similis | 보통 | other | [기억] 봉화 기록은 확인 못 함 |
| `slender_catfish` | 미유기 | Silurus microdorsalis | 고급 | fish | [인접] 매일신문 2011 내성천 기사(검색 요약) |
| `korean_sculpin` | 둑중개 | Cottus koreanus | 고급 | fish | [확인] 봉화군 2010~2011 어류 조사(검색 요약) |
| `naktong_barbel_gudgeon` | 흰수마자 | Gobiobotia naktongensis | 희귀 | fish | [인접] 매일신문 2011 내성천 기사 — 계곡이 아니라 모래 하천 구간 |
| `multiband_loach` | 수수미꾸리 | Kichulchoia multifasciata | 희귀 | fish | [확인] 봉화군 2010~2011 어류 조사(검색 요약) |
| `korean_stumpy_bullhead` | 꼬치동자개 | Pseudobagrus brevicorpus | 희귀 | fish | [불확실] 낙동강 상류 고유종 · 멸종위기 I급 · 천연기념물(검색 요약) — 봉화 지점 기록은 못 찾음 |
| `naktong_nose_loach` | 얼룩새코미꾸리 | Koreocobitis naktongensis | 영웅 | fish | [확인] 봉화군 2010~2011 어류 조사(검색 요약) |

### 서천 국립생태원 (jungle)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `tiger_barb` | 수마트라 | Puntigrus tetrazona | 흔함 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `harlequin_rasbora` | 라스보라 헤테로모르파 | Trigonostigma heteromorpha | 흔함 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `swordtail` | 소드테일 | Xiphophorus hellerii | 흔함 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `clown_loach` | 클라운로치 | Chromobotia macracanthus | 보통 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `glass_catfish` | 글라스캣피시 | Kryptopterus vitreolus | 보통 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `banded_archerfish` | 물총고기 | Toxotes jaculatrix | 고급 | fish | [기억] 열대 담수 · 기수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `elephantnose_fish` | 코끼리코고기 | Gnathonemus petersii | 고급 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `clown_knifefish` | 클라운나이프피시 | Chitala ornata | 희귀 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `ornate_bichir` | 폴립테루스 오르나티핀니스 | Polypterus ornatipinnis | 희귀 | fish | [기억] 열대 담수 관상어 — 국립생태원 전시 목록은 확인 못 함 |
| `alligator_gar` | 앨리게이터가 | Atractosteus spatula | 영웅 | fish | [기억] 대형 담수 전시어 — 국립생태원 전시 목록은 확인 못 함 |

### 화천 화천천 (hwacheon)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `siberian_stone_loach` | 대륙종개 | Barbatula nuda | 흔함 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) — 화천천 자체는 아님 |
| `kumgang_fat_minnow` | 금강모치 | Rhynchocypris kumgangensis | 흔함 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |
| `korean_dwarf_gudgeon` | 왜매치 | Abbottina springeri | 흔함 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |
| `korean_spined_loach` | 참종개 | Iksookimia koreensis | 보통 | fish | [기억] 같은 한강 수계인 평창강 조사에는 기록 · 화천 구간은 확인 못 함 |
| `tachanovsky_gudgeon` | 새미 | Ladislavia taczanowskii | 보통 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |
| `korean_torrent_catfish` | 퉁가리 | Liobagrus andersoni | 보통 | fish | [인접] 북한강 수계 방태천 조사에 기록 · 화천 구간은 확인 못 함 |
| `far_eastern_brook_lamprey` | 다묵장어 | Lethenteron reissneri | 고급 | eel | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |
| `korean_piscivorous_chub` | 끄리 | Opsariichthys uncirostris amurensis | 고급 | fish | [인접] 춘천호 기록 — 화천천 자체는 확인 못 함 |
| `korean_black_bitterling` | 묵납자루 | Acheilognathus signifer | 희귀 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |
| `slender_shiner` | 가는돌고기 | Pseudopungtungia tenuicorpa | 희귀 | fish | [인접] 북한강 상류 민통선 하천 조사(한국환경생태학회지 2020) |

### 통영 항구 (harbor)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `japanese_horse_mackerel` | 전갱이 | Trachurus japonicus | 보통 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `japanese_whiting` | 청보리멸 | Sillago japonica | 보통 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `temminck_surfperch` | 망상어 | Ditrema temminckii | 보통 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `fat_greenling` | 쥐노래미 | Hexagrammos otakii | 고급 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `multicolor_rainbowfish` | 용치놀래기 | Parajulis poecilepterus | 고급 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `marbled_flounder` | 문치가자미 | Pseudopleuronectes yokohamae | 고급 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `spiny_red_gurnard` | 성대 | Chelidonichthys spinosus | 고급 | fish | [기억] 남해 연안 흔한 종 — 통영 조사 목록은 확인 못 함 |
| `whitespotted_conger` | 붕장어 | Conger myriaster | 희귀 | eel | [기억] 통영 붕장어 통발 어업은 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `cloudy_catshark` | 두툽상어 | Scyliorhinus torazame | 희귀 | shark | [기억] 남해 연안 분포는 기억 — 통영 기록은 확인 못 함 |
| `red_stingray` | 노랑가오리 | Hemitrygon akajei | 영웅 | ray | [기억] 남해 연안 분포는 기억 — 통영 기록은 확인 못 함 |

### 단양 남한강 (sanriver)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `jeon_stone_gudgeon` | 됭경모치 | Microphysogobio jeoni | 흔함 | fish | [기억] 한강 수계 분포는 기억 — 단양 구간 기록은 확인 못 함 |
| `common_sharpbelly` | 살치 | Hemiculter leucisculus | 흔함 | fish | [인접] 충주호 어류 조사 표(한국육수학회지 2005, 검색 요약) |
| `lake_prawn` | 줄새우 | Palaemon paucidens | 흔함 | other | [기억] 전국 하천 · 호수에 흔하다는 것은 기억 — 단양 기록은 검색에서 못 찾음 |
| `longfin_stone_gudgeon` | 배가사리 | Microphysogobio longidorsalis | 보통 | fish | [인접] 한강 수계 조사(검색 요약, 15.2%) — 단양 지점 자료는 아님 |
| `white_nose_loach` | 새코미꾸리 | Koreocobitis rotundicaudata | 보통 | fish | [인접] 같은 남한강 수계인 평창강 조사에 기록 — 단양 구간 자료는 아님 |
| `eurasian_minnow` | 연준모치 | Phoxinus phoxinus | 보통 | fish | [인접] 남한강 상류에만 산다고 적은 논문(검색 요약) — 단양 지점 기록은 못 찾음 |
| `barbel_chub` | 눈불개 | Squaliobarbus curriculus | 고급 | fish | [불확실] 한강 본류 분포는 기억 — 단양 · 충주호 검색 두 번 모두 이름을 못 찾음 |
| `shortbarbel_gudgeon` | 돌상어 | Gobiobotia brevibarba | 희귀 | fish | [인접] 한강 수계 조사(검색 요약) — 단양 지점 자료는 아님 |
| `bighead_eightbarbel_gudgeon` | 꾸구리 | Gobiobotia macrocephala | 희귀 | fish | [인접] 한강 수계 · 평창강 조사에 기록 — 단양 지점 자료는 아님 |
| `korean_spotted_barbel` | 어름치 | Hemibarbus mylodon | 영웅 | fish | [인접] 같은 남한강 수계인 평창강 조사에 기록 — 단양 구간 자료는 못 찾음 |

### 서귀포 문섬 (reef)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `pearl_spot_chromis` | 자리돔 | Chromis notata | 고급 | fish | [기억] 제주 자리돔은 널리 알려짐 — 문섬 종 목록은 확인 못 함 |
| `half_lined_cardinalfish` | 줄도화돔 | Ostorhinchus semilineatus | 고급 | fish | [기억] 제주 남부 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `neon_damselfish` | 파랑돔 | Pomacentrus coelestis | 고급 | fish | [기억] 제주 남부 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `sea_goldie` | 금강바리 | Pseudanthias squamipinnis | 희귀 | fish | [기억] 제주 남부 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `stripey` | 범돔 | Microcanthus strigatus | 희귀 | fish | [기억] 제주 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `striped_eel_catfish` | 쏠종개 | Plotosus japonicus | 희귀 | fish | [기억] 제주 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `largescale_blackfish` | 벵에돔 | Girella punctata | 희귀 | fish | [기억] 제주 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `bluestriped_angelfish` | 청줄돔 | Chaetodontoplus septentrionalis | 영웅 | fish | [기억] 제주 남부 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `hong_kong_grouper` | 붉바리 | Epinephelus akaara | 영웅 | fish | [기억] 제주 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |
| `japanese_bullhead_shark` | 괭이상어 | Heterodontus japonicus | 전설 | shark | [기억] 제주 연안 분포는 기억 — 문섬 종 목록은 확인 못 함 |

### 울릉도 앞바다 (ocean)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `pacific_herring` | 청어 | Clupea pallasii | 고급 | fish | [기억] 동해 분포는 기억 — 울릉도 기록은 확인 못 함 |
| `goldeye_rockfish` | 불볼락 | Sebastes thompsoni | 고급 | fish | [기억] 울릉도 열기 낚시는 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `okhotsk_atka_mackerel` | 임연수어 | Pleurogrammus azonus | 고급 | fish | [기억] 동해 중북부 분포는 기억 — 울릉도 기록은 확인 못 함 |
| `japanese_flyingfish` | 날치 | Cheilopogon agoo | 희귀 | fish | [기억] 울릉도 주변 여름 출현은 기억 — 종 수준 기록은 확인 못 함 |
| `elkhorn_sculpin` | 빨간횟대 | Alcichthys elongatus | 희귀 | fish | [기억] 동해 분포는 기억 — 울릉도 기록은 확인 못 함 |
| `yellowtail_amberjack` | 부시리 | Seriola aureovittata | 희귀 | fish | [기억] 울릉도 부시리 낚시는 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `asian_sheepshead_wrasse` | 혹돔 | Semicossyphus reticulatus | 영웅 | fish | [기억] 독도 혹돔굴은 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `pacific_whitesided_dolphin` | 낫돌고래 | Lagenorhynchus obliquidens | 영웅 | whale | [기억] 동해 분포는 기억 — 울릉도 기록은 확인 못 함 |
| `bigeye_thresher` | 큰눈환도상어 | Alopias superciliosus | 전설 | shark | [인접] 2013년 울산 표본이 이 종으로 확인됨(한국수산과학회지 2020, 검색 요약) — 울릉도 기록은 아님 |
| `basking_shark` | 돌묵상어 | Cetorhinus maximus | 전설 | shark | [기억] 동해 과거 출현 기록은 기억 — 울릉도 기록은 확인 못 함 |

### 기장 용궁사 앞바다 (palace)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `striped_bonito` | 줄삼치 | Sarda orientalis | 영웅 | fish | [기억] 남해 · 동해 남부 분포는 기억 — 기장 기록은 확인 못 함 |
| `john_dory` | 달고기 | Zeus faber | 영웅 | fish | [기억] 남해 분포는 기억 — 기장 기록은 확인 못 함 |
| `live_sharksucker` | 빨판상어 | Echeneis naucrates | 영웅 | fish | [기억] 한국 남부 해역 출현은 기억 — 기장 기록은 확인 못 함 |
| `japanese_butterfly_ray` | 나비가오리 | Gymnura japonica | 영웅 | ray | [기억] 남해 분포는 기억 — 기장 기록은 확인 못 함 |
| `opah` | 붉평치 | Lampris megalopsis | 전설 | fish | [인접] 2014년 삼척 첫 기록(한국어류학회지 2015) · 2023년 논문이 국내산 학명을 L. megalopsis 로 고치자고 제안(검색 요약) — 기장 기록은 아님 |
| `finless_porpoise` | 상괭이 | Neophocaena asiaeorientalis | 전설 | whale | [기억] 부산 연안 서식은 기억 — 이번에 검색 확인은 안 함 |
| `common_dolphin` | 참돌고래 | Delphinus delphis | 전설 | whale | [기억] 동해 남부 분포는 기억 — 기장 기록은 확인 못 함 |
| `rissos_dolphin` | 큰머리돌고래 | Grampus griseus | 전설 | whale | [기억] 한국 동해 · 남해 분포는 기억 — 기장 기록은 확인 못 함 |
| `shortfin_mako` | 청상아리 | Isurus oxyrinchus | 전설 | shark | [인접] 동해 혼획 집계에 청상아리 18마리(국립수산과학원 인용 기사, 검색 요약) — 기장 지점 기록은 아님 |
| `striped_jewfish` | 돗돔 | Stereolepis doederleini | 신화 | fish | [기억] 부산 근해 돗돔 어획 보도는 기억 — 이번에 검색 확인은 안 함 |

### 남극 세종기지 앞바다 (sejong)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `antarctic_krill` | 남극크릴 | Euphausia superba | 고급 | other | [기억] 남극해 전역 분포는 상식 — 마리안 소만 자료는 이번에 확인 안 함 |
| `antarctic_silverfish` | 남극은어 | Pleuragramma antarctica | 고급 | fish | [인접] 같은 킹조지섬 포터 소만에서 자어 기록(Polar Biology 2018, 검색 요약) — 성어 기록은 아님 |
| `antarctic_spiny_plunderfish` | 남극가시횟대 | Harpagifer antarcticus | 고급 | fish | [인접] 같은 킹조지섬의 포터 소만 문헌(검색 요약) — 마리안 소만 자료는 아님 |
| `black_rockcod` | 남극대구 | Notothenia coriiceps | 희귀 | fish | [인접] 포터 소만 문헌(검색 요약)과 극지연구소 연구 기억 — 마리안 소만 조사 자료는 못 찾음 |
| `emerald_rockcod` | 에메랄드암치 | Trematomus bernacchii | 희귀 | fish | [불확실] 남극 연안 분포는 기억 — 포터 소만 검색에서 이름을 못 찾음 |
| `marbled_rockcod` | 대리석암치 | Notothenia rossii | 희귀 | fish | [인접] 같은 킹조지섬 포터 소만 장기 조사 대상종(검색 요약) — 마리안 소만 자료는 아님 |
| `antarctic_dragonfish` | 남극용고기 | Parachaenichthys charcoti | 영웅 | fish | [인접] 같은 킹조지섬의 포터 소만 문헌(검색 요약) — 마리안 소만 자료는 아님 |
| `mccains_skate` | 맥케인홍어 | Bathyraja maccaini | 영웅 | ray | [인접] FishBase 분포가 사우스오크니 · 남셰틀랜드 제도~남극 반도, 수심 91~500 m(검색 요약) — 소만 안 기록은 아님 |
| `hourglass_dolphin` | 모래시계돌고래 | Lagenorhynchus cruciger | 전설 | whale | [기억] 드레이크 해협 · 남극해 분포는 기억 — 소만 안 기록은 확인 못 함 |
| `fin_whale` | 참고래 | Balaenoptera physalus | 신화 | whale | [기억] 남셰틀랜드 · 엘리펀트섬 주변 여름 섭이는 기억 — 이번에 검색 확인은 안 함 |

### 고성 거진항 (starsea)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `smooth_lumpsucker` | 뚝지 | Aptocyclus ventricosus | 영웅 | fish | [기억] 강원 고성 겨울 도치 어획은 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `shaggy_sea_raven` | 삼세기 | Hemitripterus villosus | 영웅 | fish | [기억] 동해 분포는 기억 — 거진 기록은 확인 못 함 |
| `tanaka_eelpout` | 벌레문치 | Lycodes tanakae | 영웅 | eel | [기억] 강원 고성 장치 어획은 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `okhotsk_snailfish` | 미거지 | Liparis ochotensis | 영웅 | fish | [기억] 강원 북부 물곰 어획은 널리 알려짐 — 이번에 검색 확인은 안 함 |
| `broadbanded_thornyhead` | 홍살치 | Sebastolobus macrochir | 전설 | fish | [불확실] FishBase 분포는 사가미만~쿠릴 · 사할린. 국내는 부산 위판장에 드물게 섞인다는 기사뿐(검색 요약) |
| `north_pacific_spiny_dogfish` | 곱상어 | Squalus suckleyi | 전설 | shark | [기억] 동해 분포는 기억 — 거진 기록은 확인 못 함 |
| `roughscale_sole` | 줄가자미 | Clidoderma asperrimum | 전설 | fish | [기억] 동해 분포는 기억 — 거진 기록은 확인 못 함 |
| `salmon_shark` | 악상어 | Lamna ditropis | 전설 | shark | [인접] 동해 혼획 집계에 악상어 14마리(국립수산과학원 인용 기사, 검색 요약) — 거진 지점 기록은 아님 |
| `dalls_porpoise` | 까치돌고래 | Phocoenoides dalli | 전설 | whale | [기억] 동해 북부 분포는 기억 — 거진 기록은 확인 못 함 |
| `bairds_beaked_whale` | 큰부리고래 | Berardius bairdii | 신화 | whale | [기억] 동해 분포는 기억 — 한국 쪽 최근 기록은 확인 못 함 |

### 울릉분지 심해 (abyss)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `porous_head_eelpout` | 청자갈치 | Bothrocara hollandi | 영웅 | eel | [인접] 동해 심해 어류 조사(검색 요약) — 울릉분지 지점 자료 전문은 못 봄 |
| `longsnout_prickleback` | 가시베도라치 | Lumpenella longirostris | 영웅 | fish | [인접] 동해 심해 저어류 우점종 조사(검색 요약) — 울릉분지 지점 자료 전문은 못 봄 |
| `whitetail_fathead_sculpin` | 주먹물수배기 | Malacocottus gibber | 영웅 | fish | [인접] 동해 심해 저어류 우점종 조사(검색 요약) — 울릉분지 지점 자료 전문은 못 봄 |
| `salmon_snailfish` | 분홍꼼치 | Careproctus rastrinus | 영웅 | fish | [기억] 동해 깊은 바다 분포는 기억 — 이번 검색에서는 확인 못 함 |
| `common_fangtooth` | 송곳니고기 | Anoplogaster cornuta | 전설 | fish | [기억] 과제 문서가 허용한 범세계 심해 중층종 — 동해(울릉분지) 기록은 없음 |
| `slender_snipe_eel` | 도요새장어 | Nemichthys scolopaceus | 전설 | eel | [기억] 과제 문서가 허용한 범세계 심해 중층종 — 동해(울릉분지) 기록은 없음 |
| `black_swallower` | 검은삼킴이 | Chiasmodon niger | 전설 | fish | [기억] 과제 문서가 허용한 범세계 심해 중층종 — 동해(울릉분지) 기록은 없음 |
| `tripod_fish` | 삼발이고기 | Bathypterois grallator | 전설 | fish | [불확실] 대서양 · 태평양 · 인도양의 바닥 심해종(중층종 아님) — 동해(울릉분지) 기록은 확인 못 함 |
| `silver_chimaera` | 은상어 | Chimaera phantasma | 전설 | shark | [불확실] 한국 남부 · 동해 비탈 분포는 기억 — 울릉분지 기록은 확인 못 함 |
| `goblin_shark` | 마귀상어 | Mitsukurina owstoni | 신화 | shark | [불확실] 일본 태평양 쪽 기록이 대부분 — 동해(울릉분지) 기록은 확인 못 함 |

### 갈라파고스 제도 (galapagos)

| key | 이름 | 학명 | 등급 | 몸 | 근거 |
| --- | --- | --- | --- | --- | --- |
| `razor_surgeonfish` | 면도날양쥐돔 | Prionurus laticlavius | 희귀 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `pacific_creolefish` | 태평양크레올피시 | Paranthias colonus | 희귀 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `barberfish` | 바버피시 | Johnrandallia nigrirostris | 희귀 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `blue_and_gold_snapper` | 청황줄퉁돔 | Lutjanus viridis | 영웅 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `hieroglyphic_hawkfish` | 상형문자호크피시 | Cirrhitus rivulatus | 영웅 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `guineafowl_puffer` | 뿔닭복 | Arothron meleagris | 영웅 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `tiger_snake_eel` | 호랑이물뱀 | Myrichthys tigrinus | 영웅 | eel | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `harlequin_wrasse` | 할리퀸놀래기 | Bodianus eclancheri | 전설 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `galapagos_bullhead_shark` | 갈라파고스괭이상어 | Heterodontus quoyi | 전설 | shark | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |
| `sailfin_grouper` | 돛지느러미바리 | Mycteroperca olfax | 신화 | fish | [기억] 갈라파고스 암초 도감 수준의 기억 — 이번에 검색 확인은 안 함 |

## 2. 점검

### (a) 서식지 확신이 완전하지 않은 종

불확실 10종. 검색하고도 근거를 못 찾았다. 규칙 3을 채우지 못한 자리이니 그림을 뽑기 전에 바꿀지 정해야 한다.

| 낚시터 | key | 이름 | 사유 |
| --- | --- | --- | --- |
| 창녕 우포늪 | `spotfin_bitterling` | 떡납줄갱이 | 낙동강 수계 분포는 기억 · 우포늪 검색에서 이름을 못 찾음 |
| 춘천 소양호 | `bigfin_bitterling` | 큰납지리 | 한강 수계 분포는 기억 · 소양호 검색에서 이름을 못 찾음 |
| 봉화 계곡 | `korean_oily_bitterling` | 칼납자루 | 낙동강 수계 고유종(남강 조사에서 12.6%, 검색 요약) — 봉화 계곡 구간 기록은 못 찾음 |
| 봉화 계곡 | `korean_stumpy_bullhead` | 꼬치동자개 | 낙동강 상류 고유종 · 멸종위기 I급 · 천연기념물(검색 요약) — 봉화 지점 기록은 못 찾음 |
| 단양 남한강 | `barbel_chub` | 눈불개 | 한강 본류 분포는 기억 — 단양 · 충주호 검색 두 번 모두 이름을 못 찾음 |
| 남극 세종기지 앞바다 | `emerald_rockcod` | 에메랄드암치 | 남극 연안 분포는 기억 — 포터 소만 검색에서 이름을 못 찾음 |
| 고성 거진항 | `broadbanded_thornyhead` | 홍살치 | FishBase 분포는 사가미만~쿠릴 · 사할린. 국내는 부산 위판장에 드물게 섞인다는 기사뿐(검색 요약) |
| 울릉분지 심해 | `tripod_fish` | 삼발이고기 | 대서양 · 태평양 · 인도양의 바닥 심해종(중층종 아님) — 동해(울릉분지) 기록은 확인 못 함 |
| 울릉분지 심해 | `silver_chimaera` | 은상어 | 한국 남부 · 동해 비탈 분포는 기억 — 울릉분지 기록은 확인 못 함 |
| 울릉분지 심해 | `goblin_shark` | 마귀상어 | 일본 태평양 쪽 기록이 대부분 — 동해(울릉분지) 기록은 확인 못 함 |

인접 37종. 같은 수계 · 같은 섬 · 같은 바다에서는 확인했지만 그 낚시터 지점 자료는 아니다. 출처는 1장 표의 근거 열에 있다.

| 낚시터 | 종 수 | 이름 |
| --- | --- | --- |
| 양평 두물머리 | 1 | 한강납줄개 |
| 창녕 우포늪 | 3 | 흰줄납줄개, 참몰개, 납지리 |
| 춘천 소양호 | 1 | 브라운송어 |
| 하동 섬진강 | 1 | 임실납자루 |
| 봉화 계곡 | 2 | 미유기, 흰수마자 |
| 화천 화천천 | 9 | 대륙종개, 금강모치, 왜매치, 새미, 퉁가리, 다묵장어, 끄리, 묵납자루, 가는돌고기 |
| 단양 남한강 | 7 | 살치, 배가사리, 새코미꾸리, 연준모치, 돌상어, 꾸구리, 어름치 |
| 울릉도 앞바다 | 1 | 큰눈환도상어 |
| 기장 용궁사 앞바다 | 2 | 붉평치, 청상아리 |
| 남극 세종기지 앞바다 | 6 | 남극은어, 남극가시횟대, 남극대구, 대리석암치, 남극용고기, 맥케인홍어 |
| 고성 거진항 | 1 | 악상어 |
| 울릉분지 심해 | 3 | 청자갈치, 가시베도라치, 주먹물수배기 |

기억 87종. 낚시터별로 묶는다. 사유는 1장 표의 근거 열에 있다.

| 낚시터 | 종 수 | 이름 |
| --- | --- | --- |
| 창녕 우포늪 | 4 | 좀구굴치, 버들붕어, 드렁허리, 귀이빨대칭이 |
| 춘천 소양호 | 1 | 납자루 |
| 하동 섬진강 | 5 | 전어, 줄종개, 왕종개, 섬진자가사리, 동남참게 |
| 봉화 계곡 | 2 | 자가사리, 가재 |
| 서천 국립생태원 | 10 | 수마트라, 라스보라 헤테로모르파, 소드테일, 클라운로치, 글라스캣피시, 물총고기, 코끼리코고기, 클라운나이프피시, 폴립테루스 오르나티핀니스, 앨리게이터가 |
| 화천 화천천 | 1 | 참종개 |
| 통영 항구 | 10 | 전갱이, 청보리멸, 망상어, 쥐노래미, 용치놀래기, 문치가자미, 성대, 붕장어, 두툽상어, 노랑가오리 |
| 단양 남한강 | 2 | 됭경모치, 줄새우 |
| 서귀포 문섬 | 10 | 자리돔, 줄도화돔, 파랑돔, 금강바리, 범돔, 쏠종개, 벵에돔, 청줄돔, 붉바리, 괭이상어 |
| 울릉도 앞바다 | 9 | 청어, 불볼락, 임연수어, 날치, 빨간횟대, 부시리, 혹돔, 낫돌고래, 돌묵상어 |
| 기장 용궁사 앞바다 | 8 | 줄삼치, 달고기, 빨판상어, 나비가오리, 상괭이, 참돌고래, 큰머리돌고래, 돗돔 |
| 남극 세종기지 앞바다 | 3 | 남극크릴, 모래시계돌고래, 참고래 |
| 고성 거진항 | 8 | 뚝지, 삼세기, 벌레문치, 미거지, 곱상어, 줄가자미, 까치돌고래, 큰부리고래 |
| 울릉분지 심해 | 4 | 분홍꼼치, 송곳니고기, 도요새장어, 검은삼킴이 |
| 갈라파고스 제도 | 10 | 면도날양쥐돔, 태평양크레올피시, 바버피시, 청황줄퉁돔, 상형문자호크피시, 뿔닭복, 호랑이물뱀, 할리퀸놀래기, 갈라파고스괭이상어, 돛지느러미바리 |

한글 이름이 정해진 국명이 아닌 것. 게임에 넣기 전에 이름을 정해야 한다.

| 낚시터 | 이름 | 상태 |
| --- | --- | --- |
| 서천 국립생태원 | 수마트라, 라스보라 헤테로모르파, 소드테일, 클라운로치, 글라스캣피시, 클라운나이프피시, 폴립테루스 오르나티핀니스, 앨리게이터가 | 관상어 유통명. 물총고기 · 코끼리코고기는 통용 번역명 |
| 남극 세종기지 앞바다 | 남극은어, 남극가시횟대, 에메랄드암치, 대리석암치, 남극용고기, 맥케인홍어 | 가칭(영어 이름을 옮겼다) |
| 남극 세종기지 앞바다 | 남극대구 | 극지연구소 보도자료 표기로 기억한다(확인 못 함). 같은 낚시터의 대구와 이름이 겹쳐 보인다 |
| 울릉분지 심해 | 송곳니고기, 도요새장어, 검은삼킴이, 삼발이고기 | 가칭 또는 국명 확인 못 함 |
| 갈라파고스 제도 | 10종 전부 | 가칭(영어 이름을 옮겼다) |
| 민물 고유종 | nameEn | FishBase 영어 이름이 없는 종은 한글 이름을 옮겨 적었다(예: Jeon's stone gudgeon, Hangang bitterling) |

불확실 종을 바꿀 때 쓸 수 있는 후보. 모두 이번 170종에 들어 있지 않다.

| 낚시터 | 후보 | 학명 | 메모 |
| --- | --- | --- | --- |
| 화천 화천천 · 단양 남한강 | 버들개 | Rhynchocypris steindachneri | 북한강 상류 조사에서 확인. 기존 버들치와 거의 같은 생김새라 뺐다 |
| 서울 청계천 | 참갈겨니 | Nipponocypris koreanus | 청계천 조사에서 확인. 기존 갈겨니와 거의 같은 생김새라 뺐다 |
| 하동 섬진강 | 재첩 | Corbicula 속 | 하동 특산. 조개라 molluscs-build 가 필요하고 other 가 하나 는다 |
| 하동 섬진강 | 점농어 | Lateolabrax maculatus | 섬진강 하구 조사에서 확인. 기존 농어와 닮았다 |
| 남극 세종기지 앞바다 | 표범물범 · 웨델물범 | Hydrurga leptonyx · Leptonychotes weddellii | 킹조지섬에 흔하다(기억). seal-build.mjs 가 있지만 other 가 는다 |
| 울릉분지 심해 | 붉은대게 | Chionoecetes japonicus | 동해 심해 대표종(기억). 기존 대게와 닮았고 other 가 는다 |
| 고성 거진항 | 까나리(양미리) | Ammodytes 속 | 강원 북부 겨울 특산(기억). 홍살치를 바꿀 때 |
| 울릉도 앞바다 · 고성 거진항 | 무태상어 | Carcharhinus brachyurus | 동해 혼획 집계에 1마리(검색 요약). 기존 미흑점상어 · 갈라파고스상어와 닮았다 |

### (b) V4 밖의 몸

몸 종류별 수: fish 136 · shark 10 · ray 3 · eel 7 · whale 8 · other 6.

`other` 6종. builder 경로는 모두 저장소에 있는 파일이다(검증 스크립트가 existsSync 로 확인).

| 낚시터 | key | 이름 | builder | 그 파일이 지금 짓는 종 | 새로 필요한 것 |
| --- | --- | --- | --- | --- | --- |
| 창녕 우포늪 | `cockscomb_pearl_mussel` | 귀이빨대칭이 | `design/aqua3d-review/galapagos/sculpt/molluscs-build.mjs` | 파란고리문어 · 앵무조개 · 대왕조개 | 대왕조개 껍데기 식을 날개 달린 민물조개 꼴로 바꾼 새 항목. 사실상 새 몸에 가깝다 |
| 춘천 소양호 | `oriental_river_prawn` | 징거미새우 | `design/aqua3d-review/galapagos/sculpt/shrimps-build.mjs` | 체리새우 · 독도새우 · 대하 | SPEC 한 줄. 몸길이만 한 둘째 집게다리가 지금 식에 없다 |
| 하동 섬진강 | `japanese_mitten_crab` | 동남참게 | `design/aqua3d-review/galapagos/sculpt/crustaceans-build.mjs` | 샐리라이트풋크랩 · 대게 · 왕게 · 닭새우 · 바닷가재 | 게 몸 SPEC 한 줄. 집게의 털 뭉치를 따로 그려야 한다 |
| 봉화 계곡 | `korean_crayfish` | 가재 | `design/aqua3d-review/galapagos/sculpt/crustaceans-build.mjs` | 샐리라이트풋크랩 · 대게 · 왕게 · 닭새우 · 바닷가재 | 가재(바닷가재) 몸 SPEC 한 줄. 집게가 크고 더듬이가 짧다 |
| 단양 남한강 | `lake_prawn` | 줄새우 | `design/aqua3d-review/galapagos/sculpt/shrimps-build.mjs` | 체리새우 · 독도새우 · 대하 | SPEC 한 줄. 몸 비율은 체리새우와 비슷하다 |
| 남극 세종기지 앞바다 | `antarctic_krill` | 남극크릴 | `design/aqua3d-review/galapagos/sculpt/shrimps-build.mjs` | 체리새우 · 독도새우 · 대하 | SPEC 한 줄. 집게가 없고 깃털 꼴 가슴다리와 드러난 아가미가 지금 식에 없다 |

과제 문서대로 fish · shark · ray · eel · whale 은 builder 를 `v4` 로 적었다. 다만 저장소는 2026-12-04 에 아래 세 몸을 V4 에서 떼어 따로 지었다. 실제 제작 때는 이 파일을 쓸 가능성이 높다.

| 몸 | 저장소의 전용 builder | V4 를 떠난 이유(파일 머리말) | 이번 목록의 해당 종 |
| --- | --- | --- | --- |
| ray | `design/aqua3d-review/galapagos/sculpt/rays-build.mjs` | V4 날개는 관절이 없어 판처럼 굳는다 | 노랑가오리, 나비가오리, 맥케인홍어 |
| eel | `design/aqua3d-review/galapagos/sculpt/longfish-build.mjs` | 관절 여섯으로는 긴 몸이 못 휜다 | 드렁허리, 다묵장어, 붕장어, 벌레문치, 청자갈치, 도요새장어, 호랑이물뱀 |
| whale | `design/aqua3d-review/galapagos/sculpt/cetaceans-build.mjs`, `design/aqua3d-review/galapagos/sculpt/whales-build.mjs` | 꼬리지느러미가 수평이라 fishkit 으로 따로 짓는다 | 낫돌고래, 상괭이, 참돌고래, 큰머리돌고래, 모래시계돌고래, 참고래, 까치돌고래, 큰부리고래 |

body 는 fish · shark 로 적었지만 생김새가 보통 물고기와 달라 V4 결과를 따로 봐야 하는 종.

| key | 이름 | 걸리는 점 |
| --- | --- | --- |
| `marbled_flounder`, `roughscale_sole` | 문치가자미, 줄가자미 | 납작하게 눕는 가자미. 시트의 옆모습 칸이 눈 있는 면이 되도록 봐야 한다(기존 광어와 같은 문제) |
| `far_eastern_brook_lamprey` | 다묵장어 | 턱 · 짝지느러미가 없고 아가미구멍 일곱 개. longfish 의 턱 벌림이 맞지 않는다 |
| `swamp_eel` | 드렁허리 | 지느러미가 거의 없는 뱀 꼴 |
| `silver_chimaera` | 은상어 | 상어가 아니라 은상어류. 큰 가슴지느러미와 실 같은 꼬리 |
| `tripod_fish` | 삼발이고기 | 몸길이만 한 지느러미 줄기 셋으로 선다. 줄기에 관절이 필요할 수 있다 |
| `slender_snipe_eel` | 도요새장어 | 두께 1 cm 안팎의 실 같은 몸과 벌어진 부리 |
| `japanese_flyingfish` | 날치 | 날개 꼴 가슴 · 배지느러미를 펴고 접는 움직임 |
| `live_sharksucker` | 빨판상어 | 머리 위 빨판은 윗면 그림으로만 보인다 |
| `smooth_lumpsucker`, `okhotsk_snailfish`, `salmon_snailfish` | 뚝지, 미거지, 분홍꼼치 | 공 · 올챙이 꼴 물렁한 몸과 배 빨판 |
| `glass_catfish` | 글라스캣피시 | 속이 비치는 몸. 텍스처만으로는 투명해 보이지 않는다 |
| `bigeye_thresher` | 큰눈환도상어 | 꼬리 위쪽 갈래가 몸길이만 하다 |
| `john_dory`, `opah` | 달고기, 붉평치 | 원반 꼴 몸. 달고기는 실 같은 등지느러미 가시 |

물개 · 펭귄 · 거북 · 문어 · 해파리 같은 새 틀은 넣지 않았다.

### (c) 충돌 점검

방법은 두 가지를 함께 썼다.

| 대상 | 방법 | 범위 |
| --- | --- | --- |
| 기존 가족 키 212개와 한글 이름 | import | `src/lib/aquarium.ts` 의 FAMILIES |
| 끝 종 · 치어(fry_) · 유어(juv_) 꼴의 키와 이름, 새우 · 이무기 · 갈라파고스 원본 가족 | import | `aquarium.ts` ALL_FORMS · finals, `shrimp.ts`, `imugifamilies.ts`, `galapagos.ts` |
| 그림 요청 파일에만 있는 키 | 정규식 | `design/aqua3d-review/*-prompts.json`, `galapagos/galapagos-prompts.mjs`, `scripts/aqua-art-prompts.mjs` |
| 기존 종의 학명(같은 동물인지) | 정규식 + 문자열 포함 | 위 파일과 `design/AQUARIUM-ART.md`, `src/lib/*.ts` 전체 글에서 새 학명(속 + 종)이 나오는지 |
| 낚시터 키 · 등급 띠 | import | `fishing.ts` SPOTS 의 pool, `fishingworld.ts` 의 TIMED_FISH · MOON_FISH |
| 가족 목록 밖의 언급(보스 · 이벤트 · 주석 · 문서) | 글 전체 검색(참고 출력) | `src/` · `scripts/` · `design/` 의 ts · tsx · json · mjs · md 에서 새 키(낱말 경계) · 한글 이름 · 영어 이름 |

학명이 적혀 있지 않은 기존 종(민물 토종 대부분)은 한글 이름과 종 지식으로 대조했다. 같은 동물로 판단해 뺀 것: 송어 · 시마연어(산천어), 황쏘가리(쏘가리), 향어 · 이스라엘잉어(잉어), 파타고니아이빨고기(메로), 미꾸리(미꾸라지), 대륙송사리(송사리), 참쉬리(쉬리), 꼼치(미거지와 겹침).

등급 띠는 그 낚시터 기존 pool 의 가장 낮은 등급부터, pool · 시간대 물고기의 가장 높은 등급(태초 제외)과 바닥 + 2단계 가운데 높은 쪽까지로 잡았다. 청계천은 기존이 흔함 · 보통뿐이라 고급까지만 썼다.

글 전체 검색에서 걸린 것은 모두 같은 동물이 아니었다. 밀어 · 성대는 다른 낱말의 일부, 가재 · 전갱이 · 자리돔은 기존 이름(바닷가재 · 줄전갱이 · 갈라파고스 자리돔)의 일부, 참몰개 · 참돌고래는 영어 이름의 gudgeon · dolphin 이 기존 키에 들어 있어서, 전어 · 둑중개 · 빨판상어 · 악상어는 주석 속 설명, 날치는 항해 화면의 장식(가족 아님), 청상아리는 청새리상어 요청문의 "NOT shortfin mako" 다. shrimp.ts 의 가족 31개에 민물새우 · 크릴은 없고, BOSSES 는 모두 기존 가족을 쓴다.

실행 명령(저장소 뿌리에서). 스크립트는 저장소 밖 임시 폴더에 두었고 저장소에는 남기지 않았다. 아래 전문을 파일로 저장해 같은 명령으로 다시 돌릴 수 있다.

```
node validate.mjs
```

출력(마지막 수정 뒤 실제 실행 결과):

```
낚시터 17 · 종 170 · 키 170 · 이름 170 · 학명 170
기존: 가족 212 · 키 687(끝 종 · 치어/유어 꼴 포함, import) · 이름 259 · 그림 요청 키 117(정규식) · 학명 182(정규식, 527개 파일)
몸: fish 136 · shark 10 · ray 3 · eel 7 · whale 8 · other 6
  brook       띠 흔함~영웅 | 흔함3 보통4 고급3
  dumulmeori  띠 흔함~희귀 | 흔함3 보통4 고급2 희귀1
  pond        띠 흔함~전설 | 흔함3 보통4 고급2 희귀1
  soyang      띠 흔함~희귀 | 흔함3 보통4 고급2 희귀1
  seomjin     띠 흔함~영웅 | 흔함3 보통3 고급2 희귀1 영웅1
  bonghwa     띠 흔함~전설 | 흔함2 보통2 고급2 희귀3 영웅1
  jungle      띠 흔함~전설 | 흔함3 보통2 고급2 희귀2 영웅1
  hwacheon    띠 흔함~전설 | 흔함3 보통3 고급2 희귀2
  harbor      띠 흔함~전설 | 보통3 고급4 희귀2 영웅1
  sanriver    띠 흔함~영웅 | 흔함3 보통3 고급1 희귀2 영웅1
  reef        띠 고급~전설 | 고급3 희귀4 영웅2 전설1
  ocean       띠 고급~신화 | 고급3 희귀3 영웅2 전설2
  palace      띠 영웅~신화 | 영웅4 전설5 신화1
  sejong      띠 고급~신화 | 고급3 희귀3 영웅2 전설1 신화1
  starsea     띠 영웅~신화 | 영웅4 전설5 신화1
  abyss       띠 영웅~신화 | 영웅4 전설5 신화1
  galapagos   띠 희귀~신화 | 희귀3 영웅4 전설2 신화1
기존 종과 같은 속(참고): korean_spotted_sleeper(Odontobutis interrupta), japanese_white_crucian(Carassius cuvieri), hangang_bitterling(Rhodeus pseudosericeus), rosy_bitterling(Rhodeus ocellatus), spotfin_bitterling(Rhodeus notatus), brown_trout(Salmo trutta), slender_catfish(Silurus microdorsalis), swordtail(Xiphophorus hellerii), kumgang_fat_minnow(Rhynchocypris kumgangensis), hong_kong_grouper(Epinephelus akaara), goldeye_rockfish(Sebastes thompsoni), yellowtail_amberjack(Seriola aureovittata), fin_whale(Balaenoptera physalus), blue_and_gold_snapper(Lutjanus viridis), harlequin_wrasse(Bodianus eclancheri)
새 종끼리 같은 속(참고): Rhinogobius[amur_goby,barcheek_goby] Squalidus[short_barbel_gudgeon,korean_slender_gudgeon,korean_gudgeon] Hemibarbus[longnose_barbel,barbel_steed,korean_spotted_barbel] Acheilognathus[khanka_spiny_bitterling,korean_striped_bitterling,kanehira_bitterling,slender_bitterling,bigfin_bitterling,large_striped_bitterling,imsil_bitterling,korean_oily_bitterling,korean_black_bitterling] Abbottina[chinese_false_gudgeon,korean_dwarf_gudgeon] Microphysogobio[stone_gudgeon,korean_sand_gudgeon,jeon_stone_gudgeon,longfin_stone_gudgeon] Cobitis[lutheri_spined_loach,fourline_spined_loach,hankuk_spined_loach] Pseudobagrus[korean_bagrid,korean_stumpy_bullhead] Rhodeus[hangang_bitterling,rosy_bitterling,spotfin_bitterling] Sarcocheilichthys[korean_oily_shiner,rainbow_gudgeon] Hemiculter[korean_sharpbelly,common_sharpbelly] Iksookimia[king_spined_loach,korean_spined_loach] Liobagrus[somjin_torrent_catfish,southern_torrent_catfish,korean_torrent_catfish] Gobiobotia[naktong_barbel_gudgeon,shortbarbel_gudgeon,bighead_eightbarbel_gudgeon] Koreocobitis[naktong_nose_loach,white_nose_loach] Heterodontus[japanese_bullhead_shark,galapagos_bullhead_shark] Lagenorhynchus[pacific_whitesided_dolphin,hourglass_dolphin] Notothenia[black_rockcod,marbled_rockcod]
기존 이름으로 끝나는 새 이름(참고): 참붕어~붕어, 얼룩동사리~동사리, 떡붕어~붕어, 눈동자개~동자개, 백연어~연어, 버들붕어~붕어, 찬넬동자개~동자개, 가재~바닷가재, 꼬치동자개~동자개, 전갱이~줄전갱이, 자리돔~갈라파고스 자리돔, 불볼락~볼락, 줄삼치~삼치, 남극은어~은어, 남극대구~대구, 맥케인홍어~홍어, 청자갈치~갈치, 마귀상어~귀상어
기존 글 1404개에 새 키 · 이름이 나오는 곳(참고, 파일 수): 밀어(46), 참몰개(28), 전어(1), 가재(18), 둑중개(2), 전갱이(9), 성대(1), 자리돔(6), 날치(4), 빨판상어(1), 참돌고래(12), 청상아리(4), 악상어(1)
통과: 17곳 x 10종, 키 · 이름 · 학명 겹침 없음, 형식 · 등급 띠 · builder 경로 이상 없음
```

스크립트 전문:

```js
// 저장소 뿌리에서: node <이 파일>   (src/ 는 읽기만 한다)
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const imp = (p) => import(pathToFileURL(path.resolve(p)).href);
const G = ["흔함", "보통", "고급", "희귀", "영웅", "전설", "신화", "태초"];
const D = JSON.parse(fs.readFileSync("design/aqua3d-review/spots170/species.json", "utf8"));
const a = await imp("src/lib/aquarium.ts"), sh = await imp("src/lib/shrimp.ts"), im = await imp("src/lib/imugifamilies.ts");
const ga = await imp("src/lib/galapagos.ts"), f = await imp("src/lib/fishing.ts"), w = await imp("src/lib/fishingworld.ts");
const errs = []; const bad = (m) => errs.push(m);

// 1) 이미 쓰는 키 · 이름: src/lib 를 import 해서 모은다 (가족 · 끝 종 · 치어/유어 꼴 · 새우 · 이무기 · 갈라파고스)
const keys = new Set(), names = new Set();
for (const x of [...a.FAMILIES, ...sh.SHRIMP_FAMILIES, ...im.IMUGI_FAMILIES, ...ga.GALAPAGOS_FAMILIES]) {
  keys.add(x.key); names.add(x.name);
  for (const s of x.finals || []) { keys.add(s.key); names.add(s.name); }
}
for (const x of a.ALL_FORMS || []) { if (x.key) keys.add(x.key); if (x.name) names.add(x.name); }
const famKeys = new Set(a.FAMILIES.map((x) => x.key)), famNames = new Set(a.FAMILIES.map((x) => x.name));
// 2) 그림 요청 파일의 키와 학명: 정규식으로 훑는다
const dir = "design/aqua3d-review";
const files = [...fs.readdirSync(dir).filter((n) => /-prompts\.json$/.test(n)).map((n) => `${dir}/${n}`),
  `${dir}/galapagos/galapagos-prompts.mjs`, "scripts/aqua-art-prompts.mjs", "design/AQUARIUM-ART.md",
  ...fs.readdirSync("src/lib").filter((n) => n.endsWith(".ts")).map((n) => `src/lib/${n}`)].filter((p) => fs.existsSync(p));
let hay = ""; const promptKeys = new Set();
for (const p of files) {
  const t = fs.readFileSync(p, "utf8"); hay += "\n" + t;
  if (!p.startsWith("src/")) for (const m of t.matchAll(/(?:^|[\s{,])"?([a-z][a-z0-9_]{2,})"?\s*:\s*[\[{"`]/g)) promptKeys.add(m[1]);
}
const sciOld = new Set([...hay.matchAll(/\(([A-Z][a-z]+ [a-z]{3,}(?: [a-z]{3,})?)\)/g)].map((m) => m[1]));
const genusOld = new Set([...sciOld].map((s) => s.split(" ")[0]));

// 3) 낚시터 · 등급 띠
const spots = f.SPOTS.map((s) => s.key);
const gradeOf = (k) => { const s = a.speciesOf?.(k)?.grade; if (s) return [s]; return (a.familyOf(k)?.finals || []).map((x) => x.grade); };
const band = {};
for (const s of f.SPOTS) {
  const pool = s.pool.map((p) => p[0]);
  const lows = pool.map((k) => Math.min(...gradeOf(k).map((g) => G.indexOf(g)))).filter(Number.isFinite);
  const extra = [...(w.TIMED_FISH || []), ...(w.MOON_FISH || [])].filter((t) => t.spot === s.key).flatMap((t) => gradeOf(t.species).map((g) => G.indexOf(g)));
  const lo = Math.min(...lows), hi = Math.max(...[...lows, ...extra].filter((i) => i < 7), lo + 2);
  band[s.key] = [lo, hi];
}

// 4) 본 검사
if (JSON.stringify(Object.keys(D)) !== JSON.stringify(spots)) bad(`낚시터 키가 SPOTS 와 다름: ${Object.keys(D)}`);
const all = [], seenK = new Map(), seenN = new Map(), seenS = new Map(), bodies = {}, genusHits = [], nameNear = [];
const BODY = ["fish", "shark", "ray", "eel", "whale", "other"];
const FIELDS = ["key", "nameKo", "nameEn", "sci", "grade", "body", "builder", "adultCm", "where", "sheet"];
for (const sp of Object.keys(D)) {
  const L = D[sp]; if (!Array.isArray(L) || L.length !== 10) bad(`${sp}: ${L?.length} 종`);
  for (const e of L) {
    all.push(e); const id = `${sp}/${e.key}`;
    if (JSON.stringify(Object.keys(e)) !== JSON.stringify(FIELDS)) bad(`${id}: 필드 ${Object.keys(e)}`);
    if (!/^[a-z][a-z0-9_]{0,27}$/.test(e.key) || /^(fry|juv)_/.test(e.key)) bad(`${id}: 키 형식`);
    if (seenK.has(e.key)) bad(`${id}: 키 중복 (${seenK.get(e.key)})`); seenK.set(e.key, sp);
    if (famKeys.has(e.key)) bad(`${id}: 기존 가족 키`);
    if (keys.has(e.key)) bad(`${id}: 기존 종 · 꼴 키`);
    if (promptKeys.has(e.key)) bad(`${id}: 그림 요청 파일에 있는 키`);
    if (seenN.has(e.nameKo)) bad(`${id}: 이름 중복 ${e.nameKo}`); seenN.set(e.nameKo, sp);
    if (famNames.has(e.nameKo)) bad(`${id}: 기존 가족 이름 ${e.nameKo}`);
    if (names.has(e.nameKo)) bad(`${id}: 기존 종 이름 ${e.nameKo}`);
    for (const n of names) if (n && n.length >= 2 && n !== e.nameKo && (e.nameKo.endsWith(n) || n.endsWith(e.nameKo))) nameNear.push(`${e.nameKo}~${n}`);
    const bin = e.sci.split(" ").slice(0, 2).join(" ");
    if (!/^[A-Z][a-z]+ [a-z]+( [a-z]+)?$/.test(e.sci)) bad(`${id}: 학명 형식 ${e.sci}`);
    if (seenS.has(bin)) bad(`${id}: 학명 중복 ${bin}`); seenS.set(bin, sp);
    if (hay.includes(bin)) bad(`${id}: 기존 파일에 있는 학명 ${bin}`);
    if (genusOld.has(bin.split(" ")[0])) genusHits.push(`${e.key}(${bin})`);
    if (!BODY.includes(e.body)) bad(`${id}: body ${e.body}`);
    bodies[e.body] = (bodies[e.body] || 0) + 1;
    if (e.body === "other" ? !(e.builder !== "v4" && fs.existsSync(e.builder)) : e.builder !== "v4") bad(`${id}: builder ${e.builder}`);
    if (!(typeof e.adultCm === "number" && e.adultCm > 0)) bad(`${id}: adultCm`);
    if (!e.sheet.startsWith(`Real adult `) || !e.sheet.includes(`(${e.sci})`) || /Exact side view|Ignore the side-view rule/.test(e.sheet)) bad(`${id}: sheet 꼴`);
    if (!/[가-힣]/.test(e.where) || !/[.다]$/.test(e.where)) bad(`${id}: where`);
    const gi = G.indexOf(e.grade), [lo, hi] = band[sp] || [0, 6];
    if (gi < lo || gi > hi) bad(`${id}: 등급 ${e.grade} 가 띠 ${G[lo]}~${G[hi]} 밖`);
  }
}
// 5) 참고: 가족 목록 밖(보스 · 주석 · 문서)에서 새 키 · 이름이 나오는지 글 전체를 훑는다
const walk = (d, acc = []) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, n.name); if (n.isDirectory()) { if (!/node_modules|spots170|\/(stage|v4-refs|sheets)$/.test(p)) walk(p, acc); } else if (/\.(ts|tsx|json|mjs|md)$/.test(n.name) && fs.statSync(p).size < 3e6) acc.push(p); } return acc; };
const texts = [...walk("src"), ...walk("design"), ...walk("scripts")].map((p) => fs.readFileSync(p, "utf8"));
const mention = [];
for (const e of all) {
  const en = e.nameEn.toLowerCase().replace(/^(common|korean|japanese|pacific|north pacific|far eastern|asian|oriental|chinese) /, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const reK = new RegExp("(^|[^a-z0-9_])" + e.key + "([^a-z0-9_]|$)"), reE = new RegExp("\\b" + en + "\\b", "i");
  const n = texts.filter((t) => reK.test(t) || t.includes(e.nameKo) || reE.test(t)).length;
  if (n) mention.push(`${e.nameKo}(${n})`);
}
const sameGenus = {}; for (const e of all) (sameGenus[e.sci.split(" ")[0]] ||= []).push(e.key);

console.log(`낚시터 ${Object.keys(D).length} · 종 ${all.length} · 키 ${seenK.size} · 이름 ${seenN.size} · 학명 ${seenS.size}`);
console.log(`기존: 가족 ${a.FAMILIES.length} · 키 ${keys.size}(끝 종 · 치어/유어 꼴 포함, import) · 이름 ${names.size} · 그림 요청 키 ${promptKeys.size}(정규식) · 학명 ${sciOld.size}(정규식, ${files.length}개 파일)`);
console.log(`몸: ${BODY.map((b) => `${b} ${bodies[b] || 0}`).join(" · ")}`);
for (const sp of Object.keys(D)) { const c = {}; D[sp].forEach((e) => (c[e.grade] = (c[e.grade] || 0) + 1)); console.log(`  ${sp.padEnd(11)} 띠 ${G[band[sp][0]]}~${G[band[sp][1]]} | ${G.filter((g) => c[g]).map((g) => g + c[g]).join(" ")}`); }
console.log(`기존 종과 같은 속(참고): ${genusHits.join(", ") || "없음"}`);
console.log(`새 종끼리 같은 속(참고): ${Object.entries(sameGenus).filter(([, v]) => v.length > 1).map(([g, v]) => `${g}[${v.join(",")}]`).join(" ")}`);
console.log(`기존 이름으로 끝나는 새 이름(참고): ${[...new Set(nameNear)].join(", ") || "없음"}`);
console.log(`기존 글 ${texts.length}개에 새 키 · 이름이 나오는 곳(참고, 파일 수): ${mention.join(", ") || "없음"}`);
console.log(errs.length ? `실패 ${errs.length}건\n` + errs.join("\n") : "통과: 17곳 x 10종, 키 · 이름 · 학명 겹침 없음, 형식 · 등급 띠 · builder 경로 이상 없음");
process.exit(errs.length ? 1 : 0);
```

### (d) 닮은꼴 — 그림과 모델에서 가르기 어려운 짝

| 묶음 | 낚시터 | 가르는 곳 |
| --- | --- | --- |
| 몰개 · 줄몰개 · 긴몰개 · 참몰개 | 청계천 · 두물머리 · 우포늪 | 수염 길이, 옆줄의 검은 점, 줄몰개만 점줄 여러 줄. 넷 다 은빛 5~10 cm |
| 납자루류 12종(가시납지리 · 줄납자루 · 한강납줄개 · 흰줄납줄개 · 납지리 · 떡납줄갱이 · 납자루 · 큰납지리 · 큰줄납자루 · 임실납자루 · 칼납자루 · 묵납자루)과 기존 각시붕어 | 민물 7곳 | 산란기 수컷 색과 지느러미 띠로만 갈린다. 시트는 모두 산란기 수컷으로 고정했다. 암컷 · 비산란기는 거의 같다 |
| 살치 · 치리 · 백조어와 기존 강준치 | 남한강 · 소양호 · 우포늪 | 입이 위로 선 정도와 옆줄이 꺾이는 모양. 넷 다 납작한 은빛 |
| 눈동자개 · 대농갱이 · 꼬치동자개와 기존 동자개 | 두물머리 · 소양호 · 봉화 | 몸 길이 비율과 얼룩. 꼬치동자개만 짧고 얼룩이 뚜렷하다 |
| 자가사리 · 섬진자가사리 · 퉁가리 | 봉화 · 섬진강 · 화천천 | 위아래 턱 길이와 꼬리지느러미 테두리. 그림으로는 거의 같다 |
| 점줄종개 · 줄종개 · 기름종개 · 참종개 · 왕종개 | 두물머리 · 섬진강 · 봉화 · 화천천 | 옆구리 무늬가 점줄 · 두 줄 · 네모 얼룩 · 빗살 · 굵은 세로띠 |
| 새코미꾸리 · 얼룩새코미꾸리 | 남한강 · 봉화 | 잔 점과 굵은 얼룩 |
| 돌마자 · 됭경모치 · 배가사리 · 모래주사 · 버들매치 · 왜매치와 기존 모래무지 | 민물 5곳 | 등지느러미 높이와 가장자리 모양. 모두 모래색 바닥 물고기 |
| 돌상어 · 꾸구리 · 흰수마자 | 남한강 · 봉화 | 수염 길이와 색, 몸통 띠 수 |
| 돌고기 · 가는돌고기 | 청계천 · 화천천 | 몸 굵기와 입술 두께 |
| 중고기 · 참중고기 | 소양호 | 아가미 뒤 초승달 무늬 유무 |
| 밀어 · 갈문망둑 · 민물검정망둑 | 청계천 · 소양호 | 뺨 무늬와 몸 색 |
| 얼룩동사리와 기존 동사리 | 청계천 | 몸통 띠가 끊기는지 |
| 떡붕어와 기존 붕어 | 두물머리 | 체고와 은빛 |
| 백연어와 기존 초어 | 두물머리 | 눈 위치와 배의 용골 |
| 징거미새우 · 줄새우와 기존 체리새우 | 소양호 · 남한강 | 긴 집게다리, 줄무늬 |
| 브라운송어와 기존 무지개송어 · 산천어 | 소양호 | 붉은 점과 옆구리 띠 유무 |
| 문치가자미 · 줄가자미와 기존 광어 | 통영 · 거진 | 눈이 오른쪽 · 왼쪽, 줄가자미는 돌기 |
| 쥐노래미 · 임연수어 | 통영 · 울릉도 | 꼬리지느러미가 곧은지 깊게 파였는지 |
| 부시리와 기존 방어 | 울릉도 | 위턱 뒤 모서리가 둥근지 각졌는지, 노란 띠의 세기. 모델로는 거의 같다 |
| 불볼락 · 홍살치와 기존 볼락 · 쏨뱅이 | 울릉도 · 거진 | 등 쪽 얼룩 수, 홍살치는 등지느러미 검은 점 |
| 줄삼치와 기존 가다랑어 · 삼치 | 기장 | 줄이 등 쪽 가로줄인지 배 쪽인지 |
| 붉바리와 기존 자바리 · 골리앗그루퍼, 돛지느러미바리 | 문섬 · 갈라파고스 | 붉은 점, 띠, 등지느러미 돛 |
| 괭이상어 · 갈라파고스괭이상어 | 문섬 · 갈라파고스 | 띠 무늬와 검은 점 무늬. 몸 꼴은 같다 |
| 두툽상어 · 곱상어와 기존 톱상어를 뺀 작은 상어 | 통영 · 거진 | 등지느러미 가시 유무와 위치 |
| 청상아리 · 악상어와 기존 백상아리 | 기장 · 거진 | 주둥이 길이, 배의 얼룩, 꼬리자루 둘째 용골 |
| 남극대구 · 대리석암치 · 에메랄드암치 · 남극가시횟대와 기존 메로 | 세종기지 | 머리 폭, 얼룩, 목덜미 흰 띠. 넷 다 갈색 얼룩 암치 꼴 |
| 맥케인홍어와 기존 홍어, 노랑가오리 · 나비가오리와 기존 가오리류 | 세종기지 · 통영 · 기장 | 원반 폭 비율, 꼬리 길이, 가시 |
| 참고래와 기존 브라이드고래 · 대왕고래 · 밍크고래 | 세종기지 | 아래턱 좌우 색이 다른 점, 머리 능선 수. 몸 꼴은 같다 |
| 낫돌고래 · 모래시계돌고래 · 참돌고래 · 까치돌고래와 기존 큰돌고래 · 점박이돌고래 | 울릉도 · 세종기지 · 기장 · 거진 | 옆구리 흰 무늬와 부리 길이 |
| 상괭이 · 큰머리돌고래와 기존 벨루가 · 들쇠고래 | 기장 | 등지느러미 유무, 흰 긁힌 자국 |
| 큰부리고래와 기존 향유고래를 뺀 부리 있는 고래 | 거진 | 긴 부리와 뒤로 치우친 작은 등지느러미 |
| 미거지 · 분홍꼼치 · 뚝지와 기존 블롭피시 | 거진 · 울릉분지 | 색과 꼬리 길이. 물렁한 올챙이 꼴 |
| 청자갈치 · 벌레문치 | 울릉분지 · 거진 | 크기와 무늬. 둘 다 등가시치류 |
| 송곳니고기 · 검은삼킴이와 기존 독사고기 · 초롱아귀 | 울릉분지 | 검은 몸과 긴 이빨. 몸 높이로 가른다 |
| 뿔닭복과 기존 가시복 · 황복 | 갈라파고스 | 검은 바탕 흰 점 |
| 할리퀸놀래기와 기존 스패니시 호그피시(같은 Bodianus 속) | 갈라파고스 | 얼룩 무늬 |
| 면도날양쥐돔과 기존 블루탱 | 갈라파고스 | 회색 몸 노란 꼬리 |
| 자리돔 · 파랑돔과 기존 갈라파고스 자리돔 | 문섬 · 갈라파고스 | 등 뒤 흰 점, 파란 몸 |

### (e) 규칙을 다 채우지 못한 곳

| 규칙 | 상태 |
| --- | --- |
| 1 겹치지 않기 | 키 · 한글 이름 · 학명 겹침 0건(스크립트). 학명이 없는 기존 종은 이름과 지식으로 대조했다 |
| 2 170종 서로 다름 | 충족 |
| 3 실제 서식지 | 다 채우지 못했다. 확인 36 · 인접 37 · 기억 87 · 불확실 10. 불확실 10종(떡납줄갱이, 큰납지리, 칼납자루, 꼬치동자개, 눈불개, 에메랄드암치, 홍살치, 삼발이고기, 은상어, 마귀상어)은 검색하고도 근거를 못 찾았는데 바꿀 확인된 종이 없어 남겼다. 눈불개는 두 번 검색해 두 번 다 못 찾았다. 바다 낚시터와 생태원은 종 목록 원문을 못 봐 대부분 기억이다. 울릉분지의 송곳니고기 · 도요새장어 · 검은삼킴이는 과제 문서가 허용한 범세계 심해 중층종이고 동해 기록은 없다 |
| 4 몸 | other 6종(민물조개 1 · 민물새우 2 · 게 1 · 가재 1 · 크릴 1). 민물 5종은 그 수계의 겹치지 않는 물고기가 모자라 넣었고, 남극크릴은 세종기지 바다의 대표종이라 넣었다. 물고기로 바꾸려면 (a)의 후보나 닮은꼴을 써야 한다 |
| 5 서로 다른 생김새 | 민물 8곳은 다 채우지 못했다. 기존 종과 겹치지 않으면서 그 수계에 사는 종이 넉넉하지 않아 납자루류 · 몰개류 · 종개류 · 모래무지류가 여러 곳에 들어갔다. (d) 참고 |
| 7 키 | 충족(28자 이하, fry_ · juv_ 로 시작하지 않음) |
| 8 등급 | 낚시터마다 낮은 등급 3~4 · 가운데 3~5 · 높은 등급 1~3. 등급이 세 단계뿐인 기장 · 거진 · 울릉분지는 영웅 4 · 전설 5 · 신화 1 |
