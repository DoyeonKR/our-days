import * as T from "three";
import { WORLD } from "./world.ts";
import { tunnelHouse } from "./glasshouse.ts";
import type { Obstacle } from "./habits.ts";

/** 터널 수족관(2026-11-10) [사용자: "어항이 아니고 정말 하나의 수족관 같이 최종형태는 터널 형태처럼 엄청 웅장했으면"]
 *  대수족관(7단계 이상)은 앞뒤로 깊다(TUNNEL_DEEP 배). 앞유리에서 안쪽으로 반원 유리 터널이 뻗고 — 금속 갈비뼈 · 바닥 길과 양옆 빛 띠 —
 *  카메라가 그 안을 천천히 걸으며 양옆 · 머리 위로 지나가는 물고기를 본다. 터널 끝 너머엔 수조 뒤쪽 바위가 보인다.
 *  유리는 가장자리일수록 짙게 비치는 셰이더 한 장(투과 재질은 폰에서 비싸다). 물고기는 터널 둘레를 장애물로 보고 비켜 간다(tunnelObstacles). */
/* 2026-12-30 [사용자: "해저수조는 더 너프된 느낌이야"] 2.3 → 4.2 — 수조 v2 가 바다를 옆 1.6 · 앞뒤 2.6배 넓혔는데 터널만 옛 크기라 밖에서 실오라기로 보였다. 바닥에서 차지하는 몫은 v2 전과 같다 */
export const TUNNEL_R = 4.2;
/** 지붕 높이 — 반지름보다 낮은 둥근 천장. 반원 그대로 키우면 지붕 위로만 다니는 물고기가 위로 밀려 아래쪽 물이 비었다(아래 40% 에 사는 몫 16.9 → 14.8%) */
export const TUNNEL_H = 3.2;
/** 대수족관의 앞뒤 깊이 배율 — 수조 · 바닥 · 물고기 길 · 장식 자리가 모두 이 배율로 깊어진다 */
export const TUNNEL_DEEP = 2.4;
/** 유리 바깥에 모래가 닿는 두께 — 이 안쪽 모래는 그리지 않고(habitat.cutTunnel) 같은 자리에 흙벽을 세운다 */
export const TUNNEL_SKIN = 0.16;
// 단계별 볼거리는 tiers.ts 한곳(화면도 읽는다 — three 없이)
import { TUNNEL_TIER } from "./tiers.ts";
export { DOME_TIER, TUNNEL_TIER, WHALE_TIER } from "./tiers.ts";
export const tankDeep = (tier: number) => (tier >= TUNNEL_TIER ? TUNNEL_DEEP : tier >= 7 ? 1 + 0.2 * (tier - 6) : 1);
/** 터널 앞 · 뒤 끝(월드 z) — 앞유리(z = 3 × 깊이)에서 시작해 뒤 바위 앞에서 끝난다 */
export const tunnelSpan = (deep: number) => ({ front: 3 * deep, back: -3 * deep + 2.6 });
/** 물고기가 비켜 갈 기둥들 — 터널 축(x = 0)을 따라. 물고기 길의 좌표(앞뒤 · 높이를 늘리기 전)로 준다 */
export function tunnelObstacles(deep: number, tall: number): Obstacle[] {
  const { front, back } = tunnelSpan(deep), out: Obstacle[] = [];
  for (let z = back + 0.6; z < front; z += 1.4) out.push({ x: 0, z: z / deep, r: TUNNEL_R * 0.95, h: (TUNNEL_H + 0.25) / tall });
  return out;
}

export type Tunnel = { root: T.Group; dispose: () => void; animate: (t: number) => void; /** 안에서 볼 때는 밖에서만 보이는 겉(glasshouse)을 숨긴다 */ setInside: (on: boolean) => void };

