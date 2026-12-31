/* 제작한 3D 모델(GLB) — 있는 모델은 코드로 지은 임시 모델을 곧바로 갈아 끼운다. 받는 동안 · 실패해도 임시 모델이 그대로 보여서 수조가 비지 않는다.
 * 파일은 public/aqua/models(물고기 81 · 장식 37, 2026-11-03 사용자 승인 — design/aqua3d-review/stage-status.json). 바다거북 셋은 전용 코드 모델이라 없다. 목록이 파일과 같은지 gamepolish.test 가 본다.
 * 좌표: 위 +Y · 물고기 앞 +X(몸 가운데 원점) · 장식 앞 +Z(바닥 가운데 원점). 같은 물고기 여러 마리는 형상 · 재질을 나눠 쓴다(userData.glbShared — 한 마리 떠날 때 지우면 안 된다).
 * 2026-11-05 — 받아 푼 모델은 모듈 하나가 key 마다 세어 들고 있다(glbCache). 수조 탭을 오갈 때마다 전부 다시 받아 풀었고,
 *   치어 → 어린 → 다 큰 모습으로 자라며 안 쓰는 key(텍스처 768px ≈ 3MB)가 수조를 닫을 때까지 쌓였다.
 *   쓰는 곳이 0 이 되면 잠깐(IDLE_MS) 두었다가 지운다 — 탭을 바로 다시 열면 그대로 쓰고, 안 열면 메모리를 돌려준다. */
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { asset } from "../base.ts";
import { bearMotion, isQuadRig } from "./bearmotion.ts";
import { iguanaMotion, isIguanaRig } from "./iguanamotion.ts";
import { isSealionRig, sealionMotion } from "./sealionmotion.ts";
import { isWalrusRig, walrusMotion } from "./walrusmotion.ts";
import { finOverlay } from "./finmotion.ts";
import { cetaceanMotion, isCetaceanRig } from "./cetaceanmotion.ts";
import { isPenguinRig, penguinMotion } from "./penguinmotion.ts";
import { isOtterRig, otterMotion } from "./ottermotion.ts";
import { isRayRig, rayMotion } from "./raymotion.ts";
import { isTurtleRig, turtleMotion } from "./seaturtlemotion.ts";
import { isSealRig, sealMotion } from "./sealmotion.ts";
import { isJellyRig, isSalpRig, jellyGlass, jellyMotion, salpMotion } from "./jellymotion.ts";
import { clioneMotion, isClioneRig } from "./clionemotion.ts";
import { clamMotion, isClamRig, isNautilusRig, isOctoRig, nautilusMotion, octopusMotion } from "./molluscmotion.ts";
import { cuttleMotion, isCuttleRig } from "./cuttlemotion.ts";
import { argonautMotion, isArgonautRig } from "./argonautmotion.ts";
import { longBody } from "./longbody.ts";
import { gardenEelMotion, isGardenEelRig, isRibbonEelRig, isTrumpetRig, ribbonEelMotion, trumpetMotion } from "./longmotion.ts";
import { isSeaPigRig, isUrchinRig, seaPigMotion, urchinMotion } from "./benthicmotion.ts";
import { basketStarMotion, isBasketStarRig } from "./basketstarmotion.ts";
import { batfishMotion, isBatfishRig, isSeadragonRig, isSeahorseRig, seadragonMotion, seahorseMotion } from "./oddmotion.ts";
import { BodyDyn } from "./bodydyn.ts";
import { crabMotion, isCrabRig, isIsopodRig, isLobsterRig, isopodMotion, lobsterMotion } from "./legmotion.ts";
import { habitOf } from "./habits.ts";
import { breathOf, cephArmData, cephGlsl, octopusLike } from "./cephalopod.ts";
import { CEPH_V3, cephArmData as cephArmData3d, cephGlsl as cephGlsl3d } from "./cephalopod3d.ts";
import { CETACEAN, HUMAN_SWIMMERS, HUMAN_WALKERS, MAMMAL, MUSTELID, PENGUIN_WALKERS, PHOCID, URSID, RIBBON_FIN, STIFF_FINS, RIGID, SHARKS, anatomy, bodyKind, floating, verticalWave, bendProfile, finGain, flatBody, flutterGain, hoverPitch, jellyPulse, stepSwim, swimAngles, swimClock, turnCurl, type SwimPose } from "./anatomy.ts";
import { materialTweak } from "./appearance.ts";
import { FLUTTER_AMP, lurePoint, membraneWeights } from "./fins.ts";
import { HumanStep } from "./humanstep.ts";
import { topViewWidths } from "./topview.ts";
import { invertebrateMotion } from "./invertebrates.ts";
import { SUN_DIR, WATER_LIGHT, waterLitTree } from "./waterlight.ts";
import {createFishFace} from './faces.ts';
import {bossRevisionQuery, fishRevisionQuery} from './model-revisions.ts';
export const FISH_GLB: ReadonlySet<string> = new Set(["adelie_penguin", "african_penguin", "alligator_gar", "altum_angel", "amberjack", "amur_goby", "anchovy", "angae_catfish", "anglerfish", "antarctic_dragonfish", "antarctic_urchin", "arapaima", "argonaut", "asian_sheepshead_wrasse", "aurora_ray", "azure_dragonfish", "baengnyeon_koi", "banded_archerfish", "barbel_chub", "barbel_steed", "barberfish", "barcheek_goby", "barracuda", "barred_knifejaw", "basket_star", "beluga", "bigfin_bitterling", "bighead_eightbarbel_gudgeon", "bitterling", "black_ray", "black_rockcod", "black_seabream", "blackice_clown", "blacktip_reef_shark", "blobfish", "blue_and_gold_snapper", "blue_discus", "blue_marlin", "blue_ringed_octopus", "blue_shark", "blue_tang", "blue_whale", "bluefin_tuna", "bluegill", "bluestriped_angelfish", "bottlenose_dolphin", "boxfish", "broadbanded_thornyhead", "brown_trout", "brydes_whale", "bullhead", "bumphead_parrotfish", "butterflyfish", "cape_rock_lobster", "cardinal_tetra", "catfish", "channel_catfish", "char", "cherry_shrimp", "chinese_bleak", "chinese_false_gudgeon", "chinese_minnow", "chinstrap_penguin", "clawless_otter", "clione", "clown_knifefish", "clown_loach", "clown_triggerfish", "cobra_guppy", "cod", "coelacanth", "comet_gold", "common_carp", "common_dolphin", "common_fangtooth", "common_sharpbelly", "corydoras", "croaker", "crown_betta", "crucian", "cutlassfish_pollock", "dark_chub", "diamond_tetra", "dokdo_shrimp", "dokkaebi_ricefish", "dolphinfish", "dotted_gizzard_shad", "dugong", "eel", "eightbarbel_loach", "electric_eel", "elephant_seal", "elephantnose_fish", "elkhorn_sculpin", "emerald_rockcod", "emperor_penguin", "eurasian_minnow", "fat_greenling", "filefish", "flathead_grey_mullet", "fleshy_prawn", "flounder", "fourline_spined_loach", "frilled_shark", "fry_adelie_penguin", "fry_african_penguin", "fry_alligator_gar", "fry_amberjack", "fry_amur_goby", "fry_anchovy", "fry_angae_catfish", "fry_angel", "fry_anglerfish", "fry_antarctic_dragonfish", "fry_antarctic_urchin", "fry_arapaima", "fry_argonaut", "fry_arowana", "fry_asian_sheepshead_wrasse", "fry_astral", "fry_baengnyeon_koi", "fry_banded_archerfish", "fry_barbel_chub", "fry_barbel_steed", "fry_barberfish", "fry_barcheek_goby", "fry_barracuda", "fry_barred_knifejaw", "fry_basket_star", "fry_beluga", "fry_betta", "fry_bigfin_bitterling", "fry_bighead_eightbarbel_gudgeon", "fry_bitterling", "fry_black_rockcod", "fry_black_seabream", "fry_blacktip_reef_shark", "fry_blobfish", "fry_blue_and_gold_snapper", "fry_blue_marlin", "fry_blue_ringed_octopus", "fry_blue_shark", "fry_blue_tang", "fry_blue_whale", "fry_bluefin", "fry_bluegill", "fry_bluestriped_angelfish", "fry_bottlenose_dolphin", "fry_boxfish", "fry_broadbanded_thornyhead", "fry_brown_trout", "fry_brydes_whale", "fry_bullhead", "fry_bumphead_parrotfish", "fry_butterflyfish", "fry_cape_rock_lobster", "fry_catfish", "fry_channel_catfish", "fry_char", "fry_cherry_shrimp", "fry_chinese_bleak", "fry_chinese_false_gudgeon", "fry_chinese_minnow", "fry_chinstrap_penguin", "fry_clawless_otter", "fry_clione", "fry_clown", "fry_clown_knifefish", "fry_clown_loach", "fry_clown_triggerfish", "fry_cod", "fry_coelacanth", "fry_common_carp", "fry_common_dolphin", "fry_common_fangtooth", "fry_common_sharpbelly", "fry_corydoras", "fry_croaker", "fry_crucian", "fry_cutlassfish_pollock", "fry_dark_chub", "fry_discus", "fry_dokdo_shrimp", "fry_dokkaebi_ricefish", "fry_dolphinfish", "fry_dotted_gizzard_shad", "fry_dugong", "fry_eel", "fry_eightbarbel_loach", "fry_electric_eel", "fry_elephant_seal", "fry_elephantnose_fish", "fry_elkhorn_sculpin", "fry_emerald_rockcod", "fry_emperor_penguin", "fry_eurasian_minnow", "fry_fat_greenling", "fry_filefish", "fry_flathead_grey_mullet", "fry_fleshy_prawn", "fry_flounder", "fry_fourline_spined_loach", "fry_frilled_shark", "fry_fur_seal", "fry_galapagos_damselfish", "fry_galapagos_fur_seal", "fry_galapagos_lobster", "fry_galapagos_penguin", "fry_galapagos_sea_lion", "fry_galapagos_shark", "fry_garden_eel", "fry_gentoo_penguin", "fry_geumbi_mandarin", "fry_giant_clam", "fry_giant_isopod", "fry_giant_squid", "fry_giant_trevally", "fry_glass_catfish", "fry_goby", "fry_golden_cownose_ray", "fry_goldeye_rockfish", "fry_goldfish", "fry_goliath_grouper", "fry_goosefish", "fry_gourami", "fry_grass_carp", "fry_gray_whale", "fry_great_white", "fry_grouper", "fry_gudgeon", "fry_guineafowl_puffer", "fry_gulper_eel", "fry_guppy", "fry_hairtail", "fry_half_lined_cardinalfish", "fry_halfbeak", "fry_hammerhead", "fry_hangang_bitterling", "fry_hankuk_spined_loach", "fry_harlequin_rasbora", "fry_harlequin_wrasse", "fry_hatchetfish", "fry_hawksbill_turtle", "fry_hieroglyphic_hawkfish", "fry_hong_kong_grouper", "fry_humpback_whale", "fry_icefish", "fry_japanese_dace", "fry_japanese_flyingfish", "fry_japanese_horse_mackerel", "fry_japanese_sea_lion", "fry_japanese_white_crucian", "fry_japanese_whiting", "fry_jellyfish", "fry_jeon_stone_gudgeon", "fry_john_dory", "fry_kanehira_bitterling", "fry_kappa", "fry_khanka_spiny_bitterling", "fry_king_angelfish", "fry_king_crab", "fry_kissing_gourami", "fry_koi", "fry_korean_gudgeon", "fry_korean_oily_shiner", "fry_korean_piscivorous_chub", "fry_korean_sand_gudgeon", "fry_korean_sculpin", "fry_korean_slender_gudgeon", "fry_korean_spined_loach", "fry_korean_spotted_barbel", "fry_korean_striped_bitterling", "fry_korean_stumpy_bullhead", "fry_korean_torrent_catfish", "fry_kraken", "fry_lanternfish", "fry_large_striped_bitterling", "fry_largemouth_bass", "fry_largescale_blackfish", "fry_leafy_seadragon", "fry_leatherback_turtle", "fry_lenok", "fry_leopard_shark", "fry_lionfish", "fry_live_sharksucker", "fry_loach", "fry_lobster", "fry_loggerhead_turtle", "fry_longfin_stone_gudgeon", "fry_longnose_barbel", "fry_longsnout_prickleback", "fry_lutheri_spined_loach", "fry_mackerel", "fry_manatee", "fry_mandarin_fish", "fry_mandarinfish", "fry_manta", "fry_marble_ray", "fry_marbled_flounder", "fry_marbled_rockcod", "fry_marine_iguana", "fry_marlin", "fry_masu_salmon", "fry_megamouth", "fry_minke_whale", "fry_mobula_ray", "fry_molly", "fry_moorish_idol", "fry_moray", "fry_mudskipper", "fry_multicolor_rainbowfish", "fry_naktong_barbel_gudgeon", "fry_naktong_nose_loach", "fry_napoleon_wrasse", "fry_nautilus", "fry_neon_damselfish", "fry_nurse_shark", "fry_oarfish", "fry_octopus", "fry_okhotsk_atka_mackerel", "fry_okhotsk_snailfish", "fry_opah", "fry_orca", "fry_ornate_bichir", "fry_oscar", "fry_otter", "fry_pale_chub", "fry_parrotfish", "fry_patchwork_cuttlefish", "fry_pearl_spot_chromis", "fry_perch_kkeokji", "fry_picasso_triggerfish", "fry_pilot_whale", "fry_piranha", "fry_platy", "fry_pleco", "fry_polar_bear", "fry_porcupinefish", "fry_puffadder_shyshark", "fry_puffer", "fry_pygmy_seahorse", "fry_pyjama_shark", "fry_rainbow_gudgeon", "fry_rainbow_trout", "fry_ray", "fry_razor_surgeonfish", "fry_red_lipped_batfish", "fry_red_roman", "fry_red_snapper", "fry_redtail_catfish", "fry_ribbon_eel", "fry_ricefish", "fry_rising", "fry_river_tripletooth_goby", "fry_rockfish", "fry_rockfish_bollak", "fry_rosy_bitterling", "fry_roughscale_sole", "fry_roundtail_paradise_fish", "fry_sailfin_grouper", "fry_sailfin_sandfish", "fry_sailfish", "fry_sally_lightfoot_crab", "fry_salmon", "fry_salmon_snailfish", "fry_salp", "fry_sansin_sturgeon", "fry_saury", "fry_sawshark", "fry_scalloped_hammerhead", "fry_scorpionfish", "fry_sea_bass", "fry_sea_bream", "fry_sea_goldie", "fry_sea_otter", "fry_sea_pig", "fry_seahorse", "fry_sevengill_shark", "fry_shaggy_sea_raven", "fry_shiri", "fry_short_barbel_gudgeon", "fry_shortbarbel_gudgeon", "fry_siberian_stone_loach", "fry_silky_shark", "fry_silver_carp", "fry_skate", "fry_skipjack_tuna", "fry_skygazer", "fry_sleeper", "fry_smelt", "fry_smooth_lumpsucker", "fry_snakehead", "fry_snow_crab", "fry_somjin_torrent_catfish", "fry_southern_right_whale", "fry_southern_torrent_catfish", "fry_spanish_hogfish", "fry_spanish_mackerel", "fry_sperm_whale", "fry_spiny_red_gurnard", "fry_spotfin_bitterling", "fry_spotted_dolphin", "fry_spotted_eagle_ray", "fry_spotted_seal", "fry_spotted_trumpetfish", "fry_squid", "fry_starfish", "fry_steller_sea_lion", "fry_stone_gudgeon", "fry_stone_moroko", "fry_striped_bonito", "fry_striped_jack", "fry_striped_jewfish", "fry_striped_shiner", "fry_stripey", "fry_sturgeon", "fry_sunfish", "fry_sweetfish", "fry_swinhoe_sleeper", "fry_swordfish", "fry_swordtail", "fry_tachanovsky_gudgeon", "fry_temminck_surfperch", "fry_tetra", "fry_thresher_shark", "fry_tiger_barb", "fry_tiger_shark", "fry_toothfish", "fry_tripod_fish", "fry_unmu_trout", "fry_viperfish", "fry_wahoo", "fry_walrus", "fry_water_imugi", "fry_whale_shark", "fry_white_nose_loach", "fry_whitetip_reef_shark", "fry_yellowfin_tuna", "fry_yellowtail", "fry_yellowtail_amberjack", "fry_yeouiju_goldfish", "fry_yujin", "fry_zebra_danio", "fullred_guppy", "fur_seal", "galapagos_damselfish", "galapagos_fur_seal", "galapagos_lobster", "galapagos_penguin", "galapagos_sea_lion", "galapagos_shark", "galaxy_fish", "garden_eel", "genesis_fish", "gentoo_penguin", "geumbi_mandarin", "giant_clam", "giant_isopod", "giant_squid", "giant_trevally", "glass_catfish", "glowlight_tetra", "goby", "golden_arowana", "golden_cownose_ray", "golden_dragonfish", "goldeye_rockfish", "goliath_grouper", "goosefish", "gourami", "grass_carp", "gray_whale", "great_white", "grouper", "gudgeon", "guineafowl_puffer", "gulper_eel", "hairtail", "half_lined_cardinalfish", "halfbeak", "halfmoon_betta", "hammerhead", "hangang_bitterling", "hankuk_spined_loach", "harlequin_rasbora", "harlequin_wrasse", "hatchetfish", "hawksbill_turtle", "hieroglyphic_hawkfish", "hong_kong_grouper", "humpback_whale", "icefish", "imugi_fish", "japanese_dace", "japanese_flyingfish", "japanese_horse_mackerel", "japanese_sea_lion", "japanese_white_crucian", "japanese_whiting", "jellyfish", "jeon_stone_gudgeon", "john_dory", "juv_adelie_penguin", "juv_african_penguin", "juv_alligator_gar", "juv_amberjack", "juv_amur_goby", "juv_anchovy", "juv_angae_catfish", "juv_angel", "juv_anglerfish", "juv_antarctic_dragonfish", "juv_antarctic_urchin", "juv_arapaima", "juv_argonaut", "juv_arowana", "juv_asian_sheepshead_wrasse", "juv_astral", "juv_baengnyeon_koi", "juv_banded_archerfish", "juv_barbel_chub", "juv_barbel_steed", "juv_barberfish", "juv_barcheek_goby", "juv_barracuda", "juv_barred_knifejaw", "juv_basket_star", "juv_beluga", "juv_betta", "juv_bigfin_bitterling", "juv_bighead_eightbarbel_gudgeon", "juv_bitterling", "juv_black_rockcod", "juv_black_seabream", "juv_blacktip_reef_shark", "juv_blobfish", "juv_blue_and_gold_snapper", "juv_blue_marlin", "juv_blue_ringed_octopus", "juv_blue_shark", "juv_blue_tang", "juv_blue_whale", "juv_bluefin", "juv_bluegill", "juv_bluestriped_angelfish", "juv_bottlenose_dolphin", "juv_boxfish", "juv_broadbanded_thornyhead", "juv_brown_trout", "juv_brydes_whale", "juv_bullhead", "juv_bumphead_parrotfish", "juv_butterflyfish", "juv_cape_rock_lobster", "juv_catfish", "juv_channel_catfish", "juv_char", "juv_cherry_shrimp", "juv_chinese_bleak", "juv_chinese_false_gudgeon", "juv_chinese_minnow", "juv_chinstrap_penguin", "juv_clawless_otter", "juv_clione", "juv_clown", "juv_clown_knifefish", "juv_clown_loach", "juv_clown_triggerfish", "juv_cod", "juv_coelacanth", "juv_common_carp", "juv_common_dolphin", "juv_common_fangtooth", "juv_common_sharpbelly", "juv_corydoras", "juv_croaker", "juv_crucian", "juv_cutlassfish_pollock", "juv_dark_chub", "juv_discus", "juv_dokdo_shrimp", "juv_dokkaebi_ricefish", "juv_dolphinfish", "juv_dotted_gizzard_shad", "juv_dugong", "juv_eel", "juv_eightbarbel_loach", "juv_electric_eel", "juv_elephant_seal", "juv_elephantnose_fish", "juv_elkhorn_sculpin", "juv_emerald_rockcod", "juv_emperor_penguin", "juv_eurasian_minnow", "juv_fat_greenling", "juv_filefish", "juv_flathead_grey_mullet", "juv_fleshy_prawn", "juv_flounder", "juv_fourline_spined_loach", "juv_frilled_shark", "juv_fur_seal", "juv_galapagos_damselfish", "juv_galapagos_fur_seal", "juv_galapagos_lobster", "juv_galapagos_penguin", "juv_galapagos_sea_lion", "juv_galapagos_shark", "juv_garden_eel", "juv_gentoo_penguin", "juv_geumbi_mandarin", "juv_giant_clam", "juv_giant_isopod", "juv_giant_squid", "juv_giant_trevally", "juv_glass_catfish", "juv_goby", "juv_golden_cownose_ray", "juv_goldeye_rockfish", "juv_goldfish", "juv_goliath_grouper", "juv_goosefish", "juv_gourami", "juv_grass_carp", "juv_gray_whale", "juv_great_white", "juv_grouper", "juv_gudgeon", "juv_guineafowl_puffer", "juv_gulper_eel", "juv_guppy", "juv_hairtail", "juv_half_lined_cardinalfish", "juv_halfbeak", "juv_hammerhead", "juv_hangang_bitterling", "juv_hankuk_spined_loach", "juv_harlequin_rasbora", "juv_harlequin_wrasse", "juv_hatchetfish", "juv_hawksbill_turtle", "juv_hieroglyphic_hawkfish", "juv_hong_kong_grouper", "juv_humpback_whale", "juv_icefish", "juv_japanese_dace", "juv_japanese_flyingfish", "juv_japanese_horse_mackerel", "juv_japanese_sea_lion", "juv_japanese_white_crucian", "juv_japanese_whiting", "juv_jellyfish", "juv_jeon_stone_gudgeon", "juv_john_dory", "juv_kanehira_bitterling", "juv_kappa", "juv_khanka_spiny_bitterling", "juv_king_angelfish", "juv_king_crab", "juv_kissing_gourami", "juv_koi", "juv_korean_gudgeon", "juv_korean_oily_shiner", "juv_korean_piscivorous_chub", "juv_korean_sand_gudgeon", "juv_korean_sculpin", "juv_korean_slender_gudgeon", "juv_korean_spined_loach", "juv_korean_spotted_barbel", "juv_korean_striped_bitterling", "juv_korean_stumpy_bullhead", "juv_korean_torrent_catfish", "juv_kraken", "juv_lanternfish", "juv_large_striped_bitterling", "juv_largemouth_bass", "juv_largescale_blackfish", "juv_leafy_seadragon", "juv_leatherback_turtle", "juv_lenok", "juv_leopard_shark", "juv_lionfish", "juv_live_sharksucker", "juv_loach", "juv_lobster", "juv_loggerhead_turtle", "juv_longfin_stone_gudgeon", "juv_longnose_barbel", "juv_longsnout_prickleback", "juv_lutheri_spined_loach", "juv_mackerel", "juv_manatee", "juv_mandarin_fish", "juv_mandarinfish", "juv_manta", "juv_marble_ray", "juv_marbled_flounder", "juv_marbled_rockcod", "juv_marine_iguana", "juv_marlin", "juv_masu_salmon", "juv_megamouth", "juv_minke_whale", "juv_mobula_ray", "juv_molly", "juv_moorish_idol", "juv_moray", "juv_mudskipper", "juv_multicolor_rainbowfish", "juv_naktong_barbel_gudgeon", "juv_naktong_nose_loach", "juv_napoleon_wrasse", "juv_nautilus", "juv_neon_damselfish", "juv_nurse_shark", "juv_oarfish", "juv_octopus", "juv_okhotsk_atka_mackerel", "juv_okhotsk_snailfish", "juv_opah", "juv_orca", "juv_ornate_bichir", "juv_oscar", "juv_otter", "juv_pale_chub", "juv_parrotfish", "juv_patchwork_cuttlefish", "juv_pearl_spot_chromis", "juv_perch_kkeokji", "juv_picasso_triggerfish", "juv_pilot_whale", "juv_piranha", "juv_platy", "juv_pleco", "juv_polar_bear", "juv_porcupinefish", "juv_puffadder_shyshark", "juv_puffer", "juv_pygmy_seahorse", "juv_pyjama_shark", "juv_rainbow_gudgeon", "juv_rainbow_trout", "juv_ray", "juv_razor_surgeonfish", "juv_red_lipped_batfish", "juv_red_roman", "juv_red_snapper", "juv_redtail_catfish", "juv_ribbon_eel", "juv_ricefish", "juv_rising", "juv_river_tripletooth_goby", "juv_rockfish", "juv_rockfish_bollak", "juv_rosy_bitterling", "juv_roughscale_sole", "juv_roundtail_paradise_fish", "juv_sailfin_grouper", "juv_sailfin_sandfish", "juv_sailfish", "juv_sally_lightfoot_crab", "juv_salmon", "juv_salmon_snailfish", "juv_salp", "juv_sansin_sturgeon", "juv_saury", "juv_sawshark", "juv_scalloped_hammerhead", "juv_scorpionfish", "juv_sea_bass", "juv_sea_bream", "juv_sea_goldie", "juv_sea_otter", "juv_sea_pig", "juv_seahorse", "juv_sevengill_shark", "juv_shaggy_sea_raven", "juv_shiri", "juv_short_barbel_gudgeon", "juv_shortbarbel_gudgeon", "juv_siberian_stone_loach", "juv_silky_shark", "juv_silver_carp", "juv_skate", "juv_skipjack_tuna", "juv_skygazer", "juv_sleeper", "juv_smelt", "juv_smooth_lumpsucker", "juv_snakehead", "juv_snow_crab", "juv_somjin_torrent_catfish", "juv_southern_right_whale", "juv_southern_torrent_catfish", "juv_spanish_hogfish", "juv_spanish_mackerel", "juv_sperm_whale", "juv_spiny_red_gurnard", "juv_spotfin_bitterling", "juv_spotted_dolphin", "juv_spotted_eagle_ray", "juv_spotted_seal", "juv_spotted_trumpetfish", "juv_squid", "juv_starfish", "juv_steller_sea_lion", "juv_stone_gudgeon", "juv_stone_moroko", "juv_striped_bonito", "juv_striped_jack", "juv_striped_jewfish", "juv_striped_shiner", "juv_stripey", "juv_sturgeon", "juv_sunfish", "juv_sweetfish", "juv_swinhoe_sleeper", "juv_swordfish", "juv_swordtail", "juv_tachanovsky_gudgeon", "juv_temminck_surfperch", "juv_tetra", "juv_thresher_shark", "juv_tiger_barb", "juv_tiger_shark", "juv_toothfish", "juv_tripod_fish", "juv_unmu_trout", "juv_viperfish", "juv_wahoo", "juv_walrus", "juv_water_imugi", "juv_whale_shark", "juv_white_nose_loach", "juv_whitetip_reef_shark", "juv_yellowfin_tuna", "juv_yellowtail", "juv_yellowtail_amberjack", "juv_yeouiju_goldfish", "juv_yujin", "juv_zebra_danio", "kanehira_bitterling", "kappa", "khanka_spiny_bitterling", "king_angelfish", "king_crab", "kissing_gourami", "kohaku_koi", "koi_betta", "korean_gudgeon", "korean_oily_shiner", "korean_piscivorous_chub", "korean_sand_gudgeon", "korean_sculpin", "korean_slender_gudgeon", "korean_spined_loach", "korean_spotted_barbel", "korean_striped_bitterling", "korean_stumpy_bullhead", "korean_torrent_catfish", "kraken", "lanternfish", "large_striped_bitterling", "largemouth_bass", "largescale_blackfish", "leafy_seadragon", "leatherback_turtle", "lenok", "leopard_discus", "leopard_shark", "lionfish", "live_sharksucker", "loach", "lobster", "loggerhead_turtle", "longfin_stone_gudgeon", "longnose_barbel", "longsnout_prickleback", "lutheri_spined_loach", "mackerel", "manatee", "mandarin_fish", "mandarinfish", "marble_angel", "marble_ray", "marbled_flounder", "marbled_rockcod", "marine_iguana", "marlin", "masu_salmon", "megamouth", "minke_whale", "mobula_ray", "molly", "moon_jelly", "moorish_idol", "moray", "mosaic_guppy", "motoro_ray", "mudskipper", "multicolor_rainbowfish", "naktong_barbel_gudgeon", "naktong_nose_loach", "napoleon_wrasse", "nautilus", "neon_damselfish", "neon_tetra", "nurse_shark", "oarfish", "oceanic_manta", "ocellaris_clown", "octopus", "ogon_koi", "okhotsk_atka_mackerel", "okhotsk_snailfish", "opah", "oranda_gold", "orca", "ornate_bichir", "oscar", "otter", "pale_chub", "parrotfish", "patchwork_cuttlefish", "pearl_carp", "pearl_ray", "pearl_spot_chromis", "perch_kkeokji", "percula_clown", "picasso_triggerfish", "pigeon_discus", "pilot_whale", "piranha", "platinum_angel", "platinum_arowana", "platy", "pleco", "polar_bear", "polka_ray", "porcupinefish", "puffadder_shyshark", "puffer", "pygmy_seahorse", "pyjama_shark", "rainbow_gudgeon", "rainbow_trout", "ranchu_gold", "razor_surgeonfish", "red_arowana", "red_lipped_batfish", "red_roman", "red_snapper", "redtail_catfish", "ribbon_eel", "ricefish", "river_tripletooth_goby", "rockfish", "rockfish_bollak", "rosy_bitterling", "roughscale_sole", "roundtail_paradise_fish", "ryukin_gold", "sailfin_grouper", "sailfin_sandfish", "sailfish", "sally_lightfoot_crab", "salmon", "salmon_snailfish", "salp", "sanke_koi", "sansin_sturgeon", "saury", "sawshark", "scalloped_hammerhead", "scorpionfish", "sea_bass", "sea_bream", "sea_goldie", "sea_otter", "sea_pig", "seahorse", "sevengill_shark", "shaggy_sea_raven", "shiri", "short_barbel_gudgeon", "shortbarbel_gudgeon", "showa_koi", "siberian_stone_loach", "silky_shark", "silver_angel", "silver_arowana", "silver_carp", "skate", "skipjack_tuna", "skygazer", "sleeper", "smelt", "smooth_lumpsucker", "snakehead", "snow_crab", "snowflake_clown", "somjin_torrent_catfish", "southern_right_whale", "southern_torrent_catfish", "spanish_hogfish", "spanish_mackerel", "sperm_whale", "spiny_red_gurnard", "spotfin_bitterling", "spotted_dolphin", "spotted_eagle_ray", "spotted_seal", "spotted_trumpetfish", "squid", "starfish", "steller_sea_lion", "stone_gudgeon", "stone_moroko", "striped_bonito", "striped_jack", "striped_jewfish", "striped_shiner", "stripey", "sturgeon", "sunfish", "sweetfish", "swinhoe_sleeper", "swordfish", "swordtail", "tachanovsky_gudgeon", "temminck_surfperch", "thresher_shark", "tiger_barb", "tiger_shark", "toothfish", "tripod_fish", "turquoise_discus", "tuxedo_guppy", "unmu_trout", "veil_betta", "viperfish", "wahoo", "walrus", "water_imugi", "whale_shark", "white_nose_loach", "whitetip_reef_shark", "yellowfin_tuna", "yellowtail", "yellowtail_amberjack", "yeouiju_goldfish", "yujin", "zebra_danio"]);
export const DECOR_GLB: ReadonlySet<string> = new Set(["anubias", "coral", "crystal", "diver", "dragon_palace", "driftwood", "feeder_1", "feeder_2", "feeder_3", "filter_1", "filter_2", "filter_3", "glow_kelp", "hanok", "heart_bubbler", "heater_1", "heater_2", "heater_3", "java_fern", "lava_rock", "mailbox", "mermaid", "moon_stone", "moss_ball", "pearl_clam", "pebbles", "red_rotala", "sand_castle", "star_gate", "stone_arch", "stone_pagoda", "sunken_ship", "treasure", "turtle_ship", "vallisneria", "water_lily", "windmill"]);

