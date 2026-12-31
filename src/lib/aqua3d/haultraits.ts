/** 뭍에 오르는 동물의 종 특성 · 한 마리마다의 성격(2026-12-24)
 *  [사용자: "해변에있는 애들은 … 다같이 물속에 들어갔다 다같이 나오는 것 같아 … 각 개체마다 고유 특성을 만들어 줘야해"]
 *  예전엔 뭍에 오르는 모든 종이 같은 리듬(한 바퀴 140 ~ 190초 · 쉼 50%)이었고, 북극곰이 뭍에 오면 전부 한 값으로 물에 들어갔다.
 *  이제 종마다 리듬이 다르고(SPECIES), 그 위에 한 마리마다 id 로 정해지는 성격(haulPersona)이 얹힌다.
 *  값은 종 · id 만으로 정해진다(저장 칸 없음 · Math.random 없음 — 두 기기가 같은 모습을 본다). import 없음(node 시험이 그대로 읽는다). */

/** 종 특성 — rest 한 바퀴 중 뭍에서 쉬는 몫 · per 한 바퀴 길이 배수(작을수록 자주 들락날락) · shy 북극곰에 놀라는 정도(0 대담 ~ 1 겁 많음) */
export type HaulSpecies = { rest: number; per: number; shy: number; word: string; /** 뭍에서 걷는 빠르기(그려진 몸길이 배/초, 2026-12-28) — 길(landstroll)과 발걸음이 같이 쓴다 */ walk?: number; /** 쉬는 몫을 한 마리마다 바꾸지 않는다(사용자가 정한 값) */ fixRest?: boolean; /** 가족으로 붙어 다닌다 — habits 의 pod 와 같아야 한다(haultraits.test 가 견준다) */ pod?: boolean };
const BASE: HaulSpecies = { rest: 0.5, per: 1, shy: 0.5, word: "" };
/** 점박이물범의 쉼 50% 는 사용자가 정한 값이다(2026-11-15 "수영 반 쉼 반") — 그대로 둔다. 다른 종도 0.38 ~ 0.56 안 */
const SPECIES: Record<string, HaulSpecies> = {
  spotted_seal: { rest: 0.5, per: 1.1, shy: 0.7, walk: 0.24, word: "조심스럽고 느긋한 종", fixRest: true, pod: true },
  fur_seal: { rest: 0.46, per: 0.9, shy: 0.45, walk: 0.3, word: "부지런히 오가는 종", pod: true },
  steller_sea_lion: { rest: 0.52, per: 1.2, shy: 0.15, walk: 0.25, word: "대담하고 묵직한 종", pod: true },
  japanese_sea_lion: { rest: 0.48, per: 1, shy: 0.3, walk: 0.29, word: "호기심 많은 종", pod: true },
  sea_otter: { rest: 0.5, per: 0.85, shy: 0.6, word: "물 위에서 쉬는 종", pod: true },
  otter: { rest: 0.38, per: 0.65, shy: 0.8, walk: 0.46, word: "쉴 새 없이 들락날락하는 종", pod: true },
  walrus: { rest: 0.56, per: 1.45, shy: 0.05, walk: 0.16, word: "오래 눕고 꿈쩍 않는 종", pod: true },
  emperor_penguin: { rest: 0.5, per: 1.15, shy: 0.5, walk: 0.26, word: "점잖게 오래 서 있는 종" },
  gentoo_penguin: { rest: 0.42, per: 0.75, shy: 0.6, walk: 0.42, word: "바쁘게 오가는 종" },
  adelie_penguin: { rest: 0.4, per: 0.7, shy: 0.75, walk: 0.45, word: "성급하고 겁 많은 종" },
  chinstrap_penguin: { rest: 0.44, per: 0.8, shy: 0.55, walk: 0.42, word: "씩씩하게 오가는 종" },
  galapagos_penguin: { rest: 0.44, per: 0.8, shy: 0.6, walk: 0.42, word: "작고 재빠른 종" },
  galapagos_fur_seal: { rest: 0.5, per: 1.05, shy: 0.5, walk: 0.26, word: "그늘을 좋아하는 종", pod: true },
  galapagos_sea_lion: { rest: 0.5, per: 0.95, shy: 0.2, walk: 0.29, word: "사람을 겁내지 않는 종", pod: true },
  // 폴스만(2026-12-31) — 코끼리물범은 털갈이 때 해변에 며칠씩 눕는다
  elephant_seal: { rest: 0.56, per: 1.6, shy: 0, walk: 0.15, word: "해변을 차지하고 눕는 종", pod: true },
  clawless_otter: { rest: 0.43, per: 0.72, shy: 0.55, walk: 0.42, word: "물가를 어슬렁거리는 종", pod: true },
  african_penguin: { rest: 0.48, per: 0.85, shy: 0.35, walk: 0.4, word: "사람 옆도 뒤뚱뒤뚱 지나가는 종" },
  marine_iguana: { rest: 0.56, per: 1.5, shy: 0.25, walk: 0.24, word: "볕을 오래 쬐는 종" },
  kappa: { rest: 0.46, per: 0.85, shy: 0.35, walk: 0.46, word: "장난기 많은 종" },
  yujin: { rest: 0.54, per: 1.25, shy: 0.2, walk: 0.62, word: "해변을 오래 거니는 사람" },
};
export const haulSpecies = (key: string, family?: string): HaulSpecies => SPECIES[key] ?? (family ? SPECIES[family] : undefined) ?? BASE;
export const HAUL_SPECIES_KEYS: readonly string[] = Object.keys(SPECIES);
/** 뭍에 오르는 종인가(카드에 성격 줄을 보일지) */
export const isHaulSpecies = (key: string, family?: string): boolean => !!(SPECIES[key] ?? (family ? SPECIES[family] : undefined));
/** 같은 종 무리에서의 자리 — world.schoolsOf 와 같은 규칙(가족은 가장 큰 어른이 대장 · 그 밖엔 id 가 가장 작은 쪽). size 는 같은 종 마릿수 */
export type HaulRole = { leader: number; slot: number; size: number; pod: boolean };
export function haulRole(fish: readonly { id: number; family: string; cm?: number }[], id: number): HaulRole | null {
  const me = fish.find((f) => f.id === id); if (!me) return null;
  const pod = !!SPECIES[me.family]?.pod;
  const group = fish.filter((f) => f.family === me.family).sort((p, q) => (pod ? (q.cm ?? 0) - (p.cm ?? 0) : 0) || p.id - q.id);
  return { leader: group[0].id, slot: group.findIndex((f) => f.id === id), size: group.length, pod };
}

