import LINES from './mouth-lines.json' with { type: 'json' };
// 종마다 다른 입(2026-12-29) — 입 길이 · 자리 · 벌리는 각 · 이빨 · 혀 · 살빛. 짓는 코드는 mouth.ts, 여기는 표만 있다.
// 이빨은 실제 종의 것을 따른다: 백상아리는 넓은 삼각 톱니가 여러 줄, 범고래는 같은 크기의 굵은 원뿔이 맞물리고, 곰은 송곳니 넷 뒤가 비었다가 어금니가 난다.
// 길이 칸(len · back · drop · push · bare)은 몸길이의 몫, 이빨 길이는 입 길이의 몫, 각은 도(°).

export type ToothRow = {
  jaw: "up" | "lo"; /** 한쪽 개수 */ n: number; /** 잇몸 줄에서의 자리 — 0 앞 가운데, 1 입꼬리 */ from: number; to: number;
  /** 길이(입 길이의 몫) · 폭(길이의 몫) */ h: number; w: number;
  shape: "cone" | "blade" | "peg" | "molar" | "bristle" | "baleen";
  /** 뒤로 기운 정도 · 끝이 뒤로 휜 정도 · 바깥으로 벌어진 정도 */ lean?: number; hook?: number; splay?: number;
  /** 안쪽 줄(잇몸 폭의 몫) */ inset?: number; /** 앞 · 가운데 · 뒤의 크기 */ size?: readonly [number, number, number]; /** 유난히 큰 이 — 번호: 배수 */ big?: Readonly<Record<number, number>>;
  /** 크기가 들쭉날쭉한 정도 */ uneven?: number; /** 윗니와 마주 선다(기본은 반 칸 어긋나 맞물린다) */ pair?: boolean };
export type MouthLook = {
  /** 입꼬리까지 · 주둥이 끝에서 물러난 자리 · 코끝보다 처진 만큼 */ len: number; back: number; drop: number;
  /** 입꼬리가 앞보다 오른(+) 만큼 · 입술 선의 굽이(입 길이의 몫) */ rise: number; bow: number;
  /** 아래턱 · 위턱이 벌어지는 각 */ low: number; up: number; /** 빨아들일 때 입이 앞으로 나온다 · 상어처럼 윗잇몸이 드러난다 */ push?: number; bare?: number;
  /** 잰 입술 선 — [몸 앞 끝에서 뒤로, 높이] 앞에서 입꼬리까지. 있으면 len · back · drop · rise · bow 대신 쓴다 */ seam?: readonly (readonly [number, number])[];
  /** 벌린 채 지은 것을 다물려 구운 모습(mouth-lines.json 의 shut) — 입술 폭을 바깥에서 잰다 */ shut?: boolean;
  /** 이보다 얇은 것은 머리로 치지 않는다(수염 · 부리) · 입꼬리 볼살이 덮는 몫 */ solid?: number; /** 바닥을 입술 선보다 이만큼(몸길이의 몫) 낮춰 깐다 — 아귀 아래턱은 살갗 그림의 이빨 사이가 뚫려 있어, 선에 맞춘 바닥 가장자리가 이빨 위에 검은 실로 떠 보였다 */ sink?: number; cheek?: number;
  dome: number; gumWidth?: number; ribs?: number;
  lip: number; gum: number; roof: number; floor?: number; throat: number; enamel?: number; root?: number;
  tongue?: { len: number; w: number; fat: number; color: number; notch?: boolean };
  teeth: readonly ToothRow[] };

const both = (row: Omit<ToothRow, "jaw">, lower: Partial<ToothRow> = {}): ToothRow[] => [{ ...row, jaw: "up" }, { ...row, jaw: "lo", ...lower }];

