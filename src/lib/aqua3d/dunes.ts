import * as T from "three";

/**
 * 해변 뒤 모래언덕(2026-12-31) — 해변 보기는 평평한 노란 판 뒤에 바로 수평선이 붙어 모래 상자처럼 보였다.
 * 언덕은 전부 수조 상자 **밖**(z < -3)이다: 동물이 걷는 자리 · 물고기 길 · 쉬는 자리의 높이는 하나도 바뀌지 않는다.
 */
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 언덕이 솟기 시작하는 거리 · 마루 · 바다로 내려가는 끝(수조 뒷면에서 뒤로, 월드 칸) */
export const DUNE = { from: 0.4, crest: 6.4, back: 10, end: 19, high: 4.6 } as const;

/** 마루가 들쭉날쭉한 정도 0.35 ~ 1 — 같은 높이의 둑이 아니라 언덕 셋이 겹쳐 보이게 */
export const duneShape = (wx: number, wz: number) =>
  Math.min(1, Math.max(0.35, 0.66 + 0.24 * Math.sin(wx * 0.31 + 1.1) + 0.16 * Math.sin(wx * 0.73 - wz * 0.22) + 0.07 * Math.sin(wx * 1.9 + wz * 0.6)));

/** 뒤로 back(월드 칸)만큼 떨어진 자리에 더할 높이(월드 칸). land = 그 자리 앞 수조 끝이 뭍인 정도 0 ~ 1 */
export function duneRise(wx: number, back: number, land: number): number {
  if (back <= DUNE.from || land <= 0) return 0;
  return DUNE.high * land * duneShape(wx, back) * smooth(DUNE.from, DUNE.crest, back) * (1 - smooth(DUNE.back, DUNE.end, back));
}

/** 정해진 난수 — 열 때마다 같은 언덕 */
const dice = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** 밝은 모래(want)에 견준 풀 밝기 */
const tone = (v: number, want: number) => 0.25 + 0.75 * Math.min(1, v / want);
export const TUFTS = 230, BLADES = 9;

/**
 * 언덕 풀 — 잎 하나 = 삼각형 셋(밑동 · 허리 · 끝). 한 덩어리로 합쳐 한 번에 그린다.
 * ground(x, z) = 루트 안 칸의 높이, scale = 루트 배율(잎이 단계마다 늘어나지 않게 나눈다)
 */
export function makeDuneGrass(opts: { ground: (x: number, z: number) => number; land: (x: number) => number; x0: number; x1: number; scale: readonly [number, number, number]; time: { value: number }; sand?: T.Color }): T.Mesh {
  const { ground, land, x0, x1, time } = opts, [sx, sy, sz] = opts.scale, r = dice(1231);
  const pos: number[] = [], col: number[] = [], sway: number[] = [], idx: number[] = [], c = new T.Color(), dry = new T.Color(0xb9a765), green = new T.Color(0x6f8446), root = new T.Color(0x8d7d4c);
  let made = 0;
  for (let tries = 0; made < TUFTS && tries < TUFTS * 12; tries++) {
    const x = x0 + (x1 - x0) * r(), back = 1.4 + 7.8 * Math.sqrt(r()), z = -3 - back / sz, wx = x * sx;
    // 마루 쪽 · 뭍 쪽에 몰아 난다. 모래가 드러난 골은 비워 둔다
    if (land(x) < 0.75 || r() > 0.12 + 0.88 * smooth(0.5, 0.95, duneShape(wx, back)) * smooth(1.2, 5, back)) continue;
    const y = ground(x, z), tall = 0.7 + 0.7 * r(), mix = r();
    for (let b = 0; b < BLADES; b++) {
      const a = r() * Math.PI * 2, lean = 0.2 + 0.55 * r(), h = tall * (0.6 + 0.4 * r()), w = 0.026 + 0.016 * r(), dx = Math.cos(a), dz = Math.sin(a), ox = (r() - 0.5) * 0.3, oz = (r() - 0.5) * 0.3, k = pos.length / 3;
      const put = (up: number, out: number, side: number, s: number) => { pos.push(x + (ox + dx * out - dz * side) / sx, y + up / sy - 0.02, z + (oz + dz * out + dx * side) / sz); sway.push(s); };
      put(0, 0, -w, 0); put(0, 0, w, 0); put(h * 0.62, lean * h * 0.3, -w * 0.7, 0.4); put(h * 0.62, lean * h * 0.3, w * 0.7, 0.4); put(h * (1 - lean * 0.25), lean * h, 0, 1);
      c.copy(root); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      c.copy(green).lerp(dry, mix * 0.55 + 0.25 * r()); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      c.lerp(dry, 0.55).multiplyScalar(0.96); col.push(c.r, c.g, c.b);
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
    }
    made++;
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setAttribute("aSway", new T.Float32BufferAttribute(sway, 1)); g.setIndex(idx);
  // 잎마다 얇은 면이라 제 법선으로 비추면 반은 까맣다 — 위를 보는 법선 하나로 둔다
  g.setAttribute("normal", new T.Float32BufferAttribute(Array.from({ length: pos.length }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: T.DoubleSide, forceSinglePass: true });
  // 단계마다 모래 빛이 다르다 — 잿빛 모래(8단계)에서 풀만 형광처럼 뜨지 않게 그 모래만큼 어둡고 차게
  if (opts.sand) m.color.setRGB(tone(opts.sand.r, 0.69), tone(opts.sand.g, 0.63), tone(opts.sand.b, 0.46));
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  m.onBeforeCompile = (s) => {
    s.uniforms.aquaTime = time;
    s.vertexShader = `attribute float aSway;uniform float aquaTime;\n${s.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      float duneW=${still ? "0." : "sin(aquaTime*1.3+position.x*3.1+position.z*2.3)*.6+sin(aquaTime*2.7+position.x*7.)*.25"};
      transformed.x+=duneW*aSway*.07/${sx.toFixed(3)};transformed.z+=duneW*aSway*.03/${sz.toFixed(3)};`);
    // 뒷면도 앞면과 같은 밝기(위를 보는 법선을 뒤집지 않는다)
    s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;");
  };
  m.customProgramCacheKey = () => `dune-grass-${sx.toFixed(3)}-${sz.toFixed(3)}-${still}`;
  const mesh = new T.Mesh(g, m); mesh.name = "dune-grass"; mesh.raycast = () => {};
  return mesh;
}
