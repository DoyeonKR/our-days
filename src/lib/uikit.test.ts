// 전 영역 UI 개편 lock. [2026-09-24 — 사용자: "UI 가 더 좋은 형태로 … 모든 영역에서", "UI 에셋을 직접 제작해서"]
//
// 잠그는 것: 탭 머리글이 한 틀인가 · 직접 찍은 도트가 제 자리에 있는가(이모지로 돌아가지 않는가) ·
// 페이지 바탕이 이음새 없는 한 톤인가 · 설정 탭이 한 줄에 다 들어가는가 · 히어로에 미리보기가 깔리는가.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { EMBLEM_ICONS, MICRO_ICONS, STATUS_ICONS, TODO_ICON_KEYS, todoIcon } from "./pixelui.ts";
import { HERO_PREVIEW } from "./heroPreview.ts";
import { appCss } from "./cssfiles.ts";

const root = join(import.meta.dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

test("새 도트 — 엠블럼 4 · 상태 6 이 전부 24×24 이고 쓰는 색이 팔레트에 있다", () => {
  const all = { ...EMBLEM_ICONS, ...STATUS_ICONS };
  assert.deepEqual(Object.keys(EMBLEM_ICONS).sort(), ["game", "plan", "records", "together"]);
  for (const [k, sp] of Object.entries(all)) {
    assert.equal(sp.w, 24, `${k} 폭`);
    assert.equal(sp.rows.length, 24, `${k} 높이`);
    for (const row of sp.rows) {
      assert.equal(row.length, 24, `${k} 의 줄 길이가 24 가 아니다`);
      for (const ch of row) if (ch !== ".") assert.ok(sp.pal[ch], `${k}: 팔레트에 없는 글자 '${ch}'`);
    }
    // 빈 그림 금지 — 잉크가 칸의 1/4 이상
    const ink = sp.rows.join("").replace(/\./g, "").length;
    assert.ok(ink >= 144, `${k} 잉크 ${ink}칸 — 거의 비었다`);
  }
});

test("엠블럼은 서로 다른 그림이다 — 색만 바꾼 같은 실루엣이면 탭이 구분 안 된다", () => {
  const shape = (k: string) => EMBLEM_ICONS[k].rows.map((r) => r.replace(/[^.]/g, "#")).join("");
  const keys = Object.keys(EMBLEM_ICONS);
  for (let i = 0; i < keys.length; i++)
    for (let j = i + 1; j < keys.length; j++) {
      const a = shape(keys[i]), b = shape(keys[j]);
      let diff = 0;
      for (let x = 0; x < a.length; x++) if (a[x] !== b[x]) diff++;
      assert.ok(diff >= 40, `${keys[i]} ↔ ${keys[j]} 실루엣 차이 ${diff}칸`);
    }
});

test("'지금 할 일' — 엔진이 내는 모든 키에 도트가 있다(빠지면 칩이 이모지로 돌아간다)", () => {
  const island = read("lib/island.ts");
  const body = island.slice(island.indexOf("export function islandTodos"), island.indexOf("// ── 진행 요약"));
  const keys = [...body.matchAll(/push\("([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(keys.length >= 14, `할 일 키를 ${keys.length}개밖에 못 찾았다`);
  const arcade = read("components/GameArcade.tsx");
  const hub = [...arcade.matchAll(/todos\.push\(\{ key: "([a-z]+)"/g)].map((m) => m[1]);
  assert.ok(hub.length >= 6, "게임 허브 할 일 키를 못 찾았다");
  for (const k of new Set([...keys, ...hub])) {
    assert.ok(TODO_ICON_KEYS.includes(k) && todoIcon(k), `'${k}' 할 일에 그림이 없다`);
  }
});

test("칩이 이모지를 직접 찍지 않는다 — 섬 · 게임 허브 둘 다 TodoIcon", () => {
  const island = code("components/IslandGame.tsx");
  assert.match(island, /<TodoIcon k=\{t\.key\} fallback=\{t\.emoji\} \/>/);
  assert.ok(!/<span aria-hidden>\{t\.emoji\}<\/span>/.test(island), "섬 할 일 칩이 이모지를 그대로 찍는다");
  const arcade = code("components/GameArcade.tsx");
  assert.match(arcade, /<TodoIcon k=\{t\.key\} \/>/);
  assert.ok(!/[🍖😢🤒✨💤🌾]/u.test(arcade), "게임 허브에 이모지 할 일이 남았다");
  // 사냥 카드 — 이모지(슬라임 = 🟢) 대신 몬스터 도트
});

test("탭 머리글 — 일기·기록·계획·게임이 모두 TabHeader 하나를 쓴다", () => {
  const page = code("app/page.tsx");
  const arcade = code("components/GameArcade.tsx");
  const emblems = [...`${page}\n${arcade}`.matchAll(/<TabHeader emblem="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(emblems.sort(), ["game", "plan", "records", "records"]); // 일기도 기록과 같은 스크랩북 엠블럼
  assert.match(page, /visited.has\("diary"\)[\s\S]{0,400}?<TabHeader [^>]*title="일기"[^>]*titleAs="p"[\s\S]{0,200}?<DecoBook/);
  // 하위 화면에 sr-only h1 이 있는 탭(기록·계획)은 제목을 p 로 — h1 이 두 개가 되면 안 된다
  for (const e of ["records", "plan"]) assert.match(page, new RegExp(`<TabHeader emblem="${e}"[^>]*titleAs="p"`), `${e} 머리글이 h1 을 하나 더 만든다`);
  assert.ok(!/game-hub-header/.test(arcade), "게임 허브가 옛 카드 머리를 쓴다");
  // 엠블럼은 24칸을 정확히 2배로
  assert.match(read("components/TabHeader.tsx"), /<EmblemIcon k=\{emblem\} size=\{48\} \/>/);
});

test("페이지 바탕 — 이음새(하드 스톱 밴드) 없이 한 톤 + 빛 번짐", () => {
  const css = appCss().replace(/\/\*[\s\S]*?\*\//g, "");
  const def = css.slice(css.indexOf("--page-bg:"), css.indexOf(";", css.indexOf("--page-bg:")));
  assert.ok(!/42%|74%/.test(def), "뷰포트 42%·74% 에서 끊기던 밴드가 돌아왔다");
  assert.ok(!/var\(--bg-2\)|var\(--bg-3\)/.test(def), "한 톤이 아니다");
  assert.match(def, /radial-gradient\(/, "빛 번짐이 없다");
  // 게임 허브도 같은 바탕 — 자기 그라데이션을 다시 깔면 탭을 옮길 때 다른 앱처럼 보인다
  const hub = css.slice(css.indexOf(".game-hub {"), css.indexOf("}", css.indexOf(".game-hub {")));
  assert.ok(!/background/.test(hub), "게임 허브가 자기 바탕을 깐다");
});

test("설정 — 다섯 칸이 한 줄에 전부 보인다(가로 스크롤로 '도움말'이 잘리지 않게)", () => {
  const page = code("app/page.tsx");
  assert.match(page, /className="grid grid-cols-5 gap-1\.5" role="tablist" aria-label="설정 영역"/);
  const bar = page.slice(page.indexOf('aria-label="설정 영역"') - 200, page.indexOf('aria-label="설정 영역"'));
  assert.ok(!/overflow-x-auto/.test(bar), "설정 탭이 다시 가로 스크롤이 됐다");
});

test("홈 히어로 — 원화가 오기 전 같은 그림의 도트 미리보기가 깔린다", () => {
  for (const k of ["spring", "summer", "autumn", "winter"] as const) {
    assert.match(HERO_PREVIEW[k], /^data:image\/webp;base64,/, `${k} 미리보기`);
    assert.ok(HERO_PREVIEW[k].length < 2000, `${k} 미리보기가 ${HERO_PREVIEW[k].length}자 — 번들이 무거워진다`);
  }
  const world = code("components/HomeWorld.tsx");
  const pre = world.indexOf("HERO_PREVIEW[season]");
  const img = world.indexOf("src={asset(SEASON_WORLD[season])}");
  assert.ok(pre > 0 && img > pre, "미리보기는 원화 **아래**(먼저) 깔려야 원화가 오면 덮는다");
  assert.match(world.slice(pre, pre + 300), /imageRendering: "pixelated"/, "미리보기가 뭉개져 보인다(pixelated 아님)");
});

test("섬 펫 무대 그림 — 2.6MB PNG 대신 WebP", () => {
  const island = code("components/IslandGame.tsx");
  assert.match(island, /\/island\/village-autumn-v1\.webp/);
  // 겨울(2026-12-30) - 머리글의 계절 글자와 같은 값으로 고른다. 글자는 겨울인데 그림은 꽃밭이던 것
  assert.match(island, /sum\.season === "winter" \? asset\("\/island\/village-winter-v1\.webp"\)/);
  assert.ok(existsSync("public/island/village-winter-v1.webp"));
  assert.ok(!/village-autumn-v1\.png/.test(island));
});

test("정원 — 밭은 풀밭 + 울타리 + 흙 두둑 도트, 칸 표시는 이모지 대신 도트", () => {
  const island = code("components/IslandGame.tsx");
  assert.match(island, /className="garden-field relative"/);
  assert.match(island, /backgroundImage: `url\(\$\{fenceUrl\(\)\}\)`/);
  assert.match(island, /backgroundImage: `url\(\$\{soilUrl\(stack\)\}\)`/);
  for (const k of ["drop", "link", "plus", "star"]) assert.match(island, new RegExp(`<MicroIcon k="${k}"`), `밭 표시 '${k}' 도트가 없다`);
  const farm = island.slice(island.indexOf('tab === "farm"'), island.indexOf('tab === "craft"'));
  for (const e of ["💧", "🤝", "＋", "⭐", "💦", "💩", "🧺"]) assert.ok(!farm.includes(e), `정원에 이모지 ${e} 가 남았다`);
});

test("정원 — 흙은 비료 단계가 오를수록 짙어진다(갈아 둔 정성이 보인다)", async () => {
  const { GARDEN_SOIL } = await import("./pixelui.ts");
  assert.equal(GARDEN_SOIL.length, 4);
  const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
  const avg = GARDEN_SOIL.map((sp) => { let t = 0, c = 0; for (const r of sp.rows) for (const ch of r) if (ch !== ".") { t += lum(sp.pal[ch]); c++; } return t / c; });
  for (let i = 1; i < avg.length; i++) assert.ok(avg[i] < avg[i - 1], `비료 ${i}단계 흙이 ${i - 1}단계보다 밝다`);
});

test("정원 — 밭 넓히기는 밭 끝 칸, 재료·농기구는 접되 다 된 퇴비가 있으면 펼친다", () => {
  const island = code("components/IslandGame.tsx");
  const grid = island.slice(island.indexOf('className="island-farm-grid'), island.indexOf("비 오는 날"));
  assert.match(grid, /garden-expand/, "밭 넓히기가 밭 격자 안에 없다");
  assert.match(island, /const open = suppliesOpen \|\| compostWaiting;/, "다 된 퇴비가 접힌 칸에 숨는다");
  assert.ok(!/SUPPLIES/.test(island), "옛 비품 줄이 남았다");
});

test("좁은 화면(320px) — 섬 탭 이름 · 지갑 · 펫 수치가 줄바꿈되지 않는다", () => {
  const css = appCss().replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /\.island-tab \{ white-space: nowrap; \}/);
  assert.match(css, /@media \(max-width: 359px\) \{ \.island-tab \{ font-family: var\(--font-micro\); font-size: 12px; \} \}/);
  assert.match(css, /\.pet-hud-top b \{[^}]*white-space: nowrap/);
  // 지갑 알약 — 하트가 글자가 아니라 도트(Coin)라 inline-flex 로 줄을 맞춘다. nowrap 은 그대로
  assert.match(code("components/IslandGame.tsx"), /className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white\/10/);
  // 농기구 카드 이름 — body 의 overflow-wrap:anywhere 로 "스프링클 / 러"처럼 꺾이던 자리
  assert.match(code("components/island/ToolShed.tsx"), /<span className="whitespace-nowrap">\{def\.name\}<\/span>/);
});

test("기분 한 줄 — 모든 답 칩에 직접 찍은 도트가 있다(픽셀 서체에 없는 이모지는 ⊠ 네모로 나왔다)", async () => {
  const { MOOD_PROMPTS } = await import("./moodPrompt.ts");
  const { moodIcon } = await import("./pixelui.ts");
  const seen = new Set<string>();
  for (const p of MOOD_PROMPTS)
    for (const c of p.chips) {
      const sp = moodIcon(c.e);
      assert.ok(sp, `'${c.label}'(${c.e}) 칩에 도트가 없다 — 새 칩을 넣으면 pixelui 의 MOOD_ICONS 에도`);
      assert.equal(sp!.w, 16);
      assert.equal(sp!.rows.length, 16);
      for (const row of sp!.rows) for (const ch of row) if (ch !== ".") assert.ok(sp!.pal[ch], `${c.e}: 팔레트에 없는 '${ch}'`);
      const key = sp!.rows.join("|");
      assert.ok(!seen.has(key), `${c.e} 가 다른 칩과 똑같은 그림이다`);
      seen.add(key);
    }
  assert.ok(moodIcon("☀") && moodIcon("☀️"), "변형 선택자(U+FE0F)가 빠진 저장값도 찾아야 한다");
  const line = code("components/MoodLine.tsx");
  assert.match(line, /<MoodGlyph e=\{c\.e\} size=\{32\} \/>/);
  assert.ok(!/<span className="text-base leading-none">\{c\.e\}<\/span>/.test(line), "칩이 이모지를 그대로 찍는다");
});

test("추억 — 3초 로그 영상 보관 기간을 사실대로 말한다(90일 정리 이후)", () => {
  const recap = code("components/MemoriesRecap.tsx");
  assert.ok(!recap.includes("직접 삭제하기 전까지 보관돼요"), "영상이 90일 뒤 정리되는데 '삭제 전까지 보관'이라고 한다");
  assert.match(recap, /90일 뒤 정리돼요/);
});

test("일기 · 쿡 — 기분 · 스티커 · 반응 · 쿡 프리셋이 전부 직접 찍은 도트다(저장값은 이모지 그대로)", async () => {
  const { moodIcon } = await import("./pixelui.ts");
  const listOf = (src: string, name: string) => {
    const m = src.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`));
    assert.ok(m, `${name} 목록을 못 찾았다`);
    return [...m![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  };
  const deco = code("components/DecoBook.tsx");
  const chat = code("components/CoupleSync.tsx");
  const pokes = /export const POKE_KINDS[\s\S]*?\n\];/.exec(read("lib/couple.ts"))?.[0] ?? "";
  const all = [
    ...listOf(deco, "MOODS"),
    ...listOf(deco, "STICKERS"),
    ...listOf(deco, "REACT_EMOJIS"),
    ...listOf(chat, "REACT_EMOJIS"),
    ...[...pokes.matchAll(/emoji: "([^"]+)"/g)].map((x) => x[1]),
  ];
  assert.ok(all.length >= 40, `목록이 ${all.length}개뿐 — 파싱이 깨졌다`);
  for (const e of all) {
    const sp = moodIcon(e);
    assert.ok(sp, `${e} 에 도트가 없다 — 새로 넣으면 pixelui 의 MOOD_ICONS 에도 그려 넣는다(없으면 이모지 글자로 돌아간다)`);
    assert.equal(sp!.w, 16);
  }
  // 그리는 곳이 글자가 아니라 도트인가 — 고르기 · 페이지 · 반응 · 채팅 · 배너 · 프리셋
  assert.match(deco, /<MoodGlyph e=\{e\} size=\{32\} \/>/);
  assert.match(deco, /<MoodGlyph e=\{s\} size=\{32\} \/>/);
  assert.match(deco, /<MoodGlyph e=\{e\.mood_emoji\} size=\{32\} \/>/);
  assert.match(deco, /<MoodGlyph key=\{i\} e=\{s\.emoji\} size=\{32\} \/>/);
  assert.match(deco, /<MoodGlyph e=\{emoji\} size=\{16\} \/>/);
  assert.match(chat, /<MoodGlyph e=\{em\} size=\{16\} \/>/);
  assert.match(code("components/PokeQuickSend.tsx"), /<MoodGlyph e=\{p\.emoji\} size=\{16\} \/>/);
  assert.match(chat, /<MoodGlyph e=\{pokeEmoji\(banner\.kind\)\} size=\{16\} \/>/);
  assert.match(chat, /<MoodGlyph e=\{pokeEmoji\(p\.kind\)\} size=\{16\}/);
});

test("섬 · 게임 — 가격 · 보상 · 지갑의 💗 는 하트 코인 도트, 🔒 는 픽셀 자물쇠", () => {
  const island = readdirSync(join(root, "components/island"))
    .filter((f) => f.endsWith(".tsx"))
    .map((f) => `components/island/${f}`);
  const files = [...island, "components/IslandGame.tsx", "components/GameArcade.tsx", "components/MergeGame.tsx"];
  // 연출(하트 방사 · 함께 놀기 거품)은 날아가는 글자 파티클이라 둔다 — 아래에서 개수로 따로 잡는다
  const FX = new Set(["components/island/PetYard.tsx", "components/island/CoopPlay.tsx"]);
  const left = files.filter((f) => !FX.has(f) && code(f).includes("💗"));
  assert.deepEqual(left, [], `하트가 글자로 남았다 — <Coin /> 을 쓴다:\n${left.join("\n")}`);
  assert.equal((code("components/island/PetYard.tsx").match(/💗/g) ?? []).length, 1, "펫 마당의 💗 는 하트 방사 연출 한 곳만");
  assert.equal((code("components/island/CoopPlay.tsx").match(/💗/g) ?? []).length, 1, "함께 놀기의 💗 는 거품 목록 한 곳만");
  // 🔒 는 앱 전체에서 — 자물쇠는 글자색을 따르는 픽셀 아이콘(LockMark)
  const all = [
    ...readdirSync(join(root, "components")).filter((f) => f.endsWith(".tsx")).map((f) => `components/${f}`),
    ...island,
  ];
  const locks = all.filter((f) => code(f).includes("🔒"));
  assert.deepEqual(locks, [], `🔒 가 글자로 남았다 — <LockMark /> 를 쓴다:\n${locks.join("\n")}`);
  assert.equal(MICRO_ICONS.coin.w, 12, "하트 코인은 글줄(12px)에 들어가는 12×12");
  assert.equal(MICRO_ICONS.pin.w, 12, "일기 위치 핀");
  assert.match(code("components/DecoBook.tsx"), /<MicroIcon k="pin"/);
});
