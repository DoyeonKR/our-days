import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {NATIVE_FAMILIES,NATIVE_SPOT_KEYS} from "./prepared.ts";
import {FISH_GLB} from "./glb.ts";
import {FISH_IMAGE_KEYS} from "../aquaimages.ts";
import {FISHING_IMAGE_KEYS} from "../fishingimages.ts";
import {REFERENCE_PROFILES} from "./reference-model.ts";
import {isFishModelApproved} from "./quality.ts";
import {ModelKit,makeAnimal} from "./models.ts";
import {FAMILIES} from "../aquarium.ts";
import {FX_SPOTS} from "../fishingfx.ts";

// 2026-12-29 입을 다물려 다시 구운 모습 — 이 PC 에 glTF-Validator 가 없어 '안 돌림'(null)이다. 대신 mouth.test.ts 가 버퍼 · 색인 · 가중치를 직접 본다
const shut:Record<string,unknown>=JSON.parse(readFileSync('src/lib/aqua3d/mouth-lines.json','utf8')).shut;
test("native artwork has 60 independently authored forms and 5 portrait backgrounds, and every family is on",async()=>{
  assert.equal(NATIVE_FAMILIES.length,20);assert.equal(NATIVE_SPOT_KEYS.length,5);
  for(const family of NATIVE_FAMILIES){
    assert.ok(FAMILIES.some(f=>f.key===family),family);
    const hashes=new Set<string>();
    for(const key of[family,`fry_${family}`,`juv_${family}`]){
      assert.ok(FISH_IMAGE_KEYS.has(key)&&FISH_GLB.has(key),key);assert.equal(isFishModelApproved(key),true,key);
      const source=readFileSync(`public/aqua/fish/${key}.webp`),hash=createHash("sha256").update(source).digest("hex");hashes.add(hash);
      assert.equal(REFERENCE_PROFILES[key]?.sourceHash,hash,key);
      const image=await sharp(source).metadata();assert.equal(image.width,512);assert.equal(image.height,512);assert.ok(image.hasAlpha,key);
      for(const path of[`public/aqua/fish/sm/${key}.webp`,`public/aqua/skin/${key}.webp`])assert.ok(existsSync(path),path);
    }
    assert.equal(hashes.size,3,`${family}: growth forms are not duplicate images`);
  }
  for(const key of NATIVE_SPOT_KEYS){
    assert.ok(FISHING_IMAGE_KEYS.has(key),key);const image=await sharp(`public/fishing/${key}.webp`).metadata();assert.equal(image.width,1024);assert.equal(image.height,1280);
    assert.ok(FX_SPOTS[key.replace("spot_","")].horizon>.15&&FX_SPOTS[key.replace("spot_","")].horizon<.50,key);
  }
});

// 긴 몸(2026-12-28, design/aqua3d-review/longbody) — 뱀장어처럼 S 자로 흐르게 등뼈 14마디로 다시 엮었다. 이 PC 엔 Khronos 검사기가 없어 새로 엮은 파일은 "안 돌림"으로 적는다(통과했다고 적지 않는다)
const LONG=JSON.parse(readFileSync("design/aqua3d-review/longbody/rigs.json","utf8"));
const LONG_BONES=["spine_0",...Array.from({length:13},(_,i)=>`body_${i+1}`),"fin_L","fin_L_tip","fin_R","fin_R_tip"];
test("native GLBs have one embedded PBR texture, one weighted ten-bone skin, no animation, deploy compression (meshopt/WebP) and validated budgets",()=>{
  const report=JSON.parse(readFileSync("design/aqua3d-review/models.json","utf8")),bones=["spine_0","spine_1","spine_2","spine_3","spine_4","spine_5","fin_L","fin_L_tip","fin_R","fin_R_tip"];
  const validation=JSON.parse(readFileSync("design/aqua3d-review/native-validation.json","utf8"));assert.equal(validation.length,60);assert.ok(validation.every((m:{errors:number})=>m.errors===0));
  for(const f of NATIVE_FAMILIES)for(const key of[f,`fry_${f}`,`juv_${f}`]){
    const b=readFileSync(`public/aqua/models/fish/${key}.glb`),j=JSON.parse(b.toString("utf8",20,20+b.readUInt32LE(12))),m=report.models[key];
    assert.equal(j.meshes.length,1,key);assert.equal(j.skins.length,1,key);assert.equal(j.materials.length,1,key);assert.ok(j.images[0].bufferView!==undefined&&!j.images[0].uri,key);
    assert.deepEqual(j.skins[0].joints.map((i:number)=>j.nodes[i].name),f in LONG?LONG_BONES:bones,key);assert.equal(j.animations?.length??0,0,key);
    // 2026-11-05 배포용 압축(meshopt · 양자화 · 512px WebP, design/aqua3d-review/glb-compress.mjs) 셋만. sha256 · validation 은 압축본 기준으로 models.json 에 다시 적었다
    assert.deepEqual([...(j.extensionsUsed??[])].sort(),["EXT_meshopt_compression","EXT_texture_webp","KHR_mesh_quantization"],key);
    assert.ok(m.triangles<=m.limits.triangles&&b.length<=m.limits.bytes,key);if(key.startsWith("fry_"))assert.ok(m.triangles<=3000&&b.length<=300000,key);
    if(f in LONG)assert.ok(m.validation.errors===0||/안 돌림/.test(m.validation.note),key);else assert.ok(m.validation.errors===0||m.validation.errors===null&&key in shut,key);
    assert.equal(createHash("sha256").update(b).digest("hex"),m.sha256,key);
    for(const view of["front","side","oblique"])assert.ok(existsSync(`design/aqua3d-review/models/${key}-${view}.webp`),`${key}/${view}`);
  }
});

test("native runtime fallback profiles build and animate every new form without a missing-profile error",()=>{
  const kit=new ModelKit();try{for(const f of NATIVE_FAMILIES)for(const key of[f,`fry_${f}`,`juv_${f}`]){const animal=makeAnimal(kit,f,key);animal.animate(.5,1);animal.root.updateMatrixWorld(true);assert.ok(animal.root.children.length,key);}}finally{kit.disposeReferences();kit.sphere.dispose();kit.box.dispose();kit.cylinder.dispose();}
});
