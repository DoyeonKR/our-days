import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/* 수조 첫 장면(2026-12-29) [사용자: "수조 처음 들어갈때 모델이 다 옷을 안입은상태로 1초정도 보이고"]
 * 제작 모델이 오기 전의 임시 몸은 피부 그림을 받지 않는다(models.ts 의 skinless) — 그 몸을 그대로 그리면 무늬 없는 덩어리가 보인다. scene.ts 는 브라우저 것이라 원문으로 잠근다 */
const src = readFileSync(new URL("./scene.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const num = (name: string) => Number(new RegExp(`${name} = ([\\d.]+)`).exec(src)?.[1]);

test("처음 넣는 물고기는 제작 모델이 올 때까지 숨긴다", () => {
  assert.match(src, /addFish\(f\);const m=swimmers\.get\(f\.id\);if\(m\)hideBare\(m\);/);
  assert.match(src, /if\(!m\.glbKey\|\|m\.glb\)return;m\.bare=true;m\.root\.visible=false;/, "모델이 없는 종은 숨기지 않는다");
  assert.match(src, /m\.glb=true;kit\.dropDeferred\(key\);placeCrown\(m\);showBare\(m,false\);/, "모델로 갈아 끼운 그 자리에서 보인다");
  assert.match(src, /const visibility=m\.bare\?0:/, "그림자만 먼저 보이지 않는다");
});

test("모델이 끝내 안 와도 영영 안 보이지는 않는다", () => {
  assert.match(src, /m\.glbFail=true;if\(swimmers\.get\(f\.id\)===m\)kit\.loadDeferred\(key\);dressBare\(m,key\);/, "못 받으면 피부 그림을 입혀 보인다");
  assert.match(src, /later\(BARE_DRESS_MS,\(\)=>\{if\(m\.bare\)\{kit\.loadDeferred\(m\.key\);dressBare\(m,m\.key\);\}\}\);later\(BARE_LAST_MS,\(\)=>showBare\(m\)\);/);
  assert.match(src, /catch\{showBare\(m\);\}/); assert.match(src, /if\(!src\)\{d\.glbFail=true;unveil\(\);return;\}/, "장식도"); assert.match(src, /later\(BARE_DRESS_MS,unveil\)/);
  assert.ok(num("OPEN_WAIT_MS") <= 3000 && num("BARE_DRESS_MS") <= 10000 && num("BARE_LAST_MS") <= 15000 && num("OPEN_WAIT_MS") < num("BARE_DRESS_MS") && num("BARE_DRESS_MS") < num("BARE_LAST_MS"));
});

test("준비됐다는 알림은 모델이 다 온 장면 뒤에 — 느린 연결도 정한 시간까지만 기다린다", () => {
  assert.match(src, /if\(dressed\(\)\|\|performance\.now\(\)-openedAt>OPEN_WAIT_MS\)\{announced=true;events\.ready\?\.\(\);\}/);
  assert.equal(src.split("events.ready?.()").length, 2, "알리는 곳은 하나다"); assert.match(src, /later\(OPEN_WAIT_MS\+30,\(\)=>\{if\(!announced&&!active\)draw\(0\);\}\)/, "멈춰 있는 화면(움직임 줄이기)도 알린다");
});

test("숨은 물고기는 눌리지 않고, 사냥 장면의 주인공이면 그때 나타난다", () => {
  assert.match(src, /const pickable=\(id:number,m:Swimmer\)=>id>0&&!m\.visit&&!m\.root\.userData\.guest&&m\.root\.visible;/);
  assert.equal(src.split("(meal.predId<=TEMP_HUNTER_ID||pred.bare)&&!pred.root.visible){pred.bare=false;pred.root.visible=true;").length, 3, "사냥 · 싸움 두 길 모두");
});

test("해변 절벽 — 사진 무늬가 오기 전에도 사진과 비슷한 밝기다(형광 연두로 떴다가 어두워졌다)", () => {
  const h = readFileSync(new URL("./habitat.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const tone = /rockTone = \{ value: new T\.Vector3\(([^)]+)\) \}/.exec(h)?.[1].split(",").map(Number) ?? [];
  assert.ok(tone.length === 3 && tone.every((v) => v > 0.1 && v < 0.4), "계산한 무늬는 사진보다 4배쯤 밝다");
  assert.match(h, /shader\.uniforms\.rockTone = rockTone;/); assert.match(h, /a\*=rockTone;b\*=rockTone;\s*rockH=/);
  assert.match(h, /rockTex\.value = texture; reefMat\.userData\.rockTone\.value\.set\(1, 1, 1\);/, "사진이 오면 그대로 쓴다");
});
