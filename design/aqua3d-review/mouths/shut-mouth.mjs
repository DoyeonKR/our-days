// 벌린 채로 지은 입을 다물린다(2026-12-29) [사용자: "기본 형상이 입을 벌리고 있는 형상으로 모델링이 되어있는거야 … 그 기본 상태에서 또 벌리는 형태야"]
//   node design/aqua3d-review/mouths/shut-mouth.mjs <나갈 폴더> [--from 원본 폴더] key…      값은 같은 폴더의 shut.json
// ⚠ 값은 벌린 원본에서 읽은 것이다. 게임 폴더에는 이미 다문 것이 있으니 원본은 git 의 OPEN 커밋에서 꺼낸다(--from 을 주면 그 폴더)
// 하는 일: 윗입술 선(up)과 아랫입술 선(lo) 사이의 살갗 — 그려 넣은 입속 · 파인 틈의 속면 — 을 떼어 내고, 입꼬리를 축으로 위아래 턱을 돌려 두 입술을 맞붙인다.
//   맞붙은 자리(seam)는 lines.json 에 적는다 — 게임(mouth.ts)은 그 선에서만 벌린다. 새로 벌어지는 입이 원래 입과 같은 자리가 되는 까닭이다.
// 좌표: [u, v] — u = 몸 앞 끝에서 뒤로, v = 높이(형상 원점 기준). 둘 다 몸길이의 몫. tools/shoot.mjs jaw … rest=1 grid=1 의 눈금에서 읽는다.
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {parseGLB, expandGLB, compressGLB} from '../glb-compress.mjs';
import {fusiform} from '../../../src/lib/aqua3d/glb.ts';
import {topViewWidths} from '../../../src/lib/aqua3d/topview.ts';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { const k = clamp((v - a) / (b - a || 1e-9)); return k * k * (3 - 2 * k); };
/** 꺾은선 — x 가 큰 쪽(앞)부터. 앞쪽 밖은 끝 값 그대로 */
const curve = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0]); return (x) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return mix(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1e-9)); return p[p.length - 1][1]; }; };

