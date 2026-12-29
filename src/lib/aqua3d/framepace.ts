/* 수조 렌더 해상도 조절 (2026-11-02) [사용자: "3d 엔진을 도입하면서 프레임이 조금 떨어지는 것 같아 최대한 프레임을 높여줘 부드럽게 보고싶어"]
 * 프레임이 모자라면 해상도를 먼저 내린다 — 부드러움을 그림 선명도보다 앞에 둔다. 여유가 생기면 천천히 되돌린다.
 * ⚠ iPhone 저전력 모드는 rAF 자체를 30Hz 로 묶는다. 그때 해상도를 내려도 빨라지지 않으니, 내린 뒤 좋아지지 않으면 되돌리고 한동안 시도하지 않는다.
 * ⚠ 2026-11-05 — '느리다'를 고정 21ms 로 재면 90Hz(그리는 간격 22ms) · 144Hz 화면이 영원히 느린 기기로 보여 30초마다 화면이 흐려졌다.
 *   이제 화면 주사율(vsync)을 재고, 그 주사율에서 기대하는 간격(vsync × 몇 번에 한 번 그리나)보다 25% 이상 느릴 때만 느리다고 본다.
 * ⚠ 2026-11-11 — 해상도가 바닥(DPR 2 이상은 CSS 1:1)에 닿아도 느린 폰은 거기서 멈췄다. 그 아래로는 후처리를 한 칸씩 덜어 낸다(POST_LEVELS):
 *   1 색 갈라짐 끔 → 2 빛 번짐 끔 → 3 장면 그림 0.75배(화면 그림과 따로). 해상도와 같은 시험 · 되돌리기 규칙을 쓴다 — 30Hz 로 묶인 화면에선 효과를 헛되이 잃지 않는다.
 *   되돌릴 땐 거꾸로(후처리를 먼저 되찾고, 그다음 해상도), 해상도와 같은 점점 드문 오르기(upWait 두 배)로.
 * ⚠ 2026-12-16 — GPU 가 느려 30Hz 에 딱 걸린 폰은 해상도 한 칸으로는 여전히 30Hz 라 '화면 쪽 제한'으로 잘못 알고 30에 영영 머물렀다(60Hz 화면은 16.7 과 33.3 사이가 없다).
 *   probe 를 켜면 한 칸이 헛일일 때 바닥까지 한 번 내려 본다. 빨라지면 거기서 한 칸씩 되찾고, 되찾은 칸이 무거우면 그 칸만 물린다. 바닥도 헛일이면 예전처럼 되돌린다.
 *   바다 여행만 켠다 — 수조는 예전 그대로다.
 * ⚠ 2026-12-27 — 바다에 들어가면 한동안 모자이크처럼 뭉개졌다가 돌아왔다 [사용자: "게임을 들어가면 모자이크 처럼 되어있다가 일정시간 지나면 다시 해상도가 좋아지고"].
 *   들어갈 때 · 모델이 올 때의 끊김(셰이더 컴파일 · 텍스처 올리기 — 100 ~ 250ms 짜리 몇 장)이 평균을 끌어올려 '느린 기기'로 보였고,
 *   probe 가 그걸 GPU 탓으로 알고 바닥 + 계단 3(바다는 캔버스째 0.75배 = CSS 픽셀의 0.75배)까지 내린 뒤 3초에 한 칸씩 40초에 걸쳐 되찾았다.
 *   calm 을 켜면 (1) 끊긴 한 장은 평균에 조금만 넣고 (2) 끊긴 뒤 한동안 · 처음 얼마 동안은 판정을 미루고(끝없이 미루지는 않는다)
 *   (3) probe 는 바닥 + 계단 2 까지만 내려 본다(거기서도 그대로면 채우기 탓이 아니다 — 계단 3 은 한 칸씩 내려가는 길로만 간다).
 *   (4) 정말 GPU 가 느린 폰은 들어갈 때마다 '바닥까지 내렸다가 3초에 한 칸씩 30초 되찾기'를 처음부터 다시 했다(아무것도 기억하지 않았다).
 *       자리 잡은 해상도 · 계단(settled)을 장면이 기기에 적어 두었다가 다음에 그 자리(memo)에서 시작한다.
 *   (5) 저전력 모드(rAF 30Hz)는 들어갈 때마다 '한 칸 → 바닥 → 되돌림'을 3초쯤 보여 줬다. 해상도를 내려 보기 직전에 먼저 묻는다(asking) —
 *       장면이 그리지 않는 빈 rAF 여섯 간격으로 화면 박자를 재서(screenCadence) 알려 주면(answer), 화면이 30Hz 일 땐 시험 자체를 하지 않는다.
 *       답이 1초 안에 안 오면 모르는 것으로 치고 예전처럼 내려 본다. 바다 여행만 켠다 — 수조는 예전 그대로다.
 * ⚠ 2026-12-29 — 위를 고친 뒤에도 진짜 아이폰 두 대는 들어갈 때마다 5 ~ 14초에 바닥까지 내려갔다(debug_logs 의 voy_pace). 화면 박자를 '가장 짧은 간격 한 장'으로 믿은 탓이다:
 *   한 장이 늦으면 다음 장은 그만큼 일찍 온다(합은 같다). 그 짧은 한 장이 60Hz 를 100Hz 로, 30Hz 를 50Hz 로 보이게 해서 고르게 도는 폰이 늘 느린 폰이 됐다.
 *   이제 최근 마흔 간격 중 열네 번째로 짧은 것(VSYNC_NTH)을 따른다 — 정말 빠른 화면은 짧은 간격이 절반이라(120Hz 는 격 프레임) 그대로 잡히고, 어쩌다 온 한 장은 안 잡힌다.
 * 순수 함수 — 기기 없이 시험한다(framepace.test). */

