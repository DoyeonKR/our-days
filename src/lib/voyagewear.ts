/* 바다 여행의 옷장 — 낚시꾼의 머리 · 모자 · 옷 · 가방 · 낚싯대. 순수 데이터와 규칙만(그리기는 voyage3d/hero).
 *   산 것은 커플이 같이 갖고(하트를 같이 쓰니까), 입은 차림은 사람마다 따로다 — 섬 저장은 커플에 한 줄이라 사람 id 로 나눠 적는다.
 *   처음엔 기본 속옷만 입은 맨몸이고, 옷 · 신발 · 소품은 전부 가게에서 산다. 몸(남자 · 여자 · 살갗 · 머리 모양)과 색, 기본 낚싯대만 공짜다.
 *   겉모습만 바뀐다. 능력치는 없다. */

export const SLOTS = ["hair", "hat", "face", "top", "vest", "bottom", "shoes", "back", "rod"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAME: Record<Slot, string> = { hair: "머리", hat: "모자", face: "안경", top: "윗옷", vest: "겉옷", bottom: "바지", shoes: "신발", back: "가방", rod: "낚싯대" };
/** 얻는 길 — price 0 은 처음부터 있다(몸 · 벗기 · 기본 낚싯대). 나머지는 산다. need 가 있으면 해낸 뒤에 살 수 있다 */
export type Need = { lv?: number; found?: number; combo?: number; km?: number };
export type Wear = { key: string; slot: Slot; name: string; price: number; need?: Need; /** 고를 수 있는 색(팔레트 번호) — 없으면 색이 정해진 물건 */ dye?: number };
const W = (slot: Slot, key: string, name: string, price = 0, dye?: number, need?: Need): Wear => ({ slot, key, name, price, dye, need });
export const WEARS: readonly Wear[] = [
  W("hair", "short", "짧은 머리", 0, 1), W("hair", "bob", "단발", 0, 1), W("hair", "pony", "묶은 머리", 0, 2), W("hair", "long", "긴 머리", 0, 1), W("hair", "curl", "곱슬머리", 0, 2), W("hair", "bun", "올림머리", 0, 1),
  W("hair", "twin", "양갈래", 0, 2), W("hair", "buzz", "까까머리", 0, 0), W("hair", "wave", "웨이브 머리", 0, 1), W("hair", "mohawk", "모히칸", 0, 6), W("hair", "braid", "땋은 머리", 0, 3),
  W("hat", "none", "맨머리"), W("hat", "straw", "밀짚모자", 300, 7), W("hat", "cap", "볼캡", 600, 1), W("hat", "bucket", "벙거지", 1500, 8), W("hat", "beanie", "털모자", 3000, 2), W("hat", "rain", "비옷 모자", 5000, 3), W("hat", "captain", "선장 모자", 18000, undefined, { lv: 14 }), W("hat", "bandana", "항해사 두건", 8000, 2, { found: 6 }), W("hat", "crown", "진주 왕관", 60000, undefined, { found: 17 }),
  W("hat", "visor", "썬캡", 900, 11), W("hat", "beret", "베레모", 2200, 2), W("hat", "fedora", "중절모", 4000, 10), W("hat", "pirate", "해적 삼각모", 26000, undefined, { found: 12 }), W("hat", "santa", "산타 모자", 6000, 2), W("hat", "gat", "갓", 15000),
  W("face", "none", "안 쓰기"), W("face", "round", "동그란 안경", 800, 0), W("face", "sun", "선글라스", 4000, 0), W("face", "goggle", "물안경", 9000, 5, { combo: 8 }),
  W("face", "mask", "마스크", 500, 11), W("face", "horn", "뿔테 안경", 1500, 0), W("face", "cat", "고양이눈 안경", 2800, 2), W("face", "heart", "하트 선글라스", 5500, 9), W("face", "patch", "안대", 6500, undefined, { combo: 5 }), W("face", "ski", "스키 고글", 12000, 4, { lv: 10 }), W("face", "mono", "외알 안경", 16000, undefined, { lv: 16 }),
  W("top", "none", "안 입기"), W("top", "tee", "반팔 티", 200, 11), W("top", "stripe", "줄무늬 긴팔", 900, 1), W("top", "check", "체크 남방", 2500, 2), W("top", "hoodie", "후드 티", 6000, 9), W("top", "knit", "꽈배기 니트", 12000, 11), W("top", "rain", "바다 비옷", 15000, 3),
  W("top", "tank", "민소매", 350, 11), W("top", "aloha", "하와이안 셔츠", 1800, 5), W("top", "jersey", "야구 저지", 3500, 1), W("top", "sailor", "세일러 셔츠", 4500, 1), W("top", "turtle", "터틀넥", 8000, 0), W("top", "rash", "래시가드", 2600, 5), W("top", "sweat", "곰돌이 맨투맨", 3200, 7), W("top", "hanbok", "한복 저고리", 7000, 9),
  W("vest", "none", "안 입기"), W("vest", "life", "구명조끼", 1200, 4), W("vest", "pocket", "주머니 조끼", 5000, 8), W("vest", "puffer", "패딩 조끼", 11000, 1), W("vest", "captain", "선장 재킷", 45000, undefined, { lv: 20 }),
  W("vest", "brace", "멜빵", 800, 2), W("vest", "hivis", "안전 조끼", 2500, 3), W("vest", "cardigan", "가디건", 4000, 7), W("vest", "denim", "데님 재킷", 7500, 5), W("vest", "wind", "바람막이", 9500, 4), W("vest", "tux", "턱시도 조끼", 22000, undefined, { lv: 12 }), W("vest", "varsity", "야구 점퍼", 13000, 1), W("vest", "duffle", "떡볶이 코트", 16000, 10),
  W("bottom", "none", "안 입기"), W("bottom", "shorts", "반바지", 200, 8), W("bottom", "jeans", "청바지", 900, 5), W("bottom", "cargo", "주머니 바지", 3000, 10), W("bottom", "wader", "가슴 장화", 14000, 10),
  W("bottom", "bermuda", "체크 반바지", 600, 7), W("bottom", "capri", "7부 바지", 1400, 7), W("bottom", "skirt", "주름 치마바지", 1800, 1), W("bottom", "jogger", "조거 팬츠", 2400, 0), W("bottom", "flare", "나팔바지", 5000, 5), W("bottom", "overall", "멜빵바지", 7500, 5), W("bottom", "camo", "얼룩무늬 바지", 3600, 8), W("bottom", "baji", "한복 바지", 4800, 11),
  W("shoes", "none", "맨발"), W("shoes", "sandal", "샌들", 150, 7), W("shoes", "sneaker", "캔버스 운동화", 700, 0), W("shoes", "boots", "고무장화", 900, 3), W("shoes", "hike", "등산화", 5000, 7),
  W("shoes", "slipper", "슬리퍼", 250, 6), W("shoes", "aqua", "아쿠아슈즈", 1200, 5), W("shoes", "hightop", "하이탑", 1600, 2), W("shoes", "loafer", "로퍼", 3200, 10), W("shoes", "snow", "방한 부츠", 4200, 7), W("shoes", "anklet", "조개 발찌", 7000, undefined, { found: 4 }), W("shoes", "gomu", "고무신", 1800, 11), W("shoes", "fins", "오리발", 3800, 3),
  W("back", "none", "안 메기"), W("back", "pack", "배낭", 4000, 5), W("back", "net", "뜰채", 6000), W("back", "cooler", "아이스박스", 9000, 6), W("back", "guitar", "통기타", 30000), W("back", "shell", "거북 등딱지", 25000, undefined, { km: 60 }),
  W("back", "bag", "낚시 가방", 2500, 8), W("back", "tube", "튜브", 3500, 2), W("back", "trap", "통발", 5000), W("back", "cape", "망토", 14000, 2, { km: 30 }), W("back", "wing", "갈매기 날개", 32000, undefined, { found: 15 }), W("back", "kite", "방패연", 8500, 2),
  W("rod", "classic", "기본 낚싯대"), W("rod", "bamboo", "대나무 낚싯대", 3000), W("rod", "carbon", "카본 낚싯대", 20000), W("rod", "coral", "산호빛 낚싯대", 28000), W("rod", "gold", "황금 낚싯대", 80000, undefined, { lv: 27 }),
  W("rod", "reed", "갈대 낚싯대", 1200), W("rod", "ocean", "바다빛 낚싯대", 6000), W("rod", "cherry", "벚꽃 낚싯대", 12000), W("rod", "night", "밤하늘 낚싯대", 30000, undefined, { combo: 12 }), W("rod", "pearl", "진주 낚싯대", 48000, undefined, { lv: 22 }),
  // 크리스마스(2026-12-31) — 물감 번호가 없는 것은 제 색이 정해져 있다(noelwear.ts OWN). 철이 지나도 그대로 살 수 있다
  W("hat", "antler", "순록 뿔 머리띠", 1800, 10), W("hat", "muffs", "방울 귀마개", 1500, 11), W("hat", "wreath", "호랑가시 화관", 2400), W("hat", "elf", "요정 모자", 2200), W("hat", "treehat", "트리 모자", 2900), W("hat", "snowman", "눈사람 모자", 3000, 2), W("hat", "holly", "호랑가시 산타 모자", 2600),
  W("face", "beard", "산타 수염", 2600), W("face", "rednose", "빨간 코", 600), W("face", "starry", "별 안경", 1400, 3),
  W("top", "nordic", "눈꽃 스웨터", 2400, 2), W("top", "santagirl", "산타걸 윗옷", 3800), W("top", "deer", "순록 후드", 3000, 10), W("top", "elf", "요정 튜닉", 3000),
  W("vest", "santa", "산타 코트", 6800), W("vest", "capelet", "산타걸 케이프", 3800),
  W("bottom", "santapants", "산타 바지", 2400), W("bottom", "santaskirt", "산타걸 치마", 3200), W("bottom", "elftights", "요정 줄무늬 바지", 1600),
  W("shoes", "santaboots", "산타 부츠", 2600), W("shoes", "elfshoe", "요정 신발", 1500), W("shoes", "deershoe", "순록 털슬리퍼", 1400, 10),
  W("back", "sack", "선물 자루", 4200), W("back", "candy", "큰 지팡이 사탕", 2800), W("back", "garland", "크리스마스 리스", 2600),
  // 연말 파티(2027-01-01) — 벨벳 롱드레스 · 벨벳 턱시도 · 겨울밤 롱코트 · 금빛 연말 파티(galawear.ts)
  W("hat", "starpin", "별 머리 장식", 1000),
  W("top", "gown", "벨벳 드레스 윗옷", 3000), W("top", "dressshirt", "나비넥타이 셔츠", 1200), W("top", "sequin", "금빛 반짝이 윗옷", 3200),
  W("vest", "velvetjkt", "벨벳 턱시도 재킷", 4600), W("vest", "longcoat", "털 깃 롱코트", 5600, 11),
  W("bottom", "gownskirt", "벨벳 롱스커트", 3200), W("bottom", "slacks", "턱시도 바지", 1500), W("bottom", "maxi", "새틴 롱스커트", 2200, 0),
  W("shoes", "pumps", "리본 구두", 1500, 0), W("shoes", "patent", "에나멜 구두", 1400), W("shoes", "longboots", "가죽 롱부츠", 2000),
  W("rod", "candycane", "지팡이 사탕 낚싯대", 1700), W("rod", "tinsel", "꼬마전구 낚싯대", 2200),
];
const BY = new Map(WEARS.map((w) => [`${w.slot}:${w.key}`, w]));
export const wearOf = (slot: Slot, key: string): Wear => BY.get(`${slot}:${key}`) ?? WEARS.find((w) => w.slot === slot)!;
export const wearsOf = (slot: Slot) => WEARS.filter((w) => w.slot === slot);
/** 천 색 — 바닷바람에 조금 바랜 색들 */
export const DYES: readonly (readonly [string, number])[] = [["검정", 0x24262b], ["남색", 0x27385a], ["벽돌", 0x9c3d33], ["노랑", 0xd9a62e], ["주황", 0xd0602a], ["파랑", 0x3c5f8e], ["하늘", 0x8fb4c9], ["모래", 0xc9ac7c], ["올리브", 0x6a6b42], ["분홍", 0xcf8f94], ["흙", 0x6b5a48], ["흰색", 0xe9e6de]];
export const HAIRS: readonly (readonly [string, number])[] = [["검정", 0x17130f], ["밤색", 0x3a2417], ["갈색", 0x5c3a22], ["꿀색", 0x8f6334], ["금발", 0xb8935a], ["은색", 0x9a9a98], ["와인", 0x5a1e26], ["청록", 0x24545c]];
export const SKINS: readonly (readonly [string, number])[] = [["밝은", 0xecc4a6], ["살구", 0xdfae8a], ["따뜻한", 0xc99067], ["구릿빛", 0xa56d48], ["갈색", 0x7c4c31], ["짙은", 0x513022]];
export const dyesOf = (slot: Slot) => (slot === "hair" ? HAIRS : DYES);

export type Body = "m" | "f";
export const BODIES: readonly (readonly [Body, string])[] = [["m", "남자"], ["f", "여자"]];
export type Outfit = { body: Body; skin: number } & Record<Slot, readonly [key: string, dye: number]>;
const fit = (o: Record<Slot, string>, skin = 1, dye: Partial<Record<Slot, number>> = {}): Outfit => ({ body: "m", skin, ...Object.fromEntries(SLOTS.map((s) => [s, [o[s], dye[s] ?? wearOf(s, o[s]).dye ?? 0]])) }) as Outfit;
/** 처음 모습 — 기본 속옷만 입은 맨몸과 기본 낚싯대 */
const naked = (body: Body, hair: string): Outfit => ({ ...fit({ hair, hat: "none", face: "none", top: "none", vest: "none", bottom: "none", shoes: "none", back: "none", rod: "classic" }, 1, { hair: 1 }), body });
export const BARE: Record<Body, Outfit> = { m: naked("m", "short"), f: naked("f", "pony") };
/** 남자 ↔ 여자 — 옷은 그대로. 머리 모양은 손대지 않은 처음 머리일 때만 따라 바뀐다 */
export const withBody = (o: Outfit, body: Body): Outfit => ({ ...o, body, hair: o.hair[0] === BARE[o.body].hair[0] ? [BARE[body].hair[0], o.hair[1]] : o.hair });
/** 한 벌로 갖춰 입기 — 이름 붙은 차림. 마음에 드는 것에서 시작해 하나씩 바꾼다 */
/** 크리스마스 옷 — 가게의 '크리스마스' 칸이 갈래를 넘어 이것만 모아 보여 준다(2026-12-31) */
const NOEL = new Set(["hat:antler", "hat:muffs", "hat:wreath", "hat:elf", "hat:treehat", "hat:snowman", "hat:holly", "face:beard", "face:rednose", "face:starry", "top:nordic", "top:santagirl", "top:deer", "top:elf", "vest:santa", "vest:capelet", "bottom:santapants", "bottom:santaskirt", "bottom:elftights", "shoes:santaboots", "shoes:elfshoe", "shoes:deershoe", "back:sack", "back:candy", "back:garland", "rod:candycane", "rod:tinsel", "hat:starpin", "top:gown", "top:dressshirt", "top:sequin", "vest:velvetjkt", "vest:longcoat", "bottom:gownskirt", "bottom:slacks", "bottom:maxi", "shoes:pumps", "shoes:patent", "shoes:longboots"]);
export const isNoel = (w: Wear) => NOEL.has(`${w.slot}:${w.key}`), NOEL_WEARS: readonly Wear[] = WEARS.filter(isNoel);
export const isNoelLook = (o: Outfit) => SLOTS.filter((s) => NOEL.has(`${s}:${o[s][0]}`)).length >= 2;
export const LOOKS: readonly { name: string; outfit: Outfit }[] = [
  { name: "첫 출항", outfit: fit({ hair: "short", hat: "straw", face: "none", top: "stripe", vest: "life", bottom: "jeans", shoes: "boots", back: "none", rod: "classic" }, 1, { top: 11 }) }, { name: "바닷가 산책", outfit: fit({ hair: "bob", hat: "none", face: "none", top: "tee", vest: "life", bottom: "shorts", shoes: "sneaker", back: "none", rod: "classic" }, 0, { vest: 6, shoes: 11 }) }, { name: "동네 낚시", outfit: fit({ hair: "curl", hat: "cap", face: "round", top: "stripe", vest: "none", bottom: "jeans", shoes: "boots", back: "none", rod: "classic" }, 2, { hat: 8, top: 3, shoes: 8 }) }, { name: "여름 휴가", outfit: fit({ hair: "pony", hat: "straw", face: "none", top: "tee", vest: "none", bottom: "jeans", shoes: "sneaker", back: "none", rod: "classic" }, 1, { top: 2, bottom: 1 }) },
  { name: "비 오는 부두", outfit: fit({ hair: "short", hat: "rain", face: "none", top: "rain", vest: "none", bottom: "wader", shoes: "boots", back: "net", rod: "bamboo" }, 1, { bottom: 8 }) },
  { name: "겨울 방파제", outfit: fit({ hair: "bob", hat: "beanie", face: "round", top: "knit", vest: "puffer", bottom: "cargo", shoes: "hike", back: "cooler", rod: "classic" }, 0) },
  { name: "떠돌이 악사", outfit: fit({ hair: "curl", hat: "bucket", face: "sun", top: "check", vest: "none", bottom: "jeans", shoes: "hike", back: "guitar", rod: "bamboo" }, 3, { bottom: 1 }) },
  { name: "선장님", outfit: fit({ hair: "short", hat: "captain", face: "none", top: "knit", vest: "captain", bottom: "cargo", shoes: "hike", back: "none", rod: "carbon" }, 2, { bottom: 0, shoes: 0, hair: 5 }) },
  { name: "바다의 전설", outfit: fit({ hair: "long", hat: "crown", face: "none", top: "stripe", vest: "captain", bottom: "jeans", shoes: "boots", back: "shell", rod: "gold" }, 1, { bottom: 1, shoes: 0, top: 1 }) },
  { name: "하와이 휴가", outfit: fit({ hair: "wave", hat: "visor", face: "heart", top: "aloha", vest: "none", bottom: "bermuda", shoes: "slipper", back: "tube", rod: "ocean" }, 2, { hair: 3 }) },
  { name: "항구 멋쟁이", outfit: fit({ hair: "short", hat: "fedora", face: "horn", top: "turtle", vest: "cardigan", bottom: "flare", shoes: "loafer", back: "bag", rod: "cherry" }, 1, { bottom: 0 }) },
  { name: "방파제 산책", outfit: fit({ hair: "pony", hat: "beret", face: "none", top: "sailor", vest: "none", bottom: "skirt", shoes: "hightop", back: "none", rod: "reed" }, 0, { hair: 1 }) },
  { name: "해적 선장", outfit: fit({ hair: "braid", hat: "pirate", face: "patch", top: "stripe", vest: "tux", bottom: "capri", shoes: "snow", back: "cape", rod: "night" }, 3, { top: 11, bottom: 0, shoes: 0, hair: 0 }) },
  { name: "한양 나들이", outfit: fit({ hair: "short", hat: "gat", face: "none", top: "hanbok", vest: "none", bottom: "baji", shoes: "gomu", back: "kite", rod: "bamboo" }, 1, { top: 6, hair: 0 }) },
  { name: "첫눈 오는 날", outfit: fit({ hair: "wave", hat: "santa", face: "none", top: "sweat", vest: "duffle", bottom: "jeans", shoes: "snow", back: "none", rod: "cherry" }, 0, { shoes: 7 }) },
  { name: "야구장 가는 날", outfit: fit({ hair: "pony", hat: "cap", face: "none", top: "sweat", vest: "varsity", bottom: "camo", shoes: "hightop", back: "none", rod: "carbon" }, 1, { top: 11, hat: 1 }) },
  { name: "잠수 교실", outfit: fit({ hair: "buzz", hat: "none", face: "goggle", top: "rash", vest: "none", bottom: "shorts", shoes: "fins", back: "tube", rod: "ocean" }, 2, { bottom: 0, back: 3 }) },
  { name: "산타", outfit: fit({ hair: "short", hat: "holly", face: "beard", top: "turtle", vest: "santa", bottom: "santapants", shoes: "santaboots", back: "sack", rod: "candycane" }, 1, { top: 11 }) },
  { name: "산타걸", outfit: { ...fit({ hair: "long", hat: "holly", face: "none", top: "santagirl", vest: "capelet", bottom: "santaskirt", shoes: "santaboots", back: "none", rod: "candycane" }, 1, {}), body: "f" } },
  { name: "빨간 코 순록", outfit: fit({ hair: "bob", hat: "antler", face: "rednose", top: "deer", vest: "none", bottom: "jogger", shoes: "deershoe", back: "garland", rod: "reed" }, 1, { hat: 10, top: 10, bottom: 10, shoes: 10 }) },
  { name: "산타의 요정", outfit: fit({ hair: "short", hat: "elf", face: "none", top: "elf", vest: "none", bottom: "elftights", shoes: "elfshoe", back: "candy", rod: "tinsel" }, 0, {}) },
  { name: "눈 오는 저녁", outfit: { ...fit({ hair: "bob", hat: "muffs", face: "none", top: "nordic", vest: "none", bottom: "skirt", shoes: "snow", back: "none", rod: "tinsel" }, 1, { hat: 11, top: 2, bottom: 1, shoes: 11 }), body: "f" } },
  { name: "벨벳 롱드레스", outfit: { ...fit({ hair: "bun", hat: "none", face: "none", top: "gown", vest: "none", bottom: "gownskirt", shoes: "pumps", back: "none", rod: "tinsel" }, 0, { shoes: 0 }), body: "f" } },
  { name: "벨벳 턱시도", outfit: fit({ hair: "short", hat: "none", face: "none", top: "dressshirt", vest: "velvetjkt", bottom: "slacks", shoes: "patent", back: "none", rod: "tinsel" }, 1, {}) },
  { name: "겨울밤 롱코트", outfit: { ...fit({ hair: "long", hat: "none", face: "none", top: "turtle", vest: "longcoat", bottom: "slacks", shoes: "longboots", back: "none", rod: "candycane" }, 1, { top: 0, vest: 11 }), body: "f" } },
  { name: "금빛 연말 파티", outfit: { ...fit({ hair: "wave", hat: "starpin", face: "none", top: "sequin", vest: "none", bottom: "maxi", shoes: "pumps", back: "none", rod: "tinsel" }, 2, { bottom: 0, shoes: 0 }), body: "f" } },
];
/** 가진 것만으로 섞어 입기 — 몸은 그대로 둔다 */
export function shuffle(o: Outfit, own: readonly string[], rnd: () => number): Outfit {
  const out = { ...o }, any = <X,>(a: readonly X[]) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
  for (const s of SLOTS) { if (s === "hair") continue; const w = any(wearsOf(s).filter((x) => hasWear(x, own))); out[s] = [w.key, w.dye === undefined ? 0 : Math.floor(rnd() * DYES.length) % DYES.length]; }
  return out;
}
/** 안 가진 옷은 벗긴다 — 저장이 어떻든 산 것만 입고 있다 */
export const ownedOnly = (o: Outfit, own: readonly string[]): Outfit => { const out = { ...o }; for (const s of SLOTS) if (!hasWear(wearOf(s, o[s][0]), own)) out[s] = BARE[o.body][s]; return out; };
const int = (v: unknown, n: number, d: number) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < n ? v : d);
/** 저장된 차림 읽기 — 모르는 옷 · 틀린 색은 base 의 것으로 */
export function outfitFrom(v: unknown, base: Outfit): Outfit {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, out = { ...base, body: o.body === "m" || o.body === "f" ? o.body : base.body, skin: int(o.skin, SKINS.length, base.skin) } as Outfit;
  for (const s of SLOTS) { const p = o[s]; if (!Array.isArray(p) || typeof p[0] !== "string" || !BY.has(`${s}:${p[0]}`)) continue; out[s] = [p[0], int(p[1], dyesOf(s).length, wearOf(s, p[0]).dye ?? 0)]; }
  return out;
}
export const sameOutfit = (a: Outfit, b: Outfit) => a.body === b.body && a.skin === b.skin && SLOTS.every((s) => a[s][0] === b[s][0] && a[s][1] === b[s][1]);

