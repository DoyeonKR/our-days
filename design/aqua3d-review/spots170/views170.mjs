// survey 결과(한 줄에 옆 · 위 · 앞 · 3/4 + 헤엄 6칸)에서 앞의 네 칸 또는 헤엄 칸만 잘라 크게 본다.
//   node design/aqua3d-review/spots170/views170.mjs <survey.jpg> <줄 수> <out.jpg> [views|swim] [줄 번호(0부터)…]
import sharp from 'sharp';
const [src, rows, out, part = 'views', ...pick] = process.argv.slice(2), m = await sharp(src).metadata(), c = Math.round(m.height / +rows), want = pick.length ? pick.map(Number) : [...Array(+rows).keys()], [x0, n] = part === 'swim' ? [4, 6] : [0, 4];
const cells = await Promise.all(want.map((r) => sharp(src).extract({left: x0 * c, top: r * c, width: Math.min(n * c, m.width - x0 * c), height: c}).toBuffer()));
await sharp({create: {width: n * c, height: c * want.length, channels: 3, background: '#8fa7b3'}}).composite(cells.map((input, i) => ({input, left: 0, top: i * c}))).jpeg({quality: 88}).toFile(out); console.log(out, n * c, c * want.length);
