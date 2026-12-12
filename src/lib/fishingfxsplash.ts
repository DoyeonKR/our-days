/* 뜰채 공중 베기(v5)의 그림 — 낚시터 캔버스(fishingfx.FishFx) 위에 한 겹. 판정은 없다(lib/fishsplash 가 정한다).
 *  · 물고기는 도감 그림 그대로 몸을 펄떡이며 난다. 엔진은 33ms 마다 자리를 주고, 사이는 속도로 이어 그린다(splashSlow — 얼음 · 대물 · 멈칫까지 같은 박자).
 *  · 날(손가락 궤적)은 손가락 사건에서 바로 받는다 — 엔진 박자를 기다리면 손보다 늦어 보인다.
 *  · 벤 물고기는 물방울째 바구니로 날아가고, 튄 물이 화면에 얼룩으로 남았다 흘러내린다.
 * 캔버스 금기는 같다: 그림자 번짐 · 필터 없음, 입자 상한, 시간은 step 으로만. */
import { SPLASH_WATER_Y, type SplashEvent, type SplashFish } from "./fishsplash.ts";

export type SplashView = {
  fish: (Pick<SplashFish, "id" | "kind" | "phase" | "warnLeft" | "warnMax" | "launchX" | "x" | "y" | "vx" | "vy" | "g" | "len" | "spin" | "apex" | "gradeIdx" | "hp" | "maxHp"> & { art: string })[];
  slow: number; dull: boolean; stun: boolean; ice: boolean; rush: boolean; boss: boolean;
};
type Env = { W: number; H: number; u: number; t: number; reduced: boolean; rnd: () => number; img: (key: string) => CanvasImageSource | null; net: (c: CanvasRenderingContext2D, x: number, y: number, size: number, ang: number, a: number) => void };
type Bit = { x: number; y: number; vx: number; vy: number; g: number; r: number; life: number; max: number; col: string; star: boolean };
type Blot = { x: number; y: number; r: number; life: number; max: number; col: string; pts: number[]; dots: number[] };
type Cut = { x: number; y: number; ang: number; len: number; life: number; max: number; col: string };
type Pop = { x: number; y: number; text: string; size: number; life: number; max: number; col: string };
type Fly = { art: string; x: number; y: number; len: number; flip: boolean; life: number; max: number; spin: number };

