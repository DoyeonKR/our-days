// 채팅 · 오른쪽 단추 줄의 자리(2026-12-23) — 직접 쓴 글의 규칙(seaphrases.cleanChat)과 보내고 받는 자리, 화면 배치를 고정한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAT_MAX, chatShort, cleanChat } from "./seaphrases.ts";

const src = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

test("쓴 글 다듬기 — 줄바꿈 · 제어 글자 · 방향을 뒤집는 글자는 빈칸으로, 빈칸은 하나로, CHAT_MAX 글자까지", () => {
  assert.equal(cleanChat("  안녕하세요  "), "안녕하세요");
  assert.equal(cleanChat("여기\n잘\t물려요\r\n같이   가요"), "여기 잘 물려요 같이 가요");
  assert.equal(cleanChat("a\u202eb\u200bc\u0000d"), "a b c d", "글 방향을 뒤집어 이름을 속이는 글자 · 보이지 않는 글자를 뺀다");
  assert.equal(cleanChat("   \n  "), null); assert.equal(cleanChat(""), null);
  assert.equal(cleanChat(12), null); assert.equal(cleanChat(null), null); assert.equal(cleanChat({ x: "a" }), null);
  const long = cleanChat("가".repeat(100)); assert.equal([...long!].length, CHAT_MAX);
  assert.equal([...cleanChat("😀".repeat(60))!].length, CHAT_MAX, "글자 수는 눈에 보이는 글자(코드 포인트)로 센다 — 그림 글자가 반으로 잘리지 않는다");
  assert.equal(cleanChat("<b>굵게</b> & \"따옴표\""), "<b>굵게</b> & \"따옴표\"", "글자는 그대로 둔다 — 화면에 글자로만 쓰므로 꾸밈으로 읽히지 않는다");
  assert.equal(cleanChat(cleanChat("  두 번  다듬어도   같다 ")), "두 번 다듬어도 같다");
});

test("말풍선 글 — 길면 줄인다(말풍선은 좁다)", () => {
  assert.equal(chatShort("짧은 말"), "짧은 말");
  assert.equal(chatShort("가".repeat(14)), "가".repeat(14));
  assert.equal(chatShort("가".repeat(15)), `${"가".repeat(13)}…`);
});

test("보내기 · 받기 — 말과 같은 3초 간격 · 받은 글도 다시 다듬는다 · 아는 사람 것만 · 온 바다에 들린다", () => {
  const sea = src("./useSea.ts");
  assert.ok(sea.includes('chat: (text) => { const now = seaNow(), x = cleanChat(text); if (!link || !map.size || !x) return "off"; if (now - saidAt < SAY_EVERY_MS) return "wait"; if (!link.send({ k: "c", t: tag, x })) return "off"; saidAt = now;'));
  assert.ok(sea.includes('const peer = map.get(o.t), now = seaNow(), x = cleanChat(o.x); if (!peer || !x || now - (heardC.get(o.t) ?? 0) < HEAR_EVERY_MS) return;'));
  const recv = sea.slice(sea.indexOf('if (o.k === "c" && isTag(o.t) && o.t !== tag) {'), sea.indexOf('if ((o.k === "s" || o.k === "b") && isTag(o.t) && o.t !== tag) {'));
  assert.ok(recv.length > 0 && !recv.includes("tooFar"), "채팅은 거리로 거르지 않는다(빠른 말 · 몸짓만 800m)");
  assert.ok(recv.includes("if (!roomRoom(now)) return;"), "받는 양의 상한은 다른 소식과 같이 쓴다");
  assert.equal((sea.match(/chat: \(\) => "off"/g) ?? []).length, 2, "연결이 없을 때의 기본값 — 처음과 정리 뒤 둘 다");
});

