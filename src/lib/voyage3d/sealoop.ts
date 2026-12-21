/* 바다 시계(seaT)의 이음매(2026-12-21) — seaT 는 SEA_LOOP_S(2시간)마다 0 으로 돌아온다. 거기에 곱하는 빠르기가 한 바퀴에 정수 번 돌지 않으면
 * 그 순간 모든 폰에서 물결 결 · 거품 · 돌고래 · 주인 물고기가 한 번 튀었다. 물결 표(voyage.WAVES)와 같은 방법으로 빠르기를 다듬는다(차이 몇 % 안) */
import { SEA_LOOP_S } from "../voyage.ts";

/** period 마다 되풀이하는 값(각도면 2π, 무늬 칸이면 1, 박자면 그 초)의 빠르기 r → SEA_LOOP_S 에 정수 번 도는 가장 가까운 빠르기 */
export const loopRate = (r: number, period = 2 * Math.PI): number => Math.round(r * SEA_LOOP_S / period) * period / SEA_LOOP_S;
/** 셰이더에 넣을 숫자 글 — 소수 9자리(한 바퀴 끝 어긋남이 1만분의 1 바퀴 안) */
export const glslRate = (r: number, period = 2 * Math.PI): string => loopRate(r, period).toFixed(9);
/** 바퀴 길이 c(초)를 SEA_LOOP_S 를 나누어떨어지게 */
export const loopCycle = (c: number): number => SEA_LOOP_S / Math.max(1, Math.round(SEA_LOOP_S / c));
