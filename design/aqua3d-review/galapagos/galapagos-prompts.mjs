// 갈라파고스 50종 그림 · 3D 기준 시트 프롬프트 (2026-11-30 다시 씀)
// 왜: 1판은 위키미디어 야외 사진(비스듬한 각도 · 박제 · 손그림 · 다른 바다의 종)을 오려 기준으로 썼고,
//     옆모습 한 장을 부풀려 위에서 보면 무너졌다. 예전 물고기처럼 "실사 정측면 그림"으로 되돌리고,
//     3D 는 같은 개체의 4방향 시트(옆 · 위 · 아래 · 앞)로 짓는다(v4-build.mjs 가 이 순서로 읽는다).
// scripts/aqua-art-prompts.mjs 가 [성체, 치어, 어린 것] 을 design/AQUARIUM-ART.md 표에 싣고,
// `node design/aqua3d-review/galapagos/galapagos-prompts.mjs` 가 4방향 시트 프롬프트를 galapagos/REMAKE.md 에 쓴다.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// 보는 방향 — 물고기 공통 문장은 "exact side view" 라, 위에서 봐야 알아보는 동물은 설명 끝에서 바꿔 준다
const SIDE = "Exact side view, head RIGHT, tail LEFT, neutral straight swimming pose.";
const DORSAL = "Ignore the side-view rule: oblique dorsal view from slightly above, head RIGHT, tail LEFT, whole outline and all limbs or wings fully visible and separated, neutral gliding pose.";
const TOP = "Ignore the side-view rule: seen exactly from above, front RIGHT, all legs spread and separated.";
const UPRIGHT = "Exact side view, head at the top facing RIGHT, body upright as the animal naturally holds it.";

const fry = (look, view = SIDE) => `Real newborn ${look}. Authentic hatchling or larval proportions of this exact species, small natural eyes, delicate developing fins, subdued pigmentation. Not a scaled-down adult and not a cartoon. ${view}`;
const juv = (look, view = SIDE) => `Real juvenile ${look}. Recognizably younger proportions than the adult, adult markings only partly developed, shorter fins, no exaggerated eyes. ${view}`;