// ── 상어 — 주둥이 밑의 입. 윗잇몸이 앞으로 밀려 나오고, 삼각 이빨이 뒤에 몇 줄 더 누워 있다
const shark = (o: Partial<MouthLook> & { n?: number; h?: number; w?: number; hook?: number; lower?: number }): MouthLook => {
  const { n = 12, h = 0.17, w = 0.95, hook = 0.05, lower = 0.55, ...rest } = o;
  return { len: 0.085, back: 0.045, drop: 0, rise: 0.22, bow: -0.06, low: 34, up: 13, bare: 0.006, dome: 0.42, gumWidth: 1.15, lip: 0xb3aaa5, gum: 0xb57f7b, roof: 0xd3aca4, cheek: 0.26, throat: 0x2a0a0c, enamel: 0xf7f4ea, root: 0xe6dcc6,
    teeth: [
      { jaw: "up", n, from: 0.03, to: 0.93, h, w, shape: "blade", hook, lean: 0.05, size: [1, 0.92, 0.42] },
      { jaw: "up", n: n - 1, from: 0.07, to: 0.88, h: h * 0.8, w, shape: "blade", hook, lean: 0.75, inset: 0.75, size: [1, 0.9, 0.4] },
      { jaw: "lo", n, from: 0.03, to: 0.92, h: h * 0.86, w: lower, shape: "blade", hook: 0.1, lean: 0.1, size: [1, 0.9, 0.4] },
      { jaw: "lo", n: n - 1, from: 0.07, to: 0.87, h: h * 0.7, w: lower, shape: "blade", hook: 0.1, lean: 0.8, inset: 0.75, size: [1, 0.9, 0.4] }], ...rest };
};
// ── 이빨고래 — 같은 모양의 원뿔이 맞물린다. 큰 분홍 혀
const whale = (n: number, h: number, w: number, o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.13, back: 0, drop: 0.012, rise: -0.05, bow: 0.05, low: 33, up: 6, dome: 0.4, lip: 0x3a2f30, gum: 0xd58d8a, roof: 0xdba09a, floor: 0xcd8986, throat: 0x39100f, enamel: 0xf0e6cd, root: 0xd9c69b,
  tongue: { len: 0.8, w: 0.74, fat: 0.75, color: 0xc97f80 }, teeth: both({ n, from: 0.05, to: 0.86, h, w, shape: "cone", hook: 0.3, lean: 0.1, size: [0.75, 1, 0.8], uneven: 0.06 }), ...o });
// ── 짐승 — 앞니 여섯, 송곳니 넷, 빈 틈, 어금니
const beast = (canine: number, cheek: ToothRow["shape"], cheeks: number, o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.07, back: 0, drop: 0.02, rise: -0.12, bow: -0.04, low: 38, up: 8, dome: 0.5, ribs: 7, lip: 0x1c1617, gum: 0xb0646a, roof: 0xb9777a, floor: 0xa9626a, throat: 0x240a0d, enamel: 0xf2ead2, root: 0xd8bd84,
  tongue: { len: 0.86, w: 0.66, fat: 0.7, color: 0xc27a80 },
  teeth: [
    { jaw: "up", n: 3, from: 0.02, to: 0.13, h: canine * 0.34, w: 0.75, shape: "peg", lean: 0 }, { jaw: "lo", n: 3, from: 0.02, to: 0.12, h: canine * 0.28, w: 0.75, shape: "peg", lean: 0, pair: true },
    { jaw: "up", n: 1, from: 0.27, to: 0.27, h: canine, w: 0.42, shape: "cone", hook: 0.28, lean: -0.05, splay: 0.12, uneven: 0 }, { jaw: "lo", n: 1, from: 0.2, to: 0.2, h: canine * 0.92, w: 0.42, shape: "cone", hook: 0.32, lean: -0.05, splay: 0.16, uneven: 0, pair: true },
    { jaw: "up", n: cheeks, from: 0.45, to: 0.88, h: canine * 0.42, w: 0.95, shape: cheek, size: [0.7, 0.9, 1.1], lean: 0.05 }, { jaw: "lo", n: cheeks, from: 0.43, to: 0.86, h: canine * 0.4, w: 0.95, shape: cheek, size: [0.7, 0.9, 1.1], lean: 0.05 }], ...o });