type Source = (url: string) => Promise<T.Group>;
/** 압축 해제기(meshopt)는 처음 받을 때만 불러온다 — 수조 첫 조각을 키우지 않는다. 압축 안 된 파일도 그대로 읽는다. WebP 텍스처(EXT_texture_webp)는 GLTFLoader 가 기본으로 읽는다 */
let loader: Promise<GLTFLoader> | null = null;
const gltfSource: Source = async (url) => {
  loader ??= import("three/examples/jsm/libs/meshopt_decoder.module.js").then(({ MeshoptDecoder }) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  return (await (await loader).loadAsync(url)).scene;
};
let source: Source = gltfSource;
/** 시험용 — 파일 대신 만든 모델을 넘긴다(glb.test) */
export function setGlbSource(next: Source | null) { source = next ?? gltfSource; }

type Entry = { promise: Promise<T.Group | null>; scene: T.Group | null; refs: number; idleSince: number };
const entries = new Map<string, Entry>();
/** 아무도 안 쓰는 모델을 들고 있는 시간 · 개수 */
export const GLB_IDLE_MS = 45000, GLB_IDLE_MAX = 64; // 수조 하나(물고기 20 · 장식 32)가 통째로 들어가야 탭을 오가도 다시 안 받는다
let sweepTimer: ReturnType<typeof setTimeout> | null = null;

/** GLB 하나의 형상 · 재질 · 텍스처를 지운다. ⚠ ImageBitmap 은 dispose 로 안 풀린다 — close 해야 디코딩된 픽셀이 돌아간다 */
export function disposeGlbScene(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const v of Object.values(m)) if (v instanceof T.Texture) {
        if (typeof ImageBitmap !== "undefined" && v.image instanceof ImageBitmap) v.image.close();
        v.dispose();
      }
      m.dispose();
    }
  });
}
function sweep(now = Date.now(), all = false) {
  const idle = [...entries].filter(([, e]) => e.refs <= 0).sort((a, b) => a[1].idleSince - b[1].idleSince);
  idle.forEach(([id, e], i) => {
    if (!all && now - e.idleSince < GLB_IDLE_MS && idle.length - i <= GLB_IDLE_MAX) return;
    entries.delete(id);
    if (e.scene) disposeGlbScene(e.scene); // 받는 중이면 도착할 때 load 가 지운다
  });
  if (sweepTimer) clearTimeout(sweepTimer);
  sweepTimer = null;
  if ([...entries.values()].some((e) => e.refs <= 0) && typeof setTimeout !== "undefined") {
    sweepTimer = setTimeout(() => sweep(), GLB_IDLE_MS + 50);
    (sweepTimer as { unref?: () => void }).unref?.(); // 시험 프로세스를 붙잡지 않는다
  }
}
/** 시험 · 진단용 — 지금 들고 있는 모델과 쓰는 곳 수 */
export const glbCacheState = () => [...entries].map(([id, e]) => ({ id, refs: e.refs, loaded: !!e.scene }));
/** 시험용 — 쓰지 않는 모델을 바로 지운다(시간을 기다리지 않는다) */
export const flushGlbCache = () => sweep(Date.now(), true);

/** 각진 공으로 보이던 돌 모델(2026-12-22 — 용암석은 큰 평면 스무 개 남짓으로 깎인 공이라 수조 바닥에서 장난감 주사위처럼 보였다). 받은 뒤 한 번 다듬는다 */
export const ROUGH_ROCK: ReadonlySet<string> = new Set(["lava_rock"]);
/** 돌 표면(조각 셰이더) — 구멍 많은 화산석. 무늬 그림 대신 자리로 계산한 잡음으로 색 · 굴곡을 낸다(그림은 거의 한 가지 어두운 색이라 물속에서 검은 공으로 보였다).
 *  ASCII 만 쓴다. lavaH 는 높이 — 색을 정한 뒤 법선을 그 기울기만큼 눕힌다 */
export const LAVA_NOISE = `varying vec3 vLavaP;float lavaH=0.;
float lavaN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float n=dot(i,vec3(1.,57.,113.));
  vec4 a=fract(sin(vec4(0.,57.,113.,170.)+n)*43758.5453),b=fract(sin(vec4(1.,58.,114.,171.)+n)*43758.5453);
  vec4 c=mix(a,b,f.x);vec2 d=mix(c.xz,c.yw,f.y);return mix(d.x,d.y,f.z);}
`;
export const LAVA_COLOR = `#include <color_fragment>
  { vec3 q=vLavaP;float big=lavaN(q*2.3)*.6+lavaN(q*5.1+7.)*.4,mid=lavaN(q*11.+3.);
    float pit=smoothstep(.62,.80,lavaN(q*27.+11.))*smoothstep(.25,.6,mid),grit=lavaN(q*41.);
    lavaH=big*.9+mid*.35-pit*.55+grit*.08;
    vec3 base=mix(vec3(.105,.085,.078),vec3(.30,.19,.14),smoothstep(.35,.75,big));
    base=mix(base,vec3(.36,.33,.30),smoothstep(.55,.9,mid)*.45);
    diffuseColor.rgb=base*(.72+.5*grit)*(1.-.62*pit)*1.6; }`;
export const LAVA_NORMAL = `#include <normal_fragment_maps>
  { vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
    vec3 gr=sign(det)*(dFdx(lavaH)*r1+dFdy(lavaH)*r2);normal=normalize(abs(det)*normal-.10*gr); }`;
/** 돌 재질 — inv 는 모델 좌표를 돌 반지름 1 로 줄이는 값(잡음의 굵기가 돌 크기를 따라간다). 뒤에 덧씌우는 색 · 물빛 셰이더와 같은 자리를 include 째 남겨 순서에 상관없이 함께 돈다 */
export function lavaSurface(material: T.Material, inv: number): void {
  if (!(material instanceof T.MeshStandardMaterial) || material.userData.aquaLava) return;
  material.userData.aquaLava = true; material.roughness = 0.93; material.metalness = 0;
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.vertexShader = `varying vec3 vLavaP;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>\nvLavaP=position*${inv.toExponential(6)};`);
    shader.fragmentShader = `${LAVA_NOISE}${shader.fragmentShader}`.replace("#include <color_fragment>", LAVA_COLOR).replace("#include <normal_fragment_maps>", LAVA_NORMAL);
  };
  material.customProgramCacheKey = () => `${previousKey.call(material)}|lava-rock-v1`;
  material.needsUpdate = true;
}
/** 돌 다듬기 — 평면의 모서리를 이웃 평균으로 둥글리고(크기는 그대로), 굵은 · 잔 울퉁불퉁을 얹은 뒤 법선을 다시 낸다. 같은 자리의 꼭짓점은 함께 움직여 이음매가 벌어지지 않는다.
 *  꼭짓점 수 · 무늬 좌표는 그대로다(그리기 · 메모리 그대로). 울퉁불퉁은 자리로만 정해져 늘 같은 모양이다 */
