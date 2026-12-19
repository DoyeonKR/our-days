import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import sharp from 'sharp';
import assert from 'node:assert/strict';
const DIR='design/aqua3d-review',{models}=JSON.parse(await readFile(`${DIR}/ceph-v2-models.json`,'utf8')),zip=unzipSync(await readFile(process.argv[2])),proof=JSON.parse(Buffer.from(zip['ceph-v2-native-render.json']).toString()),keys=Object.keys(models);
assert.deepEqual(Object.keys(proof.models),keys);await mkdir(`${DIR}/models-v2`,{recursive:true});
let maxError=0,contacts=0;
for(const k of keys){const p=proof.models[k];assert.equal(p.sha256,createHash('sha256').update(await readFile(models[k].file)).digest('hex'));assert.deepEqual(p.views,['top','front','side','oblique']);for(const pose of p.poses)for(const c of pose.contacts){maxError=Math.max(maxError,c.error);contacts++;assert.ok(c.error<.003,`${k}: tip IK error`);}
 for(const suffix of[...p.views,...p.poses.map(p=>'pose-'+p.phase)]){const b=zip[`${k}-${suffix}.png`];assert.ok(b?.length);const m=await sharp(b).metadata();assert.equal(m.width,512);assert.equal(m.height,512);await sharp(b).webp({quality:94}).toFile(`${DIR}/models-v2/${k}-${suffix}.webp`);}
}
const label=(text,width=256)=>Buffer.from(`<svg width="${width}" height="34"><rect width="100%" height="100%" fill="#10262e"/><text x="8" y="22" fill="#e5efe9" font-family="sans-serif" font-size="15">${text}</text></svg>`);
for(let page=0;page<3;page++){const list=keys.slice(page*4,page*4+4),layers=[],W=1280,H=4*302+42;layers.push({input:label('V2 / actual GLB WebGL PBR / user visual approval PENDING',W),left:0,top:0});
 for(let row=0;row<list.length;row++){const k=list[row],top=42+row*302;for(const [col,suffix]of['reference','top','front','side','oblique'].entries()){const file=suffix==='reference'?`public/aqua/fish/${k}.webp`:`${DIR}/models-v2/${k}-${suffix}.webp`,b=await sharp(file).resize(256,256).toBuffer();layers.push({input:label(col===0?k:suffix),left:col*256,top},{input:b,left:col*256,top:top+34});}}
 await sharp({create:{width:W,height:H,channels:3,background:'#19363e'}}).composite(layers).webp({quality:94}).toFile(`${DIR}/ceph-v2-top-${page+1}.webp`);
}
// Focused octopus sheet: larger images, useful for user approval.
{const k='octopus',layers=[];for(const [i,s]of['reference','top','front','side','oblique','pose-1.2'].entries()){const left=i%3*384,top=Math.floor(i/3)*418,b=await sharp(s==='reference'?`public/aqua/fish/${k}.webp`:`${DIR}/models-v2/${k}-${s}.webp`).resize(384,384).toBuffer();layers.push({input:label(s==='reference'?'octopus / REFERENCE':s,384),left,top},{input:b,left,top:top+34});}await sharp({create:{width:1152,height:836,channels:3,background:'#19363e'}}).composite(layers).webp({quality:95}).toFile(`${DIR}/ceph-v2-octopus.webp`);}
await writeFile(`${DIR}/ceph-v2-native-render.json`,JSON.stringify(proof,null,2)+'\n');
const validation=JSON.parse(await readFile(`${DIR}/ceph-v2-validation.json`,'utf8')),status=JSON.parse(await readFile(`${DIR}/ceph-v2-status.json`,'utf8'));status.review={renderer:proof.renderer,models:keys.length,restFrames:48,poseFrames:36,contactSamples:contacts,maxContactTargetError:maxError,surfacePoseSamplesPerModel:36,minimumFlatFloorClearance:Math.min(...validation.filter(m=>m.poseTest.minGroundClearance!==null).map(m=>m.poseTest.minGroundClearance)),geometryApproval:'pending',caveat:'Decoded skinned surfaces checked against a flat review floor in 36 poses per model. Production terrain walking, obstacle collision and game integration are not implemented here.'};
await writeFile(`${DIR}/ceph-v2-status.json`,JSON.stringify(status,null,2)+'\n');console.log(`Imported 84 SHA-matched WebGL frames; ${contacts} contact targets, max error ${maxError}; 3 comparison sheets + octopus detail.`);