// ── 삼키는 입 — 크고 둥글게 벌어지고 앞으로 나온다. 이빨 대신 까슬까슬한 띠(잔 바늘이 몇 줄)
const gulp = (o: Partial<MouthLook> & { canines?: number; bristles?: number; h?: number } = {}): MouthLook => {
  const { canines = 0, bristles = 22, h = 0.035, ...rest } = o;
  const pad: ToothRow[] = bristles ? [0, 0.4, 0.8].flatMap((inset) => both({ n: bristles, from: 0.02, to: 0.78, h, w: 0.45, shape: "bristle", hook: 0.4, inset, uneven: 0.4 })) : [];
  return { len: 0.1, back: 0, drop: 0.004, rise: -0.28, bow: 0.02, low: 42, up: 13, push: 0.014, dome: 0.55, lip: 0x8f7a68, gum: 0xd9a48f, roof: 0xe2bba6, floor: 0xd8a998, throat: 0x3a1512, tongue: { len: 0.6, w: 0.42, fat: 0.5, color: 0xdcb0a0 },
    teeth: [...pad, ...(canines ? both({ n: canines, from: 0.05, to: 0.4, h: h * 3.4, w: 0.4, shape: "cone", hook: 0.35, uneven: 0.4 }) : [])], ...rest };
};
// ── 쫓아가 무는 물고기 — 작은 원뿔이 한 줄로 촘촘하다
const biter = (n: number, h: number, o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.085, back: 0, drop: 0.004, rise: -0.3, bow: 0.02, low: 31, up: 9, dome: 0.5, lip: 0x7d7672, gum: 0xb98d85, roof: 0xc4a096, throat: 0x2a1212, tongue: { len: 0.65, w: 0.36, fat: 0.55, color: 0xb99088 },
  teeth: both({ n, from: 0.03, to: 0.9, h, w: 0.42, shape: "cone", hook: 0.3, lean: 0.2, size: [1, 0.9, 0.6], uneven: 0.25 }), ...o });
// ── 송곳니 — 길이가 제각각인 긴 바늘이 드문드문
const fanged = (n: number, h: number, big: Readonly<Record<number, number>>, o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.1, back: 0, drop: 0.004, rise: -0.18, bow: 0.02, low: 36, up: 12, dome: 0.45, lip: 0x6e6460, gum: 0xb5847c, roof: 0xc49a90, throat: 0x240e0e, tongue: { len: 0.55, w: 0.32, fat: 0.5, color: 0xb98d86 },
  teeth: [...both({ n, from: 0.03, to: 0.88, h, w: 0.26, shape: "cone", hook: 0.35, lean: 0.12, big, uneven: 0.45 }), ...both({ n: n + 6, from: 0.05, to: 0.9, h: h * 0.3, w: 0.4, shape: "bristle", inset: 0.5, uneven: 0.4 })], ...o });
// ── 청새치 무리 — 부리는 그대로 있고 아래턱만 열린다. 이빨은 사포 같은 잔 돌기
const billed = (o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.085, back: 0, solid: 0.024, drop: 0, rise: -0.02, bow: -0.02, low: 26, up: 0, dome: 0.4, lip: 0x55606b, gum: 0xa07f7d, roof: 0xb3928c, throat: 0x261213, tongue: { len: 0.55, w: 0.36, fat: 0.5, color: 0xa98680 },
  teeth: [0, 0.45].flatMap((inset) => both({ n: 26, from: 0.02, to: 0.9, h: 0.03, w: 0.55, shape: "bristle", inset, uneven: 0.3 })), ...o });
// ── 수염고래 — 이빨이 없고 윗잇몸에 수염판이 빗살처럼 늘어선다
const baleen = (plate: number, comb: number, fringe: number, o: Partial<MouthLook> = {}): MouthLook => ({
  len: 0.17, back: 0, drop: 0.01, rise: -0.14, bow: 0.13, low: 40, up: 5, dome: 0.42, lip: 0x3b4148, gum: 0xc79a95, roof: 0xd6aaa3, floor: 0xb98a88, throat: 0x2d1212, enamel: fringe, root: comb,
  tongue: { len: 0.75, w: 0.8, fat: 0.6, color: 0xb98688 }, teeth: [{ jaw: "up", n: 46, from: 0.1, to: 0.97, h: plate, w: 0.16, shape: "baleen", lean: 0.05, splay: 0, size: [0.45, 1, 0.8], uneven: 0.05 }], ...o });