export type Deeds = { level: number; found: number; combo: number; km: number };
export const needMet = (n: Need | undefined, d: Deeds) => !n || ((n.lv ?? 0) <= d.level && (n.found ?? 0) <= d.found && (n.combo ?? 0) <= d.combo && (n.km ?? 0) <= d.km);
export const needText = (n: Need): string => (n.lv ? `낚시 Lv.${n.lv}` : n.found ? `낚시터 ${n.found}곳 찾기` : n.combo ? `물길 ${n.combo}번 잇기` : `${n.km}km 항해`);
export const wearId = (w: Pick<Wear, "slot" | "key">) => `${w.slot}:${w.key}`;
/** 지금 입을 수 있나 — 공짜거나 샀거나 */
export const hasWear = (w: Wear, own: readonly string[]) => w.price === 0 || own.includes(wearId(w));
/** 이 차림을 입으려면 — 새로 사야 할 것 · 값 · 못 입는 까닭 */
export function fitting(o: Outfit, own: readonly string[], d: Deeds, coins: number): { buy: Wear[]; cost: number; why: string | null } {
  const miss = SLOTS.map((s) => wearOf(s, o[s][0])).filter((w) => !hasWear(w, own)), lock = miss.find((w) => !needMet(w.need, d)), cost = miss.reduce((n, w) => n + w.price, 0);
  return { buy: miss, cost, why: lock ? `${lock.name} · ${needText(lock.need!)}` : cost > coins ? `하트가 ${(cost - coins).toLocaleString()} 모자라요` : null };
}
export const WEAR_IDS: ReadonlySet<string> = new Set(WEARS.filter((w) => w.price > 0).map(wearId));