/** 형상(위치 · 법선 · UV · 뼈 · 무게 · 세모)을 받아 입을 다문 형상과 맞붙은 선을 돌려준다 */
export function shut({P, N, U, J, W, I}, spec, lum = null) {
  const n0 = P.length / 3; let x0 = Infinity, x1 = -Infinity; for (let i = 0; i < n0; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); }
  const L = x1 - x0, abs = (q) => [x1 - q[0] * L, q[1] * L], up = spec.up.map(abs), lo = spec.lo.map(abs), H = lo[lo.length - 1], [hx, hy] = H; up[up.length - 1] = H;
  const upY = curve(up), loY = curve(lo), fu = up[0], fl = lo[0], lenU = Math.hypot(fu[0] - hx, fu[1] - hy), lenL = Math.hypot(fl[0] - hx, fl[1] - hy), len = Math.max(lenU, lenL);
  const au = Math.atan2(fu[1] - hy, fu[0] - hx), al = Math.atan2(fl[1] - hy, fl[0] - hx), gape = au - al, share = spec.share ?? 0.6, tl = gape * share, tu = -gape * (1 - share);
  const p = Array.from(P), nn = Array.from(N), uu = Array.from(U), jj = Array.from(J), ww = Array.from(W); let tri = Array.from(I), count = n0;
  const du = [], dl = []; const far = L * 9, field = (i) => { const x = p[i * 3], y = p[i * 3 + 1]; du[i] = x > hx ? y - upY(x) : far; dl[i] = x > hx ? y - loY(x) : far; }; for (let i = 0; i < count; i++) field(i);
  const mid = (a, b, k) => {
    const o = count++; for (let c = 0; c < 3; c++) { p.push(mix(p[a * 3 + c], p[b * 3 + c], k)); nn.push(mix(nn[a * 3 + c], nn[b * 3 + c], k)); } for (let c = 0; c < 2; c++) uu.push(mix(uu[a * 2 + c], uu[b * 2 + c], k));
    const m = new Map(); for (let c = 0; c < 4; c++) { m.set(jj[a * 4 + c], (m.get(jj[a * 4 + c]) ?? 0) + ww[a * 4 + c] * (1 - k)); m.set(jj[b * 4 + c], (m.get(jj[b * 4 + c]) ?? 0) + ww[b * 4 + c] * k); }
    const top = [...m].sort((q, r) => r[1] - q[1]).slice(0, 4), sum = top.reduce((s, q) => s + q[1], 0) || 1; for (let c = 0; c < 4; c++) { jj.push(top[c]?.[0] ?? 0); ww.push((top[c]?.[1] ?? 0) / sum); }
    field(o); return o; };
  /** 한 선에서 세모를 가른다 — 선을 지나는 모서리를 이분으로 찾는다(선이 꺾여 있어 한 번에 안 맞는다) */
  const split = (line, d) => {
    const cut = new Map(), out = [], cross = (a, b) => { const k = a < b ? a * 2 ** 26 + b : b * 2 ** 26 + a; let v = cut.get(k); if (v !== undefined) return v; const f = (t) => { const x = mix(p[a * 3], p[b * 3], t), y = mix(p[a * 3 + 1], p[b * 3 + 1], t); return y - line(x); }; let s = 0, e = 1; const neg = f(0) < 0; for (let i = 0; i < 24; i++) { const m = (s + e) / 2; if ((f(m) < 0) === neg) s = m; else e = m; } v = mid(a, b, (s + e) / 2); cut.set(k, v); return v; };
    for (let i = 0; i < tri.length; i += 3) {
      const v = [tri[i], tri[i + 1], tri[i + 2]], act = v.some((q) => p[q * 3] > hx - len * 0.02), s = v.map((q) => (p[q * 3 + 1] - line(p[q * 3]) < 0 ? 1 : 0)), neg = s[0] + s[1] + s[2];
      if (!act || neg === 0 || neg === 3) { out.push(...v); continue; }
      const lone = s.findIndex((q) => q === (neg === 1 ? 1 : 0)), a = v[lone], b = v[(lone + 1) % 3], c = v[(lone + 2) % 3], ab = cross(a, b), ac = cross(a, c); out.push(a, ab, ac, ab, b, c, ab, c, ac);
    }
    tri = out; void d; };
  split(upY, du); split(loY, dl);
  // 사이의 살갗을 버린다 — 세모 한가운데가 두 선 사이(입꼬리 앞)면
  const cx = (i, c) => (p[tri[i] * 3 + c] + p[tri[i + 1] * 3 + c] + p[tri[i + 2] * 3 + c]) / 3, keep = [], side = new Map(), inner = []; let gone = 0;
  for (let i = 0; i < tri.length; i += 3) { const x = cx(i, 0), y = cx(i, 1); if (x > hx && y < upY(x) && y > loY(x)) { gone++; inner.push([(uu[tri[i] * 2] + uu[tri[i + 1] * 2] + uu[tri[i + 2] * 2]) / 3, (uu[tri[i] * 2 + 1] + uu[tri[i + 1] * 2 + 1] + uu[tri[i + 2] * 2 + 1]) / 3]); continue; } keep.push(tri[i], tri[i + 1], tri[i + 2], x > hx ? (y >= upY(x) ? 1 : -1) : 0); }
  // 입술 점은 위아래가 따로 있어야 한다 — 같은 점을 두 쪽이 쓰면 갈라 준다
  const twin = new Map(); tri = [];
  for (let i = 0; i < keep.length; i += 4) for (let e = 0; e < 3; e++) { const v = keep[i + e], s = keep[i + 3]; if (!s) { tri.push(v); continue; } const had = side.get(v); if (had === undefined) { side.set(v, s); tri.push(v); } else if (had === s) tri.push(v); else { let t = twin.get(v); if (t === undefined) { t = mid(v, v, 0); twin.set(v, t); side.set(t, s); } tri.push(t); } }
  // weld — 그림이 갈리는 자리의 겹친 점(자리는 같고 번호만 다른 점)이 한쪽만 턱을 따라 돌면 그 사이가 실처럼 벌어진다. 같은 자리면 같은 턱으로 친다(2026-12-31, 새로 다물릴 것만 — 이미 구운 45모습은 그대로)
  if (spec.weld) { const at = new Map(), key = (i) => [0, 1, 2].map((c) => Math.round(p[i * 3 + c] / L * 2e4)).join(); for (const [v, k] of side) { const q = key(v), had = at.get(q); at.set(q, had === undefined || had === k ? k : 0); } for (const v of new Set(tri)) if (!side.has(v)) { const k = at.get(key(v)); if (k) side.set(v, k); } }
  // 돌리기 — 아래턱은 올리고 위턱은 내린다. 입꼬리 뒤로는 서서히 풀린다(위턱은 목덜미까지 길게)
  const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [hx + (x - hx) * c - (y - hy) * s, hy + (x - hx) * s + (y - hy) * c]; };
  const angle = (x, y, s) => { const wl = tl * ease(hx - len * 0.55, hx + len * 0.2, x), wu = tu * ease(hx - len * 1.1, hx + len * 0.3, x); if (s) return s > 0 ? wu : wl; return mix(wl, wu, ease(hy - len * 0.2, hy + len * 0.2, y)); };
  const rim = (line, front, s) => { const q = []; for (let i = 0; i <= 40; i++) { const x = hx + (front[0] - hx) * i / 40, y = line(x); q.push(rot(x, y, angle(x, y, s))); } return q; }, ru = rim(upY, fu, 1), rl = rim(loY, fl, -1), reach = ru[40][0] - hx + L * (spec.under ?? 0.004), fit = Math.min(1.3, Math.max(0.7, reach / (rl[40][0] - hx))), cap = hx + reach - L * (spec.blunt ?? 0), pull = (X, s) => { if (!s || X <= hx || s > 0 && !spec.blunt) return X; const q = s > 0 ? X : hx + (X - hx) * fit; return spec.blunt && q > cap ? cap + (q - cap) * 0.15 : q; }; /* blunt — 들어 올린 턱 끝이 코끝 앞으로 뾰족하게 나오면 이만큼(몸길이의 몫) 물려 뭉툭하게 */ for (const q of rl) q[0] = pull(q[0], -1); const eu = ru[40][0], el = rl[40][0], short = Math.min(eu, el);
  // 입술의 진짜 끝 — 선보다 살이 모자란 자리(이빨 사이 · 파인 턱)가 있다. 돌린 뒤 위턱의 가장 낮은 곳 · 아래턱의 가장 높은 곳을 앞뒤 칸마다 잰다
  const CELL = 40, edge = (r, s) => { const best = Array(CELL + 1).fill(null), a0 = hx, a1 = r[40][0], put = (X, Y) => { const q = Math.round((X - a0) / (a1 - a0) * CELL); if (q < 0 || q > CELL) return; if (best[q] === null || (s > 0 ? Y < best[q] : Y > best[q])) best[q] = Y; }, at = (v) => { const x = p[v * 3], y = p[v * 3 + 1], [X, Y] = rot(x, y, angle(x, y, s)); return [pull(X, s), Y]; };
    for (let i = 0; i < tri.length; i += 3) if (side.get(tri[i]) === s && side.get(tri[i + 1]) === s && side.get(tri[i + 2]) === s) for (let e = 0; e < 3; e++) { const a = at(tri[i + e]), b = at(tri[i + (e + 1) % 3]); for (let k = 0; k <= 12; k++) put(mix(a[0], b[0], k / 12), mix(a[1], b[1], k / 12)); }
    const want = curve(r), far = L * 0.02, off = best.map((b, q) => { const w = want(mix(a0, a1, q / CELL)), o = b === null ? 0 : s > 0 ? Math.max(0, b - w) : Math.max(0, w - b); return o > far ? null : o; });
    // 그린 이빨 하나 · 앞을 가린 지느러미에 선이 끌려 올라가지 않게 — 너무 먼 것은 버리고 가운데 값으로 고른다
    for (let q = 1; q <= CELL; q++) if (off[q] === null) off[q] = off[q - 1]; for (let q = CELL - 1; q >= 0; q--) if (off[q] === null) off[q] = off[q + 1] ?? 0;
    const mid = off.map((_, q) => { const l = off.slice(Math.max(0, q - 4), q + 5).sort((a, b) => a - b); return l[l.length >> 1] ?? 0; }), even = mid.map((v, q) => ((mid[q - 1] ?? v) + v * 2 + (mid[q + 1] ?? v)) / 4);
    return even.map((o, q) => { const X = mix(a0, a1, q / CELL); return [X, want(X) + s * o]; }); };
  const cu = curve(edge(ru, 1)), cl = curve(edge(rl, -1));
  // 맞붙은 선 — 두 입술의 가운데(한쪽이 더 길면 그 앞은 긴 쪽을 따른다)
  const seamY = (x) => { const a = cu(x), b = cl(x), m = mix(b, a, share); if (x <= short) return m; const longer = eu > el ? a : b, at = mix(cl(short), cu(short), share) - (eu > el ? cu(short) : cl(short)); return longer + at; };
  const eps = L * 0.0001, soft = len * 0.4;
  // 두 입술의 폭도 맞춘다 — 앞에서 보면 한쪽이 넓어 틈이 남는다
  const BIN = 14, wide = {1: Array(BIN).fill(0), [-1]: Array(BIN).fill(0)}, bin = (X) => clamp((X - hx) / (short - hx || 1e-9)) * (BIN - 1);
  for (const [v, s] of side) { const x = p[v * 3], y = p[v * 3 + 1]; if (Math.abs(y - (s > 0 ? upY(x) : loY(x))) > L * 0.0006) continue; const q = Math.round(bin(pull(rot(x, y, angle(x, y, s))[0], s))); wide[s][q] = Math.max(wide[s][q], Math.abs(p[v * 3 + 2])); }
  for (const s of [1, -1]) { const w = wide[s]; for (let i = 1; i < BIN; i++) if (!w[i]) w[i] = w[i - 1]; for (let i = BIN - 2; i >= 0; i--) if (!w[i]) w[i] = w[i + 1]; for (let k = 0; k < 2; k++) for (let i = 1; i < BIN - 1; i++) w[i] = (w[i - 1] + w[i] * 2 + w[i + 1]) / 4; }
  const at = (w, q) => { const i = Math.min(BIN - 2, Math.floor(q)); return mix(w[i], w[i + 1], q - i); };
  for (let i = 0; i < count; i++) {
    const x = p[i * 3], y = p[i * 3 + 1]; if (x < hx - len * 1.15) continue;
    const s = side.get(i) ?? 0, a = angle(x, y, s), [X0, Y] = rot(x, y, a), X = pull(X0, s); let dy = 0;
    if (s) { const lip = s > 0 ? cu(X) : cl(X), off = Math.abs(Y - lip); dy = (seamY(X) - lip + s * eps) * Math.exp(-((off / soft) ** 2)) * ease(hx, hx + len * 0.08, X); const q = bin(X), a1 = at(wide[1], q), b1 = at(wide[-1], q), mine = s > 0 ? a1 : b1; if (mine > L * 1e-4) { const goal = a1 * 0.6 + b1 * 0.4, z = Math.abs(p[i * 3 + 2]), k = mix(1, clamp(goal / mine, 0.5, 1.8), Math.exp(-((off / (soft * 0.6)) ** 2)) * ease(hx, hx + len * 0.15, X)); p[i * 3 + 2] = Math.sign(p[i * 3 + 2]) * (k > 1 ? Math.max(z, Math.min(z * k, goal)) : z * k); } } // 넓힐 땐 맞출 폭까지만 — 입술보다 넓은 볼까지 부풀리면 위에서 볼 때 입가가 뿔처럼 튀어나온다
    p[i * 3] = X; p[i * 3 + 1] = Y + dy; const nx = nn[i * 3], ny = nn[i * 3 + 1], c = Math.cos(a), q = Math.sin(a); nn[i * 3] = nx * c - ny * q; nn[i * 3 + 1] = nx * q + ny * c;
  }
  // 이빨이 성긴 입(아귀)은 다물어도 이빨 사이로 건너편이 비친다 — 살갗 바로 안쪽에 입속 빛의 벽을 두른다. 벌리면 이 벽도 선에서 갈라져 잇몸이 된다
  if (spec.back && lum && inner.length) {
    const COL = 18, STEP = 24, h = len * spec.back, tip = Math.max(eu, el) - L * 0.003, from = hx + len * 0.12, lap = len * 0.035, dark = inner.map((q) => [lum(q[0], q[1]), q]).sort((a, b) => a[0] - b[0])[Math.floor(inner.length * 0.15)][1];
    const near = (x, y, z, s) => { let best = 0, b = Infinity; for (const [v, t] of side) { if (t !== s) continue; const d = (p[v * 3] - x) ** 2 + (p[v * 3 + 1] - y) ** 2 + (p[v * 3 + 2] - z) ** 2; if (d < b) { b = d; best = v; } } return best; }, solid = [...tri];
    for (const s of [1, -1]) {
      // 살갗의 바깥 폭 — 옆에서 본 (x, y) 를 덮는 이쪽 턱의 세모에서. 0 이면 이빨 사이거나 몸 밖
      const skin = (x, y) => { let w = 0; for (let i = 0; i < solid.length; i += 3) { if (side.get(solid[i]) !== s) continue; const [a, b, c] = [solid[i], solid[i + 1], solid[i + 2]], ax = p[a * 3], ay = p[a * 3 + 1], bx = p[b * 3], by = p[b * 3 + 1], cx = p[c * 3], cy = p[c * 3 + 1], D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-12) continue; const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D; if (u < 0 || v < 0 || u + v > 1) continue; w = Math.max(w, Math.abs(u * p[a * 3 + 2] + v * p[b * 3 + 2] + (1 - u - v) * p[c * 3 + 2])); } return w; };
      // 칸마다: 선에서 살이 시작되는 곳까지(틈의 끝) + 살 뒤로 조금 겹치게
      const wall = []; for (let i = 0; i <= COL; i++) { const x = mix(from, tip, Math.sin(i / COL * Math.PI / 2)), y0 = seamY(x), w = []; for (let r = 0; r <= STEP; r++) w.push(skin(x, y0 + s * h * r / STEP)); let e = 0; for (let r = 0; r < STEP; r++) if (w[r] < L * 0.002 && w.slice(r + 1).some((v) => v > L * 0.002)) e = r + 1; const thick = w.slice(e, e + 5).filter((v) => v > L * 0.002); wall.push({x, y0, top: thick.length ? h * e / STEP + Math.min(lap, h * thick.length / STEP * 0.8) : 0, w: thick.length ? Math.min(...thick) * 0.88 : 0}); }
      for (let i = COL - 3; i <= COL; i++) wall[i].top = Math.min(wall[i].top, wall[i - 1].top);
      for (let i = COL - 4; i <= COL; i++) wall[i].top = 0; // 코끝의 벽은 벌릴 때 위턱에 갈고리처럼 매달린다
      for (let k = 0; k < 2; k++) { const w = wall.map((q) => q.w); for (let i = 1; i < COL; i++) wall[i].w = Math.min(w[i], (w[i - 1] + w[i] * 2 + w[i + 1]) / 4); } wall[COL].w = 0;
      for (const z of [1, -1]) { const first = count; for (const q of wall) for (const r of [0, 0.5, 1]) { const y = q.y0 + s * (q.top * r + eps), v = near(q.x, y, z * q.w, s), l = Math.hypot(0.45, 1); p.push(q.x, y, z * q.w); nn.push(0.45 / l, 0, z / l); uu.push(dark[0], dark[1]); for (let c = 0; c < 4; c++) { jj.push(jj[v * 4 + c]); ww.push(ww[v * 4 + c]); } count++; }
        for (let i = 0; i < COL; i++) if (wall[i].top > 0 && wall[i + 1].top > 0) for (let r = 0; r < 2; r++) { const a = first + i * 3 + r, b = a + 1, c = a + 3, d = c + 1; if (z * s > 0) tri.push(a, c, b, b, c, d); else tri.push(a, b, c, b, d, c); } }
    }
  }
  // 안 쓰는 점을 버린다
  const map = new Int32Array(count).fill(-1), o = {P: [], N: [], U: [], J: [], W: [], I: []}; let n = 0;
  for (const v of tri) { if (map[v] < 0) { map[v] = n++; for (let c = 0; c < 3; c++) { o.P.push(p[v * 3 + c]); o.N.push(nn[v * 3 + c]); } o.U.push(uu[v * 2], uu[v * 2 + 1]); for (let c = 0; c < 4; c++) { o.J.push(jj[v * 4 + c]); o.W.push(ww[v * 4 + c]); } } o.I.push(map[v]); }
  let nx0 = Infinity, nx1 = -Infinity; for (let i = 0; i < n; i++) { nx0 = Math.min(nx0, o.P[i * 3]); nx1 = Math.max(nx1, o.P[i * 3]); }
  const NL = nx1 - nx0, tip = Math.max(eu, el), seam = [0, 0.06, 0.13, 0.22, 0.34, 0.48, 0.64, 0.82, 1].map((k) => { const x = mix(tip, hx, k); return [+((nx1 - x) / NL).toFixed(4), +((k === 1 ? hy : seamY(x)) / NL).toFixed(4)]; });
  return {...o, seam, gone, gape: gape * 180 / Math.PI, verts: n};
}

