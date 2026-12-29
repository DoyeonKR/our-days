/* 릴에 붙은 것(2026-12-29) — 게 · 리본장어 · 가시복이 내 릴 위에서 움직이고, 손가락으로 떼어 낸다. 때와 방해는 duelplay 가 정하고, 여기는 그 자리에서의 움직임 · 손짓 · 그리기만.
 * 릴을 감는 손가락을 빼앗지 않는다 — 누른 손가락은 릴에도 그대로 간다. 게와 가시복은 새로 누른 손가락이면 어느 손가락이든 듣는다(한 손으로도 잠깐 떼었다 눌러 뗄 수 있게). */
import { BURST_S, HOLD_S, LEAVE_S, PUFF_POKES, type Cling, type Kind } from "./duelplay.ts";

export type Sheets = Partial<Record<Kind, CanvasImageSource>>;
/** 그림 한 줄의 칸 수 · 한 칸 크기(px) — design/aqua3d-review/tools/duelart 가 굽는다 */
export const CELLS = 6, CELL = 256;
/** 게를 이만큼(릴 지름의 몫) 끌어내면 떨어진다 · 게를 잡는 넓이 */
export const PULL = 0.5, GRAB = 0.31;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
type Drop = { x: number; y: number; u: number; v: number; r: number; t: number };