const TROUT = { lip: 0x8b8272, gum: 0xb9a49c, roof: 0xcbb8b0, throat: 0x2b1a18, tongue: { len: 0.7, w: 0.4, fat: 0.7, color: 0xb7a29a } } as const;
const trout = (o: Partial<MouthLook> = {}): MouthLook => { const m = biter(13, 0.075, { ...TROUT, len: 0.095, rise: -0.2, ...o }); return { ...m, teeth: [...m.teeth, { jaw: "lo", n: 5, from: 0.12, to: 0.45, h: 0.055, w: 0.45, shape: "cone", hook: 0.6, inset: 2.1 }] }; }; // 혀에도 이가 난다
const tuna = (o: Partial<MouthLook> = {}): MouthLook => biter(22, 0.045, { gum: 0x6d5a60, roof: 0x7a666a, floor: 0x5f4e54, throat: 0x130c10, lip: 0x4a4f58, tongue: { len: 0.7, w: 0.5, fat: 0.6, color: 0x6a565c }, ...o });
const seal = (o: Partial<MouthLook> = {}): MouthLook => beast(0.24, "cone", 5, { len: 0.075, drop: 0.018, low: 40, tongue: { len: 0.85, w: 0.6, fat: 0.65, color: 0xc98488, notch: true }, ...o });
const DEEP = { lip: 0x17131a, gum: 0x241a22, roof: 0x2c2029, floor: 0x20171f, throat: 0x050305, enamel: 0xe6e5da, root: 0xb7b6a8 } as const;