/** 그리는 최소 간격 — 60Hz · 90Hz 는 모든 프레임, 120Hz 는 격 프레임(60), 144Hz 는 격 프레임(72).
 *  15 로 두었을 때 90Hz 가 45fps, 144Hz 가 48fps 로 떨어졌다. 10.5 는 90Hz(11.1ms)를 통과시키고 120Hz(8.3ms)는 거른다. */
export const MIN_FRAME_MS = 10.5;
/** 화면 박자 — 최근 이만큼의 간격 중 몇 번째로 짧은 것을 믿나 */
const VSYNC_WINDOW = 40;
const VSYNC_NTH = 14;
const SLOW_RATIO = 1.25;
const FAST_RATIO = 1.08;
const SETTLE_MS = 1500;
const STEP_DOWN = 0.2;
const STEP_UP = 0.1;
const FIRST_HOLD_MS = 30000;
const MAX_HOLD_MS = 300000;
const PROBE_UP_MS = 3000;
/** calm — 처음 이만큼은 재지 않는다(장면을 처음 그리는 동안의 컴파일 · 올리기) */
const CALM_WARM_MS = 2500;
/** calm — 끊긴 한 장(기대 간격의 2.5배 · 요즘 평균의 2.2배를 넘는 프레임) 뒤 쉬는 시간, 250ms 를 넘는 멈춤 뒤 쉬는 시간 */
const CALM_HITCH_X = 2.5;
const CALM_HITCH_AVG = 2.2;
const CALM_HITCH_REST_MS = 500;
const CALM_GAP_REST_MS = 1000;
/** calm — 끊김이 끝없이 이어지는 기기에서도 이만큼에 한 번은 판정한다(진짜 느린 기기를 영영 놓치지 않게) */
const CALM_MAX_DEFER_MS = 8000;
/** calm — 화면 박자를 묻는 간격(이보다 자주는 안 묻는다) · 답을 기다리는 시간 */
const CALM_ASK_EVERY_MS = 60000;
const CALM_ASK_WAIT_MS = 1000;
/** calm — 이만큼 해상도 · 계단이 그대로면 자리 잡은 것으로 본다(기억해 둘 값) */
const CALM_SETTLED_MS = 10000;
/** calm — 기억한 자리에서 시작했을 때 처음 한 칸 올려 보기까지(자리 잡을 때 기다리던 시간을 이 사이로 잇는다) */
const CALM_MEMO_UP_MIN_MS = 20000;
const CALM_MEMO_UP_MAX_MS = 60000;

/** 몇 번의 vsync 마다 한 번 그리게 되나 — scene 의 tick 과 같은 판단(MIN_FRAME_MS 를 넘는 첫 vsync) */
export const framesPerDraw = (vsyncMs: number) => Math.max(1, Math.ceil((MIN_FRAME_MS - 0.5) / Math.max(1, vsyncMs)));

