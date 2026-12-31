-- 폴스만(2026-12-31 — 새 낚시터) 14계열을 private.fish_family_ok 목록에 더한다.
-- 목록은 src/lib/aquarium.ts 의 FAMILIES 순서(총 340계열) — serverguard.test 가 견준다. 안 더하면 그 계열은 점수만 받고 크기 순위엔 안 든다(잡기 · 담기는 그대로 된다).
begin;

create or replace function private.fish_family_ok(p_family text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_family = any (array[
    'guppy', 'harlequin_rasbora', 'chinese_bleak', 'ricefish', 'rosy_bitterling', 'tiger_barb', 'cherry_shrimp', 'amur_goby', 'pale_chub', 'barcheek_goby',
    'zebra_danio', 'corydoras', 'korean_slender_gudgeon', 'platy', 'chinese_minnow', 'jeon_stone_gudgeon', 'stone_gudgeon', 'crucian', 'stone_moroko', 'lanternfish',
    'chinese_false_gudgeon', 'molly', 'korean_oily_shiner', 'anchovy', 'southern_torrent_catfish', 'dark_chub', 'hankuk_spined_loach', 'goby', 'loach', 'korean_gudgeon',
    'bluegill', 'large_striped_bitterling', 'tetra', 'swordtail', 'striped_shiner', 'siberian_stone_loach', 'saury', 'common_sharpbelly', 'dotted_gizzard_shad', 'antarctic_urchin',
    'flathead_grey_mullet', 'smelt', 'spotfin_bitterling', 'sweetfish', 'swinhoe_sleeper', 'eightbarbel_loach', 'bitterling', 'roundtail_paradise_fish', 'eurasian_minnow', 'goldfish',
    'glass_catfish', 'lutheri_spined_loach', 'hatchetfish', 'fourline_spined_loach', 'kanehira_bitterling', 'gourami', 'kissing_gourami', 'river_tripletooth_goby', 'boxfish', 'somjin_torrent_catfish',
    'butterflyfish', 'korean_spined_loach', 'korean_torrent_catfish', 'bullhead', 'short_barbel_gudgeon', 'mudskipper', 'tachanovsky_gudgeon', 'sleeper', 'longfin_stone_gudgeon', 'gudgeon',
    'rainbow_gudgeon', 'betta', 'bigfin_bitterling', 'scorpionfish', 'white_nose_loach', 'halfbeak', 'pleco', 'clown_loach', 'mackerel', 'japanese_whiting',
    'rockfish_bollak', 'temminck_surfperch', 'japanese_horse_mackerel', 'japanese_white_crucian', 'catfish', 'neon_damselfish', 'fleshy_prawn', 'lobster', 'khanka_spiny_bitterling', 'flounder',
    'korean_striped_bitterling', 'shiri', 'common_carp', 'half_lined_cardinalfish', 'rockfish', 'korean_sculpin', 'blue_tang', 'masu_salmon', 'pearl_spot_chromis', 'gentoo_penguin',
    'longnose_barbel', 'angel', 'banded_archerfish', 'filefish', 'giant_isopod', 'elephantnose_fish', 'black_seabream', 'multicolor_rainbowfish', 'oscar', 'sailfin_sandfish',
    'adelie_penguin', 'dokdo_shrimp', 'icefish', 'goldeye_rockfish', 'starfish', 'korean_piscivorous_chub', 'snow_crab', 'largemouth_bass', 'marbled_flounder', 'rainbow_trout',
    'barbel_chub', 'skygazer', 'fat_greenling', 'japanese_dace', 'cod', 'spiny_red_gurnard', 'spanish_mackerel', 'barbel_steed', 'clown', 'okhotsk_atka_mackerel',
    'channel_catfish', 'silver_carp', 'sea_bream', 'hangang_bitterling', 'snakehead', 'naktong_barbel_gudgeon', 'mandarin_fish', 'blobfish', 'korean_sand_gudgeon', 'jellyfish',
    'sea_pig', 'perch_kkeokji', 'korean_stumpy_bullhead', 'sea_bass', 'bighead_eightbarbel_gudgeon', 'lionfish', 'hairtail', 'shortbarbel_gudgeon', 'chinstrap_penguin', 'salmon',
    'sea_goldie', 'piranha', 'cutlassfish_pollock', 'stripey', 'squid', 'discus', 'barberfish', 'char', 'emerald_rockcod', 'otter',
    'nurse_shark', 'japanese_flyingfish', 'parrotfish', 'elkhorn_sculpin', 'moray', 'black_rockcod', 'leopard_shark', 'largescale_blackfish', 'barracuda', 'razor_surgeonfish',
    'grass_carp', 'marbled_rockcod', 'skate', 'brown_trout', 'koi', 'galapagos_damselfish', 'mandarinfish', 'sally_lightfoot_crab', 'moorish_idol', 'ornate_bichir',
    'picasso_triggerfish', 'king_angelfish', 'spanish_hogfish', 'garden_eel', 'porcupinefish', 'spotted_trumpetfish', 'clown_knifefish', 'red_snapper', 'skipjack_tuna', 'amberjack',
    'pyjama_shark', 'marble_ray', 'blacktip_reef_shark', 'cape_rock_lobster', 'whitetip_reef_shark', 'red_roman', 'yellowtail_amberjack', 'puffadder_shyshark', 'croaker', 'naktong_nose_loach',
    'eel', 'bluestriped_angelfish', 'yellowtail', 'seahorse', 'blue_and_gold_snapper', 'barred_knifejaw', 'clione', 'spotted_seal', 'guineafowl_puffer', 'ray',
    'fur_seal', 'korean_spotted_barbel', 'viperfish', 'king_crab', 'shaggy_sea_raven', 'octopus', 'emperor_penguin', 'goosefish', 'smooth_lumpsucker', 'gulper_eel',
    'pygmy_seahorse', 'red_lipped_batfish', 'longsnout_prickleback', 'galapagos_lobster', 'clown_triggerfish', 'galapagos_penguin', 'hawksbill_turtle', 'salmon_snailfish', 'striped_jack', 'grouper',
    'lenok', 'antarctic_dragonfish', 'toothfish', 'puffer', 'sea_otter', 'dokkaebi_ricefish', 'dolphinfish', 'hieroglyphic_hawkfish', 'electric_eel', 'angae_catfish',
    'arowana', 'golden_cownose_ray', 'hong_kong_grouper', 'ribbon_eel', 'giant_clam', 'loggerhead_turtle', 'redtail_catfish', 'bumphead_parrotfish', 'galapagos_fur_seal', 'john_dory',
    'giant_trevally', 'wahoo', 'blue_shark', 'okhotsk_snailfish', 'sturgeon', 'patchwork_cuttlefish', 'sawshark', 'frilled_shark', 'striped_bonito', 'bluefin',
    'basket_star', 'live_sharksucker', 'anglerfish', 'yellowfin_tuna', 'spotted_dolphin', 'silky_shark', 'asian_sheepshead_wrasse', 'galapagos_shark', 'arapaima', 'african_penguin',
    'alligator_gar', 'sevengill_shark', 'sea_turtle', 'oarfish', 'salp', 'yeouiju_goldfish', 'sunfish', 'common_fangtooth', 'steller_sea_lion', 'hammerhead',
    'bottlenose_dolphin', 'baengnyeon_koi', 'clawless_otter', 'marlin', 'minke_whale', 'geumbi_mandarin', 'manatee', 'dugong', 'whale_shark', 'walrus',
    'common_dolphin', 'great_white', 'blue_ringed_octopus', 'broadbanded_thornyhead', 'nautilus', 'marine_iguana', 'galapagos_sea_lion', 'manta', 'swordfish', 'coelacanth',
    'thresher_shark', 'megamouth', 'gray_whale', 'unmu_trout', 'tripod_fish', 'humpback_whale', 'giant_squid', 'japanese_sea_lion', 'sperm_whale', 'sansin_sturgeon',
    'orca', 'kappa', 'rising', 'goliath_grouper', 'harlequin_wrasse', 'spotted_eagle_ray', 'sailfish', 'roughscale_sole', 'scalloped_hammerhead', 'pilot_whale',
    'opah', 'leafy_seadragon', 'elephant_seal', 'leatherback_turtle', 'napoleon_wrasse', 'sailfin_grouper', 'mobula_ray', 'argonaut', 'blue_marlin', 'tiger_shark',
    'blue_whale', 'southern_right_whale', 'striped_jewfish', 'astral', 'beluga', 'yujin', 'polar_bear', 'water_imugi', 'brydes_whale', 'kraken'
  ]::text[]), false);
$$;
revoke all on function private.fish_family_ok(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