export class ReelCritter {
  /** 릴 한가운데와 지름(px) */
  x = 0; y = 0; d = 1; pokes = 0;
  private still: boolean; private n = 0; private kind: Kind = "crab"; private c: Cling | null = null; private hold = -1; private px = 0; private py = 0; private ox = 0; private oy = 0; private vx = 0; private vy = 0; private turn = 0; private poke = 9; private eel = { good: 1 as 1 | -1, k: 0 }; private busy = 0; private drops: Drop[] = []; private popped = false; private time = 0;
  constructor(still = false) { this.still = still; }
  place(x: number, y: number, d: number) { this.x = x; this.y = y; this.d = d; }
  /** 가시복이 부푼 만큼(0 ~ 1) — 누르면 조금 꺼진다 */
  get swell() { const c = this.c; return c ? clamp((Math.min(c.t, HOLD_S.puff) / HOLD_S.puff) ** 0.8 - this.pokes * 0.13, 0, 1) : 0; }
  /** 누르기 — grab 게를 잡았다 · poke 가시복을 눌렀다 · clear 세 번째라 떨어졌다 */
  press(id: number, x: number, y: number): "none" | "grab" | "poke" | "clear" {
    const c = this.c; if (!c || c.off !== null) return "none"; const r = Math.hypot(x - this.x - this.ox, y - this.y - this.oy);
    if (c.kind === "crab") { if (r > Math.max(38, this.d * GRAB)) return "none"; this.hold = id; this.px = x - this.ox; this.py = y - this.oy; this.vx = this.vy = 0; return "grab"; }
    if (c.kind !== "puff" || r > Math.max(44, this.d * (0.26 + 0.3 * this.swell))) return "none"; this.pokes++; this.poke = 0; this.splash(x, y, 7, 1); return this.pokes >= PUFF_POKES ? "clear" : "poke";
  }
  /** 끌기 — 방금 릴 밖으로 끌려 나왔으면 true */
  move(id: number, x: number, y: number): boolean {
    if (id !== this.hold || this.c?.kind !== "crab" || this.c.off !== null) return false; const nx = x - this.px, ny = y - this.py; this.vx = this.vx * 0.6 + (nx - this.ox) * 0.4; this.vy = this.vy * 0.6 + (ny - this.oy) * 0.4; this.ox = nx; this.oy = ny; this.busy = 1; if (Math.hypot(nx, ny) < this.d * PULL) return false; this.hold = -1; return true;
  }
  lift(id: number) { if (id === this.hold) this.hold = -1; }
  /** 한 프레임 — c 지금 붙은 것 · n 몇 번째 던진 것 · eel 장어의 감기는 쪽과 풀린 몫 · sense 릴을 도는 쪽 */
  step(c: Cling | null, n: number, eel: { good: 1 | -1; k: number } | null, sense: number, dt: number) {
    if (c && n !== this.n) { this.n = n; this.kind = c.kind; this.pokes = 0; this.poke = 9; this.hold = -1; this.ox = this.oy = this.vx = this.vy = this.turn = 0; this.eel = { good: 1, k: 0 }; this.popped = false; this.drops = []; }
    this.c = c; this.time += dt; this.poke += dt; this.busy = Math.max(0, this.busy - dt * 2); if (eel) this.eel = eel; if (!c) return;
    if (c.kind === "eel" && c.off === null) this.turn += sense * dt * (sense === this.eel.good ? 5.2 : 2.6); // 감던 쪽이면 릴과 함께 미끄러지고, 거꾸로면 술술 풀린다
    if (c.off === null) { if (this.hold < 0 && c.kind === "crab") { const k = Math.exp(-dt * 11); this.ox *= k; this.oy *= k; } } // 놓치면 도로 기어 와 문다
    else if (!this.popped) { this.popped = true; if (c.kind === "puff") this.splash(this.x, this.y, c.wiped ? 10 : 34, c.wiped ? 1.1 : 2.6); }
    for (const p of this.drops) { p.t += dt; p.x += p.u * dt; p.y += p.v * dt; p.v += 900 * dt; } this.drops = this.drops.filter((p) => p.t < 0.7);
  }
  private splash(x: number, y: number, n: number, k: number) { if (this.still) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, w = (90 + Math.random() * 190) * k; this.drops.push({ x, y, u: Math.cos(a) * w, v: Math.sin(a) * w - 90, r: 2 + Math.random() * 4 * Math.sqrt(k), t: Math.random() * 0.12 }); } }
  private cell(g: CanvasRenderingContext2D, im: CanvasImageSource | undefined, i: number, x: number, y: number, w: number, rot: number, sx = 1, sy = 1, alpha = 1) { if (!im || alpha <= 0.01) return; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(sx, sy); g.drawImage(im, clamp(Math.round(i), 0, CELLS - 1) * CELL, 0, CELL, CELL, -w / 2, -w / 2, w, w); g.restore(); }
  /** 그리기 — g 는 이미 CSS px 로 맞춘 판(반쪽 화면) */
  draw(g: CanvasRenderingContext2D, sheets: Sheets) {
    const c = this.c; if (!c) return; const { x, y, d, still } = this, im = sheets[c.kind], t = c.t, off = c.off, land = still ? 1 : 1 + 0.75 * Math.max(0, 1 - t / 0.16) - 0.12 * Math.sin(clamp((t - 0.16) / 0.22, 0, 1) * Math.PI), a = clamp(t / 0.06, 0, 1), out = off === null ? 0 : off / LEAVE_S;
    if (c.kind === "crab") {
      const w = d * 1.12, held = this.hold >= 0, wig = still ? 0 : Math.sin(this.time * (held ? 34 : 9)) * (held ? 0.16 : 0.07), fr = still ? 0 : (this.time * (held || this.busy > 0.3 ? 26 : 12)) % CELLS | 0;
      if (off === null) { g.save(); g.globalAlpha = 0.28 * a; g.fillStyle = "#04121f"; g.beginPath(); g.ellipse(x + this.ox, y + this.oy + d * 0.07, w * 0.2, w * 0.15, 0, 0, 7); g.fill(); g.restore(); this.cell(g, im, fr, x + this.ox, y + this.oy - (held ? 6 : 0), w * land * (held ? 1.08 : 1), wig + clamp(this.ox / d, -1, 1) * 0.5, 1, 1, a); }
      else if (still) this.cell(g, im, 0, x + this.ox, y + this.oy, w, 0, 1, 1, 1 - out * 3);
      else { const s = this.ox + this.vx >= 0 ? 1 : -1, u = c.wiped ? clamp(this.vx * 26, -380, 380) + s * 60 : 70, v = c.wiped ? clamp(this.vy * 26, -420, 80) - 160 : -190; this.cell(g, im, (this.time * 30) % CELLS | 0, x + this.ox + u * off, y + this.oy + v * off + 950 * off * off, w, s * off * 9, 1, 1, 1 - Math.max(0, out - 0.7) * 3.3); }
    } else if (c.kind === "eel") {
      /* 릴 원판 둘레만 감는다 — 바깥의 초록 · 빨강 눈금은 보여야 언제 쉴지 안다 */ const w = d * 0.88, k = this.eel.k; if (off !== null) { if (off < LEAVE_S) this.cell(g, im, 5, x, y + (still ? 0 : 520 * off * off - 60 * off), w * (1 + out * 0.25), this.turn + (still ? 0 : this.eel.good * off * 7), 1, 1, 1 - out * (still ? 3 : 1)); return; }
      const sq = still ? 1 : 1 + Math.sin(this.time * 7) * 0.012; this.cell(g, im, k * 4.6, x, y, w * land * (1 + k * 0.06) * sq, this.turn + (still ? 0 : Math.sin(this.time * 2.2) * 0.05), 1, 1, a); this.arrow(g, a);
    } else {
      const s = this.swell, w = d * (0.62 + 0.78 * s), q = still ? 0 : Math.exp(-this.poke * 9) * Math.sin(this.poke * 30 + 1.2) * 0.22, br = still ? 0 : Math.sin(this.time * (5 + 13 * s)) * 0.018 * (1 + 2 * s);
      if (off === null) this.cell(g, im, s * 5, x + (s > 0.86 && !still ? Math.sin(this.time * 60) * 2.4 : 0), y, w * land, 0.04 * Math.sin(this.time * 2), 1 + q + br, 1 - q + br, a);
      else if (still) this.cell(g, im, 0, x, y, d * 0.6, 0, 1, 1, 1 - out * 3);
      else { /* 바람 빠진 풍선처럼 — 물을 뿜으며 휘젓고 날아간다 */ const u = off, r = d * 1.5 * u; this.cell(g, im, clamp(3.2 - u * 9, 0, 5), x + Math.sin(u * 13) * r * 0.75, y - Math.abs(Math.sin(u * 8)) * r * 0.5 - u * d * 1.7, d * (0.95 - 0.55 * Math.min(1, u * 1.6)), u * 15, 1, 1, 1 - Math.max(0, out - 0.65) * 2.9); if (!c.wiped && u < BURST_S) { const f = clamp(1 - u / 0.3, 0, 1); g.save(); g.globalAlpha = f * 0.8; g.strokeStyle = "#e9fbff"; g.lineWidth = 10 * f + 1; g.beginPath(); g.arc(x, y, d * (0.4 + u * 2.2), 0, 7); g.stroke(); g.restore(); } }
    }
    for (const p of this.drops) { g.globalAlpha = clamp((0.7 - p.t) * 2.4, 0, 0.9); g.fillStyle = "#d9f6ff"; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  /** 감기는 쪽을 알려 주는 화살표 둘 — 그쪽으로 돈다 */
  private arrow(g: CanvasRenderingContext2D, a: number) {
    const dir = this.eel.good, r = this.d * 0.215, at = this.still ? 0 : this.time * 2.4 * dir; g.save(); g.translate(this.x, this.y); g.globalAlpha = a; g.lineCap = "round"; g.lineJoin = "round";
    for (const [color, w] of [["rgba(4,20,34,.82)", 13], ["#ffe07a", 7]] as const) for (let i = 0; i < 2; i++) { const s = at + i * Math.PI, e = s + dir * 1.75, hx = Math.cos(e) * r, hy = Math.sin(e) * r, tx = -Math.sin(e) * dir, ty = Math.cos(e) * dir, L = this.d * 0.085; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, s, e, dir < 0); g.stroke(); g.beginPath(); g.moveTo(hx - tx * L + Math.cos(e) * L, hy - ty * L + Math.sin(e) * L); g.lineTo(hx + tx * L * 0.6, hy + ty * L * 0.6); g.lineTo(hx - tx * L - Math.cos(e) * L, hy - ty * L - Math.sin(e) * L); g.stroke(); }
    g.restore();
  }
}

/** 릴 손가락이 도는 쪽 — 조금 떨리는 것으로는 안 바뀌고, 30도쯤 돌리면 바뀐다 */
export class Sense {
  now: -1 | 0 | 1 = 0; private last: number | null = null; private acc = 0;
  reset() { this.now = 0; this.last = null; this.acc = 0; }
  /** 릴 한가운데에서 본 손가락 각도(라디안) */
  feel(a: number): -1 | 0 | 1 { if (this.last !== null) { let d = a - this.last; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); this.acc = clamp(this.acc + d, -0.35, 0.35); if (this.acc > 0.12) this.now = 1; else if (this.acc < -0.12) this.now = -1; } this.last = a; return this.now; }
}
