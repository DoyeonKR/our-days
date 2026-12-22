import sharp from "sharp";
const [,, a, b, out] = process.argv;
const W = 1211, H = 908, pad = 16, top = 64;
const label = (t, x, c) => `<rect x="${x}" y="14" rx="18" width="${t.length * 22 + 36}" height="38" fill="${c}"/><text x="${x + 18}" y="41" font-family="Apple SD Gothic Neo, sans-serif" font-size="22" font-weight="700" fill="#fff">${t}</text>`;
const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2 + pad * 3}" height="${H + top + pad}"><rect width="100%" height="100%" fill="#0b1c2a"/>${label("지금 화면", pad, "#5b6b7a")}${label("새 화면", W + pad * 2, "#1f9d6b")}</svg>`);
await sharp(svg).composite([{ input: await sharp(a).resize(W, H).toBuffer(), left: pad, top }, { input: await sharp(b).resize(W, H).toBuffer(), left: W + pad * 2, top }]).jpeg({ quality: 84 }).toFile(out);
console.log("ok", out);
