# 갈라파고스 50종 다시 만들기 (2026-11-30)

> 이 파일은 `node design/aqua3d-review/galapagos/galapagos-prompts.mjs` 가 만든다 — 고칠 땐 그 스크립트를 고친다.

## 왜 다시 만드나

1판 모델이 예전 물고기보다 허접해 보였다. 원인:
- 기준 이미지가 위키미디어 야외 사진이었다. 비스듬한 각도 · 박제 표본 · 손그림 · 다른 바다의 종이 섞였고, 배경을 오리다 가장자리가 톱니처럼 되고 물빛이 묻었다.
- 옆모습 한 장으로 몸을 부풀려, 위 · 앞에서 보면 막대처럼 얇고 위 · 아래 면에 무늬가 줄로 번졌다.
- 성체 프롬프트가 "Real adult <이름>, authentic markings" 뿐이라 종의 생김새가 안 나왔다.
- 빌드 방식이 종마다 달랐다(관 · 부피 · 조각 · V4).

## 만드는 법

1. **카드 그림 150장** — `design/AQUARIUM-ART.md` 의 물고기 공통 문장 + 표의 설명(갈라파고스 줄). 파일 이름은 key(`moorish_idol.png`, `fry_moorish_idol.png` …).
   넣기: `node scripts/aqua-art-sync.mjs <그림 폴더>`
2. **3D 기준 시트 50장** — 아래 표의 프롬프트(성체 한 장씩). 파일 이름 `<key>-sheet.png`, 한 폴더에.
   - 네 칸이 왼쪽부터 **옆 · 위 · 아래 · 앞**(위 · 아래는 세로로 머리 위) 한 줄이어야 하고 칸 사이에 빈 틈이 있어야 한다. 시트는 `galapagos/sheets/<key>-sheet.png` 에 둔다.
   - 한 칸만 틀리면 그 칸만 고쳐 다시 뽑는다: `Correct ONLY the <second> view … keep the other three panels unchanged.`
3. **빌드** — `node design/aqua3d-review/galapagos/remake-build.mjs design/aqua3d-review/galapagos/sheets` (한 종만: `v4-build.mjs <key> <시트>`)
   - 시트마다 V4(4방향 visual hull + 사진 투영)로 짓고 `galapagos/v4-refs/<key>.glb` · `<key>-inspect.webp` 를 만든다. 게임 파일은 건드리지 않는다.
   - 검수(ART-GUIDE 3D 검수 규칙 — 옆 · 위 · 앞 · 비스듬히)를 통과한 key 만 `node design/aqua3d-review/galapagos/promote-v4-batch.mjs <key…>` 로 성체 · 치어 · 어린 것 GLB · 2D 카드 · 메타데이터를 한 번에 넣는다.
   - 치어 · 어린 것 GLB 는 성체 시트가 확정된 뒤 같은 방식으로(시트 프롬프트의 Subject 를 치어 · 어린 것 설명으로 바꿔) 만든다.

**더 실사로(큰 종 · 전설 이상)**: 시트 네 칸을 Tripo 다중 뷰(Multiview → 3D)에 넣어 모델을 받고, 큰돌고래 · 매너티처럼 게임 형식으로 굽는다(`dolphin/dolphin-build.mjs` · `manatee/manatee-build.mjs` — 돌리기 · 삼각형 줄이기 · 뼈 10개). V4 보다 입체가 낫지만 종마다 손이 간다.

**원복**: 게임 GLB 는 `--live` 로만 바뀐다. 되돌리려면 `git checkout HEAD~1 -- public/aqua/models/fish/<key>.glb`. 카드 그림은 `git checkout <이전 커밋> -- public/aqua/fish`.

## 시트 공통 문장

```
Photorealistic natural-history reference sheet, flat even studio light, plain continuous uniform medium-grey #b8bfc9 background with NO vertical divider lines, NO borders, NO text, NO numbers, NO labels, NO shadows, NO water. Strictly ONE SINGLE HORIZONTAL ROW of exactly 4 side-by-side views of the SAME individual animal across the middle (NEVER stack views vertically): column 1 = exact left side view head RIGHT; column 2 = exact top dorsal view vertical head UP; column 3 = exact bottom ventral view vertical head UP; column 4 = exact front view facing camera. Clear empty grey gaps between the 4 columns, identical scale and markings, all fins, flippers and limbs fully spread, nothing cropped, true anatomical body width in the top, bottom and front views.
```

## 시트 프롬프트 (50장) — 공통 문장 + Subject

