import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import * as T from 'three';
import {poseCeph,resetCeph} from './ceph-v2-pose.mjs';
import {parseGLB,expandGLB} from './glb-compress.mjs';
const validator=createRequire(path.join(tmpdir(),'our-days-glb-validator','package.json'))('gltf-validator');
const DIR='design/aqua3d-review',{models}=JSON.parse(await readFile(`${DIR}/ceph-v2-models.json`,'utf8')),results=[];
const counts={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
for(const [key,m]of Object.entries(models)){
 const bytes=await readFile(m.file),compressed=await validator.validateBytes(new Uint8Array(bytes),{maxIssues:100}),raw=await expandGLB(bytes),{json:j,bin}=parseGLB(raw),expanded=await validator.validateBytes(new Uint8Array(raw),{maxIssues:100});
 assert.equal(compressed.issues.numErrors,0,key+' compressed GLB');assert.equal(expanded.issues.numErrors,0,key+' decoded GLB');assert.ok(bytes.length<=400000&&m.triangles<=6000);
 const names=j.skins[0].joints.map(n=>j.nodes[n].name);assert.deepEqual(names,m.bones);assert.equal(new Set(names).size,names.length);assert.equal(names.length,11+m.armCount*6);assert.equal(j.meshes.length,1);assert.equal(j.materials.length,1);assert.equal(j.images.length,1);assert.equal(j.animations?.length??0,0);assert.equal(j.materials[0].alphaMode??'OPAQUE','OPAQUE');
 for(let a=0;a<m.armCount;a++)for(let q=0;q<6;q++){const index=j.nodes.findIndex(n=>n.name===`arm_${a}_${q}`),parent=j.nodes.find(n=>n.children?.includes(index));assert.equal(parent.name,q===0?'spine_0':`arm_${a}_${q-1}`);}
 assert.ok(j.nodes.find(n=>n.name==='spine_0').children.includes(j.nodes.findIndex(n=>n.name==='mantle')));
 const accessor=index=>{const a=j.accessors[index],v=j.bufferViews[a.bufferView],at=(v.byteOffset??0)+(a.byteOffset??0),C=a.componentType===5126?Float32Array:a.componentType===5123?Uint16Array:Uint8Array;return new C(bin.buffer.slice(bin.byteOffset+at,bin.byteOffset+at+a.count*counts[a.type]*C.BYTES_PER_ELEMENT));};
 const attrs=j.meshes[0].primitives[0].attributes,P=accessor(attrs.POSITION),W=accessor(attrs.WEIGHTS_0),J=accessor(attrs.JOINTS_0),influenced=new Set();let maxWeightError=0;
 for(let i=0;i<W.length;i+=4){const sum=W[i]+W[i+1]+W[i+2]+W[i+3];maxWeightError=Math.max(maxWeightError,Math.abs(sum-1));for(let k=0;k<4;k++){assert.ok(J[i+k]<names.length);if(W[i+k]>.001)influenced.add(names[J[i+k]]);}}assert.ok(maxWeightError<.0001);
 for(let a=0;a<m.armCount;a++)for(let q=0;q<6;q++)assert.ok(influenced.has(`arm_${a}_${q}`),`${key}: unweighted arm joint`);
 assert.ok(Array.from(P).every(Number.isFinite));const ranges=[0,1,2].map(axis=>{let lo=Infinity,hi=-Infinity;for(let i=axis;i<P.length;i+=3){lo=Math.min(lo,P[i]);hi=Math.max(hi,P[i]);}return hi-lo;});assert.ok(ranges[1]>.2&&ranges[2]>.2,'Must have real depth');
 if(m.armCount===8){const angles=m.armRestPoints.map(a=>Math.atan2(a[5][2],a[5][0])).sort((a,b)=>a-b);for(let i=0;i<8;i++){const gap=(angles[(i+1)%8]-angles[i]+2*Math.PI)%(2*Math.PI);assert.ok(gap>.25&&gap<1.3,'Eight separated radial arms');}}
 const image=j.images[0],v=j.bufferViews[image.bufferView],texture=await sharp(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)).metadata();assert.equal(texture.width,512);assert.equal(texture.height,512);assert.equal(texture.format,'webp');
 // Exercise the saved, decoded skin, not the authoring geometry or an image-plane proxy.
 const root=new T.Group(),nodes=j.nodes.map(n=>{const b=new T.Bone();b.name=n.name;b.position.fromArray(n.translation??[0,0,0]);return b;});j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));root.add(nodes[1]);
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(J,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(W,4));const skin=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial()),I=accessor(j.skins[0].inverseBindMatrices),skeleton=new T.Skeleton(j.skins[0].joints.map(n=>nodes[n]),j.skins[0].joints.map((_,i)=>new T.Matrix4().fromArray(I,i*16)));root.add(skin);root.updateMatrixWorld(true);skin.bind(skeleton,new T.Matrix4());let minGroundClearance=Infinity,maxContactError=0,maxDisplacement=0;
 for(let sample=0;sample<36;sample++){const contacts=poseCeph(root,m,sample*Math.PI*2/36);skeleton.update();for(const c of contacts)maxContactError=Math.max(maxContactError,c.error);for(let q=0;q<P.length/3;q++){const rest=new T.Vector3().fromArray(P,q*3),point=skin.applyBoneTransform(q,rest.clone());assert.ok(point.toArray().every(Number.isFinite));maxDisplacement=Math.max(maxDisplacement,point.distanceTo(rest));if(m.armCount===8)minGroundClearance=Math.min(minGroundClearance,point.y-m.groundPlaneY);}}assert.ok(maxContactError<.003);assert.ok(maxDisplacement<.65,'No exploding skin');if(m.armCount===8)assert.ok(minGroundClearance>=0,'Skinned surface intersects review floor');resetCeph(root);geometry.dispose();skin.material.dispose();skeleton.dispose();
 assert.equal(createHash('sha256').update(await readFile(`public/aqua/fish/${key}.webp`)).digest('hex'),m.sourceSHA256);
 results.push({key,triangles:m.triangles,bytes:bytes.length,bones:names,textureSize:[texture.width,texture.height],sha256:createHash('sha256').update(bytes).digest('hex'),errors:compressed.issues.numErrors,decodedErrors:expanded.issues.numErrors,warnings:compressed.issues.messages.filter(x=>x.severity===1).map(x=>x.code),maxWeightError,boundsSize:ranges,poseTest:{samples:36,maxContactError,maxDisplacement,minGroundClearance:m.armCount===8?minGroundClearance:null},activeFilesReplaced:false,visualApproval:'pending'});
 console.log(`${key}: valid compressed + decoded, ${names.length} bones, ${influenced.size} weighted joints`);
}
await writeFile(`${DIR}/ceph-v2-validation.json`,JSON.stringify(results,null,2)+'\n');
