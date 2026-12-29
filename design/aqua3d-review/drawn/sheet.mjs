// 그린 살갗을 위 · 아래 두 칸 그림으로 굽는다 — node design/aqua3d-review/drawn/sheet.mjs <그림 모듈> <나올 파일.png> [한 단위 px]
import {sharp, clamp, mix3} from './kit.mjs';
const [mod, out, S = '700'] = process.argv.slice(2), A = await import(new URL(mod, 'file://' + process.cwd() + '/').href), U = +S, M = Math.round(U * .06), BG = [184, 191, 201], x1 = A.X1 ?? 1.02, x0 = A.X0 ?? -.24, H = Math.round((x1 - x0) * U) + M * 2, W1 = Math.round(A.HW * 2 * U) + M * 2, W = W1 * 2, F = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { const up = X < W1, z = ((X % W1) - W1 / 2) / U, x = x1 - (y - M) / U, v = Math.abs(z) / A.HW, o = (y * W + X) * 3; let c = BG; if (v <= 1) { const l = A.LE(v), t = A.TE(v), e = Math.min(l - x, x - t) * U; if (e > -1) c = mix3(BG, up ? A.top(x, z) : A.under(x, z), clamp(e + .5)); } for (let k = 0; k < 3; k++) F[o + k] = clamp(Math.round(c[k]), 0, 255); }
await sharp(F, {raw: {width: W, height: H, channels: 3}}).png().toFile(out); console.log(out, W, H);