/** 기기 배율에 맞춘 해상도 바닥 — CSS 픽셀 0.75배(DPR 2 에서 기기 픽셀의 37%)까지 내리면 실측 255×320 으로 뭉개졌다.
 *  DPR 2 이상은 CSS 픽셀 1:1 을 바닥으로 둔다. 그 아래로는 채우기 비용이 줄어도 장면이 그리기 호출 위주라 빨라지는 몫이 작다. */
export const ratioFloor = (dpr: number) => Math.max(0.75, Math.min(1, dpr * 0.5));
/** 해상도 바닥 아래의 후처리 계단 수 — post.ts 의 setLevel 과 같은 뜻(0 전부 · 1 색 갈라짐 끔 · 2 빛 번짐 끔 · 3 장면 그림 0.75배) */
export const POST_LEVELS = 3;
/** 해상도 상한 — 1.5 였을 때 DPR 3 폰에서 기기 픽셀의 절반으로 그려 흐렸다(2026-11-18 [사용자: "어항 퀄리티를 높여줘 선명하지 않아"]). 느리면 pacer 가 바닥까지 내린다 */
export const RENDER_RATIO_MAX = 2;

export type Pacer = {
  ratio: () => number;
  /** 화면이 그려지지 않은 rAF 간격도 넣는다 — 주사율을 잰다 */
  observe: (rawMs: number) => void;
  /** 그린 프레임 간격(ms)과 그 직전 rAF 간격을 넣으면, 해상도를 바꿀 때만 새 값을 돌려준다 */
  feed: (intervalMs: number, rawMs?: number) => number | null;
  /** 지금 재고 있는 주사율 간격(ms) */
  vsync: () => number;
  /** 후처리 계단(0 = 전부) — feed 가 바꾸면 scene 이 다음 프레임에 post.setLevel 로 옮긴다 */
  level: () => number;
  /** calm — 해상도를 내려 보기 전에 화면 박자를 알고 싶다. 장면은 그리기를 쉬고 빈 rAF 간격을 재서 answer 로 답한다 */
  asking: () => boolean;
  /** 잰 화면 박자(ms) · 못 쟀으면 null — 더 짧은 rAF 간격이 오면 예전처럼 그쪽을 따른다 */
  answer: (vsyncMs: number | null) => void;
  /** calm — 자리 잡은 해상도 · 계단(아직 찾는 중이면 null). 장면이 기기에 적어 두고 다음에 memo 로 준다 */
  settled: () => PaceMemo | null;
};
/** 지난번에 자리 잡은 곳 — wait 는 그때 한 칸 올려 보려고 기다리던 시간(ms) */
export type PaceMemo = { ratio: number; level: number; wait?: number };

/** 그리지 않은 빈 rAF 간격들로 화면 박자를 본다 — 여섯 넘게 쟀고 넷 중 하나(적어도 하나)까지만 빼고 가운데값의 ±10% 안이면 그 가운데값, 아니면 null.
 *  한 장이 늦으면 그 장과 다음 장 둘이 어긋난다 — 여섯으로 안 되면 장면이 열셋까지 더 잰다.
 *  불러오기로 밀린 간격은 들쭉날쭉해서(50 · 350 · 250 …) 여기 걸리지 않는다 */
export function screenCadence(raws: readonly number[]): number | null {
  if (raws.length < 6) return null;
  const mid = [...raws].sort((a, b) => a - b)[raws.length >> 1];
  if (!(mid > 2 && mid < 250)) return null;
  const near = raws.filter((r) => Math.abs(r - mid) <= mid * 0.1).length, mean = raws.reduce((a, r) => a + r, 0) / raws.length;
  // 늦은 장이 여럿 섞여도 합은 같다 — 반 넘게 가운데값이고 평균까지 그 값이면 그 박자다(불러오기로 밀리면 평균이 커진다)
  return near >= raws.length - Math.max(1, Math.floor(raws.length / 4)) || (near > raws.length / 2 && Math.abs(mean - mid) <= mid * 0.08) ? mid : null;
}