const writeGLB = (json, bin) => { const s = Buffer.from(JSON.stringify(json)), jp = Buffer.concat([s, Buffer.alloc((4 - s.length % 4) % 4, 32)]), bp = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]), o = Buffer.alloc(28 + jp.length + bp.length); o.writeUInt32LE(0x46546c67, 0); o.writeUInt32LE(2, 4); o.writeUInt32LE(o.length, 8); o.writeUInt32LE(jp.length, 12); o.writeUInt32LE(0x4e4f534a, 16); jp.copy(o, 20); o.writeUInt32LE(bp.length, 20 + jp.length); o.writeUInt32LE(0x004e4942, 24 + jp.length); bp.copy(o, 28 + jp.length); return o; };
/** 그림의 밝기(0 ~ 1) — UV 로 */
async function brightness(j, bin) {
  const v = j.bufferViews[j.images[0].bufferView], o = bin.byteOffset + (v.byteOffset ?? 0), bytes = Buffer.from(bin.buffer.slice(o, o + v.byteLength)), px = (t) => clamp(Math.floor(t * 64), 0, 63);
  const {data, info} = await sharp(bytes).resize(64, 64, {fit: 'fill'}).removeAlpha().raw().toBuffer({resolveWithObject: true});
  return (a, b) => { const q = (px(b) * 64 + px(a)) * info.channels; return (data[q] * 0.3 + data[q + 1] * 0.59 + data[q + 2] * 0.11) / 255; };
}
/** 게임이 불러올 때 입히는 손질(glb.ts 의 reshapeTopView — 위에서 본 폭 · 지느러미 밑동)을 먼저 굽는다.
 *  그 손질은 점이 고리 차례로 놓인 원본에서만 된다. 입을 가르면 차례가 바뀌어 게임이 건너뛰고, 위에서 볼 때 꼬리가 노처럼 넓어졌다(26모습) */
