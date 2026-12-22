"use client";

/* 바다 위 주인 레이드(2026-12-17) — 도전 · 저장 · 정산의 순서. 판은 BossRaidGame, 규칙은 lib/bossraid · lib/fishing 그대로이고 옛 낚시 화면(FishingGame 의 openRaid ~ closeRaid)과 같은 약속을 지킨다:
 *  · 여는 순간 도전 한 번을 쓴다. 안내 화면에서 나가면 돌려준다.
 *  · 판이 끝나는 순간 저장한다(결과 창을 닫기 전에 앱이 꺼져도 깎은 몫 · 토벌이 남는다).
 *  · 토벌 저장이 없으면(연결 끊김 · 상대가 먼저) 왕관 물고기를 건네지 않는다 — 건네면 같은 주인을 다시 잡아 또 받는다.
 *  · 시즌 미션은 토벌을 처음 적는 저장에만 센다. */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RaidSetup } from "@/components/BossRaidGame";
import { asset } from "@/lib/base";
import { paidMult, raidScores, raidTierOfMult, tierReward } from "@/lib/bossmark";
import { partnerWound, raidInterrupted, raidKillPace, raidLeft, raidScore, raidTune, type Raid } from "@/lib/bossraid";
import { bossLost, bossOpen, bossPhase, bossRecOf, bossRefund, bossWon, spotArtKey, SPOTS, type FishResult, type FishStat, type GearResult } from "@/lib/fishing";
import { bossArt, bossChunk, bossDuo, bossHp, bossOf, bossReward, bossTriesLeft, type FishBoss } from "@/lib/fishingworld";
import type { IslandState } from "@/lib/island";
import { gameNow } from "@/lib/islandsync";
import { kstDate } from "@/lib/kst";
import { withTimeout } from "@/lib/logreview";
import { seasonAdd } from "@/lib/season";

type Act = <R extends FishResult | GearResult>(make: (st: IslandState) => R) => Promise<R | null>;
type Saved = { res: FishResult | GearResult | null; note: string };
export type OpenRaid = RaidSetup & { key: string; seen: number };
/** 끝난 판에서 정산이 읽는 것 — 예전 판(Raid)도, 릴 겨루기(lib/bossreel 의 bossReelRaid)도 이 모양이다 */
export type RaidDone = Pick<Raid, "dealt" | "tune" | "t" | "end"> & { away?: boolean };
const CLOSE_MS = 10_000;

