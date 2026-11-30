// 갈라파고스 3D 다시 짓기 — 4방향 기준 시트 폴더를 받아 key 마다 v4-build.mjs 를 돌린다 (REMAKE.md 3번)
// 사용법: node design/aqua3d-review/galapagos/remake-build.mjs <시트 폴더> [--live key1 key2 …]
//   - 시트 파일 이름: <key>-sheet.png|webp|jpg (key 는 GALAPAGOS_ART 의 key, fry_/juv_ 도 받는다)
//   - 기본은 미리보기만: galapagos/v4-refs/<key>.glb · <key>-inspect.webp. 게임 파일은 그대로다.
//   - --live 뒤에 적은 key 만 public/aqua/models/fish/<key>.glb 를 바꾼다(검수를 통과한 것만).
// 원복: git checkout HEAD -- public/aqua/models/fish/<key>.glb
import { readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { GALAPAGOS_ART } from "./galapagos-prompts.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const [dir, ...rest] = process.argv.slice(2);
if (!dir) {
  console.error("사용법: node design/aqua3d-review/galapagos/remake-build.mjs <시트 폴더> [--live key…]");
  process.exit(1);
}
const live = new Set(rest.includes("--live") ? rest.slice(rest.indexOf("--live") + 1) : []);
const known = (key) => !!GALAPAGOS_ART[key.replace(/^(fry|juv)_/, "")];

const sheets = readdirSync(dir)
  .map((f) => [f.match(/^(.+)-sheet\.(png|webp|jpe?g)$/i)?.[1], f])
  .filter(([key]) => key && known(key));
if (!sheets.length) {
  console.error(`${dir} 에 <key>-sheet.png 가 없어요`);
  process.exit(1);
}
for (const k of live) if (!sheets.some(([key]) => key === k)) console.warn(`--live ${k}: 시트가 없어 건너뜀`);

const ok = [], fail = [];
for (const [key, file] of sheets) {
  const args = [resolve(here, "v4-build.mjs"), key, resolve(dir, file)];
  if (live.has(key)) args.push("--save-live");
  const r = spawnSync(process.execPath, args, { stdio: "inherit" });
  (r.status === 0 ? ok : fail).push(key);
}
console.log(`\n지음 ${ok.length} · 실패 ${fail.length}${fail.length ? ` (${fail.join(", ")})` : ""}`);
console.log(`게임에 넣은 것: ${[...live].filter((k) => ok.includes(k)).join(", ") || "없음 (미리보기만)"}`);
console.log(`검수: design/aqua3d-review/galapagos/v4-refs/<key>-inspect.webp — 옆 · 위 · 앞 · 비스듬히 모두 원화와 맞아야 --live`);
if (fail.length) process.exit(1);
