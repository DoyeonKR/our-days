/* 낚시 연출 — 찌 · 줄 · 낚싯대 · 물보라 · 물고기 그림자 · 빛줄기를 캔버스 한 장에 직접 그린다.
 * 규칙은 lib/fishing(순수) 몫이고 여기엔 판정이 없다 — 화면이 view 와 사건(cast · hook · surge …)을 넘겨 주면 그리기만 한다.
 * 낚싯대는 산 낚싯대의 그림(public/fishing/rod_*.webp)을 띠로 잘라 휜 곡선을 따라 붙인다 — 그림이 그대로 보이면서 장력만큼 휜다(FX_ROD_ART). 그림이 오기 전엔 직접 그린 낚싯대.
 * 줄이 떨리고 물고기가 꼬리를 치는 건 그림 한 장으로 안 되니 나머지는 전부 직접 그린다.
 * ⚠ shadowBlur · ctx.filter 금지 — 폰에서 프레임이 무너지고 filter 는 사파리에 없다. 부드러움은 겹쳐 그리기와 그라디언트로 낸다.
 * ⚠ 시간은 frame(ms) 로만 받는다 — 시계를 직접 읽으면 테스트가 프레임을 못 돌린다(fishingfx.test 가 전 사건을 돌린다). */
import { DRAW_MS, frameGate } from "./advframe.ts";

import { FX_RODS, FX_NET_HOOP, FX_LOOK_DEFAULT, FX_BOBBERS, bakeRod, paintBobber, releaseRod, tintRod, type FxLook, type RodSprite } from "./fishingfxgear.ts";
export { FX_RODS, FX_ROD_ART, FX_NET_HOOP, FX_LOOK_DEFAULT, FX_BOBBERS, paintBobber, type FxLook } from "./fishingfxgear.ts";
export type FxPhase = "ready" | "charge" | "wait" | "bite" | "lure" | "aim" | "lift" | "glow" | "fight" | "fever" | "reveal" | "landed" | "scoop" | "result" | "lost";
export type FxLost = "early" | "late" | "snapped" | "slack" | "escaped";
type FxMethod = "float" | "lure" | "scoop" | "deep" | "light";
type FxView = { phase: FxPhase; charge: number; tension: number; dist: number; holding: boolean; rod: string; bait?: string; spot: string; method: FxMethod;
  /** 루어: 다음 박자까지(1→0) · 칠 때인가 · 관심(0~1) · 남은 줄(0~1) */ beat: number; beatHot: boolean; interest: number; line: number;
  /** 루어 힘겨루기: 낚싯대 · 물고기 좌우(-1~1) */ rodX: number; fishX: number;
  /** 심해: 초당 바퀴(음수면 줄을 푸는 중) */ spin: number;
  /** 심해(2026-11-14): 이번 판 수심(m — 0 이면 예전 120m 수심계) · 대왕오징어 습격 중 · 미끼가 가라앉는 중(화면의 수심 눈금이 따로 있어 캔버스 수심계를 숨긴다) */ deepM?: number; grab?: boolean; sinking?: boolean;
  /** 던지기 전 돌린 각도 — 찌가 낚싯대 끝에서 이만큼 돈다 */ castAng: number };
type FxShoalFish = { id: number; x: number; y: number; h: number; z: number; reach: boolean; size: number; grade: number; junk: boolean; stun?: boolean; trapped?: boolean; tired?: boolean; dwell?: number };

import { FX_WEATHER_MAX, FxWeatherLayer, type FxWeather, type WxEnv } from "./fishingfxweather.ts";
export { FX_WEATHER_MAX };

type SpotLook = { horizon: number; glint: string; air: "petal" | "mote" | "lantern" | "star" | "bird" };
/** 수평선(그림마다 재서 적었다) · 물빛 반짝임 색 · 공중에 떠다니는 것 */
export const FX_SPOTS: Readonly<Record<string, SpotLook>> = {
  dumulmeori: { horizon: 0.29, glint: "#fff1d0", air: "petal" },
  soyang: { horizon: 0.28, glint: "#ddecff", air: "mote" },
  hwacheon: { horizon: 0.26, glint: "#ddecff", air: "mote" },
  bonghwa: { horizon: 0.30, glint: "#ffffff", air: "petal" },
  sanriver: { horizon: 0.29, glint: "#ffffff", air: "bird" },
  brook: { horizon: 0.29, glint: "#ffffff", air: "petal" },
  pond: { horizon: 0.25, glint: "#ffe3a8", air: "petal" },
  jungle: { horizon: 0.29, glint: "#fff6c8", air: "mote" },
  seomjin: { horizon: 0.28, glint: "#ffffff", air: "petal" },
  harbor: { horizon: 0.26, glint: "#fff1d0", air: "bird" },
  reef: { horizon: 0.24, glint: "#ffffff", air: "bird" },
  ocean: { horizon: 0.30, glint: "#fff1d0", air: "bird" },
  palace: { horizon: 0.31, glint: "#ffd28a", air: "lantern" },
  sejong: { horizon: 0.32, glint: "#eef8ff", air: "mote" },
  starsea: { horizon: 0.28, glint: "#cfe0ff", air: "star" },
  abyss: { horizon: 0.27, glint: "#97e8ef", air: "star" },
  galapagos: { horizon: 0.26, glint: "#fff6d6", air: "bird" },
};

/** 등급(0~7)별 빛 — 물고기를 끌어올릴 때의 빛줄기 · 귀한 놈의 그림자 기운 · 축포 */
export const FX_GRADE_LIGHT: readonly string[] = ["#bfe6ff", "#a7f3d0", "#93c5fd", "#c4b5fd", "#f9a8d4", "#fcd34d", "#fb923c", "#f0abfc"];

/** 찌가 떨어지는 자리(화면 비율) — 멀리 던질수록 수평선 쪽으로 간다 */
/** 슈퍼 · 퍼펙트 연출 세기(0~1) — 한마디가 '슈퍼 바나나킥!'이 되는 boost(fishing.castRating 의 1.08)에서 시작해 최대(1.25)에서 가득 찬다.
 *  그 아래(보통 던지기 · 약하게 튕김)는 0 — 멈칫 · 번쩍 · 울림 · 고리 · 물기둥이 없다 */
export const FX_SUPER_BOOST = 1.08;
export const castSup = (boost: number) => clamp((boost - FX_SUPER_BOOST) / (1.25 - FX_SUPER_BOOST), 0, 1);
/** 나는 찌의 세로 자리(px) — flyAt 과 같은 식(옆 휨은 세로 몫 sideY 만, 높이 arcPx). 화면 안 검사용 */
function flyPoint(p: number, y0: number, y1: number, sideY: number, arcPx: number): number {
  const q = 1 - Math.pow(1 - p, 1.7), g = 6.75 * p * p * (1 - p) * sideY;
  return lerp(y0, y1, q) + g - Math.sin(((p + q) / 2) * Math.PI) * arcPx;
}

export function landingPoint(bonus: number, r: number): { x: number; y: number } {
  // 낚싯대 끝(화면 높이 약 0.38)보다 멀리 — 예전엔 0.43~0.72 라 13m 를 던져도 찌가 낚싯대 끝 바로 아래에 떨어졌다(2026-11-10)
  // 퍼펙트 바나나킥(점수 × boost 최대 1.25)은 수평선 쪽으로 더 — 가장 높은 수평선(0.31)보다 아래에서 멈춘다
  return { x: 0.22 + r * 0.2, y: 0.56 - Math.max(0, Math.min(1.25, bonus)) * 0.18 };
}

type Drop = { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; r: number; floor: number; color: string; kind: "drop" | "spark" | "paper"; spin: number };
type Ring = { x: number; y: number; r: number; vr: number; life: number; max: number; delay: number; lw: number; color: string };
type Foam = { x: number; y: number; r: number; life: number; max: number };
type Leap = { t0: number; dur: number; x0: number; y0: number; x1: number; y1: number; h: number };