/** key → [성체, 치어, 어린 것, 보는 방향('side' | 'dorsal' | 'top' | 'upright')] */
export const GALAPAGOS_ART = {
  galapagos_damselfish: [
    `Real adult Galápagos yellowtail damselfish (Stegastes arcifrons): small deep oval compressed body, velvety dark chocolate-brown to charcoal, bright yellow tail fin and yellow rear edges of the dorsal and anal fins, small terminal mouth, continuous spiny dorsal fin. ${SIDE}`,
    fry("yellowtail damselfish (Stegastes arcifrons) larva: tiny translucent pale body, faint brown pigment along the back, clear fins"),
    juv("Galápagos yellowtail damselfish (Stegastes arcifrons): brilliant electric-blue body with a few bright blue spots, yellow tail, round black ocellus on the soft dorsal fin"),
    "side"],
  mandarinfish: [
    `Real adult mandarinfish (Synchiropus splendidus): small scaleless elongated body, vivid orange and electric-blue wavy maze pattern edged in black, broad flat head, large fan-like pectoral fins, tall first dorsal fin with orange and blue bands, rounded tail. ${SIDE}`,
    fry("mandarinfish (Synchiropus splendidus) larva: tiny translucent amber body, dark eye, faint orange speckles"),
    juv("mandarinfish (Synchiropus splendidus): small dusky green-brown body with the first faint orange and blue wavy lines, short first dorsal fin"),
    "side"],
  sally_lightfoot_crab: [
    `Real adult Sally Lightfoot crab (Grapsus grapsus) of the Galápagos: flat almost round carapace, brilliant red-orange with pale blue and yellow speckles on top and pale blue underside, two short stout red claws, eight long flattened spread walking legs banded red and orange. ${TOP}`,
    `Real newly settled young Sally Lightfoot crab (Grapsus grapsus): tiny flat round carapace, mottled dark brown-black camouflage, pale leg bands, short claws. ${TOP}`,
    `Real juvenile Sally Lightfoot crab (Grapsus grapsus): dark brown-black carapace starting to show orange-red patches and pale blue speckles, long spread legs. ${TOP}`,
    "top"],
  moorish_idol: [
    `Real adult Moorish idol (Zanclus cornutus): tall disc-shaped strongly compressed body, white to pale-yellow with two broad black vertical bands, orange saddle on top of the long tubular snout, very long trailing white whip-like dorsal filament, short black tail with white edge, small bony horns over the eyes. ${SIDE}`,
    fry("Moorish idol (Zanclus cornutus) larva: thin translucent disc-shaped body, faint dark bars, short dorsal filament"),
    juv("Moorish idol (Zanclus cornutus): small tall disc body with the two black bands already clear, pale yellow rear, shorter dorsal filament, no horns yet"),
    "side"],
  picasso_triggerfish: [
    `Real adult Picasso triggerfish (Rhinecanthus aculeatus): oval compressed body with high-set eye, sandy beige upper body, white belly, blue and black diagonal bands across the lower flank, blue-and-yellow lines from the eye, yellow lips, black wedge with white stripes at the tail base, small dorsal trigger spine. ${SIDE}`,
    fry("Picasso triggerfish (Rhinecanthus aculeatus) larva: tiny translucent tan oval body, dark speckles"),
    juv("Picasso triggerfish (Rhinecanthus aculeatus): beige body with faint diagonal bands and the first blue facial lines, small trigger spine"),
    "side"],
  king_angelfish: [
    `Real adult king angelfish (Holacanthus passer) of the eastern Pacific: deep oval compressed body, dark blue-grey to slate, one narrow white vertical bar behind the pectoral fin, bright yellow tail, orange-yellow edges on the long trailing dorsal and anal fins, small blue mouth, preopercle spine. ${SIDE}`,
    fry("king angelfish (Holacanthus passer) larva: tiny translucent disc body, faint orange pigment"),
    juv("king angelfish (Holacanthus passer): orange head, dark blue body with several thin curved blue and white vertical lines, yellow tail starting"),
    "side"],
  spanish_hogfish: [
    `Real adult Spanish hogfish (Bodianus rufus): elongate wrasse body with pointed snout, deep royal-purple to violet upper front half of head and back, the rest of the body and fins bright yellow, black spot on the front of the pectoral fin base, tall spiny dorsal fin. ${SIDE}`,
    fry("Spanish hogfish (Bodianus rufus) larva: slender translucent body, faint yellow tint"),
    juv("Spanish hogfish (Bodianus rufus): small yellow body with a purple stripe along the upper back, pointed snout"),
    "side"],
  garden_eel: [
    `Real adult spotted garden eel (Heteroconger hassi) swimming free: very thin pencil-like long body, pale white to cream skin densely dotted with tiny black specks, two larger black patches behind the head and near the middle, short head with large eye, tiny pectoral fins. Body laid out horizontally in a gentle S-curve. ${SIDE}`,
    fry("spotted garden eel (Heteroconger hassi) leptocephalus larva: transparent flat ribbon-like body, tiny head, clear"),
    juv("spotted garden eel (Heteroconger hassi): thin pale body with fine black specks, black patches faint, laid out horizontally in a gentle S-curve"),
    "side"],
  porcupinefish: [
    `Real adult long-spine porcupinefish (Diodon holocanthus), NOT inflated: rounded torpedo body with long spines folded flat, sandy tan back with large dark brown blotches and small dark spots, white belly, big bulging eyes, fused beak-like teeth, broad pectoral fins. ${SIDE}`,
    fry("long-spine porcupinefish (Diodon holocanthus) larva: tiny rounded translucent body, faint short spines, big eyes"),
    juv("long-spine porcupinefish (Diodon holocanthus), not inflated: round tan body with many small dark spots, short folded spines, big eyes"),
    "side"],
  spotted_trumpetfish: [
    `Real adult spotted trumpetfish (Aulostomus maculatus): very long stiff tube-like body, long tubular snout with a tiny chin barbel, reddish-brown with pale longitudinal lines and scattered small black spots, row of small separate dorsal spines, rounded tail. ${SIDE}`,
    fry("spotted trumpetfish (Aulostomus maculatus) larva: thin transparent stick-like body, long snout"),
    juv("spotted trumpetfish (Aulostomus maculatus): slender pale brown tube body, faint lines, few spots, long snout"),
    "side"],
  red_snapper: [
    `Real adult red snapper (Lutjanus campechanus): deep powerful body, rosy-red back fading to pinkish-white belly, red eye, pointed snout, spiny dorsal fin, slightly forked tail. ${SIDE}`,
    fry("red snapper (Lutjanus campechanus) larva: tiny translucent pinkish body, large eye"),
    juv("red snapper (Lutjanus campechanus): pinkish body with a dark spot under the soft dorsal fin, red eye"),
    "side"],
  skipjack_tuna: [
    `Real adult skipjack tuna (Katsuwonus pelamis): plump fusiform body, dark purplish-blue back, silver belly with four to six dark longitudinal stripes, short pectoral fins, small finlets, crescent tail. ${SIDE}`,
    fry("skipjack tuna (Katsuwonus pelamis) larva: translucent body with big head and eye, dark spots on the belly"),
    juv("skipjack tuna (Katsuwonus pelamis): small torpedo body, blue back, faint vertical bars, belly stripes starting"),
    "side"],
  amberjack: [
    `Real adult almaco jack (Seriola rivoliana): deep elongate body, olive-brown to bluish back, silver-amber flanks, faint amber stripe along the side, dark diagonal nuchal band through the eye, tall sickle-shaped second dorsal and anal fin lobes, forked tail. ${SIDE}`,
    fry("almaco jack (Seriola rivoliana) larva: translucent body with faint dark bars"),
    juv("almaco jack (Seriola rivoliana): silver-gold body with five or six dark vertical bars, dark eye band"),
    "side"],
  marble_ray: [
    `Real adult blotched fantail ray (Taeniura meyeni): large thick round disc, grey to black with dense white and black marbled mottling, small eyes behind the snout, short thick tail with a broad lower fin fold and a venomous spine. ${DORSAL}`,
    `Real newborn blotched fantail ray (Taeniura meyeni) pup: small round grey disc with fine pale mottling, short tail. ${DORSAL}`,
    `Real juvenile blotched fantail ray (Taeniura meyeni): round disc with the marbled pattern beginning, thick tail with fin fold. ${DORSAL}`,
    "dorsal"],
  blacktip_reef_shark: [
    `Real adult blacktip reef shark (Carcharhinus melanopterus): sleek grey-brown shark, white belly, short rounded snout, bold black tips on the first dorsal fin and lower tail lobe outlined by a pale band, black-tipped pectoral fins. ${SIDE}`,
    fry("blacktip reef shark (Carcharhinus melanopterus) pup: small light grey shark with crisp black fin tips"),
    juv("blacktip reef shark (Carcharhinus melanopterus): light grey shark, bold black first dorsal tip, white flank band"),
    "side"],
  whitetip_reef_shark: [
    `Real adult whitetip reef shark (Triaenodon obesus): slender grey shark, short broad blunt snout with tube-like nasal flaps, bright white tips on the first dorsal fin and upper tail lobe, a few dark spots on the flank, oval eyes. ${SIDE}`,
    fry("whitetip reef shark (Triaenodon obesus) pup: small slender grey shark with white fin tips"),
    juv("whitetip reef shark (Triaenodon obesus): slender grey shark, crisp white dorsal and tail tips"),
    "side"],
  pygmy_seahorse: [
    `Real adult pygmy seahorse (Hippocampus bargibanti): tiny seahorse with pale lilac-pink body covered in round pink-red knobby tubercles like gorgonian polyps, short snout, prehensile curled tail. ${UPRIGHT}`,
    `Real newborn pygmy seahorse (Hippocampus bargibanti): minute dark brown translucent seahorse, smooth body, curled tail. ${UPRIGHT}`,
    `Real juvenile pygmy seahorse (Hippocampus bargibanti): small pale pink seahorse with the first small tubercles. ${UPRIGHT}`,
    "upright"],
  red_lipped_batfish: [
    `Real adult red-lipped batfish (Ogcocephalus darwini) of the Galápagos: flattened pear-shaped body, grey-brown back with a pale belly, bright red lips, short pointed rostrum horn on the forehead, arm-like pectoral fins and pelvic fins used to walk. ${DORSAL}`,
    `Real newborn red-lipped batfish (Ogcocephalus darwini): tiny flat pale grey body, faint pink lips, stubby walking fins. ${DORSAL}`,
    `Real juvenile red-lipped batfish (Ogcocephalus darwini): small flat grey-brown body, pinkish-red lips, short rostrum. ${DORSAL}`,
    "dorsal"],
  galapagos_lobster: [
    `Real adult pronghorn spiny lobster (Panulirus penicillatus) of the Galápagos: no claws, dark greenish to reddish-brown spiny carapace, white-striped legs, two very long thick spiny antennae, segmented abdomen ending in a fan tail. ${TOP}`,
    `Real phyllosoma larva of the spiny lobster (Panulirus penicillatus): flat transparent leaf-like body, long thin legs. ${TOP}`,
    `Real juvenile pronghorn spiny lobster (Panulirus penicillatus): small brown spiny body, pale striped legs, long antennae. ${TOP}`,
    "top"],
  clown_triggerfish: [
    `Real adult clown triggerfish (Balistoides conspicillum): oval body, black with large round white spots on the lower half, yellow leopard-like reticulated saddle around the dorsal fin, bright yellow-orange lips, white band across the snout, yellow tail base. ${SIDE}`,
    fry("clown triggerfish (Balistoides conspicillum) larva: tiny translucent dark body with pale spots"),
    juv("clown triggerfish (Balistoides conspicillum): small black body evenly covered in white spots, yellow lips starting"),
    "side"],
  galapagos_penguin: [
    `Real adult Galápagos penguin (Spheniscus mendiculus) swimming underwater: small slender penguin, black back and head, thin white stripe curving from behind the eye down the neck, white belly with a black band and scattered spots, black bill with pinkish base, narrow flippers. ${SIDE}`,
    `Real Galápagos penguin chick (Spheniscus mendiculus): fluffy grey-brown down, pale belly, small dark bill. ${SIDE}`,
    `Real juvenile Galápagos penguin (Spheniscus mendiculus): grey-black back, plain grey head without the white stripe, white belly. ${SIDE}`,
    "side"],
  hawksbill_turtle: [
    `Real adult hawksbill sea turtle (Eretmochelys imbricata): narrow pointed head with a hooked hawk-like beak, oval carapace of overlapping amber, brown and gold scutes with a serrated rear edge, two claws on each flipper, scaled head. ${DORSAL}`,
    `Real hawksbill hatchling (Eretmochelys imbricata): small dark brown heart-shaped shell, pointed beak, four flippers. ${DORSAL}`,
    `Real juvenile hawksbill turtle (Eretmochelys imbricata): amber-brown overlapping scutes, serrated shell edge, hooked beak. ${DORSAL}`,
    "dorsal"],
  golden_cownose_ray: [
    `Real adult Pacific cownose ray (Rhinoptera steindachneri): golden-brown diamond disc, pointed wings, bilobed notched cow-like forehead, eyes at the sides of the head, long whip tail with a small dorsal fin. ${DORSAL}`,
    `Real newborn cownose ray (Rhinoptera steindachneri) pup: small pale tan diamond disc, notched forehead. ${DORSAL}`,
    `Real juvenile cownose ray (Rhinoptera steindachneri): golden-tan diamond disc, notched forehead, thin tail. ${DORSAL}`,
    "dorsal"],
  ribbon_eel: [
    `Real adult male ribbon eel (Rhinomuraena quaesita): very long thin ribbon body, vivid electric-blue with a bright yellow dorsal fin and yellow snout, flared leaf-like nostrils, open mouth. Body laid out horizontally in a gentle S-curve. ${SIDE}`,
    fry("ribbon eel (Rhinomuraena quaesita) leptocephalus larva: transparent flat ribbon body, tiny head"),
    juv("ribbon eel (Rhinomuraena quaesita): thin jet-black ribbon body with a yellow dorsal fin edge and yellow snout tip, laid out horizontally in a gentle S-curve"),
    "side"],
  giant_clam: [
    `Real adult giant clam (Tridacna gigas): huge thick fluted grey-white shell with deep wavy ridges, open with the iridescent mantle spread over the edges, mantle in blue, green and gold with many small eye-like spots. Ignore the side-view rule: three-quarter view from above, hinge at the bottom.`,
    `Real juvenile giant clam spat (Tridacna gigas): fingernail-sized ridged pale shell, thin brown-green mantle edge. Ignore the side-view rule: three-quarter view from above, hinge at the bottom.`,
    `Real young giant clam (Tridacna gigas): palm-sized ridged white shell, mantle with the first blue-green iridescence. Ignore the side-view rule: three-quarter view from above, hinge at the bottom.`,
    "dorsal"],
  loggerhead_turtle: [
    `Real adult loggerhead sea turtle (Caretta caretta): very large broad head with powerful jaws, heart-shaped reddish-brown carapace with five vertebral scutes, yellowish skin, thick front flippers. ${DORSAL}`,
    `Real loggerhead hatchling (Caretta caretta): small dark brown shell, big head, four flippers. ${DORSAL}`,
    `Real juvenile loggerhead turtle (Caretta caretta): reddish-brown shell with a slight keel, big head, yellowish skin. ${DORSAL}`,
    "dorsal"],
  bumphead_parrotfish: [
    `Real adult green humphead parrotfish (Bolbometopon muricatum): massive blue-green body, prominent bulbous bony hump on the forehead, exposed pale beak-like fused teeth, pinkish face, large scales, broad tail. ${SIDE}`,
    fry("humphead parrotfish (Bolbometopon muricatum) larva: tiny translucent body with faint green tint"),
    juv("humphead parrotfish (Bolbometopon muricatum): grey-brown body with vertical rows of small white spots, no hump yet, small beak"),
    "side"],
  galapagos_fur_seal: [
    `Real adult Galápagos fur seal (Arctocephalus galapagoensis) swimming underwater: small compact fur seal, dense dark grey-brown fur, paler chest, short pointed snout, long whiskers, large dark eyes, small external ears, long front flippers. ${SIDE}`,
    `Real Galápagos fur seal pup (Arctocephalus galapagoensis): plump black-brown fluffy fur, large dark eyes, short snout. ${SIDE}`,
    `Real juvenile Galápagos fur seal (Arctocephalus galapagoensis): grey-brown fur, slender body, big eyes, small ears. ${SIDE}`,
    "side"],
  giant_trevally: [
    `Real adult giant trevally (Caranx ignobilis): massive deep silver body with a steep blunt head profile, dark speckles on the flank, bony scutes along the tail base, sickle-shaped pectoral fins, dark forked tail. ${SIDE}`,
    fry("giant trevally (Caranx ignobilis) larva: translucent silver body with faint dark bars"),
    juv("giant trevally (Caranx ignobilis): bright silver body with yellowish fins, steep forehead starting"),
    "side"],
  wahoo: [
    `Real adult wahoo (Acanthocybium solandri): very long slender torpedo body, long pointed beak-like snout, iridescent blue-green back, silver flanks with about 25 cobalt vertical bars, long low first dorsal fin, crescent tail. ${SIDE}`,
    fry("wahoo (Acanthocybium solandri) larva: slender translucent body, long jaws"),
    juv("wahoo (Acanthocybium solandri): slim silver-blue body with faint vertical bars, long snout"),
    "side"],
  yellowfin_tuna: [
    `Real adult yellowfin tuna (Thunnus albacares): streamlined fusiform body, dark metallic blue back, yellow side stripe, silver belly with faint vertical lines, very long sickle-shaped yellow second dorsal and anal fins, yellow finlets, crescent tail. ${SIDE}`,
    fry("yellowfin tuna (Thunnus albacares) larva: translucent body with large head and eye"),
    juv("yellowfin tuna (Thunnus albacares): small blue-silver torpedo with white vertical spots, short yellow fins"),
    "side"],
  spotted_dolphin: [
    `Real adult pantropical spotted dolphin (Stenella attenuata): slender streamlined body, dark grey cape, lighter grey flanks densely covered in pale spots, long thin beak with a white tip, tall curved dorsal fin, horizontal flukes. ${SIDE}`,
    `Real newborn pantropical spotted dolphin calf (Stenella attenuata): smooth unspotted grey body, faint fetal fold lines. ${SIDE}`,
    `Real juvenile pantropical spotted dolphin (Stenella attenuata): grey body with the first few dark belly spots, long beak. ${SIDE}`,
    "side"],
  silky_shark: [
    `Real adult silky shark (Carcharhinus falciformis): slim streamlined shark with smooth silky metallic bronze-grey skin, white belly, long rounded snout, small first dorsal fin set behind the very long narrow sickle-shaped pectoral fins, large eyes. ${SIDE}`,
    fry("silky shark (Carcharhinus falciformis) pup: small slender grey shark with dusky fin tips"),
    juv("silky shark (Carcharhinus falciformis): slim grey shark, very long pectoral fins, dusky fin tips"),
    "side"],
  galapagos_shark: [
    `Real adult Galápagos shark (Carcharhinus galapagensis): streamlined requiem shark, bronze-grey back, white belly, faint pale band on the flank, tall slightly falcate first dorsal fin, low interdorsal ridge, long pectoral fins, dusky (not black) fin tips. ${SIDE}`,
    fry("Galápagos shark (Carcharhinus galapagensis) pup: small grey shark, pale belly, dusky fin edges"),
    juv("Galápagos shark (Carcharhinus galapagensis): grey-brown shark, tall first dorsal fin, dusky fin tips"),
    "side"],
  blue_ringed_octopus: [
    `Real adult greater blue-ringed octopus (Hapalochlaena lunulata): small octopus, yellow-tan skin covered in many bright iridescent electric-blue rings outlined in black, rounded mantle, eight short arms spread. ${DORSAL}`,
    `Real hatchling blue-ringed octopus (Hapalochlaena lunulata): tiny translucent pale tan octopus with faint ring spots. ${DORSAL}`,
    `Real juvenile blue-ringed octopus (Hapalochlaena lunulata): small tan octopus with the first blue rings. ${DORSAL}`,
    "dorsal"],
  nautilus: [
    `Real adult chambered nautilus (Nautilus pompilius): smooth coiled shell, creamy white with reddish-brown tiger stripes on the back fading toward the opening, leathery hood, ring of many short tentacles, large pinhole eye. Shell on the LEFT, tentacles pointing RIGHT. ${SIDE}`,
    `Real hatchling nautilus (Nautilus pompilius): small coiled shell with fine brown stripes, short tentacles. Shell on the LEFT, tentacles pointing RIGHT. ${SIDE}`,
    `Real juvenile nautilus (Nautilus pompilius): coiled striped shell, hood, short tentacles. Shell on the LEFT, tentacles pointing RIGHT. ${SIDE}`,
    "side"],
  marine_iguana: [
    `Real adult Galápagos marine iguana (Amblyrhynchus cristatus) swimming: dark grey-black body with rusty red and green patches, spiky dorsal crest of pointed scales, blunt short snout with white salt crust, sideways flattened swimming tail, legs held back along the body. ${SIDE}`,
    `Real hatchling marine iguana (Amblyrhynchus cristatus): small slender dark grey-black lizard, small crest. ${SIDE}`,
    `Real juvenile marine iguana (Amblyrhynchus cristatus): slim dark grey body, short crest, blunt snout. ${SIDE}`,
    "side"],
  galapagos_sea_lion: [
    `Real adult Galápagos sea lion (Zalophus wollebaeki) swimming underwater: sleek elongated golden-brown body, paler underside, slim dog-like head with a short muzzle, long whiskers, small external ears, long front flippers. ${SIDE}`,
    `Real Galápagos sea lion pup (Zalophus wollebaeki): chubby dark brown body with soft fur, big dark eyes, short muzzle. ${SIDE}`,
    `Real juvenile Galápagos sea lion (Zalophus wollebaeki): slim light brown body, big eyes, small ears. ${SIDE}`,
    "side"],
  goliath_grouper: [
    `Real adult Pacific goliath grouper (Epinephelus quinquefasciatus): enormous heavy brown-yellow body, broad flat head with a huge mouth, small eyes, irregular darker oblique bands and small dark spots, rounded fins and tail. ${SIDE}`,
    fry("goliath grouper (Epinephelus quinquefasciatus) larva: translucent body with long dorsal and pelvic spines"),
    juv("goliath grouper (Epinephelus quinquefasciatus): tan body with bold dark oblique bands and spots, big head"),
    "side"],
  spotted_eagle_ray: [
    `Real adult Pacific white-spotted eagle ray (Aetobatus laticeps): dark navy-black diamond disc covered in many small white spots, long pointed wings, protruding duck-bill snout, white belly, very long thin whip tail. ${DORSAL}`,
    `Real newborn white-spotted eagle ray (Aetobatus laticeps) pup: small dark disc with few white spots, long tail. ${DORSAL}`,
    `Real juvenile white-spotted eagle ray (Aetobatus laticeps): dark disc with white spots, duck-bill snout, long tail. ${DORSAL}`,
    "dorsal"],
  sailfish: [
    `Real adult Indo-Pacific sailfish (Istiophorus platypterus): long spear bill, huge sail-like cobalt-blue first dorsal fin with dark spots, raised fully; slender body, dark blue back, silver flanks with rows of pale vertical spots, long narrow pelvic fins, deeply forked tail. ${SIDE}`,
    fry("sailfish (Istiophorus platypterus) larva: translucent body with large head, short jaws with tiny teeth, tall dark dorsal fin"),
    juv("sailfish (Istiophorus platypterus): slim blue-silver body, short bill, tall dark sail"),
    "side"],
  scalloped_hammerhead: [
    `Real adult scalloped hammerhead (Sphyrna lewini): broad flattened hammer-shaped head with a central notch and scalloped front edge, eyes at the hammer tips, bronze-grey body, white belly, tall first dorsal fin, dark tips on the lower pectoral fins. ${SIDE}`,
    fry("scalloped hammerhead (Sphyrna lewini) pup: small grey shark with a narrow rounded hammer head"),
    juv("scalloped hammerhead (Sphyrna lewini): grey-bronze shark, scalloped hammer head, dark pectoral tips"),
    "side"],
  pilot_whale: [
    `Real adult short-finned pilot whale (Globicephala macrorhynchus): long robust jet-black body, bulbous rounded melon forehead with almost no beak, broad low hooked dorsal fin set forward, grey saddle behind the dorsal fin, long sickle-shaped flippers. ${SIDE}`,
    `Real newborn pilot whale calf (Globicephala macrorhynchus): small grey body, rounded head, fetal fold lines. ${SIDE}`,
    `Real juvenile pilot whale (Globicephala macrorhynchus): dark grey body, rounded melon, small hooked dorsal fin. ${SIDE}`,
    "side"],
  leafy_seadragon: [
    `Real adult leafy seadragon (Phycodurus eques): long thin yellow-brown body with fine pale stripes, long tubular snout, many leaf-like kelp appendages on the head, body and tail, small clear fins. Body held almost horizontal, head RIGHT. ${SIDE}`,
    `Real newborn leafy seadragon (Phycodurus eques): tiny thin yellow body with short leaf buds. Body held almost horizontal. ${SIDE}`,
    `Real juvenile leafy seadragon (Phycodurus eques): thin yellow-brown body with half-grown leafy appendages. Body held almost horizontal. ${SIDE}`,
    "side"],
  leatherback_turtle: [
    `Real adult leatherback sea turtle (Dermochelys coriacea): huge turtle with a leathery black-blue carapace without scutes, seven long ridges running head to tail, white speckles, very long front flippers, pink spot on the head. ${DORSAL}`,
    `Real leatherback hatchling (Dermochelys coriacea): small black body with white-edged ridges and flipper edges, long front flippers. ${DORSAL}`,
    `Real juvenile leatherback turtle (Dermochelys coriacea): black ridged leathery shell with white spots, long flippers. ${DORSAL}`,
    "dorsal"],
  napoleon_wrasse: [
    `Real adult humphead (Napoleon) wrasse (Cheilinus undulatus): huge body, prominent forehead hump, thick fleshy lips, olive-green to blue body with fine wavy lines on each scale, intricate blue-green maze lines around the eye. ${SIDE}`,
    fry("humphead wrasse (Cheilinus undulatus) larva: tiny translucent pale green body"),
    juv("humphead wrasse (Cheilinus undulatus): pale greenish-white body with dark lines behind the eye, no hump yet"),
    "side"],
  mobula_ray: [
    `Real adult spinetail devil ray (Mobula mobular): broad dark blue-black triangular wings, two curled cephalic fins at the front, white underside, white-tipped small dorsal fin, long thin tail. ${DORSAL}`,
    `Real newborn devil ray (Mobula mobular) pup: small dark diamond disc, curled cephalic fins, thin tail. ${DORSAL}`,
    `Real juvenile devil ray (Mobula mobular): dark triangular wings, curled cephalic fins, thin tail. ${DORSAL}`,
    "dorsal"],
  blue_marlin: [
    `Real adult Atlantic blue marlin (Makaira nigricans): massive cobalt-blue back, silver-white belly with pale blue vertical bars, long round spear bill, high pointed first dorsal fin, rigid sickle-shaped pectoral fins, tall crescent tail. ${SIDE}`,
    fry("blue marlin (Makaira nigricans) larva: translucent body with big head and short jaws"),
    juv("blue marlin (Makaira nigricans): slim blue-silver body, short bill, tall dark dorsal fin"),
    "side"],
  tiger_shark: [
    `Real adult tiger shark (Galeocerdo cuvier): massive grey-brown shark with bold dark vertical tiger stripes fading on the rear, very broad blunt square snout, large dark eyes, long upper tail lobe. ${SIDE}`,
    fry("tiger shark (Galeocerdo cuvier) pup: small grey shark covered in dark blotchy spots, blunt snout"),
    juv("tiger shark (Galeocerdo cuvier): grey shark with clear dark tiger stripes, broad blunt snout"),
    "side"],
  brydes_whale: [
    `Real adult Bryde's whale (Balaenoptera edeni): long slender dark smoky-grey rorqual, three parallel ridges on top of the rostrum, pale belly with throat grooves, tall falcate dorsal fin set far back, slim flippers, horizontal flukes. ${SIDE}`,
    `Real newborn Bryde's whale calf (Balaenoptera edeni): short smooth grey body, three faint head ridges. ${SIDE}`,
    `Real juvenile Bryde's whale (Balaenoptera edeni): slim grey body, three head ridges, small dorsal fin. ${SIDE}`,
    "side"],
};