/** 0 이상 1 미만 — XOR 은 부호 있는 32비트를 돌려주므로 단계마다 >>> 0 으로 되돌린다(안 하면 음수가 나와 늦는 초가 음수가 된다) */
const mix = (id: number, salt: number) => { let h = Math.imul((id | 0) ^ salt, 2654435761) >>> 0; h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0; return (h % 100003) / 100003; };
/** 한 마리의 성격 — id 만으로. rest 집돌이(+) ~ 헤엄꾼(−) · shy 겁(+) ~ 대담(−) · pace 느긋(+ 한 바퀴가 길다) ~ 부지런(−) · follow 무리에서 얼마나 늦게 따라가나(0 ~ 1) · linger 놀란 뒤 물에서 얼마나 더 머무나(0 ~ 1) */
export type HaulPersona = { rest: number; shy: number; pace: number; follow: number; linger: number };
export function haulPersona(id: number): HaulPersona {
  return { rest: (mix(id, 0x51ed) - 0.5) * 0.12, shy: (mix(id, 0x2c1b) - 0.5) * 0.44, pace: (mix(id, 0x7a35) - 0.5) * 0.26, follow: mix(id, 0x19f3), linger: mix(id, 0x63d7) };
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** 뭍 시계 — haulBlend · 잠수(diveAt)가 같이 읽는다. id 는 시계의 주인(같은 종 무리는 대장 하나), lag 는 그보다 늦는 초,
 *  per · rest 는 한 바퀴 길이 배수 · 쉬는 몫, lead · late 는 북극곰이 올 때 먼저 비키는 · 간 뒤 늦게 돌아오는 초 */
export type HaulTempo = { id: number; lag: number; per: number; rest: number; lead: number; late: number };
export const newTempo = (): HaulTempo => ({ id: 0, lag: 0, per: 1, rest: 0.5, lead: 0, late: 0 });
/** 같은 종끼리는 한 시계를 쓴다(대장 leader) — 가족(pod)은 어미 바로 뒤(1.35초씩), 그 밖의 같은 종은 5 ~ 25초 늦게 제 성격대로 따라간다.
 *  다른 종은 시계가 달라 서로 따로 오르내린다 */
export function haulTempo(key: string, family: string, id: number, leader: number, slot: number, pod: boolean, out: HaulTempo): HaulTempo {
  const sp = haulSpecies(key, family), me = haulPersona(id), member = slot > 0 && leader !== id, head = member ? haulPersona(leader) : me;
  out.id = member ? leader : id;
  out.per = clamp(sp.per * (1 + head.pace), 0.55, 1.75);
  // 가족은 어미와 같은 몫으로 붙어 다니고, 그 밖엔 제 몫(집돌이는 먼저 올라와 오래 있다)
  out.rest = sp.fixRest ? sp.rest : clamp(sp.rest + (member && pod ? head.rest : me.rest), 0.3, 0.62);
  // 가족은 예전 그대로 어미 바로 뒤(mammalfamily.test — 가족이 함께 쉬는 몫 88% 넘게). 한 마리마다 더 늦추면 그 몫이 84% 로 떨어진다
  out.lag = !member ? 0 : pod ? Math.min(4.2, slot * 1.35) : 5 + 20 * me.follow;
  const shy = clamp(sp.shy + (member && pod ? head.shy : me.shy), 0, 1);
  // 겁 많은 쪽은 곰이 물가로 다가올 때부터 일찌감치 비키고(최대 9초 먼저) 곰이 간 뒤에도 더 있다가 돌아온다(겁 12초 + 한 마리마다 머무는 버릇 22초 — 최대 36초 늦게).
  //   더 길게 잡으면(처음엔 최대 73초) 곰 길에 쉼터가 있는 겁 많은 종이 뭍에 거의 못 올라온다(점박이물범 뭍 시간 10% — 로컬 수조에서 쟀다). 대담한 쪽은 곧장 돌아온다
  out.lead = 1 + 8 * shy;
  out.late = 2 + 12 * shy + 22 * (member && pod ? head.linger : me.linger) + (member && pod ? out.lag : 0);
  return out;
}

/** 화면에 보이는 성격 한 줄 — 종 특성 + 이 한 마리의 두드러진 점. role 을 주면 실제로 움직임에 쓰이는 축만 말한다
 *  (가족은 어미의 리듬 · 겁을 그대로 따르므로 그렇게만 말하고, 같은 종 무리는 대장의 빠르기를 따르므로 제 쉼 · 겁 · 따라가는 버릇만) */
export function haulNature(key: string, family: string, id: number, role?: HaulRole | null): { species: string; self: string; /** 카드에 그대로 찍는 한 줄 */ text: string } {
  const n = natureOf(key, family, id, role), one = ONLY_ONE.has(SPECIES[key] ? key : family);
  const self = one ? n.self.replace(/(^| · )더 /g, "$1").replace(/에 더 /g, "에 ") : n.self;
  return { species: n.species, self, text: self ? `${n.species} · ${one ? "" : "이 아이는 "}${self}` : n.species };
}
/** 한 마리뿐인 행사 몸 — 종과 견주는 말을 쓰지 않는다 */
const ONLY_ONE = new Set(["kappa", "yujin"]);
function natureOf(key: string, family: string, id: number, role?: HaulRole | null): { species: string; self: string } {
  const sp = haulSpecies(key, family), p = haulPersona(id), member = !!role && role.slot > 0 && role.leader !== id;
  if (member && role!.pod) return { species: sp.word, self: "어미를 따라 함께 오르내려요" };
  const axes: [number, string, string][] = [[sp.fixRest ? 0 : p.rest / 0.06, "뭍에 더 오래 있는 편", "물에 더 오래 있는 편"], [p.shy / 0.22, "더 조심스러운 편", "더 대담한 편"],
    member ? [(p.follow - 0.5) * 2, "무리에서 늦게 따라가는 편", "무리를 곧장 따라가는 편"] : [p.pace / 0.13, "더 느긋한 편", "더 부지런한 편"]];
  axes.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
  const words = axes.filter((a) => Math.abs(a[0]) > 0.3).slice(0, 2).map((a) => (a[0] > 0 ? a[1] : a[2]));
  const lead = !!role && role.size > 1 && role.leader === id ? (role.pod ? "가족을 이끌어요" : "무리를 이끌어요") : "";
  return { species: sp.word, self: [lead, words.length ? words.join(" · ") : lead ? "" : "무던한 편"].filter(Boolean).join(" · ") };
}