function asShown(g, key, j, lum) {
  const made = [...j.meshes, ...j.nodes].map((o) => o.extras?.aquaGeometry).find((v) => typeof v === 'string');
  if (!fusiform(key) || made === 'closed-volume-v3' || made?.startsWith('part-built')) return false;
  const n = g.P.length / 3, fin = new Float32Array(n), full = {5126: 1, 5123: 65535, 5121: 255}[{Float32Array: 5126, Uint16Array: 5123, Uint8Array: 5121}[g.W.constructor.name]];
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) if (g.J[i * 4 + c] >= 6) fin[i] += g.W[i * 4 + c] / full;
  const r = topViewWidths(g.P, fin, g.U, lum); if (!r) return false;
  for (let i = 0; i < n; i++) { g.P[i * 3] = r.x[i]; g.P[i * 3 + 1] = r.y[i]; g.P[i * 3 + 2] = r.z[i]; if (r.v) g.U[i * 2 + 1] = r.v[i]; const k = r.k[i]; if (k !== 1) { const nx = g.N[i * 3], ny = g.N[i * 3 + 1], nz = g.N[i * 3 + 2] / k, l = Math.hypot(nx, ny, nz) || 1; g.N[i * 3] = nx / l; g.N[i * 3 + 1] = ny / l; g.N[i * 3 + 2] = nz / l; } }
  return true;
}