// 3D 기준 시트 — v4-build.mjs 가 왼쪽부터 옆 · 위 · 아래 · 앞 순서로 네 칸을 잘라 쓴다(칸 사이 빈 틈이 있어야 나눈다)
// 2026-11-30 1차 12종이 실제로 검수를 통과한 문장(회색 #b8bfc9 · 구분선 없음 · 위/아래 칸은 세로로 머리 위 — v4-build 가 돌려 맞춘다)
export const SHEET_STYLE = "Photorealistic natural-history reference sheet, flat even studio light, plain continuous uniform medium-grey #b8bfc9 background with NO vertical divider lines, NO borders, NO text, NO numbers, NO labels, NO shadows, NO water. Strictly ONE SINGLE HORIZONTAL ROW of exactly 4 side-by-side views of the SAME individual animal across the middle (NEVER stack views vertically): column 1 = exact left side view head RIGHT; column 2 = exact top dorsal view vertical head UP; column 3 = exact bottom ventral view vertical head UP; column 4 = exact front view facing camera. Clear empty grey gaps between the 4 columns, identical scale and markings, all fins, flippers and limbs fully spread, nothing cropped, true anatomical body width in the top, bottom and front views.";

const lead = (adult) => adult.replace(/\s*(Exact side view|Ignore the side-view rule)[^]*$/, "").trim();
export const sheetPrompt = (key) => `${SHEET_STYLE} Subject: ${lead(GALAPAGOS_ART[key][0])}`;