export const FX_SPLASH_MAX = { bits: 160, blots: 9, cuts: 14, pops: 8, flies: 14, blade: 18 } as const;
const BLADE_LIFE = 0.16;
const TINT = ["#8fe3ff", "#8ff0c8", "#7cc8ff", "#d0a8ff", "#ffd36b", "#ff9db0", "#ffe98a", "#ffffff"];
const FONT = '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif';
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const tint = (g: number) => TINT[clamp(Math.round(g), 0, TINT.length - 1)];
const rgba = (hex: string, a: number) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${clamp(a, 0, 1).toFixed(3)})`;
const push = <T,>(list: T[], v: T, max: number) => { if (list.length >= max) list.shift(); list.push(v); };

export class FxSplashLayer {
  private view: SplashView | null = null;
  private since = 0;
  private bits: Bit[] = [];
  private blots: Blot[] = [];
  private cuts: Cut[] = [];
  private pops: Pop[] = [];
  private flies: Fly[] = [];
  private blade: { x: number; y: number; age: number }[] = [];
  private flash = { a: 0, col: "#ffffff" };
  private shade = 0;
  private cold = 0;

  counts() { return { bits: this.bits.length, blots: this.blots.length, cuts: this.cuts.length, pops: this.pops.length, flies: this.flies.length, blade: this.blade.length }; }

  set(v: SplashView | null) {
    this.view = v;
    this.since = 0;
    if (!v) this.blade = [];
  }
  clear() {
    this.set(null);
    this.bits = []; this.blots = []; this.cuts = []; this.pops = []; this.flies = [];
    this.flash.a = 0; this.shade = 0; this.cold = 0;
  }

  /** 손가락 — 댈 때(start) 새 날, 그 뒤는 이어 긋는다 */
  bladeAt(x: number, y: number, start: boolean) {
    if (start) this.blade = [];
    push(this.blade, { x, y, age: 0 }, FX_SPLASH_MAX.blade);
  }

  private spray(e: Env, x: number, y: number, n: number, speed: number, col: string, ang: number | null, star = false, both = true) {
    const k = e.reduced ? 0.35 : 1;
    for (let i = 0; i < n * k; i++) {
      const a = ang === null ? e.rnd() * 6.283 : ang + (e.rnd() - 0.5) * 1.1 + (both && i % 2 ? Math.PI : 0);
      const v = speed * (0.3 + e.rnd() * 0.9) * e.u, max = 0.35 + e.rnd() * 0.4;
      push(this.bits, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50 * e.u, g: 620 * e.u, r: (1.4 + e.rnd() * 3) * e.u, life: max, max, col: i % 3 ? col : "#ffffff", star: star && i % 2 === 0 }, FX_SPLASH_MAX.bits);
    }
  }
  private blot(e: Env, x: number, y: number, r: number, col: string) {
    if (e.reduced) return;
    const pts = Array.from({ length: 14 }, (_, i) => (i % 2 ? 0.62 : 0.85) + e.rnd() * 0.4);
    const dots: number[] = [];
    for (let i = 0; i < 6; i++) dots.push(e.rnd() * 6.283, 1.15 + e.rnd() * 0.9, 0.06 + e.rnd() * 0.13);
    push(this.blots, { x, y, r, life: 1.5, max: 1.5, col, pts, dots }, FX_SPLASH_MAX.blots);
  }
  private pop(e: Env, x: number, y: number, text: string, size: number, col: string, max = 0.75) {
    push(this.pops, { x: clamp(x, e.W * 0.2, e.W * 0.8), y: clamp(y, e.H * 0.16, e.H * 0.8), text, size: size * e.u, life: max, max, col }, FX_SPLASH_MAX.pops);
  }

  /** 엔진 사건 하나 — caught 면 그 물고기가 바구니로 날아간다 */
  event(e: Env, ev: SplashEvent, caught?: { art: string; len: number; flip: boolean }) {
    const x = ev.x * e.W, y = ev.y * e.H, wy = SPLASH_WATER_Y * e.H, col = tint(ev.gradeIdx), up = -Math.PI / 2;
    const cut = (len: number, c: string) => push(this.cuts, { x, y, ang: ev.ang, len: len * e.u, life: 0.24, max: 0.24, col: c }, FX_SPLASH_MAX.cuts);
    if (ev.kind === "launch") this.spray(e, x, wy, ev.n ? 34 : 12, ev.n ? 330 : 210, "#d8f6ff", up, false, false);
    else if (ev.kind === "catch" || ev.kind === "perfect") {
      const gold = ev.kind === "perfect";
      cut(gold ? 190 : 150, gold ? "#ffe27a" : col);
      this.spray(e, x, y, gold ? 24 : 16, gold ? 380 : 300, gold ? "#ffe27a" : col, ev.ang, gold);
      this.blot(e, x, y, (gold ? 46 : 36) * e.u, gold ? "#ffe9a3" : col);
      this.pop(e, x, y - 22 * e.u, gold ? "정점! +15" : "+10", gold ? 17 : 14, gold ? "#ffe27a" : "#ffffff", 0.6);
    } else if (ev.kind === "combo") {
      this.pop(e, x, y - 48 * e.u, `${ev.n}마리 한 번에!`, 20 + Math.min(10, ev.n * 2), "#ffd23f", 0.95);
      this.spray(e, x, y, 14, 420, "#ffd23f", null, true);
    } else if (ev.kind === "junk") {
      cut(160, "#ff5a5a");
      this.spray(e, x, y, 26, 400, "#ff8a70", null);
      this.flash = { a: 0.4, col: "#ff2d2d" };
      this.pop(e, x, y - 24 * e.u, "쓰레기!", 20, "#ff8a8a", 0.9);
    } else if (ev.kind === "miss") {
      this.spray(e, x, wy, 9, 170, "#bfe9f7", up, false, false);
      this.pop(e, x, wy - 14 * e.u, "놓침", 14, "#ff9a9a", 0.7);
    } else if (ev.kind === "ice") {
      this.flash = { a: 0.32, col: "#bfeaff" };
      this.pop(e, x, y - 46 * e.u, "얼음! 느려져요", 20, "#bfeaff", 1);
      this.spray(e, x, y, 22, 300, "#d8f4ff", null, true);
    } else if (ev.kind === "gold") {
      this.flash = { a: 0.34, col: "#ffe27a" };
      this.spray(e, x, y, 34, 460, "#ffd23f", null, true);
    } else if (ev.kind === "boss") this.flash = { a: 0.2, col: "#ffffff" };
    else if (ev.kind === "hit") {
      cut(260, "#ffffff");
      this.spray(e, x, y, 18, 420, col, ev.ang, true);
      this.blot(e, x + (e.rnd() - 0.5) * 60 * e.u, y + (e.rnd() - 0.5) * 60 * e.u, 34 * e.u, col);
    } else if (ev.kind === "win") {
      cut(420, "#ffe27a");
      this.spray(e, x, y, 60, 560, "#ffe27a", null, true);
      this.blot(e, x, y, 84 * e.u, col);
      this.flash = { a: 0.55, col: "#ffffff" };
    }
    const life = ev.kind === "win" ? 0.9 : 0.62;
    if (caught) push(this.flies, { ...caught, x, y, life, max: life, spin: ev.kind === "win" ? 0.5 : (e.rnd() - 0.5) * 9 }, FX_SPLASH_MAX.flies);
  }

  step(dt: number) {
    this.since += dt;
    const age = <T extends { life: number }>(l: T[]) => { for (const v of l) v.life -= dt; return l.filter((v) => v.life > 0); };
    for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += b.g * dt; }
    this.bits = age(this.bits);
    this.blots = age(this.blots);
    this.cuts = age(this.cuts);
    this.pops = age(this.pops);
    this.flies = age(this.flies);
    for (const p of this.blade) p.age += dt;
    this.blade = this.blade.filter((p) => p.age < BLADE_LIFE);
    this.flash.a = Math.max(0, this.flash.a - dt * 1.5);
    const to = (now: number, want: number, rate: number) => now + clamp(want - now, -dt * rate, dt * rate);
    this.shade = to(this.shade, this.view ? (this.view.boss ? 1 : 0.5) : 0, 2);
    this.cold = to(this.cold, this.view?.ice ? 1 : 0, 4);
  }

  /** 몸을 세로 조각으로 잘라 물결치게 — 그림 한 장이 펄떡인다(머리가 오른쪽, 꼬리로 갈수록 크게) */
  private flop(c: CanvasRenderingContext2D, img: CanvasImageSource, L: number, wag: number, amp: number, n: number) {
    const iw = (img as HTMLImageElement).naturalWidth || 192, ih = (img as HTMLImageElement).naturalHeight || 192;
    for (let i = 0; i < n; i++) {
      const k = i / n, back = 1 - k, extra = i < n - 1 ? 0.6 : 0;
      const off = Math.sin(wag - back * 2.4) * amp * L * back * back;
      c.drawImage(img, iw * k, 0, iw / n + (iw * extra) / L, ih, -L / 2 + L * k, -L / 2 + off, L / n + extra, L);
    }
  }
  private halo(c: CanvasRenderingContext2D, r: number, col: string, a: number) {
    const g = c.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
    g.addColorStop(0, rgba(col, a));
    g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, 6.283);
    c.fill();
  }
  private spark(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.beginPath();
    c.moveTo(x + r, y);
    for (let i = 1; i < 8; i++) { const a = (i * Math.PI) / 4, k = i % 2 ? r * 0.3 : r; c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    c.closePath();
    c.fill();
  }
  private dot(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.beginPath();
    c.arc(x, y, Math.max(0, r), 0, 6.283);
    c.fill();
  }

  draw(c: CanvasRenderingContext2D, e: Env) {
    const v = this.view, { W, H, u } = e, wy = SPLASH_WATER_Y * H;
    if (!v && !this.bits.length && !this.blots.length && !this.flies.length && !this.pops.length && this.flash.a <= 0 && this.shade <= 0) return;
    c.save();
    // 배경을 눌러 물고기가 도드라지게 — 대물 때는 더 어둡게
    if (this.shade > 0.01) {
      const g = c.createRadialGradient(W / 2, H * 0.45, W * 0.25, W / 2, H * 0.45, Math.hypot(W, H) * 0.62);
      g.addColorStop(0, rgba("#02101c", 0.12 * this.shade));
      g.addColorStop(1, rgba("#02101c", 0.74 * this.shade));
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (this.cold > 0.01) { c.fillStyle = rgba("#7fd0ff", 0.2 * this.cold); c.fillRect(0, 0, W, H); }
    if (v?.rush) { c.fillStyle = rgba("#ffcf4a", e.reduced ? 0.08 : 0.07 + 0.03 * Math.sin(e.t * 12)); c.fillRect(0, 0, W, H); }

    this.drawBlots(c, u);
    if (v) {
      const k = Math.min(0.06, this.since) * v.slow;
      for (const f of v.fish) if (f.phase === "warn") this.warn(c, e, f, wy);
      for (const f of v.fish) {
        if (f.phase !== "air") continue;
        const h = clamp((SPLASH_WATER_Y - f.y) / 0.6, 0, 1), r = f.len * W * (0.42 - 0.2 * h);
        c.fillStyle = `rgba(0,18,32,${(0.3 - 0.2 * h).toFixed(3)})`;
        c.beginPath();
        c.ellipse((f.x + f.vx * k) * W, wy + 6 * u, r, r * 0.24, 0, 0, 6.283);
        c.fill();
      }
      for (const f of v.fish) if (f.phase === "air") this.body(c, e, f, k);
    }

    // 벤 물고기 — 물방울에 싸여 바구니(화면 아래 가운데)로
    for (const f of this.flies) {
      const p = 1 - f.life / f.max, q = p * p, img = e.img(f.art);
      const x = f.x + (W / 2 - f.x) * q, y = f.y + (H * 1.04 - f.y) * q - Math.sin(p * Math.PI) * 46 * u, L = f.len * W * (1 - 0.55 * p);
      c.save();
      c.globalAlpha = 1 - q * 0.5;
      c.translate(x, y);
      c.fillStyle = rgba("#c9f3ff", 0.26);
      c.strokeStyle = rgba("#ffffff", 0.75);
      c.lineWidth = 1.6 * u;
      c.beginPath();
      c.arc(0, 0, L * 0.56, 0, 6.283);
      c.fill();
      c.stroke();
      c.rotate(f.spin * p);
      if (f.flip) c.scale(-1, 1);
      if (img) c.drawImage(img, -L / 2, -L / 2, L, L);
      c.restore();
    }

    // 베인 자리 — 양끝이 뾰족한 빛줄기
    for (const s of this.cuts) {
      const p = 1 - s.life / s.max, L = s.len * (0.5 + 0.5 * Math.min(1, p * 4)), w = 9 * u * (1 - p);
      c.save();
      c.translate(s.x, s.y);
      c.rotate(s.ang);
      for (const [m, col, a] of [[1.9, s.col, 0.55], [1, "#ffffff", 1]] as const) {
        c.fillStyle = rgba(col, a * (1 - p * p));
        c.beginPath();
        c.moveTo(-L / 2, 0);
        c.quadraticCurveTo(0, -w * m, L / 2, 0);
        c.quadraticCurveTo(0, w * m, -L / 2, 0);
        c.fill();
      }
      c.restore();
    }
    for (const b of this.bits) {
      c.fillStyle = rgba(b.col, b.life / b.max);
      if (b.star) this.spark(c, b.x, b.y, b.r * 2.2); else this.dot(c, b.x, b.y, b.r);
    }
    this.drawBlade(c, e);

    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    for (const t of this.pops) {
      const p = 1 - t.life / t.max, s = e.reduced ? 1 : p < 0.18 ? 0.5 + (p / 0.18) * 0.75 : 1.25 - Math.min(1, (p - 0.18) / 0.14) * 0.25;
      c.save();
      c.globalAlpha = Math.min(1, (1 - p) * 3);
      c.translate(t.x, t.y - p * 26 * u);
      c.scale(s, s);
      c.font = `900 ${Math.round(t.size)}px ${FONT}`;
      c.strokeStyle = "rgba(3,18,30,.9)";
      c.lineWidth = t.size * 0.26;
      c.strokeText(t.text, 0, 0);
      c.fillStyle = t.col;
      c.fillText(t.text, 0, 0);
      c.restore();
    }
    if (this.flash.a > 0.01 && !e.reduced) { c.fillStyle = rgba(this.flash.col, this.flash.a); c.fillRect(0, 0, W, H); }
    c.restore();
  }

  private drawBlots(c: CanvasRenderingContext2D, u: number) {
    for (const b of this.blots) {
      const k = b.life / b.max, drop = (1 - k) * 26 * u, n = b.pts.length;
      c.fillStyle = rgba(b.col, 0.42 * Math.min(1, k * 1.6));
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * 6.283, r = b.r * b.pts[i % n];
        const px = b.x + Math.cos(a) * r, py = b.y + drop + Math.sin(a) * r * (Math.sin(a) > 0 ? 1.5 - k * 0.5 : 1);
        if (i) c.quadraticCurveTo(b.x + Math.cos(a - 0.22) * r * 1.12, b.y + drop + Math.sin(a - 0.22) * r * 1.12, px, py);
        else c.moveTo(px, py);
      }
      c.fill();
      for (let i = 0; i < b.dots.length; i += 3) this.dot(c, b.x + Math.cos(b.dots[i]) * b.r * b.dots[i + 1], b.y + drop + Math.sin(b.dots[i]) * b.r * b.dots[i + 1], b.r * b.dots[i + 2]);
    }
  }

  /** 예고 — 물이 부풀고 거품이 인다. 쓰레기는 붉다 */
  private warn(c: CanvasRenderingContext2D, e: Env, f: SplashView["fish"][number], wy: number) {
    const u = e.u, p = 1 - clamp(f.warnLeft / f.warnMax, 0, 1), x = f.launchX * e.W, big = f.kind === "boss" ? 2.6 : 1;
    const col = f.kind === "junk" ? "#ff6a5a" : f.kind === "ice" ? "#a9e6ff" : f.kind === "gold" || f.kind === "bonus" ? "#ffd23f" : "#e2fbff";
    c.lineWidth = (1.6 + p * 1.6) * u * Math.sqrt(big);
    for (let i = 0; i < 3; i++) {
      const q = (p * 1.5 + i / 3) % 1;
      c.strokeStyle = rgba(col, (1 - q) * (0.35 + 0.6 * p));
      c.beginPath();
      c.ellipse(x, wy, (8 + q * 30) * u * big, (3 + q * 10) * u * big, 0, 0, 6.283);
      c.stroke();
    }
    c.fillStyle = rgba(col, 0.75);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + f.id, r = (1.2 + ((i * 7 + f.id) % 5) * 0.3) * u * big * p;
      this.dot(c, x + Math.cos(a) * 14 * u * big * p, wy - Math.abs(Math.sin(e.t * 14 + a)) * 9 * u * big * p, r);
    }
  }

  private body(c: CanvasRenderingContext2D, e: Env, f: SplashView["fish"][number], k: number) {
    const { W, H, u } = e;
    const x = (f.x + f.vx * k) * W, y = (f.y + f.vy * k + 0.5 * f.g * k * k) * H, L = f.len * W;
    const img = e.img(f.art), junk = f.kind === "junk", boss = f.kind === "boss", gold = f.kind === "gold";
    const beat = e.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(e.t * 12 + f.id);
    c.save();
    c.translate(x, y);
    if (junk) this.halo(c, L * 0.78, "#ff3b30", 0.4 + 0.3 * beat);
    else if (boss) this.halo(c, L * 0.72, tint(f.gradeIdx), 0.55);
    else if (f.kind === "ice") this.halo(c, L * 0.8, "#8fdcff", 0.75);
    else if (gold || f.kind === "bonus") this.halo(c, L * (gold ? 0.9 : 0.62), "#ffc928", gold ? 0.85 : 0.5);
    else this.halo(c, L * 0.58, "#ffffff", f.apex ? 0.62 : 0.32);

    // 정점 — 지금 베면 덤
    if (f.apex && !junk && !boss) {
      c.strokeStyle = rgba("#ffe27a", 0.65 + 0.3 * beat);
      c.lineWidth = 2.2 * u;
      c.beginPath();
      c.arc(0, 0, L * 0.52, 0, 6.283);
      c.stroke();
    }

    c.save();
    if (junk) c.rotate(e.reduced ? 0 : e.t * f.spin);
    else {
      const pitch = boss ? Math.sin(e.t * 2.2) * 0.25 + clamp(f.vy, -0.6, 0.6) * 0.5 : clamp(Math.atan2(f.vy * H, Math.abs(f.vx) * W + 0.12 * W), -1.25, 1.25);
      if (f.vx < 0) c.scale(-1, 1);
      c.rotate(pitch);
    }
    if (img && junk) c.drawImage(img, -L / 2, -L / 2, L, L);
    else if (img) this.flop(c, img, L, e.reduced ? 0 : e.t * (boss ? 15 : 22) + f.id, boss ? 0.16 : 0.2, boss ? 16 : 9);
    else {
      // 그림이 오기 전 — 실루엣
      c.fillStyle = junk ? "#4a3b3b" : "#d9f4ff";
      c.beginPath();
      c.ellipse(0, 0, L * 0.4, L * (junk ? 0.32 : 0.17), 0, 0, 6.283);
      c.fill();
      if (!junk) {
        c.beginPath();
        c.moveTo(-L * 0.34, 0);
        c.lineTo(-L * 0.54, -L * 0.16);
        c.lineTo(-L * 0.54, L * 0.16);
        c.closePath();
        c.fill();
      }
    }
    c.restore();

    if (junk) {
      // 베면 안 되는 것 — 붉은 금지 고리
      c.strokeStyle = rgba("#ff4b3e", 0.75 + 0.25 * beat);
      c.lineWidth = 3.4 * u;
      c.beginPath();
      c.arc(0, 0, L * 0.6, 0, 6.283);
      c.moveTo(-L * 0.42, -L * 0.42);
      c.lineTo(L * 0.42, L * 0.42);
      c.stroke();
    } else if (f.kind === "ice") {
      c.strokeStyle = rgba("#eafaff", 0.9);
      c.lineWidth = 2 * u;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + (e.reduced ? 0 : e.t * 0.6);
        c.beginPath();
        c.moveTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5);
        c.lineTo(Math.cos(a) * L * 0.64, Math.sin(a) * L * 0.64);
        c.stroke();
      }
    } else if (gold) {
      c.fillStyle = "#fff6c9";
      for (let i = 0; i < 4; i++) { const a = (e.reduced ? 0 : e.t * 2) + i * 1.57; this.spark(c, Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.4, (4 + 3 * beat) * u); }
    } else if (boss) {
      // 남은 힘 — 몸 둘레의 마디
      const gap = 0.09, seg = (Math.PI * 1.5) / f.maxHp;
      c.lineWidth = 5 * u;
      c.lineCap = "round";
      for (let i = 0; i < f.maxHp; i++) {
        const a = Math.PI * 0.75 + i * seg;
        c.strokeStyle = i < f.hp ? "#ffe27a" : "rgba(255,255,255,.2)";
        c.beginPath();
        c.arc(0, 0, L * 0.56, a + gap / 2, a + seg - gap / 2);
        c.stroke();
      }
    }
    c.restore();
  }

  /** 날 — 꼬리는 가늘고 끝으로 갈수록 굵다가 뾰족해지는 리본 + 끝의 뜰채 */
  private drawBlade(c: CanvasRenderingContext2D, e: Env) {
    const pts = this.blade, v = this.view;
    if (!v || pts.length < 2) return;
    const { W, H, u } = e, col = v.stun ? "#ff5a5a" : v.dull ? "#9fb4c2" : v.rush ? "#ffd23f" : v.ice ? "#a9e6ff" : "#7df3ff";
    const ribbon = (w: number, fill: string) => {
      const a: number[] = [], b: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)];
        const dx = (q.x - p.x) * W, dy = (q.y - p.y) * H, l = Math.hypot(dx, dy) || 1;
        const k = i / (pts.length - 1), life = 1 - pts[i].age / BLADE_LIFE;
        const half = w * u * Math.sin(Math.min(1, k * 1.12) * Math.PI * 0.86) * (0.35 + 0.65 * life) * (v.dull ? 0.5 : 1);
        a.push(pts[i].x * W - (dy / l) * half, pts[i].y * H + (dx / l) * half);
        b.push(pts[i].x * W + (dy / l) * half, pts[i].y * H - (dx / l) * half);
      }
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
      for (let i = b.length - 2; i >= 0; i -= 2) c.lineTo(b[i], b[i + 1]);
      c.closePath();
      c.fill();
    };
    ribbon(17, rgba(col, 0.28));
    ribbon(10, rgba(col, 0.85));
    ribbon(5, "rgba(255,255,255,.95)");
    const tip = pts[pts.length - 1], prev = pts[Math.max(0, pts.length - 3)];
    e.net(c, tip.x * W, tip.y * H, W * 0.24, Math.atan2((tip.y - prev.y) * H, (tip.x - prev.x) * W) * 0.35, v.stun ? 0.35 : 0.92);
  }
}