/** GLB 바이트 → 입을 다문 GLB 바이트. 그림 · 뼈 · 재질은 그대로 */
export async function shutGLB(bytes, spec, key = '') {
  const {json: j, bin} = parseGLB(await expandGLB(bytes)), read = (a) => { const A = j.accessors[a], v = j.bufferViews[A.bufferView], C = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array}[A.componentType], n = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[A.type], at = (v.byteOffset ?? 0) + (A.byteOffset ?? 0); return new C(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + A.count * n * C.BYTES_PER_ELEMENT)); };
  let best = null; for (const m of j.meshes) for (const q of m.primitives) if (!best || j.accessors[q.attributes.POSITION].count > j.accessors[best.attributes.POSITION].count) best = q;
  const a = best.attributes, g = {P: read(a.POSITION), N: read(a.NORMAL), U: read(a.TEXCOORD_0), J: read(a.JOINTS_0), W: read(a.WEIGHTS_0), I: read(best.indices)}, lum = await brightness(j, bin), shaped = asShown(g, key, j, lum), r = shut(g, spec, lum);
  const parts = [bin.subarray(0)], old = [a.POSITION, a.NORMAL, a.TEXCOORD_0, a.JOINTS_0, a.WEIGHTS_0, best.indices]; let at = bin.length; const pad0 = (4 - at % 4) % 4; if (pad0) { parts.push(Buffer.alloc(pad0)); at += pad0; }
  const add = (i, typed, type, componentType, target, minmax) => { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength); parts.push(b); j.bufferViews.push({buffer: 0, byteOffset: at, byteLength: b.length, target}); at += b.length; const pad = (4 - b.length % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; } const n = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}[type], A = {bufferView: j.bufferViews.length - 1, componentType, count: typed.length / n, type}; if (minmax) { A.min = Array(n).fill(Infinity); A.max = Array(n).fill(-Infinity); for (let k = 0; k < typed.length; k++) { A.min[k % n] = Math.min(A.min[k % n], typed[k]); A.max[k % n] = Math.max(A.max[k % n], typed[k]); } } j.accessors[old[i]] = A; };
  add(0, Float32Array.from(r.P), 'VEC3', 5126, 34962, true); add(1, Float32Array.from(r.N), 'VEC3', 5126, 34962, true); add(2, Float32Array.from(r.U), 'VEC2', 5126, 34962); add(3, Uint16Array.from(r.J), 'VEC4', 5123, 34962); add(4, Float32Array.from(r.W), 'VEC4', 5126, 34962);
  const wide = r.verts > 65535; add(5, wide ? Uint32Array.from(r.I) : Uint16Array.from(r.I), 'SCALAR', wide ? 5125 : 5123, 34963); j.buffers[0].byteLength = at;
  return {glb: await compressGLB(writeGLB(j, Buffer.concat(parts)), {keepImages: true}), seam: r.seam, gone: r.gone, gape: r.gape, shaped, verts: r.verts, tris: r.I.length / 3};
}

