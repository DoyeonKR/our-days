/* 섬 저장 한 번(2026-12-18 리뷰) — 바다 여행 useIslandAct 의 순수한 몸통. 먼저 가진 행으로 저장해 보고, 버전이 어긋나면 다시 읽어 두 번까지.
 * 응답만 잃은 저장은 표식(_saves)으로 알아보고 두 번 하지 않는다.
 *  · pend — 같은 일(예: 한 번 끌어올린 물고기)에서 응답을 잃은 저장들. 부르는 쪽이 일마다 같은 배열을 넘기면
 *    한 번 실패하고 다시 눌러도, 앞선 저장이 사실 들어갔는지 먼저 본다(예전엔 그 표식을 버려 같은 물고기를 두 번 담거나 팔았다).
 *    들어간 것이 보이면 그때의 결과(첫 시도의 운 · 담기/팔기)를 돌려준다 — 다시 굴리지 않는다.
 *  · pend 가 있으면 가진 행(캐시)으로 시작하지 않는다 — 캐시에는 그 표식이 있을 수 없다. 못 읽으면 make 를 부르지 않고 실패.
 * 이 파일은 순수(소켓 · React 없음) — 화면은 components/voyage/useIslandAct. */
import type { IslandState } from "./island.ts";

export type ActRes = { ok: true; state: IslandState } | { ok: false; reason: string };
export type ActRow = { version: number; state: IslandState };
export type LostSave<R> = { mark: string; res: R };
export const SAVE_FAILED = "저장하지 못했어요. 잠시 후 다시 해 주세요";

const marksOf = (r: ActRow | null): string[] => { const m = (r?.state as { _saves?: unknown } | undefined)?._saves; return Array.isArray(m) ? m : []; };

export type ActIO<Row extends ActRow> = {
  cached: Row | null;
  load: () => Promise<Row | null>;
  save: (version: number, state: IslandState, mark: string) => Promise<Row>;
  newMark: () => string;
  keep: (r: Row) => void;
  fail: (why: string) => void;
};

export async function runAct<R extends ActRes, Row extends ActRow>(io: ActIO<Row>, make: (st: IslandState) => R, pend: LostSave<R>[] = []): Promise<R | null> {
  const landed = (r: Row): R | null => { const ms = marksOf(r), hit = pend.find((l) => ms.includes(l.mark)); if (!hit) return null; io.keep(r); pend.length = 0; return hit.res; };
  let cached = pend.length ? null : io.cached;
  for (let tries = 0; tries < 3; tries++) {
    const fromCache = cached !== null;
    const r: Row | null = cached ?? (await io.load().catch(() => null));
    cached = null;
    if (!r) break;
    if (!fromCache) { const done = landed(r); if (done) return done; } // 응답만 잃었고 이미 들어갔다
    const res = make(r.state);
    if (!res.ok) {
      if (fromCache) continue; // 가진 행이 낡았을 수 있다
      io.keep(r); io.fail(res.reason); return res;
    }
    const mark = io.newMark();
    try {
      io.keep(await io.save(r.version, res.state, mark));
      pend.length = 0; return res;
    } catch {
      pend.push({ mark, res });
    }
  }
  if (pend.length) { const r = await io.load().catch(() => null); const done = r ? landed(r) : null; if (done) return done; }
  io.fail(SAVE_FAILED);
  return null;
}