| key | Subject |
|---|---|
| `galapagos_damselfish` | Real adult Galápagos yellowtail damselfish (Stegastes arcifrons): small deep oval compressed body, velvety dark chocolate-brown to charcoal, bright yellow tail fin and yellow rear edges of the dorsal and anal fins, small terminal mouth, continuous spiny dorsal fin. |
| `mandarinfish` | Real adult mandarinfish (Synchiropus splendidus): small scaleless elongated body, vivid orange and electric-blue wavy maze pattern edged in black, broad flat head, large fan-like pectoral fins, tall first dorsal fin with orange and blue bands, rounded tail. |
| `sally_lightfoot_crab` | Real adult Sally Lightfoot crab (Grapsus grapsus) of the Galápagos: flat almost round carapace, brilliant red-orange with pale blue and yellow speckles on top and pale blue underside, two short stout red claws, eight long flattened spread walking legs banded red and orange. |
| `moorish_idol` | Real adult Moorish idol (Zanclus cornutus): tall disc-shaped strongly compressed body, white to pale-yellow with two broad black vertical bands, orange saddle on top of the long tubular snout, very long trailing white whip-like dorsal filament, short black tail with white edge, small bony horns over the eyes. |
| `picasso_triggerfish` | Real adult Picasso triggerfish (Rhinecanthus aculeatus): oval compressed body with high-set eye, sandy beige upper body, white belly, blue and black diagonal bands across the lower flank, blue-and-yellow lines from the eye, yellow lips, black wedge with white stripes at the tail base, small dorsal trigger spine. |
| `king_angelfish` | Real adult king angelfish (Holacanthus passer) of the eastern Pacific: deep oval compressed body, dark blue-grey to slate, one narrow white vertical bar behind the pectoral fin, bright yellow tail, orange-yellow edges on the long trailing dorsal and anal fins, small blue mouth, preopercle spine. |
| `spanish_hogfish` | Real adult Spanish hogfish (Bodianus rufus): elongate wrasse body with pointed snout, deep royal-purple to violet upper front half of head and back, the rest of the body and fins bright yellow, black spot on the front of the pectoral fin base, tall spiny dorsal fin. |
| `garden_eel` | Real adult spotted garden eel (Heteroconger hassi) swimming free: very thin pencil-like long body, pale white to cream skin densely dotted with tiny black specks, two larger black patches behind the head and near the middle, short head with large eye, tiny pectoral fins. Body laid out horizontally in a gentle S-curve. |
| `porcupinefish` | Real adult long-spine porcupinefish (Diodon holocanthus), NOT inflated: rounded torpedo body with long spines folded flat, sandy tan back with large dark brown blotches and small dark spots, white belly, big bulging eyes, fused beak-like teeth, broad pectoral fins. |
| `spotted_trumpetfish` | Real adult spotted trumpetfish (Aulostomus maculatus): very long stiff tube-like body, long tubular snout with a tiny chin barbel, reddish-brown with pale longitudinal lines and scattered small black spots, row of small separate dorsal spines, rounded tail. |
| `red_snapper` | Real adult red snapper (Lutjanus campechanus): deep powerful body, rosy-red back fading to pinkish-white belly, red eye, pointed snout, spiny dorsal fin, slightly forked tail. |
| `skipjack_tuna` | Real adult skipjack tuna (Katsuwonus pelamis): plump fusiform body, dark purplish-blue back, silver belly with four to six dark longitudinal stripes, short pectoral fins, small finlets, crescent tail. |
| `amberjack` | Real adult almaco jack (Seriola rivoliana): deep elongate body, olive-brown to bluish back, silver-amber flanks, faint amber stripe along the side, dark diagonal nuchal band through the eye, tall sickle-shaped second dorsal and anal fin lobes, forked tail. |
| `marble_ray` | Real adult blotched fantail ray (Taeniura meyeni): large thick round disc, grey to black with dense white and black marbled mottling, small eyes behind the snout, short thick tail with a broad lower fin fold and a venomous spine. |
| `blacktip_reef_shark` | Real adult blacktip reef shark (Carcharhinus melanopterus): sleek grey-brown shark, white belly, short rounded snout, bold black tips on the first dorsal fin and lower tail lobe outlined by a pale band, black-tipped pectoral fins. |
| `whitetip_reef_shark` | Real adult whitetip reef shark (Triaenodon obesus): slender grey shark, short broad blunt snout with tube-like nasal flaps, bright white tips on the first dorsal fin and upper tail lobe, a few dark spots on the flank, oval eyes. |
| `pygmy_seahorse` | Real adult pygmy seahorse (Hippocampus bargibanti): tiny seahorse with pale lilac-pink body covered in round pink-red knobby tubercles like gorgonian polyps, short snout, prehensile curled tail. |
| `red_lipped_batfish` | Real adult red-lipped batfish (Ogcocephalus darwini) of the Galápagos: flattened pear-shaped body, grey-brown back with a pale belly, bright red lips, short pointed rostrum horn on the forehead, arm-like pectoral fins and pelvic fins used to walk. |
| `galapagos_lobster` | Real adult pronghorn spiny lobster (Panulirus penicillatus) of the Galápagos: no claws, dark greenish to reddish-brown spiny carapace, white-striped legs, two very long thick spiny antennae, segmented abdomen ending in a fan tail. |
| `clown_triggerfish` | Real adult clown triggerfish (Balistoides conspicillum): oval body, black with large round white spots on the lower half, yellow leopard-like reticulated saddle around the dorsal fin, bright yellow-orange lips, white band across the snout, yellow tail base. |
| `galapagos_penguin` | Real adult Galápagos penguin (Spheniscus mendiculus) swimming underwater: small slender penguin, black back and head, thin white stripe curving from behind the eye down the neck, white belly with a black band and scattered spots, black bill with pinkish base, narrow flippers. |
| `hawksbill_turtle` | Real adult hawksbill sea turtle (Eretmochelys imbricata): narrow pointed head with a hooked hawk-like beak, oval carapace of overlapping amber, brown and gold scutes with a serrated rear edge, two claws on each flipper, scaled head. |
| `golden_cownose_ray` | Real adult Pacific cownose ray (Rhinoptera steindachneri): golden-brown diamond disc, pointed wings, bilobed notched cow-like forehead, eyes at the sides of the head, long whip tail with a small dorsal fin. |
| `ribbon_eel` | Real adult male ribbon eel (Rhinomuraena quaesita): very long thin ribbon body, vivid electric-blue with a bright yellow dorsal fin and yellow snout, flared leaf-like nostrils, open mouth. Body laid out horizontally in a gentle S-curve. |
| `giant_clam` | Real adult giant clam (Tridacna gigas): huge thick fluted grey-white shell with deep wavy ridges, open with the iridescent mantle spread over the edges, mantle in blue, green and gold with many small eye-like spots. |
| `loggerhead_turtle` | Real adult loggerhead sea turtle (Caretta caretta): very large broad head with powerful jaws, heart-shaped reddish-brown carapace with five vertebral scutes, yellowish skin, thick front flippers. |
| `bumphead_parrotfish` | Real adult green humphead parrotfish (Bolbometopon muricatum): massive blue-green body, prominent bulbous bony hump on the forehead, exposed pale beak-like fused teeth, pinkish face, large scales, broad tail. |
| `galapagos_fur_seal` | Real adult Galápagos fur seal (Arctocephalus galapagoensis) swimming underwater: small compact fur seal, dense dark grey-brown fur, paler chest, short pointed snout, long whiskers, large dark eyes, small external ears, long front flippers. |
| `giant_trevally` | Real adult giant trevally (Caranx ignobilis): massive deep silver body with a steep blunt head profile, dark speckles on the flank, bony scutes along the tail base, sickle-shaped pectoral fins, dark forked tail. |
| `wahoo` | Real adult wahoo (Acanthocybium solandri): very long slender torpedo body, long pointed beak-like snout, iridescent blue-green back, silver flanks with about 25 cobalt vertical bars, long low first dorsal fin, crescent tail. |
| `yellowfin_tuna` | Real adult yellowfin tuna (Thunnus albacares): streamlined fusiform body, dark metallic blue back, yellow side stripe, silver belly with faint vertical lines, very long sickle-shaped yellow second dorsal and anal fins, yellow finlets, crescent tail. |
| `spotted_dolphin` | Real adult pantropical spotted dolphin (Stenella attenuata): slender streamlined body, dark grey cape, lighter grey flanks densely covered in pale spots, long thin beak with a white tip, tall curved dorsal fin, horizontal flukes. |
| `silky_shark` | Real adult silky shark (Carcharhinus falciformis): slim streamlined shark with smooth silky metallic bronze-grey skin, white belly, long rounded snout, small first dorsal fin set behind the very long narrow sickle-shaped pectoral fins, large eyes. |
| `galapagos_shark` | Real adult Galápagos shark (Carcharhinus galapagensis): streamlined requiem shark, bronze-grey back, white belly, faint pale band on the flank, tall slightly falcate first dorsal fin, low interdorsal ridge, long pectoral fins, dusky (not black) fin tips. |
| `blue_ringed_octopus` | Real adult greater blue-ringed octopus (Hapalochlaena lunulata): small octopus, yellow-tan skin covered in many bright iridescent electric-blue rings outlined in black, rounded mantle, eight short arms spread. |
| `nautilus` | Real adult chambered nautilus (Nautilus pompilius): smooth coiled shell, creamy white with reddish-brown tiger stripes on the back fading toward the opening, leathery hood, ring of many short tentacles, large pinhole eye. Shell on the LEFT, tentacles pointing RIGHT. |
| `marine_iguana` | Real adult Galápagos marine iguana (Amblyrhynchus cristatus) swimming: dark grey-black body with rusty red and green patches, spiky dorsal crest of pointed scales, blunt short snout with white salt crust, sideways flattened swimming tail, legs held back along the body. |
| `galapagos_sea_lion` | Real adult Galápagos sea lion (Zalophus wollebaeki) swimming underwater: sleek elongated golden-brown body, paler underside, slim dog-like head with a short muzzle, long whiskers, small external ears, long front flippers. |
| `goliath_grouper` | Real adult Pacific goliath grouper (Epinephelus quinquefasciatus): enormous heavy brown-yellow body, broad flat head with a huge mouth, small eyes, irregular darker oblique bands and small dark spots, rounded fins and tail. |
| `spotted_eagle_ray` | Real adult Pacific white-spotted eagle ray (Aetobatus laticeps): dark navy-black diamond disc covered in many small white spots, long pointed wings, protruding duck-bill snout, white belly, very long thin whip tail. |
| `sailfish` | Real adult Indo-Pacific sailfish (Istiophorus platypterus): long spear bill, huge sail-like cobalt-blue first dorsal fin with dark spots, raised fully; slender body, dark blue back, silver flanks with rows of pale vertical spots, long narrow pelvic fins, deeply forked tail. |
| `scalloped_hammerhead` | Real adult scalloped hammerhead (Sphyrna lewini): broad flattened hammer-shaped head with a central notch and scalloped front edge, eyes at the hammer tips, bronze-grey body, white belly, tall first dorsal fin, dark tips on the lower pectoral fins. |
| `pilot_whale` | Real adult short-finned pilot whale (Globicephala macrorhynchus): long robust jet-black body, bulbous rounded melon forehead with almost no beak, broad low hooked dorsal fin set forward, grey saddle behind the dorsal fin, long sickle-shaped flippers. |
| `leafy_seadragon` | Real adult leafy seadragon (Phycodurus eques): long thin yellow-brown body with fine pale stripes, long tubular snout, many leaf-like kelp appendages on the head, body and tail, small clear fins. Body held almost horizontal, head RIGHT. |
| `leatherback_turtle` | Real adult leatherback sea turtle (Dermochelys coriacea): huge turtle with a leathery black-blue carapace without scutes, seven long ridges running head to tail, white speckles, very long front flippers, pink spot on the head. |
| `napoleon_wrasse` | Real adult humphead (Napoleon) wrasse (Cheilinus undulatus): huge body, prominent forehead hump, thick fleshy lips, olive-green to blue body with fine wavy lines on each scale, intricate blue-green maze lines around the eye. |
| `mobula_ray` | Real adult spinetail devil ray (Mobula mobular): broad dark blue-black triangular wings, two curled cephalic fins at the front, white underside, white-tipped small dorsal fin, long thin tail. |
| `blue_marlin` | Real adult Atlantic blue marlin (Makaira nigricans): massive cobalt-blue back, silver-white belly with pale blue vertical bars, long round spear bill, high pointed first dorsal fin, rigid sickle-shaped pectoral fins, tall crescent tail. |
| `tiger_shark` | Real adult tiger shark (Galeocerdo cuvier): massive grey-brown shark with bold dark vertical tiger stripes fading on the rear, very broad blunt square snout, large dark eyes, long upper tail lobe. |
| `brydes_whale` | Real adult Bryde's whale (Balaenoptera edeni): long slender dark smoky-grey rorqual, three parallel ridges on top of the rostrum, pale belly with throat grooves, tall falcate dorsal fin set far back, slim flippers, horizontal flukes. |