export const MOUTHS: Readonly<Record<string, MouthLook>> = {
  // 상어
  great_white: shark({ n: 13, h: 0.19, w: 1, lower: 0.62, low: 34, up: 15, bare: 0.008 }),
  tiger_shark: shark({ n: 11, h: 0.17, w: 1.25, hook: 0.55, lower: 1.1, back: 0.03, len: 0.09, lip: 0x8f8a80 }), // 비스듬히 휜 닭볏 모양
  blue_shark: shark({ n: 14, h: 0.14, w: 0.8, hook: 0.35, lower: 0.42, back: 0.055, lip: 0x8a93a3, gum: 0xc98686 }),
  hammerhead: shark({ n: 13, h: 0.12, w: 0.85, hook: 0.4, back: 0.05, len: 0.06, low: 30 }),
  scalloped_hammerhead: shark({ n: 12, h: 0.12, w: 0.7, hook: 0.45, back: 0.05, len: 0.06, low: 30 }),
  leopard_shark: shark({ n: 16, h: 0.07, w: 0.8, hook: 0.2, back: 0.05, len: 0.06, low: 26, up: 7, bare: 0.002 }),
  // 폴스만(2026-12-31) — 칠성상어 아랫니는 빗처럼 넓고, 환도상어는 입이 작다
  sevengill_shark: shark({ n: 10, h: 0.11, w: 1.15, hook: 0.45, lower: 0.9 }), thresher_shark: shark({ n: 20, h: 0.07, w: 0.7, hook: 0.2, lower: 0.6, len: 0.045 }),
  puffadder_shyshark: shark({ n: 22, h: 0.045, w: 0.6, lower: 0.8, len: 0.05, low: 24, up: 5, bare: 0 }), pyjama_shark: shark({ n: 20, h: 0.05, w: 0.6, lower: 0.8, len: 0.055, low: 24, up: 5, bare: 0 }),
  galapagos_shark: shark({ n: 13, h: 0.16, w: 0.9, hook: 0.12, lower: 0.45 }),
  blacktip_reef_shark: shark({ n: 12, h: 0.14, w: 0.7, hook: 0.25, lower: 0.4 }),
  whitetip_reef_shark: shark({ n: 18, h: 0.085, w: 0.65, hook: 0.2, lower: 0.6, back: 0.035, low: 28 }),
  silky_shark: shark({ n: 14, h: 0.14, w: 0.75, hook: 0.35, lower: 0.35 }),
  nurse_shark: { ...shark({ low: 24, up: 5, bare: 0, back: 0.028, len: 0.045, lip: 0xa58a70 }), push: 0.004, teeth: [0, 0.6, 1.2].flatMap((inset) => both({ n: 14, from: 0.03, to: 0.85, h: 0.06, w: 1, shape: "molar", inset })) }, // 으깨는 잔 이빨
  frilled_shark: { ...shark({ back: 0.004, len: 0.1, rise: -0.05, bow: 0, low: 40, up: 14, bare: 0, lip: 0x4a4038, gum: 0xd8b6a8, roof: 0xe0c4b6 }), teeth: [0, 0.8, 1.6].flatMap((inset) => both({ n: 12, from: 0.04, to: 0.92, h: 0.075, w: 0.32, shape: "cone", hook: 0.7, lean: 0.35, inset, uneven: 0.05 })) }, // 흰 세 갈래 갈고리가 줄줄이
  sawshark: { ...shark({ solid: 0.02, back: 0.03, len: 0.045, low: 22, up: 0, bare: 0 }), teeth: both({ n: 14, from: 0.03, to: 0.85, h: 0.07, w: 0.6, shape: "bristle" }) },
  // 고래
  orca: whale(12, 0.105, 0.55),
  pilot_whale: whale(8, 0.07, 0.6, { len: 0.1, drop: 0.03, lip: 0x26262a }),
  sperm_whale: { ...whale(20, 0.05, 0.55, { len: 0.2, back: 0.055, drop: -0.018, rise: 0.02, bow: -0.01, low: 38, up: 0, lip: 0xc9c3be, gum: 0xe3d5cf, roof: 0xe9dcd6, floor: 0xe0cfc9 }), teeth: [{ jaw: "lo", n: 20, from: 0.05, to: 0.9, h: 0.05, w: 0.62, shape: "peg", hook: 0.15, pair: true }] }, // 이빨은 아래턱에만, 입술 안쪽이 희다
  bottlenose_dolphin: whale(22, 0.036, 0.55, { len: 0.125, drop: 0.004, bow: 0.03, low: 29, up: 4 }),
  spotted_dolphin: whale(26, 0.03, 0.5, { len: 0.13, drop: 0.004, bow: 0.03, low: 28, up: 4 }),
  beluga: { ...whale(9, 0.055, 0.8, { len: 0.085, drop: 0.03, lip: 0xd9d3cb, low: 28 }), teeth: both({ n: 9, from: 0.08, to: 0.8, h: 0.055, w: 0.8, shape: "peg" }) }, // 닳아서 뭉툭하다
  // 짐승
  polar_bear: beast(0.25, "molar", 4, { len: 0.075, drop: 0.022, low: 42, up: 10, gum: 0x6a4650, roof: 0x6d4d58, floor: 0x5d404a, throat: 0x140a0e, tongue: { len: 0.95, w: 0.62, fat: 0.7, color: 0x8b6175 } }), // 입술 · 잇몸이 검고 혀가 푸르죽죽하다
  otter: beast(0.2, "molar", 3, { len: 0.05, drop: 0.012, gum: 0xc07a7c }),
  sea_otter: beast(0.15, "molar", 4, { len: 0.05, drop: 0.014, low: 34, gum: 0xb56f74 }), // 조개를 깨는 둥근 어금니
  walrus: { ...beast(0.1, "peg", 3, { len: 0.055, drop: 0.03, low: 24, up: 3, lip: 0x4a3530 }), teeth: both({ n: 4, from: 0.4, to: 0.85, h: 0.05, w: 1, shape: "peg" }) }, // 엄니는 몸에 있다
  spotted_seal: seal({ len: 0.06, drop: 0.014 }), elephant_seal: seal({ len: 0.07, low: 44 }),
  clawless_otter: beast(0.17, "molar", 4, { len: 0.05, drop: 0.013, gum: 0xbb767a }), common_dolphin: whale(30, 0.026, 0.5, { len: 0.12, drop: 0.004, bow: 0.03, low: 28, up: 4 }),
  southern_right_whale: baleen(0.24, 0x26262a, 0x4a4a4c, { len: 0.2 }),
  fur_seal: seal({}), galapagos_fur_seal: seal({}),
  steller_sea_lion: seal({ len: 0.085, low: 42 }), japanese_sea_lion: seal({ len: 0.08 }), galapagos_sea_lion: seal({ len: 0.08 }),
  // 다랑어 · 방어
  bluefin: tuna(), yellowfin_tuna: tuna(), wahoo: { ...tuna({ len: 0.1, low: 30 }), teeth: both({ n: 20, from: 0.02, to: 0.95, h: 0.065, w: 0.85, shape: "blade", lean: 0, uneven: 0.05 }) }, // 가위처럼 맞물리는 납작한 삼각
  striped_bonito: biter(12, 0.085, { len: 0.095, gum: 0x8d7476 }), spanish_mackerel: { ...tuna({ len: 0.095 }), teeth: both({ n: 15, from: 0.03, to: 0.92, h: 0.08, w: 0.6, shape: "blade", uneven: 0.12 }) },
  yellowtail: biter(24, 0.03, { len: 0.075 }), yellowtail_amberjack: biter(24, 0.03, { len: 0.075 }), amberjack: biter(24, 0.03, { len: 0.08 }),
  giant_trevally: { ...biter(12, 0.075, { len: 0.085, rise: -0.42, low: 34, push: 0.008, gum: 0xc7a49a }), lip: 0x8d938f }, skygazer: biter(18, 0.03, { len: 0.075, rise: -0.6 }),
  dolphinfish: biter(22, 0.04, { len: 0.08, rise: -0.35, gum: 0xc9a59b }), toothfish: { ...biter(11, 0.095, { len: 0.11, low: 38 }) },
  marlin: billed(), blue_marlin: billed(), sailfish: billed(), swordfish: { ...billed(), teeth: [] }, // 황새치는 다 크면 이빨이 없다
  // 송어 · 처럼 흐르는 물의 사냥꾼
  rainbow_trout: trout(), brown_trout: trout({ len: 0.1 }), char: trout({ len: 0.1, roof: 0xd9c9c0 }), korean_piscivorous_chub: { ...biter(0, 0, { len: 0.085, rise: -0.4 }), teeth: [] },
  // 송곳니
  snakehead: fanged(8, 0.11, { 2: 1.5, 4: 1.3 }, { len: 0.105, rise: -0.3, gum: 0xc99b8d, roof: 0xd8b3a4 }), mandarin_fish: fanged(9, 0.09, { 0: 1.8, 1: 1.6 }, { len: 0.11, rise: -0.45, low: 40, push: 0.01, roof: 0xdcb9aa }),
  barracuda: fanged(9, 0.13, { 0: 1.5, 1: 1.4, 4: 1.25 }, { len: 0.12, rise: -0.06, low: 32, up: 10, lip: 0x8a9298 }), hairtail: fanged(8, 0.12, { 0: 2, 1: 1.7 }, { len: 0.075, rise: -0.05, lip: 0xaab3bb }),
  moray: { ...fanged(10, 0.12, { 0: 1.25, 2: 1.3 }, { len: 0.09, rise: -0.06, low: 38, up: 16, roof: 0xe3d3bd, gum: 0xd6bfa6, floor: 0xd9c6ae, throat: 0x2a1812, lip: 0x7b6a52 }), tongue: undefined }, // 혀가 거의 없고 입천장 가운데에도 송곳니가 선다
  ribbon_eel: { ...fanged(9, 0.09, {}, { len: 0.035, rise: -0.05, low: 34, up: 16, roof: 0xe0cbb6 }), tongue: undefined }, eel: { ...biter(20, 0.03, { len: 0.055, rise: -0.05, low: 28 }), tongue: undefined },
  viperfish: { ...fanged(0, 0, {}, { ...DEEP, len: 0.075, rise: -0.1, low: 62, up: 22 }), tongue: undefined, teeth: [
    { jaw: "up", n: 5, from: 0.04, to: 0.72, h: 0.3, w: 0.13, shape: "cone", hook: 0.3, lean: 0.05, size: [1.5, 0.9, 0.5], uneven: 0.3 }, { jaw: "lo", n: 4, from: 0.02, to: 0.6, h: 0.4, w: 0.12, shape: "cone", hook: 0.35, lean: 0.1, size: [1.5, 0.7, 0.45], uneven: 0.25, pair: true }] }, common_fangtooth: { ...fanged(0, 0, {}, { ...DEEP, len: 0.13, rise: -0.2, low: 42, up: 11 }), tongue: undefined, teeth: [ // 아래 앞니 둘이 유난히 크다 — 다물면 뇌 옆의 홈에 들어간다
    { jaw: "up", n: 4, from: 0.06, to: 0.62, h: 0.26, w: 0.26, shape: "cone", hook: 0.2, lean: 0, size: [1.3, 1, 0.55], uneven: 0.25 }, { jaw: "lo", n: 4, from: 0.07, to: 0.62, h: 0.3, w: 0.26, shape: "cone", hook: 0.22, lean: 0.05, size: [1.9, 0.8, 0.5], uneven: 0.2, pair: true }] },
  antarctic_dragonfish: fanged(13, 0.07, {}, { len: 0.13, rise: -0.12 }), alligator_gar: fanged(16, 0.06, { 3: 1.6, 7: 1.5, 11: 1.5 }, { len: 0.16, rise: -0.05, bow: 0, low: 27, up: 9, gum: 0xcfae9f, lip: 0x6e6a55 }),
  coelacanth: fanged(6, 0.09, { 1: 1.3 }, { len: 0.09, rise: -0.3, roof: 0xb79d9a, lip: 0x4a566b }), anglerfish: { ...fanged(0, 0, {}, { ...DEEP, lip: 0x3a1d16, gum: 0x3a1a18, roof: 0x3d2320, floor: 0x2c1512, throat: 0x0d0505, sink: 0.05, len: 0.16, rise: 0.05, low: 40, up: 12 }), tongue: undefined, teeth: [{ jaw: "up", n: 7, from: 0.03, to: 0.8, h: 0.2, w: 0.16, shape: "cone", hook: 0.35, lean: 0.25, size: [1.2, 1, 0.5], uneven: 0.6 }, { jaw: "lo", n: 7, from: 0.02, to: 0.8, h: 0.26, w: 0.15, shape: "cone", hook: 0.35, lean: 0.3, size: [1.2, 1, 0.5], uneven: 0.6 }] },
  piranha: { ...biter(0, 0, { len: 0.085, rise: -0.32, low: 27, up: 8, gum: 0xc77f74, roof: 0xcf968a, lip: 0x7a3b2a }), teeth: both({ n: 7, from: 0.05, to: 0.82, h: 0.15, w: 1.15, shape: "blade", lean: 0, size: [1, 1, 0.7], uneven: 0.04 }) }, // 삼각 칼날이 한 줄로 딱 맞물린다
  // 삼키는 입
  catfish: gulp({ solid: 0.03, len: 0.075, rise: -0.05, bow: 0, low: 30, up: 9, push: 0.004, lip: 0x6b5f52, gum: 0xd8aca0, roof: 0xe3c1b6, bristles: 26 }), channel_catfish: gulp({ solid: 0.03, len: 0.07, rise: -0.05, bow: 0, low: 29, up: 8, push: 0.004, lip: 0x7a7468, bristles: 26 }),
  redtail_catfish: gulp({ solid: 0.03, len: 0.09, rise: -0.04, bow: 0, low: 34, up: 9, push: 0.004, lip: 0xb9ab98, roof: 0xe8cdc0, bristles: 26 }), electric_eel: gulp({ len: 0.045, rise: -0.05, low: 30, push: 0, lip: 0x5b4a44, gum: 0xc4705c, roof: 0xc98370, bristles: 12, h: 0.06 }),
  sea_bass: gulp({ lip: 0x8d9291, gum: 0xd8b5a6 }), largemouth_bass: gulp({ len: 0.12, low: 46, push: 0.018, lip: 0x7b8063, roof: 0xe9d8cb, gum: 0xdfc4b5 }), rockfish: gulp({ len: 0.11, low: 40, lip: 0x4c423e, roof: 0x8d7c79, gum: 0x83706d, throat: 0x120b0b }), // 볼락 무리는 입속이 거뭇하다
  grouper: gulp({ len: 0.12, canines: 2, low: 46, push: 0.018, lip: 0x7f6550 }), goliath_grouper: gulp({ len: 0.125, canines: 2, low: 36, push: 0.02, lip: 0x6d6250, roof: 0xe3c7a6 }), hong_kong_grouper: gulp({ len: 0.115, canines: 2, lip: 0x9d6248, roof: 0xe7bd9f }), sailfin_grouper: gulp({ len: 0.12, canines: 2, lip: 0x5c4c40, roof: 0xdcb79a }), striped_jewfish: gulp({ len: 0.115, canines: 1, lip: 0x7d7b78 }),
  cod: gulp({ len: 0.095, lip: 0x8f8770, h: 0.045, roof: 0xe9d5cb }), arapaima: gulp({ len: 0.085, rise: -0.4, low: 38, push: 0.006, lip: 0x5f6b58, roof: 0xd9c3b2, h: 0.03 }), oscar: gulp({ len: 0.085, push: 0.016, low: 38, lip: 0x59483a }), lionfish: gulp({ len: 0.095, push: 0.022, low: 42, lip: 0xa25b4b, roof: 0xe8c9ba }),
  elkhorn_sculpin: gulp({ len: 0.11, low: 40, lip: 0x7d6a4d }), marbled_rockcod: gulp({ len: 0.105, lip: 0x7a705f }), broadbanded_thornyhead: gulp({ len: 0.12, lip: 0xb54a35, roof: 0xe5b8a8, h: 0.03 }), shaggy_sea_raven: gulp({ len: 0.13, low: 48, push: 0.02, lip: 0x8b4b36, roof: 0xe5c08f, h: 0.055 }), scorpionfish: gulp({ len: 0.115, low: 44, lip: 0x9a4b3b, roof: 0xdba893 }),
  john_dory: gulp({ len: 0.09, rise: -0.7, low: 36, up: 14, push: 0.05, lip: 0x8f8557, bristles: 12, h: 0.025 }), // 입이 관처럼 앞으로 쑥 나온다
  // 넓은주둥이상어 — 다문 채 헤엄치다 먹이를 거를 때만 크게 벌린다. 이빨은 잔 알갱이, 속은 어두운 보랏빛
  megamouth: gulp({ bristles: 12, h: 0.02, len: 0.2, low: 56, up: 16, push: 0.012, rise: -0.2, lip: 0x5b5054, gum: 0x7a5f66, roof: 0x8f747b, floor: 0x6b5158, throat: 0x150c0f, tongue: { len: 0.6, w: 0.62, fat: 0.5, color: 0x82646b } }),
  gulper_eel: { ...gulp({ bristles: 0, len: 0.17, rise: -0.04, low: 62, up: 18, push: 0, ...DEEP }), tongue: undefined },
  sleeper: gulp({ len: 0.095, lip: 0x5b4b3c, h: 0.05 }), perch_kkeokji: gulp({ len: 0.095, lip: 0x5d5642, h: 0.05 }), black_rockcod: gulp({ len: 0.11, lip: 0x4b4a48, h: 0.055 }), clown_knifefish: gulp({ len: 0.075, rise: -0.3, push: 0, lip: 0x8c8c84, h: 0.05 }), ornate_bichir: gulp({ len: 0.06, rise: -0.1, push: 0, low: 28, lip: 0x7a7148, h: 0.07 }),
  fat_greenling: gulp({ len: 0.075, low: 32, h: 0.05, lip: 0x7d6240 }), okhotsk_atka_mackerel: biter(16, 0.04, { len: 0.07 }), hieroglyphic_hawkfish: biter(12, 0.07, { len: 0.085, rise: -0.35 }), arowana: biter(20, 0.05, { len: 0.1, rise: -0.75, low: 36, up: 7, lip: 0xa9905c }), // 위를 보고 비스듬히 열린다
  // 수염고래 — 사냥꾼이 아니어도 크게 벌리는 습성이 있다
  humpback_whale: baleen(0.2, 0x2f2c29, 0x5a534a), blue_whale: baleen(0.17, 0x17181b, 0x2d2e31, { len: 0.19 }), brydes_whale: baleen(0.17, 0x55534d, 0xcfc4a6, { len: 0.18 }), gray_whale: baleen(0.12, 0xb9a884, 0xe0d2a8, { len: 0.14 }), minke_whale: baleen(0.15, 0xc9bd9a, 0xe6dcbc, { len: 0.15 }),
};
/** 표에 없는 물고기 — 이빨이 안 보이는 작은 입. 크게 벌리는 습성이면 넓게 */
const SMALL: MouthLook = { ...gulp({ bristles: 0, len: 0.055, low: 30, up: 9, push: 0.01, rise: -0.25 }), tongue: undefined }, WIDE: MouthLook = gulp({ bristles: 0, len: 0.12, low: 44, up: 12, push: 0.012 });
const drawn = new Map<string, MouthLook>();
/** 살갗 그림에 이미 이빨이 있는 턱 — 형상 이빨을 또 심으면 두 줄이 된다 */
const PAINTED: Readonly<Record<string, "up" | "lo">> = { viperfish: "up", anglerfish: "lo", juv_anglerfish: "lo", fry_anglerfish: "lo" };
/** 잰 입술 선을 얹은 입 */
export const seamed = (base: MouthLook, seam: MouthLook["seam"], key: string): MouthLook => ({ ...base, seam, shut: key in LINES.shut, teeth: PAINTED[key] ? base.teeth.filter((r) => r.jaw !== PAINTED[key]) : base.teeth });
/** 이 몸의 입 — 모습(key)마다 잰 입술 선(mouth-lines.json)이 있으면 그 자리에서 벌린다 */
export const mouthOf = (family: string, wide = false, key = family): MouthLook => {
  const base = MOUTHS[family] ?? (wide ? WIDE : SMALL), seam = ({ ...LINES.shut, ...LINES.drawn } as unknown as Record<string, [number, number][] | undefined>)[key]; if (!seam) return base;
  const was = drawn.get(key); if (was) return was; const look = seamed(base, seam, key); drawn.set(key, look); return look;
};