export function createPacer(max: number, min = 0.75, probe = false, calm = false, memo: PaceMemo | null = null): Pacer {
  const top = Math.max(min, max);
  /** calm — 남은 쉬는 시간 · 마지막 끊김 뒤 고르게 흐른 시간 · 판정을 미룬 시간 */
  let quiet = calm ? CALM_WARM_MS : 0, clean = 0, deferred = 0, beat = 1000 / 60;
  let ratio = top, avg = 16.7, since = 0, upWait = 6000, hold = 0, backoff = FIRST_HOLD_MS;
  // 주사율 — 되풀이되는 짧은 간격을 따르되(어쩌다 온 한 장은 아니다 — VSYNC_NTH), 더 긴 간격만 이어지면(30Hz 로 묶인 화면) 아주 천천히 따라 올라간다.
  // GPU 가 느려서 길어진 간격은 금방 따라가지 않아야 해상도 시험을 먼저 해 볼 수 있다.
  let vsync = 1000 / 60;
  const raws: number[] = [];
  let level = 0;
  /** calm — 흐른 시간 · 마지막으로 물은 때 · 묻는 중 · 답을 기다린 시간 · 해상도와 계단이 그대로인 시간 */
  let clock = 0, askedAt = -Infinity, ask = false, askT = 0, stable = 0;
  if (calm && memo && Number.isFinite(memo.ratio) && Number.isFinite(memo.level)) {
    ratio = Math.min(top, Math.max(min, Math.round(memo.ratio * 100) / 100));
    level = Math.max(0, Math.min(POST_LEVELS - 1, Math.floor(memo.level))); // 계단 3(캔버스째 0.75배)에서는 시작하지 않는다
    if (ratio < top || level > 0) upWait = Math.min(CALM_MEMO_UP_MAX_MS, Math.max(CALM_MEMO_UP_MIN_MS, Number.isFinite(memo.wait) ? (memo.wait as number) : 0));
  }
  /** 시험 중인 한 칸 — 해상도(from) 또는 후처리 계단(fromLevel) */
  let trial: { before: number; from: number; fromLevel: number; floor?: boolean } | null = null;
  /** probe — 마지막으로 되찾기 전의 자리. 되찾고 느려지면 여기로 물린다 */
  let climbed: { ratio: number; level: number } | null = null;
  /** 시험이 실패했던 박자(vsync 의 몇 배) — 그 박자에 그대로 머물면 다시 시험하지 않는다 */
  const failedMultiples = new Set<number>();
  const observe = (raw: number) => {
    if (!(raw > 2 && raw < 250)) return;
    raws.push(raw);
    if (raws.length > VSYNC_WINDOW) raws.shift();
    if (raws.length < VSYNC_NTH) return;
    const seen = [...raws].sort((a, b) => a - b)[VSYNC_NTH - 1];
    vsync = seen < vsync ? seen : vsync + (seen - vsync) * 0.002;
  };
  const multiple = () => avg / vsync;
  const onMultiple = () => { const m = multiple(), r = Math.round(m); return r >= 2 && Math.abs(m - r) < 0.08 ? r : 0; };
  return {
    ratio: () => ratio,
    vsync: () => vsync,
    level: () => level,
    asking: () => ask,
    answer: (ms) => { ask = false; if (ms !== null && ms > 2 && ms < 250) { vsync = ms; beat = ms; raws.length = 0; } },
    settled: () => (calm && !trial && !ask && stable >= CALM_SETTLED_MS ? { ratio, level, wait: upWait } : null),
    observe,
    feed(ms, raw = ms) {
      const r0 = ratio, l0 = level, out = judge(ms, raw);
      if (ratio !== r0 || level !== l0) stable = 0; else if (ms > 0 && ms <= 250) stable += ms;
      return out;
    },
  };
  function judge(ms: number, raw: number): number | null {
      if (ms <= 0) return null;
      if (ms > 250) { if (calm) quiet = Math.max(quiet, CALM_GAP_REST_MS); return null; } // 탭 전환 · 일시 정지는 성능이 아니다 — 돌아온 직후도 끊긴다
      observe(raw);
      if (calm) {
        // 화면 박자가 빨라졌다(저전력이 풀림) — 평균은 아직 옛 박자라 느린 것처럼 보인다. 평균이 따라올 때까지 쉰다
        if (vsync < beat * 0.8) quiet = Math.max(quiet, CALM_HITCH_REST_MS);
        beat = vsync;
        const base = vsync * framesPerDraw(vsync);
        if (ms > base * CALM_HITCH_X && ms > avg * CALM_HITCH_AVG) quiet = Math.max(quiet, CALM_HITCH_REST_MS);
        // 끊긴 한 장은 요즘 평균의 2.2배까지만 친다 — 계속 느린 기기는 평균이 따라 올라가 그대로 잡힌다
        avg += (Math.min(ms, Math.max(avg, base) * CALM_HITCH_AVG) - avg) * 0.06;
      } else avg += (ms - avg) * 0.06;
      since += ms;
      if (hold > 0) hold -= ms;
      if (calm) {
        clock += ms;
        if (ask) { askT += ms; if (askT < CALM_ASK_WAIT_MS) return null; ask = false; } // 답이 없다 — 모르는 것으로 치고 간다
        if (quiet > 0) { quiet -= ms; clean = 0; } else clean += ms;
        if (clean < SETTLE_MS) { deferred += ms; if (deferred < CALM_MAX_DEFER_MS) return null; }
        deferred = 0;
      }
      if (since < SETTLE_MS) return null;
      if (trial) {
        const { before, from, fromLevel, floor } = trial;
        trial = null;
        if (probe && !floor && avg > before * 0.93 && (ratio > min || level < POST_LEVELS)) {
          trial = { before, from, fromLevel, floor: true };
          since = 0;
          ratio = min;
          // calm — 계단 3 은 바다에서 캔버스째 0.75배라 모자이크로 보인다. 화소가 4분의 1 로 준 계단 2 에서도 그대로면 채우기 탓이 아니다
          level = calm ? Math.max(level, POST_LEVELS - 1) : POST_LEVELS;
          return ratio;
        }
        if (floor && avg <= before * 0.93) upWait = PROBE_UP_MS; // GPU 가 느린 기기다 — 바닥에서 얼른 되찾는다
        // 내렸는데 안 빨라졌다 — 화면 쪽 제한(저전력 모드)이다. 되돌리고 쉰다. 쉬는 시간은 실패할 때마다 두 배(5분까지)
        if (avg > before * 0.93) {
          const ratioTrial = ratio !== from;
          ratio = from;
          level = fromLevel;
          since = 0;
          hold = backoff;
          backoff = Math.min(MAX_HOLD_MS, backoff * 2);
          const m = onMultiple();
          if (m) failedMultiples.add(m);
          // 후처리 계단 시험이었으면 해상도는 그대로 — 캔버스 크기를 다시 잡지 않게 null
          return ratioTrial ? ratio : null;
        }
        backoff = FIRST_HOLD_MS;
      }
      if (hold > 0) return null;
      const expected = vsync * framesPerDraw(vsync);
      if (climbed && avg > expected * SLOW_RATIO) {
        const was = ratio;
        ({ ratio, level } = climbed);
        climbed = null;
        since = 0;
        upWait = Math.min(MAX_HOLD_MS, Math.max(60000, upWait * 2));
        return ratio !== was ? ratio : null;
      }
      // vsync 의 정수 배에 딱 붙어 있고, 그 박자에서 이미 실패했다면 화면이 정한 박자다 — 해상도를 내려도 안 빨라진다
      const blocked = failedMultiples.has(onMultiple());
      if (avg > expected * SLOW_RATIO && !blocked && (ratio > min || level < POST_LEVELS)) {
        if (calm && clock - askedAt > CALM_ASK_EVERY_MS) { askedAt = clock; ask = true; askT = 0; return null; } // 내리기 전에 화면 박자부터 묻는다
        trial = { before: avg, from: ratio, fromLevel: level };
        since = 0;
        if (ratio > min) { ratio = Math.max(min, Math.round((ratio - STEP_DOWN) * 100) / 100); return ratio; }
        // 해상도는 바닥 — 후처리를 한 칸 덜어 낸다(해상도는 그대로라 돌려줄 새 비율이 없다)
        level++;
        return null;
      }
      // 되찾기는 거꾸로 — 후처리 계단을 먼저, 다 되찾은 뒤에 해상도
      if (avg < expected * FAST_RATIO && level > 0 && since >= upWait) {
        if (probe) { if (calm && climbed) upWait = PROBE_UP_MS; climbed = { ratio, level }; } // 앞서 올린 칸이 버텼다 — 다음 칸은 얼른
        level--;
        since = 0;
        if (!probe) upWait = Math.min(60000, upWait * 2);
        return null;
      }
      if (avg < expected * FAST_RATIO && ratio < top && since >= upWait) {
        if (probe) { if (calm && climbed) upWait = PROBE_UP_MS; climbed = { ratio, level }; }
        ratio = Math.min(top, Math.round((ratio + STEP_UP) * 100) / 100);
        since = 0;
        if (!probe) upWait = Math.min(60000, upWait * 2); // 오르내림을 되풀이하지 않게 점점 드물게
        return ratio;
      }
      return null;
  }
}
