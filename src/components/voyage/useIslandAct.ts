"use client";

/* 섬 행 저장 — 낚시 화면의 act() 와 같은 약속(2026-12-16). 먼저 가진 행으로 저장해 보고, 버전이 어긋나면 다시 읽어 두 번까지.
 * 응답만 잃은 저장은 표식(_saves)으로 알아보고 두 번 하지 않는다(몸통은 lib/islandact — once 를 넘기면 실패 뒤 다시 눌러도). 앞선 저장이 돌고 있으면 줄을 선다. */
import { useCallback, useEffect, useRef, useState } from "react";
import { loadIsland, saveIsland, type IslandRow } from "@/lib/couple";
import { islandSnapshot, refreshIsland, watchIslandStore } from "@/lib/islandstore";
import type { IslandState } from "@/lib/island";
import { runAct, type ActRes, type LostSave } from "@/lib/islandact";
import { withTimeout } from "@/lib/logreview";

type Res = ActRes;
/** 읽기 · 저장 한 번의 상한(2026-12-21) — 응답이 멎은 요청이 줄(tail)을 영영 막아 그 뒤 저장이 모두 '저장 중'에 갇혔다.
 *  넘기면 실패로 보고 runAct 가 그 표식을 남겨 다시 읽어 본다(늦게 들어갔어도 두 번 하지 않는다). 바다 화면만 쓴다 — 다른 화면의 저장은 그대로 */
export const VOYAGE_SAVE_MS = 15_000;

export function useIslandAct(coupleId: string | null, onFail: (why: string) => void) {
  const rowRef = useRef<IslandRow | null>(null);
  const [row, setRow] = useState<IslandRow | null>(null);
  const [loaded, setLoaded] = useState(false);
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  const fail = useRef(onFail);
  useEffect(() => { fail.current = onFail; });
  const keep = useCallback((r: IslandRow | null) => { rowRef.current = r; setRow(r); }, []);

  useEffect(() => watchIslandStore(coupleId, (snap) => {
    if (!snap.loaded) return;
    const cur = rowRef.current;
    if (!(cur && snap.row && snap.row.version < cur.version) && (snap.row || !snap.error)) keep(snap.row);
    setLoaded(true);
  }), [coupleId, keep]);
  /** 처음 읽기가 연결 탓에 실패했는지 — 섬이 없는 것과 가른다(예전엔 둘 다 '섬을 먼저 만들어 주세요') */
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => { void refreshIsland(coupleId).then(() => setFailed(false), () => { setFailed(true); setLoaded(true); }); }, [coupleId, tries]);
  const retry = useCallback(() => { setFailed(false); setLoaded(false); setTries((n) => n + 1); }, []); // 다시 읽는 동안은 '나가는 중' — '섬을 먼저 만들어 주세요'가 잠깐 비치지 않게

  const fresh = useCallback((): IslandRow | null => {
    const a = rowRef.current, b = islandSnapshot(coupleId).row;
    return !a ? b : !b ? a : b.version > a.version ? b : a;
  }, [coupleId]);

  /** 응답을 잃은 저장 — 일(once)마다. 같은 일을 다시 하면 그 저장이 들어갔는지 먼저 본다(lib/islandact) */
  const pending = useRef(new WeakMap<object, LostSave<Res>[]>());
  const act = useCallback(<R extends Res>(make: (st: IslandState) => R, once?: object | boolean): Promise<R | null> => {
    // 못(ImugiPond)은 둘째 칸에 queued(boolean)를 넘긴다 — 일 열쇠는 객체일 때만
    const key = typeof once === "object" && once ? once : null;
    const run = (): Promise<R | null> => {
      let pend: LostSave<R>[] = [];
      if (key) { const got = pending.current.get(key) as LostSave<R>[] | undefined; if (got) pend = got; else pending.current.set(key, pend as LostSave<Res>[]); }
      return runAct<R, IslandRow>({ cached: fresh(), load: () => withTimeout(loadIsland(coupleId), VOYAGE_SAVE_MS), save: (v, st, mark) => withTimeout(saveIsland(coupleId, v, st, mark), VOYAGE_SAVE_MS), newMark: () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, keep, fail: (why) => fail.current(why) }, make, pend);
    };
    const p = tail.current.then(run, run);
    tail.current = p;
    return p;
  }, [coupleId, fresh, keep]);
  return { row, loaded, failed: failed && !row, retry, act, fresh };
}
