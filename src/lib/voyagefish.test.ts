// 바다 낚시 — 대결 중 닻 버튼 · 어디서 어떤 물고기가 잡히나(2026-12-19 [사용자: "대결 시 낚시 실패 시 노출되는 닻올리기 버튼 위치가 너무 다시 던지기 쪽이라 … 의도적이지 않게 대결이 종료" · "예전 낚시랑 아이템이 비례해서 낚아지는 종류는 똑같이 설정되어 있는지 확인하고 어디서 어떤 물고기가 잡히는지 나타내줘야해"])
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BAITS, SPOTS, catchTable } from "./fishing.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const V = src("../components/VoyageGame.tsx"), OLD = src("../components/FishingGame.tsx");

test("대결 중 — 결과 카드엔 닻 올리기가 없고, 아래 줄 닻 버튼은 한 번 더 묻는다", () => {
  assert.match(V, /const duelLive = duelK === "linking" \|\| duelK === "count" \|\| duelK === "play" \|\| duelK === "end"/);
  // 실패 카드 · 결과 카드 셋 모두 대결 중엔 주 버튼 하나만
  assert.equal((V.match(/\{stay \? <ActionButton main wide onClick=\{again\}>/g) ?? []).length, 3); assert.ok(V.includes("const stay = duelLive || seated;"), "대결 중 · 남의 배에 탄 동안엔 이 화면이 닻을 올리지 않는다");
  assert.match(V, /className="voy-round" style=\{seated \? \{ visibility: "hidden" \} : undefined[^}]*\} onClick=\{\(\) => void sailSafe\(\)\}><AnchorIcon \/><small>닻 올리기/);
  assert.match(V, /const sailSafe = async \(\) => \{ if \(duelLive && !\(await ask\(/);
  assert.ok(!/className="voy-round" onClick=\{sailOn\}/.test(V), "아래 줄 닻 버튼이 묻지 않고 바로 떠난다");
});

test("바다 낚시의 물고기는 옛 낚시와 같은 표 — 같은 뽑기 · 같은 행운 · 같은 미끼 단계", () => {
  // 2026-12-21 — depthM(바다 여행 심해 2000m)이 끼었다: 심해 탐사선 부품이 바다 여행에서 안 걸리던 것(voyageux1221.test)
  const args = /rollCatch\(spot, eff\.luck, [^,]+, seed, \{ bait: baitIndex\((?:useBait|bait)\.key\), method[^}]*junk: true, (?:depthM: seaDepthM\(spot\.key\), )?when: moment[^}]*eventDone: eventDone\(st\) \}\)/;
  assert.match(V, args); assert.match(OLD, args); assert.match(V, /depthM: seaDepthM\(spot\.key\)/, "바다 여행만 낚시터 깊이를 넣는다(옛 화면은 심해 낚시의 깊이를 따로 넘긴다)");
  for (const s of [V, OLD]) assert.match(s, /withMasteryLuck\(gearStats\(st, fs?, /);
  // 방식은 같은 계열 표를 쓰고 무게(다 큰 모습 · 귀한 몫)만 다르다 — 찌로도 같은 물고기가 나온다
  const brook = SPOTS[0], when = { time: "day", wx: "clear" } as const;
  const fam = (m: "float" | "lure") => new Set(catchTable(brook, 10, 0, m, when, 4000).map((r) => r.family));
  assert.deepEqual([...fam("float")].sort(), [...fam("lure")].sort());
  assert.ok(BAITS.length > 1);
});

test("어디서 어떤 물고기가 — 옛 목록(FishListSheet)을 찌 기준으로 띄우고, 고르면 그 낚시터로 자동 항해", () => {
  assert.match(V, /const FishListSheet = dynamic\(\(\) => import\("@\/components\/FishingPanels"\)\.then\(\(m\) => m\.FishListSheet\)/);
  assert.match(V, /<FishListSheet spot=\{at\} initialView=\{spot \? fishList : "all"\}[^>]*method="float"/);
  assert.match(V, /onGoSpot=\{goSpot\}/);
  assert.match(V, /g\.course\(k\); if \(g\.autoSail\(true\)\)/);
  assert.match(V, /if \(duelLive\) \{ say\("대결 중엔 다른 낚시터로 갈 수 없어요"\); return; \}/);
  assert.equal((V.match(/<FishIcon \/>물고기<\/button>/g) ?? []).length, 2, "항해 중 · 낚는 중 둘 다 버튼");
  assert.match(V, /어디서 어떤 물고기가 잡히나요\?/);
  assert.match(src("../components/FishingPanels.tsx"), /initialView = "now", note \}/);
});

test("목록의 이벤트 물고기 확률은 정해진 값 그대로 — 표본이 그 주사위와 엇물려 부풀지 않게", async () => {
  const { EVENT_FISH } = await import("./eventfish.ts");
  for (const e of EVENT_FISH) {
    const sp = SPOTS.find((s) => s.key === e.spot); if (!sp) continue;
    const row = catchTable(sp, 10, 0, "float", { time: "day", wx: "clear" }, 3000).find((r) => r.family === e.species);
    assert.equal(row?.chance, e.chance, `${e.species} 확률`);
  }
});
