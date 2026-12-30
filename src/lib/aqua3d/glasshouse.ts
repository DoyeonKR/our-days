import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 바다에서 본 유리 건물(2026-12-30, README 10.136) — 돔 · 터널의 '밖에서만 보이는' 겉.
 *  안에서 보는 유리는 거의 투명해야 물고기가 잘 보이지만, 그대로 밖에서 보면 금빛 철사 공 · 검은 용수철이었다.
 *  그래서 밖에서만 각진 유리판(판마다 다르게 비친다) · 밝은 쇠 뼈대 · 안에서 새는 따뜻한 불빛을 입힌다. 안에 들어가면 통째로 숨긴다. */
export type House = { root: T.Group; dispose(): void };

/** 점 둘을 잇는 막대들을 한 덩어리로 */
function bars(pairs: [T.Vector3, T.Vector3][], r: number): T.BufferGeometry {
  const up = new T.Vector3(0, 1, 0), d = new T.Vector3(), q = new T.Quaternion(), m = new T.Matrix4(), one = new T.Vector3(1, 1, 1);
  const parts = pairs.map(([a, b]) => { d.subVectors(b, a); const g = new T.CylinderGeometry(r, r, d.length() + r, 6, 1, true); return g.applyMatrix4(m.compose(new T.Vector3().addVectors(a, b).multiplyScalar(0.5), q.setFromUnitVectors(up, d.normalize()), one)); });
  const out = mergeGeometries(parts)!; parts.forEach((g) => g.dispose()); return out;
}
/** 유리판 하나하나가 제 각도로 비치게 — 꼭짓점을 나누지 않고 판마다 법선 하나 · 밝기 하나(aF) */
function panes(points: number[]): T.BufferGeometry {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(points, 3)); g.computeVertexNormals();
  g.setAttribute("aF", new T.Float32BufferAttribute(Array.from({ length: points.length / 3 }, (_, i) => { const h = Math.sin(Math.floor(i / 3) * 12.9898) * 43758.5453; return h - Math.floor(h); }), 1)); return g;
}
function build(glassPoints: number[], frame: [T.Vector3, T.Vector3][], thick: number, lamps: T.Vector3[], floor: number, high: number, light: T.BufferGeometry, lightAt: (o: T.Mesh) => void, /** 불빛이 닿는 거리 — 음수면 둥글게가 아니라 길 양옆으로 */ reach: number): House {
  const root = new T.Group(); root.name = "glasshouse";
  const glass = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { base: { value: floor }, high: { value: high } },
    vertexShader: "attribute float aF;varying vec3 vN;varying vec3 vW;varying float vF;void main(){vF=aF;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    // pane by pane: the rim turns milky, the top mirrors the bright surface, and lamp light from inside warms the foot
    fragmentShader: `varying vec3 vN;varying vec3 vW;varying float vF;uniform float base;uniform float high;
      void main(){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);float f=pow(1.-abs(dot(n,v)),2.4);vec3 r=reflect(-v,n);
        float sky=smoothstep(.15,.95,r.y),glint=pow(max(0.,dot(r,vec3(-.34,.86,.38))),40.);
        float warm=exp(-max(0.,vW.y-base)/high*3.4);
        vec3 c=mix(vec3(.10,.34,.46),vec3(.78,.94,1.),clamp(f*.75+sky*.4+vF*.14,0.,1.))+vec3(1.,.66,.30)*warm*.6+glint*.8;
        gl_FragColor=vec4(c,clamp(.15+f*.45+sky*.14+vF*.07+warm*.2+glint*.6,0.,.92));
        #include <colorspace_fragment>
      }`,
  });
  const steel = new T.MeshStandardMaterial({ color: 0xdfe8ea, metalness: 0.25, roughness: 0.42, emissive: 0x3a5560, emissiveIntensity: 0.35 });
  const bulb = new T.MeshBasicMaterial({ color: 0xffe2a6 });
  const pool = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { reach: { value: reach } },
    vertexShader: "varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 vP;uniform float reach;
      void main(){float d=clamp(1.-abs(reach>0.?length(vP)/reach:vP.x/-reach),0.,1.);gl_FragColor=vec4(vec3(1.,.70,.34)*(.22+d*.75),1.);
        #include <colorspace_fragment>
      }`,
  });
  const lampParts = lamps.map((p) => new T.IcosahedronGeometry(0.11, 1).translate(p.x, p.y, p.z)), lampGeo = mergeGeometries(lampParts)!; lampParts.forEach((g) => g.dispose());
  const geos = [panes(glassPoints), bars(frame, thick), lampGeo, light], mats = [glass, steel, bulb, pool];
  geos.forEach((g, i) => { const o = new T.Mesh(g, mats[i]); o.raycast = () => {}; if (i === 0) o.renderOrder = 3; if (i === 3) { o.renderOrder = 1; lightAt(o); } root.add(o); });
  return { root, dispose() { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); root.removeFromParent(); } };
}

/** 삼각 유리판을 이어 붙인 둥근 지붕 */
export function domeHouse(R: number, floor: number, high: number): House {
  const src = new T.IcosahedronGeometry(R, 2), p = src.getAttribute("position"), pts: number[] = [], seen = new Set<string>(), frame: [T.Vector3, T.Vector3][] = [];
  const at = (i: number) => { const v = new T.Vector3().fromBufferAttribute(p, i); if (v.y < 0) { v.y = 0; v.setLength(R); } v.y += floor; return v; };
  const id = (v: T.Vector3) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
  for (let i = 0; i < p.count; i += 3) {
    if (p.getY(i) <= 0 && p.getY(i + 1) <= 0 && p.getY(i + 2) <= 0) continue;
    const t = [at(i), at(i + 1), at(i + 2)]; for (const v of t) pts.push(v.x, v.y, v.z);
    for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = [id(a), id(b)].sort().join("|"); if (seen.has(key) || a.distanceTo(b) < 0.05) continue; seen.add(key); frame.push([a, b]); }
  }
  src.dispose();
  const lamps = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2; return new T.Vector3(Math.cos(a) * (R + 0.2), floor + 0.24, Math.sin(a) * (R + 0.2)); });
  return build(pts, frame, 0.055, lamps, floor, high, new T.CircleGeometry(R * 0.96, 48), (o) => { o.rotation.x = -Math.PI / 2; o.position.y = floor + 0.4; }, R);
}

/** 여섯 폭 유리판을 이어 붙인 긴 온실 — 축은 z */
export function tunnelHouse(R: number, floor: number, high: number, back: number, front: number, step: number): House {
  const pts: number[] = [], frame: [T.Vector3, T.Vector3][] = [], lamps: T.Vector3[] = [], N = 6, n = Math.max(1, Math.round((front - back) / step)), dz = (front - back) / n;
  const at = (k: number, z: number) => new T.Vector3(Math.cos((k / N) * Math.PI) * R, floor + Math.sin((k / N) * Math.PI) * R, z), tri = (...v: T.Vector3[]) => { for (const q of v) pts.push(q.x, q.y, q.z); };
  for (let j = 0; j <= n; j++) { const z = back + j * dz;
    for (let k = 0; k < N; k++) { frame.push([at(k, z), at(k + 1, z)]); if (j < n) tri(at(k, z), at(k + 1, z), at(k, z + dz), at(k + 1, z), at(k + 1, z + dz), at(k, z + dz)); }
    if (j < n) for (let k = 1; k < N; k++) frame.push([at(k, z), at(k, z + dz)]);
    for (const s of [-1, 1]) lamps.push(new T.Vector3(s * (R + 0.2), floor + 0.5, z)); }
  return build(pts, frame, 0.07, lamps, floor, high, new T.PlaneGeometry(R * 1.8, front - back), (o) => { o.rotation.x = -Math.PI / 2; o.position.set(0, floor + 0.36, (front + back) / 2); }, -R * 0.9);
}
