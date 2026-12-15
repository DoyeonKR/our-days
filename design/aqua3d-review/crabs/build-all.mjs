// 게 6모습 · 바닷가재 3모습 GLB — 그림과 같은 기준 · 같은 색(make-art.mjs 의 TINT)으로 crab-build 를 돌린다. 다시 지으면 model-revisions.ts 의 해시도 바꾼다(2026-11-18 다리 번호 · 자르기 · 채움)
import {writeFile} from 'node:fs/promises';
import {crabGLB} from '../crab-build.mjs';
import {CRABS,TINT,DOME} from './make-art.mjs';
if(!process.env.FORCE)throw Error('대게 · 킹크랩 · 바닷가재는 galapagos/sculpt/crustaceans-build.mjs 로 새로 지었다(2026-12-16) — 옛 몸으로 덮으려면 FORCE=1');
const only=process.argv.slice(2);
for(const [key,ref]of Object.entries(CRABS))for(const [stage,t]of Object.entries(TINT)){if(only.length&&!only.includes(key))continue;const name=stage==='adult'?key:`${stage}_${key}`;const {glb,tris}=await crabGLB(name,ref,{dome:DOME[key]??.55,droop:.55,tint:t});if(tris>8000)throw Error(name+' '+tris);await writeFile(`public/aqua/models/fish/${name}.glb`,glb);console.log(name,tris,glb.length);}
