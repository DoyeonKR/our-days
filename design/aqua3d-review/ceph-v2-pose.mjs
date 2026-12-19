// Review-only rig exercise. Not imported by game code.
import * as T from 'three';
export function resetCeph(root){root.traverse(o=>{if(o.isBone){o.quaternion.identity();o.scale.setScalar(1);}});root.updateMatrixWorld(true);}
export function poseCeph(root,meta,phase){
 resetCeph(root);const octo=meta.armCount===8,mantle=root.getObjectByName('mantle');mantle.scale.set(1+Math.sin(phase*2.4)*.022,1+Math.sin(phase*2.4)*.036,1+Math.sin(phase*2.4)*.025);root.updateMatrixWorld(true);
 const contacts=[];
 for(let a=0;a<meta.armCount;a++){
  const chain=Array.from({length:6},(_,j)=>root.getObjectByName(`arm_${a}_${j}`));
  if(!octo){chain.forEach((b,j)=>{b.rotation.y=Math.sin(phase*1.5-a*.6-j*.55)*(.035+j*.018);b.rotation.z=Math.sin(phase*1.5-a*.6-j*.55)*(.025+j*.014);});continue;}
  const rest=new T.Vector3(...meta.armRestPoints[a][5]),beat=phase*1.5+a*Math.PI/2,swing=Math.max(0,Math.sin(beat)),support=swing<.08,target=rest.clone();target.y=meta.groundPlaneY+.016*meta.authoringScale+swing*.11;target.x+=support?0:Math.cos(beat)*.045;target.z+=support?0:Math.sin(a)*.025;
  // CCD with intermediate clearance constraints: a planted tip alone isn't collision safety.
  const aim=(endIndex,toPoint)=>{for(let j=endIndex-1;j>=0;j--){root.updateMatrixWorld(true);const pivot=chain[j].getWorldPosition(new T.Vector3()),end=chain[endIndex].getWorldPosition(new T.Vector3()),from=end.sub(pivot).normalize(),to=toPoint.clone().sub(pivot).normalize();if(from.lengthSq()<.1||to.lengthSq()<.1)continue;const delta=new T.Quaternion().setFromUnitVectors(from,to),parentQ=chain[j].parent.getWorldQuaternion(new T.Quaternion()),local=parentQ.clone().invert().multiply(delta).multiply(parentQ),angle=2*Math.acos(Math.min(1,Math.abs(local.w)));if(angle>.16)local.slerp(new T.Quaternion(),1-.16/angle);chain[j].quaternion.premultiply(local);if(!j){const q=chain[j].quaternion,turn=2*Math.acos(Math.min(1,Math.abs(q.w)));if(turn>.5)q.slerp(new T.Quaternion(),1-.5/turn);}}};
  for(let iteration=0;iteration<48;iteration++){aim(5,target);let clear=true;for(let j=1;j<5;j++){root.updateMatrixWorld(true);const point=chain[j].getWorldPosition(new T.Vector3()),baby=meta.stage==='fry'?1:meta.stage==='juv'?.45:0,r=(.073*(1-baby*.12)*Math.pow(1-j/5,.92)+.0025)*meta.authoringScale,minY=meta.groundPlaneY+r+.025*meta.authoringScale;if(point.y<minY){point.y=minY;aim(j,point);clear=false;}}root.updateMatrixWorld(true);if(clear&&chain[5].getWorldPosition(new T.Vector3()).distanceTo(target)<.0008)break;}
  root.updateMatrixWorld(true);if(support){const tip=chain[5].getWorldPosition(new T.Vector3());contacts.push({arm:a,target:target.toArray(),tip:tip.toArray(),error:tip.distanceTo(target),groundClearance:tip.y-meta.groundPlaneY});}
 }
 root.updateMatrixWorld(true);return contacts;
}
