"use client";

/* 섬 행 저장 — 낚시 화면의 act() 와 같은 약속(2026-12-16). 먼저 가진 행으로 저장해 보고, 버전이 어긋나면 다시 읽어 두 번까지.
 * 응답만 잃은 저장은 표식(_saves)으로 알아보고 두 번 하지 않는다. 앞선 저장이 돌고 있으면 줄을 선다. */
import { useCallback, useEffect, useRef, useState } from "react";
import { loadIsland, saveIsland, type IslandRow } from "@/lib/couple";
import { islandSnapshot, refreshIsland, watchIslandStore } from "@/lib/islandstore";
import type { IslandState } from "@/lib/island";

type Res = { ok: true; state: IslandState } | { ok: false; reason: string };
const marksOf = (r: IslandRow | null): string[] => { const m = (r?.state as { _saves?: unknown } | undefined)?._saves; return Array.isArray(m) ? m : []; };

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
  useEffect(() => { void refreshIsland(coupleId).catch(() => setLoaded(true)); }, [coupleId]);

  const fresh = useCallback((): IslandRow | null => {
    const a = rowRef.current, b = islandSnapshot(coupleId).row;
    return !a ? b : !b ? a : b.version > a.version ? b : a;
  }, [coupleId]);

  const act = useCallback(<R extends Res>(make: (st: IslandState) => R): Promise<R | null> => {
    const run = async (): Promise<R | null> => {
      let cached = fresh();
      let lost: { mark: string; res: R } | null = null;
      for (let tries = 0; tries < 3; tries++) {
        const fromCache = cached !== null;
        const r: IslandRow | null = cached ?? (await loadIsland(coupleId).catch(() => null));
        cached = null;
        if (!r) break;
        if (lost && marksOf(r).includes(lost.mark)) { keep(r); return lost.res; } // 응답만 잃었고 이미 들어갔다
        lost = null;
        const res = make(r.state);
        if (!res.ok) {
          if (fromCache) continue; // 가진 행이 낡았을 수 있다
          keep(r);
          fail.current(res.reason);
          return res;
        }
        const mark = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        try {
          keep(await saveIsland(coupleId, r.version, res.state, mark));
          return res;
        } catch {
          lost = { mark, res };
        }
      }
      if (lost) {
        const r = await loadIsland(coupleId).catch(() => null);
        if (r && marksOf(r).includes(lost.mark)) { keep(r); return lost.res; }
      }
      fail.current("저장하지 못했어요. 잠시 후 다시 해 주세요");
      return null;
    };
    const p = tail.current.then(run, run);
    tail.current = p;
    return p;
  }, [coupleId, fresh, keep]);
  return { row, loaded, act, fresh };
}