export function makeTunnel(deep: number, /** 바깥 모래 높이(월드) — 주면 유리 밑동에 모래가 쌓인 흙벽을 세운다 */ ground?: (x: number, z: number) => number): Tunnel {
  const root = new T.Group();
  root.name = "tunnel-aquarium";
  const { front, back } = tunnelSpan(deep), L = front - back, mid = (front + back) / 2, R = TUNNEL_R, floor = WORLD.floor;
  root.scale.y = TUNNEL_H / R; root.position.y = floor * (1 - TUNNEL_H / R); // 바닥을 붙인 채 천장만 낮춘다
  const geometries: T.BufferGeometry[] = [], materials: T.Material[] = [];
  const time = { value: 0 };

  // 반원 유리관 — 축은 z, 바닥에서 솟는다. 뒤 끝은 둥근 유리 마개
  const segA = 48, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segA; i++) {
    const a = (i / segA) * Math.PI, cx = Math.cos(a), cy = Math.sin(a);
    for (const [j, z] of [back, front].entries()) {
      pos.push(R * cx, floor + R * cy, z);
      nor.push(cx, cy, 0);
      uv.push(j, i / segA);
    }
  }
  for (let i = 0; i < segA; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const tube = new T.BufferGeometry();
  tube.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  tube.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  tube.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  tube.setIndex(idx);
  const cap = new T.CircleGeometry(R, 48, 0, Math.PI);
  cap.translate(0, floor, back);
  geometries.push(tube, cap);
  const glass = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    uniforms: { aquaTime: time },
    vertexShader: "varying vec3 vN;varying vec3 vW;varying vec2 vUv;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
    fragmentShader: `varying vec3 vN;varying vec3 vW;varying vec2 vUv;uniform float aquaTime;
      void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(normalize(vN),v)),3.);
        float streak=pow(max(0.,sin(vW.z*.45+vUv.y*7.-aquaTime*.25)),40.);
        vec3 c=mix(vec3(.55,.85,.9),vec3(.9,1.,1.),f);
        gl_FragColor=vec4(c,.03+f*.28+streak*.08);
        #include <colorspace_fragment>
      }`,
  });
  materials.push(glass);
  for (const g of [tube, cap]) {
    const m = new T.Mesh(g, glass);
    m.name = "tunnel-glass";
    m.renderOrder = 2;
    m.raycast = () => {};
    root.add(m);
  }

  // 갈비뼈 — 3.4 칸마다 금속 아치(은은히 빛나는 테). 1.8 칸이면 밖에서는 용수철처럼, 안에서는 머리 위를 늘 가로막았다(2026-12-30)
  const metal = new T.MeshStandardMaterial({ color: 0x2c3e44, metalness: 0.8, roughness: 0.32, emissive: 0x0d3640, emissiveIntensity: 0.7 });
  materials.push(metal);
  const rib = new T.TorusGeometry(R + 0.06, 0.08, 6, 48, Math.PI);
  geometries.push(rib);
  const ribs = new T.Group(); // 안에서만 보인다 — 밖에서는 밝은 유리 온실이 대신한다
  root.add(ribs);
  for (let z = back; z <= front + 1e-6; z += 3.4) {
    const m = new T.Mesh(rib, metal);
    m.position.set(0, floor, z);
    m.raycast = () => {};
    ribs.add(m);
  }

  // 바닥 길 — 어두운 돌판 · 양옆의 푸른 빛 띠(관람객 길) · 밑동을 받치는 낮은 벽
  const walk = new T.PlaneGeometry(R * 2, L);
  walk.rotateX(-Math.PI / 2);
  const strip = new T.BoxGeometry(0.14, 0.06, L);
  const curb = new T.BoxGeometry(0.28, 0.5, L);
  geometries.push(walk, strip, curb);
  const stone = new T.MeshStandardMaterial({ color: 0x1d2a30, roughness: 0.42, metalness: 0.3, emissive: 0x071a20, emissiveIntensity: 0.5 });
  const glow = new T.MeshBasicMaterial({ color: 0x5fe8ff });
  materials.push(stone, glow);
  const put = (g: T.BufferGeometry, mat: T.Material, x: number, y: number) => {
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, mid);
    m.raycast = () => {};
    root.add(m);
  };
  put(walk, stone, 0, floor + 0.32);
  for (const s of [-1, 1]) {
    put(strip, glow, s * R * 0.86, floor + 0.36);
    put(curb, metal, s * (R + 0.02), floor + 0.17);
  }

  // 끝 벽과 출입문(2026-12-31) — 뒤가 뚫려 있어 밖에서 보면 관 속이 앞은 짙은 길 · 뒤는 모래로 뚝 갈라져 보였다. 실제 해저터널처럼 벽 속으로 이어진다
  const arch = (w: number, tall: number) => { const c = new T.Shape(); c.moveTo(-w, 0); c.lineTo(-w, tall - w); c.absarc(0, tall - w, w, Math.PI, 0, true); c.lineTo(w, 0); return new T.ShapeGeometry(c, 16); };
  const bulk = new T.CircleGeometry(R + 0.05, 40, 0, Math.PI), trim = arch(1.32, 3.1), door = arch(1.12, 2.86), doorLight = new T.MeshBasicMaterial({ color: 0xf3c98a });
  geometries.push(bulk, trim, door); materials.push(doorLight);
  // 문은 안에서만 — 바깥 위에서 보면 유리에 붙은 흰 딱지로 보였다
  const doorway: T.Mesh[] = [];
  for (const [g, mat, y, z] of [[bulk, stone, 0, 0.05], [trim, metal, 0.32, 0.09], [door, doorLight, 0.32, 0.12]] as const) { const m = new T.Mesh(g, mat); m.position.set(0, floor + y, back + z); m.raycast = () => {}; root.add(m); if (g !== bulk) { m.name = "tunnel-door"; m.visible = false; doorway.push(m); } }

  // 흙벽(2026-12-31) — 모래가 유리에 기대 쌓인 단면. 없으면 안에서 볼 때 모래판 밑이 뚫려 보인다
  if (ground) {
    const Q = R + TUNNEL_SKIN, n = 32, rows = 4, k = R / TUNNEL_H, up = (x: number, z: number) => Math.max(0, (ground(x, z) - floor) * k), p: number[] = [], ix: number[] = [];
    for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const z = back + (i / n) * L, a = Math.asin(Math.min(0.9, (up(s * Q, z) + 0.03) / Q)); for (let j = 0; j <= rows; j++) p.push(s * Q * Math.cos(a * j / rows), floor + Q * Math.sin(a * j / rows), z); }
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const o = (s * (n + 1) + i) * (rows + 1) + j; ix.push(o, o + 1, o + rows + 1, o + 1, o + rows + 2, o + rows + 1); }
    const b = p.length / 3, h = floor + Math.max(up(-Q * 0.9, back), up(0, back), up(Q * 0.9, back)); p.push(-Q, floor, back - 0.02, Q, floor, back - 0.02, -Q, h, back - 0.02, Q, h, back - 0.02); ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    const wall = new T.BufferGeometry(); wall.setAttribute("position", new T.Float32BufferAttribute(p, 3)); wall.setIndex(ix); wall.computeVertexNormals();
    const soil = new T.MeshBasicMaterial({ color: 0x3f4636, side: T.DoubleSide }); geometries.push(wall); materials.push(soil);
    const m = new T.Mesh(wall, soil); m.name = "tunnel-soil"; m.raycast = () => {}; root.add(m);
  }

  // 밖에서만 보이는 겉(2026-12-30, README 10.136) — 어두운 갈비뼈만 보이면 물속에 놓인 용수철 같았다
  const house = tunnelHouse(R + 0.12, floor, TUNNEL_H, back, front, 3.4, time);
  root.add(house.root);

  return {
    root,
    animate(t) { time.value = t; },
    setInside(on) { house.root.visible = !on; ribs.visible = on; for (const m of doorway) m.visible = on; },
    dispose() { house.dispose(); geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose()); root.removeFromParent(); },
  };
}