test("화면 — 글은 글자로만 쓴다 · 채팅 창을 닫지 않고 이어 쓴다 · 못 보냈으면 글이 남는다", () => {
  const v = src("../components/VoyageGame.tsx");
  assert.ok(!v.includes("dangerouslySetInnerHTML"), "받은 글을 꾸밈 글로 읽는 곳이 없다");
  assert.ok(v.includes("<li key={c.id} className={c.me ? \"is-me\" : undefined}><b>{c.n}</b>{c.text}</li>"));
  assert.ok(v.includes('if (r === "sent") { logChat("나", text, true); setDraft(""); setChatNote(""); }'));
  assert.ok(v.includes("maxLength={CHAT_MAX}"));
  assert.ok(v.includes("if (!chatOpen.current) tell(`${h.n}: ${h.line}`);"), "창이 열려 있으면 알림이 기록을 가리지 않는다");
  assert.ok(v.includes("setChatLog((l) => [...l.slice(-29),"), "기록은 서른 줄까지 — 저장하지 않는다");
});

test("자리 — 채팅은 위 칩 줄에 · 오른쪽 단추 줄에는 없다(여섯째 단추가 질주 단추를 덮었다)", () => {
  const v = src("../components/VoyageGame.tsx"), css = src("../styles/voyage.css");
  assert.ok(v.includes('className={`voy-chip is-soft is-chat ${chatNew ? "is-on" : ""}`} onClick={() => open("say")}'));
  for (const side of v.split('<div className="voy-side').slice(1)) assert.ok(!side.slice(0, side.indexOf("</div>")).includes('open("say")'), "오른쪽 줄에 채팅 · 인사 단추를 다시 넣지 않는다");
  assert.ok(css.includes(".voy-side, .voy-shell.is-look2 .voy-side { bottom: calc(var(--game-safe-bottom, 0px) + 134px); grid-auto-flow: column; grid-template-rows: repeat(auto-fill, 57px);"), "아래 끝을 질주 단추 위로 묶고, 모자라면 옆줄로 넘긴다");
  assert.ok(css.includes(".voy-side.is-fish, .voy-shell.is-look2 .voy-side.is-fish { bottom: calc(var(--game-safe-bottom, 0px) + 240px); }"), "낚시 중엔 안내 글 상자 위에서");
  assert.ok(css.includes("@media (max-height: 480px) and (orientation: landscape) { .voy-shell.is-look2 .voy-side { right: 136px; top: calc(var(--game-safe-top, 0px) + 62px + var(--voy-drop, 0px)); }"), "눕힌 화면 — 작은 지도 옆 한 줄");
  assert.ok(css.includes("calc(100% - var(--game-safe-bottom, 0px) - 287px)"), "낮은 세로 화면 — 닻 단추 위에서 멈춘다");
  // 세로 줄(옆줄 넘김)은 높이 720 부터 — 그 아래에선 넘어간 둘째 줄이 가운데의 닻 단추와 만난다(안전 영역 59/34 · 칩 줄 셋일 때 718 까지). 두 문턱은 붙어 있어야 한다
  assert.ok(css.includes("@media (min-height: 720px) and (orientation: portrait) {\n  .voy-side, .voy-shell.is-look2 .voy-side { bottom:"));
  assert.ok(css.includes("@media (max-height: 719px) and (orientation: portrait) { .voy-side, .voy-shell.is-look2 .voy-side { grid-auto-flow: column; top:"), "720 미만은 가로 한 줄");
  assert.ok(css.includes("@media (max-height: 719px) and (orientation: portrait) { .voy-side.is-fish, .voy-shell.is-look2 .voy-side.is-fish { top: min(calc(var(--game-safe-top, 0px) + 204px + var(--voy-drop, 0px)), calc(100% - var(--game-safe-bottom, 0px) - 302px)); } }"), "낚시 중 가로 한 줄은 두 줄짜리 안내 글 상자 위에서");
  // 폭 400 이하: 대결 칩이 같이 떠 있을 때만 그림으로 줄인다(그때만 칩 줄이 한 줄 늘어 모든 단추가 38px 내려갔다). 대결 칩이 없으면 글자를 둔다 — 그림만으로는 채팅을 찾지 못했다
  assert.ok(css.includes("@media (max-width: 400px) { .voy-chips:has(.is-duel, .is-duel-hint) .voy-chip.is-chat { font-size: 0; gap: 0; } }"));
  assert.ok(css.includes("@supports not selector(:has(a)) { @media (max-width: 400px) { .voy-chip.is-chat { font-size: 0; gap: 0; } } }"), ":has 를 모르는 브라우저는 예전처럼 늘 그림만 — 칩 줄이 늘지 않는 쪽으로");
  assert.ok(css.includes(".voy-shell.is-look2.is-calm .voy-chips > .voy-chip.is-chat { opacity: 1; }"), "한가로운 항해에서도 채팅 칩은 흐려지지 않는다");
  assert.ok(css.indexOf(".voy-shell.is-look2.is-calm .voy-chips > .voy-chip.is-chat { opacity: 1; }") > css.indexOf(".voy-shell.is-look2.is-calm :is(.voy-side, .voy-chips > .voy-chip:not("), "흐리게 하는 규칙보다 뒤에 있어야 이긴다(무게가 같다)");
  assert.ok(v.includes('{phase === "idle" && <div className="voy-side is-fish">'), "낚시 한 판이 도는 동안에는 오른쪽 단추가 없다 — 릴 · 장력 막대와 겹칠 일이 없다");
  // 질주 단추의 자리(아래 32 + 지름 86 = 118)보다 묶는 선(134)이 위다 — 단추 크기를 키우면 이 수도 같이 올린다
  assert.ok(/\.voy-boost \{[^}]*bottom: calc\(var\(--game-safe-bottom, 0px\) \+ 32px\)/.test(css) && css.includes(".voy-shell.is-look2 .voy-boost { width: 86px; height: 86px;"));
});

