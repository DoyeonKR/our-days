// 물고기 주인을 기준 시트의 옆모습 한 칸에서 카드 빌더로 짓는다(2026-12-29) — 검은 파도.
// V4 로는 칸 순서(옆 · 앞 · 위 · 뒤)를 못 읽어 앞모습이 등에 붙는다. 다랑어처럼 몸이 유선형이고 옆모습이 좋은 주인은 이 길이 낫다.
//   node design/aqua3d-review/boss-refs/card-boss.mjs --out design/aqua3d-review/out/boss_geomeun boss_geomeun
// 좌표는 boss-refs/<key>-side.png 의 화소다. 몸 윤곽 T(등) · B(배) · 가슴지느러미 · 눈 · 토막지느러미 자리만 찍는다.
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { writeHints } from "../cardfish/tuna-art.mjs";
const SPEC = {
  boss_geomeun: {
    family: "bluefin", box: [102, 336, 821, 341], ped: 236, eye: [842.5, 519, 13.5], eyeBall: 17.5,
    T: [[236, 504], [262, 499], [300, 487], [340, 472], [380, 457], [420, 441], [460, 428], [500, 419], [540, 413], [580, 410.5], [620, 410.5], [662, 412], [702, 418], [742, 431], [782, 445], [822, 462], [852, 477.5], [882, 497], [902, 512], [914, 524], [919, 531]],
    B: [[236, 536], [262, 541], [300, 555], [340, 571], [380, 590], [422, 611], [462, 622.5], [502, 631], [542, 637], [582, 639.5], [622, 638.5], [662, 634.5], [702, 630.5], [742, 624.5], [782, 615.5], [822, 602.5], [852, 589], [882, 572.5], [902, 558.5], [914, 549], [919, 544]],
    pec: { top: [[685, 522], [672, 516], [652, 513], [625, 512.5], [595, 514], [562, 521]], bot: [[674, 540], [662, 545], [645, 550], [630, 551.5], [610, 543], [585, 531], [562, 522]] },
    finlets: { top: [[244, 9], [262, 10], [281, 11], [305, 11], [330, 12], [357, 12], [385, 12]], bot: [[243, 9], [260, 10], [279, 11], [302, 12], [326, 12], [350, 12]] },
    build: { inner: 3, minFin: .0002, minAL: .05, pecK: 1.15, flare: 1, widthRatio: .225, tex: 768, maxTri: 5600, finletMax: .4, snap: 1 },
  },
};
const args = process.argv.slice(2), oi = args.indexOf("--out"), OUT = args.splice(oi, 2)[1];
if (oi < 0) throw Error("--out 폴더가 필요하다 — 게임 폴더에는 검수 뒤에 옮긴다");
mkdirSync(OUT, { recursive: true });
const hints = {}, r4 = (v) => +v.toFixed(4);
for (const key of args) {
  const s = SPEC[key], [l, t, W, H] = s.box, u = (x) => r4((x - l) / W), v = (y) => r4((y - t) / H), P = (a) => a.map(([x, y]) => [u(x), v(y)]);
  await sharp(`design/aqua3d-review/boss-refs/${key}-side.png`).extract({ left: l - 20, top: t - 20, width: W + 40, height: H + 40 }).webp({ quality: 95, alphaQuality: 100 }).toFile(`design/aqua3d-review/cardfish/src/${key}.webp`);
  hints[key] = { pecShape: { top: P(s.pec.top), bot: P(s.pec.bot) }, T: P(s.T), B: P(s.B), ped: u(s.ped), eye: [u(s.eye[0]), v(s.eye[1]), r4(s.eye[2] / W)], eyeBall: [u(s.eye[0]), v(s.eye[1]), r4(s.eyeBall / W)], finlets: [...s.finlets.top.map(([x, z]) => [u(x), 1, r4(z / W)]), ...s.finlets.bot.map(([x, z]) => [u(x), 0, r4(z / W)])], ...s.build };
}
writeHints(hints);
const { cardFish } = await import("../cardfish/build.mjs");
for (const key of args) console.log(await cardFish(key, SPEC[key].family, OUT));