const OPEN = '34241e8a';
const OPEN_BOSS = '5f18aa2b'; // 주인 모델의 벌린 원본(2026-12-31)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), fi = a.indexOf('--from'), from = fi >= 0 ? a.splice(fi, 2)[1] : null, [out, ...keys] = a, here = 'design/aqua3d-review/mouths', all = JSON.parse(readFileSync(`${here}/shut.json`, 'utf8')); mkdirSync(out, {recursive: true});
  const lf = `${out}/lines.json`, lines = existsSync(lf) ? JSON.parse(readFileSync(lf, 'utf8')) : {};
  for (const k of keys.length ? keys : Object.keys(all)) { if (!all[k]) throw Error(k + ' — shut.json 에 없다'); const src = from ? readFileSync(`${from}/${k}.glb`) : execFileSync('git', ['show', k.startsWith('boss_') ? `${OPEN_BOSS}:public/aqua/models/boss/${k}.glb` : `${OPEN}:public/aqua/models/fish/${k}.glb`], {maxBuffer: 1 << 26}), r = await shutGLB(src, all[k], k); writeFileSync(`${out}/${k}.glb`, r.glb); lines[k] = r.seam; console.log(k, `벌어진 각 ${r.gape.toFixed(1)}°`, `뗀 세모 ${r.gone}`, r.shaped ? '폭 손질 구움' : '폭 손질 없음', `점 ${r.verts} · 세모 ${r.tris}`, `${Math.round(src.length / 1024)}KB → ${Math.round(r.glb.length / 1024)}KB`, JSON.stringify(r.seam)); }
  writeFileSync(lf, JSON.stringify(lines, null, 1) + '\n');
}
