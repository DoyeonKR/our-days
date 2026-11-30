// 오늘의 질문 — 상대 답에 반응 · 한 줄(2026-11-30, README §10.30). 공개 규칙 · 푸시에 본문 없음 · 표가 없을 때 숨김을 잠근다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { activityRoute, activityPresentation } from "./activity.ts";

const root = join(import.meta.dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");
const mig = read("supabase/migrations/20261130000000_qa_answer_replies.sql");

test("서버 — 공개 규칙(qa_i_answered)을 보기 · 남기기 · 고치기 모두에 건다 · 상대 답에만", () => {
  const sel = /create policy qar_select[\s\S]*?;/.exec(mig)?.[0] ?? "";
  assert.match(sel, /public\.qa_i_answered\(couple_id, question_id\)/, "내가 답하지 않은 질문의 반응이 보이면 상대 답이 새어 나간다");
  for (const name of ["qar_insert", "qar_update"]) {
    const p = new RegExp(`create policy ${name}[\\s\\S]*?\\n\\);|create policy ${name}[\\s\\S]*?\\);\\n`).exec(mig)?.[0] ?? "";
    assert.match(p, /public\.qa_i_answered\(couple_id, question_id\)/, `${name} 공개 규칙`);
    assert.match(p, /a\.user_id <> \(select auth\.uid\(\)\)/, `${name} 상대 답에만`);
  }
  assert.match(mig, /constraint qa_answer_replies_one unique \(answer_id, user_id\)/);
  assert.match(mig, /char_length\(body\) between 1 and 80/);
  assert.match(mig, /references public\.qa_answers\(id\) on delete cascade/);
  assert.match(mig, /capture_couple_activity\('answer_reply', ''\)/, "활동함엔 본문을 싣지 않는다");
  assert.equal(read("supabase/schema.sql").split(mig).length - 1, 1, "schema.sql 끝에 원문 한 번");
});

test("화면 — 답이 열린 뒤에만 · 표가 없으면(null) 숨김 · 푸시에 한 줄 글을 싣지 않는다", () => {
  const ui = read("src/components/DailyQuestion.tsx");
  assert.match(ui, /\{replies && partner\.id && \(\s*<ReplyBar/, "상대 답이 보일 때만 반응 칸");
  const save = ui.slice(ui.indexOf("async function saveReply("), ui.indexOf("async function saveReply(") + 1600);
  assert.match(save, /sendEventPush\(/);
  assert.doesNotMatch(save, /sendEventPush\([^)]*\bbody\b/, "푸시 본문에 한 줄 글이 들어가면 잠금 화면에 그대로 뜬다");
  assert.match(save, /if \(created \|\| newLine\)/, "이모지만 바꿔 누를 때마다 울리지 않는다");
  assert.match(ui, /ev\.nativeEvent\.isComposing/, "한글 조합 중 Enter 는 보내지 않는다");
  const couple = read("src/lib/couple.ts");
  assert.match(couple, /export type Answer = \{ id\?: string;/);
  assert.match(couple, /onConflict: "answer_id,user_id"/);
});

test("활동함 · 알림 — answer_reply 는 오늘의 질문 카드로", () => {
  assert.deepEqual(activityRoute("answer_reply"), { view: "home", focus: "today-question" });
  const ev = { id: "1", couple_id: "c", actor_user: "p", kind: "answer_reply" as const, entity_id: null, summary: null, metadata: {}, created_at: "2026-12-01T00:00:00Z" };
  assert.equal(activityPresentation(ev, [], "me").title, "상대님이 오늘의 질문 답에 반응했어요");
  assert.match(read("src/lib/accountPolicy.ts"), /"qa_answer_replies",/);
});
