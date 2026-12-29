import * as T from "three";

/** 싸움에서 생긴 상처(2026-12-29) — 물린 자리 · 베인 자리가 싸우는 내내 몸에 남는다. 재질만 복제하고 끝나면 원래 재질로 되돌린다(GLB 텍스처는 건드리지 않는다).
 *  먹이 상처(meal-surface.ts)는 한 군데 · 투명 재질이라 멀쩡히 살아 싸우는 몸에 쓰면 지느러미가 비쳐 보인다 — 여기는 불투명 그대로, 여섯 군데까지 */
export const WOUND_MAX = 6;
export function fightSurface(root: T.Object3D) {
  const originals: { mesh: T.Mesh; material: T.Material | T.Material[] }[] = [], copies: T.Material[] = [];
  const wounds = { value: Array.from({ length: WOUND_MAX }, () => new T.Vector4(0, 0, 0, 0)) }, long = { value: Array.from({ length: WOUND_MAX }, () => new T.Vector4(1, 0, 0, 0)) }, local = Array.from({ length: WOUND_MAX }, () => new T.Vector3()), axis = Array.from({ length: WOUND_MAX }, () => new T.Vector3(1, 0, 0)), size = new Float32Array(WOUND_MAX), grown = new Float32Array(WOUND_MAX);
  let n = 0, disposed = false; const v = new T.Vector3();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const copy = (source: T.Material) => {
      const m = source.clone();
      m.onBeforeCompile = (shader, renderer) => {
        source.onBeforeCompile.call(m, shader, renderer); shader.uniforms.fightWound = wounds; shader.uniforms.fightLong = long;
        shader.vertexShader = "varying vec3 vFightAt;\n" + shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvFightAt=(modelMatrix*vec4(transformed,1.)).xyz;");
        // gash: long along the cut, dark torn middle, raw red rim, thin smear around
        shader.fragmentShader = `varying vec3 vFightAt;uniform vec4 fightWound[${WOUND_MAX}];uniform vec4 fightLong[${WOUND_MAX}];\n` + shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
for(int i=0;i<${WOUND_MAX};i++){float wr=fightWound[i].w;if(wr<=0.)continue;vec3 wd=(vFightAt-fightWound[i].xyz)/wr;float wa=dot(wd,fightLong[i].xyz);vec3 wq=wd-fightLong[i].xyz*wa*fightLong[i].w;
float wn=sin(wq.x*9.+wa*5.)*.09+sin(wq.y*13.-wq.z*11.)*.07;float wl=length(wq)+wn;
float smear=(1.-smoothstep(.45,1.25,wl))*.5;float raw=1.-smoothstep(.34,.62,wl);float deep=1.-smoothstep(.1,.32,wl);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.012,.014),smear);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.03,.03),raw);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.002,.004),deep*.85);}`);
      };
      m.customProgramCacheKey = () => source.customProgramCacheKey() + "|fight-v1"; copies.push(m); return m;
    };
    originals.push({ mesh: o, material: o.material }); o.material = Array.isArray(o.material) ? o.material.map(copy) : copy(o.material);
  });
  return {
    /** 월드의 한 점에 상처를 낸다 — 가까운 상처가 있으면 그 상처가 커진다. dir 은 찢긴 결, slit 은 길쭉한 정도(0 둥근 물린 자국 ~ .85 베인 자국) */
    add(at: T.Vector3, radius: number, dir: T.Vector3, slit = 0) {
      root.updateWorldMatrix(true, false); v.copy(at); root.worldToLocal(v); const scale = root.scale.x || 1;
      for (let i = 0; i < n; i++) if (local[i].distanceTo(v) * scale < radius * 0.9) { size[i] = Math.min(size[i] * 1.18 + radius * 0.1, radius * 1.9); return; }
      const i = n < WOUND_MAX ? n++ : Math.floor(size.indexOf(Math.min(...size))); local[i].copy(v); size[i] = radius; grown[i] = 0;
      axis[i].copy(dir).applyQuaternion(root.quaternion.clone().invert()).normalize(); if (!(axis[i].lengthSq() > 0.5)) axis[i].set(1, 0, 0); long.value[i].w = slit;
    },
    /** heal 0~1 — 장면이 끝날 때 천천히 아문 듯 옅어진다(툭 사라지지 않게) */
    update(dt: number, heal = 0) {
      for (let i = 0; i < n; i++) { grown[i] += (size[i] - grown[i]) * Math.min(1, dt * 9); v.copy(local[i]); root.localToWorld(v); wounds.value[i].set(v.x, v.y, v.z, grown[i] * (1 - heal)); v.copy(axis[i]).applyQuaternion(root.quaternion); const w = long.value[i].w; long.value[i].set(v.x, v.y, v.z, w); }
    },
    get count() { return n; },
    /** 상처 하나의 월드 자리 — 피가 여기서 흘러나온다 */
    at(i: number, out: T.Vector3) { return root.localToWorld(out.copy(local[i % Math.max(1, n)])); },
    dispose() { if (disposed) return; disposed = true; for (const o of originals) o.mesh.material = o.material; for (const c of copies) c.dispose(); },
  };
}

/** 몸 굵기 — 몸통(머리 쪽 · 꼬리 쪽 끝을 뺀 가운데)을 앞뒤로 잘라 조각마다 '제 가운데에서 겉까지'의 가운데 값을 재고 고르게 한다. 지느러미 · 다리에 끌려가지 않는다(몸 축에서 재면 등지느러미 · 앞지느러미 때문에 범고래가 두 배로 굵어 둘이 떨어져 싸웠다) */
export function bodyGirth(root: T.Object3D): number {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), v = new T.Vector3(), pts: [number, number, number][] = []; let lo = Infinity, hi = -Infinity;
  root.traverse((o) => { if (!(o instanceof T.Mesh)) return; const p = o.geometry.getAttribute("position") as T.BufferAttribute | undefined; if (!p) return; const step = Math.max(1, Math.floor(p.count / 1800)); for (let i = 0; i < p.count; i += step) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv); if (v.x < lo) lo = v.x; if (v.x > hi) hi = v.x; pts.push([v.x, v.y, v.z]); } });
  if (!(hi > lo)) return 0; const N = 7, cut: [number, number, number][][] = Array.from({ length: N }, () => []), mid = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1] ?? 0;
  for (const q of pts) { const u = ((q[0] - lo) / (hi - lo) - 0.35) / 0.5; if (u >= 0 && u < 1) cut[Math.floor(u * N)].push(q); }
  const r = cut.filter((c) => c.length > 8).map((c) => { const y = mid(c.map((q) => q[1])); return mid(c.map((q) => Math.hypot(q[1] - y, q[2]))); });
  return r.length ? mid(r) * (root.scale.x || 1) : 0;
}