test("찾기 — 채팅 칩은 혼자 있어도 보이고, 만나기 창에도 들어가는 길이 있다", () => {
  const v = src("../components/VoyageGame.tsx");
  // 사람이 있을 때만 띄웠더니 혼자 들어온 사람은 채팅이 어디 있는지 알 길이 없었다
  assert.ok(v.includes('{ready && meet && sheet !== "wear" && <button type="button" className={`voy-chip is-soft is-chat'), "만나기를 켠 동안에는 늘 보인다");
  assert.ok(!v.includes('{ready && talk && sheet !== "wear" && <button type="button" className={`voy-chip is-soft is-chat'));
  assert.ok(v.includes('{meet && sea.state === "on" && <ActionButton wide onClick={() => open("say")}>채팅 열기</ActionButton>}'), "좁은 폰에서는 칩이 그림뿐이라 글로 된 길을 하나 더 둔다");
  // 들을 사람이 없으면 보내지 않고 까닭을 말한다 — '연결을 확인해 주세요' 는 혼자일 때 틀린 말이다
  assert.ok(v.includes("const text = draft.trim(); if (!text || !talk) return;"));
  assert.ok(v.includes("disabled={!draft.trim() || !talk}>보내기</button>"));
  assert.ok(v.includes('{talk ? "아직 나눈 말이 없어요. 아래에 써 보세요" : "아직 나눈 말이 없어요"}'));
  assert.ok(v.includes('{talk ? chatNote : sea.state === "on" ? "지금 바다에 다른 사람이 없어요. 누가 들어오면 여기서 바로 말할 수 있어요" : "지금은 바다와 연결되어 있지 않아요. 잠시 뒤 다시 열어 주세요"}'));
});

test("말풍선으로 다 읽히는 글은 알림으로 또 띄우지 않는다 — 잘린 글 · 화면 밖 · 겨루는 중이면 알림이 뜬다 (README 10.135)", () => {
  const v = readFileSync(new URL("../components/VoyageGame.tsx", import.meta.url), "utf8"), line = v.split("\n").find((x) => x.includes('if (h.kind === "chat")')) ?? "";
  for (const k of ["!busy", "!hiddenSea.current", "h.short === h.line", "g?.inView(h.t)", "if (!read)", "logChat(h.n, h.line)"]) assert.ok(line.includes(k), k);
  const g = readFileSync(new URL("./voyage3d/scene.ts", import.meta.url), "utf8"); assert.match(g, /ringR = o \? 1\.6 \+ others\.lengthOf\(o\.t\) \* 0\.56/, "조준 고리는 겨눈 배 크기만큼");
});
