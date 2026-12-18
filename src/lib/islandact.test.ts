// 섬 저장 한 번(lib/islandact, 2026-12-18 리뷰) — 잠그는 것:
//   응답만 잃고 끝난 저장을 같은 일로 다시 하면, 앞선 저장이 들어갔는지 먼저 보고 다시 하지 않는다(같은 물고기를 두 번 담거나 팔지 않는다).
//   들어갔으면 첫 시도의 결과를 돌려준다 · 안 들어갔으면 다시 한다 · 다시 할 때는 캐시로 시작하지 않는다 · 못 읽으면 make 를 부르지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { runAct, type ActRes, type ActRow, type LostSave } from "./islandact.ts";
import type { IslandState } from "./island.ts";

type Row = ActRow;
/** 가짜 서버 — 저장은 버전이 맞으면 들어간다. drop 이면 들어간 뒤 응답만 잃는다, down 이면 읽기 · 저장 모두 실패 */
function server(start = 0) {
  const sv = { row: { version: 1, state: { coins: start, _saves: [] as string[] } as unknown as IslandState } as Row, drop: false, down: false, cutAfterSave: false, saves: 0 };
  const io = (cached: Row | null, log: string[] = []) => ({
    cached,
    load: async () => { if (sv.down) throw new Error("offline"); return structuredClone(sv.row); },
    save: async (v: number, st: IslandState, mark: string) => {
      if (sv.down) throw new Error("offline");
      if (v !== sv.row.version) throw new Error("conflict");
      const marks = [...((sv.row.state as unknown as { _saves: string[] })._saves), mark];
      sv.row = { version: v + 1, state: { ...st, _saves: marks } as IslandState }; sv.saves++;
      if (sv.cutAfterSave) { sv.cutAfterSave = false; sv.down = true; throw new Error("lost reply"); } // 들어간 뒤 연결이 끊긴다
      if (sv.drop) throw new Error("lost reply");
      return structuredClone(sv.row);
    },
    newMark: (() => { let i = 0; return () => `m${++i}`; })(),
    keep: () => {}, fail: (why: string) => { log.push(why); },
  });
  return { sv, io };
}
const coins = (r: Row) => (r.state as unknown as { coins: number }).coins;
const store = (roll: number) => (st: IslandState): ActRes & { roll: number } => ({ ok: true, state: { ...st, coins: (st as unknown as { coins: number }).coins + 100 } as IslandState, roll });

test("응답을 잃고 실패로 끝난 담기를 다시 눌러도 한 번만 들어가고, 첫 시도의 결과를 돌려준다", async () => {
  const { sv, io } = server(), pend: LostSave<ActRes & { roll: number }>[] = [];
  // 1) 저장은 들어갔는데 응답을 잃고, 그 뒤로 연결이 끊겨 다시 읽기도 실패 → 실패
  sv.cutAfterSave = true;
  assert.equal(await runAct(io(structuredClone(sv.row)), store(0.1), pend), null);
  assert.equal(sv.saves, 1); assert.equal(coins(sv.row), 100); assert.equal(pend.length, 1, "들어갔을지 모를 저장을 기억한다");
  // 2) 연결이 돌아와 다시 누른다(다른 운) — 서버에 첫 표식이 보이니 다시 하지 않는다
  sv.down = false;
  const again = await runAct(io(structuredClone(sv.row)), store(0.9), pend);
  assert.ok(again?.ok); assert.equal(again.roll, 0.1, "첫 시도의 결과");
  assert.equal(sv.saves, 1); assert.equal(coins(sv.row), 100, "두 번 담기지 않는다");
  assert.equal(pend.length, 0);
});

test("앞선 저장이 정말 안 들어갔으면 다시 하고, 다시 할 때는 캐시로 시작하지 않는다", async () => {
  const { sv, io } = server(), pend: LostSave<ActRes>[] = [{ mark: "never", res: { ok: true, state: sv.row.state } }];
  let made = 0;
  const stale: Row = { version: 0, state: sv.row.state }; // 낡은 캐시 — 이걸로 시작하면 버전 충돌
  const r = await runAct(io(stale), (st) => { made++; return store(0.5)(st); }, pend);
  assert.ok(r?.ok); assert.equal(made, 1, "서버에서 읽은 행으로 한 번에"); assert.equal(sv.saves, 1); assert.equal(pend.length, 0);
});

test("기억한 저장이 있는데 서버를 못 읽으면 make 를 부르지 않고 실패한다", async () => {
  const { sv, io } = server(), log: string[] = [], pend: LostSave<ActRes>[] = [{ mark: "x", res: { ok: true, state: sv.row.state } }];
  sv.down = true; let made = 0;
  const r = await runAct(io(structuredClone(sv.row), log), (st) => { made++; return store(0)(st); }, pend);
  assert.equal(r, null); assert.equal(made, 0); assert.equal(log.length, 1); assert.equal(pend.length, 1, "다음에 다시 본다");
});

test("일 열쇠 없이 부르면 예전처럼 — 한 번의 부름 안에서만 응답을 잃은 저장을 알아본다", async () => {
  const { sv, io } = server(); sv.drop = true;
  const r = await runAct(io(structuredClone(sv.row)), store(0.2));
  assert.ok(r?.ok); assert.equal(sv.saves, 1, "다시 읽어 표식을 보고 멈춘다");
});