function remakeDoc(keys) {
  return `# 갈라파고스 50종 다시 만들기 (2026-11-30)

> 이 파일은 \`node design/aqua3d-review/galapagos/galapagos-prompts.mjs\` 가 만든다 — 고칠 땐 그 스크립트를 고친다.

## 왜 다시 만드나

1판 모델이 예전 물고기보다 허접해 보였다. 원인:
- 기준 이미지가 위키미디어 야외 사진이었다. 비스듬한 각도 · 박제 표본 · 손그림 · 다른 바다의 종이 섞였고, 배경을 오리다 가장자리가 톱니처럼 되고 물빛이 묻었다.
- 옆모습 한 장으로 몸을 부풀려, 위 · 앞에서 보면 막대처럼 얇고 위 · 아래 면에 무늬가 줄로 번졌다.
- 성체 프롬프트가 "Real adult <이름>, authentic markings" 뿐이라 종의 생김새가 안 나왔다.
- 빌드 방식이 종마다 달랐다(관 · 부피 · 조각 · V4).

## 만드는 법

1. **카드 그림 150장** — \`design/AQUARIUM-ART.md\` 의 물고기 공통 문장 + 표의 설명(갈라파고스 줄). 파일 이름은 key(\`moorish_idol.png\`, \`fry_moorish_idol.png\` …).
   넣기: \`node scripts/aqua-art-sync.mjs <그림 폴더>\`
2. **3D 기준 시트 50장** — 아래 표의 프롬프트(성체 한 장씩). 파일 이름 \`<key>-sheet.png\`, 한 폴더에.
   - 네 칸이 왼쪽부터 **옆 · 위 · 아래 · 앞**(위 · 아래는 세로로 머리 위) 한 줄이어야 하고 칸 사이에 빈 틈이 있어야 한다. 시트는 \`galapagos/sheets/<key>-sheet.png\` 에 둔다.
   - 한 칸만 틀리면 그 칸만 고쳐 다시 뽑는다: \`Correct ONLY the <second> view … keep the other three panels unchanged.\`
3. **빌드** — \`node design/aqua3d-review/galapagos/remake-build.mjs design/aqua3d-review/galapagos/sheets\` (한 종만: \`v4-build.mjs <key> <시트>\`)
   - 시트마다 V4(4방향 visual hull + 사진 투영)로 짓고 \`galapagos/v4-refs/<key>.glb\` · \`<key>-inspect.webp\` 를 만든다. 게임 파일은 건드리지 않는다.
   - 검수(ART-GUIDE 3D 검수 규칙 — 옆 · 위 · 앞 · 비스듬히)를 통과한 key 만 \`node design/aqua3d-review/galapagos/promote-v4-batch.mjs <key…>\` 로 성체 · 치어 · 어린 것 GLB · 2D 카드 · 메타데이터를 한 번에 넣는다.
   - 치어 · 어린 것 GLB 는 성체 시트가 확정된 뒤 같은 방식으로(시트 프롬프트의 Subject 를 치어 · 어린 것 설명으로 바꿔) 만든다.

**더 실사로(큰 종 · 전설 이상)**: 시트 네 칸을 Tripo 다중 뷰(Multiview → 3D)에 넣어 모델을 받고, 큰돌고래 · 매너티처럼 게임 형식으로 굽는다(\`dolphin/dolphin-build.mjs\` · \`manatee/manatee-build.mjs\` — 돌리기 · 삼각형 줄이기 · 뼈 10개). V4 보다 입체가 낫지만 종마다 손이 간다.

**원복**: 게임 GLB 는 \`--live\` 로만 바뀐다. 되돌리려면 \`git checkout HEAD~1 -- public/aqua/models/fish/<key>.glb\`. 카드 그림은 \`git checkout <이전 커밋> -- public/aqua/fish\`.

## 시트 공통 문장

\`\`\`
${SHEET_STYLE}
\`\`\`

## 시트 프롬프트 (${keys.length}장) — 공통 문장 + Subject

| key | Subject |
|---|---|
${keys.map((k) => `| \`${k}\` | ${lead(GALAPAGOS_ART[k][0])} |`).join("\n")}
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { GALAPAGOS_FAMILIES } = await import("../../../src/lib/galapagos.ts");
  const keys = GALAPAGOS_FAMILIES.map((f) => f.key);
  const missing = keys.filter((k) => !GALAPAGOS_ART[k]);
  const extra = Object.keys(GALAPAGOS_ART).filter((k) => !keys.includes(k));
  if (missing.length || extra.length) throw new Error(`설명 없음: ${missing} / 남는 설명: ${extra}`);
  writeFileSync(new URL("./REMAKE.md", import.meta.url), remakeDoc(keys));
  console.log(`galapagos/REMAKE.md ${keys.length}장`);
}
