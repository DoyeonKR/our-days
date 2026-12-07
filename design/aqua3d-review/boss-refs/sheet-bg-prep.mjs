import { createRequire } from 'module';
const sharp = createRequire(process.cwd() + '/package.json')('sharp');
const [inp, out, stepArg] = process.argv.slice(2);
const STEP = Number(stepArg ?? 5);
const { data, info } = await sharp(inp).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const w = info.width, h = info.height, N = w * h;
const bg = new Uint8Array(N), q = new Int32Array(N); let hd = 0, tl = 0;
const sat = i => { const a = i*3; return Math.max(data[a],data[a+1],data[a+2]) - Math.min(data[a],data[a+1],data[a+2]); };
const diff = (i, j) => Math.hypot(data[i*3]-data[j*3], data[i*3+1]-data[j*3+1], data[i*3+2]-data[j*3+2]);
const seed = i => { if (!bg[i] && sat(i) < 30) { bg[i] = 1; q[tl++] = i; } };
for (let x = 0; x < w; x++) { seed(x); seed((h-1)*w + x); }
for (let y = 0; y < h; y++) { seed(y*w); seed(y*w + w - 1); }
while (hd < tl) {
  const i = q[hd++], x = i % w;
  for (const j of [i-w, i+w, x>0?i-1:-1, x<w-1?i+1:-1]) {
    if (j >= 0 && j < N && !bg[j] && sat(j) < 30 && diff(i, j) < STEP) { bg[j] = 1; q[tl++] = j; }
  }
}
// bg mean
let mr=0,mg=0,mb=0,mn=0; for (let i=0;i<N;i+=97) if (bg[i]) { mr+=data[i*3]; mg+=data[i*3+1]; mb+=data[i*3+2]; mn++; } mr/=mn; mg/=mn; mb/=mn;
// eat light fringe: 2 passes, edge pixels close to original bg colour
for (let pass=0; pass<(process.env.FRINGE?2:0); pass++) { const add=[]; for (let i=w;i<N-w;i++) { if (bg[i]) continue; if (!(bg[i-1]||bg[i+1]||bg[i-w]||bg[i+w])) continue; const a=i*3; if (Math.hypot(data[a]-mr,data[a+1]-mg,data[a+2]-mb) < 40 && sat(i) < 30) add.push(i); } for (const i of add) bg[i]=1; }
// specks: small non-bg components -> bg
const lab=new Int32Array(N); let L=0; const st=new Int32Array(N);
for (let s0=0;s0<N;s0++) { if (bg[s0]||lab[s0]) continue; L++; let sp=0, n=0; const mem=[]; st[sp++]=s0; lab[s0]=L; while(sp){const i=st[--sp]; mem.push(i); n++; const x=i%w; for (const j of [i-w,i+w,x>0?i-1:-1,x<w-1?i+1:-1]) if (j>=0&&j<N&&!bg[j]&&!lab[j]) { lab[j]=L; st[sp++]=j; } } if (n<400) for (const i of mem) bg[i]=1; }
const o = Buffer.from(data);
for (let i = 0; i < N; i++) if (bg[i]) { o[i*3] = 8; o[i*3+1] = 8; o[i*3+2] = 26; }
await sharp(o, { raw: { width: w, height: h, channels: 3 } }).png().toFile(out);
console.log('bg px', tl, 'of', N);
