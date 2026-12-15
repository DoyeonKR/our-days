/* 뜰채 공중 베기의 봇 — fishsplash.test 가 난이도 · 판 길이 · 문지르기 막기를 잰다(앱 화면은 부르지 않는다). */
import { slashSplash, startSplash, stepSplash, type SplashState, type SplashTune } from "./fishsplash.ts";
import type { FishSpot } from "./fishing.ts";

export type SplashBot = { react: number; err: number; every: number; junkEye: number; hold?: boolean };
/** 사람 흉내 — 보고 움직이기까지 react 초, 겨눔 오차 err(화면 너비), every 초마다 한 획, 쓰레기를 알아볼 확률 */
export const CASUAL: SplashBot = { react: 0.42, err: 0.055, every: 0.5, junkEye: 0.75 };
export const SKILLED: SplashBot = { react: 0.28, err: 0.03, every: 0.36, junkEye: 0.95 };
/** 손을 떼지 않고 이어 긋는 손 — 다음 물고기로 손가락을 끌고 가 지그재그로 벤다(2026-12-15) */
export const ZIGZAG: SplashBot = { ...CASUAL, hold: true };
const FRAME = 1 / 60;

export function playSplash(spot: FishSpot, tune: SplashTune, seed: number, bot: SplashBot | "scribble" | "idle" | "tap", luck = 5, bait = 1): { s: SplashState; firstCut: number } {
  let s = startSplash(spot, luck, bait, seed, tune);
  let q = (seed * 48271 + 11) >>> 0;
  const rnd = () => { q = (Math.imul(q, 1103515245) + 12345) >>> 0; return (q >>> 8) / 16777216; };
  const noise = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
  const air = new Map<number, number>();
  let next = 0, stroke = 0, path: [number, number][] = [], firstCut = -1;
  let px = 0.5, py = 0.5;
  for (let i = 0; i < 90 * 60 && s.status === "on"; i++) {
    const t = i * FRAME;
    for (const f of s.fish) if (f.phase === "air" && !air.has(f.id)) air.set(f.id, t);
    if (bot === "scribble") {
      // 쉬지 않고 좌우로 문지른다 — 0.55초마다 손을 뗐다 댄다
      if (i % 33 === 0) stroke++;
      const nx = 0.5 + 0.36 * Math.sin(t * 13), ny = 0.45 + 0.16 * Math.sin(t * 3.1);
      s = slashSplash(s, px, py, nx, ny, stroke, FRAME, tune);
      px = nx; py = ny;
    } else if (bot === "tap") {
      const f = s.fish.find((v) => v.phase === "air" && v.kind !== "junk");
      if (f) s = slashSplash(s, f.x, f.y, f.x + 0.004, f.y, ++stroke, FRAME, tune);
    } else if (bot !== "idle") {
      if (path.length) {
        const [nx, ny] = path.shift()!;
        s = slashSplash(s, px, py, nx, ny, stroke, FRAME, tune);
        px = nx; py = ny;
      } else if (t >= next) {
        const seen = s.fish.filter((f) => f.phase === "air" && t - (air.get(f.id) ?? t) >= bot.react);
        const prey = seen.filter((f) => f.kind !== "junk").sort((a, b) => b.vy - a.vy);
        if (prey.length) {
          // 손을 떼지 않는 손은 지금 자리에서 끌고 가는 시간만큼 앞을 내다보고 겨눈다
          const a = prey[0], lead = 0.09 + (bot.hold && stroke > 0 ? (Math.hypot(a.x - px, a.y - py) / 1.5) : 0);
          const ax = a.x + a.vx * lead + noise() * bot.err, ay = a.y + a.vy * lead + noise() * bot.err;
          const b = prey[1];
          let ang = b ? Math.atan2(b.y - a.y, b.x - a.x) : rnd() * Math.PI;
          const trash = s.fish.filter((f) => f.phase === "air" && f.kind === "junk");
          const half = b ? Math.min(0.42, Math.hypot(b.x - a.x, b.y - a.y) + 0.1) : 0.15;
          // 쓰레기를 봤으면 비켜 긋고, 비킬 각이 없으면 잠깐 기다린다
          let clear = true;
          if (trash.length && rnd() < bot.junkEye) {
            clear = false;
            for (let k = 0; k < 8; k++) {
              const bad = trash.some((j) => {
                const dx = Math.cos(ang), dy = Math.sin(ang), along = (j.x - ax) * dx + (j.y - ay) * dy;
                return along > -0.2 && along < half + 0.06 && Math.abs((j.x - ax) * dy - (j.y - ay) * dx) < 0.13;
              });
              if (!bad) { clear = true; break; }
              ang += Math.PI / 8;
            }
          }
          if (!clear) { next = t + 0.12; s = stepSplash(s, FRAME, tune); continue; }
          const n = 7, sx = ax - Math.cos(ang) * 0.12, sy = ay - Math.sin(ang) * 0.12;
          const ex = ax + Math.cos(ang) * half, ey = ay + Math.sin(ang) * half;
          const cut = Array.from({ length: n }, (_, k) => [sx + ((ex - sx) * (k + 1)) / n, sy + ((ey - sy) * (k + 1)) / n] as [number, number]);
          if (bot.hold && stroke > 0) {
            // 손을 떼지 않고 지금 자리에서 다음 획 시작점까지 끌고 간다(초당 화면 너비 1.2 ~ 1.8 — 손가락 빠르기는 고르지 않다)
            const m = Math.max(1, Math.ceil(Math.hypot(sx - px, sy - py) / (0.02 + rnd() * 0.01)));
            path = [...Array.from({ length: m }, (_, k) => [px + ((sx - px) * (k + 1)) / m, py + ((sy - py) * (k + 1)) / m] as [number, number]), ...cut];
          } else {
            stroke++;
            px = sx; py = sy;
            path = cut;
          }
          next = t + (s.boss ? bot.every * 0.6 : bot.every) * (0.8 + rnd() * 0.4);
        }
      }
    }
    if (firstCut < 0 && s.cuts > 0) firstCut = t;
    s = stepSplash(s, FRAME, tune);
  }
  return { s, firstCut };
}
