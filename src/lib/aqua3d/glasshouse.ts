import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** 바다에서 본 유리 건물(2026-12-30, README 10.136) — 돔 · 터널의 '밖에서만 보이는' 겉.
 *  안에서 보는 유리는 거의 투명해야 물고기가 잘 보이지만, 그대로 밖에서 보면 금빛 철사 공 · 검은 용수철이었다.
 *  그래서 밖에서만 돔은 각진 유리판(판마다 다르게 비친다) · 터널은 매끈한 아크릴 관 · 쇠 뼈대 · 안에서 새는 따뜻한 불빛을 입힌다. 안에 들어가면 통째로 숨긴다. */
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
function build(panel: T.BufferGeometry, skeleton: T.BufferGeometry, lamps: T.Vector3[], floor: number, high: number, light: T.BufferGeometry, lightAt: (o: T.Mesh) => void, /** 불빛이 닿는 거리 — 음수면 둥글게가 아니라 길 양옆으로 */ reach: number, /** 둥근 관(터널)이면 물결 시계를 준다 — 매끈한 아크릴로 비친다 */ time?: { value: number }): House {
  const root = new T.Group(); root.name = "glasshouse";
  const glass = new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { base: { value: floor }, high: { value: high }, aquaTime: time ?? { value: 0 } },
    vertexShader: "attribute float aF;varying vec3 vN;varying vec3 vW;varying float vF;void main(){vF=aF;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    // pane by pane: the rim turns milky, the top mirrors the bright surface, and lamp light from inside warms the foot
    fragmentShader: time ? `varying vec3 vN;varying vec3 vW;uniform float base;uniform float high;uniform float aquaTime;
      // one smooth acrylic tube: clear in the middle, thick and milky at the rim, the rippling surface sliding over its back
      void main(){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);float nv=abs(dot(n,v)),f=pow(1.-nv,2.6);vec3 r=reflect(-v,n);
        float sky=smoothstep(.2,1.,r.y),top=pow(max(n.y,0.),2.);
        float wob=sin(vW.z*1.9+sin(vW.x*2.3+aquaTime*.7)*1.5+aquaTime*.55)*.5+sin(vW.z*3.7-vW.x*2.9-aquaTime*.8)*.5;
        float sun=smoothstep(.25,1.,wob)*top,line=pow(max(0.,dot(r,normalize(vec3(-.34,.86,.38)))),26.);
        float warm=exp(-max(0.,vW.y-base)/high*4.6);
        vec3 c=mix(vec3(.05,.24,.33),vec3(.80,.97,1.),clamp(f*.95+sky*.22,0.,1.))+vec3(1.,.66,.30)*warm*.45+vec3(.75,.95,1.)*(sun*.35+line*.7);
        gl_FragColor=vec4(c,clamp(.12+f*.72+sky*.08+sun*.16+line*.5+warm*.12,0.,.95));
        #include <colorspace_fragment>
      }` : `varying vec3 vN;varying vec3 vW;varying float vF;uniform float base;uniform float high;
      void main(){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);float f=pow(1.-abs(dot(n,v)),2.4);vec3 r=reflect(-v,n);
        float sky=smoothstep(.15,.95,r.y),glint=pow(max(0.,dot(r,vec3(-.34,.86,.38))),40.);
        float warm=exp(-max(0.,vW.y-base)/high*3.4);
        vec3 c=mix(vec3(.10,.34,.46),vec3(.78,.94,1.),clamp(f*.75+sky*.4+vF*.14,0.,1.))+vec3(1.,.66,.30)*warm*.6+glint*.8;
        gl_FragColor=vec4(c,clamp(.15+f*.45+sky*.14+vF*.07+warm*.2+glint*.6,0.,.92));
        #include <colorspace_fragment>
      }`,
  });
  const steel = new T.MeshStandardMaterial(time ? { color: 0x8fa6ad, metalness: 0.55, roughness: 0.34, emissive: 0x24424c, emissiveIntensity: 0.4 } : { color: 0xdfe8ea, metalness: 0.25, roughness: 0.42, emissive: 0x3a5560, emissiveIntensity: 0.35 });
  const bulb = new T.MeshBasicMaterial({ color: 0xffe2a6 });
  const pool = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { reach: { value: reach } },
    vertexShader: "varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 vP;uniform float reach;
      void main(){float d=clamp(1.-abs(reach>0.?length(vP)/reach:vP.x/-reach),0.,1.);gl_FragColor=vec4(vec3(1.,.70,.34)*(reach>0.?.22+d*.75:.05+.85*pow(1.-d,5.)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const lampParts = lamps.map((p) => new T.IcosahedronGeometry(0.11, 1).translate(p.x, p.y, p.z)), lampGeo = mergeGeometries(lampParts)!; lampParts.forEach((g) => g.dispose());
  const geos = [panel, skeleton, lampGeo, light], mats = [glass, steel, bulb, pool];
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
  return build(panes(pts), bars(frame, 0.055), lamps, floor, high, new T.CircleGeometry(R * 0.96, 48), (o) => { o.rotation.x = -Math.PI / 2; o.position.y = floor + 0.4; }, R);
}

/** 바다 밑 유리 터널 — 매끈한 아크릴 관을 쇠 고리가 마디마다 죈다. 축은 z.
 *  여섯 폭으로 각진 유리판에 하얀 뼈대를 두르니 물속에 놓인 비닐하우스 도면 같았다(2026-12-31) */
export function tunnelHouse(R: number, floor: number, high: number, back: number, front: number, step: number, time: { value: number }): House {
  const len = front - back, mid = (front + back) / 2, n = Math.max(1, Math.round(len / step)), dz = len / n, lamps: T.Vector3[] = [], parts: T.BufferGeometry[] = [];
  const tube = new T.CylinderGeometry(R, R, len, 48, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, floor, mid);
  for (let j = 0; j <= n; j++) { const z = back + j * dz;
    parts.push(new T.TorusGeometry(R, 0.11, 6, 40, Math.PI).translate(0, floor, z));
    for (const s of [-1, 1]) parts.push(new T.CylinderGeometry(0.17, 0.2, 0.34, 8).translate(s * R, floor + 0.17, z)); }
  for (const s of [-1, 1]) { parts.push(new T.BoxGeometry(0.2, 0.2, len).translate(s * R, floor + 0.1, mid));
    for (let z = back + 0.6; z < front; z += 1.2) lamps.push(new T.Vector3(s * (R + 0.2), floor + 0.3, z)); }
  const frame = mergeGeometries(parts)!; parts.forEach((g) => g.dispose());
  return build(tube, frame, lamps, floor, high, new T.PlaneGeometry(R * 1.8, len), (o) => { o.rotation.x = -Math.PI / 2; o.position.set(0, floor + 0.36, mid); }, -R * 0.9, time);
}
