// 격자로 바로 짓는 부품(2026-12-04) — 가오리 날개 · 거북 등딱지 · 게 다리 · 촉수처럼 얇거나 가늘고 긴 것. 거리 함수 조각(creature.mjs)은 얇은 판을 먹어 버린다.
import {crossV, nrm, sub, len, clamp, smooth, L3} from './deps.mjs';
import sharp from 'sharp';
export class Mesh {
  constructor(SIZE = 1024) { this.SIZE = SIZE; this.P = []; this.N = []; this.UV = []; this.I = []; this.W = []; this.img = new Float32Array(SIZE * SIZE * 3).fill(110); this.sh = []; this.y = 1; }
  /** 텍스처 칸 — 선반으로 쌓는다. 돌려주는 {x,y,w,h}(안쪽 1px 여백) */
  rect(w, h) { w = Math.ceil(w) + 4; h = Math.ceil(h) + 4; let s = this.sh.filter((q) => q.x + w <= this.SIZE && h <= q.h).sort((a, b) => a.h - b.h)[0]; if (!s) { if (this.y + h > this.SIZE) throw Error(`텍스처 칸이 모자란다 ${w}×${h} @${this.y}`); s = {x: 0, y: this.y, h}; this.y += h; this.sh.push(s); } const r = {x: s.x + 2, y: s.y + 2, w: w - 4, h: h - 4}; s.x += w; return r; }
  uv(r, a, b) { return [(r.x + .5 + clamp(a) * (r.w - 1)) / this.SIZE, (r.y + .5 + clamp(b) * (r.h - 1)) / this.SIZE]; }
  /** 칸 칠하기 — f(a, b) → [r,g,b] (가장자리 2px 넘쳐 칠한다) */
  paint(r, f) { for (let y = -2; y < r.h + 2; y++) for (let x = -2; x < r.w + 2; x++) { const c = f(clamp(x / (r.w - 1)), clamp(y / (r.h - 1))), o = ((r.y + y) * this.SIZE + r.x + x) * 3; if (o < 0 || o + 2 >= this.img.length) continue; for (let k = 0; k < 3; k++) this.img[o + k] = clamp(c[k], 0, 255); } }
  /** 격자 면 — at(i, j) → [x,y,z], uv(i, j) → [a,b](칸 안 0~1), w(i, j) → [[뼈,무게]…]. out: 바깥을 보는 참고점 함수(법선이 여기서 멀어지게) */
  grid(nu, nv, at, rect, uv, w, {out, closeU = false, flip} = {}) {
    const g = this.P.length / 3, Q = []; for (let i = 0; i < nu; i++) { Q.push([]); for (let j = 0; j < nv; j++) Q[i].push(at(i, j)); }
    const nA = (i, j) => { const a = closeU ? Q[(i + 1) % (nu - 1)][j] : Q[Math.min(nu - 1, i + 1)][j], b = closeU ? Q[(i - 1 + nu - 1) % (nu - 1)][j] : Q[Math.max(0, i - 1)][j], c = Q[i][Math.min(nv - 1, j + 1)], d = Q[i][Math.max(0, j - 1)], n = crossV(sub(a, b), sub(c, d)); return len(...n) < 1e-10 ? null : nrm(n); };
    let f = flip ? -1 : 1; if (out) { let s = 0; for (let i = 1; i < nu - 1; i += 2) for (let j = 1; j < nv - 1; j += 2) { const n = nA(i, j), o = out(i, j); if (n) s += Math.sign(n[0] * (Q[i][j][0] - o[0]) + n[1] * (Q[i][j][1] - o[1]) + n[2] * (Q[i][j][2] - o[2])); } f = s < 0 ? -1 : 1; }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { let n = nA(i, j); if (!n) { n = nA(i, j ? j - 1 : j + 1) ?? nA(i ? i - 1 : i + 1, j) ?? [0, 1, 0]; } this.P.push(...Q[i][j]); this.N.push(...n.map((v) => v * f)); this.UV.push(...this.uv(rect, ...uv(i, j))); this.W.push(w(i, j, Q[i][j])); }
    const id = (i, j) => g + i * nv + j, T = (a, b, c) => { const A = [0, 1, 2].map((k) => this.P[a * 3 + k]), B = [0, 1, 2].map((k) => this.P[b * 3 + k]), C = [0, 1, 2].map((k) => this.P[c * 3 + k]); if (len(...crossV(sub(B, A), sub(C, A))) < 1e-9) return; f > 0 ? this.I.push(a, b, c) : this.I.push(a, c, b); };
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { T(id(i, j), id(i + 1, j), id(i + 1, j + 1)); T(id(i, j), id(i + 1, j + 1), id(i, j + 1)); }
    return g;
  }
  /** 관 — 중심선 C[k], 반지름 R(k, 각) → 수, 단면 축은 중심선을 따라 비틀림 없이. m 둘레 칸 */
  tube(C, R, m, rect, w, {up = [0, 1, 0], cap = true, uv} = {}) {
    const n = C.length, T = C.map((_, i) => nrm(sub(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]))); let u = up; const F = T.map((t) => { const k = t[0] * u[0] + t[1] * u[1] + t[2] * u[2]; u = nrm([u[0] - t[0] * k, u[1] - t[1] * k, u[2] - t[2] * k]); return [u, crossV(t, u)]; });
    const ring = cap ? [0, ...C.map((_, i) => i), n - 1] : C.map((_, i) => i), L = ring.length; // 끝은 한 점으로 오므린다
    this.grid(m + 1, L, (i, j) => { const k = ring[j], a = (i % m) / m * Math.PI * 2, r = cap && (j === 0 || j === L - 1) ? 0 : 1, rr = R(k, a), [A, B] = F[k], c = Array.isArray(rr) ? rr : [rr, rr]; return [0, 1, 2].map((q) => C[k][q] + r * (A[q] * Math.cos(a) * c[0] + B[q] * Math.sin(a) * c[1])); }, rect, uv ?? ((i, j) => [i / m, (ring[j]) / (n - 1)]), (i, j, p) => w(ring[j], p), {out: (i, j) => C[ring[j]], closeU: true});
  }
  /** 공 · 타원공 */
  ball(c, r, rect, w, {m = 14, n = 9, ax = [0, 0, 1], up = [0, 1, 0], uv} = {}) { const A = nrm(ax), k = up[0] * A[0] + up[1] * A[1] + up[2] * A[2], U = nrm([up[0] - A[0] * k, up[1] - A[1] * k, up[2] - A[2] * k]), V = crossV(A, U), R = Array.isArray(r) ? r : [r, r, r]; this.grid(m + 1, n, (i, j) => { const a = (i % m) / m * Math.PI * 2, b = j / (n - 1) * Math.PI; return [0, 1, 2].map((q) => c[q] + A[q] * Math.cos(b) * R[0] + (U[q] * Math.cos(a) * R[1] + V[q] * Math.sin(a) * R[2]) * Math.sin(b)); }, rect, uv ?? ((i, j) => { const a = (i % m) / m * Math.PI * 2, b = j / (n - 1); return [.5 + .5 * b * Math.cos(a), .5 + .5 * b * Math.sin(a)]; }), (i, j, p) => (Array.isArray(w) ? w : w(p)), {out: () => c, closeU: true}); }
  /** 얇은 판(지느러미 · 잎) — at(u, v) 가운데 면, th(u, v) 반두께. 두 면과 가장자리를 닫는다 */
  plate(nu, nv, at, th, rect, w, {uv} = {}) {
    const Q = [], Nn = []; for (let i = 0; i < nu; i++) { Q.push([]); for (let j = 0; j < nv; j++) Q[i].push(at(i / (nu - 1), j / (nv - 1))); } for (let i = 0; i < nu; i++) { Nn.push([]); for (let j = 0; j < nv; j++) { const n = crossV(sub(Q[Math.min(nu - 1, i + 1)][j], Q[Math.max(0, i - 1)][j]), sub(Q[i][Math.min(nv - 1, j + 1)], Q[i][Math.max(0, j - 1)])); Nn[i].push(len(...n) < 1e-10 ? [0, 0, 1] : nrm(n)); } }
    const g = [1, -1].map((s) => { const b = this.P.length / 3; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const t = th(i / (nu - 1), j / (nv - 1)) * s, q = [0, 1, 2].map((k) => Q[i][j][k] + Nn[i][j][k] * t); this.P.push(...q); this.N.push(...Nn[i][j].map((v) => v * s)); this.UV.push(...this.uv(rect, ...(uv ? uv(i / (nu - 1), j / (nv - 1), s) : [i / (nu - 1), j / (nv - 1)]))); this.W.push(w(i / (nu - 1), j / (nv - 1), Q[i][j])); } return b; }), id = (b, i, j) => b + i * nv + j, T = (a, b, c) => this.I.push(a, b, c);
    const [A, B] = g; for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { T(id(A, i, j), id(A, i + 1, j), id(A, i + 1, j + 1)); T(id(A, i, j), id(A, i + 1, j + 1), id(A, i, j + 1)); T(id(B, i, j), id(B, i + 1, j + 1), id(B, i + 1, j)); T(id(B, i, j), id(B, i, j + 1), id(B, i + 1, j + 1)); }
    const E = (p, q) => { T(id(A, ...p), id(B, ...q), id(A, ...q)); T(id(A, ...p), id(B, ...p), id(B, ...q)); }; for (let j = 0; j < nv - 1; j++) { E([0, j + 1], [0, j]); E([nu - 1, j], [nu - 1, j + 1]); } for (let i = 0; i < nu - 1; i++) { E([i, 0], [i + 1, 0]); E([i + 1, nv - 1], [i, nv - 1]); }
  }
  async png() { const o = Buffer.alloc(this.img.length); for (let i = 0; i < o.length; i++) o[i] = Math.round(this.img[i]); return sharp(o, {raw: {width: this.SIZE, height: this.SIZE, channels: 3}}).png().toBuffer(); }
}
/** 눈 칸 — 공의 (앞 = 가운데) 펼침. 홍채 · 눈동자 · 반짝임 */
export const eyePaint = (o) => (a, b) => { const x = (a - .5) * 2, y = (b - .5) * 2, r = Math.hypot(x, y), pu = len(x / (o.px ?? 1), y / (o.py ?? 1)); let c = o.lid ?? [60, 56, 52]; const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t); c = mix(c, o.rim ?? [18, 17, 17], smooth(.5, .46, r)); c = mix(c, mix(o.iris[0], o.iris[1], smooth(.2, .45, r)), smooth(.45, .42, r)); c = mix(c, [8, 8, 9], smooth(o.pupil ?? .24, (o.pupil ?? .24) - .03, pu)); return mix(c, [246, 248, 250], smooth(.075, .045, Math.hypot(x - .1, y - .13))); };
/** 부드러운 곡선 — rows [t, 값…] 의 c 열을 t 에서(단조 3차) */
export const curve = (rows, c) => { const n = rows.length, d = []; for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0])); const m = [d[0]]; for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]); return (t) => { t = clamp(t, rows[0][0], rows[n - 1][0]); let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++; const h = rows[i + 1][0] - rows[i][0], u = (t - rows[i][0]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * rows[i][c] + (u3 - 2 * u2 + u) * m[i] * h + (-2 * u3 + 3 * u2) * rows[i + 1][c] + (u3 - u2) * m[i + 1] * h; }; };