export function useRaid({ act, who, couple, say, onCaught }: { act: Act; who: string; couple: boolean; say: (t: string, big?: boolean) => void; /** 토벌이 저장됐다 — 왕관 물고기를 끌어올린다. late 면 결과 창을 닫은 뒤에 들어간 저장이다(화면이 쉴 때 건넨다) */ onCaught: (boss: FishBoss, note: string, late?: boolean) => void }) {
  const [raid, setRaid] = useState<OpenRaid | null>(null), [opening, setOpening] = useState(false);
  const now = useRef<OpenRaid | null>(null), done = useRef<RaidDone | null>(null), saving = useRef<Promise<Saved> | null>(null), retry = useRef<(() => Promise<Saved>) | null>(null), lock = useRef(false), closing = useRef(false), alive = useRef(true);
  const put = useCallback((r: OpenRaid | null) => { now.current = r; setRaid(r); }, []);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const today = () => kstDate(gameNow());

  const saveWin = useCallback((b: FishBoss, seen: number, kill?: { id: number; score: number }): Promise<Saved> => {
    let pay = 0, extra = "";
    return act((s): FishResult | GearResult => {
      const rec = bossRecOf(s, b.key), won = bossWon(s, b.key, who, today(), seen, kill), first = won.ok && won.state !== s, after = first ? (rec?.caught ?? 0) + 1 : rec?.caught ?? 0, mult = won.ok ? paidMult(won.state, b.key, after) : 1;
      pay = tierReward(bossReward(b, Math.max(0, after - 1)), mult); extra = mult !== 1 ? ` · 겨루기 ${raidTierOfMult(mult).name} ×${mult}` : ""; // 바다의 주인 판은 릴 겨루기다(2026-12-22) — 옛 낚시 화면(FishingGame)은 제 문구를 따로 쓴다
      const last = won.ok ? bossRecOf(won.state, b.key)?.last : undefined;
      if (last && couple) { const me = last.dmg[who] ?? 0, you = Object.entries(last.dmg).filter(([k]) => k !== who).reduce((a, [, v]) => a + v, 0); if (you > 0) extra += ` · 둘이 함께(나 ${Math.round(me * 100)}% · 상대 ${Math.round(you * 100)}%)`; }
      return first && won.ok ? { ...won, state: seasonAdd(won.state, gameNow(), { boss: 1 }) } : won;
    }).then((res) => ({ res, note: res?.ok ? `${b.name} 토벌! 보상 하트 +${pay.toLocaleString()}${extra}` : res ? res.reason : `${b.name} 토벌을 저장하지 못했어요` }));
  }, [act, couple, who]);

  const open = useCallback((b: FishBoss, eff: Record<FishStat, number>) => {
    if (lock.current || now.current) return;
    lock.current = true; setOpening(true); const day = today();
    void act((s) => bossOpen(s, b.key, who, day)).then((res) => {
      if (!res?.ok) return;
      if (!alive.current) { void act((s) => bossRefund(s, b.key, who, day)); return; } // 여는 저장이 도는 사이 창을 닫았다 — 겨루지 않았으니 돌려준다
      const rec = bossRecOf(res.state, b.key), hp = bossHp(rec, day), seen = rec?.caught ?? 0, spot = SPOTS.find((x) => x.key === b.spot);
      done.current = null; saving.current = null; retry.current = null;
      put({ key: b.key, seen, name: b.name, species: b.species, art: bossArt(b), seed: Math.floor(Math.random() * 2 ** 31), tune: raidTune(b.difficulty, bossPhase(hp), eff), hp, chunk: bossChunk(b, rec, who, day), wound: couple ? partnerWound(rec?.log, who, day) : 0, duo: couple && bossDuo(rec, who, day), marks: raidScores(res.state, b.key, seen), reward: bossReward(b, seen), triesLeft: bossTriesLeft(rec, who, day), bg: spot ? asset(`/fishing/${spotArtKey(spot)}.webp${spot.key === "galapagos" ? "?v=2" : ""}`) : undefined });
    }).catch(() => null).finally(() => { lock.current = false; if (alive.current) setOpening(false); });
  }, [act, couple, put, who]);

  /** 판이 끝났다 — 한 번만 온다. 바로 저장한다 */
  const end = useCallback((r: RaidDone) => {
    const cur = now.current; if (!cur || done.current) return; done.current = r; const day = today();
    if (r.end === "kill") { const b = bossOf(cur.key), pace = raidKillPace(r); if (b) { retry.current = () => saveWin(b, cur.seen, pace === null ? undefined : { id: cur.seed, score: pace }); saving.current = retry.current(); } return; }
    const dealt = Math.max(0, cur.chunk * raidScore(r)); // 못 깎은 판도 적는다 — 토벌 보상은 점수의 평균이다
    saving.current = act((s) => bossLost(s, cur.key, dealt, day, who, cur.seen, cur.seed, raidInterrupted(r) ? undefined : raidScore(r))).then((res) => {
      const rec = res?.ok ? bossRecOf(res.state, cur.key) : undefined, left = rec ? bossHp(rec, day) : Math.max(0.03, raidLeft(cur.hp, cur.chunk, r));
      return { res, note: res?.ok ? (dealt <= 0.0005 ? `${cur.name} 체력을 깎지 못했어요` : `${cur.name} 체력 ${Math.round(cur.hp * 100)}% → ${Math.round(left * 100)}%`) : res ? res.reason : "깎은 체력을 저장하지 못했어요" };
    });
  }, [act, saveWin, who]);
  /** 안내 화면에서 나갔다 */
  const quit = useCallback(() => { const cur = now.current; put(null); if (cur) void act((s) => bossRefund(s, cur.key, who, today())); }, [act, put, who]);
  /** 결과 창을 닫는다 — 판 끝에 건 저장을 기다린 뒤에 */
  const close = useCallback(() => {
    const cur = now.current, r = done.current; if (!cur || closing.current) return; if (!r) { put(null); return; } closing.current = true;
    /* 10초 안에 안 끝난 토벌 저장이 뒤늦게 들어가면 왕관 물고기를 건넨다(2026-12-21) — 예전엔 소식 한 줄뿐이라 토벌 하트만 받고 물고기는 사라졌다.
     *  뒤늦게 온 것이 응답 없음(res null)이면 닫는 길처럼 한 번 더 저장해 본다 — 이미 들어갔으면 출현 번호(seen)가 바뀌어 bossWon 이 거절한다(두 번 받지 않는다) */
    const again = retry.current;
    const late = (l: Saved | null) => {
      if (!l) return; if (r.end !== "kill") { say(l.note); return; }
      void (!l.res && again ? again().catch(() => l) : Promise.resolve(l)).then((s) => { const b = bossOf(cur.key); if (!alive.current) return; say(s.note); if (b && s.res?.ok) onCaught(b, s.note, true); });
    };
    void withTimeout(saving.current ?? Promise.resolve(null), CLOSE_MS, late).then(async (got) => {
      let saved = got; if (r.end === "kill" && saved && !saved.res && retry.current) saved = await retry.current().catch(() => got);
      put(null); if (!alive.current) return;
      const b = bossOf(cur.key); if (r.end !== "kill" || !b || !saved?.res || !saved.res.ok) { say(saved?.note ?? `${cur.name} 결과를 저장하지 못했어요`); return; }
      onCaught(b, saved.note);
    }, () => { put(null); say(`${cur.name} 결과를 저장하는 중이에요. 끝나면 알려 드릴게요`); }).finally(() => { closing.current = false; saving.current = null; retry.current = null; });
  }, [onCaught, put, say]);
  return { raid, opening, open, end, quit, close };
}