export function weatherRock(root: T.Object3D): void {
  const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x: number, y: number, z: number) => { // 격자 값 잡음(0 ~ 1) — 세 방향으로 부드럽게 섞는다
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - xi), v = f(y - yi), w = f(z - zi);
    const at = (a: number, b: number, c: number) => hash(xi + a, yi + b, zi + c), mix = (a: number, b: number, t: number) => a + (b - a) * t;
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
  };
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry as T.BufferGeometry, p = g.attributes.position as T.BufferAttribute | undefined, idx = g.index; if (!p || p.count < 12) return;
    g.computeBoundingBox(); const box = g.boundingBox!.clone(), size = box.getSize(new T.Vector3()), R = Math.max(size.x, size.y, size.z) / 2, c = box.getCenter(new T.Vector3()), q = 1 / Math.max(1e-9, R * 2e-4);
    // 같은 자리의 꼭짓점을 하나로 본다
    const ids = new Map<string, number>(), of = new Int32Array(p.count), P: number[] = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${Math.round(x * q)},${Math.round(y * q)},${Math.round(z * q)}`; let id = ids.get(k); if (id === undefined) { id = P.length / 3; ids.set(k, id); P.push(x, y, z); } of[i] = id; }
    const n = P.length / 3, near: Set<number>[] = Array.from({ length: n }, () => new Set<number>()), tris = (idx ? idx.count : p.count) / 3, tri = (t: number, k: number) => of[idx ? idx.getX(t * 3 + k) : t * 3 + k];
    for (let t = 0; t < tris; t++) { const a = tri(t, 0), b = tri(t, 1), d = tri(t, 2); if (a !== b) { near[a].add(b); near[b].add(a); } if (b !== d) { near[b].add(d); near[d].add(b); } if (a !== d) { near[a].add(d); near[d].add(a); } }
    // 둥글리기 — 이웃 평균 쪽으로 절반씩 여섯 번. 바닥(맨 아래 4%)은 높이를 그대로 둬 뜨지 않는다
    let cur = Float64Array.from(P); const floor = box.min.y + size.y * 0.04;
    for (let it = 0; it < 6; it++) {
      const nx = new Float64Array(cur.length);
      for (let i = 0; i < n; i++) { let sx = 0, sy = 0, sz = 0; const m = near[i].size; for (const j of near[i]) { sx += cur[j * 3]; sy += cur[j * 3 + 1]; sz += cur[j * 3 + 2]; }
        const k = m ? 0.5 : 0; nx[i * 3] = cur[i * 3] + ((m ? sx / m : 0) - cur[i * 3]) * k; nx[i * 3 + 1] = P[i * 3 + 1] <= floor ? cur[i * 3 + 1] : cur[i * 3 + 1] + ((m ? sy / m : 0) - cur[i * 3 + 1]) * k; nx[i * 3 + 2] = cur[i * 3 + 2] + ((m ? sz / m : 0) - cur[i * 3 + 2]) * k; }
      cur = nx;
    }
    // 둥글리면 줄어든다 — 가운데에서 본 크기를 되돌리고, 굵은 덩어리(±13%) · 잔 요철(±3.5%)을 가운데 방향으로 얹는다
    let r0 = 0, r1 = 0; for (let i = 0; i < n; i++) { r0 += Math.hypot(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z); r1 += Math.hypot(cur[i * 3] - c.x, cur[i * 3 + 1] - c.y, cur[i * 3 + 2] - c.z); }
    const grow = r1 > 0 ? r0 / r1 : 1;
    for (let i = 0; i < n; i++) {
      const dx = cur[i * 3] - c.x, dy = cur[i * 3 + 1] - c.y, dz = cur[i * 3 + 2] - c.z, l = Math.hypot(dx, dy, dz) || 1, ux = dx / l, uy = dy / l, uz = dz / l;
      const k = grow * (1 + (noise(ux * 2.1 + 3.3, uy * 2.1 + 1.7, uz * 2.1 + 5.9) - 0.5) * 0.26 + (noise(ux * 6.3 + 9.1, uy * 6.3 + 4.2, uz * 6.3 + 0.6) - 0.5) * 0.07);
      cur[i * 3] = c.x + dx * k; cur[i * 3 + 2] = c.z + dz * k; cur[i * 3 + 1] = Math.max(box.min.y, P[i * 3 + 1] <= floor ? cur[i * 3 + 1] : c.y + dy * k);
    }
    for (let i = 0; i < p.count; i++) { const id = of[i]; p.setXYZ(i, cur[id * 3], cur[id * 3 + 1], cur[id * 3 + 2]); }
    p.needsUpdate = true;
    // 법선 — 자리마다 면 법선을 넓이로 달아 모은다(무늬 이음매도 매끈하게)
    const sum = new Float64Array(n * 3), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let t = 0; t < tris; t++) { const a = tri(t, 0), b = tri(t, 1), d = tri(t, 2); A.set(cur[a * 3], cur[a * 3 + 1], cur[a * 3 + 2]); B.set(cur[b * 3], cur[b * 3 + 1], cur[b * 3 + 2]); C.set(cur[d * 3], cur[d * 3 + 1], cur[d * 3 + 2]); B.sub(A).cross(C.sub(A)); for (const v of [a, b, d]) { sum[v * 3] += B.x; sum[v * 3 + 1] += B.y; sum[v * 3 + 2] += B.z; } }
    const out = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const id = of[i], l = Math.hypot(sum[id * 3], sum[id * 3 + 1], sum[id * 3 + 2]); if (l > 0) { out[i * 3] = sum[id * 3] / l; out[i * 3 + 1] = sum[id * 3 + 1] / l; out[i * 3 + 2] = sum[id * 3 + 2] / l; } else out[i * 3 + 1] = 1; }
    g.setAttribute("normal", new T.BufferAttribute(out, 3)); g.computeBoundingBox(); g.computeBoundingSphere();
    const after = g.boundingBox!.getSize(new T.Vector3()), inv = 2 / Math.max(1e-9, after.x, after.y, after.z);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) lavaSurface(m, inv);
  });
}
/** 수조 · 미리보기 하나가 쥔 몫. load 한 만큼 release 하고, 닫을 때 dispose 가 남은 몫을 모두 놓는다 */
export class GlbLibrary {
  private held = new Map<string, number>();
  /** boss — 주인 전용 모델(public/aqua/models/boss/). 물고기처럼 다루되 위에서 본 몸 다듬기(topview)는 안 한다(네 방향 그림으로 지은 입체다) */
  load(kind: "fish" | "decor" | "boss", key: string): Promise<T.Group | null> {
    const id = `${kind}/${key}`;
    let e = entries.get(id);
    if (!e) {
      const entry: Entry = { scene: null, refs: 0, idleSince: 0, promise: Promise.resolve(null) };
      entry.promise = source(asset(`/aqua/models/${id}.glb`)+(kind==='fish'?fishRevisionQuery(key):kind==='boss'?bossRevisionQuery(key):'')).then((scene) => {
        // 받는 사이 지워졌다(아무도 안 쓴 채 오래) — 바로 돌려준다
        if (entries.get(id) !== entry) { disposeGlbScene(scene); return null; }
        // 물속 빛 — 물고기는 가장자리 테까지, 장식은 일렁이는 빛만. 원본 재질에 한 번만 단다(복제본이 나눠 쓴다)
        waterLitTree(scene, kind !== "decor");
        if (kind === "fish") prepareFishSource(scene, key);
        else if (kind === "boss") prepareFishSource(scene, "");
        else { prepareDecorSource(scene); if (ROUGH_ROCK.has(key)) weatherRock(scene); prepareDecorBounds(scene); }
        entry.scene = scene;
        return scene;
      }).catch(() => null); // 못 받으면 임시 모델로 남는다
      e = entry;
      entries.set(id, e);
    }
    e.refs++;
    this.held.set(id, (this.held.get(id) ?? 0) + 1);
    return e.promise;
  }
  /** 이 key 를 쓰던 물고기 · 장식이 떠났다 */
  release(kind: "fish" | "decor" | "boss", key: string) {
    const id = `${kind}/${key}`, n = this.held.get(id) ?? 0;
    if (n <= 0) return;
    if (n === 1) this.held.delete(id); else this.held.set(id, n - 1);
    const e = entries.get(id);
    if (e && --e.refs <= 0) { e.refs = 0; e.idleSince = Date.now(); sweep(); }
  }
  instance(src: T.Group): T.Group {
    const copy = cloneRig(src) as T.Group;
    copy.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.userData.glbShared = true;
        // 뼈로 휘는 꼬리가 경계 상자 밖으로 나간다 — 원본에서 넉넉한 경계 구를 한 번 잰 물고기만(prepareFishSource) 화면 밖에서 안 그린다.
        // SkinnedMesh.copy 가 그 구를 복제본에 그대로 옮긴다(예전엔 전부 끄고 수조 밖 물고기까지 매 프레임 그렸다).
        // 장식(2026-11-12)은 형상의 경계 구 — 복제본이 형상을 나눠 쓰니 원본에서 한 번 잰 구(물풀은 흔들림만큼 넓힌 것, prepareDecorBounds)를 그대로 쓴다.
        // 예전엔 장식 GLB 를 전부 화면 밖에서도 그려, 물고기를 따라 다가가면 뒤의 궁전 · 배(5~12k 삼각형)를 매 프레임 그렸다. 구를 안 잰 것은 예전처럼 끈다
        o.frustumCulled = !!o.userData.aquaCull && !!(o instanceof T.SkinnedMesh ? o.boundingSphere : o.geometry.boundingSphere);
      }
    });
    return copy;
  }
  dispose() {
    const now = Date.now();
    for (const [id, n] of this.held) {
      const e = entries.get(id);
      if (e) { e.refs = Math.max(0, e.refs - n); if (!e.refs) e.idleSince = now; }
    }
    this.held.clear();
    sweep(now);
  }
}

/** 뼈로 휘는 몸의 경계 구 여유 — 쉬는 자세의 구 × 1.3(꼬리 · 팔 · C 자가 휘는 몫) + 막 흔들림 · 갓 숨쉬기 몫(몸 단위, GLB 물고기 길이 약 2) */
export const CULL_PAD = 1.3, CULL_EXTRA = 0.12;
const materialsOf = (o: T.Mesh) => (Array.isArray(o.material) ? o.material : [o.material]);
/** 물고기 원본 한 번(복제본이 나눠 쓴다) —
 *  ① 투명(BLEND) 재질도 깊이를 쓴다: GLTFLoader 는 BLEND 에 depthWrite=false 를 걸어, 따라가며 보는 해파리가 깊이 그림에 없어 피사계 심도가 배경처럼 흐렸다.
 *     양면 투명은 three 가 뒷면 → 앞면 두 번에 나눠 그려(forceSinglePass=false) 갓 안쪽이 깊이에 가려지지 않는다.
 *  ② 쉬는 자세에서 뼈를 거친 경계 구를 재고(SkinnedMesh.computeBoundingSphere) 여유를 준다 — 화면 밖 물고기를 안 그리게(instance) */
export function prepareFishSource(scene: T.Object3D, key = "") {
  scene.updateMatrixWorld(true);
  // ③ 위에서 본 윤곽을 실제 물고기처럼(방추형) — 옆 폭만 한 번 고친다(topview.ts)
  if (fusiform(key)) scene.traverse((o) => { if (o instanceof T.SkinnedMesh) reshapeTopView(o); });
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    // 깊이를 쓰는 투명 갓은 뒤의 빛줄기(renderOrder 3) · 유리를 가린다 — 투명한 것들 가운데 맨 마지막에 그려 이미 그려진 뒤쪽은 그대로 두게
    if (materialsOf(o).some((m) => m.transparent)) {
      for (const m of materialsOf(o)) if (m.transparent) m.depthWrite = true;
      o.renderOrder = 4;
    }
    if (o instanceof T.SkinnedMesh) {
      o.computeBoundingSphere();
      const s = o.boundingSphere!;
      s.radius = s.radius * CULL_PAD + CULL_EXTRA;
      o.userData.aquaCull = true;
    }
  });
}

/** 위에서 본 윤곽을 방추형으로 고칠 물고기 — 납작하게 누운 것(광어 · 가오리 · 만타) · 리본(뱀장어 · 갈치 · 산갈치) · 해파리 · 불가사리 · 두족류 · 부푼 복어 · 둥근 난주 · 머리 혹 오란다 · 상상의 물고기는 그대로 */
const NOT_FUSIFORM = /manatee|dugong|yujin|bottlenose|kappa|beluga|polar_bear|walrus|penguin|toothfish|icefish|clione|sea_pig|isopod|urchin|salp|hammerhead|orca|whale|sawshark|shrimp|prawn|crab|lobster|seal|sea_lion|otter|loach|pleco|electric_eel|moray|seahorse|sunfish|boxfish|goosefish|skate|frilled_shark|blobfish|flounder|ray|manta|jelly|starfish|octopus|squid|kraken|eel|oarfish|hairtail|imugi|puffer|ranchu|oranda|dragonfish|galaxy|genesis|astral|rising|turtle|iguana|dolphin|clam|nautilus|batfish|porcupine|seadragon|basket_star|argonaut|cuttlefish/;
export const fusiform = (key: string) => !!key && !NOT_FUSIFORM.test(key);
/** 형상 하나의 옆 폭을 고친다(topview.ts) — 원본 정점 단위로 쓴다(압축본은 int16 · 배율이 역바인드 행렬에). 법선도 같은 비율로(옆으로 줄이면 법선은 옆으로 더 눕는다) */
/** 물고기 텍스처를 작게(64²) 그려 밝기를 읽는다 — 등에 찍을 높이를 고를 때(topview.ts). 못 읽으면(그림이 아직 · 캔버스 없음 · 시험) undefined */
function texLuma(mesh: T.Mesh): ((u: number, v: number) => number) | undefined {
  try {
    const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as T.MeshStandardMaterial | undefined;
    const img = m?.map?.image as CanvasImageSource | undefined;
    if (!img || typeof document === "undefined") return undefined;
    const N = 64, c = document.createElement("canvas");
    c.width = N; c.height = N;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return undefined;
    ctx.drawImage(img, 0, 0, N, N);
    const d = ctx.getImageData(0, 0, N, N).data, flip = !!m?.map?.flipY;
    return (u, v) => {
      const x = Math.min(N - 1, Math.max(0, Math.floor(u * N))), yy = Math.min(N - 1, Math.max(0, Math.floor((flip ? 1 - v : v) * N))), o = (yy * N + x) * 4;
      return (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255;
    };
  } catch { return undefined; }
}
function reshapeTopView(mesh: T.SkinnedMesh) {
  // V3 assets and part-built 3D sculptures already contain a sculpted width profile and custom UV atlas.
  // The legacy image-plate repair would flatten their bodies and detach fins/limbs.
  if (typeof mesh.userData.aquaGeometry === "string" && (mesh.userData.aquaGeometry === "closed-volume-v3" || mesh.userData.aquaGeometry.startsWith("part-built"))) return;
  const g = mesh.geometry;
  if (g.userData.aquaTop) return;
  g.userData.aquaTop = true;
  const pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count;
  const P = new Float32Array(n * 3), finBone = new Float32Array(n), v = new T.Vector3();
  let rawMin = Infinity, rawMax = -Infinity, minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < n; i++) {
    mesh.getVertexPosition(i, v); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    if (v.x < minX) minX = v.x;
    if (v.x > maxX) maxX = v.x;
    const x = pos.getX(i);
    if (x < rawMin) rawMin = x;
    if (x > rawMax) rawMax = x;
    if (si && sw) for (let c = 0; c < 4; c++) if (si.getComponent(i, c) >= 6) finBone[i] += sw.getComponent(i, c);
  }
  const s = (maxX - minX) / Math.max(1e-9, rawMax - rawMin);
  if (!(s > 0) || !Number.isFinite(s)) return;
  const uvA = g.attributes.uv, UV = uvA ? new Float32Array(n * 2) : undefined;
  if (uvA && UV) for (let i = 0; i < n; i++) { UV[i * 2] = uvA.getX(i); UV[i * 2 + 1] = uvA.getY(i); }
  const out = topViewWidths(P, finBone, UV, texLuma(mesh));
  if (!out) return;
  if (out.v && uvA) { for (let i = 0; i < n; i++) uvA.setY(i, out.v[i]); uvA.needsUpdate = true; }
  for (let i = 0; i < n; i++) {
    const dz = out.z[i] - P[i * 3 + 2], dy = out.y[i] - P[i * 3 + 1], dx = out.x[i] - P[i * 3];
    if (dx) pos.setX(i, pos.getX(i) + dx / s);
    if (dz) pos.setZ(i, pos.getZ(i) + dz / s);
    if (dy) pos.setY(i, pos.getY(i) + dy / s);
    const k = out.k[i];
    if (nor && k !== 1) { const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i) / k, l = Math.hypot(nx, ny, nz) || 1; nor.setXYZ(i, nx / l, ny / l, nz / l); }
  }
  pos.needsUpdate = true;
  if (nor) nor.needsUpdate = true;
  g.boundingBox = null; g.boundingSphere = null;
}

/** 수조가 크기를 잴 때 쓰는 값 — scene.ts 의 물고기 길이 계산과 같은 식 */
export const measure = (box: T.Box3) => {
  const size = box.getSize(new T.Vector3());
  return Math.max(size.x, size.z, size.y * 1.25);
};
/** 몸과 따로 다는 것(거품 · 왕관) — 몸을 갈아 끼울 때 재지도 지우지도 않는다 */
const kept = (root: T.Object3D) => root.children.filter((c) => c.userData.aquaKeep);

/** root 좌표계에서 잰 몸의 경계(거품 · 왕관 빼고) */
export function bodyBounds(root: T.Object3D): T.Box3 {
  const position = root.position.clone(), quaternion = root.quaternion.clone(), scale = root.scale.clone(), parent = root.parent;
  parent?.remove(root);
  root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
  const keep = kept(root); for (const k of keep) root.remove(k);
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root);
  for (const k of keep) root.add(k);
  root.position.copy(position); root.quaternion.copy(quaternion); root.scale.copy(scale);
  parent?.add(root);
  root.updateMatrixWorld(true);
  return box;
}

/** root 의 몸을 inner 로 바꾼다 — 크기 · 가운데를 옛 몸에 맞춘다. 떼어 낸 옛 몸(지울 것)을 돌려준다.
 *  ⚠ 거품 · 왕관(userData.aquaKeep)은 남긴다 — 예전엔 장식 거품이 옛 몸과 함께 지워졌고, 왕관까지 재서 왕관 쓴 물고기가 작고 높게 앉았다
 *  measureOf: 몸길이를 재는 식 — 물고기는 엔진이 코드 모델을 키울 때 쓴 것과 같아야 한다(`(s) => bodyMeasure(family, key, s)`).
 *  2026-11-11: 예전엔 늘 max(x, z, 1.25·높이)로 재서, 엔진이 키(y)로 키운 해파리가 갈아 끼우는 순간 0.57~0.76 배로 줄었다 */
export function swapBody(root: T.Group, inner: T.Group, keep: "center" | "base", measureOf: (size: T.Vector3) => number = (s) => Math.max(s.x, s.z, s.y * 1.25)): T.Group {
  const position = root.position.clone(), quaternion = root.quaternion.clone(), scale = root.scale.clone();
  root.position.set(0, 0, 0);
  root.quaternion.identity();
  root.scale.setScalar(1);
  const extras = kept(root);
  for (const k of extras) root.remove(k);
  root.updateMatrixWorld(true);
  const oldBox = new T.Box3().setFromObject(root), before = measureOf(oldBox.getSize(new T.Vector3()));
  const old = new T.Group();
  for (const child of [...root.children]) old.add(child);
  inner.updateMatrixWorld(true);
  inner.scale.setScalar(before / Math.max(0.001, measureOf(new T.Box3().setFromObject(inner).getSize(new T.Vector3()))));
  inner.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(inner), a = oldBox.getCenter(new T.Vector3()), b = box.getCenter(new T.Vector3());
  inner.position.set(a.x - b.x, keep === "center" ? a.y - b.y : oldBox.min.y - box.min.y, a.z - b.z);
  root.add(inner);
  for (const k of extras) root.add(k);
  root.position.copy(position);
  root.quaternion.copy(quaternion);
  root.scale.copy(scale);
  root.updateMatrixWorld(true);
  return old;
}

/* ── 지느러미 막 흔들림(2026-11-11) ──────────────────────────────────────────────
 * 막 정점(fins.membraneWeights)만 셰이더에서 옆(z)으로 떤다. 정점 셰이더 몇 줄 — 뼈를 더하지도 GLB 를 다시 굽지도 않는다.
 * ① 정점마다 값 하나(aquaFin: 떠는 폭 · 몸 앞뒤 자리)를 형상마다 한 번 계산해 둔다(같은 key 복제본이 나눠 쓴다 — glbShared).
 *    폭은 '원본 정점 단위'로 담는다: 압축본(KHR_mesh_quantization)은 위치가 int16 정수이고 배율 s 가 역바인드 행렬에 들어 있어서,
 *    뼈를 거치기 전(begin_vertex 바로 뒤)에 더하는 값도 정수 단위여야 몸 단위로 맞다(몸 단위 폭 ÷ s). 그래서 뼈로 휘는 것과도 그대로 겹친다.
 * ② 물고기마다 다른 박자 · 세기는 그 물고기 뼈대의 뼈 텍스처 남는 칸에 쓴다 — 재질이 같은 key 끼리 공유라 재질 uniform 은
 *    물고기마다 못 바꾼다(three 는 같은 재질이 이어지면 uniform 을 다시 안 올린다 — uniformsNeedUpdate 는 ShaderMaterial 전용).
 *    뼈 10개 뼈대의 뼈 텍스처는 8×8(행렬 16개 자리)이라 11번째 행렬 자리가 빈다(three r187 Skeleton.computeBoneTexture — 시험이 잠근다).
 *    세기 0 = 꺼짐(칸이 비어 있으면 0 이라 떨지 않는다). */
const FIN_KEY = "aqua-fin-v1";
/** 지느러미 막에 비치는 빛(ASCII) — 보는 쪽이 빛을 마주할수록 · 막의 뒷면이 빛을 받을수록 */
export const FIN_LIGHT = `#include <emissivemap_fragment>
  {vec3 fV=normalize(vViewPosition);vec3 fL=normalize((viewMatrix*vec4(aquaFinSun,0.)).xyz);
  float fT=smoothstep(.05,.6,vAquaFin)*(.3*clamp(-dot(normal,fL),0.,1.)+.85*pow(clamp(dot(fV,-fL),0.,1.),2.));
  totalEmissiveRadiance+=diffuseColor.rgb*fT*.6*aquaClarity;}`;
const FIN_PHASE_ALONG = 6; // 막을 따라 물결이 머리 → 꼬리로 지나가는 몫(rad, 몸 전체)
/** 형상 하나에 막 값을 단다 — 이미 있으면 그대로. 막이 거의 없으면(가중치 합이 작다) 달지 않는다 */
function ensureFinAttribute(mesh: T.SkinnedMesh): boolean {
  const g = mesh.geometry;
  if (g.userData.aquaFin !== undefined) return g.userData.aquaFin as boolean;
  const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = pos.count;
  const P = new Float32Array(n * 3), finBone = new Float32Array(n), v = new T.Vector3();
  let rawMin = Infinity, rawMax = -Infinity;
  for (let i = 0; i < n; i++) {
    mesh.getVertexPosition(i, v); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    const x = pos.getX(i); if (x < rawMin) rawMin = x; if (x > rawMax) rawMax = x;
    if (si && sw) for (let c = 0; c < 4; c++) if (si.getComponent(i, c) >= 6) finBone[i] += sw.getComponent(i, c);
  }
  const { w, u } = membraneWeights(P, finBone);
  let minX = Infinity, maxX = -Infinity;
  for (let i = 0; i < n; i++) { minX = Math.min(minX, P[i * 3]); maxX = Math.max(maxX, P[i * 3]); }
  const L = maxX - minX, s = L / Math.max(1e-9, rawMax - rawMin); // 몸 단위 ÷ 원본 정점 단위(압축본은 int16 배율)
  let total = 0;
  const data = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { data[i * 2] = (w[i] * FLUTTER_AMP * L) / s; data[i * 2 + 1] = u[i]; total += w[i]; }
  const ok = total > 4 && Number.isFinite(s) && s > 0;
  if (ok) { g.setAttribute("aquaFin", new T.BufferAttribute(data, 2)); g.userData.aquaFinMax = (FLUTTER_AMP * L) / s; }
  g.userData.aquaFin = ok;
  return ok;
}
/** 재질 하나에 막 흔들림을 단다(물속 빛 waterLit 의 onBeforeCompile · 캐시 키를 감싼다 — 바꿔 끼우지 않는다) */
function patchFinMaterial(material: T.Material, slot: number, finMax = 0) {
  if (!(material instanceof T.MeshStandardMaterial) || material.userData.aquaFin) return;
  material.userData.aquaFin = slot;
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    // 막은 얇다 — 수면의 빛이 뒤에서 비치면 지느러미가 제 색으로 환해진다(2026-12-16). 몸통(막 값 0)은 그대로
    if (finMax > 0 && material.userData.aquaLit) {
      shader.uniforms.aquaFinSun = { value: SUN_DIR };
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAquaFin;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvAquaFin=aquaFin.x*${(1 / finMax).toExponential(5)};`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAquaFin;uniform vec3 aquaFinSun;").replace("#include <emissivemap_fragment>", FIN_LIGHT);
    }
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aquaFin;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_SKINNING
        {
          int aquaS = textureSize( boneTexture, 0 ).x;
          int aquaJ = ${slot} * 4;
          vec4 aquaNow = texelFetch( boneTexture, ivec2( aquaJ % aquaS, aquaJ / aquaS ), 0 );
          transformed.z += aquaFin.x * aquaNow.y * sin( aquaNow.x + aquaFin.y * ${FIN_PHASE_ALONG.toFixed(1)} );
        }
        #endif`);
  };
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${FIN_KEY}|${slot}|${finMax > 0 ? finMax.toExponential(5) : 0}`;
  material.needsUpdate = true;
}
/* ── 두족류 팔 — 팔마다 따로 굽고 말고 뻗는다. 정점 자료는 형상마다 한 번, 재질은 key 마다 한 번 ──
 * 두 길이 있다(2026-11-18). 고르는 건 GLB 의 표시(메시 노드 extras.aquaGeometry → userData)다 — key 가 아니라 파일이 정한다:
 *  · 'cephalopod-v3'(오징어 · 대왕오징어 v3 입체, lib/aqua3d/cephalopod3d) — uv 의 팔 띠로 팔을 읽고 3D 로 굽힌다. 셰이더에 key 마다 다른 상수가 없다.
 *  · 표시 없음(문어 · 크라켄의 옛 그림 판, lib/aqua3d/cephalopod 의 CEPH_ART) — 그림 uv = 정점 자리로 팔 뿌리 둘레를 옆면 안에서 돌린다(2026-11-13 그대로).
 *    이 길은 팔 뿌리 · 외투막 상수를 셰이더 원문에 굽는다 — 그래서 프로그램 열쇠에 그 상수를 넣는다(예전엔 열쇠가 칸 번호뿐이라 다른 key 가 같은 프로그램을 받을 수 있었다). */
const ARM_KEY = "aqua-arm-v1", ARM3D_KEY = "aqua-arm-v3";
type ArmInfo = { kind: "plate"; hub: readonly [number, number]; sdir: number; crown: number } | { kind: "v3" };
function ensureArmAttribute(mesh: T.SkinnedMesh, key: string): ArmInfo | null {
  const g = mesh.geometry;
  if (g.userData.aquaArm !== undefined) return g.userData.aquaArm as ArmInfo | null;
  const pos = g.attributes.position, uv = g.attributes.uv, n = pos.count;
  let info: ArmInfo | null = null;
  if (uv) {
    const P = new Float32Array(n * 3), U = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); U[i * 2] = uv.getX(i); U[i * 2 + 1] = uv.getY(i); }
    if (mesh.userData?.aquaGeometry === CEPH_V3) {
      const d = cephArmData3d(P, U, n);
      if (d) { g.setAttribute("aquaArm", new T.BufferAttribute(d.attr, 4)); g.setAttribute("aquaRoot", new T.BufferAttribute(d.root, 3)); g.setAttribute("aquaDir", new T.BufferAttribute(d.dir, 3)); info = { kind: "v3" }; }
    } else {
      const d = cephArmData(key, P, U, n, g.index ? (g.index.array as ArrayLike<number>) : null);
      if (d) { g.setAttribute("aquaArm", new T.BufferAttribute(d.attr, 4)); info = { kind: "plate", hub: d.hub, sdir: d.sdir, crown: d.crown }; }
    }
  }
  g.userData.aquaArm = info;
  return info;
}
function patchArmMaterial(material: T.Material, slot: number, info: ArmInfo) {
  if (!(material instanceof T.MeshStandardMaterial) || material.userData.aquaArm) return;
  material.userData.aquaArm = slot;
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    const g = info.kind === "v3" ? cephGlsl3d(slot) : cephGlsl(slot, info.hub, info.sdir, info.crown);
    const attrs = info.kind === "v3" ? "attribute vec4 aquaArm;\nattribute vec3 aquaRoot;\nattribute vec3 aquaDir;" : "attribute vec4 aquaArm;";
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${attrs}`).replace("#include <skinning_pars_vertex>", g.pars).replace("#include <beginnormal_vertex>", g.normal).replace("#include <begin_vertex>", g.vertex);
  };
  const tag = info.kind === "v3" ? ARM3D_KEY : `${ARM_KEY}|${info.hub.join(",")}|${info.sdir}|${info.crown}`;
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${tag}|${slot}`;
  material.needsUpdate = true;
}
/** 움직임 줄이기 — 엔진(scene.ts)처럼 헤엄 · 걸음은 그대로 두고 덧붙인 꾸밈(서서 하는 동작 등)만 끈다. 시험(node)엔 matchMedia 가 없다 */
let reducedQuery: MediaQueryList | null | undefined;
const reducedMotion = () => { if (reducedQuery === undefined) reducedQuery = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null; return !!reducedQuery?.matches; };
/** 뼈 텍스처의 남는 칸(뼈 수번째 행렬 자리) — 없으면 null(그땐 막이 안 떤다) */
function finSlot(sk: T.Skeleton) {
  if (!sk.boneTexture) sk.computeBoneTexture(); // 그리기 전에 만든다 — 렌더러가 늦게 만들면 그 전의 쓰기는 배열 밖이라 조용히 버려진다
  return sk.boneMatrices && sk.boneMatrices.length >= (sk.bones.length + 1) * 16 ? sk.bones.length * 16 : -1;
}
/** 셰이더가 읽는 막 값 — CPU 에서 같은 식(시험 · 측정용). 정점 i 의 옆(z) 변위, 몸 단위 */
export function finDisplacement(weight: number, along: number, phase: number, gain: number) {
  return weight * FLUTTER_AMP * gain * Math.sin(phase + along * FIN_PHASE_ALONG);
}

/* ── 아귀 초롱(2026-11-11) ─────────────────────────────────────────────────────
 * 예전엔 GLB 가 바탕 그림 전체를 빛 그림(emissiveMap)으로 써서 몸 전체가 은은히 빛나고 초롱은 따로 안 빛났다.
 * 몸의 빛은 끄고(materialTweak 에 빛이 없으면 재질의 빛 색을 검게 — 그림은 그대로라 셰이더를 다시 안 짓는다),
 * 유인돌기 끝(fins.lurePoint)에 작은 더하기 빛 스프라이트를 머리 뼈에 붙인다. 후처리 빛 번짐이 둘레를 번지게 한다. */
let lureMaterial: T.SpriteMaterial | null = null;
function lureGlow() {
  if (lureMaterial) return lureMaterial;
  const N = 32, px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2), a = Math.max(0, 1 - r) ** 1.5, i = (y * N + x) * 4;
    px[i] = 255; px[i + 1] = 255; px[i + 2] = 255; px[i + 3] = Math.round(a * 255);
  }
  const tex = new T.DataTexture(px, N, N); tex.needsUpdate = true; tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearFilter;
  lureMaterial = new T.SpriteMaterial({ map: tex, color: 0xa8fff0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false }); // 더하기 빛에 안개를 섞으면 멀리서 안개 색이 더해져 뿌옇게 뜬다
  return lureMaterial;
}
function attachLure(inner: T.Group, mesh: T.SkinnedMesh): T.Sprite | null {
  const g = mesh.geometry;
  if (g.userData.aquaLure === undefined) {
    const n = g.attributes.position.count, P = new Float32Array(n * 3), v = new T.Vector3();
    for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
    g.userData.aquaLure = lurePoint(P);
  }
  const at = g.userData.aquaLure as [number, number, number] | null, head = inner.getObjectByName("spine_0");
  if (!at || !head) return null;
  inner.updateMatrixWorld(true);
  const sprite = new T.Sprite(lureGlow());
  sprite.name = "anglerfish-lure"; sprite.userData.glbShared = true; sprite.raycast = () => {};
  sprite.position.copy(head.worldToLocal(mesh.localToWorld(new T.Vector3(...at))));
  // 크기는 몸 단위로(몸 길이 약 2 의 15% — 빛무리까지, 가운데만 밝다) — 뼈의 월드 배율을 되돌려 몸 단위로 맞춘다
  const k = mesh.getWorldScale(new T.Vector3()).x / Math.max(1e-6, head.getWorldScale(new T.Vector3()).x);
  sprite.scale.setScalar(0.3 * k); sprite.userData.base = 0.3 * k;
  head.add(sprite);
  return sprite;
}

type Rig = { bone: T.Object3D; base: T.Quaternion; pos: T.Vector3; scale: T.Vector3 };
const overlaid = new WeakSet<T.Object3D>();
/** 물고기 헤엄 — 코드 모델과 같은 박자 · 크기. 뼈의 처음 자세 위에 더한다.
 *  갈아 끼운 순간 한 번 불린다 — 그때 이 물고기의 몸 준비(막 흔들림 · 초롱 · 몸 빛 끄기)도 한다.
 *  pose 는 전부 선택이다 — 엔진이 지금처럼 course 만 넘겨도 된다(hover 는 course 에 이미 있다).
 *  빠르기: pose.speed 가 없으면 몸이 실제로 움직인 거리 ÷ 물속 시계(WATER_LIGHT.aquaTime — 엔진이 프레임마다 elapsed 로 맞춘다)로 잰다. 시계가 안 가면(시험) 옛 박자 그대로 */
export function fishMotion(inner: T.Group, family: string, key: string): (time: number, effort: number, pose?: SwimPose) => void {
  const a = anatomy(family, key);
  // 삼천발이 — 바구니처럼 펼친 갈래 팔(2026-12-31, basketstarmotion.ts). 불가사리보다 먼저 본다
  if (isBasketStarRig(inner)) return basketStarMotion(inner, family, habitOf(family).hug ?? 0.12);
  if (a.kind === "star") return invertebrateMotion(inner, family, key);
  // 북극곰 — 발을 땅에 딛는 네발 움직임(2026-12-03, bearmotion.ts)
  if (URSID.test(family) && isQuadRig(inner)) return bearMotion(inner);
  // 바다이구아나 — 벌린 네 발로 기고 꼬리로 헤엄친다(2026-12-03, iguanamotion.ts)
  if (family === "marine_iguana" && isIguanaRig(inner)) return iguanaMotion(inner);
  // 바다코끼리 — 땅에선 뒷지느러미를 앞으로 돌려 네 지느러미로 걷고, 물속에선 뒷지느러미 좌우 교대 추진(2026-12-03, walrusmotion.ts)
  if (family === "walrus" && isWalrusRig(inner)) return walrusMotion(inner);
  // 갈라파고스 바다사자 · 물개 — 앞지느러미로 날고, 땅에선 상체를 세워 앉고 걷는다(2026-12-04, sealionmotion.ts)
  if (isSealRig(inner)) return sealMotion(inner); // 점박이물범(2026-12-05, sealmotion.ts) — 바다사자보다 먼저 본다(관절 이름이 겹친다)
  if (isSealionRig(inner)) return sealionMotion(inner, family);
  // 수달 — 위아래 물결로 헤엄치고 네 발로 걷고 앉아서 망본다(2026-12-04, ottermotion.ts)
  if (isOtterRig(inner)) return otterMotion(inner, family === "sea_otter", family === "clawless_otter");
  // 펭귄 다섯 — 물속에서 날고, 땅에선 서서 뒤뚱 걷는다(2026-12-04)
  if (isPenguinRig(inner)) return penguinMotion(inner, family);
  // 등 · 뒷지느러미 살 관절이 있는 몸(쥐치 · 가시복 · 돛새치) — 몸은 아래의 보통 헤엄 그대로, 지느러미만 덧입힌다(2026-12-04)
  if (!overlaid.has(inner)) { const over = finOverlay(inner); if (over) { overlaid.add(inner); const base = fishMotion(inner, family, key); return (time, effort, pose) => { base(time, effort, pose); over(time, pose); }; } }
  // 고래류 열한 종 — 꼬리지느러미 관절로 위아래로 찬다(2026-12-04)
  if (isCetaceanRig(inner, family)) return cetaceanMotion(inner, family);
  // 가오리 네 종 — 관절 그물 날개(2026-12-04, raymotion.ts)
  if (isRayRig(inner)) return rayMotion(inner, family);
  // 바다거북 셋 — 앞지느러미 날갯짓(2026-12-04, seaturtlemotion.ts)
  if (isTurtleRig(inner)) return turtleMotion(inner, family);
  // 샐리라이트풋크랩 · 갈라파고스 가재 — 발을 먼저 놓는 걸음(2026-12-04, legmotion.ts)
  if (isCrabRig(inner)) return crabMotion(inner, family, habitOf(family).hug ?? 0.06);
  if (isLobsterRig(inner)) return lobsterMotion(inner, family, habitOf(family).hug ?? 0.07);
  if (isIsopodRig(inner)) return isopodMotion(inner, family, habitOf(family).hug ?? 0.08); // 남극 대왕등각류(2026-12-13)
  if (isCuttleRig(inner)) return cuttleMotion(inner); // 갑오징어 — 지느러미 물결(2026-12-31, cuttlemotion.ts)
  if (isArgonautRig(inner)) return argonautMotion(inner); // 조개낙지 — 톡톡 튀는 뒤로 헤엄 · 껍데기를 쓰다듬는 막(2026-12-31, argonautmotion.ts)
  // 파란고리문어 · 앵무조개 · 대왕조개(2026-12-04, molluscmotion.ts)
  if (isOctoRig(inner)) return octopusMotion(inner, family, habitOf(family).hug ?? 0.08);
  if (isNautilusRig(inner)) return nautilusMotion(inner);
  // 긴 물고기 셋(2026-12-04, longmotion.ts)
  if (isGardenEelRig(inner, family)) return gardenEelMotion(inner);
  if (isRibbonEelRig(inner)) return ribbonEelMotion(inner);
  if (isTrumpetRig(inner)) return trumpetMotion(inner);
  // 레드립 배트피시 · 피그미해마 · 나뭇잎해룡(2026-12-04, oddmotion.ts)
  if (isBatfishRig(inner)) return batfishMotion(inner, family, habitOf(family).hug ?? 0.08);
  if (isSeahorseRig(inner)) return seahorseMotion(inner);
  if (isSeadragonRig(inner)) return seadragonMotion(inner);
  if (isClamRig(inner)) return clamMotion(inner, family, habitOf(family).hug ?? 0.06);
  // 남극성게 · 바다돼지(2026-12-13, benthicmotion.ts)
  if (isUrchinRig(inner)) return urchinMotion(inner, family, habitOf(family).hug ?? 0.2);
  if (isSeaPigRig(inner)) return seaPigMotion(inner, family, habitOf(family).hug ?? 0.14);
  // 해파리(2026-12-05, jellymotion.ts) — 갓 둘레 여덟 칸 · 입팔 사슬
  if (isJellyRig(inner)) { jellyGlass(inner); return jellyMotion(inner); }
  if (isSalpRig(inner)) { jellyGlass(inner); return salpMotion(inner); } // 살프 사슬(2026-12-13)
  if (isClioneRig(inner)) { jellyGlass(inner); return clioneMotion(inner); } // 클리오네(2026-12-05, clionemotion.ts)
  const jelly = a.kind === "jelly", ceph = a.kind === "cephalopod", flat = flatBody(family, key), vert = verticalWave(family);
  const rig = (name: string): Rig | null => {
    const bone = inner.getObjectByName(name);
    return bone ? { bone, base: bone.quaternion.clone(), pos: bone.position.clone(), scale: bone.scale.clone() } : null;
  };
  const spine = [0, 1, 2, 3, 4, 5].map((i) => rig(`spine_${i}`));
  const long = longBody(inner, family); // 뱀장어 · 갈치 · 이무기 · 용(2026-12-28, longbody.ts) — 등뼈 14마디
  const fins = long?.dragon ? [null, null, null, null] : ["fin_L", "fin_L_tip", "fin_R", "fin_R_tip"].map(rig);
  const q = new T.Quaternion(), q2 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
  const turn = (r: Rig | null, axis: T.Vector3, angle: number, axis2?: T.Vector3, angle2 = 0) => {
    if (!r) return;
    r.bone.quaternion.copy(r.base).multiply(q.setFromAxisAngle(axis, angle));
    if (axis2 && angle2) r.bone.quaternion.multiply(q2.setFromAxisAngle(axis2, angle2));
  };
  let mesh: T.SkinnedMesh | null = null;
  inner.traverse((o) => { if (!mesh && o instanceof T.SkinnedMesh) mesh = o; });
  const body = mesh as T.SkinnedMesh | null;
  // 몸 빛 — 표에 빛이 없는 종은 GLB 가 넣어 둔 빛(아귀: 몸 전체)을 끈다. 색만 검게(그림은 그대로 — 셰이더를 다시 안 짓는다)
  const tweak = materialTweak(family, key);
  if (body && tweak.emissiveIntensity === 0 && !tweak.emissiveFromMap) for (const m of materialsOf(body)) if (m instanceof T.MeshStandardMaterial) m.emissive.setHex(0);
  // 막 흔들림 — 몸통 물고기 · 용만(해파리 갓 · 가오리 날개 · 두족류 팔 · 누운 광어의 가장자리는 이미 뼈로 움직인다)
  let finData: Float32Array | null = null, finAt = -1;
  const sk = body?.skeleton;
  if (body && sk && (a.kind === "fish" || a.kind === "dragon") && !flat && !MAMMAL.test(family)) { // 포유류는 털가죽 · 두꺼운 지느러미발이라 막 떨림이 없다
    inner.updateMatrixWorld(true);
    if (ensureFinAttribute(body)) {
      finAt = finSlot(sk);
      if (finAt >= 0) { for (const m of materialsOf(body)) patchFinMaterial(m, sk.bones.length, (body.geometry.userData.aquaFinMax as number | undefined) ?? 0); finData = sk.boneMatrices as Float32Array; }
    }
  }
  // 두족류 팔 — 팔마다 따로 움직이는 정점 변형(뼈 사슬은 몸통 전체의 방향 · 외투막만)
  let armData: Float32Array | null = null, armAt = -1;
  if (ceph && body && sk) {
    const info = ensureArmAttribute(body, key);
    if (info) { armAt = finSlot(sk); if (armAt >= 0) { for (const m of materialsOf(body)) patchArmMaterial(m, sk.bones.length, info); armData = sk.boneMatrices as Float32Array; } }
  }
  const armOct = octopusLike(key), breathPh = (Math.sin(key.length * 12.9898 + (inner.id % 97) * 78.233) * 43758.5453) % 1 * 6.283;
  const lure = body && family === "anglerfish" ? attachLure(inner, body) : null;
  const face = createFishFace(inner, family, key);

  // 몸 물결은 코드 모델과 같은 표(anatomy.bendProfile · swimAngles) — 예전엔 GLB 만 모든 종이 같은 물결이라 장어도 참치처럼 헤엄쳤다
  const CURL = [0.04, 0.11, 0.17, 0.22, 0.24, 0.22]; // 몸 말기(pose.curl)를 마디마다 나누는 몫 — 꼬리 쪽일수록 많이
  const wave = bendProfile(family, key), angles = new Float32Array(10), bell = { x: 1, y: 1, z: 1 }, clock = swimClock();
  const sp: SwimPose = {}, lastP = new T.Vector3(), scaleW = new T.Vector3();
  let lastT = -1, bodyLength = 0;
  // 두족류: 외투막 앞 마디(spine_3) 자리를 제자리에 묶는다 — 뼈 사슬의 뿌리(spine_0)가 팔 끝이라 팔을 흔들면 외투막이 통째로 옆으로 밀린다
  const offsets = spine.map((r) => (r ? { x: r.pos.x, z: r.pos.z } : { x: 0, z: 0 }));
  const vlift = new Float32Array(6);
  // 굳은 가슴지느러미(상어 · 다랑어 · 새치, bendProfile.pect) 및 바다사자과(물개 · 바다사자 — 3축 8자 수중 비행 스트로크) — 몸 기준 세 축(앞 X · 위 Y · 옆 Z)을 지느러미 뼈마다 그 뼈의 쉬는 자세 좌표로 바꿔 둔다.
  // 몸 X 축으로 + 돌리면 왼쪽(+Z) 끝이 내려가고 오른쪽(−Z) 끝이 오른다(같은 각 = 몸을 기울이기, 반대 각 = 둘 다 오르내리기), Z 축 + 는 앞쪽을 들기, Y 축은 앞뒤로 접기
  const otariidSeal = /^(galapagos_fur_seal|galapagos_sea_lion|fur_seal|steller_sea_lion|japanese_sea_lion)$/.test(family);
  const seaTurtle = /^(leatherback_turtle|hawksbill_turtle|loggerhead_turtle|sea_turtle)$/.test(family);
  const cetacean = CETACEAN.test(family);
  const phocidMustelid = PHOCID.test(family) || MUSTELID.test(family);
  const stiff = wave.pect === "stiff" || wave.pect === "fold";
  const finAxes = fins.map((r) => {
    if (!r || (!stiff && !otariidSeal && !seaTurtle)) return null;
    inner.updateMatrixWorld(true);
    const rel = inner.getWorldQuaternion(new T.Quaternion()).invert().multiply(r.bone.getWorldQuaternion(new T.Quaternion())).invert();
    return { x: X.clone().applyQuaternion(rel), y: Y.clone().applyQuaternion(rel), z: Z.clone().applyQuaternion(rel) };
  });
  const q3 = new T.Quaternion();
  // 몸의 동역학(2026-12-16, bodydyn.ts) — 등뼈로 헤엄치는 보통 물고기 · 장어 · 상어만. 화면 속 몸이 실제로 돌고 나아간 만큼 휜다
  const dyn = (a.kind === "fish" || a.kind === "dragon") && !flat && !vert && !otariidSeal && !seaTurtle && !HUMAN_WALKERS.test(family) && !PENGUIN_WALKERS.test(family) ? new BodyDyn(bodyKind(family, key), (inner.id % 997) + 1) : null;
  const dynQ = new T.Quaternion(), dynF = new T.Vector3(); let dynBeat = 0, dynYaw = NaN, dynPitch = 0, dynLive = false, surgeAt = 0;
  let pitchS = 0, turnS = 0, lastY = 0, rollS = 0;
  // 해달(2026-11-13) — 쉬는 동안 수면에서 배를 위로 하고 떠 있다(몸 축으로 뒤집는다). 뿌리 뼈 좌표의 몸 축(모델 X)
  const otterRoll = family === "sea_otter" && spine[0] ? (() => { inner.updateMatrixWorld(true); const rel = inner.getWorldQuaternion(new T.Quaternion()).invert().multiply(spine[0]!.bone.getWorldQuaternion(new T.Quaternion())).invert(); return X.clone().applyQuaternion(rel); })() : null;
  // 귀상어 · 홍살귀상어 — 헤엄치며 머리를 좌우로 천천히 휘저어 바닥을 살핀다(머리 마디만, 몸은 그대로)
  const sweepPh = family === "hammerhead" || family === "scalloped_hammerhead" ? (inner.id % 17) * 0.7 : -1;
  // 펭귄 땅 위(2026-11-26 [사용자: "펭귄은 해변에서도 헤엄치는 모션이야 해변에서는 이족보행으로 다녀야해"]) — 모래사장 · 바위에서 쉬는 동안(course.upright)
  //   몸을 세워(모델 Z 축 +90° — 머리 위 · 배 앞) 두 발로 선다. 헤엄 물결 · 날개 젓기는 거두고, 머리는 앞으로 숙여 부리가 앞을 보게(spine_0 을 숙이고 spine_1 로 되돌린다 — 뿌리 뼈가 머리라 머리만 숙는다),
  //   날개는 몸 옆에 조금 벌려 들고, 움직이는 동안은 뒤뚱뒤뚱 좌우로 기울며(걸음마다 한 번) 걸음에 맞춰 조금 오르내린다. 발 높이는 모델 아래 · 뒤 끝으로 맞춘다
  const human = HUMAN_WALKERS.test(family), walker = human || PENGUIN_WALKERS.test(family);
  // 걷는 몸(사람 · 펭귄) — 다리 뼈(leg_L · leg_R)가 있으면 걸을 때 번갈아 내딛는다
  const legs = walker ? [rig("leg_L"), rig("leg_R")] : [];
  // 유진(2026-11-26)은 선 자세로 지은 사람이라 팔 · 다리가 이미 곧게 내려와 있다 — 내리는 회전 없이(머리도 숙이지 않는다)
  const swimmer = HUMAN_SWIMMERS.test(family), upright0 = swimmer;
  let crawlPh = (inner.id % 13) * 0.9;
  const hang = human && !upright0 ? [0, 1].map((s) => { const root = fins[s * 2], tip = fins[s * 2 + 1], side = s ? -1 : 1; return root && tip ? new T.Quaternion().setFromUnitVectors(tip.pos.clone().normalize(), new T.Vector3(-1, -0.12, side * 0.3).normalize()) : null; }) : [];
  const legHang = upright0 ? new T.Quaternion() : new T.Quaternion().setFromUnitVectors(new T.Vector3(-0.88, -0.05, 0.17).normalize(), new T.Vector3(-1, 0, 0.06).normalize()), legHangR = upright0 ? new T.Quaternion() : new T.Quaternion().setFromUnitVectors(new T.Vector3(-0.88, -0.05, -0.17).normalize(), new T.Vector3(-1, 0, -0.06).normalize());
  /** 뭍에서 자는 몫(2026-12-29) — 갓파는 등딱지를 위로 하고 웅크려 엎드리고, 유진은 선 채로 꾸벅인다. crouchY = 엎드렸을 때 몸 가운데의 높이 */
  let napS = 0, crouchY = 0;
  let walkBase: { q: T.Quaternion; pos: T.Vector3; lift: number } | null = null, walkY = NaN, uprightS = 0, stepPh = 0;
  // 사람 몸의 발 디딤(2026-12-28, humanstep.ts) — 몸이 이번 프레임에 나아가고 돈 만큼을 제 자리 · 방향에서 직접 잰다
  let hs: HumanStep | null = null, hsYaw = NaN; const hsAt = new T.Vector3(), hsDir = new T.Vector3(), nod = new T.Vector3();
  // 유진 3차(2026-11-27 [사용자: "관절을 10배 이상 많게 해야해 … 동작도 추가하고"]) — 관절 126개: 목/머리 · 긴 머리 가닥 12줄 × 6마디 · 팔마다 손목 · 손바닥 · 손가락 5 × 3마디 ·
  //   다리마다 무릎 · 발목 · 발가락 · 가방. 짓는 자세에서 뼈는 회전이 없어 축은 모델 축이다(서 있을 때 모델 -X 가 아래 · -Y 가 앞, Z 축 회전 = 앞뒤로 흔들기, Y 축 회전 = 옆으로 들기, X 축 회전 = 고개 돌리기).
  //   오른쪽(R)이 fins[0] · legs[0] 이다(사람 오른팔 = 게임 +Z 쪽)
  const yj = upright0 ? (() => {
    const sd = ["R", "L"];
    return {
      head: rig("head"), bag: rig("bag"),
      knee: sd.map((x) => rig("knee_" + x)), ankle: sd.map((x) => rig("ankle_" + x)), wrist: sd.map((x) => rig("wrist_" + x)),
      fing: sd.map((x) => [0, 1, 2, 3, 4].map((fi) => [0, 1, 2].map((k) => rig(`f${fi}_${k}_${x}`)))),
      hair: Array.from({ length: 12 }, (_, h) => Array.from({ length: 6 }, (_, k) => rig(`hair_${h}_${k}`))),
    };
  })() : null;
  const yjAll = yj ? [yj.head, yj.bag, ...yj.knee, ...yj.ankle, ...yj.wrist, ...yj.fing.flat(2), ...yj.hair.flat()].filter((r): r is Rig => !!r) : [];
  let idleT = 0, idleW = 0, hairT = (inner.id % 7) * 1.3;
  // 2026-12-07 [사용자: "이벤트 두개 캐릭터 움직임 더 부드럽게 … 모션도 더 많게"] — 걷는 몸이 프레임마다 잰 빠르기를 그대로 쓰면(몸 따라가기 · 프레임 간격이 흔들린다)
  //   걸음 폭이 프레임마다 켜졌다 꺼져 다리가 한 프레임에 29° 씩 튀었다 → 0.25초로 고른 빠르기(spS) 하나로 걸음 폭 · 박자 · 멈춤을 정한다.
  //   자유형 팔은 팔마다 제 박자(armPh) — 물 밖으로 나갈 땐 젓던 팔을 끝까지 돌려 몸 옆에 내려놓고, 들어올 땐 한 팔이 반 바퀴 돈 뒤 다른 팔이 따라 든다
  //   (예전엔 팔 회전을 물/뭍 몫으로 slerp 해서 팔이 머리 위를 지나는 순간 반대쪽으로 한 프레임에 95° 뒤집혔다)
  let stroking = true, spS = 0, kickPh = (inner.id % 11) * 0.7, glideS = 0, strokeW = 1;
  const armPh = [crawlPh, crawlPh + Math.PI], parked = [false, false];
  // 0 에서 꺾이지 않는 max(0, x) — 무릎 · 발목 · 팔꿈치가 0 을 지날 때 툭 꺾이지 않게(큰 x 에선 x − 0.12 쯤)
  const pos0 = (x: number) => (x > 0 ? (x * x) / (x + 0.12) : 0);
  const sstep = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  if (walker && body) {
    // 모델 좌표(root 기준)의 아래 끝 · 발끝 — root 의 월드 자리 · 회전 · 배율과 무관하게 inner 로컬에서만 잰다
    // (예전엔 swapBody 직후 갱신 전 root.matrixWorld 로 월드 Box3 를 잰 뒤 worldToLocal 로 되돌려, 비동기 GLB 교체 시점의 위치 · 방향에 따라 lift 가 11~20 단위로 튀어 해변 보행 시 하늘로 붕 떴다)
    const parent = inner.parent;
    parent?.remove(inner);
    inner.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(body, true);
    parent?.add(inner);
    parent?.updateMatrixWorld(true);
    const pMin = box.min.clone().sub(inner.position);
    // 서 있을 때(-X 가 아래로 회전) 발바닥 최저점이 root 기준 모래 표면(-0.12L)에 찰싹 닿도록 맞춘다
    const footLift = Math.max(0, -0.122 - pMin.x - inner.position.y), baseLift = Math.max(0, pMin.y - pMin.x * 0.96);
    if (human && legs[0] && legs[1]) hs = new HumanStep(inner, legs.map((l, s) => ({ bone: l!.bone, hang: s ? legHangR : legHang })));
    // 사람 몸(2026-12-28) — 길은 몸 가운데를 모래 위 몸길이 0.12 에 둔다(habits). 몸길이는 모델 단위로 2 라 발바닥은 가운데에서 0.24 × 배율 아래여야 한다.
    //   예전엔 배율과 무관한 숫자(−0.11)와 엎드린 몸의 배 높이로 정해, 갓파가 모래 위 몸길이 0.21 · 유진이 0.07 에 떠서 걸었다
    // 갓파는 고개를 들려고 뿌리 뼈(spine_0)를 돌린다 — 목(spine_1)에서 되돌려도 그 아래 몸 전체가 목 길이만큼 위 · 뒤로 옮겨진다. 옮겨진 만큼 되돌려야 발이 모래에 닿고 제자리에서 돈다
    if (hs && !upright0 && spine[1]) nod.copy(spine[1].bone.position).applyAxisAngle(Z, -1.45).sub(spine[1].bone.position).multiplyScalar(inner.scale.x);
    crouchY = -0.24 * inner.scale.x - pMin.y;
    walkBase = { q: inner.quaternion.clone(), pos: inner.position.clone(), lift: hs ? (hs.soleDepth - 0.24) * inner.scale.x - nod.x - inner.position.y : Math.max(baseLift, footLift) };
  }
  const qa = new T.Quaternion(), qb = new T.Quaternion();
  // 갓파 물속 발차기(2026-12-07) — 예전엔 엎드려 헤엄치는 동안 다리가 굳어 있었다. 빠를수록 크게 · 빠르게, 떠 있을 땐 살랑살랑(번갈아)
  const kappaKick = (s: number) => (upright0 || !human ? 0 : 0.34 * (0.15 + 0.85 * sstep(0.05, 0.35, spS)) * Math.sin(kickPh + s * Math.PI) * (reducedMotion() ? 0.4 : 1));
  // 갓파 서서 하는 동작(2026-12-07 — 예전엔 서 있으면 굳었다) — 0.8초 가만히 있으면 5.5초마다 한 동작: 둘러보기 · 손 흔들기 · 머리 접시 만지기 · 기지개 · 콩콩 뛰기.
  //   다리는 건드리지 않는다(kappawalk: 서 있을 땐 다리가 안 움직인다). 동작 사이엔 숨 쉬듯 몸이 조금 오르내린다
  let kLift = 0;
  // 셔플댄스(2026-12-07 [사용자: "셔플댄스 추게 해줄 수 있어 ?"]) — 서서 하는 동작을 번갈아: 짝수 번째는 늘 셔플(러닝맨 스텝), 홀수 번째는 다른 동작 다섯 중 하나.
  //   박자는 초당 2.2걸음 — 한 다리는 무릎을 들어 앞으로, 다른 다리는 뒤로 미끄러지고(번갈아), 걸음마다 몸이 살짝 튀고 팔은 굽혀 다리와 반대로 흔든다
  const DANCE_ARM = 1, DANCE_TWIST = 0.3, DANCE_SWAY = 0.08, DANCE_LEAN = 0.12, HORSE_DROP = 0.75;
  // 말춤(2026-12-21 [사용자: "춤도 싸이 강남스타일 같은 춤 추게 해줘"]) — 유진만(upright0). 춤 마디(짝수) 가운데 4의 배수 마디가 말춤, 나머지 짝수는 셔플.
  //   0번 마디가 말춤이라 서자마자 먼저 보인다. 갓파 · 펭귄은 예전 그대로(-1 · 다섯 동작)
  const pickAct = (n: number) => (n % 2 === 0 ? (upright0 && n % 4 === 0 ? -2 : -1) : ((n >> 1) + (inner.id % 5)) % 5);
  // 2026-12-21 [사용자: "정면을 보고 춤을추던 정말 코딩되어있는 움직임이 아니고 랜덤성 있었으면"]:
  //   실제 게임(pose.actSeed 전달)에서는 고정 순서 · 고정 박자 대신, 멈출 때마다 · 마디마다 5종 춤(-1~-5)과 5종 포즈(0~4)를
  //   같은 동작 연속 금지 + 랜덤 길이 · 쉼 · 박자 · 진폭 · 좌우 반전으로 자유롭게 섞는다. actSeed 가 없으면(단위 테스트) 기존 결정적 순서를 유지한다
  const DANCE_POOL = [-2, -1, -3, -4, -5];
  const POSE_POOL = [0, 1, 2, 3, 4];
  let rndSeed = 0, rng = 1, lastAct = 99, phReady = false;
  let phStart = 0.8, phActive = 4.6, phGap = 1.0, phAct = -2, phTempo = 1, phAmp = 1, phMir = 1;
  let curAct = 0, curF = 0, curA = 4.6, curE = 0, curTempo = 1, curAmp = 1, curMir = 1;
  const nextU = () => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return (rng >>> 8) / 16777216; };
  const nextPhrase = (startT: number) => {
    const wantDance = nextU() < (lastAct >= 0 ? 0.78 : 0.62);
    const pool = wantDance ? DANCE_POOL : POSE_POOL;
    let pick = pool[Math.floor(nextU() * pool.length)];
    if (pick === lastAct) pick = pool[(pool.indexOf(pick) + 1 + Math.floor(nextU() * (pool.length - 1))) % pool.length];
    phStart = startT;
    phAct = pick;
    phActive = 3.5 + nextU() * 2.5;
    phGap = 0.45 + nextU() * 1.15;
    phTempo = 0.86 + nextU() * 0.32;
    phAmp = 0.85 + nextU() * 0.3;
    phMir = nextU() < 0.5 ? 1 : -1;
    lastAct = pick;
    phReady = true;
  };
  let danceE = 0, dancePh = 0, horseE = 0, horseB = 0, horseSpread = 0;
  const horseAnkle = [0, 0];
  const danceLeg = [0, 0], danceLift = [0, 0], danceArm = [0, 0];
  let danceTwist = 0, danceSway = 0, danceLean = 0;
  /** 갓파의 잠 — 턱을 모래에 대고 두 팔을 턱 밑에 모으고, 두 다리는 배 옆으로 끌어당긴다(몸을 눕히는 것은 아래 자리 맞춤에서) */
  const kappaNap = (z: number) => {
    const br = 0.02 * Math.sin(hairT * 1.3);
    for (let i = 1; i < 5; i++) spine[i]?.bone.quaternion.multiply(qa.setFromAxisAngle(Z, z * ([0, -0.06, 0.14, 0.16, 0.12][i] + (i === 2 ? br : 0))));
    for (let s = 0; s < 2; s++) {
      const sd = s ? -1 : 1, r = fins[s * 2], t = fins[s * 2 + 1], l = legs[s];
      if (r) r.bone.quaternion.slerp(qb.copy(r.base).multiply(qa.setFromAxisAngle(Y, sd * 0.35)), z);
      if (t) t.bone.quaternion.slerp(qb.copy(t.base).multiply(qa.setFromAxisAngle(Y, sd * 1.5)), z);
      if (l) l.bone.quaternion.slerp(qb.copy(l.base).multiply(qa.setFromAxisAngle(Y, sd * 2.75)).multiply(qa.setFromAxisAngle(Z, 0.05)), z);
    }
  };
  const kappaIdle = (u: number) => {
    if (idleW < 0.002) return;
    // 뿌리 뼈(spine_0)가 머리라 머리만 돌리려면 spine_1 에서 되돌린다(펭귄 고개 숙이기와 같은 방법) — 몸 · 다리는 그대로
    const head = (ax: T.Vector3, a: number) => { if (spine[0] && spine[1] && a) { spine[0].bone.quaternion.multiply(qa.setFromAxisAngle(ax, a)); spine[1].bone.quaternion.premultiply(qb.setFromAxisAngle(ax, -a)); } };
    const breath = Math.sin(hairT * 1.7) * idleW;
    head(X, 0.05 * idleW * Math.sin(hairT * 0.41));
    head(Z, 0.025 * breath);
    if (curE <= 0 || reducedMotion()) return;
    const act = curAct, f = curF, e = curE * u, mir = curMir, amp = curAmp;
    // 팔(내린 자세 기준, 2026-12-07 재서 정함) — fins[0] = 왼팔. Y 축(왼 +, 오른 −)이 앞으로 들기, X 축(왼 −, 오른 +)이 옆으로 들기
    const arm = (s: number, fwd: number, out = 0, bend = 0) => {
      const r = fins[s * 2], t = fins[s * 2 + 1], sd = s ? -1 : 1;
      if (r) r.bone.quaternion.multiply(qa.setFromAxisAngle(Y, sd * fwd)).multiply(qb.setFromAxisAngle(X, -sd * out));
      if (t && bend) t.bone.quaternion.multiply(qa.setFromAxisAngle(Y, sd * bend));
    };
    if (act === -1) { for (let s = 0; s < 2; s++) { const r = fins[s * 2]; if (r) r.bone.quaternion.multiply(qa.setFromAxisAngle(Z, -1.1 * e * amp * Math.sin(dancePh + s * Math.PI))); } /* 어깨 Z(두 팔 같은 부호, + = 앞)로 같은 쪽 다리와 반대로 흔든다 — 2026-12-07 촬영으로 정함 */ head(X, 0.12 * e * mir * Math.sin(dancePh)); head(Z, 0.1 * e * Math.sin(dancePh * 2)); }
    else if (act === -2) {
      // 갓파 말춤 — 앞 절반은 양손 고삐 튕기기, 뒤 절반은 한 손을 머리 위로 들어 올가미 돌리기
      const down = 0.5 + 0.5 * Math.cos((horseB % 1) * Math.PI * 2), lasso = sstep(3.4, 4.9, horseB), lh = mir > 0 ? 1 : 0, rh = 1 - lh;
      const bounce = 0.35 + 0.25 * down;
      arm(rh, (0.95 + 0.2 * down) * e, (0.45 + 0.12 * down) * e, (0.9 + 0.2 * bounce) * e);
      arm(lh, (0.95 * (1 - lasso) + 0.25 * lasso) * e, (0.45 * (1 - lasso) + 2.25 * lasso) * e, (0.9 * (1 - lasso) + (0.6 + 0.45 * Math.sin(horseB * Math.PI * 2)) * lasso) * e);
      head(X, 0.14 * e * mir * Math.sin(horseB * Math.PI / 2)); head(Z, 0.08 * down * e);
    } else if (act === -3) {
      // 갓파 그루브 바운스 & 양팔 웨이브
      const ph = dancePh, aK = Math.min(1.08, amp);
      arm(0, (0.35 + 0.2 * Math.sin(ph)) * e, (1.25 + 0.55 * Math.sin(ph) * mir) * e * aK, (0.55 + 0.4 * Math.sin(ph - 0.8) * mir) * e);
      arm(1, (0.35 - 0.2 * Math.sin(ph)) * e, (1.25 - 0.55 * Math.sin(ph) * mir) * e * aK, (0.55 - 0.4 * Math.sin(ph - 0.8) * mir) * e);
      head(X, 0.18 * e * mir * Math.sin(ph)); head(Z, 0.07 * e * Math.cos(ph * 2));
    } else if (act === -4) {
      // 갓파 리듬 스텝 & 번갈아 하늘 펌핑
      const b = f * 2.1 * curTempo, beat = 0.5 + 0.5 * Math.cos((b % 1) * Math.PI * 2), aK = Math.min(1.08, amp);
      const w0 = sstep(-0.85, 0.85, Math.sin(b * Math.PI * 0.5) * mir), w1 = 1 - w0;
      arm(0, (0.28 + 0.22 * (1 - w0)) * e, (0.4 + (1.72 + 0.22 * beat) * w0) * e * aK, (0.95 * (1 - w0) + 0.35 * w0) * e);
      arm(1, (0.28 + 0.22 * (1 - w1)) * e, (0.4 + (1.72 + 0.22 * beat) * w1) * e * aK, (0.95 * (1 - w1) + 0.35 * w1) * e);
      head(X, 0.22 * (w1 - w0) * e); head(Z, -0.08 * beat * e);
    } else if (act === -5) {
      // 갓파 신나는 트위스트 & 양손 만세 치어
      const ph = dancePh, aK = Math.min(1.08, amp);
      arm(0, 0.22 * e, (2.0 + 0.28 * Math.sin(ph) * mir) * e * aK, (0.45 + 0.35 * Math.sin(ph * 2)) * e);
      arm(1, 0.22 * e, (2.0 - 0.28 * Math.sin(ph) * mir) * e * aK, (0.45 - 0.35 * Math.sin(ph * 2)) * e);
      head(X, 0.24 * e * mir * Math.sin(ph)); head(Z, -0.12 * e + 0.06 * Math.sin(ph * 2) * e);
    } else if (act === 0) head(X, 0.7 * mir * amp * Math.sin((f / curA) * Math.PI * 2) * e);
    else if (act === 1) { const s = mir > 0 ? 0 : 1; arm(s, 0.3 * e, 2.35 * e, (0.6 + 0.45 * Math.sin(f * 7 * curTempo)) * e); head(X, 0.2 * mir * e); }
    else if (act === 2) { const s = mir > 0 ? 1 : 0; arm(s, 1.1 * e, 1.9 * e, 1.7 * e); head(Z, 0.18 * e); head(X, -0.15 * mir * e); }
    else if (act === 3) { const hold = Math.sin(Math.min(1, f / (curA * 0.46)) * Math.PI / 2); arm(0, 0.3 * e, 2.45 * e * hold * Math.min(1.05, amp)); arm(1, 0.3 * e, 2.45 * e * hold * Math.min(1.05, amp)); head(Z, -0.15 * e * hold); }
    else { const hop = Math.max(0, Math.sin(f * Math.PI * 1.6 * curTempo)); kLift = 0.05 * hop * hop * e * amp; arm(0, 0, 0.6 * hop * e); arm(1, 0, 0.6 * hop * e); }
  };
  return (time, effort, pose) => {
    // Respiration uses elapsed water time, not the locomotion beat (resting fish still ventilate).
    face?.animate(WATER_LIGHT.aquaTime.value || time);
    const t = time * Math.max(0.2, effort);
    if (jelly) {
      const phase = t * a.frequency;
      spine.forEach((r, i) => turn(r, Z, Math.sin(phase - i * 0.6) * (0.045 + i * 0.012)));
      // GLB 해파리는 갓의 축이 +X 다(코드 모델은 Y) — 그 축으로 오므렸다 편다. 몸은 엔진이 glbUpright 로 세운다
      if (spine[0]) {
        jellyPulse(pose?.pulse ?? Math.sin(phase), "x", bell);
        spine[0].bone.scale.set(bell.x, bell.y, bell.z);
      }
      return;
    }
    // 이번 프레임 초 · 실제 빠르기(몸길이/초)
    const now = WATER_LIGHT.aquaTime.value, dt = pose?.dt ?? (lastT >= 0 ? now - lastT : 0);
    lastT = now;
    let speed = pose?.speed;
    const holder = inner.parent;
    if (speed === undefined && holder && dt > 0 && dt < 0.25) {
      if (!bodyLength) bodyLength = 2 * (body ? body.getWorldScale(scaleW).x : holder.scale.x); // GLB 물고기는 몸 단위 길이 약 2
      const v = holder.position.distanceTo(lastP) / dt / Math.max(1e-6, bodyLength);
      if (v < 20) speed = v; // 순간이동(처음 · 수조 바뀜)은 빼고
    }
    if (stiff && holder && dt > 0 && dt < 0.25) {
      if (!bodyLength) bodyLength = 2 * (body ? body.getWorldScale(scaleW).x : holder.scale.x);
      // 오르내리는 기울기 — 몸이 실제로 움직인 방향(위아래 ÷ 옆)에서. 천천히 따른다(지느러미가 떨지 않게)
      const vx = holder.position.x - lastP.x, vz = holder.position.z - lastP.z, vy = holder.position.y - lastY, h = Math.hypot(vx, vz);
      // 거의 제자리(옆으로 몸길이의 0.12 배/초 아래)면 위아래 들썩임만 남아 atan2 가 ±90° 로 튄다 — 그때는 0 쪽으로 줄인다
      const still = Math.min(1, h / dt / Math.max(1e-6, (bodyLength || 2) * 0.12)), target = h + Math.abs(vy) > 1e-5 ? Math.atan2(vy, h) * still : 0, k = 1 - Math.exp(-dt / 0.35);
      pitchS += (target - pitchS) * k; turnS += ((pose?.turn ?? 0) - turnS) * k;
    }
    if (holder) { lastP.copy(holder.position); lastY = holder.position.y; }
    sp.turn = pose?.turn; sp.effort = pose?.effort; sp.amp = pose?.amp; sp.pulse = pose?.pulse; sp.hover = pose?.hover; sp.ground = pose?.ground; sp.feed = pose?.feed; sp.speed = speed;
    stepSwim(clock, a, wave, t, dt, sp);
    const phase = clock.beat;
    if (dyn && dt > 0 && dt < 0.25 && holder) {
      // 화면 속 몸의 방향에서 도는 빠르기를 잰다(길의 turn 은 몸이 따라 돌기 전의 값이다). 곧추선 몸은 방위가 뜻이 없어 길의 값만 쓴다
      dynF.set(1, 0, 0).applyQuaternion(holder.getWorldQuaternion(dynQ)); const flatLen = Math.hypot(dynF.x, dynF.z), yaw = Math.atan2(-dynF.z, dynF.x), pit = Math.asin(Math.max(-1, Math.min(1, dynF.y))), ready = !Number.isNaN(dynYaw) && flatLen > 0.35;
      const dy = ready ? Math.atan2(Math.sin(yaw - dynYaw), Math.cos(yaw - dynYaw)) : 0, dp = ready ? pit - dynPitch : 0, seen = Math.abs(dy) < 1 ? dy / dt : 0, path = pose?.turn ?? 0; dynYaw = yaw; dynPitch = pit;
      dyn.step(dt, { yaw: Math.abs(seen) > Math.abs(path) ? seen : path, pitch: Math.abs(dp) < 0.6 ? dp / dt : 0, speed: speed ?? 0, beat: Math.max(2, (phase - dynBeat) / dt), wash: pose?.wash, still: Math.max(floating(sp), sp.ground ?? 0), feed: sp.feed }); dynLive = true;
      clock.flare = Math.max(clock.flare, dyn.brake * 0.9);
    }
    dynBeat = phase;
    const bent = dyn && dynLive;
    if (bent) { const amp0 = sp.amp; sp.amp = Math.min(1.4, (amp0 ?? 1) * dyn.gait); swimAngles(wave, phase, sp, angles, false); sp.amp = amp0; for (let i = 0; i < 6; i++) angles[i] += dyn.side[i]; } else swimAngles(wave, phase, sp, angles, !flat && !vert);
    if (pose?.curl) for (let i = 0; i < 6; i++) angles[i] += pose.curl * CURL[i];
    if (wave.kind !== "ray") {
      // 가슴지느러미 — 떠 있으면 작게 빨리 젓고(노 젓기), 급히 돌거나 먹이에 몰리면 활짝
      const g = finGain(clock, sp);
      for (let s = 0; s < 2; s++) { const sign = s && wave.pect !== "alt" ? 1 : -1; angles[6 + s * 2] = sign * Math.sin(clock.fin) * wave.fin * g; angles[7 + s * 2] = sign * Math.sin(clock.fin - 0.7) * wave.fin * 1.3 * g; }
    }
    if (ceph) {
      // 두족류의 몸짓(2026-11-13) — 물고기처럼 팔을 꼬리 삼아 흔들던 것을 셋으로 갈랐다
      //  · 물 뿜기(rev · jet): 외투막을 앞세워 나가는 동안 팔을 한데 모아 곧게 뒤로 늘어뜨린다(물결을 거의 끈다), 외투막은 세게 오므렸다 편다
      //  · 미끄러진 끝(rev 인데 jet 이 작다): 팔을 위 · 바깥으로 펴 낙하산처럼 내려앉는다
      //  · 기기(문어 · 크라켄, 팔 쪽이 앞): 팔이 바닥을 짚듯 위아래로 차례로 물결친다(팔 끝에서 뿌리로). 떠 있는 오징어는 팔 끝만 살랑인다
      const rev = Math.max(0, Math.min(1, pose?.rev ?? 0)), jet = Math.max(0, Math.min(1, pose?.jet ?? 0));
      const stream = rev * (0.35 + 0.65 * Math.min(1, jet * 3)), flare = rev * (1 - Math.min(1, jet * 4));
      const crawlFam = family === "octopus" || family === "kraken";
      const walk = crawlFam ? (1 - rev) * (0.15 + 0.85 * Math.max(0, Math.min(1, ((sp.amp ?? 1) - 0.2) / 0.8))) : 0; // 옮겨 가는 동안(amp) 크게, 쉬는 동안엔 살짝
      const wt = WATER_LIGHT.aquaTime.value || time;
      // angles 는 마디의 절대 방향 — 이웃 마디와의 차이로 돌리고, 외투막 앞 마디가 제자리에 오게 뿌리를 옮긴다
      // 팔 하나하나는 셰이더(armData)가 굽힌다 — 뼈 사슬로 팔 전체를 한 꼬리처럼 흔들던 몫은 문어형에서 크게 줄인다
      const boneArm = armData ? (armOct ? 0.25 : 0.6) : 1;
      for (let i = 0; i < 3; i++) angles[i] *= (1 - 0.85 * stream) * boneArm;
      // 오징어형: 물을 뿜어 달릴 땐 지느러미 젓기를 멈추고 외투막 쪽으로 접는다(2026-12-25 — 뿜는 중에도 지느러미가 떠 있을 때처럼 저어 유선형이 안 됐다)
      if (!crawlFam) for (let s = 0; s < 2; s++) { const fold = (s ? -1 : 1) * 0.5 * stream; angles[6 + s * 2] = angles[6 + s * 2] * (1 - 0.75 * stream) + fold; angles[7 + s * 2] = angles[7 + s * 2] * (1 - 0.75 * stream) + fold * 0.7; }
      if (armData) {
        if (body && body.skeleton.boneMatrices !== armData) { armAt = finSlot(body.skeleton); armData = armAt >= 0 ? (body.skeleton.boneMatrices as Float32Array) : null; }
        if (armData) {
          // 기어가기 몫 — 문어형은 옮겨 가는 동안(amp), 오징어형은 지느러미로 떠 있는 동안 팔 끝만 살랑(작게)
          armData[armAt] = wt; armData[armAt + 1] = armOct ? walk : 0.25 * (1 - rev); armData[armAt + 2] = stream; armData[armAt + 3] = flare;
          armData[armAt + 4] = armOct ? 1 : 0.55; armData[armAt + 5] = armOct ? pose?.sleep ?? 0 : 0;
        }
      }
      // 위아래(Z) — 팔(0 ~ 2)만: 기기 물결 · 내려앉을 때 펴기 · 떠 있을 때 팔 끝 살랑임. 옆 물결(angles)과 같이 '마디의 절대 방향'이라
      // 이웃 마디와의 차이로 돌리고, 사슬 뿌리(spine_0)가 팔 끝이라 외투막이 따라 들리지 않게 뿌리 높이도 옮긴다(아래 py)
      for (let i = 0; i < 6; i++) {
        const arm = i < 3 ? 1 - i / 3 : 0;
        vlift[i] = arm * (armData && armOct ? 0.35 : 1) * (walk * 0.26 * Math.sin(wt * 2.4 - i * 1.15) + flare * 0.32 + (crawlFam ? 0 : (1 - rev) * 0.08 * Math.sin(wt * 1.3 - i * 0.9)));
      }
      let px = 0, pz = 0, rx = 0, rz = 0, py = 0;
      for (let i = 0; i < 6; i++) {
        turn(spine[i], Y, angles[i] - (i ? angles[i - 1] : 0), Z, vlift[i] - (i ? vlift[i - 1] : 0));
        if (i >= 1 && i <= 3) {
          const o = offsets[i], f = angles[i - 1], c = Math.cos(f), s = Math.sin(f), v = vlift[i - 1];
          px += (o.x * c + o.z * s) * Math.cos(v); pz += -o.x * s + o.z * c; rx += o.x; rz += o.z; py += o.x * Math.sin(v);
        }
      }
      const root = spine[0];
      if (root) root.bone.position.set(root.pos.x + rx - px, root.pos.y - py, root.pos.z + rz - pz);
      // 물 뿜기 — 외투막이 천천히 부풀었다 빠르게 오므리며 길어진다(코드 모델 invertebrateMotion 과 같은 뜻)
      const mantle = spine[3];
      if (mantle) {
        // 뿜을 땐 빠르고 세게(물을 내뿜는 한 번 한 번이 보이게), 평소엔 숨 쉬듯 천천히
        const jj = jet > 0.02 ? Math.max(0, Math.sin(wt * 9)) ** 2 * (0.4 + 0.6 * jet) : 0, j = breathOf(wt, breathPh) * (1 - Math.min(1, jet * 4)); // 숨(외투막 환기) — 헤엄 박자와 따로, 2.6초에 한 번(실제 문어 · 오징어는 2 ~ 3초)
        mantle.bone.scale.set(mantle.scale.x * (1 + 0.05 * j + 0.1 * jj), mantle.scale.y * (1 - 0.08 * j - 0.18 * jj), mantle.scale.z * (1 - 0.08 * j - 0.18 * jj));
      }
    } else if (flat || vert) {
      // 누운 광어 · 고래/돌고래(CETACEAN) · 물범/바다코끼리(PHOCID) · 수달/해달(MUSTELID) — 물결은 Z 축(위아래), 도는 C 자는 Y 축
      const wt = WATER_LIGHT.aquaTime.value || time;
      const ground = Math.max(0, Math.min(1, sp.ground ?? 0));
      const swimGain = Math.max(0, Math.min(1, ((sp.amp ?? 1) - 0.16) / 0.48)) * (1 - ground);
      const restGain = 1 - swimGain;
      // 고래/돌고래(2026-12-03): 파워 다운스트로크 → 부드러운 활공 리듬 + 선회 시 자연스러운 뱅크(몸 기울임)
      const cetGlide = cetacean ? (0.72 + 0.28 * Math.pow(Math.max(0, Math.sin(clock.beat * 0.5)), 1.5)) : 1;
      const cetBank = cetacean ? Math.max(-0.34, Math.min(0.34, -(sp.turn ?? turnS) * 0.30)) * swimGain : 0;
      // 물범/바다코끼리/수달/해달 휴식 시 천천히 호흡하며 두리번거림(spine_0 만 돌리고 spine_1 에서 상쇄)
      const lookYaw = phocidMustelid ? Math.sin(wt * 0.58 + breathPh) * 0.17 * restGain : 0;
      const breathPitch = phocidMustelid ? Math.sin(wt * 1.3 + breathPh) * 0.028 * restGain : 0;
      spine.forEach((r, i) => {
        const pitch = angles[i] * cetGlide + (i === 0 ? breathPitch : i === 1 ? -breathPitch : 0);
        const yaw = turnCurl(wave, sp, i) + (i === 0 ? lookYaw : i === 1 ? -lookYaw : 0);
        turn(r, Z, pitch, Y, yaw);
        if (i === 0 && Math.abs(cetBank) > 0.001 && r) r.bone.quaternion.multiply(q3.setFromAxisAngle(X, cetBank));
      });
      if (otterRoll && spine[0]) {
        // 쉬는 동안(amp 가 낮다) 0.8초에 걸쳐 뒤집고, 다시 헤엄치면 바로 선다
        const target = Math.max(0, Math.min(1, 1 - ((sp.amp ?? 1) - 0.25) / 0.4)), k = dt > 0 && dt < 0.5 ? 1 - Math.exp(-dt / 0.8) : 0;
        rollS += (target - rollS) * k;
        if (rollS > 0.001) spine[0].bone.quaternion.multiply(q3.setFromAxisAngle(otterRoll, Math.PI * rollS * rollS * (3 - 2 * rollS)));
      }
    } else if (otariidSeal) {
      // 바다사자과(갈라파고스 물개 · 바다사자 등) — 실제 수중 비행(파워 스트로크 → 활공 → 페더링 리커버리) + 유연한 척추 상하 아치 + 선회 뱅크 + 휴식 시 두리번거림
      const ground = Math.max(0, Math.min(1, sp.ground ?? 0));
      const swimGain = Math.max(0, Math.min(1, ((sp.amp ?? 1) - 0.16) / 0.52)) * (1 - ground);
      const restGain = 1 - swimGain;
      const wt = WATER_LIGHT.aquaTime.value || time;
      const strokePh = clock.beat * 0.72; // 느긋하고 힘 있는 물개 스트로크 박자
      const otariidStroke = (ph: number) => {
        const u = ((ph / (Math.PI * 2)) % 1 + 1) % 1;
        if (u < 0.40) {
          // 1) 파워 스트로크: 위·앞에서 아래·뒤로 힘차게 쓸어내림
          const p = u / 0.40, sm = p * p * (3 - 2 * p);
          return { flap: 0.46 - 0.96 * sm, sweep: 0.34 - 0.76 * sm, feather: -0.28 * Math.sin(p * Math.PI) };
        }
        if (u < 0.68) {
          // 2) 활공(Glide): 지느러미발을 몸 옆 뒤쪽으로 접어 유선형으로 미끄러짐
          const p = (u - 0.40) / 0.28, sm = p * p * (3 - 2 * p);
          return { flap: -0.50 + 0.30 * sm, sweep: -0.42 + 0.10 * sm, feather: 0 };
        }
        // 3) 리커버리: 앞날을 세워(feather) 물 저항을 줄이며 부드럽게 앞·위로 뻗음
        const p = (u - 0.68) / 0.32, sm = p * p * (3 - 2 * p);
        return { flap: -0.20 + 0.66 * sm, sweep: -0.32 + 0.66 * sm, feather: 0.34 * Math.sin(p * Math.PI) };
      };
      const st0 = otariidStroke(strokePh), stTip = otariidStroke(strokePh - 0.58);
      const bank = Math.max(-0.42, Math.min(0.42, -turnS * 0.38)) * swimGain;
      // 척추: 좌우 선회 C자(angles) + 스트로크 연동 유연한 상하 아치(Z축) + 휴식 시 천천히 숨 쉬며 두리번거림
      const arch = Math.sin(strokePh - 0.4) * 0.055 * swimGain;
      const lookYaw = Math.sin(wt * 0.65 + breathPh) * 0.18 * restGain;
      const breathPitch = Math.sin(wt * 1.4 + breathPh) * 0.035 * restGain;
      for (let i = 0; i < 6; i++) {
        const r = spine[i];
        if (!r) continue;
        // 휴식 중 두리번거림(lookYaw · breathPitch)은 뿌리(spine_0)만 돌리고 자식(spine_1)에서 되돌려 몸통·바닥 짚은 앞지느러미발은 흔들리지 않게 한다
        const yaw = angles[i] * (i === 0 ? 1.45 : 1.15) + (i === 0 ? lookYaw : i === 1 ? -lookYaw : 0);
        const pitch = i === 0 ? (hoverPitch(clock, sp) - arch * 0.75 + breathPitch) : (i === 1 ? arch * 0.9 - breathPitch : i === 2 ? arch * 0.65 : i === 3 ? -arch * 0.45 : -arch * 0.65);
        turn(r, Y, yaw, Z, pitch);
        if (i === 0 && Math.abs(bank) > 0.001) r.bone.quaternion.multiply(q3.setFromAxisAngle(X, bank));
      }
      // 앞지느러미발(3축 8자 스트로크 + 선회 안쪽 방향타 접기 + 휴식 시 바닥 짚기)
      const turnNow = sp.turn ?? turnS;
      for (let s = 0; s < 2; s++) {
        const side = s ? 1 : -1; // s=0: fin_L(+Z, side=-1), s=1: fin_R(-Z, side=+1)
        const root = fins[s * 2], tip = fins[s * 2 + 1], ax = finAxes[s * 2], tx = finAxes[s * 2 + 1];
        // 선회 시 바깥쪽 날개는 더 크게 젓고 안쪽 날개는 살짝 뒤로 접어 방향타 역할
        const outerBoost = Math.max(0.55, Math.min(1.25, 1 + side * turnNow * 0.35));
        const flap = (st0.flap * outerBoost) * swimGain + (-0.28) * restGain;
        const sweep = (st0.sweep * outerBoost) * swimGain + (-0.18 - Math.max(0, -side * turnNow) * 0.25) * swimGain + (-0.12) * restGain;
        const feather = st0.feather * swimGain;
        if (root && ax) {
          root.bone.quaternion.copy(root.base)
            .multiply(q.setFromAxisAngle(ax.x, side * flap + bank * 0.25))
            .multiply(q2.setFromAxisAngle(ax.y, side * sweep))
            .multiply(q3.setFromAxisAngle(ax.z, feather));
        }
        if (tip && tx) {
          const tFlap = (stTip.flap - st0.flap) * 0.65 * swimGain;
          const tSweep = (stTip.sweep - st0.sweep) * 0.45 * swimGain;
          tip.bone.quaternion.copy(tip.base)
            .multiply(q.setFromAxisAngle(tx.x, side * tFlap))
            .multiply(q2.setFromAxisAngle(tx.y, side * tSweep));
        }
      }
    } else if (seaTurtle) {
      // 바다거북 3종(2026-12-03) — 단단한 등껍질(척추 최소 굽힘) + 앞지느러미발 8자 수중 비행(파워 다운스트로크 → 긴 활공 → 페더링 리커버리) + 호흡 시 고개 들기
      const ground = Math.max(0, Math.min(1, sp.ground ?? 0));
      const swimGain = Math.max(0, Math.min(1, ((sp.amp ?? 1) - 0.14) / 0.45)) * (1 - ground);
      const restGain = 1 - swimGain, zz = Math.max(0, Math.min(1, pose?.sleep ?? 0)); // zz = 잠든 정도(sleep.ts) — 앞지느러미를 등딱지 위로 접는다
      const wt = WATER_LIGHT.aquaTime.value || time;
      const strokePh = clock.beat * 0.54; // 바다거북 특유의 느긋하고 우아한 날갯짓 박자
      const turtleStroke = (ph: number) => {
        const u = ((ph / (Math.PI * 2)) % 1 + 1) % 1;
        if (u < 0.34) {
          // 1) 파워 다운스트로크: 위·앞에서 아래·뒤로 힘차게 쓸어내림
          const p = u / 0.34, sm = p * p * (3 - 2 * p);
          return { flap: 0.52 - 1.10 * sm, sweep: 0.36 - 0.80 * sm, feather: -0.32 * Math.sin(p * Math.PI) };
        }
        if (u < 0.72) {
          // 2) 긴 활공(Glide): 지느러미발을 펴고 우아하게 미끄러짐
          const p = (u - 0.34) / 0.38, sm = p * p * (3 - 2 * p);
          return { flap: -0.58 + 0.34 * sm, sweep: -0.44 + 0.22 * sm, feather: 0 };
        }
        // 3) 페더링 리커버리: 앞날을 세워 저항을 줄이며 앞·위로 되돌림
        const p = (u - 0.72) / 0.28, sm = p * p * (3 - 2 * p);
        return { flap: -0.24 + 0.76 * sm, sweep: -0.22 + 0.58 * sm, feather: 0.36 * Math.sin(p * Math.PI) };
      };
      const st0 = turtleStroke(strokePh), stTip = turtleStroke(strokePh - 0.62);
      const turnNow = sp.turn ?? turnS;
      const bank = Math.max(-0.26, Math.min(0.26, -turnNow * 0.24)) * swimGain;
      const headPitch = hoverPitch(clock, sp) * 0.65 + Math.sin(wt * 0.9 + breathPh) * 0.045;
      const headYaw = Math.sin(wt * 0.45 + breathPh) * 0.14 * restGain * (1 - zz) + (turnNow * 0.12) * swimGain;
      for (let i = 0; i < 6; i++) {
        const r = spine[i];
        if (!r) continue;
        // 등껍질(spine_1..4)은 단단하게 고정하고 머리(spine_0)와 꼬리 끝(spine_5)만 부드럽게 움직인다
        const yaw = i === 0 ? headYaw : i === 1 ? -headYaw * 0.85 : i === 5 ? angles[i] * 0.5 : angles[i] * 0.15;
        const pitch = i === 0 ? headPitch : i === 1 ? -headPitch * 0.7 : 0;
        turn(r, Y, yaw, Z, pitch);
        if (i === 0 && Math.abs(bank) > 0.001) r.bone.quaternion.multiply(q3.setFromAxisAngle(X, bank));
      }
      for (let s = 0; s < 2; s++) {
        const side = s ? 1 : -1;
        const root = fins[s * 2], tip = fins[s * 2 + 1], ax = finAxes[s * 2], tx = finAxes[s * 2 + 1];
        const outerBoost = Math.max(0.65, Math.min(1.22, 1 + side * turnNow * 0.28));
        const flap = (st0.flap * outerBoost * swimGain + (-0.22) * restGain) * (1 - zz) + 0.34 * zz;
        const sweep = (st0.sweep * outerBoost * swimGain + (-0.15) * restGain) * (1 - zz) - 1.2 * zz;
        const feather = st0.feather * swimGain;
        if (root && ax) {
          root.bone.quaternion.copy(root.base)
            .multiply(q.setFromAxisAngle(ax.x, side * flap + bank * 0.2))
            .multiply(q2.setFromAxisAngle(ax.y, side * sweep))
            .multiply(q3.setFromAxisAngle(ax.z, feather));
        }
        if (tip && tx) {
          const tFlap = (stTip.flap - st0.flap) * 0.7 * swimGain;
          const tSweep = (stTip.sweep - st0.sweep) * 0.45 * swimGain - 0.5 * zz;
          tip.bone.quaternion.copy(tip.base)
            .multiply(q.setFromAxisAngle(tx.x, side * tFlap))
            .multiply(q2.setFromAxisAngle(tx.y, side * tSweep));
        }
      }
    } else {
      if (sweepPh >= 0) { const sw = 0.13 * Math.sin((WATER_LIGHT.aquaTime.value || time) * 0.8 + sweepPh); angles[0] += sw; angles[1] -= sw * 0.6; }
      if (long) {
        long.step({ phase, time: now || time, dt, amp: (sp.amp ?? 1) * (bent ? dyn.gait : 1), hover: floating(sp), ground: sp.ground ?? 0, curl: pose?.curl ?? 0, nod: hoverPitch(clock, sp), speed: speed ?? 0 });
        if (bent) { const s = 2 * dyn.surge; inner.position.x += s - surgeAt; surgeAt = s; }
      } else if (bent) {
        // 머리(뿌리)가 온몸을 끌고 돌지 않게 — 휨의 절반을 머리 마디에서 되돌려 몸 가운데가 제자리에 있다
        let sum = 0, up = 0; for (let i = 1; i < 6; i++) { sum += dyn.side[i]; up += dyn.lift[i]; }
        spine.forEach((r, i) => turn(r, Y, angles[i] - (i === 0 ? sum * 0.42 : 0), Z, dyn.lift[i] + (i === 0 ? hoverPitch(clock, sp) - up * 0.42 : 0)));
        const root = spine[0], al = -sum * 0.42, be = -up * 0.42;
        if (root) { if (Math.abs(dyn.roll) > 1e-3) root.bone.quaternion.premultiply(q3.setFromAxisAngle(X, dyn.roll)); const xr = root.pos.x; root.bone.position.set(root.pos.x - xr * (1 - Math.cos(al) * Math.cos(be)), root.pos.y + xr * Math.sin(be), root.pos.z - xr * Math.sin(al)); }
        const s = 2 * dyn.surge; inner.position.x += s - surgeAt; surgeAt = s;
      } else spine.forEach((r, i) => turn(r, Y, angles[i], i === 0 ? Z : undefined, i === 0 ? hoverPitch(clock, sp) : 0));
    }
    if (!otariidSeal && !seaTurtle) {
      if (stiff) {
        // 굳은 날개 — 꼬리 박자에 맞춰 젓지 않는다. 펴 둔 채(상어는 조금 아래로) 오를 땐 앞쪽을 들고 내려갈 땐 숙이고, 돌 땐 안쪽 지느러미를 내려 몸을 기울인다.
        // 바닥에 앉은 상어(수염상어)는 지느러미를 모래에 짚는다. 다랑어 · 새치는 빨리 갈수록 몸 옆에 접어 붙이고, 급히 돌 땐 다시 편다
        const ground = Math.max(0, Math.min(1, sp.ground ?? 0)), shark = SHARKS.test(family);
        const turnNow = sp.turn ?? turnS, bank = Math.max(-0.38, Math.min(0.38, -turnS * 0.32));
        const attack = Math.max(-0.4, Math.min(0.4, pitchS * 0.9)) * (1 - ground);
        const fold = wave.pect === "fold" ? Math.max(0, Math.min(1, ((speed ?? 0.5) - 0.55) / 0.8)) * (1 - Math.min(1, Math.abs(turnNow) / 0.8)) * 0.9 : 0;
        const droop = (shark ? -0.1 : 0) - 0.22 * ground, jiggle = 0.018 * Math.sin(clock.beat - 2.2) * (sp.amp ?? 1);
        for (let s = 0; s < 2; s++) {
          const side = s ? 1 : -1, root = fins[s * 2], tip = fins[s * 2 + 1], ax = finAxes[s * 2], tx = finAxes[s * 2 + 1];
          if (root && ax) {
            root.bone.quaternion.copy(root.base).multiply(q.setFromAxisAngle(ax.x, side * (droop + jiggle) + bank)).multiply(q2.setFromAxisAngle(ax.z, attack)).multiply(q3.setFromAxisAngle(ax.y, side * fold));
          }
          // 끝은 뿌리를 조금 더 따라 휜다(굳은 날개라 조금만)
          if (tip && tx) tip.bone.quaternion.copy(tip.base).multiply(q.setFromAxisAngle(tx.x, side * 0.25 * (droop + jiggle) + 0.2 * bank));
        }
      } else fins.forEach((r, i) => turn(r, X, angles[6 + i]));
    }
    if (finData && body) {
      if (body.skeleton.boneMatrices !== finData) { finAt = finSlot(body.skeleton); finData = finAt >= 0 ? (body.skeleton.boneMatrices as Float32Array) : null; }
      if (finData) { finData[finAt] = clock.flutter; finData[finAt + 1] = flutterGain(clock, sp) * (RIBBON_FIN.test(family) ? 2.2 : RIGID.test(family) ? 1.8 : STIFF_FINS.test(family) ? 0.12 : 1); } // 몸이 단단한 종은 지느러미 막을 크게 떨어 나아간다 // 전기뱀장어 · 산갈치 · 갈치는 긴 지느러미 물결로 나간다
    }
    if (walkBase) {
      // 다른 곳(swapBody)이 자리를 다시 잡았으면 그 자리를 새 바탕으로
      if (inner.position.y !== walkY) walkBase.pos.copy(inner.position);
      const up = Math.max(0, Math.min(1, (pose as { upright?: number } | undefined)?.upright ?? 0)), k = dt > 0 ? 1 - Math.exp(-Math.min(dt, 0.25) / 0.45) : 1;
      uprightS += (up - uprightS) * k;
      const u = uprightS < 0.002 ? 0 : uprightS;
      // 걸음 — 실제 이동 빠르기(몸길이/초)에 비례해 박자를 쌓아 제자리걸음/미끄러짐을 없앤다. 멈추면 기울기도 0 으로 돌아온다
      if (dt > 0) spS += (Math.max(0, Math.min(1.5, speed ?? 0)) - spS) * (1 - Math.exp(-Math.min(dt, 0.25) / 0.25));
      // 펭귄은 예전 식 그대로(사용자가 고치라 한 건 갓파 · 유진뿐) — 고른 빠르기 · 매끄러운 문턱 · sin² 는 사람 몸에만
      const spNow = human ? spS : Math.max(0, speed ?? 0);
      if (human && !upright0 && dt > 0) { kickPh += dt * (2 + 5 * Math.min(1, spS / 0.5)) * (reducedMotion() ? 0.35 : 1); hairT += dt; }
      const walkAmp = u * (human ? sstep(0.03, 0.17, spNow) : Math.max(0, Math.min(1, (spNow - 0.03) / 0.14)));
      const cadence = Math.min(8.5, Math.max(1.2, spNow * (upright0 ? 11 : human ? 10 : 12)));
      if (hs) {
        // 이번 프레임에 간 거리(몸 앞 · 옆) · 돈 각 — 빠르기를 따로 받으면(시험 · 미리보기) 그 빠르기로 곧장 앞으로
        let go = Math.min(3, (speed ?? 0) * 2), aside = 0, om = 0;
        if (holder && dt > 0) {
          hsDir.set(1, 0, 0).applyQuaternion(holder.quaternion); const yaw = Math.atan2(-hsDir.z, hsDir.x), unit = Math.max(1e-6, body ? body.getWorldScale(scaleW).x : holder.scale.x);
          if (pose?.speed === undefined) { const n = Math.max(1e-6, Math.hypot(hsDir.x, hsDir.z)), cx = hsDir.x / n, cz = hsDir.z / n, mx = (holder.position.x - hsAt.x) / unit / dt, mz = (holder.position.z - hsAt.z) / unit / dt; if (hsYaw === hsYaw && Math.hypot(mx, mz) < 5) { go = mx * cx + mz * cz; aside = mz * cx - mx * cz; } else go = 0; }
          if (hsYaw === hsYaw) om = Math.atan2(Math.sin(yaw - hsYaw), Math.cos(yaw - hsYaw)) / dt; if (!(Math.abs(om) < 6)) om = 0;
          hsYaw = yaw; hsAt.copy(holder.position);
        }
        hs.step(Math.min(dt, 0.1), go, aside, om, u); stepPh = hs.stepPh;
      } else if (dt > 0) { if (human) stepPh += dt * walkAmp * cadence; else if (walkAmp > 0.02) stepPh += dt * cadence; }
      // 오르내림은 걸음마다 한 번 — |sin| 은 발이 닿는 순간 꺾여 sin² 로(같은 높이 · 매끄럽다)
      //   사람 몸은 디딘 발 쪽으로 무게를 싣는다(발을 축으로 — 아래 자리 맞춤), 높이는 발이 정한다(hs.pose)
      const lean = hs ? 0.035 * Math.cos(Math.PI * 2 * (hs.walk - 0.3)) * hs.w * u : Math.sin(stepPh) * (human ? 0.045 : 0.16) * walkAmp, bob = hs ? 0 : (human ? Math.sin(stepPh) ** 2 * 0.015 : Math.abs(Math.sin(stepPh)) * 0.018) * walkAmp;
      // 서 있는 몫 — 사람(갓파 · 유진)이 0.8초 가만히 서 있으면 동작을 한다. 걷기 시작하면 0.35초에 걸쳐 거둔다(그동안 동작 시계는 멈춘다)
      const still = human && u > 0.9 && spNow < 0.06;
      const actSeed = (pose as { actSeed?: number } | undefined)?.actSeed;
      if (human && dt > 0) { if (still) idleT += dt; idleW += ((still ? 1 : 0) - idleW) * (1 - Math.exp(-dt / (still ? 0.35 : 0.44))); if (!still && idleW < 0.01) { idleT = 0; phReady = false; } }
      // 서서 하는 동작 · 춤 마디 결정 — actSeed 가 있으면(실제 게임) 랜덤 비반복 스케줄러, 없으면(단위 테스트) 기존 결정적 순서
      danceE = 0; kLift = 0; danceLeg[0] = danceLeg[1] = danceLift[0] = danceLift[1] = danceArm[0] = danceArm[1] = 0; danceTwist = danceSway = danceLean = 0;
      horseE = 0; horseSpread = 0; horseAnkle[0] = horseAnkle[1] = 0; curE = 0;
      if (human && dt > 0) { napS += ((still ? Math.max(0, Math.min(1, pose?.sleep ?? 0)) : 0) - napS) * (1 - Math.exp(-Math.min(dt, 0.25) / 0.7)); if (napS < 0.001) napS = 0; }
      if (human && idleT > 0.8 && !reducedMotion()) {
        if (actSeed !== undefined) {
          if (!phReady) {
            if (actSeed !== rndSeed) { rndSeed = actSeed; rng = ((actSeed ^ 0x9e3779b9) >>> 0) || 1; }
            nextPhrase(idleT);
          }
          let guard = 0;
          while (idleT >= phStart + phActive + phGap && guard++ < 64) {
            if (actSeed !== rndSeed) { rndSeed = actSeed; rng = ((actSeed ^ 0x9e3779b9) >>> 0) || 1; }
            nextPhrase(phStart + phActive + phGap);
          }
          curAct = phAct; curF = Math.max(0, idleT - phStart); curA = phActive; curTempo = phTempo; curAmp = phAmp; curMir = phMir;
          const R = Math.min(0.8, curA * 0.22);
          const e0 = Math.max(0, Math.min(1, curF / R, (curA - curF) / R));
          curE = e0 * e0 * (3 - 2 * e0) * idleW;
        } else {
          const P = upright0 ? 6 : 5.5, A = upright0 ? 4.6 : 4.3, R = upright0 ? 0.8 : 0.7, cyc = (idleT - 0.8) / P, f = (cyc % 1) * P;
          curAct = pickAct(Math.floor(cyc)); curF = f; curA = A; curTempo = 1; curAmp = 1; curMir = 1;
          const e0 = Math.max(0, Math.min(1, f / R, (A - f) / R));
          curE = e0 * e0 * (3 - 2 * e0) * idleW;
        }
        const e = curE * u, mir = curMir, amp = curAmp;
        if (e > 0) {
          if (curAct === -2) {
            // 말춤 — 초당 2.2박(×curTempo). 다리를 어깨보다 넓게 벌리고 무릎을 굽혀 박마다 내려앉았다 튀어 오르고,
            //   두 박마다 디딤발을 바꿔 오른발 두 번 · 왼발 두 번 깡충. 디딘 발이 바닥에 붙어 있도록 발목 · 몸 높이를 정확히 보상한다
            horseE = danceE = e;
            horseB = curF * 2.2 * curTempo;
            const fr = horseB % 1, down = 0.5 + 0.5 * Math.cos(fr * Math.PI * 2), side = (Math.floor(horseB / 2) + (mir < 0 ? 1 : 0)) % 2, hop = Math.sin(fr * Math.PI) ** 2;
            dancePh = horseB * Math.PI;
            horseSpread = 0.13 * horseE;
            if (upright0) {
              for (let s = 0; s < 2; s++) {
                const k = (0.42 + 0.22 * down) * horseE, lift = (s === side ? 1 : 0) * hop * horseE;
                danceLift[s] = (k + 0.55 * lift) / 1.35; // 무릎(아래 유진 몫이 −1.35 × 이 값)
                danceLeg[s] = 0.5 * k + 0.42 * lift; // 허벅지 앞으로(+Z)
                horseAnkle[s] = 0.5 * k - 0.2 * lift; // 발바닥 나란히(든 발은 발끝을 조금 내린다)
              }
              const kMax = (0.42 + 0.22 * down) * horseE;
              kLift = -HORSE_DROP * (1 - Math.cos(kMax / 2)) * 2 + 0.012 * (1 - down) * horseE;
              const rein = (0.5 + 0.12 * down) * horseE, lassoW = sstep(3.8, 5.4, horseB), lh = mir > 0 ? 0 : 1;
              danceArm[lh] = rein * (1 - lassoW); danceArm[1 - lh] = rein;
            } else {
              for (let s = 0; s < 2; s++) danceLeg[s] = (s === side ? 0.34 * hop : 0.06 * down) * horseE;
              kLift = 0.032 * hop * horseE;
            }
            danceSway = 0.05 * Math.sin(horseB * Math.PI / 2) * mir * horseE * amp;
            danceTwist = 0.05 * Math.sin(horseB * Math.PI / 2) * mir * horseE * amp;
            danceLean = 0.06 * horseE;
          } else if (curAct === -1) {
            danceE = e;
            dancePh = curF * 2.2 * Math.PI * curTempo;
            const phM = dancePh * mir;
            for (let s = 0; s < 2; s++) { const v = Math.sin(phM + s * Math.PI), up = Math.max(0, v); danceLeg[s] = (0.42 * v + 0.38 * up * up) * danceE * amp; danceLift[s] = up * up * danceE * amp; }
            if (upright0) for (let s = 0; s < 2; s++) danceArm[s] = -DANCE_ARM * Math.sin(phM + s * Math.PI) * danceE * amp;
            danceTwist = DANCE_TWIST * Math.sin(phM) * danceE * amp; danceSway = DANCE_SWAY * Math.sin(phM) * danceE * amp;
            danceLean = (DANCE_LEAN + 0.05 * Math.abs(Math.cos(phM))) * danceE;
            kLift = 0.04 * Math.abs(Math.sin(phM)) * danceE;
          } else if (curAct === -3) {
            // 그루브 바운스 & 암 웨이브 — 발바닥을 모래에 붙인 채 리듬감 있는 무릎 바운스 · 골반 스웨이 · 상체 웨이브
            horseE = danceE = e;
            const ph = curF * 1.9 * Math.PI * curTempo, down = 0.5 + 0.5 * Math.cos(ph * 2);
            dancePh = ph;
            horseSpread = 0.1 * e;
            if (upright0) {
              const k = (0.26 + 0.2 * down) * e * amp;
              for (let s = 0; s < 2; s++) { danceLift[s] = k / 1.35; danceLeg[s] = 0.5 * k; horseAnkle[s] = 0.5 * k; }
              kLift = -HORSE_DROP * (1 - Math.cos(k / 2)) * 2;
              danceArm[0] = (0.2 + 0.28 * Math.sin(ph) * mir) * e;
              danceArm[1] = (0.2 - 0.28 * Math.sin(ph) * mir) * e;
            } else {
              for (let s = 0; s < 2; s++) danceLeg[s] = 0.16 * Math.sin(ph + s * Math.PI) * e * amp;
              kLift = 0.02 * (1 - down) * e;
            }
            danceSway = 0.1 * Math.sin(ph) * mir * e * amp;
            danceTwist = 0.22 * Math.sin(ph - 0.4) * mir * e * amp;
            danceLean = (0.05 + 0.04 * down) * e;
          } else if (curAct === -4) {
            // 케이팝 사이드스텝 & 번갈아 하늘 펌핑 — 한 발은 모래에 단단히 딛고 반대 발을 박자에 맞춰 톡톡, 양팔을 번갈아 하늘로 펌핑
            horseE = danceE = e;
            const b = curF * 2.1 * curTempo, fr = b % 1, down = 0.5 + 0.5 * Math.cos(fr * Math.PI * 2);
            const pop = Math.sin(fr * Math.PI) ** 2, side = (Math.floor(b) + (mir < 0 ? 1 : 0)) % 2;
            dancePh = b * Math.PI;
            horseSpread = (0.08 + 0.05 * pop) * e;
            if (upright0) {
              const kBase = (0.22 + 0.18 * down) * e * amp;
              for (let s = 0; s < 2; s++) {
                const lift = (s === side ? 0.34 : 0) * pop * e * amp;
                danceLift[s] = (kBase + lift) / 1.35;
                danceLeg[s] = 0.5 * kBase + 0.36 * lift;
                horseAnkle[s] = 0.5 * kBase - 0.16 * lift;
              }
              kLift = -HORSE_DROP * (1 - Math.cos(kBase / 2)) * 2;
              const wR = sstep(-0.85, 0.85, Math.sin(b * Math.PI * 0.5) * mir), wL = 1 - wR;
              danceArm[0] = (0.28 * (1 - wR) + 0.14 * wR) * e;
              danceArm[1] = (0.28 * (1 - wL) + 0.14 * wL) * e;
            } else {
              for (let s = 0; s < 2; s++) danceLeg[s] = (s === side ? 0.3 * pop : 0) * e * amp;
              kLift = 0.025 * pop * e;
            }
            danceTwist = 0.24 * Math.sin(dancePh) * mir * e * amp;
            danceSway = 0.085 * Math.sin(dancePh) * mir * e * amp;
            danceLean = 0.045 * e;
          } else if (curAct === -5) {
            // 신나는 트위스트 & 양손 치어 — 큰 허리 트위스트와 무릎 바운스, 두 팔을 높이 들어 좌우로 응원 스웨이
            horseE = danceE = e;
            const ph = curF * 2.0 * Math.PI * curTempo, down = 0.5 + 0.5 * Math.cos(ph * 2);
            dancePh = ph;
            horseSpread = 0.09 * e;
            if (upright0) {
              const k = (0.26 + 0.2 * down) * e * amp;
              for (let s = 0; s < 2; s++) { danceLift[s] = k / 1.35; danceLeg[s] = 0.5 * k; horseAnkle[s] = 0.5 * k; }
              kLift = -HORSE_DROP * (1 - Math.cos(k / 2)) * 2 + 0.014 * (1 - down) * e;
              danceArm[0] = 0.22 * Math.sin(ph) * mir * e;
              danceArm[1] = -0.22 * Math.sin(ph) * mir * e;
            } else {
              const hop = Math.max(0, Math.sin(ph * 2));
              for (let s = 0; s < 2; s++) danceLeg[s] = 0.18 * Math.sin(ph + s * Math.PI) * e * amp;
              kLift = 0.036 * hop * hop * e;
            }
            danceTwist = 0.34 * Math.sin(ph) * mir * e * amp;
            danceSway = 0.08 * Math.cos(ph) * mir * e * amp;
            danceLean = 0.03 * e;
          }
        }
      }
      // 졸리면 춤 · 몸짓을 거둔다
      if (napS > 0) { const q = Math.max(0, 1 - napS * 1.6); danceE *= q; curE *= q; horseE *= q; horseSpread *= q; kLift *= q; danceTwist *= q; danceSway *= q; danceLean *= q; for (let s = 0; s < 2; s++) { danceLeg[s] *= q; danceLift[s] *= q; danceArm[s] *= q; horseAnkle[s] *= q; } }
      // 자유형(2026-11-26 [사용자: "사람이 자유영 하느 느낌으로 수영하는 모션도 취해야해"]) — 물고기 몸 물결 · 지느러미 젓기를 거두고
      //   팔을 번갈아 크게 돈다(옆 축 Z): 몸 옆(-X) → 물 밖으로 등 위(+Y)를 넘어 → 머리 앞(+X)으로 뻗고 → 배 밑(-Y)으로 당겨 → 다시 몸 옆. 넘기는 동안은 팔꿈치를 굽힌다.
      //   발은 빠르게 번갈아 차고(박자의 3배), 당기는 쪽으로 몸이 구르고(몸 축 X), 두 번 젓는 데 한 번 고개를 돌려 숨 쉰다. 땅 위(upright)로 갈수록 걷기로 넘어간다
      let roll = 0;
      if (swimmer) {
        for (const r of [...spine, ...fins, ...legs]) if (r) r.bone.quaternion.copy(r.base);
        const w = 1 - u, rate = 2.3 + 2.2 * Math.min(1, spS / 0.5), rm = reducedMotion() ? 0.35 : 1, TAU2 = Math.PI * 2;
        // 느리면(몸길이 0.06 ~ 0.18/초 아래) 젓지 않고 떠서 손을 젓는다(선헤엄) — 빠르기 몫은 0.5초로 고른다
        if (dt > 0) glideS += ((1 - sstep(0.06, 0.18, spS)) * w - glideS) * (1 - Math.exp(-dt / 0.5));
        if (w < 0.8 || glideS > 0.62) stroking = false; else if (glideS < 0.38) stroking = true; // 0.38 ~ 0.62 사이에선 하던 대로(젓기 ↔ 선헤엄이 들락날락하지 않게)
        if (dt > 0) {
          crawlPh += dt * rate * rm;
          for (let s = 0; s < 2; s++) {
            const o = 1 - s, oth = ((armPh[o] % TAU2) + TAU2) % TAU2;
            if (parked[s]) {
              // 쉬는 팔은 몸 옆(한 바퀴의 끝)에 있다 — 젓기 시작하면 오른팔부터, 왼팔은 오른팔이 반 바퀴 돈 뒤에(두 팔이 늘 반 바퀴 어긋난다)
              if (stroking && (s === 0 || (!parked[0] && oth >= Math.PI))) { parked[s] = false; if (s === 1) armPh[1] = armPh[0] - Math.PI; }
              continue;
            }
            const before = armPh[s];
            armPh[s] += dt * rate * rm * (stroking ? 1 : 1.8);
            // 젓기를 멈추면 지금 바퀴를 끝까지 돌려(몸 옆) 내려놓는다
            if (!stroking && Math.floor(armPh[s] / TAU2) > Math.floor(before / TAU2)) { armPh[s] = Math.floor(armPh[s] / TAU2) * TAU2; parked[s] = true; }
          }
          if (stroking && !parked[0] && !parked[1]) { const want = armPh[0] + Math.PI, d = Math.atan2(Math.sin(want - armPh[1]), Math.cos(want - armPh[1])); armPh[1] += d * (1 - Math.exp(-dt / 0.6)); }
          kickPh += dt * (stroking ? rate * 3 : 2.4) * rm;
          strokeW += ((parked[0] || parked[1] ? 0 : 1) - strokeW) * (1 - Math.exp(-dt / 0.4));
        }
        if (w > 0 || !parked[0] || !parked[1]) {
          const scull = glideS;
          for (let s = 0; s < 2; s++) {
            const ph = armPh[s], arm = fins[s * 2], fore = fins[s * 2 + 1], side = s ? -1 : 1, rec = Math.max(0, Math.sin(ph)) ** 2;
            // 팔 — 몸 옆 → 등 위로 넘겨 → 머리 앞 → 배 밑으로 당긴다(한 바퀴 그대로 — 물/뭍 몫으로 섞지 않는다). 선헤엄은 팔을 옆으로 벌려 앞뒤로 젓는다
            if (arm) arm.bone.quaternion.multiply(qa.setFromAxisAngle(Z, -(((ph % TAU2) + TAU2) % TAU2))).multiply(qb.setFromAxisAngle(Y, side * (0.24 * rec * w + scull * (0.55 + 0.22 * Math.sin(crawlPh * 0.9 + s * Math.PI)))));
            if (arm && scull > 0) arm.bone.quaternion.multiply(qa.setFromAxisAngle(Z, scull * 0.35 * Math.sin(crawlPh * 0.9 + s * 0.6)));
            if (fore) fore.bone.quaternion.multiply(qa.setFromAxisAngle(Z, (0.92 * rec ** 0.7 + 0.5 * scull) * w));
          }
          // 다리 — 저을 땐 빠르게 번갈아 차고, 떠 있을 땐 천천히 크게(개구리처럼 아니라 느린 발차기)
          for (let s = 0; s < 2; s++) { const r = legs[s]; if (r) r.bone.quaternion.multiply(qa.setFromAxisAngle(Z, (0.26 * (1 - scull) + 0.2 * scull) * Math.sin(kickPh + s * Math.PI) * w)); }
          roll = 0.5 * Math.sin(armPh[0] + Math.PI / 2) * w * (1 - scull) * strokeW;
          // 숨쉬기 — 두 번 젓는 데 한 번 고개를 돌린다(젓는 동안만)
          if (spine[0]) spine[0].bone.quaternion.multiply(qa.setFromAxisAngle(X, 0.75 * Math.max(0, Math.sin(armPh[0] / 2)) ** 6 * w * (1 - scull) * strokeW));
        }
      }
      if (u > 0) {
        for (const r of [...spine, ...fins]) if (r && !(swimmer && (r === fins[0] || r === fins[2]))) r.bone.quaternion.slerp(r.base, u);
        const tilt = (upright0 ? 0 : human ? -1.45 * (1 - napS) + 0.06 * napS : -1.15) * u; // 갓파는 고개를 들어 앞을 본다(펭귄은 부리를 조금 숙인다)
        if (spine[0] && spine[1]) { spine[0].bone.quaternion.multiply(qa.setFromAxisAngle(Z, tilt)); spine[1].bone.quaternion.premultiply(qb.setFromAxisAngle(Z, -tilt)); }
        // 날개 — 몸 옆에 조금 벌려 들고 걸음마다 살짝 흔든다(좌우 반대 — 균형 잡기)
        if (human) {
          // 사람처럼 — 팔은 내려 다리와 반대로 앞뒤로 흔들고(왼팔 ↔ 오른다리), 다리는 곧게 내려 번갈아 내딛는다. 앞뒤 흔들기는 옆 축(Z) — 서 있을 때 배(모델 -Y)가 앞이다
          const sw = Math.sin(stepPh) * walkAmp;
          if (spine[1] && upright0) spine[1].bone.quaternion.multiply(qa.setFromAxisAngle(X, -0.055 * sw));
          for (let s = 0; s < 2; s++) { const r = fins[s * 2], h = hang[s]; if (r && (h || upright0)) r.bone.quaternion.multiply(qa.identity().slerp(h ?? qa, u)).multiply(qb.setFromAxisAngle(Z, (s ? -1 : 1) * 0.42 * sw + danceArm[s])); }
          for (let s = 0; s < 2; s++) { const r = legs[s]; if (r) { if (!upright0) r.bone.quaternion.copy(r.base); /* 유진은 위에서 바탕 + 발차기(물 몫)로 이미 맞췄다 — 덮으면 물에서 나오는 순간 발차기가 툭 사라진다 */ r.bone.quaternion.multiply(qa.identity().slerp(s ? legHangR : legHang, u)).multiply(qb.setFromAxisAngle(Z, (hs ? 0 : (s ? 1 : -1) * 0.5 * sw) + danceLeg[s] + kappaKick(s) * (1 - u))); if (horseSpread) r.bone.quaternion.premultiply(qa.setFromAxisAngle(Y, (s ? -1 : 1) * horseSpread)); } }
          if (!upright0) kappaIdle(u * (1 - napS));
          if (!upright0 && napS > 0) kappaNap(napS * u);
        } else {
          for (let s = 0; s < 2; s++) { const r = fins[s * 2]; if (r) r.bone.quaternion.multiply(qa.setFromAxisAngle(X, (s ? 1 : -1) * (0.3 * u + 0.12 * Math.sin(stepPh) * walkAmp))); }
          // 펭귄 두 발 관절(leg_L · leg_R) — 서 있을 때 두 발을 번갈아 아장아장 내딛는다
          for (let s = 0; s < 2; s++) { const r = legs[s]; if (r) r.bone.quaternion.copy(r.base).multiply(qa.setFromAxisAngle(Z, (s ? 1 : -1) * 0.36 * Math.sin(stepPh) * walkAmp)); }
        }
      }
      if (human && !upright0 && u === 0) for (let s = 0; s < 2; s++) { const r = legs[s]; if (r) r.bone.quaternion.copy(r.base).multiply(qa.setFromAxisAngle(Z, kappaKick(s))); }
      if (yj) {
        for (const r of yjAll) r.bone.quaternion.copy(r.base);
        const w = 1 - u, wa = sstep(0.03, 0.2, spS), wk = wa * wa; // 무릎 · 발목은 걷기 시작할 때 더 천천히(내딛던 다리가 처음부터 굽어 있어 한 번에 꺾였다)
        if (dt > 0) hairT += dt * (reducedMotion() ? 0.35 : 1);
        let curl = 0.24 * u + 0.04 * w, tilt = 0, yaw = 0;
        const danceElb = [0, 0], arm = [0, 0], elbow = [0, 0], wrist = [0, 0];
        // 서 있을 때 — 5종 춤(-1~-5)과 5종 포즈(0~4). 동작 사이엔 숨 쉬듯 어깨가 오르내리고 고개가 조금 움직인다
        if (curE > 0 && !reducedMotion()) {
          const act = curAct, f = curF, e = curE, mir = curMir, amp = curAmp;
          if (act === -2) {
            // 말춤 팔 — 앞 절반은 두 손목을 가슴 앞에서 엇갈려 고삐를 쥐고 박마다 위아래로 튕긴다. 뒤 절반은 한 손을 머리 위로 올려 올가미를 돌린다
            const down = 0.5 + 0.5 * Math.cos((horseB % 1) * Math.PI * 2), lasso = sstep(3.8, 5.4, horseB) * e;
            const lh = mir > 0 ? 0 : 1, rh = 1 - lh, sdL = lh ? -1 : 1, sdR = -sdL;
            arm[lh] = sdL * (-0.28 * e * (1 - lasso) + 2.35 * lasso);
            arm[rh] = sdR * (-0.28 * e);
            danceElb[lh] = 1.2 * e * (1 - 0.75 * lasso);
            danceElb[rh] = 1.2 * e;
            elbow[lh] = sdL * (-1.1 * e * (1 - lasso) + (0.35 + 0.3 * Math.sin(horseB * Math.PI * 2)) * lasso);
            elbow[rh] = sdR * (-1.1 * e);
            wrist[lh] = sdL * (0.3 * e * (1 - lasso) + 0.5 * Math.sin(horseB * Math.PI * 2 + 1) * lasso);
            wrist[rh] = sdR * (0.3 * e);
            curl += 0.7 * e; tilt = 0.1 * down * e + 0.04 * e; yaw = 0.1 * mir * Math.sin(horseB * Math.PI / 2) * e;
          } else if (act === -1) {
            danceElb[0] = danceElb[1] = 1.4 * e; wrist[0] = 0.25 * e; wrist[1] = -0.25 * e;
            curl += 0.6 * e; tilt = 0.09 * e * Math.sin(dancePh * 2); yaw = 0.12 * mir * e * Math.sin(dancePh);
          } else if (act === -3) {
            // 그루브 바운스 & 암 웨이브 — 어깨에서 팔꿈치 · 손목으로 물결이 흐르는 리듬 웨이브
            const ph = dancePh, wv = Math.sin(ph) * mir, wvE = Math.sin(ph - 0.9) * mir;
            arm[0] = (1.35 + 0.55 * wv) * e * amp; arm[1] = -(1.35 - 0.55 * wv) * e * amp;
            danceElb[0] = (0.55 + 0.3 * Math.cos(ph)) * e; danceElb[1] = (0.55 - 0.3 * Math.cos(ph)) * e;
            elbow[0] = (0.5 + 0.45 * wvE) * e; elbow[1] = -(0.5 - 0.45 * wvE) * e;
            wrist[0] = 0.35 * Math.sin(ph - 1.4) * e; wrist[1] = -0.35 * Math.sin(ph - 1.4) * e;
            curl -= 0.12 * e; yaw = 0.2 * wv * e; tilt = 0.08 * Math.cos(ph * 2) * e;
          } else if (act === -4) {
            // 케이팝 사이드스텝 & 번갈아 하늘 펌핑 — 한 팔은 하늘로 펀치 펌핑, 반대 손은 허리 곁에서 리듬
            const b = f * 2.1 * curTempo, beat = 0.5 + 0.5 * Math.cos((b % 1) * Math.PI * 2);
            const wR = sstep(-0.85, 0.85, Math.sin(b * Math.PI * 0.5) * mir), wL = 1 - wR;
            arm[0] = (0.5 + (1.85 + 0.28 * beat) * wR) * e * amp;
            arm[1] = -(0.5 + (1.85 + 0.28 * beat) * wL) * e * amp;
            danceElb[0] = (1.3 * (1 - wR) + 0.42 * wR) * e;
            danceElb[1] = (1.3 * (1 - wL) + 0.42 * wL) * e;
            elbow[0] = (-0.65 * (1 - wR) + 0.25 * wR) * e;
            elbow[1] = (0.65 * (1 - wL) - 0.25 * wL) * e;
            wrist[0] = (0.25 * wR - 0.15 * (1 - wR)) * e;
            wrist[1] = (-0.25 * wL + 0.15 * (1 - wL)) * e;
            curl += 0.45 * e; yaw = 0.22 * (wR - wL) * e; tilt = -0.07 * beat * e;
          } else if (act === -5) {
            // 신나는 트위스트 & 양손 치어 — 두 팔을 높게 V 자로 흔들며 환호
            const ph = dancePh, sw = Math.sin(ph) * mir;
            arm[0] = (2.15 + 0.35 * sw) * e * amp; arm[1] = -(2.15 - 0.35 * sw) * e * amp;
            danceElb[0] = danceElb[1] = 0.35 * e;
            elbow[0] = (0.38 + 0.32 * Math.sin(ph * 2 + 0.5)) * e;
            elbow[1] = -(0.38 - 0.32 * Math.sin(ph * 2 + 0.5)) * e;
            wrist[0] = 0.3 * Math.sin(ph * 2) * e; wrist[1] = -0.3 * Math.sin(ph * 2) * e;
            curl -= 0.18 * e; tilt = (-0.1 + 0.07 * Math.sin(ph * 2)) * e; yaw = 0.24 * sw * e;
          } else if (act === 0) {
            yaw = 0.62 * mir * amp * Math.sin((f / curA) * Math.PI * 2) * e; tilt = 0.08 * e;
          } else if (act === 1) {
            arm[0] = 2.22 * e; arm[1] = -2.22 * e; elbow[0] = 1.55 * e; elbow[1] = -1.55 * e;
            wrist[0] = 0.22 * e; wrist[1] = -0.22 * e; curl += 0.35 * e; tilt = 0.14 * e; yaw = 0.08 * mir * Math.sin(f * 1.8) * e;
          } else if (act === 2) {
            const s = mir > 0 ? 0 : 1, sd = s ? -1 : 1, wv = Math.sin(f * 7 * curTempo);
            arm[s] = sd * 2.5 * e; elbow[s] = sd * (0.55 + 0.45 * wv) * e; wrist[s] = sd * 0.3 * Math.sin(f * 7 * curTempo + 1) * e;
            curl -= 0.2 * e; yaw = sd * 0.18 * e;
          } else if (act === 3) {
            const hold = Math.sin(Math.min(1, f / (curA * 0.5)) * Math.PI / 2);
            arm[0] = 2.85 * e * hold * amp; arm[1] = -2.85 * e * hold * amp; elbow[0] = 0.25 * e; elbow[1] = -0.25 * e;
            wrist[0] = -0.3 * e; wrist[1] = 0.3 * e; curl -= 0.25 * e; tilt = -0.16 * e * hold;
          } else {
            arm[1] = -0.35 * e; elbow[1] = -1.25 * e; curl += 0.15 * e;
            tilt = 0.32 * e; yaw = -0.3 * e + 0.08 * Math.sin(f * 2.2 * curTempo) * e;
          }
        }
        const breath = idleW * Math.sin(hairT * 1.6);
        tilt += 0.025 * breath; yaw += 0.04 * idleW * Math.sin(hairT * 0.37);
        // 선잠 — 고개가 스르르 떨어졌다가 흠칫 들린다
        let nodF = 0; if (napS > 0) { const nd = (hairT / 3.7) % 1; nodF = napS * (0.16 + 0.42 * (sstep(0, 0.76, nd) - sstep(0.76, 0.86, nd))); tilt += 0.07 * napS; yaw += napS * 0.1 * Math.sin(hairT * 0.21); curl += 0.12 * napS; }
        for (let s = 0; s < 2; s++) {
          const fwd = s ? Math.cos(stepPh) : -Math.cos(stepPh); // fwd > 0: 그 다리를 앞으로 내딛는 중
          // 다리 — 걸을 땐 내딛는 다리의 무릎을 굽히고 발끝을 든다. 자유형에선 무릎을 살짝 굽혀 차고 발끝을 편다
          yj.knee[s]?.bone.quaternion.multiply(qa.setFromAxisAngle(Z, -(hs ? 0.05 * (1 - hs.w) : 0.05 + 0.75 * pos0(fwd) * wk) * u - 1.35 * danceLift[s] - 0.35 * pos0(Math.sin(kickPh + s * Math.PI)) * w));
          yj.ankle[s]?.bone.quaternion.multiply(qa.setFromAxisAngle(Z, (hs ? 0 : 0.32 * pos0(fwd) * wk * u) - (horseE > 0 ? -horseAnkle[s] : 0.35 * danceLift[s]) - 0.9 * w));
          // 팔 — 걸을 땐 팔꿈치를 조금 굽히고, 서서 하는 동작은 어깨를 옆으로 든다. 자유형에선 당길 때 손목을 젖힌다
          const side = s ? -1 : 1, rt = fins[s * 2], tp = fins[s * 2 + 1];
          if (rt && arm[s]) rt.bone.quaternion.multiply(qa.setFromAxisAngle(Y, arm[s]));
          if (tp) tp.bone.quaternion.multiply(qa.setFromAxisAngle(Z, (0.2 + 0.2 * pos0(-fwd) * wa) * u * Math.max(0, 1 - Math.abs(arm[s]) / 2.5) + danceElb[s])).multiply(qb.setFromAxisAngle(Y, elbow[s]));
          yj.wrist[s]?.bone.quaternion.multiply(qa.setFromAxisAngle(Y, wrist[s])).multiply(qb.setFromAxisAngle(Z, 0.3 * pos0(-Math.sin(armPh[s])) * w));
          // 손가락 — 마디마다 손바닥 쪽으로(엄지는 덜) 굽힌다
          yj.fing[s].forEach((fg, fi) => fg.forEach((r, k) => r?.bone.quaternion.multiply(qa.setFromAxisAngle(Y, -side * curl * (fi ? 1 : 0.5) * (k ? 1.15 : 0.7)))));
        }
        if (yj.head) yj.head.bone.quaternion.multiply(qa.setFromAxisAngle(X, yaw)).multiply(qb.setFromAxisAngle(Y, tilt)); if (nodF && yj.head) yj.head.bone.quaternion.multiply(qa.setFromAxisAngle(Z, -nodF));
        // 긴 머리 — 마디마다 늦게 따라오는 물결. 걸을 땐 뒤로 날리고, 춤출 땐 박자에 맞춰 찰랑, 헤엄칠 땐 물살에 펄럭인다
        yj.hair.forEach((ch, h) => ch.forEach((r, k) => {
          if (!r) return;
          const side = 0.03 * Math.sin(hairT * 1.3 - k * 0.6 + h * 0.25) + 0.05 * w * Math.sin(hairT * 4.2 - k * 0.9 + h * 0.4) + 0.04 * danceE * Math.sin(dancePh - k * 0.65);
          const back = -0.045 * wa * u + 0.03 * wa * u * Math.sin(stepPh * 2 - k * 0.7) + 0.02 * Math.sin(hairT * 0.9 - k * 0.5 + h * 0.3) + 0.035 * danceE * Math.sin(dancePh * 2 - k * 0.7);
          r.bone.quaternion.multiply(qa.setFromAxisAngle(Z, back)).multiply(qb.setFromAxisAngle(Y, side));
        }));
        // 가방 — 걸음마다 앞뒤로 흔들리고, 물속에선 천천히 뜬다
        yj.bag?.bone.quaternion.multiply(qa.setFromAxisAngle(Z, 0.18 * Math.sin(stepPh - 0.6) * wa * u + 0.05 * Math.sin(hairT * 1.1) - 0.22 * w));
      }
      // 발 디딤을 마지막에 얹는다 — 디딘 발이 닿을 만큼 몸을 내린다
      const sink = hs ? hs.pose(u) * inner.scale.x : 0;
      inner.quaternion.copy(walkBase.q).premultiply(qa.setFromAxisAngle(X, lean)).multiply(qb.setFromAxisAngle(Z, u * Math.PI / 2 * (upright0 ? 1 : 1 - napS)));
      if (roll) inner.quaternion.multiply(qa.setFromAxisAngle(X, roll));
      if (danceE > 0) inner.quaternion.multiply(qa.setFromAxisAngle(X, danceTwist)).multiply(qb.setFromAxisAngle(Y, danceSway)).multiply(qa.setFromAxisAngle(Z, danceLean));
      inner.position.set(walkBase.pos.x + nod.y * u, walkBase.pos.y + (walkBase.lift + bob + (human ? kLift : 0)) * u - sink, walkBase.pos.z + (hs ? hs.soleDepth * inner.scale.x * Math.sin(lean) : 0));
      if (napS > 0 && !upright0) { const z = napS * u; inner.position.x += (walkBase.pos.x - inner.position.x) * z; inner.position.y += (crouchY - inner.position.y) * z; }
      walkY = inner.position.y;
    }
    if (lure) lure.scale.setScalar((lure.userData.base as number) * (1 + 0.12 * Math.sin(clock.bob * 3.1)));
  };
}

/* ── 물풀 흔들림(2026-11-12) ────────────────────────────────────────────────────
 * 코드로 지은 물풀은 줄기 묶음이 흔들렸는데(decor.ts tree, 0.07 rad), 물풀 여섯 종(바나 · 아누비아스 · 발리스네리아 · 로탈라 · 켈프 · 수련)이
 * 전부 GLB 로 갈아 끼워지면서 decorMotion 이 풍차 · 뚜껑만 돌려 수조의 풀이 모두 얼어 있었다.
 * 정점 셰이더에서 휜다 — 바닥은 그대로, 위로 갈수록 제곱으로 더 휘고(뿌리 박힌 풀처럼), 물결이 줄기를 타고 올라간다.
 *  - 행렬을 안 바꾼다: 노드를 돌리면(userData.moving) 수조의 묶음 그리기(scene.ts batches)가 '움직인다'가 되어 매 프레임 행렬을 다시 올린다.
 *    시계는 WATER_LIGHT.aquaTime(수조 · 상점 미리보기가 프레임마다 맞춘다) 하나 — 묶음이든 따로든 같은 식이다.
 *  - 한 그루마다 박자가 다르다: 박자는 그 그루 뿌리(GLB 원점)의 월드 xz 에서 — 묶음은 modelMatrix 가 단위 · instanceMatrix 가 원본 matrixWorld 라
 *    (modelMatrix*instanceMatrix)[원점] 이 곧 그 그루 자리다. 따로 그릴 땐 instanceMatrix 가 없다(#ifdef). 그루 안의 줄기 · 꽃은 같은 원점이라 같이 흔들린다.
 *  - 재질 · 형상은 같은 key 끼리 나눠 쓴다(glbShared) — 재질 uniform 으로 그루마다 값을 못 준다. 그래서 정점마다 값(aquaSway)을 형상에 한 번 굽는다:
 *    x = 휘는 폭(그 메시 '원본 정점 단위' — 압축본 위치는 int16 이고 노드 배율이 아주 작다), y = 0~1 높이(물결이 타고 오르는 몫),
 *    aquaRoot = 그 메시 좌표로 본 GLB 원점(뿌리). 수련의 꽃(static_ornament)도 줄기와 같은 재질이라 같은 식으로 굽는다 — 줄기 끝과 함께 움직인다.
 *  - 노드에 회전이 있는 GLB 는 굽지 않는다(로컬 x · z 가 GLB 의 x · z 라고 가정한다 — 지금 파일은 전부 회전 없음). */
const SWAY_KEY = "aqua-sway-v1";
/** 끝이 그루 높이의 몇 배만큼 휘나 — 코드 물풀의 0.07 rad 통째 돌림과 끝 이동이 비슷하게 */
export const SWAY_TIP = 0.085;
/** 줄기 노드(GLB 이름) — 이것이 있는 장식만 물풀로 친다 */
const isStem = (o: T.Object3D) => /^moving_stem/.test(o.name);
/** 정점 셰이더 몇 줄(ASCII) — begin_vertex 뒤에 넣어 물속 빛(waterLit vAquaWorld)도 휜 자리를 따른다 */
export const SWAY_VERTEX = `#include <begin_vertex>
  {
    vec4 aquaO = vec4( aquaRoot, 1.0 );
    #ifdef USE_INSTANCING
    aquaO = instanceMatrix * aquaO;
    #endif
    aquaO = modelMatrix * aquaO;
    float aquaPh = dot( aquaO.xz, vec2( 1.9, 1.3 ) );
    transformed.x += aquaSway.x * sin( aquaTime * 0.8 + aquaPh - aquaSway.y * 1.1 );
    transformed.z += aquaSway.x * 0.55 * sin( aquaTime * 0.57 + aquaPh * 1.3 + 2.0 - aquaSway.y * 0.9 );
  }`;
/** CPU 에서 같은 식 — 시험용. 뿌리 월드 xz(ox, oz) · 높이 u(0~1) · 폭 w 일 때 (x, z) 변위 */
export function swayOffset(w: number, u: number, ox: number, oz: number, time: number): [number, number] {
  const ph = ox * 1.9 + oz * 1.3;
  return [w * Math.sin(time * 0.8 + ph - u * 1.1), w * 0.55 * Math.sin(time * 0.57 + ph * 1.3 + 2 - u * 0.9)];
}
function patchSwayMaterial(material: T.Material) {
  if (!(material instanceof T.MeshStandardMaterial) || material.userData.aquaSway) return;
  material.userData.aquaSway = true;
  const previous = material.onBeforeCompile, previousKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.aquaTime = WATER_LIGHT.aquaTime;
    // aquaTime 은 정점 셰이더에만 선언한다 — 조각 셰이더엔 물속 빛(waterLit)이 이미 선언했다(같은 이름 · 같은 형이면 두 단계가 나눠 쓴다)
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 aquaSway;\nattribute vec3 aquaRoot;\nuniform float aquaTime;")
      .replace("#include <begin_vertex>", SWAY_VERTEX);
  };
  material.customProgramCacheKey = () => `${previousKey.call(material)}|${SWAY_KEY}`;
  material.needsUpdate = true;
}
/** 장식 원본 한 번(복제본이 나눠 쓴다) — 줄기가 있는 GLB(물풀)의 모든 메시에 흔들림 값을 굽고 재질에 흔들림을 단다. 물풀이 아니면 아무것도 안 한다 */
export function prepareDecorSource(scene: T.Object3D): boolean {
  let plant = false;
  scene.traverse((o) => { if (isStem(o)) plant = true; });
  if (!plant) return false;
  scene.updateMatrixWorld(true);
  const toRoot = new T.Matrix4().copy(scene.matrixWorld).invert(), rel = new T.Matrix4(), inv = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(), at = new T.Vector3();
  const meshes: T.Mesh[] = [];
  let minY = Infinity, maxY = -Infinity;
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh) return;
    rel.multiplyMatrices(toRoot, o.matrixWorld); rel.decompose(at, q, sc);
    // 회전이 있거나 배율이 고르지 않으면 로컬 x · z 가 GLB 의 x · z 가 아니다 — 굽지 않는다(그 메시만 그대로)
    if (Math.abs(q.w) < 0.9999 || Math.abs(sc.x - sc.y) > 1e-6 * Math.abs(sc.x) || Math.abs(sc.x - sc.z) > 1e-6 * Math.abs(sc.x)) return;
    meshes.push(o);
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(rel); if (v.y < minY) minY = v.y; if (v.y > maxY) maxY = v.y; }
  });
  const H = maxY - minY;
  if (!(H > 0) || !meshes.length) return false;
  for (const o of meshes) {
    const g = o.geometry;
    if (g.userData.aquaSway) continue; // 한 형상을 두 노드가 쓰면 처음 것으로
    rel.multiplyMatrices(toRoot, o.matrixWorld); inv.copy(rel).invert(); rel.decompose(at, q, sc);
    const pos = g.attributes.position, n = pos.count, s = sc.x;
    const sway = new Float32Array(n * 2), root = new Float32Array(n * 3);
    v.set(0, 0, 0).applyMatrix4(inv); // 그 메시 좌표로 본 GLB 원점(뿌리)
    for (let i = 0; i < n; i++) {
      const u = Math.max(0, Math.min(1, (at.y + pos.getY(i) * s - minY) / H));
      sway[i * 2] = (SWAY_TIP * H * u * u) / s; sway[i * 2 + 1] = u;
      root[i * 3] = v.x; root[i * 3 + 1] = v.y; root[i * 3 + 2] = v.z;
    }
    g.setAttribute("aquaSway", new T.BufferAttribute(sway, 2));
    g.setAttribute("aquaRoot", new T.BufferAttribute(root, 3));
    g.userData.aquaSway = true;
  }
  // 재질은 굽은 메시가 쓰는 것만 — 값이 없는 메시가 흔들림 재질을 쓰면 안 된다(빈 속성은 기기마다 아무 값이나 읽는다)
  const swayMats = new Set<T.Material>(), plainMats = new Set<T.Material>();
  scene.traverse((o) => { if (o instanceof T.Mesh) for (const m of materialsOf(o)) (o.geometry.userData.aquaSway ? swayMats : plainMats).add(m); });
  for (const m of swayMats) if (!plainMats.has(m)) patchSwayMaterial(m);
  return true;
}

/** 흔들림 변위의 최대 길이 ÷ aquaSway.x — x 는 폭 그대로, z 는 .55 배라 둘이 같이 가장 클 때 √(1 + .55²) */
export const SWAY_REACH = Math.hypot(1, 0.55);
/** 장식 원본 한 번 — 메시마다 화면 밖 빼기(frustum culling)에 쓸 경계 구를 잰다(instance 가 켠다).
 *  ① 형상의 경계 구는 메시 자기 좌표라, 노드 행렬(풍차 날개가 도는 것까지)은 three 가 그릴 때 matrixWorld 로 옮긴다 — 장식은 뼈가 없어 그대로 맞는다.
 *  ② 물풀은 셰이더가 정점을 옆으로 민다(SWAY_VERTEX — 노드 행렬 앞, 메시의 원본 정점 단위) → 구를 그 최대 변위만큼 넓힌다. 같은 단위라 그대로 더하면 된다.
 *  ③ 구만 넓힌다 — 경계 상자는 그대로(swapBody · seatDecor · 장애물이 상자로 크기와 바닥을 잰다).
 *  ⚠ 형상의 구를 null 로 되돌리면 three 가 넓히지 않은 구를 다시 잰다 — 흔들리는 풀 끝이 화면 가장자리에서 잘린다. 묶음(InstancedMesh)도 이 구를 쓴다 */
export function prepareDecorBounds(scene: T.Object3D) {
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh) return;
    const g = o.geometry;
    if (!g.userData.aquaBounds) {
      g.computeBoundingSphere();
      const sway = g.attributes.aquaSway;
      if (sway && g.boundingSphere) {
        let reach = 0;
        for (let i = 0; i < sway.count; i++) reach = Math.max(reach, Math.abs(sway.getX(i)));
        g.boundingSphere.radius += reach * SWAY_REACH * 1.02; // 2% 여유 — GPU 의 sin · 반정밀 계산 차이 몫(넓히지 않으면 물풀 끝이 구를 18% 넘는다 — decor-cull.test)
      }
      g.userData.aquaBounds = true;
    }
    if (g.boundingSphere && Number.isFinite(g.boundingSphere.radius)) o.userData.aquaCull = true;
  });
}

/** 움직이는 부품 — 풍차 날개는 돌고, 뚜껑은 살짝 여닫힌다(물풀은 셰이더가 흔든다 — prepareDecorSource) */
export function decorMotion(inner: T.Group): (time: number) => void {
  const blades = inner.getObjectByName("moving_windmill_blades");
  // 먹이 조개(feeder_3)의 뚜껑도 — GLB 이름이 moving_feeder_clam_lid 라 예전 목록에서 빠져 멈춰 있었다
  const lids = [inner.getObjectByName("moving_treasure_lid"), inner.getObjectByName("moving_clam_lid"), inner.getObjectByName("moving_feeder_clam_lid")].filter((o): o is T.Object3D => !!o);
  const lidBase = lids.map((o) => o.rotation.x);
  // 움직이는 노드 표시 — 수조가 묶어 그릴 때 이 밑만 매 프레임 행렬을 올린다
  for (const o of [blades, ...lids]) if (o) o.userData.moving = true;
  return (time) => {
    if (blades) blades.rotation.z = time * 0.22; // 노드 원점이 곧 축이다
    lids.forEach((o, i) => { o.rotation.x = lidBase[i] + Math.sin(time * 0.8) * 0.03; });
  };
}