/** NaN 은 아래끝으로 — 그대로 흘리면 위치가 영영 NaN 이 되고 캔버스는 조용히 안 그린다 */
const clamp = (v: number, a: number, b: number) => (v !== v ? a : v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 집어등 — 끝난 뒤 불이 잦아드는 시간(초) · 둘레를 도는 그림자 상한(폰 프레임) */
const LAMP_FADE_S = 0.9;
/** 캔버스 글자 서체 — globals.css 의 --font-micro 와 같은 목록(캔버스는 CSS 변수를 못 읽는다). 크기는 12px 아래로 내리지 않는다 */
const MICRO_FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';
const LAMP_SCHOOL = 12;
const MAX_DROPS = 240;
const MAX_RINGS = 40;
const MAX_FOAM = 70;

/** #rrggbb 두 색 사이 */
function mix(a: string, b: string, k: number): string {
  const n = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  const c = (i: number) => Math.round(lerp(n(a, i), n(b, i), k)).toString(16).padStart(2, "0");
  return `#${c(1)}${c(3)}${c(5)}`;
}
function alpha(hex: string, a: number): string {
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `rgba(${n(1)},${n(3)},${n(5)},${clamp(a, 0, 1)})`;
}

export type FxCanvas = { width: number; height: number; getContext(k: "2d"): CanvasRenderingContext2D | null };

export class FishFx {
  private ctx: CanvasRenderingContext2D | null;
  private canvas: FxCanvas;
  private host: { style: { translate: string } } | null;
  private W = 360;
  private H = 450;
  private u = 1;
  private t = 0;
  private seed = 1234567;
  private view: FxView = { phase: "ready", charge: 0, tension: 0.3, dist: 1, holding: false, rod: "rod_bamboo", spot: "brook", method: "float", beat: 1, beatHot: false, interest: 0, line: 1, rodX: 0, fishX: 0, spin: 0, castAng: 0 };
  /** 그림 파일 주소 — 화면이 넘긴다(여긴 basePath 를 모른다). 없으면(테스트) 직접 그린 낚싯대 */
  private artUrl: ((key: string) => string | null) | null = null;
  private rodArt: Record<string, RodSprite | "loading"> = {};
  /** 꾸미기 — 고른 찌 · 줄 색 · 낚싯대 색(setLook). 색을 입힌 낚싯대는 지금 낚싯대 + 색 한 벌만 둔다(바꾸면 옛 사본을 비운다) */
  private skin: FxLook = { ...FX_LOOK_DEFAULT };
  private rodTinted: { key: string; sp: RodSprite | null } | null = null;
  private netArt: { key: string; img: CanvasImageSource } | null = null;
  private netKey = "";
  /** 실사 수면·릴 스프라이트(fx_eddy_pocket · fx_bubble_boil · fx_scoop_net · fx_reel_spool · fx_reel_knob) */
  private fxArt: Record<string, CanvasImageSource | "loading"> = {};
  private shoal: FxShoalFish[] = [];
  private splashView: {
    fish: { id: number; phase: "warn" | "air" | "caught" | "miss"; warnLeft: number; warnMax: number; launchX: number; launchY: number; x: number; y: number; vx: number; vy: number; r: number; apex: boolean; fadeLeft: number; junk: boolean; gradeIdx: number; caughtPerfect?: boolean }[];
    slashes: { x0: number; y0: number; x1: number; y1: number; left: number; max: number; hits: number; perfect: boolean; junkHit: boolean }[];
    swipe: { x: number; y: number }[];
    combo: number;
    stunLeft: number;
    fever: boolean;
  } | null = null;
  private net: { t0: number; dur: number; x: number; y: number; r: number; ry: number; hit: boolean | null } | null = null;
  /** 뜰채 2막 — 건진 그물을 들어 올리는 중. h 0~1 · tilt -1~1 · kick 몸부림 중 */
  private lift: { x: number; y: number; r: number; h: number; tilt: number; kick: boolean; grade: number; end: { t0: number; ok: boolean } | null } | null = null;
  private lureHop = 0;
  /** 집어등(2026-11-12) — 찌 자리에 켠 불빛. 밝기 · 초록 칸 · 모인 무리 · 놀람은 화면이 프레임마다 넘긴다(lanternSet). surge = 터진 시각 · end = 끝난 시각과 결과 */
  private lamp: { bright: number; lo: number; hi: number; school: number; scare: number; surge: number | null; end: { t0: number; ok: boolean } | null } | null = null;
  /** 터지는 순간의 번쩍임(1 → 0) — 움직임 줄이기면 0 그대로 */
  private lampFlash = 0;
  private bubbles: { x: number; y: number; r: number; v: number; p: number }[] = [];
  private reduced = false;

  private drops: Drop[] = [];
  private rings: Ring[] = [];
  private foam: Foam[] = [];
  private spec: { x: number; y: number; f: number; p: number; s: number }[] = [];
  private streaks: { x: number; y: number; w: number; v: number; p: number }[] = [];
  private air: { x: number; y: number; vx: number; vy: number; p: number; s: number }[] = [];
  private lookKey = "";
  /** z = 깊이(0 먼 쪽 ~ 1 코앞). 먼 빗방울일수록 작고 흐리고 수평선 가까이에 떨어진다 */
  private sky = new FxWeatherLayer();

  private rodAng = 0.5;
  private rodVel = 0;
  private rodKick = 0;
  /** 결과 카드(끌어올린 뒤 · 담기 · 결과) 동안 낚싯대를 걷는다 — 카드의 물고기 그림 위로 낚싯대가 겹쳤다(2026-11-11) */
  private rodShow = 1;
  private rodShowAt = 0;
  private bend = 0;
  private reelAng = 0;
  /** 릴이 도는 빠르기(rad/s) — 빨리 돌 때만 손잡이 뒤에 흐린 자국 */
  private reelVel = 0;
  /** 낚싯대 그림 위 크랭크가 나타나는 정도(0~1) — 힘겨루기 · 루어 때만, 툭 튀어나오지 않게 0.25초에 걸쳐 */
  private crankA = 0;
  /** 뜰채 겨누기(2026-11-13) — 손가락을 누르고 있는 동안의 조준 원(px). 떼면 내리친다(화면이 aim(null)) */
  private aimAt: { x: number; y: number; rx: number; ry: number } | null = null;
  /** 뜰채 물살 궤적(시간 기반 페이드아웃) · 이동 속도(동적 기울기용) */
  private aimTrail: { x: number; y: number; dash: boolean; t: number }[] = [];
  private aimVel = { x: 0, y: 0 };
  /** 뜰채 v2 수면 연출 상태(여울 포켓 · 물살 · 황금 거품 · 대시 · 충격파 · 붙잡기 진행률) */
  private herdV2: {
    pockets?: readonly { x: number; y: number; r: number }[];
    flow?: { x: number; y: number };
    bubble?: { x: number; y: number; r: number; life: number; maxLife: number } | null;
    lureAt?: { x: number; y: number; left: number } | null;
    shock?: { x: number; y: number; left: number; max: number; hits: number } | null;
    vortex?: { x: number; y: number; r: number; left: number; max: number; caught: number } | null;
    lasso?: { pts: readonly { x: number; y: number }[]; pct: number } | null;
    dashing?: boolean;
    dashDx?: number;
    dashDy?: number;
    progress?: number;
  } | null = null;
  private hang = { x: 0, y: 0, vx: 0, vy: 0, init: false };

  private bob = { on: false, x: 0, y: 0, sink: 0.25, sinkTo: 0.25, dip: 0, home: { x: 0, y: 0 } };
  /** 나는 찌 — curve(-1~1) 는 휘는 힘, kick(0~1) 은 바나나킥 세기(|curve| × 던진 힘 — 꼬리 · 불똥 · 물보라가 따른다), spark 는 불똥 쌓임 */
  private fly: { t0: number; dur: number; x0: number; y0: number; x1: number; y1: number; size: number; arc: number; side: number; nx: number; ny: number; curve: number; kick: number; spark: number; boost: number } | null = null;
  private fish = { on: false, x: 0, y: 0, vx: 0, vy: 0, h: 0, wag: 0, fade: 1, mode: "none" as "none" | "circle" | "bite" | "fight" | "flee", ang: 0, t0: 0, waitS: 3, size: 0.4, grade: 0, darts: 0 };
  private leap: Leap | null = null;
  private surgeOn = 0;
  private surgeCount = 0;
  private surgeDir = 1;
  private nextThrash = 0;
  private nextBiteRipple = 0;
  private biteClock: { t0: number; dur: number } | null = null;

  private shake = 0;
  /** 주인과의 판 — 그림자 둘레에 붉은 기운 · 화날수록 짙게 */
  private bossOn = false;
  private bossRage = 0;
  private rageAt = -9;
  private stopT = 0;
  private flash = { a: 0, color: "#ffffff" };
  private rays = { a: 0, to: 0, color: "#bfe6ff" };
  private snap: { t0: number; x0: number; y0: number; x1: number; y1: number } | null = null;
  private raf = 0;
  private paused = false;
  /** stop() 뒤 — 다시 그리지 않는다. 멈춘 채 화면이 통째로 내려가면 stop 다음에 resume 이 불려 rAF 가 되살아났다 */
  private dead = false;
  private dppx: { mq: MediaQueryList; on: () => void } | null = null;
  /** 단위 공간(원점 · 반지름 1)에 한 번 만든 그라디언트 — 그릴 때 translate · scale 로 옮긴다. 매 프레임 새로 만들면 폰에서 GC 끊김이 생긴다 */
  private grads = new Map<string, CanvasGradient>();
  private grad(c: CanvasRenderingContext2D, key: string, make: () => CanvasGradient): CanvasGradient {
    let g = this.grads.get(key);
    if (!g) {
      if (this.grads.size > 200) this.grads.clear(); // 키는 몇십 개뿐이다 — 혹시 모를 누수의 바닥
      g = make();
      this.grads.set(key, g);
    }
    return g;
  }
  /** 가운데가 col, 바깥이 투명한 단위 빛 — 세기는 globalAlpha 로 준다 */
  private glow(c: CanvasRenderingContext2D, col: string) {
    return this.grad(c, `glow:${col}`, () => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, alpha(col, 1));
      g.addColorStop(1, alpha(col, 0));
      return g;
    });
  }
  private dim = 0;
  private trail: { x: number; y: number }[] = [];
  private last = 0;
  /** 그리기 박자(advframe) — 120Hz 폰에서도 초당 60장까지만. prev 는 지난 rAF, drawAcc 는 지난 그림 뒤 쌓인 시간 */
  private prev = 0;
  private drawAcc = DRAW_MS;
  private ro: { disconnect(): void } | null = null;

  constructor(canvas: FxCanvas, host: { style: { translate: string } } | null = null, reduced = false) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.host = host;
    this.reduced = reduced;
  }

  private rnd(): number {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 2 ** 32;
  }

  /** 그릴 크기(CSS px) — 흐릿하지 않게 화면 배율을 곱하되 2배까지만(3배 폰에서 프레임을 지킨다) */
  resize(w: number, h: number, dpr: number) {
    if (w <= 0 || h <= 0) return;
    const d = Math.min(2, dpr || 1);
    const bw = Math.round(w * d), bh = Math.round(h * d);
    // 같은 크기면 아무것도 안 한다 — 백버퍼를 다시 잡으면 그림이 지워지고, 연달아 오는 관찰 알림마다 입자 · 찌가 튀었다
    if (w === this.W && h === this.H && bw === this.canvas.width && bh === this.canvas.height) return;
    const wide = w !== this.W;
    this.W = w;
    this.H = h;
    this.u = w / 360;
    this.canvas.width = bw;
    this.canvas.height = bh;
    this.ctx?.setTransform(d, 0, 0, d, 0, 0);
    if (wide) this.lookKey = ""; // 장식은 폭으로 뿌린다(seedLook 의 키) — 높이만 바뀌면 그대로 둔다
    this.hang.init = false;
  }

  start(el: HTMLElement) {
    const measure = () => this.resize(el.clientWidth, el.clientHeight, window.devicePixelRatio);
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      this.ro = ro;
    }
    this.watchDppx(measure);
    this.last = this.prev = performance.now();
    this.drawAcc = DRAW_MS;
    this.frame(16); // 첫 프레임은 동기로 — rAF 가 밀려도 빈 화면이 되지 않게
    this.raf = requestAnimationFrame(this.loop);
  }

  /** 화면 배율이 바뀌면(창을 다른 모니터로 · 확대) 크기는 같아도 백버퍼를 다시 잡는다 — ResizeObserver 는 이걸 알려 주지 않는다 */
  private watchDppx(measure: () => void) {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    this.dppx?.mq.removeEventListener?.("change", this.dppx.on);
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const on = () => {
      measure();
      if (!this.dead) this.watchDppx(measure);
    };
    mq.addEventListener?.("change", on);
    this.dppx = { mq, on };
  }

  private loop = (now: number) => {
    if (this.dead) return;
    // 거른 박자엔 그리지 않는다 — frame 에는 마지막으로 그린 뒤의 시간을 넘겨 움직임 속도는 그대로다(battlefx 와 같은 틀)
    const gate = frameGate(this.drawAcc, now - this.prev);
    this.prev = now;
    this.drawAcc = gate.acc;
    if (gate.draw) {
      this.frame(now - this.last);
      this.last = now;
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  /** 낚시터가 가려진 동안 멈춘다 — 3D 수조가 위에 열리면 폰이 전체 화면 렌더를 둘 돌리게 된다 */
  pause() {
    cancelAnimationFrame(this.raf);
    this.paused = true;
    if (this.host) this.host.style.translate = ""; // 흔들리던 중이면 밀린 채로 멈춘다
  }

  resume() {
    if (!this.paused || this.dead) return;
    this.paused = false;
    this.last = this.prev = performance.now(); // 멈춰 있던 시간을 한 프레임으로 몰지 않게
    this.drawAcc = DRAW_MS;
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.dead = true;
    this.paused = false;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.ro = null;
    this.dppx?.mq.removeEventListener?.("change", this.dppx.on);
    this.dppx = null;
    if (this.host) this.host.style.translate = "";
    // 캔버스 메모리를 바로 돌려준다 — iOS 는 페이지의 캔버스 총량에 한도가 있어 탭을 오갈 때마다 옛 백버퍼가 쌓이면 닿는다
    this.canvas.width = 0;
    this.canvas.height = 0;
    for (const sp of Object.values(this.rodArt)) if (typeof sp === "object") releaseRod(sp);
    this.rodArt = {};
    this.dropTinted();
    this.baitArt = null;
    this.netArt = null;
    this.fxArt = {};
    this.grads.clear();
  }

  set(v: Partial<FxView>) {
    this.view = { ...this.view, ...v };
    if (v.phase === "fight" && this.fish.mode !== "fight" && this.fish.on) this.fish.mode = "fight";
    if (v.rod) this.loadRod(v.rod);
    if (v.bait) this.loadBait(v.bait);
  }

  /** 장비 꾸미기 — 찌 모양 · 줄 색 · 낚싯대 색. 모르는 찌 · 잘못된 색은 기본으로(그리다 NaN · 빈 색이 나오지 않게) */
  setLook(v: Partial<FxLook>) {
    const hex = (x: string | undefined, d: string) => (x !== undefined && /^#[0-9a-f]{6}$/i.test(x) ? x : d);
    const next: FxLook = {
      bobber: v.bobber !== undefined ? ((FX_BOBBERS as readonly string[]).includes(v.bobber) ? v.bobber : FX_LOOK_DEFAULT.bobber) : this.skin.bobber,
      line: v.line !== undefined ? hex(v.line, FX_LOOK_DEFAULT.line) : this.skin.line,
      rodTint: v.rodTint !== undefined ? hex(v.rodTint, "") : this.skin.rodTint,
    };
    if (next.rodTint !== this.skin.rodTint) this.dropTinted();
    this.skin = next;
  }
  /** 지금 모습(테스트 · 디버그용) */
  lookNow(): FxLook {
    return { ...this.skin };
  }
  private dropTinted() {
    if (this.rodTinted?.sp) releaseRod(this.rodTinted.sp);
    this.rodTinted = null;
  }
  /** 그릴 낚싯대 그림 — 색을 골랐으면 한 번 구운 사본(못 구우면 원래 그림) */
  private rodSprite(sp: RodSprite): RodSprite {
    const tint = this.skin.rodTint;
    if (!tint) return sp;
    const key = `${this.view.rod}|${tint}`;
    if (this.rodTinted?.key !== key) {
      this.dropTinted();
      this.rodTinted = { key, sp: tintRod(sp, tint) };
    }
    return this.rodTinted.sp ?? sp;
  }

  /** 미끼 그림 — 찌 밑에 실제로 달려 있는 모습 */
  private baitArt: { key: string; img: HTMLImageElement } | null = null;
  /** 물 밑 그림자의 실루엣(2026-11-11) — 물렸을 물고기 그림의 윤곽을 어둡게 칠한 것. 꽝도 진짜 물고기의 모습(...real)이라 공개 전까지 모른다.
   *  그림이 오기 전 · 없으면 직접 그린 물고기 모양(fishPath). 그림은 머리가 오른쪽. */
  private shapeArt: { key: string; dark: HTMLCanvasElement; rim: HTMLCanvasElement } | null = null;
  private shapeWant = "";
  /** 이번 물고기의 실루엣을 받는다 — 같은 열쇠면 다시 받지 않는다 */
  shape(key: string | null, url: string | null) {
    if (!key || !url) { this.shapeWant = ""; this.shapeArt = null; return; }
    if (this.shapeWant === key) return;
    this.shapeWant = key;
    if (this.shapeArt?.key !== key) this.shapeArt = null;
    if (typeof Image === "undefined" || typeof document === "undefined") return;
    const img = new Image();
    img.onload = () => {
      if (this.dead || this.shapeWant !== key) return;
      const tint = (color: string) => {
        const el = document.createElement("canvas");
        el.width = img.naturalWidth || 192;
        el.height = img.naturalHeight || 192;
        const c = el.getContext("2d");
        if (!c) return null;
        c.drawImage(img, 0, 0, el.width, el.height);
        c.globalCompositeOperation = "source-in";
        c.fillStyle = color;
        c.fillRect(0, 0, el.width, el.height);
        return el;
      };
      const dark = tint("#001226"), rim = tint("#ffffff");
      if (dark && rim) this.shapeArt = { key, dark, rim };
    };
    img.src = url;
  }
  /** 받는 중 · 못 받은 미끼 — 저장할 때마다 art() 가 다시 불려도 같은 그림을 또 요청하지 않는다(오프라인이면 끝없이 요청했다) */
  private baitTried = new Set<string>();
  private loadBait(key: string) {
    if (this.baitArt?.key === key || this.baitTried.has(key) || !this.artUrl || typeof Image === "undefined") return;
    const src = this.artUrl(key);
    if (!src) return;
    this.baitTried.add(key);
    const img = new Image();
    img.onload = () => {
      this.baitTried.delete(key);
      if (!this.dead && this.view.bait === key) this.baitArt = { key, img };
    };
    img.onerror = () => {
      img.onload = null; // 한 번 실패한 그림은 이번 화면에선 다시 안 받는다 — 벡터 대신 그림 없이 그린다
    };
    img.src = src;
  }
  private drawBait(c: CanvasRenderingContext2D, x: number, y: number) {
    const a = this.baitArt, s = 24 * this.u;
    if (!a || a.key !== this.view.bait || !(s > 0)) return;
    // 찌에서 미끼까지 낚싯줄 — 없으면 미끼가 허공에 떠 보인다(고른 줄 색)
    c.strokeStyle = alpha(this.skin.line, 0.8);
    c.lineWidth = Math.max(1, this.u * 0.7);
    c.beginPath();
    c.moveTo(x, y - 8 * this.u);
    c.lineTo(x, y + s * 0.2);
    c.stroke();
    c.drawImage(a.img, x - s / 2, y, s, s);
  }

  /** 그림 주소 찾는 법 · 뜰채 — 화면이 처음 한 번 넘긴다 */
  art(url: (key: string) => string | null, netKey: string) {
    this.artUrl = url;
    this.loadRod(this.view.rod);
    if (this.view.bait) this.loadBait(this.view.bait);
    if (netKey !== this.netKey && typeof Image !== "undefined") {
      this.netKey = netKey;
      this.netArt = null; // 새 뜰채 그림이 오기 전엔 옛 뜰채를 그리지 않는다
      const src = url(netKey);
      if (src) {
        const img = new Image();
        img.onload = () => {
          if (!this.dead && this.netKey === netKey) this.netArt = { key: netKey, img }; // 늦게 온 옛 그림이 새 뜰채를 덮지 않게
        };
        img.src = src;
      }
    }
    for (const k of ["fx_eddy_pocket", "fx_bubble_boil", "fx_scoop_net", "fx_reel_spool", "fx_reel_knob"] as const) {
      this.loadFx(k);
    }
  }

  private loadFx(key: string) {
    if (this.fxArt[key] || !this.artUrl || typeof Image === "undefined") return;
    const src = this.artUrl(key);
    if (!src) return;
    this.fxArt[key] = "loading";
    const img = new Image();
    img.onload = () => {
      if (!this.dead) this.fxArt[key] = img;
    };
    img.onerror = () => {
      delete this.fxArt[key];
    };
    img.src = src;
  }

  private fxImg(key: string): CanvasImageSource | null {
    const v = this.fxArt[key];
    return v && v !== "loading" ? v : null;
  }

  private loadRod(key: string) {
    if (this.rodArt[key] || !this.artUrl || typeof Image === "undefined") return;
    const src = this.artUrl(key);
    if (!src) return;
    this.rodArt[key] = "loading";
    const img = new Image();
    img.onload = () => {
      if (this.dead) return;
      const sp = bakeRod(img, key);
      if (sp) this.rodArt[key] = sp;
      else delete this.rodArt[key];
    };
    img.onerror = () => {
      delete this.rodArt[key];
    };
    img.src = src;
  }

  /** 테스트용 — 구운 그림을 바로 넣는다 */
  useRodSprite(key: string, sp: RodSprite) {
    this.rodArt[key] = sp;
    if (this.rodTinted?.key.startsWith(`${key}|`)) this.dropTinted(); // 바탕 그림이 바뀌면 색 사본도 다시 굽는다
  }
  rodDrawnFromArt() {
    return typeof this.rodArt[this.view.rod] === "object";
  }

  /* ---------- 사건 ---------- */

  reset() {
    this.bob.on = false;
    this.fish.on = false;
    this.fish.mode = "none";
    this.fly = null;
    this.leap = null;
    this.snap = null;
    this.biteClock = null;
    this.rays.to = 0;
    this.surgeOn = 0;
    this.surgeCount = 0;
    this.hang.init = false;
    this.shoal = [];
    this.splashView = null;
    this.trail = [];
    this.net = null;
    this.lift = null;
    this.lureHop = 0;
    this.lamp = null;
    this.lampFlash = 0;
    this.aimAt = null;
  }

  /** 던진다 — power(0~1)만큼 멀리 · 높이 · 오래 날고, curve(-1~1)만큼 돌린 쪽으로 휘어 들어간다(바나나킥).
   *  나는 시간(ms, 슈퍼 · 퍼펙트의 멈칫한 시간까지)을 돌려준다 — 입질 · 간 보기 · 루어 박자는 찌가 내려앉은 뒤부터 센다(날아가는 찌가 입질하지 않게) */
  /** boost(1~1.25) — 가득 찬 순간에 세게 튕긴 '슈퍼 · 퍼펙트' 바나나킥(fishing.castBoost). 슈퍼 문턱(FX_SUPER_BOOST)을 넘으면 더 크게 휘고 · 더 높이 · 더 오래 날며 혜성 꼬리 · 무지개 불똥 · 착수 물기둥.
   *  2026-11-13 — 예전엔 1 을 조금만 넘어도(sup > 0) 멈칫 · 번쩍 · 울림 · 고리 · 물기둥이 평범한 던지기에도 터졌다. 이제 한마디가 '슈퍼'가 되는 boost 에서 시작해 1.25 에서 가득 찬다 */
  cast(land: { x: number; y: number }, waitMs: number, size: number, grade: number, power: number, curve = 0, boost = 1) {
    const sup = castSup(boost);
    const swing = this.trail;
    this.reset();
    this.trail = swing;
    this.rodKick = 0.3 + power * 0.3; // 앞으로 휘두른다
    this.rodVel -= 1 + power * 1.6;
    const x1 = land.x * this.W, y1 = land.y * this.H;
    const bend = clamp(curve, -1, 1), kick = Math.abs(bend) * clamp(power, 0, 1);
    // 휘는 쪽은 늘 트인 물 쪽이다 — 낚싯대가 오른쪽 아래에 있어 오른쪽으로 밀면 화면 밖으로 잘려 곧게 날거나 낚싯대를 가로질렀다.
    // 돌린 방향이 모양을 고른다: 한쪽은 던지는 선에 수직인 하늘 쪽 높은 호, 다른 쪽은 왼쪽 물 위로 넓게 돌아 들어오는 호.
    // 가장 크게 휜 자리(시간 2/3 · 앞으로 약 85%, 포물선 높이 포함)가 화면 안에 남게 줄인다
    const dx = x1 - this.hang.x, dy = y1 - this.hang.y, len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; } // 하늘 쪽 수직
    if (bend < 0) { nx = -0.99; ny = 0.14; } // 왼쪽 물 위로
    let arc = 0.08 + power * 0.16 + sup * 0.08;
    let side = Math.abs(bend) * (0.12 + power * 0.28 + sup * 0.16) * this.W;
    const bx = lerp(this.hang.x, x1, 0.845), by = lerp(this.hang.y, y1, 0.845) - 0.69 * arc * this.H;
    for (let i = 0; i < 10 && side > 1; i++) {
      const px = bx + nx * side, py = by + ny * side;
      if (px >= this.W * 0.06 && px <= this.W * 0.94 && py >= this.H * 0.05 && py <= this.H * 0.94) break;
      side *= 0.85;
    }
    // 가장 높은 자리도 화면 안에 — 위 검사는 가장 크게 휜 점만 봐서, 포물선 꼭대기(시간 절반 근처, 슈퍼면 더 높다)가 위 가장자리 밖으로 나갔다
    // (퍼펙트 찌가 360×640 에서 찌 가운데 y ≈ −1.8px). 길 전체(출발 20% 는 낚싯대 끝이라 뺀다)의 가장 높은 점을 재서 휜 쪽(하늘 쪽이면)과 높이를 함께 줄인다
    const top = this.H * 0.03; // 찌 반지름(약 10px)보다 넉넉히 — 보통 던지기의 높이는 거의 그대로 두고 넘친 것만 줄인다
    const highest = (sd: number, ar: number) => {
      let m = Infinity;
      for (let k = 0; k <= 20; k++) m = Math.min(m, flyPoint(0.2 + k * 0.04, this.hang.y, y1, sd * ny, ar * this.H));
      return m;
    };
    for (let i = 0; i < 24 && highest(side, arc) < top; i++) {
      if (ny < 0 && side > 1) side *= 0.9;
      arc *= 0.9;
    }
    // 크게 휘는 공은 조금 더 오래 난다 — 휘어 들어가는 끝을 눈이 따라갈 시간
    const dur = 0.5 + power * 0.3 + kick * 0.14 + sup * 0.35;
    this.fly = { t0: this.t, dur, x0: this.hang.x, y0: this.hang.y, x1, y1, size: 0.45 + power * 0.25 + sup * 0.2, arc, side, nx, ny, curve: bend, kick: Math.max(kick, sup), spark: 0, boost: sup };
    Object.assign(this.bob, { on: true, x: this.hang.x, y: this.hang.y, sink: 0, sinkTo: 0.25, dip: 0, home: { x: x1, y: y1 } });
    Object.assign(this.fish, { on: true, mode: "circle", size, grade, t0: this.t, waitS: Math.max(0.6, (Number.isFinite(waitMs) ? waitMs : 3000) / 1000) + dur, ang: this.rnd() * 6.28, fade: 0, x: x1 + this.W * 0.3, y: y1 + this.H * 0.06, vx: 0, vy: 0, darts: 0 });
    if (power >= 0.6) this.sparkBurst(this.hang.x, this.hang.y, Math.round(power * 16), "#fde68a", 120 + power * 120);
    if (kick >= 0.6) this.ring(this.hang.x, this.hang.y, 4, 150, 0.4, 2.2, "#fde68a"); // 휙 — 감아 찬 순간
    let freeze = 0;
    // 슈퍼 · 퍼펙트 — 놓는 순간 시간이 잠깐 멎고 번쩍 · 화면이 울리고 · 손끝에서 빛 고리 두 겹
    if (sup > 0) {
      freeze = this.reduced ? 0 : 0.06 + sup * 0.1; // frame() 이 이 동안 시간을 0.06 배로만 흘린다
      this.stopT = freeze;
      this.flash = { a: 0.35 + sup * 0.35, color: "#fff4c2" };
      if (!this.reduced) this.shake = Math.max(this.shake, 4 + sup * 6);
      this.ring(this.hang.x, this.hang.y, 6, 220, 0.55, 3.2, "#fde047");
      this.ring(this.hang.x, this.hang.y, 6, 150, 0.6, 2, "#f472b6", 0.08);
      this.sparkBurst(this.hang.x, this.hang.y, Math.round(14 + sup * 18), "#fff7d6", 260 + sup * 160);
    }
    // 멈칫한 동안(stopT 실제 초)엔 찌가 0.06 배로만 난다 — 그만큼 늦게 내려앉으니 돌려주는 시간에 더한다(입질 · 루어 박자가 내려앉은 순간과 맞게)
    return Math.round((dur + freeze * 0.94) * 1000);
  }

  /** 바나나킥 길 — 앞으로는 공기에 걸려 점점 느려지고(q), 옆으로는 날수록 크게 휜다(p²(1-p), 시간 2/3 에서 가장 크다).
   *  그래서 처음엔 곧게 뻗다가 끝에서 옆으로 확 꺾여 들어간다. 높이는 둘의 가운데로 — 꼭대기가 너무 늦지 않게 */
  private flyAt(p: number): { x: number; y: number; q: number } {
    const f = this.fly!;
    const q = 1 - Math.pow(1 - p, 1.7), g = 6.75 * p * p * (1 - p) * f.side;
    return { x: lerp(f.x0, f.x1, q) + g * f.nx, y: lerp(f.y0, f.y1, q) + g * f.ny - Math.sin(((p + q) / 2) * Math.PI) * this.H * f.arc, q };
  }

  /** 나는 찌의 기울기(라디안) — 휘는 쪽으로 몸을 눕히고, 세게 감아 찰수록 빠르게 떤다 */
  private flyTilt(p: number): number {
    const f = this.fly!;
    const wob = this.reduced ? 0 : Math.sin(this.t * 31) * 0.2 * f.kick;
    // 옆으로 움직이는 빠르기(p²(1-p) 의 기울기)만큼 눕는다 — 휘어 나갈 땐 바깥으로, 꺾여 들어올 땐 안쪽으로
    return clamp(Math.sign(f.side * f.nx) * Math.min(1, Math.abs(f.side * f.nx) / (this.W * 0.12)) * p * (2 - 3 * p) * 1.1 + wob, -0.75, 0.75);
  }

  /** 주인 판인지(던질 때) · 지금 기세(0~2) */
  boss(on: boolean, phase = 0) {
    this.bossOn = on;
    this.bossRage = phase;
  }
  /** 주인이 화났다 — 물이 크게 뒤집히고 화면이 흔들린다 */
  rage(phase: number) {
    this.bossRage = phase;
    this.rageAt = this.t;
    const f = this.fish;
    if (!this.reduced) this.shake = Math.max(this.shake, 9 + phase * 3);
    this.ring(f.x, f.y, 10, 260, 0.8, 6, "#ff4d4d");
    this.ring(f.x, f.y, 10, 180, 0.9, 3, "#ffd27a", 0.12);
    this.splash(f.x, f.y, 40, 1.4);
  }
  nibble() {
    this.bob.dip = 1;
    this.fish.darts = 0.35;
    this.ring(this.bob.x, this.bob.y, 8, 62, 0.55, 2, "#ffffff");
    this.splash(this.bob.x, this.bob.y, 5, 0.45);
  }

  bite(windowMs: number) {
    this.bob.sinkTo = 1.25;
    this.fish.mode = "bite";
    this.biteClock = { t0: this.t, dur: windowMs / 1000 };
    this.nextBiteRipple = this.t;
    this.splash(this.bob.x, this.bob.y, 22, 1);
    this.ring(this.bob.x, this.bob.y, 10, 150, 0.6, 3.5, "#ffffff");
    this.flash = { a: 0.28, color: "#ffffff" };
    this.shake = Math.max(this.shake, 5);
  }

  hook(perfect: boolean) {
    const k = 1 + this.fish.size * 0.8;
    this.biteClock = null;
    this.bob.sinkTo = 0.55;
    this.fish.mode = "fight";
    this.rodKick = -0.55; // 힘껏 들어 올린다
    this.rodVel += 2.6;
    this.stopT = this.reduced ? 0 : 0.13; // 맞는 순간 시간이 멎어야 '걸렸다'가 손에 온다
    this.flash = { a: perfect ? 0.85 : 0.6, color: perfect ? "#fff4c2" : "#ffffff" };
    this.shake = 11 * k;
    this.splash(this.bob.x, this.bob.y, Math.round(46 * k), 1.5 * k);
    this.ring(this.bob.x, this.bob.y, 6, 230, 0.55, 5, perfect ? "#fde68a" : "#ffffff");
    this.ring(this.bob.x, this.bob.y, 6, 150, 0.7, 3, "#ffffff", 0.08);
    if (perfect) this.sparkBurst(this.bob.x, this.bob.y - 10 * this.u, 22, "#fde68a", 280);
    this.addFoam(this.bob.x, this.bob.y, 34, 8);
  }

  /** 사건 예고 — 물고기 둘레가 번쩍인다. 차고 나갈 땐 빨강, 뛰어오를 땐 노랑, 파고들 땐 파랑(화면 글자와 같은 색) */
  warn(kind: "surge" | "jump" | "dive") {
    const col = kind === "surge" ? "#fb7185" : kind === "jump" ? "#fde047" : "#7dd3fc";
    this.ring(this.fish.x, this.fish.y, 8, 170, 0.5, 4.5, col);
    this.ring(this.fish.x, this.fish.y, 8, 110, 0.6, 2.5, col, 0.1);
    this.splash(this.fish.x, this.fish.y, 7, 0.55);
    this.shake = Math.max(this.shake, 3);
  }

  /** 차고 나가면 물을 두드리고, 뛰어오르면 수면 위로 솟는다 — 눈으로 보고 대처가 갈려야 한다 */
  surge(kind: "surge" | "jump" = "surge") {
    const k = 1 + this.fish.size;
    this.surgeOn = kind === "surge" ? 1 : 0;
    this.surgeDir = this.fish.x > this.W * 0.42 ? -1 : 1;
    this.surgeCount += 1;
    this.shake = Math.max(this.shake, 7 * k);
    this.splash(this.fish.x, this.fish.y, Math.round(26 * k), 1.15 * k);
    this.ring(this.fish.x, this.fish.y, 6, 120, 0.55, 3, "#ffffff");
    if (kind === "jump" && !this.leap) {
      const reach = this.W * (0.14 + this.fish.size * 0.08) * this.surgeDir;
      this.leap = { t0: this.t, dur: 0.72 + this.fish.size * 0.3, x0: this.fish.x, y0: this.fish.y, x1: this.fish.x + reach, y1: this.fish.y + this.H * 0.01, h: this.H * (0.13 + this.fish.size * 0.1) };
    }
  }

  surgeEnd() {
    this.surgeOn = 0;
  }

  lost(kind: FxLost) {
    this.biteClock = null;
    this.fish.mode = "flee";
    this.fish.vx = (this.fish.x < this.W / 2 ? -1 : 1) * this.W * 0.5;
    this.fish.vy = -this.H * 0.28;
    this.bob.sinkTo = 0.25;
    if (kind === "snapped") {
      const tip = this.rodTip();
      this.snap = { t0: this.t, x0: tip.x, y0: tip.y, x1: this.bob.x, y1: this.bob.y };
      this.flash = { a: 0.55, color: "#fb7185" };
      this.shake = 16;
      this.stopT = this.reduced ? 0 : 0.08;
      this.rodKick = -0.3;
      this.rodVel += 3.4; // 팽팽하던 낚싯대가 튕겨 오른다
      this.bend = 0;
      this.sparkBurst(tip.x, tip.y, 12, "#ffffff", 200);
      this.splash(this.bob.x, this.bob.y, 12, 0.7);
      this.bob.on = false;
    } else if (kind === "slack") {
      this.splash(this.bob.x, this.bob.y, 10, 0.6);
      this.ring(this.bob.x, this.bob.y, 6, 80, 0.8, 2, "#ffffff");
    } else if (kind === "early") {
      this.splash(this.fish.x, this.fish.y, 18, 0.9);
      this.ring(this.bob.x, this.bob.y, 6, 110, 0.6, 3, "#ffffff");
      this.rodKick = -0.2;
    } else if (kind === "late") {
      this.splash(this.bob.x, this.bob.y, 10, 0.55);
      this.ring(this.bob.x, this.bob.y, 6, 90, 0.7, 2.5, "#ffffff");
    } else {
      this.splash(this.fish.x, this.fish.y, 20, 1);
    }
  }

  /** 끌어올렸다 — 물기둥과 등급 빛. 물고기 그림은 화면(DOM)이 띄운다. hold 면 빛은 공개(reveal) 때까지 아껴 둔다 */
  land(grade: number, hold = false) {
    const x = this.W * 0.5, y = this.H * 0.8;
    const k = 1 + grade * 0.14;
    this.bob.on = false;
    this.fish.on = false;
    this.fish.mode = "none";
    this.leap = null;
    this.rodKick = -0.35;
    this.rodVel += 2;
    this.shake = 12 * k;
    this.flash = { a: 0.6, color: "#ffffff" };
    this.column(x, y, Math.round(70 * k));
    this.ring(x, y, 10, 320, 0.8, 6, "#ffffff");
    this.ring(x, y, 10, 220, 0.9, 4, "#ffffff", 0.1);
    this.addFoam(x, y, 70, 14);
    this.rays = { a: 0, to: hold ? 0 : 0.5 + grade * 0.06, color: FX_GRADE_LIGHT[clamp(grade, 0, 7)] };
  }

  /** 등급 공개 — 흔함은 가볍게, 귀할수록 멈칫 · 번쩍 · 축포가 커진다 */
  reveal(grade: number) {
    const g = clamp(grade, 0, 7), c = FX_GRADE_LIGHT[g];
    this.stopT = this.reduced ? 0 : 0.05 + g * 0.03;
    this.flash = { a: 0.3 + g * 0.08, color: g >= 5 ? c : "#ffffff" };
    this.shake = Math.max(this.shake, 4 + g * 2.4);
    this.rays = { a: this.rays.a, to: 0.28 + g * 0.1, color: c };
    this.sparkBurst(this.W * 0.5, this.H * 0.2, 12 + g * 8, c, 220 + g * 34);
    if (g >= 4) this.confetti(g * 9, c);
  }

  /** 루어: 박자에 맞춰 톡 — 잘 칠수록 크게 튀고 물고기가 달려든다 */
  twitch(grade: "great" | "good" | "miss") {
    const b = this.bob;
    this.lureHop = grade === "miss" ? 0.4 : 1;
    this.rodKick = -0.12;
    this.rodVel += 1;
    if (grade === "miss") {
      this.splash(b.x, b.y, 8, 0.6);
      this.ring(b.x, b.y, 6, 90, 0.5, 2.5, "#fb7185");
      return;
    }
    this.fish.darts = 0.3;
    this.splash(b.x, b.y, grade === "great" ? 16 : 9, grade === "great" ? 0.85 : 0.6);
    this.ring(b.x, b.y, 6, grade === "great" ? 130 : 86, 0.5, 3, grade === "great" ? "#fde68a" : "#ffffff");
    if (grade === "great") this.sparkBurst(b.x, b.y - 6 * this.u, 9, "#fde68a", 170);
  }

  /** 루어: 물고기가 덮쳤다 */
  strike() {
    this.hook(true);
  }

  /** 뜰채: 수면의 물고기들 — 화면이 프레임마다 넘긴다 */
  setShoal(list: FxShoalFish[]) {
    this.shoal = list;
  }

  /** 뜰채 v4(공중 점프 채가기): 예고 물결 · 공중 포물선 물고기 · 슬래시 궤적 상태 반영 */
  setSplash(v: FishFx["splashView"]) {
    this.splashView = v;
  }

  /** 뜰채 v4 물보라 · 타격감 파티클 폭발 */
  splashBurst(nx: number, ny: number, kind: "launch" | "catch" | "perfect" | "multi" | "junk" | "fever") {
    const x = nx * this.W, y = ny * this.H, u = this.u, floor = this.H * 0.92;
    const pushRing = (rx: number, ry: number, r: number, vr: number, max: number, lw: number, color: string) => {
      if (this.rings.length < MAX_RINGS) this.rings.push({ x: rx, y: ry, r, vr, life: max, max, delay: 0, lw, color });
    };
    const pushDrop = (vx: number, vy: number, g: number, max: number, r: number, color: string, dk: "drop" | "spark") => {
      if (this.drops.length < MAX_DROPS) this.drops.push({ x, y, vx, vy, g, life: max, max, r, floor, color, kind: dk, spin: (this.rnd() - 0.5) * 8 });
    };
    if (kind === "launch") {
      pushRing(x, y, 4 * u, 95 * u, 0.45, 2.2 * u, "#c8f8ff");
      for (let i = 0; i < (this.reduced ? 4 : 11); i++) {
        const ang = -Math.PI * (0.2 + 0.6 * this.rnd());
        const sp = (60 + 120 * this.rnd()) * u;
        pushDrop(Math.cos(ang) * sp, Math.sin(ang) * sp, 320 * u, 0.45 + 0.25 * this.rnd(), (2 + 2.4 * this.rnd()) * u, "#e0fbff", "drop");
      }
      return;
    }
    if (kind === "junk") {
      pushRing(x, y, 8 * u, 120 * u, 0.42, 3 * u, "#ff6b6b");
      for (let i = 0; i < (this.reduced ? 5 : 14); i++) {
        const ang = this.rnd() * Math.PI * 2;
        const sp = (55 + 140 * this.rnd()) * u;
        pushDrop(Math.cos(ang) * sp, Math.sin(ang) * sp, 260 * u, 0.4 + 0.2 * this.rnd(), (2.2 + 2.6 * this.rnd()) * u, "#ff8c8c", "spark");
      }
      if (!this.reduced) { this.shake = Math.max(this.shake, 7); this.flash = { a: 0.22, color: "#ff4444" }; }
      return;
    }
    if (kind === "fever") {
      if (!this.reduced) this.flash = { a: 0.24, color: "#ffe066" };
      pushRing(this.W * 0.5, this.H * 0.52, 16 * u, 260 * u, 0.55, 3.6 * u, "#ffe066");
      return;
    }
    // catch / perfect / multi
    const gold = kind === "perfect" || kind === "multi";
    const col = gold ? "#ffe47a" : "#67f7e6";
    pushRing(x, y, 8 * u, (gold ? 185 : 135) * u, 0.48, (gold ? 3.8 : 2.8) * u, col);
    if (gold) pushRing(x, y, 4 * u, 110 * u, 0.36, 2.2 * u, "#ffffff");
    const count = this.reduced ? 6 : gold ? 22 : 14;
    for (let i = 0; i < count; i++) {
      const ang = this.rnd() * Math.PI * 2;
      const sp = (70 + (gold ? 190 : 130) * this.rnd()) * u;
      pushDrop(Math.cos(ang) * sp, Math.sin(ang) * sp - 40 * u, 240 * u, 0.42 + 0.3 * this.rnd(), (2.2 + (gold ? 3.2 : 2.2) * this.rnd()) * u, i % 3 === 0 ? "#ffffff" : col, gold && i % 2 === 0 ? "spark" : "drop");
    }
    if (!this.reduced) {
      this.shake = Math.max(this.shake, kind === "multi" ? 7.5 : kind === "perfect" ? 5.5 : 3);
      if (gold) this.flash = { a: kind === "multi" ? 0.26 : 0.16, color: "#fff0a6" };
    }
  }

  /** 뜰채를 내리친다 — 물에 닿기까지 dur 초. 맞았는지는 닿을 때 netLand 로 알려 준다 */
  plunge(x: number, y: number, r: number, dur: number) {
    this.net = { t0: this.t, dur, x: x * this.W, y: y * this.H, r: r * this.W, ry: this.aimRy(r), hit: null };
    this.aimAt = null;
    this.rodKick = 0.1;
  }

  /** 건지는 판정(fishingmodes.plunge)은 화면 비율로 재고 세로에 1.25 를 곱한다 — 그래서 실제로 닿는 자리는 가로 r·W, 세로 r·H/1.25 인 타원이다(4:5 면 원) */
  private aimRy(r: number) {
    return (r * this.H) / 1.25;
  }

  /** 뜰채 겨누기 — 손가락을 누르고 있는 동안 그물 크기의 조준 원을 보여 준다(x · y 는 화면 비율, r 은 netRadius). null 이면 지운다 */
  aim(at: { x: number; y: number; r: number } | null) {
    if (at && Number.isFinite(at.x) && Number.isFinite(at.y)) {
      const nx = at.x * this.W, ny = at.y * this.H;
      if (this.aimAt) {
        this.aimVel.x = lerp(this.aimVel.x, nx - this.aimAt.x, 0.35);
        this.aimVel.y = lerp(this.aimVel.y, ny - this.aimAt.y, 0.35);
      } else {
        this.aimVel.x = 0;
        this.aimVel.y = 0;
      }
      this.aimAt = { x: nx, y: ny, rx: at.r * this.W, ry: this.aimRy(at.r) };
      // 오래된 궤적(0.42초 이상)은 자연스럽게 비운다
      while (this.aimTrail.length && this.t - this.aimTrail[0].t > 0.42) this.aimTrail.shift();
      const last = this.aimTrail[this.aimTrail.length - 1];
      if (!last || Math.hypot(nx - last.x, ny - last.y) >= 2.5 * this.u) {
        this.aimTrail.push({ x: nx, y: ny, dash: !!this.herdV2?.dashing, t: this.t });
        if (this.aimTrail.length > 16) this.aimTrail.shift();
      }
    } else {
      this.aimAt = null;
      this.aimTrail = [];
      this.aimVel = { x: 0, y: 0 };
      this.herdV2 = null;
    }
  }

  /** 뜰채 v2 수면 연출 상태 갱신 */
  setHerdV2(v: typeof this.herdV2) {
    this.herdV2 = v;
  }

  /** 뜰채 v2 휘두르기 대시/기절 타격 물보라 · 충격파 · 미세 진동 */
  herdDashBurst(nx: number, ny: number, hits: number) {
    const x = nx * this.W, y = ny * this.H;
    this.splash(x, y, hits > 0 ? 18 + hits * 6 : 10, hits > 0 ? 1.05 : 0.72);
    this.ring(x, y, 18, hits > 0 ? 185 : 130, 0.42, hits > 0 ? 3.2 : 2.2, hits > 0 ? "#fde68a" : "#7ee8fa");
    if (hits > 0) this.shake = Math.max(this.shake, Math.min(7, 3.5 + hits * 1.5));
  }

  /** 뜰채 v3 올가미 회오리 폭발 — 대형 물보라 + 3중 충격파 + 강한 진동 */
  herdVortexBurst(cx: number, cy: number, r: number, caught: number) {
    const x = cx * this.W, y = cy * this.H;
    this.splash(x, y, 22 + caught * 6, 1.25);
    this.ring(x, y, r * this.W * 0.4, 210, 0.55, 3.8, "#67e8f9");
    this.ring(x, y, r * this.W * 0.2, 165, 0.48, 3.0, "#fde047");
    this.shake = Math.max(this.shake, caught > 0 ? 8.5 : 5.5);
  }

  /** 건진 그물을 그 자리에서 들어 올리기 시작한다 — 내리친 그물(net)의 자리를 이어받는다 */
  liftStart(grade: number) {
    const n = this.net;
    const x = n?.x ?? this.W * 0.5, y = n?.y ?? this.H * 0.66, r = n?.r ?? this.W * 0.08; // 들어 올리는 그물은 원으로 그린다(가로 반지름)
    this.net = null;
    this.lift = { x, y, r, h: 0, tilt: 0, kick: false, grade, end: null };
  }
  liftSet(h: number, tilt: number, kick: boolean) {
    const l = this.lift;
    if (!l || l.end) return;
    // 몸부림이 시작되는 순간 물이 튄다
    if (kick && !l.kick) this.splash(l.x + tilt * l.r, l.y - h * this.H * 0.22, 10, 0.7);
    l.h = h;
    l.tilt = tilt;
    l.kick = kick;
  }
  /** 다 올렸다(ok) · 그물에서 튀어 나갔다 */
  liftEnd(ok: boolean) {
    const l = this.lift;
    if (!l) return;
    l.end = { t0: this.t, ok };
    const y = l.y - l.h * this.H * 0.22;
    if (ok) this.ring(l.x, y, l.r / this.u, 120, 0.6, 4, FX_GRADE_LIGHT[clamp(l.grade, 0, 7)]);
    else {
      this.splash(l.x + Math.sign(l.tilt || 1) * l.r * 1.2, y + l.r * 0.4, 30, 1.2);
      this.shake = Math.max(this.shake, 8);
    }
  }

  /** 집어등 — 던진 찌 자리에 불을 켠다(찌가 날아가는 동안엔 안 그린다) */
  lanternStart() {
    this.lamp = { bright: 0.12, lo: 0.4, hi: 0.68, school: 0, scare: 0, surge: null, end: null };
  }
  /** 프레임마다 — 지금 밝기 · 초록 칸 · 모인 무리 · 놀람(전부 0~1) */
  lanternSet(bright: number, lo: number, hi: number, school: number, scare: number) {
    const l = this.lamp;
    if (!l || l.end) return;
    l.bright = clamp(bright, 0, 1);
    l.lo = clamp(lo, 0, 1);
    l.hi = clamp(hi, l.lo, 1);
    l.school = clamp(school, 0, 1);
    l.scare = clamp(scare, 0, 1);
  }
  /** 무리가 불빛으로 솟구쳤다 — 지금 채야 한다. 빛 고리 · 물보라 · 번쩍임(움직임 줄이기면 번쩍임 · 흔들림 없이 고리만) */
  lanternSurge() {
    const l = this.lamp, b = this.bob;
    if (!l || l.end) return;
    l.surge = this.t;
    this.ring(b.x, b.y, 10, 210, 0.45, 4.5, "#fde68a");
    this.ring(b.x, b.y, 8, 130, 0.6, 2.5, "#ffffff", 0.06);
    this.splash(b.x, b.y, 22, 0.95);
    if (!this.reduced) {
      this.lampFlash = 1;
      this.flash = { a: 0.42, color: "#fff4c2" };
      this.shake = Math.max(this.shake, 5);
    }
  }
  /** 끝 — ok 면 걸렸다(불이 잦아든다), 아니면 무리가 사방으로 흩어진다 */
  lanternEnd(ok: boolean) {
    const l = this.lamp;
    if (!l || l.end) return;
    l.end = { t0: this.t, ok };
    if (!ok) {
      this.splash(this.bob.x, this.bob.y, 18, 0.8);
      this.addFoam(this.bob.x, this.bob.y, 28, 6);
    }
  }
  /** 테스트용 — 불이 켜져 있나 · 지금 번쩍임 세기 */
  lanternOn() {
    return !!this.lamp;
  }
  lanternFlash() {
    return this.lampFlash;
  }

  netLand(hit: boolean, grade: number) {
    const n = this.net;
    if (!n) return;
    n.hit = hit;
    n.t0 = this.t;
    n.dur = hit ? 0.9 : 0.55;
    const k = hit ? 1.3 : 0.9;
    this.splash(n.x, n.y, Math.round(34 * k), 1.15 * k);
    this.ring(n.x, n.y, n.r / this.u, 120, 0.6, 4, hit ? FX_GRADE_LIGHT[clamp(grade, 0, 7)] : "#ffffff");
    this.ring(n.x, n.y, 8, 200, 0.7, 2.5, "#ffffff", 0.06);
    this.addFoam(n.x, n.y, 30, 10);
    this.shake = Math.max(this.shake, hit ? 11 : 6);
    if (hit) {
      this.stopT = this.reduced ? 0 : 0.1;
      this.flash = { a: 0.45, color: "#ffffff" };
    }
  }

  /** 꽝 — 빛줄기 대신 시커먼 물과 먼지. 기대가 꺼지는 쪽이 재미다 */
  junked() {
    const x = this.W * 0.5, y = this.H * 0.8;
    this.rays.to = 0;
    this.rays.a = 0;
    this.shake = Math.max(this.shake, 8);
    this.flash = { a: 0.35, color: "#475569" };
    this.column(x, y, 24);
    for (let i = 0; i < 16; i++) {
      const a = this.rnd() * 6.28, sp = (40 + this.rnd() * 140) * this.u, life = 0.7 + this.rnd() * 0.6;
      this.pushDrop({ x, y: this.H * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40 * this.u, g: 190 * this.u, life, max: life, r: (3 + this.rnd() * 5) * this.u, floor: Infinity, color: this.rnd() < 0.5 ? "#64748b" : "#94a3b8", kind: "paper", spin: this.rnd() * 6 });
    }
  }

  stored(grade: number) {
    const c = FX_GRADE_LIGHT[clamp(grade, 0, 7)];
    this.flash = { a: 0.7, color: "#ffffff" };
    this.shake = 7;
    this.sparkBurst(this.W * 0.5, this.H * 0.26, 34 + grade * 6, c, 340);
    this.confetti(50 + grade * 10, c);
    this.rays.to = 0.85;
  }

  slipped() {
    const x = this.W * 0.72, y = this.H * 0.62;
    this.rays.to = 0;
    this.shake = 6;
    this.column(x, y, 34);
    this.ring(x, y, 8, 150, 0.7, 4, "#ffffff");
  }

  sold() {
    this.rays.to = 0.25;
    this.sparkBurst(this.W * 0.5, this.H * 0.26, 18, "#fde68a", 240);
  }

  /* ---------- 입자 ---------- */

  private pushDrop(d: Drop) {
    if (this.drops.length >= MAX_DROPS) this.drops.shift();
    this.drops.push(d);
  }

  private ring(x: number, y: number, r: number, vr: number, life: number, lw: number, color: string, delay = 0) {
    if (this.rings.length >= MAX_RINGS) this.rings.shift();
    const p = this.persp(y);
    this.rings.push({ x, y, r: r * p * this.u, vr: vr * p * this.u, life, max: life, delay, lw: lw * this.u, color });
  }

  private addFoam(x: number, y: number, spread: number, n: number) {
    const u = this.u * this.persp(y);
    for (let i = 0; i < n; i++) {
      if (this.foam.length >= MAX_FOAM) this.foam.shift();
      const life = 0.5 + this.rnd() * 0.7;
      this.foam.push({ x: x + (this.rnd() - 0.5) * spread * u * 2, y: y + (this.rnd() - 0.5) * spread * u * 0.5, r: (5 + this.rnd() * 12) * u, life, max: life });
    }
  }

  /** 왕관 모양 물보라 — 빨리 뜨는 큰 방울 몇 + 잘게 흩어지는 방울 여럿 */
  private splash(x: number, y: number, n: number, power: number) {
    const u = this.u * this.persp(y);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.rnd() - 0.5) * 1.9;
      const sp = (60 + this.rnd() * 210) * power * u;
      const life = 0.35 + this.rnd() * 0.5;
      this.pushDrop({ x: x + (this.rnd() - 0.5) * 8 * u, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 620 * u, life, max: life, r: (0.8 + this.rnd() * this.rnd() * 3.4) * u, floor: y + (this.rnd() - 0.5) * 12 * u, color: this.rnd() < 0.3 ? "#d7f1ff" : "#ffffff", kind: "drop", spin: 0 });
    }
    this.addFoam(x, y, 12 * power, Math.round(3 + 4 * power));
  }

  /** 휘어 들어간 찌의 물보라 — 마지막에 옆으로 꺾여 들어갔으니 물도 그쪽으로 튀고, 물수제비처럼 작은 고리가 이어진다 */
  private hookSplash(f: { x1: number; y1: number; side: number; nx: number; kick: number; size: number }) {
    const u = this.u * this.persp(f.y1), dir = f.side * f.nx > 0 ? -1 : 1; // 끝에선 휜 쪽의 반대(원래 줄 쪽)로 움직인다
    const n = Math.round(10 + 16 * f.kick);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + dir * (0.5 + this.rnd() * 0.8);
      const sp = (90 + this.rnd() * 200) * (0.6 + f.kick * 0.5) * u;
      const life = 0.35 + this.rnd() * 0.45;
      this.pushDrop({ x: f.x1, y: f.y1, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 620 * u, life, max: life, r: (0.8 + this.rnd() * this.rnd() * 3) * u, floor: f.y1 + (this.rnd() - 0.5) * 10 * u, color: this.rnd() < 0.3 ? "#d7f1ff" : "#ffffff", kind: "drop", spin: 0 });
    }
    const skips = f.kick >= 0.7 ? 3 : 2;
    for (let i = 1; i <= skips; i++) this.ring(f.x1 + dir * i * 16 * u, f.y1 + i * 2 * u, 3, 54 - i * 8, 0.6, 1.6, "#ffffff", i * 0.09);
    if (f.kick >= 0.7) {
      this.ring(f.x1, f.y1, 8, 170, 0.75, 2.6, "#fde68a", 0.05);
      // 작은 불똥이 넓게 — sparkBurst 의 큰 별은 물보라를 덮는 금빛 덩어리로 보였다
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + this.rnd() * 0.4, sp = (150 + this.rnd() * 140) * u, life = 0.4 + this.rnd() * 0.35;
        this.pushDrop({ x: f.x1, y: f.y1 - 6 * u, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, g: 90 * u, life, max: life, r: (1 + this.rnd() * 1.8) * u, floor: Infinity, color: i % 3 === 0 ? "#fb923c" : "#fde68a", kind: "spark", spin: 0 });
      }
    }
  }

  /** 곧게 솟는 물기둥 — 끌어올릴 때 */
  private column(x: number, y: number, n: number) {
    const u = this.u;
    for (let i = 0; i < n; i++) {
      const sp = (220 + this.rnd() * 460) * u;
      const a = -Math.PI / 2 + (this.rnd() - 0.5) * 0.85;
      const life = 0.6 + this.rnd() * 0.7;
      this.pushDrop({ x: x + (this.rnd() - 0.5) * 56 * u, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 640 * u, life, max: life, r: (1 + this.rnd() * this.rnd() * 5) * u, floor: y + 30 * u, color: this.rnd() < 0.35 ? "#cdeeff" : "#ffffff", kind: "drop", spin: 0 });
    }
  }

  private sparkBurst(x: number, y: number, n: number, color: string, speed: number) {
    const u = this.u;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.rnd() * 0.5;
      const sp = speed * (0.45 + this.rnd() * 0.6) * u;
      const life = 0.45 + this.rnd() * 0.5;
      this.pushDrop({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 110 * u, life, max: life, r: (2.2 + this.rnd() * 4.2) * u, floor: Infinity, color, kind: "spark", spin: 0 });
    }
  }

  private confetti(n: number, c: string) {
    const u = this.u;
    const colors = [c, "#ffffff", "#fde68a", "#7dd3fc", "#f9a8d4"];
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const a = (left ? -0.95 : -2.19) + (this.rnd() - 0.5) * 0.7;
      const sp = (260 + this.rnd() * 340) * u;
      const life = 1.1 + this.rnd() * 0.9;
      this.pushDrop({ x: left ? 0 : this.W, y: this.H * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 330 * u, life, max: life, r: (3 + this.rnd() * 3) * u, floor: Infinity, color: colors[Math.floor(this.rnd() * colors.length)], kind: "paper", spin: this.rnd() * 6 });
    }
  }

  /* ---------- 진행 ---------- */

  private look(): SpotLook {
    return FX_SPOTS[this.view.spot] ?? FX_SPOTS.brook;
  }

  /** 멀수록 작게 — 수평선에서 0.22, 발밑에서 1.2 */
  private persp(y: number): number {
    const hz = this.look().horizon;
    return clamp(0.22 + ((y / this.H - hz) / (1 - hz)) * 1, 0.2, 1.25);
  }

  private rodBase() {
    return { x: this.W * 1.03, y: this.H * 1.05 };
  }

  /** 장면이 길어져도(한 화면 레이아웃) 낚싯대가 폭을 따라간다 — 높이만 따라가면 릴이 물을 가린다 */
  private rodLen() {
    return Math.min(this.H * 0.8, this.W * 1.2);
  }

  private rodTip() {
    const b = this.rodBase(), L = this.rodLen();
    const pull = this.linePull();
    return { x: b.x - Math.sin(this.rodAng) * L + pull.x, y: b.y - Math.cos(this.rodAng) * L + pull.y };
  }

  /** 장력만큼 낚싯대 끝이 물고기 쪽으로 끌려간다 */
  private linePull() {
    if (this.bend <= 0.001 || !this.bob.on) return { x: 0, y: 0 };
    const b = this.rodBase(), L = this.rodLen();
    const dx = this.bob.x - (b.x - Math.sin(this.rodAng) * L);
    const dy = this.bob.y - (b.y - Math.cos(this.rodAng) * L);
    const d = Math.max(1, Math.hypot(dx, dy));
    const k = this.bend * L * 0.2;
    return { x: (dx / d) * k, y: (dy / d) * k };
  }

  /** 날씨를 바꾼다 — 바뀔 때만 입자를 새로 뿌린다 */
  /** 날씨 — 입자는 FxWeatherLayer(fishingfxweather.ts)가 들고 그린다 */
  weather(wx: FxWeather) {
    this.sky.set(wx, this.wxEnv());
  }
  private wxEnv(): WxEnv {
    return { W: this.W, H: this.H, u: this.u, t: this.t, horizon: this.look().horizon, spot: this.view.spot, reduced: this.reduced, rnd: () => this.rnd() };
  }
  private get wx(): FxWeather { return this.sky.wx; }
  /** 테스트가 입자 수를 본다(fishingfx.test) */
  private get fall() { return this.sky.fall; }
  private get ripples() { return this.sky.ripples; }

  private seedLook() {
    const key = `${this.view.spot}:${this.W}`;
    if (key === this.lookKey) return;
    this.lookKey = key;
    const hz = this.look().horizon * this.H;
    this.sky.set(this.sky.wx, this.wxEnv(), true);
    this.spec = Array.from({ length: 30 }, () => {
      const k = this.rnd() ** 1.6;
      return { x: this.rnd() * this.W, y: hz + 4 + k * (this.H - hz - 4), f: 0.7 + this.rnd() * 1.8, p: this.rnd() * 6.28, s: 1 + this.rnd() * 2 };
    });
    this.streaks = Array.from({ length: 16 }, () => {
      const k = this.rnd() ** 1.3;
      return { x: this.rnd() * this.W, y: hz + 3 + k * (this.H - hz - 3), w: (16 + this.rnd() * 46) * this.u, v: (3 + this.rnd() * 6) * this.u, p: this.rnd() * 6.28 };
    });
    const air = this.look().air;
    const n = air === "star" ? 44 : air === "bird" ? 3 : air === "lantern" ? 9 : air === "mote" ? 18 : 11;
    this.air = Array.from({ length: n }, () => ({
      x: this.rnd() * this.W,
      y: air === "petal" || air === "mote" ? this.rnd() * this.H : this.rnd() * hz * 0.92,
      vx: (air === "bird" ? 14 + this.rnd() * 10 : air === "petal" ? 10 + this.rnd() * 14 : (this.rnd() - 0.5) * 8) * this.u,
      vy: (air === "petal" ? 10 + this.rnd() * 12 : air === "lantern" ? -3 - this.rnd() * 3 : air === "mote" ? -3 - this.rnd() * 5 : 0) * this.u,
      p: this.rnd() * 6.28,
      s: (0.6 + this.rnd()) * this.u,
    }));
  }

  frame(ms: number) {
    const real = clamp(ms / 1000, 0, 0.05);
    let dt = real;
    if (this.stopT > 0) {
      this.stopT -= real;
      dt = real * 0.06;
    }
    this.t += dt;
    this.seedLook();
    this.step(dt, real);
    this.sky.step(real, this.wxEnv());
    this.draw();
    if (this.host) {
      const s = this.reduced ? 0 : this.shake;
      this.host.style.translate = s > 0.3 ? `${((this.rnd() - 0.5) * s).toFixed(1)}px ${((this.rnd() - 0.5) * s).toFixed(1)}px` : "";
    }
  }

  private step(dt: number, real: number) {
    const v = this.view;
    this.shake = Math.max(0, this.shake - real * 34);
    this.dim += ((v.phase === "reveal" ? 0.55 : 0) - this.dim) * Math.min(1, real * 7);
    this.flash.a = Math.max(0, this.flash.a - real * 3.2);
    this.lampFlash = Math.max(0, this.lampFlash - real * 2.4);
    if (this.lamp?.end && this.t - this.lamp.end.t0 > LAMP_FADE_S) this.lamp = null;
    this.rays.a += (this.rays.to - this.rays.a) * Math.min(1, real * 5);
    this.rodKick *= Math.max(0, 1 - dt * 6);

    // 낚싯대 — 스프링이라 휘두른 뒤 낭창낭창 되돌아온다
    let to = 0.47 + Math.sin(this.t * 0.8) * 0.008;
    if (v.phase === "charge") to = 0.47 - v.charge * 0.2 + Math.sin(v.castAng) * (0.02 + v.charge * 0.06);
    if (v.phase === "fight") to = v.method === "lure" ? 0.5 - clamp(v.rodX, -1, 1) * 0.3 : 0.5 + (v.holding ? -0.05 : 0.03);
    to += this.rodKick;
    this.rodVel += ((to - this.rodAng) * 150 - this.rodVel * 13) * dt;
    this.rodAng += this.rodVel * dt;
    const bendTo = v.phase === "fight" ? clamp(v.tension, 0, 1.05) : v.phase === "bite" ? 0.42 : 0;
    this.bend += (bendTo - this.bend) * Math.min(1, dt * 14);
    const reel0 = this.reelAng;
    if (v.method === "deep" && v.phase === "fight") this.reelAng += dt * v.spin * 6.28;
    else if (v.phase === "fight" && v.holding) this.reelAng += dt * 22;
    if (v.phase === "lure") this.reelAng += dt * (this.lureHop > 0 ? 14 : 2);
    this.reelVel = dt > 0 ? (this.reelAng - reel0) / dt : 0;
    this.reelAng %= Math.PI * 2000; // 오래 돌려도 각이 커져 sin 정밀도가 무너지지 않게(2π 의 배수라 손잡이 자리는 그대로)
    if (!Number.isFinite(this.reelVel) || Math.abs(this.reelVel) > 200) this.reelVel = 0;
    const crankOn = (v.phase === "fight" || v.phase === "lure") && v.method !== "scoop";
    this.crankA = this.reduced ? (crankOn ? 1 : 0) : clamp(this.crankA + (crankOn ? dt : -dt) * 4, 0, 1);
    this.stepBubbles(dt);

    // 찌가 줄 끝에 대롱대롱 — 낚싯대를 따라 늦게 움직인다
    const tip = this.rodTip();
    const whirl = v.phase === "charge" ? (22 + v.charge * 62) * this.u : 0;
    const hx = tip.x + Math.cos(v.castAng) * whirl;
    const hy = tip.y + 44 * this.u + Math.sin(v.castAng) * whirl * 0.7;
    if (!this.hang.init) Object.assign(this.hang, { x: tip.x, y: hy, vx: 0, vy: 0, init: true });
    const stiff = whirl > 0 ? 4 : 1; // 돌릴 땐 손을 바짝 따라온다
    this.hang.vx += ((hx - this.hang.x) * 60 * stiff - this.hang.vx * 4 * Math.sqrt(stiff)) * dt;
    this.hang.vy += ((hy - this.hang.y) * 80 * stiff - this.hang.vy * 7 * Math.sqrt(stiff)) * dt;
    this.hang.x += this.hang.vx * dt;
    this.hang.y += this.hang.vy * dt;

    if (v.phase === "charge") this.pushTrail(this.hang.x, this.hang.y);
    else if (!this.fly && this.trail.length) this.trail.shift();
    this.stepBob(dt);
    this.stepFish(dt);
    this.stepParticles(dt);

    for (const a of this.air) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.x > this.W + 20) a.x = -20;
      if (a.x < -20) a.x = this.W + 20;
      if (a.y > this.H + 10) a.y = -10;
      if (a.y < -10) a.y = this.look().air === "mote" ? this.H : this.look().horizon * this.H * 0.92;
    }
    for (const s of this.streaks) {
      s.x += s.v * dt;
      if (s.x - s.w > this.W) s.x = -s.w;
    }
  }

  /** 돌리기 · 던지기 궤적 — 최근 26점만 */
  private pushTrail(x: number, y: number) {
    this.trail.push({ x, y });
    if (this.trail.length > (this.fly?.boost ? 44 : 26)) this.trail.shift();
  }

  /** 찌가 그린 궤적 — 돌릴 땐 고리, 던지면 휘어 나가는 선. 힘이 쌓일수록 뜨거운 색 */
  private drawTrail(c: CanvasRenderingContext2D) {
    const n = this.trail.length;
    if (n < 3) return;
    const col = mix("#ffffff", "#fb923c", clamp(this.view.charge * 1.2, 0, 1));
    c.save();
    c.lineCap = "round";
    c.strokeStyle = this.fly ? "#fde68a" : col;
    const kick = this.fly?.kick ?? 0;
    // 가늘고 끝만 밝게(2026-11-10) — 예전엔 굵은 선이 겹쳐 빠르게 던지면 노란 쐐기처럼 번졌다.
    // 바나나킥은 혜성 꼬리 — 길고, 아래에 넓고 옅은 빛 띠 한 겹, 꼬리는 주황 · 머리는 흰 금빛(shadowBlur 없이)
    const sup = this.fly?.boost ?? 0;
    const from = Math.max(1, n - (this.fly ? 14 + Math.round(kick * 10) + Math.round(sup * 16) : 22));
    for (let pass = kick >= 0.35 ? 0 : 1; pass < 2; pass++) {
      for (let i = from; i < n; i++) {
        const k = (i - from + 1) / (n - from);
        if (pass === 0) {
          c.globalAlpha = k * 0.22 * kick;
          c.strokeStyle = "#fb923c";
          c.lineWidth = (2 + k * 9 * kick + k * 8 * sup) * this.u;
          if (sup > 0) { c.globalAlpha = k * (0.22 * kick + 0.2 * sup); c.strokeStyle = mix("#a855f7", "#fb923c", k); }
        } else {
          c.globalAlpha = k * k * (0.75 + 0.2 * kick);
          if (kick >= 0.35) c.strokeStyle = mix("#fb923c", "#fff7d6", k);
          c.lineWidth = (0.6 + k * (1.6 + 2.4 * kick)) * this.u;
        }
        c.beginPath();
        c.moveTo(this.trail[i - 1].x, this.trail[i - 1].y);
        c.lineTo(this.trail[i].x, this.trail[i].y);
        c.stroke();
      }
    }
    c.restore();
  }

  private stepBubbles(dt: number) {
    const v = this.view;
    if (v.method !== "deep" || v.phase !== "fight" || this.reduced) {
      if (this.bubbles.length) this.bubbles = [];
      return;
    }
    // 심해일 때만 — 어두운 물속에서 올라오는 공기 방울
    if (this.bubbles.length < 26 && this.rnd() < dt * 16) {
      this.bubbles.push({ x: this.rnd() * this.W, y: this.H + 6, r: (1.5 + this.rnd() * 4) * this.u, v: (50 + this.rnd() * 90) * this.u, p: this.rnd() * 6.28 });
    }
    const top = this.look().horizon * this.H;
    // 제자리에서 정리한다 — 프레임마다 새 배열을 만들지 않게
    let k = 0;
    for (const b of this.bubbles) {
      b.y -= b.v * dt;
      if (b.y > top) this.bubbles[k++] = b;
    }
    this.bubbles.length = k;
  }

  private stepBob(dt: number) {
    const b = this.bob;
    if (this.fly) {
      const f = this.fly, p = clamp((this.t - f.t0) / f.dur, 0, 1);
      const at = this.flyAt(p);
      b.x = at.x;
      b.y = at.y;
      this.pushTrail(b.x, b.y);
      // 세게 감아 찬 공은 불똥을 흘린다 — 휘는 힘만큼, 움직임 줄이기면 없다
      if (!this.reduced && f.kick >= 0.45 && p < 1) {
        f.spark += dt * (70 + 90 * f.boost) * f.kick;
        const u = this.u;
        while (f.spark >= 1) {
          f.spark -= 1;
          const life = 0.3 + this.rnd() * 0.35;
          const hot = this.rnd();
          this.pushDrop({ x: b.x + (this.rnd() - 0.5) * 6 * u, y: b.y + (this.rnd() - 0.5) * 6 * u, vx: (this.rnd() - 0.5) * 50 * u, vy: (this.rnd() - 0.2) * 40 * u, g: 70 * u, life, max: life, r: (1 + this.rnd() * 2.2) * u, floor: Infinity, color: f.boost > 0 && hot > 0.6 ? (hot < 0.75 ? "#a78bfa" : hot < 0.88 ? "#67e8f9" : "#f472b6") : hot < 0.45 ? "#fde68a" : hot < 0.8 ? "#fb923c" : "#fda4af", kind: "spark", spin: 0 });
        }
      }
      if (p >= 1) {
        this.fly = null;
        b.sink = 0.8; // 툭 잠겼다가 떠오른다
        this.splash(f.x1, f.y1, Math.round(26 * f.size), 0.9 * f.size + 0.2);
        this.ring(f.x1, f.y1, 6, 120, 0.7, 3, "#ffffff");
        this.ring(f.x1, f.y1, 6, 74, 0.95, 2, "#ffffff", 0.18);
        if (f.kick >= 0.35) this.hookSplash(f);
        if (f.boost > 0) {
          this.column(f.x1, f.y1, Math.round(16 + f.boost * 22));
          this.ring(f.x1, f.y1, 10, 230, 0.9, 3.4, "#fde047", 0.04);
          this.ring(f.x1, f.y1, 10, 300, 1.1, 2, "#f472b6", 0.14);
          this.flash = { a: 0.2 + f.boost * 0.25, color: "#fff4c2" };
          if (!this.reduced) this.shake = Math.max(this.shake, 5 + f.boost * 7);
        }
      }
      return;
    }
    if (!b.on) return;
    if (this.view.phase === "lure") {
      // 칠 때마다 루어가 조금씩 내 쪽으로 온다
      const k = 1 - clamp(this.view.line, 0, 1);
      const tx = lerp(b.home.x, this.W * 0.56, k), ty = lerp(b.home.y, this.H * 0.87, k);
      b.x += (tx - b.x) * Math.min(1, dt * 7);
      b.y += (ty - b.y) * Math.min(1, dt * 7);
      this.lureHop = Math.max(0, this.lureHop - dt * 3.2);
    }
    b.dip = Math.max(0, b.dip - dt * 3.4);
    b.sink += (b.sinkTo - b.sink) * Math.min(1, dt * (b.sinkTo > 1 ? 16 : 5));
    if (this.view.phase === "wait" && Math.floor(this.t / 1.25) !== Math.floor((this.t - dt) / 1.25)) this.ring(b.x, b.y, 5, 46, 1.25, 1.4, "#ffffff");
    if (this.view.phase === "bite" && this.t >= this.nextBiteRipple) {
      this.nextBiteRipple = this.t + 0.17;
      this.ring(b.x, b.y, 7, 96, 0.5, 2.4, "#ffffff");
      this.splash(b.x, b.y, 7, 0.75);
    }
    if (this.fish.mode === "fight") {
      b.x += (this.fish.x - b.x) * Math.min(1, dt * 9);
      b.y += (this.fish.y - b.y) * Math.min(1, dt * 9);
    }
  }

  private stepFish(dt: number) {
    const f = this.fish;
    if (!f.on) return;
    const bob = this.bob, v = this.view, u = this.u;
    let tx = bob.x, ty = bob.y + 4 * u, k = 10, d = 4.6;
    f.fade = Math.min(1, f.fade + dt * 0.9);
    f.darts = Math.max(0, f.darts - dt);

    if (f.mode === "circle" && v.phase === "lure") {
      // 루어를 쫓는다 — 관심이 오를수록 바짝, 식으면 멀어진다
      const gap = lerp(120, 22, clamp(v.interest, 0, 1)) * u * this.persp(bob.y) * 1.4;
      f.ang += dt * 1.4;
      tx = bob.x + Math.cos(f.ang) * gap * 0.5;
      ty = bob.y - gap * 0.55 + Math.sin(f.ang * 1.3) * gap * 0.16;
      k = f.darts > 0 ? 34 : 9;
    } else if (f.mode === "circle" && v.phase === "glow") {
      // 집어등 — 무리가 모일수록 불빛 가까이 돌고, 터지면 불빛 한가운데로 파고든다
      const l = this.lamp;
      const surging = !!l?.surge;
      const gap = lerp(130, 30, clamp(l?.school ?? 0, 0, 1)) * u * this.persp(bob.y) * (surging ? 0.25 : 1);
      f.ang += dt * (0.8 + (l?.school ?? 0) * 0.9);
      tx = bob.x + Math.cos(f.ang) * gap;
      ty = bob.y + Math.sin(f.ang) * gap * 0.42 + 6 * u;
      k = surging ? 34 : 8;
    } else if (f.mode === "circle") {
      const prog = clamp((this.t - f.t0) / f.waitS, 0, 1);
      const r = (lerp(92, 26, prog) - (f.darts > 0 ? 18 : 0)) * u * this.persp(bob.y) * 1.4;
      f.ang += dt * (0.9 + prog * 0.9);
      tx = bob.x + Math.cos(f.ang) * r;
      ty = bob.y + Math.sin(f.ang) * r * 0.42 + 6 * u;
      k = f.darts > 0 ? 30 : 8;
    } else if (f.mode === "bite") {
      k = 42;
      d = 8;
    } else if (f.mode === "fight") {
      const home = bob.home.y, hz = this.look().horizon * this.H;
      const dist = clamp(v.dist, 0, 1.3);
      ty = dist <= 1 ? lerp(this.H * 0.86, home, dist) : lerp(home, hz + (home - hz) * 0.35, (dist - 1) / 0.3);
      tx = v.method === "lure"
        ? this.W * (0.5 + clamp(v.fishX, -1, 1) * 0.36)
        : this.W * (0.44 + Math.sin(this.t * 0.9) * 0.13 + Math.sin(this.t * 2.3 + 1) * 0.05) + this.surgeOn * this.surgeDir * this.W * 0.14;
      k = this.surgeOn ? 26 : 12;
      d = 5;
      if (this.t >= this.nextThrash) {
        this.nextThrash = this.t + (this.surgeOn ? 0.1 : 0.3 - v.tension * 0.14);
        this.splash(f.x, f.y, this.surgeOn ? 8 : 3 + Math.round(f.size * 4), 0.42 + f.size * 0.3 + (this.surgeOn ? 0.45 : 0));
      }
    } else if (f.mode === "flee") {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.fade = Math.max(0, f.fade - dt * 1.9);
      f.wag += dt * 34;
      f.h += (Math.atan2(f.vy, f.vx) - f.h) * Math.min(1, dt * 10);
      if (f.fade <= 0) {
        f.on = false;
        f.mode = "none";
      }
      return;
    }

    f.vx += ((tx - f.x) * k - f.vx * d) * dt;
    f.vy += ((ty - f.y) * k - f.vy * d) * dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const speed = Math.hypot(f.vx, f.vy);
    if (speed > 6 * u) {
      let delta = Math.atan2(f.vy, f.vx) - f.h;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      f.h += delta * Math.min(1, dt * 7);
    }
    f.wag += dt * (5 + speed / (6 * u));
    if (f.mode === "fight" && speed > 34 * u && this.rnd() < dt * 18) this.addFoam(f.x, f.y, 10, 1);

    if (this.leap) {
      const l = this.leap;
      if (this.t - l.t0 >= l.dur) {
        this.column(l.x1, l.y1, 26);
        this.ring(l.x1, l.y1, 8, 160, 0.65, 4, "#ffffff");
        this.ring(l.x1, l.y1, 8, 96, 0.85, 2.5, "#ffffff", 0.1);
        this.addFoam(l.x1, l.y1, 26, 7);
        this.shake = Math.max(this.shake, 6 + f.size * 7);
        f.x = l.x1;
        f.y = l.y1;
        f.vx = f.vy = 0;
        this.leap = null;
      }
    }
  }

  private stepParticles(dt: number) {
    const drops = this.drops;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.life -= dt;
      d.vy += d.g * dt;
      if (d.kind === "paper") {
        d.vx *= Math.max(0, 1 - dt * 1.6);
        d.vy *= Math.max(0, 1 - dt * 1.3);
        d.spin += dt * 9;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.kind === "drop" && d.vy > 0 && d.y >= d.floor) {
        if (d.r > 2 * this.u) this.ring(d.x, d.floor, 2, 34, 0.32, 1, "#ffffff");
        d.life = 0;
      }
      if (d.life <= 0) drops.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      if (r.delay > 0) {
        r.delay -= dt;
        continue;
      }
      r.life -= dt;
      r.r += r.vr * dt;
      r.vr *= Math.max(0, 1 - dt * 1.4);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.foam.length - 1; i >= 0; i--) {
      this.foam[i].life -= dt;
      if (this.foam[i].life <= 0) this.foam.splice(i, 1);
    }
  }

  /* ---------- 그리기 ---------- */

  private draw() {
    const c = this.ctx;
    if (!c) return;
    c.clearRect(0, 0, this.W, this.H);
    if (!this.reduced && !this.wx) this.drawAir(c);
    this.drawWater(c);
    this.sky.drawBack(c, this.wxEnv());
    this.drawRings(c);
    this.drawFoam(c);
    this.drawLantern(c);
    this.drawDeep(c);
    this.drawShoal(c);
    this.drawFishShadow(c);
    this.drawBobberUnder(c);
    this.drawRays(c);
    this.drawLine(c);
    this.drawBobber(c);
    this.drawLeap(c);
    this.drawSnap(c);
    this.drawTrail(c);
    this.drawBiteClock(c);
    this.drawBeatRing(c);
    this.drawRod(c);
    this.drawNet(c);
    this.drawSplash(c);
    this.drawDrops(c);
    this.sky.drawFront(c, this.wxEnv());
    this.drawStrain(c);
    this.drawOverlay(c);
  }

  /** 줄이 끊어지기 직전 — 화면 가장자리가 붉게 맥동하고 낚싯대 끝이 떨린다(2026-11-10). 장력 0.8 부터 짙어진다 */
  private drawStrain(c: CanvasRenderingContext2D) {
    const v = this.view;
    if (v.phase !== "fight") return;
    const k = clamp((v.tension - 0.8) / 0.2, 0, 1);
    if (k <= 0) return;
    const pulse = this.reduced ? 0.7 : 0.55 + 0.45 * Math.sin(this.t * (10 + k * 14));
    const g = c.createRadialGradient(this.W / 2, this.H * 0.5, Math.min(this.W, this.H) * 0.38, this.W / 2, this.H * 0.5, Math.max(this.W, this.H) * 0.75);
    g.addColorStop(0, "rgba(255,40,40,0)");
    g.addColorStop(1, alpha("#ff2a3a", 0.5 * k * pulse));
    c.save();
    c.fillStyle = g;
    c.fillRect(0, 0, this.W, this.H);
    c.restore();
    if (!this.reduced && k > 0.5) this.shake = Math.max(this.shake, (k - 0.5) * 5);
  }

  private star4(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    const q = r * 0.2;
    c.beginPath();
    c.moveTo(x, y - r);
    c.quadraticCurveTo(x + q, y - q, x + r, y);
    c.quadraticCurveTo(x + q, y + q, x, y + r);
    c.quadraticCurveTo(x - q, y + q, x - r, y);
    c.quadraticCurveTo(x - q, y - q, x, y - r);
    c.fill();
  }

  private drawAir(c: CanvasRenderingContext2D) {
    const kind = this.look().air;
    c.save();
    if (kind === "star") {
      c.fillStyle = "#ffffff";
      for (const a of this.air) {
        c.globalAlpha = 0.25 + 0.75 * Math.max(0, Math.sin(this.t * 1.6 + a.p)) ** 2;
        this.star4(c, a.x, a.y, 2.4 * a.s);
      }
    } else if (kind === "lantern") {
      c.globalCompositeOperation = "lighter";
      const g = this.grad(c, "lantern", () => {
        const l = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        l.addColorStop(0, "rgba(255,214,140,.95)");
        l.addColorStop(0.35, "rgba(255,160,90,.42)");
        l.addColorStop(1, "rgba(255,120,80,0)");
        return l;
      });
      c.fillStyle = g;
      for (const a of this.air) {
        const r = 7 * a.s * (1 + Math.sin(this.t * 2 + a.p) * 0.12);
        c.save();
        c.translate(a.x, a.y);
        c.scale(r, r);
        c.beginPath();
        c.arc(0, 0, 1, 0, 6.29);
        c.fill();
        c.restore();
      }
    } else if (kind === "mote") {
      c.globalCompositeOperation = "lighter";
      for (const a of this.air) {
        c.globalAlpha = 0.25 + 0.55 * Math.max(0, Math.sin(this.t * 1.3 + a.p));
        const x = a.x + Math.sin(this.t * 0.7 + a.p) * 8 * this.u;
        c.fillStyle = "#fff4b0";
        c.beginPath();
        c.arc(x, a.y, 1.6 * a.s, 0, 6.29);
        c.fill();
      }
    } else if (kind === "petal") {
      for (const a of this.air) {
        const x = a.x + Math.sin(this.t * 0.9 + a.p) * 11 * this.u;
        c.save();
        c.translate(x, a.y);
        c.rotate(this.t * 0.9 + a.p);
        c.scale(1, 0.45 + Math.abs(Math.sin(this.t * 1.7 + a.p)) * 0.55);
        c.fillStyle = this.view.spot === "pond" ? "rgba(255,190,205,.9)" : "rgba(255,240,240,.85)";
        c.beginPath();
        c.ellipse(0, 0, 3.4 * a.s, 2 * a.s, 0, 0, 6.29);
        c.fill();
        c.restore();
      }
    } else {
      c.strokeStyle = "rgba(20,32,52,.72)";
      c.lineWidth = 1.3 * this.u;
      c.lineCap = "round";
      for (const a of this.air) {
        const f = Math.sin(this.t * 7 + a.p) * 2.4 * a.s;
        const w = 5.5 * a.s;
        c.beginPath();
        c.moveTo(a.x - w, a.y - f);
        c.quadraticCurveTo(a.x - w * 0.4, a.y - 1.6 * a.s, a.x, a.y);
        c.quadraticCurveTo(a.x + w * 0.4, a.y - 1.6 * a.s, a.x + w, a.y - f);
        c.stroke();
      }
    }
    c.restore();
  }

  /** 그림은 멈춰 있으니 물결 자국과 반짝임이 물을 움직이게 한다 */
  private drawWater(c: CanvasRenderingContext2D) {
    const glint = this.look().glint;
    c.save();
    c.lineCap = "round";
    for (const s of this.streaks) {
      const p = this.persp(s.y);
      c.strokeStyle = glint;
      c.globalAlpha = 0.09 + 0.1 * Math.max(0, Math.sin(this.t * 0.8 + s.p));
      c.lineWidth = Math.max(0.8, 1.9 * p * this.u);
      const y = s.y + Math.sin(this.t * 0.9 + s.p) * 1.4 * p;
      c.beginPath();
      c.moveTo(s.x - s.w * p, y);
      c.quadraticCurveTo(s.x, y - 1.8 * p, s.x + s.w * p, y);
      c.stroke();
    }
    c.globalCompositeOperation = "lighter";
    c.fillStyle = glint;
    for (const g of this.wx ? [] : this.spec) { // 비 · 눈 오는 날 수면에 햇빛이 반짝이면 어색하다
      const a = Math.max(0, Math.sin(this.t * g.f + g.p)) ** 6;
      if (a < 0.02) continue;
      c.globalAlpha = a * 0.9;
      this.star4(c, g.x, g.y, (2 + g.s * 3.2) * this.persp(g.y) * this.u);
    }
    c.restore();
  }

  private drawRings(c: CanvasRenderingContext2D) {
    c.save();
    for (const r of this.rings) {
      if (r.delay > 0) continue;
      const k = r.life / r.max;
      c.strokeStyle = r.color;
      c.globalAlpha = k * 0.85;
      c.lineWidth = Math.max(0.5, r.lw * (0.35 + k * 0.65));
      c.beginPath();
      c.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, 6.29);
      c.stroke();
    }
    c.restore();
  }

  private drawFoam(c: CanvasRenderingContext2D) {
    c.save();
    c.fillStyle = "#ffffff";
    for (const f of this.foam) {
      const k = f.life / f.max;
      c.globalAlpha = k * 0.55;
      c.beginPath();
      c.ellipse(f.x, f.y, f.r * (1.3 - k * 0.3), f.r * 0.34, 0, 0, 6.29);
      c.fill();
    }
    c.restore();
  }

  private fishPath(c: CanvasRenderingContext2D, L: number, wag: number) {
    const tail = Math.sin(wag) * L * 0.13;
    const mid = Math.sin(wag - 1) * L * 0.035;
    c.beginPath();
    c.moveTo(L * 0.5, 0);
    c.quadraticCurveTo(L * 0.28, -L * 0.2, L * 0.02, -L * 0.2 + mid);
    c.quadraticCurveTo(-L * 0.2, -L * 0.15, -L * 0.33, tail * 0.45 - L * 0.04);
    c.lineTo(-L * 0.56, tail - L * 0.2);
    c.quadraticCurveTo(-L * 0.47, tail, -L * 0.56, tail + L * 0.2);
    c.lineTo(-L * 0.33, tail * 0.45 + L * 0.04);
    c.quadraticCurveTo(-L * 0.2, L * 0.15, L * 0.02, L * 0.2 + mid);
    c.quadraticCurveTo(L * 0.28, L * 0.2, L * 0.5, 0);
    c.closePath();
    c.moveTo(L * 0.14, L * 0.15);
    c.lineTo(-L * 0.04, L * 0.34);
    c.lineTo(-L * 0.08, L * 0.16);
    c.moveTo(L * 0.14, -L * 0.15);
    c.lineTo(-L * 0.04, -L * 0.34);
    c.lineTo(-L * 0.08, -L * 0.16);
  }

  private fishLen(y: number) {
    return (38 + this.fish.size * 96) * this.u * this.persp(y);
  }

  private drawFishShadow(c: CanvasRenderingContext2D) {
    const f = this.fish;
    if (!f.on || this.leap) return;
    // 힘겨루기 땐 몸집을 키우고 밝은 테두리를 둘러 무엇과 싸우는지 보이게(2026-11-10 — 예전엔 작고 검은 얼룩이었다)
    const fighting = f.mode === "fight" || f.mode === "bite";
    // 루어를 쫓는 물고기도 보여야 한다 — 무엇이 따라오는지가 루어의 재미(2026-11-13)
    const chasing = f.mode === "circle" && this.view.phase === "lure";
    // 힘겨루기 땐 원근으로 작아지지 않게 바닥을 둔다 — 낚싯대 가까이 끌려오면 작은 회색 점이 됐다(2026-11-13)
    const L = (fighting ? Math.max(this.fishLen(f.y), (38 + f.size * 96) * this.u * 0.8) * 1.5 : this.fishLen(f.y) * (chasing ? 1.25 : 1));
    c.save();
    // 심해에선 끌어올릴수록 어둠에서 드러난다
    if (this.view.method === "deep" && this.view.phase === "fight") c.globalAlpha = lerp(1, 0.35, clamp(this.view.dist, 0, 1));
    // 귀한 놈은 물 밑에서 빛이 샌다 — 끌어올리기 전의 두근거림
    if (f.grade >= 4 && f.mode !== "flee") {
      const col = FX_GRADE_LIGHT[clamp(f.grade, 0, 7)];
      const r = L * (0.9 + Math.sin(this.t * 3) * 0.1);
      c.save();
      c.globalCompositeOperation = "lighter";
      c.translate(f.x, f.y);
      c.scale(r, r * 0.5);
      c.globalAlpha *= clamp(0.5 * f.fade, 0, 1);
      c.fillStyle = this.glow(c, col);
      c.beginPath();
      c.arc(0, 0, 1, 0, 6.29);
      c.fill();
      c.restore();
    }
    // 주인 — 물 밑의 거대한 그림자 둘레로 검붉은 기운이 맴돈다(화날수록 짙고 빠르게)
    if (this.bossOn && f.mode !== "flee") {
      const k = 0.35 + this.bossRage * 0.25 + (this.t - this.rageAt < 1.2 ? (1 - (this.t - this.rageAt) / 1.2) * 0.6 : 0);
      const r = L * (1.25 + Math.sin(this.t * (2.4 + this.bossRage * 1.6)) * 0.12);
      c.save();
      c.translate(f.x, f.y);
      c.scale(r, r * 0.5);
      c.globalAlpha *= clamp(k * f.fade, 0, 1);
      const g = this.grad(c, "boss-aura", () => {
        const gg = c.createRadialGradient(0, 0, 0.35, 0, 0, 1);
        gg.addColorStop(0, "rgba(120,0,20,0.55)");
        gg.addColorStop(0.7, "rgba(255,60,60,0.22)");
        gg.addColorStop(1, "rgba(255,60,60,0)");
        return gg;
      });
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 1, 0, 6.29);
      c.fill();
      c.restore();
    }
    // 물결 자국 — 빠르게 헤엄칠수록 길고 짙다(수면에 뜬 흰 V)
    const sp = Math.hypot(f.vx, f.vy) / this.u;
    if (sp > 40 && f.mode !== "flee") {
      const k = clamp((sp - 40) / 220, 0, 1);
      const back = f.h + Math.PI;
      c.save();
      c.translate(f.x, f.y);
      c.scale(1, 0.56);
      c.strokeStyle = "#ffffff";
      c.lineCap = "round";
      for (const side of [-1, 1]) {
        c.globalAlpha = 0.32 * k * f.fade;
        c.lineWidth = (1.4 + k * 1.6) * this.u;
        const a1 = back + side * 0.42;
        const len = L * (1.4 + k * 1.6);
        c.beginPath();
        c.moveTo(Math.cos(f.h) * L * 0.45, Math.sin(f.h) * L * 0.45);
        c.quadraticCurveTo(Math.cos(back + side * 0.2) * len * 0.5, Math.sin(back + side * 0.2) * len * 0.5, Math.cos(a1) * len, Math.sin(a1) * len);
        c.stroke();
      }
      c.restore();
    }
    c.translate(f.x, f.y);
    c.scale(1, 0.56);
    c.rotate(f.h);
    const dark = f.mode === "bite" || f.mode === "fight" ? 0.62 : 0.46;
    const sh = this.shapeArt;
    if (sh) {
      // 그림은 둘레에 10% 여백 — 몸길이 L 이 그림 폭의 80%. 꼬리 흔들림은 살짝 눌렀다 폈다로
      const W = L * 1.25, wob = 1 + Math.sin(f.wag) * 0.04;
      // 머리가 왼쪽을 볼 땐 뒤집어 배가 아래로
      const flipY = Math.cos(f.h) < 0 ? -1 : 1;
      c.scale(wob, flipY);
      c.globalAlpha = dark * 0.34 * f.fade;
      c.drawImage(sh.dark, -W * 0.57, -W * 0.57, W * 1.14, W * 1.14);
      if (fighting || chasing) {
        c.globalAlpha = (fighting ? 0.5 : 0.36) * f.fade;
        c.drawImage(sh.rim, -W * 0.52, -W * 0.52, W * 1.04, W * 1.04);
      }
      c.globalAlpha = dark * f.fade;
      c.drawImage(sh.dark, -W / 2, -W / 2, W, W);
      c.restore();
      return;
    }
    c.fillStyle = "#001226";
    c.globalAlpha = dark * 0.34 * f.fade;
    c.save();
    c.scale(1.14, 1.2);
    this.fishPath(c, L, f.wag);
    c.fill();
    c.restore();
    c.globalAlpha = dark * f.fade;
    this.fishPath(c, L, f.wag);
    c.fill();
    if (fighting) {
      // 물속에서 비치는 몸 윤곽 — 등급 빛을 살짝
      c.globalAlpha = 0.5 * f.fade;
      c.strokeStyle = alpha(FX_GRADE_LIGHT[clamp(f.grade, 0, 7)], 0.9);
      c.lineWidth = 1.4 * this.u;
      this.fishPath(c, L, f.wag);
      c.stroke();
    }
    c.restore();
  }

  private drawRays(c: CanvasRenderingContext2D) {
    const a = this.rays.a;
    if (a < 0.01) return;
    const cx = this.W * 0.5, cy = this.H * 0.25, R = this.W * 0.95;
    c.save();
    c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
    g.addColorStop(0, alpha(this.rays.color, a * 0.85));
    g.addColorStop(0.55, alpha(this.rays.color, a * 0.26));
    g.addColorStop(1, alpha(this.rays.color, 0));
    c.fillStyle = g;
    const spin = this.reduced ? 0 : this.t * 0.32;
    c.beginPath();
    for (let i = 0; i < 12; i++) {
      const m = spin + (i * Math.PI) / 6;
      const w = 0.085 + (i % 2) * 0.055;
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(m - w) * R, cy + Math.sin(m - w) * R);
      c.lineTo(cx + Math.cos(m + w) * R, cy + Math.sin(m + w) * R);
      c.closePath();
    }
    c.fill();
    const core = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.42);
    core.addColorStop(0, alpha("#ffffff", a * 0.75));
    core.addColorStop(1, alpha(this.rays.color, 0));
    c.fillStyle = core;
    c.beginPath();
    c.arc(cx, cy, R * 0.42, 0, 6.29);
    c.fill();
    c.restore();
  }

  private lineEnd() {
    const b = this.bob;
    if (this.view.method === "scoop") return { x: 0, y: 0, on: false }; // 뜰채엔 줄이 없다
    if (!b.on && !this.fly) {
      return this.view.phase === "ready" || this.view.phase === "charge" ? { x: this.hang.x, y: this.hang.y - 9 * this.u, on: true } : { x: 0, y: 0, on: false };
    }
    const s = this.persp(b.y) * this.u;
    // 심해엔 찌가 없다 — 줄이 수면에 꽂혀 곧장 물속으로 내려간다
    if (this.view.method === "deep" && !this.fly) return { x: b.x, y: b.y, on: true };
    return { x: b.x, y: b.y - (10 - b.sink * 8) * s, on: true };
  }

  /** 심해 — 찌 대신 추(2026-11-11). 수면엔 줄이 꽂힌 자리의 물결, 물속으론 깊이 내려가며 옅어지는 줄과 미끼의 빛.
   *  입질(dip · sink)이 오면 줄이 떨고 꽂힌 자리가 번쩍인다 — 찌가 떠 있는 찌낚시와 다르게 보여야 한다 */
  private drawSinker(c: CanvasRenderingContext2D) {
    const v = this.view, b = this.bob, u = this.u;
    // 추 — 예전보다 1.6배 크게, 납빛 그라디언트(단위 공간에서 한 번) · 위에 놋쇠 고리 · 얇은 테두리(2026-11-13)
    const weight = (x: number, y: number, s0: number) => {
      const s = s0 * 1.6;
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = this.grad(c, "sinker", () => {
        const g = c.createLinearGradient(-4, -6, 4, 7);
        g.addColorStop(0, "#94a3b8");
        g.addColorStop(0.5, "#475569");
        g.addColorStop(1, "#1e293b");
        return g;
      });
      c.strokeStyle = "rgba(2,12,34,.85)";
      c.lineWidth = Math.max(0.6, 0.6 * u) / s;
      c.beginPath();
      c.moveTo(0, -6);
      c.quadraticCurveTo(5, 2, 0, 7);
      c.quadraticCurveTo(-5, 2, 0, -6);
      c.fill();
      c.stroke();
      c.fillStyle = "rgba(255,255,255,.5)";
      c.beginPath();
      c.ellipse(-1.4, 0, 1.0, 2.4, 0, 0, 6.29);
      c.fill();
      c.strokeStyle = "#d4a843";
      c.lineWidth = 0.7;
      c.beginPath();
      c.arc(0, -7.4, 1.6, 0, 6.29);
      c.stroke();
      c.restore();
    };
    if (!b.on && !this.fly) {
      if (v.phase === "ready" || v.phase === "charge") {
        weight(this.hang.x, this.hang.y + 2 * u, 1.5 * u);
        this.drawBait(c, this.hang.x, this.hang.y + 14 * u);
      }
      return;
    }
    if (this.fly) {
      const k = clamp((this.t - this.fly.t0) / this.fly.dur, 0, 1);
      weight(b.x, b.y, lerp(1.1, this.persp(this.fly.y1), k) * u);
      return;
    }
    const s = this.persp(b.y) * u;
    const pull = clamp(b.dip + b.sink * 0.6, 0, 1.4);
    // 물속으로 내려가는 줄 — 아래로 갈수록 옅고, 입질이면 떤다
    const depth = (95 + pull * 35) * s;
    const shake = this.reduced ? 0 : Math.sin(this.t * 48) * pull * 3 * s;
    c.save();
    c.lineCap = "round";
    // 줄의 옅어지는 그라디언트 — 길이를 4px 단위로 묶어 캐시한다(예전엔 프레임마다 새로 만들었다). 꽂힌 자리를 원점으로 옮겨 그린다
    const dq = Math.max(4, Math.round(depth / 4) * 4);
    c.translate(b.x, b.y);
    c.strokeStyle = this.grad(c, `sinkline:${dq}`, () => {
      const g = c.createLinearGradient(0, 0, 0, dq);
      g.addColorStop(0, "rgba(255,255,255,.95)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      return g;
    });
    c.lineWidth = Math.max(1, 1.6 * s);
    const line = () => {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(shake + Math.sin(this.t * 0.8) * 4 * s, depth * 0.5, Math.sin(this.t * 0.6) * 6 * s, depth);
    };
    line();
    c.stroke();
    // 릴을 돌리는 만큼 줄 위의 빛 점이 수면 쪽으로 올라온다 — 멈추면 멈춘다(손잡이 각에서 바로 뽑는다)
    if (v.phase === "fight" && v.spin > 0.05 && !this.reduced) {
      line();
      c.setLineDash([2.5 * s, 11 * s]);
      c.lineDashOffset = this.reelAng * 4 * s;
      c.lineWidth = Math.max(1.2, 2 * s);
      c.stroke();
      c.setLineDash([]);
    }
    // 저 아래 미끼의 빛 — 깊이 내려가 희미하게. 가운데 작은 밝은 심지(예전엔 가운데가 없는 뿌연 덩어리였다)
    const gy = depth * 0.92, gx = Math.sin(this.t * 0.6) * 6 * s, gl = (0.18 + pull * 0.35) * (0.8 + Math.sin(this.t * 3) * 0.2);
    c.globalCompositeOperation = "lighter";
    c.translate(gx, gy);
    c.save();
    c.fillStyle = this.glow(c, "#9be7ff");
    c.globalAlpha = clamp(gl, 0, 1);
    c.scale(14 * s, 14 * s);
    c.beginPath();
    c.arc(0, 0, 1, 0, 6.29);
    c.fill();
    c.restore();
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = clamp(0.45 + gl, 0, 1);
    c.fillStyle = this.grad(c, "deepcore", () => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.55, "#e0f2fe");
      g.addColorStop(1, "rgba(224,242,254,0)");
      return g;
    });
    c.scale(2.5 * s, 2.5 * s);
    c.beginPath();
    c.arc(0, 0, 1, 0, 6.29);
    c.fill();
    c.restore();
    // 꽂힌 자리의 물결 — 천천히 퍼지는 고리 둘, 입질이면 빠르고 밝게
    c.save();
    for (let i = 0; i < 2; i++) {
      const ph = ((this.t * (0.55 + pull * 1.4)) + i * 0.5) % 1;
      c.globalAlpha = (1 - ph) * (0.45 + pull * 0.4);
      c.strokeStyle = "#ffffff";
      c.lineWidth = Math.max(0.7, 1.1 * s);
      c.beginPath();
      c.ellipse(b.x, b.y, (4 + ph * 16) * s, (1.4 + ph * 5) * s, 0, 0, 6.29);
      c.stroke();
    }
    c.restore();
  }

  private drawLine(c: CanvasRenderingContext2D) {
    const end = this.lineEnd();
    if (!end.on) return;
    const v = this.view, tip = this.rodTip(), u = this.u;
    const fight = v.phase === "fight";
    const taut = fight ? clamp(v.tension, 0, 1) : v.phase === "bite" ? 0.75 : 0.12;
    const sag = (1 - taut) ** 1.5 * Math.hypot(end.x - tip.x, end.y - tip.y) * 0.3;
    const amp = taut > 0.55 ? (taut - 0.55) * 7 * u : 0;
    const pts: { x: number; y: number }[] = [];
    const N = 28;
    // 팽팽할 때의 떨림은 줄에 수직으로, 매끈한 현의 떨림(기본 · 2배음) — 예전 짧은 물결(k*30)은 22점으로 그려져 지그재그로 보였다(2026-11-11)
    const ll = Math.hypot(end.x - tip.x, end.y - tip.y) || 1, nx = -(end.y - tip.y) / ll, ny = (end.x - tip.x) / ll;
    const vib1 = this.reduced ? 0 : Math.sin(this.t * 62), vib2 = this.reduced ? 0 : Math.sin(this.t * 97 + 1.3);
    for (let i = 0; i <= N; i++) {
      const k = i / N;
      const w = Math.sin(k * Math.PI);
      const off = amp * 0.55 * (w * vib1 + Math.sin(k * Math.PI * 2) * 0.45 * vib2);
      pts.push({
        x: lerp(tip.x, end.x, k) + nx * off,
        y: lerp(tip.y, end.y, k) + sag * w * (fight || v.phase === "bite" ? 1 : 0.9) + ny * off,
      });
    }
    const path = () => {
      c.beginPath();
      pts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
    };
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    path();
    c.strokeStyle = "rgba(0,18,38,.32)";
    c.lineWidth = 2.6 * u;
    c.stroke();
    const hot = clamp((taut - 0.72) / 0.24, 0, 1);
    const pulse = hot > 0 ? 0.5 + 0.5 * Math.sin(this.t * 30) : 0;
    path();
    // 고른 줄 색에서 빨강으로 — 팽팽하면 붉어지는 경고는 어떤 줄 색이든 같다(그래서 상점에 붉은 줄이 없다)
    c.strokeStyle = mix(this.skin.line, "#ff3b4e", hot * (0.55 + pulse * 0.45));
    c.lineWidth = (1.15 + hot * 0.9) * u;
    c.stroke();
    // 감을 때 빛 점이 낚싯대 쪽으로 달려간다 — 지금 줄이 들어오고 있다는 표시
    if (fight && v.holding && !this.reduced) {
      path();
      c.setLineDash([2.5 * u, 13 * u]);
      c.lineDashOffset = this.t * 150 * u;
      c.strokeStyle = "rgba(255,255,255,.95)";
      c.lineWidth = 2 * u;
      c.stroke();
    }
    c.restore();
  }

  /** 물속에 잠긴 찌 몸통 — 위쪽과 따로 그려야 수면에 떠 있는 것처럼 보인다 */
  private drawBobberUnder(c: CanvasRenderingContext2D) {
    const b = this.bob;
    if (!b.on || this.fly || this.view.method === "deep") return;
    const s = this.persp(b.y) * this.u;
    const dip = b.dip * 7 * s;
    const y = b.y + Math.sin(this.t * 2.1) * 1.3 * s + dip + b.sink * 13 * s;
    c.save();
    c.globalAlpha = 0.34;
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.ellipse(b.x, Math.max(y, b.y + 1), 4.8 * s, 5.5 * s, 0, 0, 6.29);
    c.fill();
    c.restore();
    c.save();
    c.strokeStyle = "rgba(255,255,255,.75)";
    c.lineWidth = Math.max(0.7, 1.2 * s);
    c.beginPath();
    c.ellipse(b.x, b.y + 1, (8.5 + Math.sin(this.t * 2.1) * 0.8) * s, 2.6 * s, 0, 0, 6.29);
    c.stroke();
    c.restore();
  }

  /** 찌 — 모양은 paintBobber 한 곳(상점 미리보기와 같다). 고른 찌는 setLook 으로 받는다 */
  private bobberBody(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    paintBobber(c, this.skin.bobber, x, y, s, (key, make) => this.grad(c, key, make));
  }

  /** 루어 — 작은 물고기 모양 + 잠수판(립) + 세발 바늘. 튈 때마다 몸이 기운다.
   *  2026-11-13 — 예전엔 세로로 청록 → 흰 → 주황 사탕 줄무늬에 립이 없고 바늘이 작았다. 이제 등은 짙은 청록, 배는 흰빛,
   *  옆줄 하나가 반짝이고, 코에 반투명 잠수판, 배 밑에 고리 + 세발 바늘. 단위 공간(scale(s))에 그려 그라디언트는 한 번만 만든다 */
  private lureBody(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.save();
    c.translate(x, y);
    c.rotate(-0.25 + this.lureHop * -0.55 + Math.sin(this.t * 7) * 0.08);
    c.scale(s, s);
    const px = 1 / Math.max(0.001, s); // 화면 1px
    c.lineCap = "round";
    c.lineJoin = "round";
    // 세발 바늘 · 고리 — 몸 뒤에 먼저(고리가 배에 걸린 것처럼)
    const hx = 0.5, hy = 9.6;
    const hook = (w: number, col: string) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(hx, 3.2); // 배의 고리눈
      c.lineTo(hx, 5.2);
      c.moveTo(hx + 1.2, 6.4);
      c.arc(hx, 6.4, 1.2, 0, 6.29);
      c.moveTo(hx, 7.6);
      c.lineTo(hx, hy);
      for (const k of [-1, 0, 1]) {
        const th = Math.PI / 2 + k * 0.75, dx = Math.cos(th), dy = Math.sin(th);
        const ex = hx + dx * 2.4, ey = hy + dy * 2.4;
        const cx = ex - dy * 1.05, cy = ey + dx * 1.05; // 진행 방향의 왼쪽으로 굽는다
        c.moveTo(hx, hy);
        c.lineTo(ex, ey);
        c.arc(cx, cy, 1.05, th - Math.PI / 2, th + Math.PI / 2 + 0.35);
        // 미늘 — 바늘 끝에서 바깥으로 짧게
        const ta = th + Math.PI / 2 + 0.35, tx = cx + Math.cos(ta) * 1.05, ty = cy + Math.sin(ta) * 1.05;
        c.moveTo(tx, ty);
        c.lineTo(tx + Math.cos(ta - 2.2) * 0.8, ty + Math.sin(ta - 2.2) * 0.8);
      }
      c.stroke();
    };
    hook(Math.max(1.1, 1.6 * px), "rgba(15,23,42,.6)");
    hook(Math.max(0.5, 0.8 * px), "#cbd5e1");
    // 잠수판(립) — 코 아래로 비스듬히, 반투명
    c.fillStyle = "rgba(186,230,253,.45)";
    c.strokeStyle = "rgba(14,116,144,.75)";
    c.lineWidth = Math.max(0.4, 0.8 * px);
    c.beginPath();
    c.moveTo(10.2, 1.2);
    c.lineTo(15.2, 4.6);
    c.quadraticCurveTo(14.6, 6.4, 13, 6.1);
    c.lineTo(8.6, 2.6);
    c.closePath();
    c.fill();
    c.stroke();
    // 몸 — 등 짙은 청록 → 밝은 청록 / 배 흰빛
    c.fillStyle = this.grad(c, "lure:v2", () => {
      const g = c.createLinearGradient(0, -5, 0, 5);
      g.addColorStop(0, "#0e7490");
      g.addColorStop(0.42, "#22d3ee");
      g.addColorStop(0.56, "#f8fafc");
      g.addColorStop(1, "#e2e8f0");
      return g;
    });
    c.strokeStyle = "rgba(2,16,28,.7)";
    c.lineWidth = Math.max(0.7 * px, 0.12);
    c.beginPath();
    c.moveTo(11, 0);
    c.quadraticCurveTo(3, -6, -6, -2);
    c.lineTo(-11, -5);
    c.lineTo(-10, 5);
    c.lineTo(-6, 2);
    c.quadraticCurveTo(3, 6, 11, 0);
    c.fill();
    c.stroke();
    // 옆줄 — 가는 한 줄이 반짝인다(움직임 줄이기면 고정)
    const sh = this.reduced ? 0.6 : 0.55 + Math.sin(this.t * 9) * 0.35;
    c.strokeStyle = `rgba(255,255,255,${sh.toFixed(2)})`;
    c.lineWidth = Math.max(0.5 * px, 0.6);
    c.beginPath();
    c.moveTo(-5.5, 0.2);
    c.quadraticCurveTo(1.5, -0.9, 8.4, -0.2);
    c.stroke();
    c.strokeStyle = "rgba(14,116,144,.55)";
    c.lineWidth = Math.max(0.4 * px, 0.35);
    c.beginPath();
    c.moveTo(-5.5, 1.1);
    c.quadraticCurveTo(1.5, 0.1, 8.4, 0.6);
    c.stroke();
    // 눈
    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.arc(6, -1, 2, 0, 6.29);
    c.fill();
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(6.3, -1, 1.2, 0, 6.29);
    c.fill();
    c.restore();
  }

  private drawBobber(c: CanvasRenderingContext2D) {
    const v = this.view, b = this.bob;
    if (v.method === "scoop") return;
    if (v.method === "deep") { this.drawSinker(c); return; }
    if (v.method === "lure") {
      if (!b.on && !this.fly) {
        if (v.phase === "ready" || v.phase === "charge") {
          this.lureBody(c, this.hang.x, this.hang.y + 6 * this.u, 1.1 * this.u);
          this.drawBait(c, this.hang.x, this.hang.y + 20 * this.u);
        }
        return;
      }
      // 루어는 크게(예전 1.15배 — 고리 안의 작은 점이었다) · 튈 때마다 물 위로 반짝인다(2026-11-13)
      const s = (this.fly ? 0.9 : Math.max(0.7, this.persp(b.y))) * this.u * 1.7;
      if (!this.fly) {
        c.save();
        c.globalAlpha = 0.35;
        c.fillStyle = "#001226";
        c.beginPath();
        c.ellipse(b.x, b.y + 2 * s, 10 * s, 2.6 * s, 0, 0, 6.29);
        c.fill();
        c.restore();
      }
      this.lureBody(c, b.x, b.y - (this.lureHop * 12 + 2) * s, s);
      return;
    }
    if (!b.on && !this.fly) {
      if (v.phase === "ready" || v.phase === "charge") {
        this.bobberBody(c, this.hang.x, this.hang.y + 8 * this.u, 0.95 * this.u);
        this.drawBait(c, this.hang.x, this.hang.y + 24 * this.u);
      }
      return;
    }
    if (this.fly) {
      const f = this.fly, p = clamp((this.t - f.t0) / f.dur, 0, 1), s = lerp(0.95, this.persp(f.y1), p) * this.u;
      c.save();
      c.translate(b.x, b.y + 8 * this.u);
      c.rotate(this.flyTilt(p));
      this.bobberBody(c, 0, 0, s);
      c.restore();
      // 감아 찬 회전 — 찌 둘레를 도는 빛 두 줄기(찌는 줄에 매달려 있어 통째로 돌리지 않는다)
      if (f.kick >= 0.45 && p < 0.97) {
        const a0 = this.reduced ? 0 : this.t * 17 * (f.curve > 0 ? 1 : -1), r = 13 * s;
        c.save();
        c.lineCap = "round";
        c.strokeStyle = "#fde68a";
        c.lineWidth = 1.6 * s;
        c.globalAlpha = 0.35 + 0.45 * f.kick;
        for (const off of [0, Math.PI]) {
          c.beginPath();
          c.ellipse(b.x, b.y + 5 * this.u, r, r * 0.55, 0, a0 + off, a0 + off + 1.4);
          c.stroke();
        }
        c.restore();
      }
      return;
    }
    const s = this.persp(b.y) * this.u;
    const dip = b.dip * 7 * s;
    const y = b.y + Math.sin(this.t * 2.1) * 1.3 * s + dip + b.sink * 13 * s;
    if (y - 18 * s > b.y) return; // 다 잠겼다
    c.save();
    c.beginPath();
    c.rect(b.x - 30 * s, b.y - 60 * s, 60 * s, 60 * s + 1); // 수면 위만
    c.clip();
    this.bobberBody(c, b.x, y, s);
    c.restore();
  }

  private drawLeap(c: CanvasRenderingContext2D) {
    const l = this.leap;
    if (!l) return;
    const p = clamp((this.t - l.t0) / l.dur, 0, 1);
    const x = lerp(l.x0, l.x1, p);
    const y = lerp(l.y0, l.y1, p) - Math.sin(p * Math.PI) * l.h;
    const px = Math.cos(p * Math.PI);
    const dirX = l.x1 >= l.x0 ? 1 : -1;
    const ang = Math.atan2(-px * l.h * 3, (l.x1 - l.x0) || 1);
    const L = this.fishLen(l.y0) * 1.12;
    const glowCol = FX_GRADE_LIGHT[clamp(this.fish.grade, 0, 7)];
    // 잔상 — 지나온 자리에 옅게 두 장
    if (!this.reduced) {
      for (let g = 2; g >= 1; g--) {
        const q = clamp(p - g * 0.045, 0, 1);
        const gx = lerp(l.x0, l.x1, q);
        const gy = lerp(l.y0, l.y1, q) - Math.sin(q * Math.PI) * l.h;
        const gang = Math.atan2(-Math.cos(q * Math.PI) * l.h * 3, (l.x1 - l.x0) || 1);
        c.save();
        c.translate(gx, gy);
        c.rotate(gang);
        if (dirX < 0) c.scale(1, -1);
        c.globalAlpha = 0.16 / g;
        c.fillStyle = glowCol;
        this.fishPath(c, L, this.t * 26 - g);
        c.fill();
        c.restore();
      }
    }
    // 물을 박차고 오를 때 몸이 늘어나고, 떨어질 때 움츠린다
    const stretch = 1 + Math.cos(p * Math.PI) * 0.08;
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    if (dirX < 0) c.scale(1, -1);
    c.scale(stretch, 1 / stretch);
    const body = c.createLinearGradient(0, -L * 0.3, 0, L * 0.3);
    body.addColorStop(0, "#0b2440");
    body.addColorStop(0.55, mix("#163a5e", glowCol, 0.35));
    body.addColorStop(1, mix("#d8ecff", glowCol, 0.4));
    c.fillStyle = body;
    this.fishPath(c, L, this.t * 26);
    c.fill();
    c.strokeStyle = "rgba(255,255,255,.75)";
    c.lineWidth = 1.2 * this.u;
    this.fishPath(c, L, this.t * 26);
    c.stroke();
    // 등 쪽 반짝임 — 물기 어린 비늘
    c.globalCompositeOperation = "lighter";
    c.strokeStyle = alpha("#ffffff", 0.55);
    c.lineWidth = 2 * this.u;
    c.beginPath();
    c.moveTo(-L * 0.25, -L * 0.13);
    c.quadraticCurveTo(L * 0.05, -L * 0.2, L * 0.3, -L * 0.1);
    c.stroke();
    c.restore();
    // 몸에서 떨어지는 물방울
    if (this.rnd() < 0.55) {
      const u = this.u;
      const life = 0.4 + this.rnd() * 0.3;
      this.pushDrop({ x: x - dirX * L * 0.2 + (this.rnd() - 0.5) * L * 0.5, y, vx: (this.rnd() - 0.5) * 50 * u, vy: 10 * u, g: 620 * u, life, max: life, r: (0.8 + this.rnd() * 2) * u, floor: l.y0, color: "#ffffff", kind: "drop", spin: 0 });
    }
  }

  private drawSnap(c: CanvasRenderingContext2D) {
    const s = this.snap;
    if (!s) return;
    const p = (this.t - s.t0) / 0.75;
    if (p >= 1) {
      this.snap = null;
      return;
    }
    const tip = this.rodTip();
    const u = this.u;
    c.save();
    c.lineCap = "round";
    // 끊어진 윗줄이 낚싯대 쪽으로 말려 들어간다
    c.strokeStyle = mix("#ff3b4e", this.skin.line, p);
    c.globalAlpha = 1 - p * 0.5;
    c.lineWidth = 1.5 * u;
    c.beginPath();
    const len = lerp(1, 0.2, Math.min(1, p * 2.4));
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const x = lerp(tip.x, s.x1, k * len * 0.55) + Math.sin(k * 15 - p * 10) * 20 * k * p * 2.2 * u;
      const y = lerp(tip.y, s.y1, k * len * 0.55) + Math.cos(k * 13 - p * 11) * 16 * k * p * 2.2 * u + p * p * 70 * k * u;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    // 아랫줄은 찌와 함께 물로 떨어진다
    c.globalAlpha = 1 - p;
    c.beginPath();
    c.moveTo(s.x1, s.y1);
    for (let i = 1; i <= 12; i++) {
      const k = i / 12;
      c.lineTo(s.x1 + (tip.x - s.x1) * k * 0.32 * (1 - p) + Math.sin(k * 9 + p * 8) * 8 * u, s.y1 + (tip.y - s.y1) * k * 0.32 * (1 - p) + p * 40 * u * (1 - k));
    }
    c.stroke();
    c.restore();
  }

  /** 챔질 타이밍 — 찌를 조이며 줄어드는 고리. 초록일 때 누르면 '정확한 챔질' */
  private drawBiteClock(c: CanvasRenderingContext2D) {
    const k = this.biteClock;
    if (!k || !this.bob.on) return;
    const p = clamp((this.t - k.t0) / k.dur, 0, 1);
    const s = this.persp(this.bob.y) * this.u;
    const R = lerp(70, 13, p) * Math.max(s, 0.5 * this.u);
    const color = p <= 0.45 ? "#4ade80" : p < 0.75 ? "#fde047" : "#fb7185";
    c.save();
    c.strokeStyle = "rgba(0,18,38,.45)";
    c.lineWidth = 6 * this.u;
    c.beginPath();
    c.ellipse(this.bob.x, this.bob.y, R, R * 0.62, 0, 0, 6.29);
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 3.4 * this.u;
    c.stroke();
    c.restore();
  }

  /** 산 낚싯대의 그림을 띠로 잘라 곡선을 따라 붙인다 — 그림이 보이면서 휜다. 위쪽만 휘므로 릴은 찌그러지지 않는다. */
  private drawRodArt(c: CanvasRenderingContext2D, sp: RodSprite, at: (k: number) => { x: number; y: number }, L: number) {
    const N = 28;
    const scale = L / (sp.h - 24);
    const dw = sp.w * scale;
    for (let i = 0; i < N; i++) {
      const k0 = i / N, k1 = (i + 1) / N;
      const p0 = at(k0), p1 = at(k1);
      const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const sy = (1 - k1) * (sp.h - 24) + 12;
      const sh = (k1 - k0) * (sp.h - 24);
      c.save();
      c.translate(p0.x, p0.y);
      c.rotate(Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI / 2);
      c.drawImage(sp.src, 0, sy, sp.w, sh + 0.8, -dw / 2, -seg - 0.6, dw, seg + 1.2);
      c.restore();
    }
    // 릴이 도는 게 보이게 — 그림의 릴 위에 진짜 크랭크(원판 · 팔 · 손잡이)가 돈다(2026-11-13 — 예전엔 더하기 섞기 흰 줄 두 개라 프로펠러 깨짐처럼 보였다)
    if (this.crankA > 0.01) {
      const r = at(sp.reelK);
      // 그림의 가로(reelX)는 낚싯대 축에 수직이다 — 휘거나 기울면 화면 x 로만 옮겨서는 릴에서 벗어난다
      const q = at(Math.min(1, sp.reelK + 0.02)), th = Math.atan2(q.y - r.y, q.x - r.x);
      const off = sp.reelX * scale;
      const look = FX_RODS[this.view.rod] ?? FX_RODS.rod_bamboo;
      c.save();
      c.globalAlpha *= this.crankA;
      this.drawCrank(c, r.x - Math.sin(th) * off, r.y + Math.cos(th) * off, 15 * this.u, look.reel);
      c.restore();
    }
  }

  /** 릴 크랭크 — 낚싯대 릴 색에서 뽑은 어두운 원판(캐시한 단위 그라디언트) · 진한 팔 · 크림색 손잡이. 빨리 돌면 손잡이 뒤로 흐린 호.
   *  보통 섞기(lighter 없음) — 밝은 물 위에서도 하얗게 타지 않는다 */
  private drawCrank(c: CanvasRenderingContext2D, x: number, y: number, R: number, reel: string) {
    const u = this.u, a = this.reelAng, dark = mix(reel, "#000000", 0.55);
    const kx = x + Math.cos(a) * R * 1.25, ky = y + Math.sin(a) * R * 1.25;
    const spoolImg = this.fxImg("fx_reel_spool");
    const knobImg = this.fxImg("fx_reel_knob");
    c.save();
    c.translate(x, y);
    if (spoolImg) {
      c.rotate(a);
      const d = R * 1.45;
      c.drawImage(spoolImg, -d * 0.5, -d * 0.5, d, d);
    } else {
      c.scale(R * 0.55, R * 0.55);
      c.fillStyle = this.grad(c, `crank:${reel}`, () => {
        const g = c.createRadialGradient(-0.35, -0.35, 0, 0, 0, 1);
        g.addColorStop(0, mix(reel, "#ffffff", 0.2));
        g.addColorStop(0.65, mix(reel, "#000000", 0.38));
        g.addColorStop(1, mix(reel, "#000000", 0.62));
        return g;
      });
      c.beginPath();
      c.arc(0, 0, 1, 0, 6.29);
      c.fill();
    }
    c.restore();
    // 원판 테 — 어두운 물 위에서도 쇠붙이 가장자리가 보이게
    if (!spoolImg) {
      c.save();
      c.strokeStyle = "rgba(255,255,255,.35)";
      c.lineWidth = Math.max(0.6, 0.9 * u);
      c.beginPath();
      c.arc(x, y, R * 0.55, 0, 6.29);
      c.stroke();
      c.restore();
    }
    if (Math.abs(this.reelVel) > 9 && !this.reduced) {
      // 손잡이가 지나온 자리 — 흐린 호 한 줄(1.2 rad), 끝으로 갈수록 옅게 세 토막
      const dir = this.reelVel > 0 ? -1 : 1;
      c.save();
      c.strokeStyle = "#f4efe4";
      c.lineWidth = 3 * u;
      c.lineCap = "round";
      for (let k = 0; k < 3; k++) {
        c.globalAlpha *= k === 0 ? 0.25 : 0.62;
        const a0 = a + dir * 0.4 * k, a1 = a + dir * 0.4 * (k + 1);
        c.beginPath();
        c.arc(x, y, R * 1.25, Math.min(a0, a1), Math.max(a0, a1));
        c.stroke();
      }
      c.restore();
    }
    c.save();
    c.lineCap = "round";
    c.strokeStyle = dark;
    c.lineWidth = 2.6 * u;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(kx, ky);
    c.stroke();
    // 팔의 밝은 금속 모서리 — 진한 팔이 어두운 물에 묻히지 않게(두 톤)
    c.strokeStyle = "rgba(255,255,255,.58)";
    c.lineWidth = Math.max(0.6, 0.95 * u);
    c.beginPath();
    c.moveTo(x - Math.sin(a) * 0.65 * u, y + Math.cos(a) * 0.65 * u);
    c.lineTo(kx - Math.sin(a) * 0.65 * u, ky + Math.cos(a) * 0.65 * u);
    c.stroke();
    if (knobImg) {
      const kd = 7.4 * u;
      c.drawImage(knobImg, kx - kd * 0.5, ky - kd * 0.5, kd, kd);
    } else {
      c.fillStyle = "#f4efe4";
      c.strokeStyle = "rgba(15,23,42,.55)";
      c.lineWidth = Math.max(0.6, 0.8 * u);
      c.beginPath();
      c.arc(kx, ky, 3 * u, 0, 6.29);
      c.fill();
      c.stroke();
    }
    c.fillStyle = mix(reel, "#ffffff", 0.6);
    c.beginPath();
    c.arc(x, y, 1.8 * u, 0, 6.29);
    c.fill();
    c.restore();
  }

  private drawRod(c: CanvasRenderingContext2D) {
    const ph = this.view.phase, hide = ph === "landed" || ph === "scoop" || ph === "result";
    const dt = clamp(this.t - this.rodShowAt, 0, 0.1);
    this.rodShowAt = this.t;
    this.rodShow = this.reduced ? (hide ? 0 : 1) : clamp(this.rodShow + (hide ? -dt * 4 : dt * 5), 0, 1);
    if (this.rodShow <= 0.01) return;
    if (this.rodShow < 1) {
      c.save();
      c.globalAlpha *= this.rodShow;
      c.translate(0, (1 - this.rodShow) * 40 * this.u);
      this.drawRodInner(c);
      c.restore();
      return;
    }
    this.drawRodInner(c);
  }
  private drawRodInner(c: CanvasRenderingContext2D) {
    const base = FX_RODS[this.view.rod] ?? FX_RODS.rod_bamboo, tint = this.skin.rodTint;
    // 그림이 오기 전(직접 그린 낚싯대)에도 고른 색이 보이게 — 몸 · 실 색만 섞는다(손잡이 · 릴은 그대로)
    const look = tint ? { ...base, butt: mix(base.butt, tint, 0.55), tip: mix(base.tip, tint, 0.55), wrap: mix(base.wrap, tint, 0.4) } : base;
    const b = this.rodBase(), tip = this.rodTip(), L = this.rodLen(), u = this.u;
    const straight = { x: b.x - Math.sin(this.rodAng) * L, y: b.y - Math.cos(this.rodAng) * L };
    const ctrl = { x: lerp(b.x, straight.x, 0.62), y: lerp(b.y, straight.y, 0.62) };
    const at = (k: number) => {
      const m = 1 - k;
      return { x: m * m * b.x + 2 * m * k * ctrl.x + k * k * tip.x, y: m * m * b.y + 2 * m * k * ctrl.y + k * k * tip.y };
    };
    // 뜰채 낚시는 낚싯대 대신 뜰채를 든다 — 물을 가리지 않게 구석에, 몰이 중(aimAt)이거나 내리칠 땐 손에서 떠난다
    if (this.view.method === "scoop") {
      if (!this.net && !this.lift && !this.aimAt && this.view.phase !== "aim" && this.view.phase !== "landed" && this.view.phase !== "scoop" && this.view.phase !== "result") {
        const size = this.W * 0.42;
        this.netPic(c, this.W * 0.93 + Math.sin(this.t * 1.2) * 2 * u, this.H * 0.93 + Math.cos(this.t * 0.9) * 2 * u, size, 0, 1);
      }
      return;
    }
    const sprite = this.rodArt[this.view.rod];
    if (sprite && sprite !== "loading") {
      this.drawRodArt(c, this.rodSprite(sprite), at, L);
      return;
    }
    c.save();
    c.lineCap = "round";
    const N = 26;
    // 그림자 한 번, 몸 한 번 — 밝은 물 위에서도 낚싯대가 읽히게
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        const k0 = i / N, k1 = (i + 1) / N;
        const p0 = at(k0), p1 = at(k1);
        const w = lerp(9.5, 1.7, k0) * u;
        c.beginPath();
        c.moveTo(p0.x, p0.y);
        c.lineTo(p1.x, p1.y);
        if (pass === 0) {
          c.strokeStyle = "rgba(0,14,30,.4)";
          c.lineWidth = w + 2.2 * u;
        } else {
          c.strokeStyle = k0 < 0.2 ? look.grip : mix(look.butt, look.tip, (k0 - 0.2) / 0.8);
          c.lineWidth = w;
        }
        c.stroke();
      }
    }
    // 하이라이트 — 왼쪽 위에서 빛이 온다
    c.strokeStyle = "rgba(255,255,255,.3)";
    c.lineWidth = 1.2 * u;
    c.beginPath();
    for (let i = 4; i <= N; i++) {
      const p = at(i / N);
      const w = lerp(9.5, 1.7, i / N) * u * 0.26;
      if (i === 4) c.moveTo(p.x - w, p.y - w * 0.5);
      else c.lineTo(p.x - w, p.y - w * 0.5);
    }
    c.stroke();
    // 감은 실 · 가이드 링
    for (const k of [0.34, 0.5, 0.65, 0.78, 0.89, 0.97]) {
      const p = at(k), q = at(k + 0.012);
      const w = lerp(9.5, 1.7, k) * u;
      c.strokeStyle = look.wrap;
      c.lineWidth = Math.max(1.6 * u, 3 * u * (1 - k) + 1);
      const nx = -(q.y - p.y), ny = q.x - p.x;
      const d = Math.max(0.001, Math.hypot(nx, ny));
      c.beginPath();
      c.moveTo(p.x + (nx / d) * w * 0.62, p.y + (ny / d) * w * 0.62);
      c.lineTo(p.x - (nx / d) * w * 0.62, p.y - (ny / d) * w * 0.62);
      c.stroke();
      c.strokeStyle = "rgba(235,240,245,.92)";
      c.lineWidth = Math.max(0.8, 1.1 * u);
      c.beginPath();
      c.arc(p.x - (nx / d) * (w * 0.6 + 2.2 * u), p.y - (ny / d) * (w * 0.6 + 2.2 * u), lerp(3.2, 1.3, k) * u, 0, 6.29);
      c.stroke();
    }
    if (look.spark) {
      c.fillStyle = look.spark;
      for (let i = 0; i < 8; i++) {
        const p = at(0.28 + i * 0.09);
        c.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(this.t * 3 + i * 1.7));
        this.star4(c, p.x, p.y, 3 * u);
      }
      c.globalAlpha = 1;
    }
    // 릴 — 감으면 도는 게 보인다
    const r = at(0.17);
    const R = 14 * u;
    c.fillStyle = "rgba(0,14,30,.42)";
    c.beginPath();
    c.arc(r.x - 2 * u, r.y + 2 * u, R + 2 * u, 0, 6.29);
    c.fill();
    c.save();
    c.translate(r.x, r.y);
    c.scale(R, R);
    c.fillStyle = this.grad(c, `reel:${look.reel}:${R.toFixed(2)}`, () => {
      const g = c.createRadialGradient(-0.35, -0.35, 1 / R, 0, 0, 1);
      g.addColorStop(0, mix(look.reel, "#ffffff", 0.45));
      g.addColorStop(1, mix(look.reel, "#000000", 0.35));
      return g;
    });
    c.beginPath();
    c.arc(0, 0, 1, 0, 6.29);
    c.fill();
    c.restore();
    c.strokeStyle = "rgba(255,255,255,.45)";
    c.lineWidth = 1.1 * u;
    for (let i = 0; i < 3; i++) {
      const a = this.reelAng + (i * Math.PI * 2) / 3;
      c.beginPath();
      c.moveTo(r.x, r.y);
      c.lineTo(r.x + Math.cos(a) * R * 0.78, r.y + Math.sin(a) * R * 0.78);
      c.stroke();
    }
    const ha = this.reelAng;
    c.strokeStyle = mix(look.reel, "#000000", 0.45);
    c.lineWidth = 2.6 * u;
    c.beginPath();
    c.moveTo(r.x, r.y);
    c.lineTo(r.x + Math.cos(ha) * R * 1.35, r.y + Math.sin(ha) * R * 1.35);
    c.stroke();
    c.fillStyle = "#f4efe4";
    c.beginPath();
    c.arc(r.x + Math.cos(ha) * R * 1.35, r.y + Math.sin(ha) * R * 1.35, 3.1 * u, 0, 6.29);
    c.fill();
    c.fillStyle = mix(look.reel, "#ffffff", 0.6);
    c.beginPath();
    c.arc(r.x, r.y, 2.7 * u, 0, 6.29);
    c.fill();
    c.restore();
  }

  /** 심해 — 물만 어두워진다. 끌어올릴수록 밝아져서 '올라오고 있다'가 보인다 */
  /** 집어등 — 물 위에 번지는 불빛(밝기만큼 크게 · 초록 칸 안이면 따뜻하게, 넘치면 하얗게) · 둘레를 도는 무리 그림자 · 놀람이 차면 붉은 테 · 등불.
   *  그라디언트는 색마다 한 번 만든 단위 빛(glow)을 옮겨 쓴다(매 프레임 새로 만들지 않는다). 그림자는 LAMP_SCHOOL 마리까지 */
  private drawLantern(c: CanvasRenderingContext2D) {
    const l = this.lamp, b = this.bob;
    if (!l || !b.on || this.fly) return;
    const u = this.u, s = Math.max(0.55, this.persp(b.y));
    const fade = l.end ? clamp(1 - (this.t - l.end.t0) / LAMP_FADE_S, 0, 1) : 1;
    const hot = l.bright > l.hi, dim = l.bright < l.lo;
    const col = hot ? "#fff7e0" : dim ? "#f59e0b" : "#fde68a";
    const R = (54 + l.bright * 120) * u * s;
    const surgeK = l.surge === null ? 0 : clamp((this.t - l.surge) / 0.35, 0, 1);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.translate(b.x, b.y);
    c.scale(R, R * 0.42);
    c.globalAlpha = clamp((0.22 + l.bright * 0.55 + this.lampFlash * 0.3) * fade, 0, 1);
    c.fillStyle = this.glow(c, col);
    c.beginPath();
    c.arc(0, 0, 1, 0, 6.29);
    c.fill();
    c.scale(0.36, 0.36);
    c.globalAlpha = clamp((0.35 + l.bright * 0.5) * fade, 0, 1);
    c.fillStyle = this.glow(c, "#ffffff");
    c.beginPath();
    c.arc(0, 0, 1, 0, 6.29);
    c.fill();
    c.restore();

    // 무리 그림자 — 모인 만큼 · 칸 안에서 돈다. 터지면 한가운데로, 흩어지면 바깥으로 빠져나간다
    const n = Math.round(clamp(l.school, 0, 1) * LAMP_SCHOOL);
    const spin = this.reduced ? 0 : this.t;
    const scatter = l.end && !l.end.ok ? (this.t - l.end.t0) * 3.2 : 0;
    c.save();
    c.fillStyle = "#001226";
    for (let i = 0; i < Math.max(n, l.end && !l.end.ok ? LAMP_SCHOOL / 2 : 0); i++) {
      const a = i * 2.39996 + spin * (0.55 + (i % 3) * 0.17);
      const r = lerp(118, 34, clamp(l.school, 0, 1)) * u * s * (1 + 0.16 * Math.sin(i * 1.7)) * (1 - surgeK * 0.82) * (1 + scatter);
      const x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r * 0.42 + 5 * u;
      const L = (20 + (i % 4) * 5) * u * s;
      c.save();
      c.translate(x, y);
      c.scale(1, 0.56);
      c.rotate(surgeK > 0 && !scatter ? a + Math.PI : scatter ? a : a + Math.PI / 2);
      c.globalAlpha = clamp(0.42 * fade * (scatter ? Math.max(0, 1 - scatter / 3) : 1), 0, 1);
      this.fishPath(c, L, spin * (surgeK > 0 ? 22 : 9) + i);
      c.fill();
      c.restore();
    }
    c.restore();

    // 놀람 — 너무 밝으면 불빛 둘레가 붉게 떤다
    if (l.scare > 0.05 && !l.end) {
      c.save();
      c.strokeStyle = "#fb7185";
      c.lineWidth = 3 * u;
      c.globalAlpha = clamp(l.scare * (this.reduced ? 0.6 : 0.45 + 0.35 * Math.sin(this.t * 14)), 0, 1); // 움직임 줄이기면 떨지 않고 그대로
      c.beginPath();
      c.ellipse(b.x, b.y, R * 0.82, R * 0.82 * 0.42, 0, 0, 6.29);
      c.stroke();
      c.restore();
    }

    // 등불 — 찌 위에 달린 작은 등
    const ly = b.y - 15 * u * s, lw = 7 * u * s, lh = 10 * u * s;
    c.save();
    c.globalAlpha = fade;
    c.fillStyle = "#3f2a12";
    c.fillRect(b.x - lw * 0.7, ly - lh * 0.75, lw * 1.4, lh * 0.18);
    c.fillStyle = hot ? "#ffffff" : "#fff1b8";
    c.globalAlpha = fade * (0.55 + l.bright * 0.45);
    c.beginPath();
    c.ellipse(b.x, ly, lw * 0.62, lh * 0.55, 0, 0, 6.29);
    c.fill();
    c.restore();
  }

  private drawDeep(c: CanvasRenderingContext2D) {
    const v = this.view;
    if (v.method !== "deep" || (v.phase !== "fight" && v.phase !== "bite" && v.phase !== "wait")) return;
    const top = this.look().horizon * this.H;
    const depth = v.phase === "fight" ? clamp(v.dist, 0, 1.2) : 1;
    const dq = Math.round(depth * 50) / 50; // 50단계로 묶어 같은 그라디언트를 다시 쓴다(눈으로는 차이가 없다)
    c.fillStyle = this.grad(c, `deep:${top.toFixed(1)}:${this.H}:${dq}`, () => {
      const g = c.createLinearGradient(0, top, 0, this.H);
      g.addColorStop(0, `rgba(2,12,34,${(0.16 + dq * 0.28).toFixed(3)})`);
      g.addColorStop(1, `rgba(1,6,22,${(0.3 + dq * 0.56).toFixed(3)})`);
      return g;
    });
    c.fillRect(0, top, this.W, this.H - top);
    // 수압 층(2026-11-14) — 물고기가 있는 실제 깊이(이번 판 수심 × 남은 거리)로 햇빛층(~200m) → 박광층(~1000m) → 심해층. 깊을수록 물빛이 검푸르게 가라앉고,
    // 박광층부터 발광 생물이 깜빡인다(시각만의 함수 · 난수 없음)
    const meters = (v.deepM ?? 0) > 0 ? (v.deepM ?? 0) * depth : 0;
    const zone = meters >= 1000 ? 2 : meters >= 200 ? 1 : 0;
    if (zone > 0) {
      c.fillStyle = zone === 2 ? "rgba(2,0,10,.42)" : "rgba(4,6,30,.24)";
      c.fillRect(0, top, this.W, this.H - top);
      c.save();
      const glow = zone === 2 ? 14 : 7;
      for (let i = 0; i < glow; i++) {
        const gx = ((i * 0.7548776) % 1) * this.W + Math.sin(this.t * 0.4 + i * 1.3) * 10 * this.u;
        const gy = top + (0.15 + ((i * 0.5698403) % 1) * 0.8) * (this.H - top) + Math.cos(this.t * 0.3 + i) * 8 * this.u;
        const blink = 0.5 + 0.5 * Math.sin(this.t * (1.3 + (i % 4) * 0.4) + i * 2.1);
        if (blink < 0.35) continue;
        c.globalAlpha = (blink - 0.35) * (zone === 2 ? 0.9 : 0.6);
        c.fillStyle = i % 3 === 0 ? "#67e8f9" : i % 3 === 1 ? "#a5f3fc" : "#c4b5fd";
        c.beginPath(); c.arc(gx, gy, (1.2 + (i % 3) * 0.7) * this.u, 0, 6.29); c.fill();
        c.globalAlpha *= 0.25;
        c.beginPath(); c.arc(gx, gy, (5 + (i % 3) * 2) * this.u, 0, 6.29); c.fill();
      }
      c.restore();
    }
    // 대왕오징어 습격 — 화면 아래에서 붉은 기운과 큰 그림자가 올라온다
    if (v.grab) {
      c.save();
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 7);
      c.fillStyle = `rgba(120,10,30,${(0.12 + pulse * 0.12).toFixed(3)})`;
      c.fillRect(0, top, this.W, this.H - top);
      c.globalAlpha = 0.55;
      c.fillStyle = "rgba(0,0,0,.85)";
      const cx = this.W * 0.5, cy = this.H * 0.92;
      c.beginPath(); c.ellipse(cx, cy, this.W * 0.42, this.H * 0.14, 0, 0, 6.29); c.fill();
      for (let k = 0; k < 6; k++) { const a = Math.PI * (1.1 + k * 0.16) + Math.sin(this.t * 3 + k) * 0.08; c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + Math.cos(a) * this.W * 0.3, cy + Math.sin(a) * this.H * 0.18, cx + Math.cos(a) * this.W * 0.55, cy + Math.sin(a) * this.H * 0.35); c.lineWidth = (10 - k) * this.u; c.strokeStyle = "rgba(0,0,0,.7)"; c.stroke(); }
      c.restore();
    }
    c.save();
    c.strokeStyle = "rgba(190,230,255,.6)";
    c.lineWidth = Math.max(0.7, 1 * this.u);
    for (const b of this.bubbles) {
      c.globalAlpha = 0.65;
      c.beginPath();
      c.arc(b.x + Math.sin(this.t * 2.4 + b.p) * 4 * this.u, b.y, b.r, 0, 6.29);
      c.stroke();
    }
    c.restore();
    // 바다눈 — 깊을수록 짙게 천천히 내린다(자리는 시각만의 함수 · 난수 없음)
    c.save();
    c.fillStyle = "rgba(220,235,255,.8)";
    const n = Math.round(18 + dq * 30);
    for (let i = 0; i < n; i++) {
      const fx = ((i * 0.6180339) % 1) * this.W + Math.sin(this.t * 0.7 + i) * 6 * this.u;
      const fy = top + ((((i * 0.3819) % 1) + this.t * (0.02 + (i % 5) * 0.006)) % 1) * (this.H - top);
      c.globalAlpha = 0.18 + (i % 4) * 0.08;
      c.beginPath();
      c.arc(fx, fy, (0.6 + (i % 3) * 0.3) * this.u, 0, 6.29); // 둥근 알갱이(예전엔 네모 점)
      c.fill();
    }
    c.restore();
    // 수심계 — 끌어올릴수록 바늘이 올라온다. 기다릴 땐 바닥(2026-11-13 — 깊은 곳에서 끌어올린다는 느낌이 없었다)
    // 2026-11-13 — 위 막대의 '수심 Xm' 를 숨기고 여기 하나로 보여 준다: 굵은 막대 + 어두운 테, 물고기 모양 표시, 맨 위 0m
    // 미끼가 가라앉는 동안은 화면의 수심 눈금(.fish-depth)이 따로 있어 숨긴다(두 개가 겹쳤다 — 2026-11-14)
    if (v.sinking) return;
    const u = this.u, x = this.W - 22 * u, y0 = top + 30 * u, y1 = this.H * 0.8;
    const m = Math.round(clamp(depth, 0, 1.2) * ((v.deepM ?? 0) > 0 ? (v.deepM ?? 0) : 120));
    const py = lerp(y0, y1, clamp(depth / 1.2, 0, 1));
    c.save();
    c.lineCap = "round";
    c.strokeStyle = "rgba(2,12,34,.8)";
    c.lineWidth = 10 * u;
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
    c.strokeStyle = "rgba(255,255,255,.22)";
    c.lineWidth = 8 * u;
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke();
    c.strokeStyle = "rgba(125,211,252,.9)";
    c.beginPath(); c.moveTo(x, py); c.lineTo(x, y1); c.stroke();
    c.lineWidth = 1.2 * u;
    c.strokeStyle = "rgba(255,255,255,.45)";
    for (let i = 0; i <= 6; i++) { const ty = lerp(y0, y1, i / 6); c.beginPath(); c.moveTo(x - 9 * u, ty); c.lineTo(x - 6 * u, ty); c.stroke(); }
    // 물고기 표시 — 머리가 위(끌어올리는 쪽)
    c.save();
    c.translate(x, py);
    c.rotate(-Math.PI / 2);
    c.fillStyle = "#e0f2fe";
    c.strokeStyle = "rgba(2,12,34,.9)";
    c.lineWidth = 1.4 * u;
    this.fishPath(c, 14 * u, this.reduced ? 0 : this.t * 9);
    c.fill();
    c.stroke();
    c.restore();
    const fs = Math.max(12, Math.round(12 * u));
    c.font = `700 ${fs}px ${MICRO_FONT}`;
    c.textBaseline = "middle";
    c.lineWidth = 3 * u;
    c.strokeStyle = "rgba(2,12,34,.85)";
    c.fillStyle = "#e0f2fe";
    c.textAlign = "center";
    c.strokeText("0m", x, y0 - fs * 0.9);
    c.fillText("0m", x, y0 - fs * 0.9);
    c.textAlign = "right";
    c.strokeText(`${m}m`, x - 12 * u, py);
    c.fillText(`${m}m`, x - 12 * u, py);
    c.restore();
  }

  /** 뜰채 — 헤엄치는 실사풍 수중 그림자들. 햇빛 굴절 윤광의 색이 등급이고, 수면 가까이 떠오르면 자연스러운 잔물결이 퍼진다. 쓰레기는 빛이 없다. */
  private drawShoal(c: CanvasRenderingContext2D) {
    for (const f of this.shoal) {
      const x = f.x * this.W, y = f.y * this.H;
      const L = (46 + f.size * 92) * this.u * Math.max(0.62, this.persp(y));
      const a = f.reach ? 0.44 + f.z * 0.46 : 0.14;
      c.save();
      if (!f.junk && f.reach) {
        const col = FX_GRADE_LIGHT[clamp(f.grade, 0, 7)];
        const r = L * (0.76 + Math.sin(this.t * 2.8 + f.id) * 0.06);
        // 부드러운 수중 햇빛 굴절 광채 — 인위적인 게임 링 대신 자연스러운 수면 반사 느낌으로 등급 구분
        c.save();
        c.globalCompositeOperation = "lighter";
        c.translate(x, y);
        c.scale(r, r * 0.56);
        c.globalAlpha *= clamp(0.16 + f.z * 0.34, 0, 0.55);
        c.fillStyle = this.glow(c, col);
        c.beginPath();
        c.arc(0, 0, 1, 0, 6.29);
        c.fill();
        c.restore();
        // 수면 위 얇은 빛 굴절 파문 (등급 색의 은은한 물결)
        c.save();
        const wave = (this.t * 0.9 + f.id * 0.41) % 1;
        c.strokeStyle = col;
        c.lineWidth = (f.grade >= 4 ? 1.8 : 1.25) * this.u;
        c.globalAlpha = (0.28 + f.z * 0.38) * (1 - wave * 0.45);
        c.beginPath();
        c.ellipse(x, y, L * (0.52 + wave * 0.24), L * (0.27 + wave * 0.13), 0, 0, 6.29);
        c.stroke();
        // 수면 가까이 떠오르면 등지느러미가 물을 가르며 흰 잔물결이 퍼진다
        if (f.z > 0.55) {
          const k = (this.t * 1.4 + f.id * 0.37) % 1;
          c.strokeStyle = "rgba(240,250,255,.9)";
          c.lineWidth = 1.4 * this.u;
          c.globalAlpha = (1 - k) * 0.55 * clamp((f.z - 0.55) / 0.3, 0, 1);
          c.beginPath();
          c.ellipse(x, y, L * (0.48 + k * 0.62), L * (0.22 + k * 0.28), 0, 0, 6.29);
          c.stroke();
        }
        c.restore();
      }
      // 깊은 수중 확산 그림자(1겹) + 본체 그림자(1겹) + 등 쪽 햇빛 반사 1줄 — 실제 물속 물고기처럼 입체감 표현
      c.translate(x, y);
      c.scale(1, 0.56);
      c.rotate(f.h);
      c.fillStyle = "#000e1f";
      c.globalAlpha = a * 0.34;
      c.save();
      c.translate(2 * this.u, 4 * this.u);
      c.scale(1.06, 1.08);
      this.fishPath(c, L, this.t * 9 + f.id);
      c.fill();
      c.restore();
      c.fillStyle = "#02182e";
      c.globalAlpha = a;
      this.fishPath(c, L, this.t * 9 + f.id);
      c.fill();
      if (!f.junk && f.reach) {
        c.strokeStyle = FX_GRADE_LIGHT[clamp(f.grade, 0, 7)];
        c.lineWidth = 1.2 * this.u;
        c.globalAlpha = 0.25 + f.z * 0.35;
        c.beginPath();
        c.moveTo(L * 0.26, -L * 0.05);
        c.quadraticCurveTo(0, -L * 0.12, -L * 0.24, -L * 0.03);
        c.stroke();
      }
      c.restore();
      // 뜰채 v2: 포획 가능(구석 · 여울 · 지침) 타겟 링 · 기절 별빛 · 물고기 위 포획 진행 링
      if (!f.junk && f.reach) {
        const u = this.u;
        if (f.stun) {
          c.save();
          const ry = L * 0.22;
          c.strokeStyle = "rgba(254,240,138,.9)";
          c.lineWidth = 1.6 * u;
          c.beginPath();
          c.ellipse(x, y - L * 0.28, L * 0.36, ry * 0.52, 0, 0, 6.29);
          c.stroke();
          for (let s = 0; s < 3; s++) {
            const ang = this.t * 7.5 + (s * Math.PI * 2) / 3;
            const sx = x + Math.cos(ang) * L * 0.36;
            const sy = y - L * 0.28 + Math.sin(ang) * ry * 0.52;
            c.fillStyle = s % 2 === 0 ? "#fef08a" : "#ffffff";
            c.beginPath();
            c.arc(sx, sy, 2.6 * u, 0, 6.29);
            c.fill();
          }
          c.restore();
        } else if (f.trapped || f.tired) {
          c.save();
          const pulse = 0.85 + 0.15 * Math.sin(this.t * 8 + f.id);
          c.strokeStyle = f.tired ? "rgba(253,224,71,.85)" : "rgba(110,247,228,.88)";
          c.lineWidth = 2.0 * u;
          c.setLineDash([5 * u, 4 * u]);
          c.globalAlpha = 0.72 * pulse;
          c.beginPath();
          c.ellipse(x, y, L * 0.62 * pulse, L * 0.34 * pulse, 0, 0, 6.29);
          c.stroke();
          c.restore();
        }
        if ((f.dwell ?? 0) > 0.04) {
          const p = clamp(f.dwell ?? 0, 0, 1);
          c.save();
          c.strokeStyle = p > 0.7 ? "#fde047" : "#67e8f9";
          c.lineWidth = 3.2 * u;
          c.lineCap = "round";
          c.beginPath();
          c.ellipse(x, y, L * 0.68, L * 0.38, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
          c.stroke();
          c.restore();
        }
      }
    }
  }

  /** 루어 박자 — 루어를 향해 조여드는 고리. 안쪽 고리와 겹칠 때 친다 */
  private drawBeatRing(c: CanvasRenderingContext2D) {
    const v = this.view, b = this.bob;
    if (v.phase !== "lure" || !b.on || this.fly) return;
    const s = Math.max(0.62, this.persp(b.y)) * this.u;
    const R0 = 18 * s;
    const R = R0 + clamp(v.beat, 0, 1) * 70 * s;
    c.save();
    c.lineWidth = 2.4 * this.u;
    c.strokeStyle = "rgba(255,255,255,.95)";
    c.beginPath();
    c.ellipse(b.x, b.y, R0, R0 * 0.62, 0, 0, 6.29);
    c.stroke();
    c.strokeStyle = "rgba(0,18,38,.5)";
    c.lineWidth = 6 * this.u;
    c.beginPath();
    c.ellipse(b.x, b.y, R, R * 0.62, 0, 0, 6.29);
    c.stroke();
    c.strokeStyle = v.beatHot ? "#4ade80" : "#fde047";
    c.lineWidth = 3.6 * this.u;
    c.stroke();
    c.restore();
  }

  /** 뜰채 내리치기 — 조준 원 + 뜰채 그림이 날아와 꽂힌다 */
  private drawNet(c: CanvasRenderingContext2D) {
    const l = this.lift;
    if (l) {
      // 들어 올리는 그물 — 올라갈수록 위로, 기운 만큼 돌아간다. 몸부림치면 떨린다. 끝나면 위로 빠지거나(ok) 아래로 떨어진다
      const e = l.end ? clamp((this.t - l.end.t0) / 0.6, 0, 1) : 0;
      if (e >= 1) {
        this.lift = null;
        return;
      }
      const jit = l.kick && !this.reduced ? Math.sin(this.t * 48) * 0.05 : 0;
      const y = l.y - l.h * this.H * 0.22 - (l.end?.ok ? e * this.H * 0.1 : -e * 18 * this.u);
      const size = l.r * 2.5, ang = l.tilt * 0.45 + jit, a = 1 - e * e;
      // 그물 속 물고기 — 그물 그림 위에, 테 안쪽만(2026-11-13 — 예전엔 납작한 타원이 불투명한 그물 그림 밑에 깔려 안 보였다). 몸부림치면 꼬리를 세게 친다
      this.netPic(c, l.x, y, size, ang, a, (h) => {
        c.save();
        c.beginPath();
        c.ellipse(h.x, h.y, h.rx, h.ry, h.rot, 0, 6.29);
        c.clip();
        c.translate(h.x + l.tilt * h.rx * 0.25, h.y + h.ry * 0.12);
        c.rotate(h.rot + Math.PI + l.tilt * 0.3);
        c.globalAlpha *= 0.7;
        c.fillStyle = "#0b2236";
        c.strokeStyle = FX_GRADE_LIGHT[clamp(l.grade, 0, 7)];
        c.lineWidth = 1.5 * this.u;
        this.fishPath(c, h.rx * 1.35, this.reduced ? 0 : this.t * (l.kick ? 30 : 7));
        c.fill();
        c.stroke();
        c.restore();
      });
      // 그물에서 떨어지는 물방울 서너 개 — 시각만의 함수(입자를 늘리지 않는다)
      if (!this.reduced && !l.end) {
        const hp = this.netHoop(size);
        const bx = hp.bagX * Math.cos(ang) - hp.bagY * Math.sin(ang), by = hp.bagX * Math.sin(ang) + hp.bagY * Math.cos(ang);
        c.save();
        c.fillStyle = "rgba(190,230,255,.85)";
        for (let i = 0; i < 4; i++) {
          const ph = (this.t * 1.15 + i * 0.29) % 1;
          c.globalAlpha = (1 - ph) * 0.9;
          c.beginPath();
          c.ellipse(l.x + bx + (i - 1.5) * size * 0.05, y + by + ph * ph * 46 * this.u, 1.3 * this.u, (1.6 + ph * 1.4) * this.u, 0, 0, 6.29);
          c.fill();
        }
        c.restore();
      }
      return;
    }
    const aim = this.aimAt;
    if (!this.net && aim && this.view.phase === "aim") {
      // 뜰채 v2: 여울 포켓 · 물살 흐름선 · 황금 거품 링 · 유인 파문
      const hv = this.herdV2;
      if (hv) {
        const u = this.u;
        c.save();
        if (hv.flow && (Math.abs(hv.flow.x) + Math.abs(hv.flow.y) > 0.002)) {
          const ang = Math.atan2(hv.flow.y * 1.25, hv.flow.x);
          c.strokeStyle = "rgba(180,242,255,.22)";
          c.lineWidth = 1.6 * u;
          c.lineCap = "round";
          for (let i = 0; i < 6; i++) {
            const ph = (this.t * 0.45 + i * 0.19) % 1;
            const bx = (0.18 + ((i * 0.37) % 0.64)) * this.W + Math.cos(ang) * (ph - 0.5) * 48 * u;
            const by = (0.52 + ((i * 0.23) % 0.30)) * this.H + Math.sin(ang) * (ph - 0.5) * 48 * u;
            c.globalAlpha = Math.sin(ph * Math.PI) * 0.45;
            c.beginPath();
            c.moveTo(bx - Math.cos(ang) * 14 * u, by - Math.sin(ang) * 14 * u);
            c.lineTo(bx + Math.cos(ang) * 14 * u, by + Math.sin(ang) * 14 * u);
            c.stroke();
          }
          c.globalAlpha = 1;
        }
        if (hv.pockets) {
          const eddyImg = this.fxImg("fx_eddy_pocket");
          for (const pk of hv.pockets) {
            const px = pk.x * this.W, py = pk.y * this.H, prx = pk.r * this.W, pry = this.aimRy(pk.r);
            const hasFish = this.shoal.some((f) => !f.junk && Math.hypot(f.x - pk.x, (f.y - pk.y) * 1.25) <= pk.r);
            const pulse = (hasFish ? 1.04 : 0.96) + (hasFish ? 0.06 : 0.04) * Math.sin(this.t * (hasFish ? 5.6 : 2.2) + pk.x * 9);
            if (eddyImg) {
              c.save();
              c.translate(px, py);
              c.scale(1, pry / Math.max(1, prx));
              c.rotate(this.reduced ? 0 : this.t * (hasFish ? 1.15 : 0.38) + pk.x * 6);
              c.globalAlpha = hasFish ? 0.94 : 0.72;
              const d = prx * 2.3 * pulse;
              c.drawImage(eddyImg, -d * 0.5, -d * 0.5, d, d);
              c.restore();
            } else {
              c.fillStyle = hasFish ? "rgba(110,255,220,.26)" : "rgba(72,226,214,.14)";
              c.beginPath(); c.ellipse(px, py, prx * pulse, pry * pulse, 0, 0, 6.29); c.fill();
              c.strokeStyle = hasFish ? "rgba(253,230,138,.88)" : "rgba(180,248,242,.45)";
              c.lineWidth = (hasFish ? 2.4 : 1.4) * u;
              c.stroke();
            }
            if (hasFish) {
              c.save();
              c.strokeStyle = "rgba(254,240,138,.92)";
              c.lineWidth = 2.4 * u;
              c.beginPath();
              c.ellipse(px, py, prx * 1.06 * pulse, pry * 1.06 * pulse, 0, 0, 6.29);
              c.stroke();
              c.restore();
            }
          }
        }
        if (hv.bubble) {
          const b = hv.bubble, bx = b.x * this.W, by = b.y * this.H, br = b.r * this.W * (0.94 + 0.08 * Math.sin(this.t * 4.2));
          const bry = this.aimRy(b.r);
          const fade = Math.min(1, b.life * 1.5);
          const boilImg = this.fxImg("fx_bubble_boil");
          c.save();
          c.globalAlpha = fade * 0.92;
          if (boilImg) {
            c.translate(bx, by);
            c.scale(1, bry / Math.max(1, br));
            c.rotate(this.reduced ? 0 : Math.sin(this.t * 1.3) * 0.14);
            const d = br * 2.55;
            c.drawImage(boilImg, -d * 0.5, -d * 0.5, d, d);
          } else {
            c.fillStyle = "rgba(255,228,118,.24)";
            c.beginPath(); c.ellipse(bx, by, br, bry, 0, 0, 6.29); c.fill();
            c.strokeStyle = "rgba(255,235,140,.85)";
            c.lineWidth = 1.8 * u;
            c.stroke();
          }
          c.restore();
        }
        if (hv.vortex && hv.vortex.max > 0) {
          const vx = hv.vortex.x * this.W, vy = hv.vortex.y * this.H;
          const vrx = hv.vortex.r * this.W, vry = this.aimRy(hv.vortex.r);
          const fade = clamp((hv.vortex.left / hv.vortex.max) * 1.65, 0, 1);
          const spin = this.reduced ? 0 : this.t * 8.5;
          const pulse = 0.94 + 0.06 * Math.sin(this.t * 16);
          c.save();
          c.translate(vx, vy);
          c.scale(1, vry / Math.max(1, vrx));
          // 2겹 반투명 소용돌이 수면 채움 — 어두운 물 위에서도 회오리가 확실히 보인다
          c.fillStyle = hv.vortex.caught > 0 ? "rgba(56,222,232,.26)" : "rgba(72,214,238,.20)";
          c.globalAlpha = fade * 0.9;
          c.beginPath();
          c.arc(0, 0, vrx * pulse, 0, 6.29);
          c.fill();
          c.fillStyle = hv.vortex.caught > 0 ? "rgba(253,224,71,.22)" : "rgba(186,250,255,.18)";
          c.beginPath();
          c.arc(0, 0, vrx * 0.56 * pulse, 0, 6.29);
          c.fill();
          // 외부 흡입 광채 링
          c.strokeStyle = hv.vortex.caught > 0 ? "rgba(253,224,71,.96)" : "rgba(103,232,249,.92)";
          c.lineWidth = 4.2 * u;
          c.globalAlpha = fade * 0.92;
          c.beginPath();
          c.arc(0, 0, vrx * pulse, 0, 6.29);
          c.stroke();
          // 3중 회전 나선 팔(Spiral Arms) — 굵은 청록/황금 팔 + 백색 포말 중심선
          c.lineCap = "round";
          for (let arm = 0; arm < 3; arm++) {
            const baseA = spin + (arm * Math.PI * 2) / 3;
            c.beginPath();
            for (let s = 0; s <= 18; s++) {
              const frac = s / 18;
              const rr = vrx * (0.1 + frac * 0.88);
              const aa = baseA + frac * 2.8;
              const px = Math.cos(aa) * rr, py = Math.sin(aa) * rr;
              if (s === 0) c.moveTo(px, py);
              else c.lineTo(px, py);
            }
            c.strokeStyle = arm === 0 ? "#fde047" : "#67e8f9";
            c.lineWidth = 5.2 * u;
            c.globalAlpha = fade * 0.88;
            c.stroke();
            c.strokeStyle = "#ffffff";
            c.lineWidth = 2.0 * u;
            c.globalAlpha = fade * 0.78;
            c.stroke();
          }
          // 소용돌이 중심 코어 링
          c.fillStyle = "rgba(255,255,255,.95)";
          c.globalAlpha = fade * 0.88;
          c.beginPath();
          c.arc(0, 0, 9 * u, 0, 6.29);
          c.fill();
          c.restore();
        }
        if (hv.lasso && hv.lasso.pts.length >= 3 && hv.lasso.pct > 0.12) {
          const pts = hv.lasso.pts;
          const pct = clamp(hv.lasso.pct, 0, 1);
          let cx = 0, cy = 0;
          for (const p of pts) { cx += p.x; cy += p.y; }
          cx = (cx / pts.length) * this.W;
          cy = (cy / pts.length) * this.H;
          c.save();
          // 중심 수렴 충전 호 — 원을 돌릴수록 회오리 충전이 눈에 보인다
          c.strokeStyle = pct > 0.65 ? "rgba(253,224,71,.95)" : "rgba(103,232,249,.85)";
          c.lineWidth = 3.0 * u;
          c.lineCap = "round";
          c.globalAlpha = 0.55 + pct * 0.4;
          c.beginPath();
          c.ellipse(cx, cy, 24 * u, 18 * u, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          c.stroke();
          // 실시간 올가미 에너지 궤적선
          c.lineJoin = "round";
          c.strokeStyle = pct > 0.65 ? "rgba(253,224,71,.95)" : "rgba(103,232,249,.88)";
          c.lineWidth = (3.5 + pct * 3.5) * u;
          c.globalAlpha = 0.45 + pct * 0.5;
          c.beginPath();
          for (let i = 0; i < pts.length; i++) {
            const px = pts[i].x * this.W, py = pts[i].y * this.H;
            if (i === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.stroke();
          c.strokeStyle = "#ffffff";
          c.lineWidth = 1.6 * u;
          c.globalAlpha = 0.4 + pct * 0.45;
          c.stroke();
          c.restore();
        }
        if (hv.shock && hv.shock.max > 0) {
          const sk = hv.shock, sx = sk.x * this.W, sy = sk.y * this.H;
          const k = clamp(1 - sk.left / sk.max, 0, 1);
          const rx = aim.rx * (0.85 + k * (sk.hits > 0 ? 1.85 : 1.35));
          const ry = aim.ry * (0.85 + k * (sk.hits > 0 ? 1.85 : 1.35));
          c.save();
          c.strokeStyle = sk.hits > 0 ? "rgba(254,240,138,.95)" : "rgba(125,244,255,.92)";
          c.lineWidth = (sk.hits > 0 ? 4.2 : 3.0) * u * (1 - k * 0.65);
          c.globalAlpha = (1 - k) * 0.95;
          c.beginPath(); c.ellipse(sx, sy, rx, ry, 0, 0, 6.29); c.stroke();
          c.strokeStyle = "rgba(255,255,255,.85)";
          c.lineWidth = 1.6 * u;
          c.globalAlpha = (1 - k) * 0.65;
          c.beginPath(); c.ellipse(sx, sy, rx * 0.72, ry * 0.72, 0, 0, 6.29); c.stroke();
          c.restore();
        }
        if (hv.lureAt) {
          const lr = hv.lureAt, lx = lr.x * this.W, ly = lr.y * this.H, k = 1 - lr.left / 1.2;
          c.strokeStyle = "rgba(240,250,255,.78)";
          c.lineWidth = 1.6 * u;
          c.globalAlpha = Math.max(0, (1 - k) * 0.85);
          c.beginPath(); c.ellipse(lx, ly, (16 + k * 54) * u, (11 + k * 38) * u, 0, 0, 6.29); c.stroke();
          c.globalAlpha = Math.max(0, (1 - k) * 0.45);
          c.beginPath(); c.ellipse(lx, ly, (8 + k * 36) * u, (6 + k * 25) * u, 0, 0, 6.29); c.stroke();
          c.globalAlpha = 1;
        }
        c.restore();
      }
      // 물살 궤적 리본(Wake Trail) — 그물을 휘저을수록 수면에 하얀-청록 물결 궤적이 따라오고 멈추면 0.42초 만에 잦아든다
      if (!this.reduced && this.aimTrail.length >= 2) {
        const u = this.u;
        c.save();
        c.lineCap = "round";
        for (let i = 1; i < this.aimTrail.length; i++) {
          const a0 = this.aimTrail[i - 1], a1 = this.aimTrail[i];
          const age = clamp(1 - (this.t - a1.t) / 0.42, 0, 1);
          if (age <= 0.02) continue;
          const k = (i / this.aimTrail.length) * age;
          c.strokeStyle = a1.dash ? "rgba(103,232,249,.92)" : "rgba(210,246,255,.78)";
          c.lineWidth = (a1.dash ? 22 : 13) * u * k;
          c.globalAlpha = k * (a1.dash ? 0.68 : 0.42);
          c.beginPath();
          c.moveTo(a0.x, a0.y);
          c.lineTo(a1.x, a1.y);
          c.stroke();
          c.strokeStyle = "#ffffff";
          c.lineWidth = (a1.dash ? 7 : 3.5) * u * k;
          c.globalAlpha = k * (a1.dash ? 0.62 : 0.34);
          c.stroke();
        }
        c.restore();
      }
      // 겨누는 중 — 실제 뜰채가 수면에 잠긴 채 손가락을 따라 움직이며, 수면 파문으로 닿는 범위를 자연스럽게 보여준다
      let col = hv?.dashing ? "#93f5ff" : (hv?.progress ?? 0) > 0.05 ? "#fde047" : "rgba(240,250,255,.92)";
      let overFish = false;
      for (const f of this.shoal) {
        if (!f.reach || f.junk) continue;
        const dx = (f.x * this.W - aim.x) / aim.rx, dy = (f.y * this.H - aim.y) / aim.ry;
        if (dx * dx + dy * dy <= 1) { col = FX_GRADE_LIGHT[clamp(f.grade, 0, 7)]; overFish = true; break; }
      }
      const dashScale = hv?.dashing ? 1.08 : 1;
      const progPulse = (hv?.progress ?? 0) > 0.05 ? 1 + 0.04 * Math.sin(this.t * 16) : 1;
      // 수면 파문 링(실제 판정 범위와 동일한 타원)
      this.reticle(c, aim.x, aim.y, aim.rx * progPulse, aim.ry * progPulse, col, overFish || hv?.dashing || (hv?.progress ?? 0) > 0.05 ? 0.96 : 0.72);
      // 실제 장착한 뜰채(또는 실사 뜰채) 스프라이트를 물 위에 띄워 표시 — 조준 테가 정확히 aim 중심에 놓이게 보정
      const liveNet = this.netArt?.img ?? this.fxImg("fx_scoop_net");
      if (liveNet) {
        const netSize = aim.rx * 3.15 * dashScale;
        const hp = this.netHoop(netSize);
        const velTilt = clamp(this.aimVel.x * 0.018, -0.24, 0.24);
        const dashTilt = hv?.dashing ? clamp((hv.dashDx ?? 0) * 0.28 - 0.14, -0.35, 0.35) : 0;
        const sway = this.reduced ? 0 : Math.sin(this.t * 3.1) * 0.025 + velTilt + dashTilt;
        // 대시 중 고스트 잔상 2겹
        if (!this.reduced && hv?.dashing && this.aimTrail.length >= 3) {
          for (const back of [2, 1]) {
            const pt = this.aimTrail[Math.max(0, this.aimTrail.length - 1 - back * 2)];
            c.save();
            c.translate(pt.x - hp.x, pt.y - hp.y);
            c.rotate(sway);
            c.globalAlpha = back === 2 ? 0.2 : 0.38;
            c.drawImage(liveNet, -netSize * 0.5, -netSize * 0.5, netSize, netSize);
            c.restore();
          }
        }
        c.save();
        c.translate(aim.x - hp.x, aim.y - hp.y);
        c.rotate(sway);
        c.globalAlpha = hv?.dashing ? 0.98 : 0.9;
        c.drawImage(liveNet, -netSize * 0.5, -netSize * 0.5, netSize, netSize);
        c.restore();
      }
      // 붙잡기 진행 호(arc) — 그물 바깥 테두리에 부드러운 빛 물결 게이지 + 끝점 빛방울
      if (hv && (hv.progress ?? 0) > 0.02) {
        const u = this.u, p = clamp(hv.progress ?? 0, 0, 1);
        const endA = -Math.PI / 2 + Math.PI * 2 * p;
        const rx = aim.rx + 4 * u, ry = aim.ry + 4 * u;
        c.save();
        c.strokeStyle = p > 0.72 ? "#fde047" : "rgba(255,244,180,.94)";
        c.lineWidth = (p > 0.72 ? 4.2 : 3.2) * u;
        c.lineCap = "round";
        c.beginPath();
        c.ellipse(aim.x, aim.y, rx, ry, 0, -Math.PI / 2, endA);
        c.stroke();
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(aim.x + Math.cos(endA) * rx, aim.y + Math.sin(endA) * ry, 4.2 * u, 0, 6.29);
        c.fill();
        c.restore();
      }
    }
    const n = this.net;
    if (!n) return;
    const p = clamp((this.t - n.t0) / n.dur, 0, 1);
    if (n.hit === null) {
      const k = p * p;
      // 내리치는 동안 조준 원이 1.15배에서 제 크기로 조여든다 — 닿는 순간의 크기가 판정 크기다
      const sc = lerp(1.15, 1, this.reduced ? 1 : p);
      this.reticle(c, n.x, n.y, n.r * sc, n.ry * sc, "#ffffff", 1);
      this.netPic(c, lerp(this.W * 1.05, n.x, k), lerp(this.H * 1.1, n.y, k), n.r * lerp(3.2, 2.5, k), lerp(0.7, 0, k), 1);
      return;
    }
    if (p >= 1) {
      this.net = null;
      return;
    }
    // 건져 올린다(맞았을 때) · 그냥 빠진다(헛손질)
    const y = n.hit ? n.y - p * this.H * 0.12 : n.y + p * 24 * this.u;
    this.netPic(c, n.x, y, n.r * 2.5, n.hit ? -0.14 * p : 0.1 * p, 1 - p * p);
  }

  /** 수면 뜰채 접촉 파문 — 인위적인 십자 조준선 대신 자연스러운 수면 메니스커스 파문 2겹 */
  private reticle(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, col: string, a: number) {
    const u = this.u;
    const rip = this.reduced ? 0 : ((this.t * 0.75) % 1);
    c.save();
    c.globalAlpha *= a;
    // 물속 그물 그림자
    c.fillStyle = "rgba(0,18,34,.14)";
    c.beginPath();
    c.ellipse(x + 2 * u, y + 3 * u, rx * 0.96, ry * 0.96, 0, 0, 6.29);
    c.fill();
    // 수면 접촉 테두리(부드러운 물결 하이라이트)
    c.strokeStyle = "rgba(2,18,32,.36)";
    c.lineWidth = 3.2 * u;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, 6.29);
    c.stroke();
    c.strokeStyle = col;
    c.lineWidth = 1.7 * u;
    c.stroke();
    // 바깥으로 잔잔하게 번지는 2차 파문
    c.globalAlpha *= (1 - rip) * 0.42;
    c.strokeStyle = "rgba(240,250,255,.85)";
    c.lineWidth = 1.1 * u;
    c.beginPath();
    c.ellipse(x, y, rx * (1 + rip * 0.22), ry * (1 + rip * 0.22), 0, 0, 6.29);
    c.stroke();
    c.restore();
  }

  /** 뜰채 그림(size 칸, 가운데 원점) 속 테의 자리 — 그림 여섯 장을 10% 격자에 놓고 잰 값(FX_NET_HOOP). 모르는 그림 · 그림이 없으면 직접 그린 타원.
   *  bag 은 그물 자루의 아래 끝(물방울이 떨어지는 곳) */
  private netHoop(size: number) {
    const h = this.netArt ? FX_NET_HOOP[this.netArt.key] : undefined;
    if (!h) return { x: 0, y: 0, rx: size * 0.3, ry: size * 0.24, rot: 0, bagX: 0, bagY: size * 0.24 };
    return { x: h[0] * size, y: h[1] * size, rx: h[2] * size, ry: h[3] * size, rot: h[4], bagX: h[5] * size, bagY: h[6] * size };
  }

  private netPic(c: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number, a: number, inner?: (hoop: { x: number; y: number; rx: number; ry: number; rot: number }) => void) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.globalAlpha = a;
    if (this.netArt) {
      c.drawImage(this.netArt.img, -size * 0.5, -size * 0.5, size, size);
    } else {
      c.strokeStyle = "#f8fafc";
      c.lineWidth = 3 * this.u;
      c.beginPath();
      c.ellipse(0, 0, size * 0.3, size * 0.24, 0, 0, 6.29);
      c.moveTo(size * 0.24, size * 0.16);
      c.lineTo(size * 0.6, size * 0.5);
      c.stroke();
    }
    // 그림 위에(불투명한 그물 그림에 가리지 않게) — 테 안의 물고기
    if (inner) inner(this.netHoop(size));
    c.restore();
  }

  private drawDrops(c: CanvasRenderingContext2D) {
    c.save();
    for (const d of this.drops) {
      const k = clamp(d.life / d.max, 0, 1);
      if (d.kind === "drop") {
        c.fillStyle = d.color;
        c.globalAlpha = Math.min(1, k * 2);
        const sp = Math.hypot(d.vx, d.vy);
        const stretch = clamp(1 + sp / (420 * this.u), 1, 2.5);
        c.save();
        c.translate(d.x, d.y);
        c.rotate(Math.atan2(d.vy, d.vx));
        c.beginPath();
        c.ellipse(0, 0, d.r * stretch, d.r, 0, 0, 6.29);
        c.fill();
        c.restore();
      } else if (d.kind === "spark") {
        c.fillStyle = d.color;
        c.globalAlpha = Math.min(1, k * 1.6);
        this.star4(c, d.x, d.y, d.r * (0.5 + k));
      } else {
        c.fillStyle = d.color;
        c.globalAlpha = Math.min(1, k * 3);
        c.save();
        c.translate(d.x, d.y);
        c.rotate(d.spin * 0.6);
        c.scale(1, Math.abs(Math.cos(d.spin)) * 0.85 + 0.15);
        c.fillRect(-d.r, -d.r * 0.55, d.r * 2, d.r * 1.1);
        c.restore();
      }
    }
    c.restore();
  }

  private drawOverlay(c: CanvasRenderingContext2D) {
    const v = this.view;
    const hot = v.phase === "fight" ? clamp((v.tension - 0.8) / 0.2, 0, 1) : 0;
    const danger = hot > 0 ? hot * (0.55 + 0.45 * Math.sin(this.t * 18)) : 0;
    if (danger > 0.01) {
      const R = Math.hypot(this.W, this.H) * 0.62;
      c.save();
      c.globalAlpha = clamp(danger * 0.62, 0, 1);
      c.fillStyle = this.grad(c, `danger:${this.W}:${this.H}`, () => {
        const g = c.createRadialGradient(this.W / 2, this.H / 2, R * 0.45, this.W / 2, this.H / 2, R);
        g.addColorStop(0, "rgba(255,30,50,0)");
        g.addColorStop(1, "rgba(255,30,50,1)");
        return g;
      });
      c.fillRect(0, 0, this.W, this.H);
      c.restore();
    }
    if (v.phase === "bite") {
      const R = Math.hypot(this.W, this.H) * 0.62;
      c.save();
      c.translate(this.bob.x, this.bob.y); // 찌를 따라 움직이므로 원점에 한 번 만들고 옮긴다
      c.fillStyle = this.grad(c, `bite:${R.toFixed(1)}`, () => {
        const g = c.createRadialGradient(0, 0, R * 0.3, 0, 0, R);
        g.addColorStop(0, "rgba(0,10,26,0)");
        g.addColorStop(1, "rgba(0,10,26,.5)");
        return g;
      });
      c.fillRect(-this.bob.x, -this.bob.y, this.W, this.H);
      c.restore();
    }
    if (this.dim > 0.01) {
      c.fillStyle = `rgba(0,8,22,${this.dim.toFixed(3)})`;
      c.fillRect(0, 0, this.W, this.H);
    }
    if (this.flash.a > 0.005) {
      c.fillStyle = alpha(this.flash.color, this.flash.a);
      c.fillRect(0, 0, this.W, this.H);
    }
  }

  /** 뜰채 v4(공중 점프 채가기) — 수면 예고 링 · 공중 포물선 물고기 · 황금 정점 링 · 후르츠닌자식 뜰채 슬래시 궤적 */
  private drawSplash(c: CanvasRenderingContext2D) {
    const sv = this.splashView;
    if (!sv) return;
    const W = this.W, H = this.H, u = this.u;
    const GRADE_FILL = ["#7dd3fc", "#34d399", "#38bdf8", "#c084fc", "#fbbf24", "#fb7185", "#fde047"];

    c.save();
    // 1) 수면 예고 물결(warn)
    for (const f of sv.fish) {
      if (f.phase !== "warn") continue;
      const x = f.launchX * W, y = f.launchY * H;
      const prog = 1 - clamp(f.warnLeft / Math.max(0.05, f.warnMax), 0, 1);
      const col = f.junk ? "#94a3b8" : f.gradeIdx >= 3 ? "#ffd84d" : "#38f8e0";
      const rx = (34 - 18 * prog) * u, ry = rx * 0.36;
      c.save();
      c.strokeStyle = alpha(col, 0.35 + 0.6 * prog);
      c.lineWidth = (2.2 + 1.8 * prog) * u;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.stroke();
      // 안쪽 보글 링
      c.strokeStyle = alpha("#ffffff", 0.25 + 0.55 * prog);
      c.lineWidth = 1.6 * u;
      c.beginPath();
      c.ellipse(x, y, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
      c.stroke();
      // 발사 직전 위쪽 물기둥 번쩍 예고
      if (prog > 0.65) {
        const k = (prog - 0.65) / 0.35;
        const g = c.createLinearGradient(x, y, x, y - 34 * u * k);
        g.addColorStop(0, alpha(col, 0.65 * k));
        g.addColorStop(1, alpha(col, 0));
        c.fillStyle = g;
        c.fillRect(x - 6 * u, y - 34 * u * k, 12 * u, 34 * u * k);
      }
      c.restore();
    }

    // 2) 공중 포물선 개체(air) & 방금 잡힌 이펙트(caught)
    for (const f of sv.fish) {
      if (f.phase !== "air" && f.phase !== "caught") continue;
      const x = f.x * W, y = f.y * H;
      const size = f.r * W * 1.15;
      const ang = Math.atan2(f.vy * H, f.vx * W);

      if (f.phase === "caught") {
        const k = clamp(f.fadeLeft / 0.55, 0, 1);
        const col = f.junk ? "#ff6b6b" : f.caughtPerfect ? "#ffe066" : "#5efce8";
        c.save();
        c.globalAlpha = k;
        c.strokeStyle = col;
        c.lineWidth = 3 * u;
        c.beginPath();
        c.arc(x, y, size * (1.2 + (1 - k) * 0.9), 0, Math.PI * 2);
        c.stroke();
        const label = f.junk ? "앗! 쓰레기" : f.caughtPerfect ? "PERFECT!" : "CATCH!";
        const ty = y - (1 - k) * 28 * u - 8 * u;
        c.font = `900 ${Math.round(15 * u)}px ${MICRO_FONT}`;
        c.textAlign = "center";
        c.lineJoin = "round";
        c.strokeStyle = "rgba(4, 16, 28, 0.85)";
        c.lineWidth = 3.6 * u;
        c.strokeText(label, x, ty);
        c.fillStyle = col;
        c.fillText(label, x, ty);
        c.restore();
        continue;
      }

      // 공중 물고기/쓰레기 본체
      c.save();
      // 정점 골든 구간 하이라이트 링
      if (f.apex && !f.junk) {
        const pulse = 0.82 + 0.18 * Math.sin(this.t * 20);
        c.strokeStyle = alpha("#ffe066", 0.9 * pulse);
        c.lineWidth = 3.2 * u;
        c.beginPath();
        c.arc(x, y, size * 1.18 * pulse, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = alpha("#fff5b8", 0.9);
        this.star4(c, x + size * 0.9, y - size * 0.85, 7.5 * u * pulse);
        c.fill();
      }

      // 물고기 뒤쪽 물방울 잔상
      if (!f.junk && !this.reduced) {
        for (let k = 1; k <= 3; k++) {
          const tx = x - f.vx * W * 0.022 * k, ty = y - f.vy * H * 0.022 * k;
          c.fillStyle = alpha(f.apex ? "#fff0a6" : "#ccf8ff", 0.45 - k * 0.12);
          c.beginPath();
          c.arc(tx, ty, (4.2 - k * 0.9) * u, 0, Math.PI * 2);
          c.fill();
        }
      }

      c.translate(x, y);
      c.rotate(ang);
      if (f.junk) {
        // 쓰레기 실루엣(어두운 깡통/부츠 + 붉은 경고 점선 테두리)
        c.fillStyle = "rgba(42, 48, 56, 0.92)";
        c.strokeStyle = "rgba(255, 110, 110, 0.88)";
        c.lineWidth = 2.2 * u;
        c.beginPath();
        c.roundRect(-size * 0.62, -size * 0.42, size * 1.24, size * 0.84, 6 * u);
        c.fill();
        c.stroke();
        // 경고 X 표시
        c.strokeStyle = "#ff8585";
        c.lineWidth = 2.4 * u;
        c.beginPath();
        c.moveTo(-size * 0.25, -size * 0.2); c.lineTo(size * 0.25, size * 0.2);
        c.moveTo(size * 0.25, -size * 0.2); c.lineTo(-size * 0.25, size * 0.2);
        c.stroke();
      } else {
        // 반짝이는 공중 점프 물고기 실루엣(등급별 컬러 + 꼬리 펄떡임 + 눈 하이라이트)
        const baseCol = GRADE_FILL[clamp(f.gradeIdx, 0, GRADE_FILL.length - 1)] ?? "#38bdf8";
        const wag = Math.sin(this.t * 28 + f.id * 1.9) * 0.22;
        // 외곽 글로우(shadowBlur 대신 가벼운 반투명 광채 타원 — 모바일 프레임 유지)
        c.fillStyle = alpha(f.apex ? "#ffe066" : baseCol, f.apex ? 0.3 : 0.2);
        c.beginPath();
        c.ellipse(0, 0, size * 1.15, size * 0.72, 0, 0, Math.PI * 2);
        c.fill();
        // 꼬리지느러미
        c.fillStyle = alpha(baseCol, 0.92);
        c.beginPath();
        c.moveTo(-size * 0.62, 0);
        c.lineTo(-size * 1.18, (-size * 0.48) + wag * size);
        c.lineTo(-size * 1.0, 0);
        c.lineTo(-size * 1.18, (size * 0.48) + wag * size);
        c.closePath();
        c.fill();
        // 몸통 그라데이션
        const bg = c.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
        bg.addColorStop(0, baseCol);
        bg.addColorStop(0.55, "#ffffff");
        bg.addColorStop(1, alpha(baseCol, 0.85));
        c.fillStyle = bg;
        c.beginPath();
        c.ellipse(0, 0, size * 0.78, size * 0.42, 0, 0, Math.PI * 2);
        c.fill();
        // 등지느러미
        c.fillStyle = alpha(baseCol, 0.9);
        c.beginPath();
        c.moveTo(-size * 0.18, -size * 0.36);
        c.quadraticCurveTo(size * 0.12, -size * 0.78, size * 0.32, -size * 0.32);
        c.closePath();
        c.fill();
        // 눈
        c.fillStyle = "#0f172a";
        c.beginPath();
        c.arc(size * 0.42, -size * 0.08, size * 0.1, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(size * 0.45, -size * 0.11, size * 0.04, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // 3) 후르츠닌자식 뜰채 슬래시 호(slashes)
    for (const a of sv.slashes) {
      const k = clamp(a.left / Math.max(0.01, a.max), 0, 1);
      const x0 = a.x0 * W, y0 = a.y0 * H, x1 = a.x1 * W, y1 = a.y1 * H;
      const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
      const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const bend = Math.min(24 * u, len * 0.16);
      const col = a.junkHit ? "#ff6b6b" : a.perfect || a.hits >= 2 ? "#ffe066" : "#4efce8";
      c.save();
      c.lineCap = "round";
      // 넓은 반투명 광채 호
      c.strokeStyle = alpha(col, 0.28 * k);
      c.lineWidth = (22 * u) * k;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(mx + nx * bend, my + ny * bend, x1, y1);
      c.stroke();
      // 외곽 컬러 호
      c.strokeStyle = alpha(col, 0.85 * k);
      c.lineWidth = (11 * u) * k;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(mx + nx * bend, my + ny * bend, x1, y1);
      c.stroke();
      // 중앙 화이트 코어
      c.strokeStyle = alpha("#ffffff", 0.95 * k);
      c.lineWidth = (4.5 * u) * k;
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(mx + nx * bend, my + ny * bend, x1, y1);
      c.stroke();
      // 끝단 뜰채 스윙 잔상
      if (k > 0.35) {
        this.netPic(c, x1, y1, W * 0.22 * (0.85 + 0.25 * k), Math.atan2(dy, dx) * 0.35, k * 0.85);
      }
      c.restore();
    }

    // 4) 실시간 손가락 스와이프 리본(swipe)
    if (sv.swipe.length >= 2) {
      c.save();
      c.lineCap = "round";
      c.lineJoin = "round";
      const col = sv.stunLeft > 0 ? "#ff6b6b" : sv.combo >= 2 ? "#ffe066" : "#5efce8";
      for (let i = 1; i < sv.swipe.length; i++) {
        const frac = i / (sv.swipe.length - 1);
        c.strokeStyle = alpha(col, 0.18 + 0.72 * frac);
        c.lineWidth = (2 + 9 * frac) * u;
        c.beginPath();
        c.moveTo(sv.swipe[i - 1].x * W, sv.swipe[i - 1].y * H);
        c.lineTo(sv.swipe[i].x * W, sv.swipe[i].y * H);
        c.stroke();
      }
      c.restore();
    }
    c.restore();
  }

  /** 테스트용 — 지금 그리는 것의 개수 */
  counts() {
    return { drops: this.drops.length, rings: this.rings.length, foam: this.foam.length, bobOn: this.bob.on, fishOn: this.fish.on, flying: !!this.fly, leaping: !!this.leap, rays: this.rays.to, bobX: this.bob.x, bobY: this.bob.y };
  }
}
