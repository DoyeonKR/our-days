import * as T from "three";

/** Keep rotated/scaled ornaments inside the glass and seat their modeled base on the substrate. */
// halfDepth(2026-12-24 수조 v2) — 앞뒤 벽도 수조 깊이를 따른다. 예전엔 2.9 고정이라 깊은 수조 · 넓어진 바다에서 뒤쪽을 눌러 놓아도 가운데 좁은 띠로 끌려왔다
export function seatDecor(root:T.Group,heightAt:(x:number,z:number)=>number,halfWidth=4.9,halfDepth=2.9) {
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root);
  if(bounds.isEmpty())return;
  const inset=(min:number,max:number,wall:number)=>min < -wall ? -wall-min : max > wall ? wall-max : 0;
  root.position.x+=inset(bounds.min.x,bounds.max.x,halfWidth);
  root.position.z+=inset(bounds.min.z,bounds.max.z,halfDepth);
  root.position.y+=heightAt(root.position.x,root.position.z)-bounds.min.y;
  root.updateMatrixWorld(true);
}
