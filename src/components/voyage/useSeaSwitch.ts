"use client";

/* public/sea.json 의 스위치 하나(2026-12-27) — 두 폰으로 확인하지 못한 바다 기능을 배포 없이 끄고 켠다.
 * useSea 의 스위치(on · duel · cannon)는 그 훅이 읽는다. 여기는 그 밖의 것(side …)만. 못 읽으면 꺼진다. */
import { useEffect, useState } from "react";
import { asset } from "@/lib/base";

export function useSeaSwitch(name: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetch(`${asset("/sea.json")}?t=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j: Record<string, unknown> | null) => { if (alive) setOn(!!j && j[name] === true); }).catch(() => { /* 못 읽으면 꺼 둔다 */ });
    return () => { alive = false; };
  }, [name]);
  return on;
}
