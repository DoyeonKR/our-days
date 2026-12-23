/* 사람마다의 배 · 대포(2026-12-23 "비싼 무기일수록 더 강하게 · 비싼 배일수록 체력도 더 많아지는 구조 · 커플이더라도 독립적으로").
 *  · 하트 지갑은 둘이 같이 쓰지만, 산 배 · 대포는 산 사람만 갖는다. 타는 배 · 단 대포도 여기가 기준이다.
 *  · 이 날 전에 산 것(voyage.boats · guns.own)은 누가 샀는지 기록이 없어 둘 다 가진 것으로 친다(옷장과 같은 방식).
 *  · 저장은 fishPlus.dock = { 사람: { boats, guns, boat, gun } } 한 칸. fishPlus.voyage · fishPlus.guns 안에 두면
 *    옛 앱이 아는 칸으로 다시 지으며 지운다 — 상대가 옛 앱으로 저장 한 번만 해도 내가 산 것이 사라진다.
 *  · 여기는 모양만 안다. 어떤 배 · 대포가 진짜인지는 voyage.ts · seaguns.ts 가 거른다(서로 물리지 않게). */
import type { IslandState } from "./island.ts";
import { fishPlusOf, withFishPlus } from "./fishplus.ts";

/** boats · guns 내가 산 것 · boat · gun 내가 타는 배 · 단 대포 */
export type Dock = { boats: string[]; guns: string[]; boat?: string; gun?: string };
const strs = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 24))].slice(0, 32) : []);
const all = (st: Pick<IslandState, "fishPlus">): Record<string, unknown> => { const d = fishPlusOf(st).dock; return d && typeof d === "object" && !Array.isArray(d) ? (d as Record<string, unknown>) : {}; };
/** 읽기 — 모양이 틀린 칸은 버린다 */
export function dockOf(st: Pick<IslandState, "fishPlus">, who: string | undefined): Dock {
  const o = who ? all(st)[who] : null; if (!o || typeof o !== "object" || Array.isArray(o)) return { boats: [], guns: [] };
  const r = o as Record<string, unknown>;
  return { boats: strs(r.boats), guns: strs(r.guns), ...(typeof r.boat === "string" ? { boat: r.boat } : {}), ...(typeof r.gun === "string" ? { gun: r.gun } : {}) };
}
/** 한 사람의 칸만 고친다 — 고친 사람을 맨 뒤로, 뒤의 넷만 남긴다(커플은 둘이다) */
export function withDock(st: IslandState, who: string, patch: Partial<Dock>): IslandState {
  const { [who]: _had, ...rest } = all(st); void _had;
  return withFishPlus(st, { dock: Object.fromEntries([...Object.entries(rest), [who, { ...dockOf(st, who), ...patch }]].slice(-4)) });
}
