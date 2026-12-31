/* 큰 파도 — 먼바다에서 밀려오는 물 벽 하나. 규칙(언제 오고, 닿으면 어떻게 되나)은 voyage.ts 의 SURGE · surgeVerdict, 여기는 모양 · 움직임 · 닿는 순간만.
 * 단면(뒤는 완만하게 오르고 앞은 가파르게 떨어지며 꼭대기가 앞으로 말린다)을 너비 방향으로 끌어 만든 면 하나다. 너비 양 끝은 물속으로 잦아든다.
 * 겉면은 바다와 같은 물결 결(waves)이 얼굴을 타고 오르고, 입술 · 앞 얼굴 아래는 거품 결(foam), 얇은 꼭대기는 햇빛이 비쳐 청록으로 밝다.
 * 부서지면 그 자리에 평평한 거품 자국으로 눕고(바다 높이를 따라) 몇 초에 걸쳐 흩어진다. */
import * as T from "three";
import { SURGE } from "../voyage.ts";
import { stage } from "./matter.ts";
import { SKY_GLSL } from "./sky.ts";

/** 단면 — [앞(+) 거리, 높이], 뒤 → 꼭대기 → 말린 입술 → 앞 얼굴 아래. 높이는 1 기준(SURGE.height 를 곱한다) */
const PROFILE: readonly (readonly [number, number])[] = [
  [-26, -0.2], [-19, 0.02], [-13, 0.18], [-8.5, 0.42], [-5, 0.66], [-2.4, 0.86], [-0.6, 0.97], [0.8, 1], [2, 0.95], [2.9, 0.82], [3.3, 0.66], [3.1, 0.52],
  [2.5, 0.46], [2.15, 0.34], [2.35, 0.18], [3, 0.04], [4, -0.2],
];
/** 단면 칸마다 거품(0~1) · 얇기(햇빛이 비치는 정도) */
const FOAM = [0.2, 0.05, 0, 0, 0, 0, 0.06, 0.28, 0.68, 0.9, 0.85, 0.6, 0.3, 0.14, 0.1, 0.18, 0.3];
/** 단면 칸마다 바다와 녹아드는 정도 — 앞 얼굴 밑동은 바다 쪽으로 투명해져 경계가 직선으로 잘리지 않는다 */
const MELT = [0, 0.4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.92, 0.6, 0.22, 0];
const THIN = [0, 0, 0.1, 0.2, 0.35, 0.55, 0.7, 0.7, 0.65, 0.7, 0.75, 0.7, 0.6, 0.4, 0.2, 0.05, 0];
const DEEP = new T.Color(0x0b3445), GLASS = new T.Color(0x22808a);
const sm = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** 부서지는 데 · 거품 자국이 흩어지는 데 걸리는 시간(초) */
const BREAK_S = 1.6, WASH_S = 6;
/** 물 벽 앞의 골 — 벽이 물을 끌어올려 앞쪽 바다가 움푹 꺼진다. 앞(+) 거리 u 와 옆 거리 v 로 0~1 깊이. ocean.ts 의 TROUGH_GLSL 과 같은 식 */
export const TROUGH = { from: 2, deep: 6.5, to: 26, share: 0.3 } as const;
export const troughShape = (u: number, v: number) => sm(TROUGH.from, TROUGH.deep, u) * (1 - sm(TROUGH.deep + 1.5, TROUGH.to, u)) * (1 - sm(SURGE.width * 0.33, SURGE.width * 0.5, Math.abs(v)));

/** 파도 등성이 단면(0~1) — 앞(+) 거리 u. 벽은 가파르고 등은 완만하다 */
export const rideShape = (u: number) => sm(PROFILE[0][0], 0.5, u) * (1 - sm(1.5, 6, u));

export type SurgeHit = { lateral: number; from: number };

export class Surge {
  root: T.Mesh; private geo: T.BufferGeometry; private base: Float32Array; private nu = PROFILE.length;
  /** 부서져 누울 때의 단면 자리 — 말린 입술 칸들이 서로 겹쳐 곧은 띠가 되지 않게 단면 길이를 따라 고르게 편다 */
  private flatX: number[] = [];
  uniforms = { uWaves: { value: null as T.Texture | null }, uFoamT: { value: null as T.Texture | null }, uScroll: { value: new T.Vector2() }, uLit: { value: 1 }, uWash: { value: 0 }, uFade: { value: 1 } };
  /** 파도가 오는 쪽(라디안) · 나아가는 방향 · 가운데 · 몸이 얼마나 솟았나(0~1) · 부서진 지(0 이면 아직) · 거품 자국이 된 지 */
  from = 0; private dir = new T.Vector2(); private at = new T.Vector2(); private rise = 0; private gone = 0; private wash = 0; private hit = false; private speed: number = SURGE.speed; active = false;
  constructor(low: boolean, waves: T.Texture, foam: T.Texture) {
    const nu = this.nu, nv = low ? 48 : 90, N = nu * (nv + 1), edge = new Float32Array(N), pos = new Float32Array(N * 3), colr = new Float32Array(N * 3), uv = new Float32Array(N * 2), surf = new Float32Array(N * 4), idx: number[] = [], c = new T.Color();
    const arc = [0]; for (let i = 1; i < nu; i++) arc.push(arc[i - 1] + Math.hypot(PROFILE[i][0] - PROFILE[i - 1][0], (PROFILE[i][1] - PROFILE[i - 1][1]) * SURGE.height));
    const tot = arc[nu - 1]; this.flatX = arc.map((a) => PROFILE[0][0] + (a / tot) * (PROFILE[nu - 1][0] - PROFILE[0][0]));
    for (let j = 0; j <= nv; j++) {
      const v = j / nv - 0.5, end = 1 - sm(0.3, 0.5, Math.abs(v)), wob = 1 + 0.08 * Math.sin(v * 23.1) + 0.05 * Math.sin(v * 51.7 + 1.3);
      for (let i = 0; i < nu; i++) {
        const [x, y] = PROFILE[i], n = j * nu + i, k = n * 3;
        pos[k] = x * (0.75 + 0.25 * end); pos[k + 1] = y * SURGE.height * end * wob - (1 - end) * 0.6; pos[k + 2] = v * SURGE.width;
        c.copy(DEEP).lerp(GLASS, sm(0.1, 0.95, y) * (0.85 + 0.15 * Math.sin(v * 31 + i))); colr[k] = c.r; colr[k + 1] = c.g; colr[k + 2] = c.b;
        uv[n * 2] = v * SURGE.width / 22; uv[n * 2 + 1] = arc[i] / 22;
        const q = n * 4; surf[q] = FOAM[i] * (0.7 + 0.3 * end) * (0.75 + 0.25 * Math.sin(v * 13.7 + i * 0.7)); surf[q + 1] = THIN[i] * end; surf[q + 2] = end; surf[q + 3] = MELT[i] * (0.82 + 0.18 * Math.sin(v * 37.3 + 0.6) * Math.sin(v * 9.1));
        edge[n] = sm(0, 0.3, arc[i] / tot) * (1 - sm(0.72, 1, arc[i] / tot));
        if (i < nu - 1 && j < nv) { const a = n, b = a + nu; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      }
    }
    this.geo = new T.BufferGeometry(); this.geo.setAttribute("position", new T.BufferAttribute(pos, 3)); this.geo.setAttribute("color", new T.BufferAttribute(colr, 3)); this.geo.setAttribute("aSuv", new T.BufferAttribute(uv, 2)); this.geo.setAttribute("aSurf", new T.BufferAttribute(surf, 4)); this.geo.setAttribute("aEdge", new T.BufferAttribute(edge, 1)); this.geo.setIndex(idx); this.geo.computeVertexNormals(); this.base = pos.slice();
    this.uniforms.uWaves.value = waves; this.uniforms.uFoamT.value = foam;
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0, side: T.DoubleSide, envMapIntensity: 1.15, transparent: true, fog: false });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, stage.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aSuv; attribute vec4 aSurf; attribute float aEdge; varying vec2 vSuv; varying vec4 vSurf; varying float vEdge; varying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSuv = aSuv; vSurf = aSurf; vEdge = aEdge;").replace("#include <project_vertex>", "#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uWaves, uFoamT; uniform vec2 uScroll; uniform float uLit, uWash, uFade, uHaze, uFar; varying vec2 vSuv; varying vec4 vSurf; varying float vEdge; varying vec3 vWp; float sFo = 0.;\n" + SKY_GLSL)
        .replace("#include <color_fragment>", `#include <color_fragment>
  { vec4 f1 = texture2D(uFoamT, vSuv * 1.3 + uScroll * vec2(.2, .6)); vec4 f2 = texture2D(uFoamT, vec2(vSuv.x * 5.5, vSuv.y * 1.1) - uScroll * vec2(.1, 1.2));
    float want = clamp(vSurf.x * (1. - uWash * .5) + uWash * .3, 0., 1.) * mix(1., .6 + .4 * uFade, uWash); float net = f1.r * .65 + f2.r * .45 + f1.a * .25;
    sFo = smoothstep(1.12 - want, 1.24 - want * .55, net) * want;
    diffuseColor.rgb = mix(diffuseColor.rgb * (.92 + .16 * f2.b), vec3(.9, .95, .96) * (.9 + .1 * f1.g), sFo);
    float melt = clamp(vSurf.w, 0., 1.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .075, .15) * (.5 + .5 * uLit), (1. - melt) * .85 * (1. - uWash)); float big = texture2D(uFoamT, vSuv * .23 + vec2(.31, .17)).r * .6 + texture2D(uFoamT, vSuv * .61 - vec2(.13, .42)).a * .4;
    float ragged = smoothstep(.12, .5, min(vEdge, vSurf.z) * 1.25 - .35 + big * .7);
    float graze = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float stand = smoothstep(0., .45, melt) * smoothstep(.08, .42, vEdge * 1.2 - .3 + big * .6) * smoothstep(.03, .24, graze + (big - .5) * .3);
    diffuseColor.a *= mix(stand, min(sFo * 1.15, .85) * ragged, uWash) * uFade; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .8, sFo);")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec2 g = texture2D(uWaves, vSuv + uScroll).gb * .42 + texture2D(uWaves, vSuv * 2.6 - uScroll * 1.4).gb * .22;
    g *= (1. - sFo * .7) * (1. - uWash * .6);
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vSuv), s1 = dFdy(vSuv);
    vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 tn = q1p * s0.x + q0p * s1.x, bn = q1p * s0.y + q0p * s1.y;
    float det = max(dot(tn, tn), dot(bn, bn)); float sc = det == 0. ? 0. : inversesqrt(det);
    normal = normalize(normal - (tn * g.x + bn * g.y) * sc); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); totalEmissiveRadiance += vec3(.07, .36, .33) * vSurf.y * (1. - sFo) * uLit * (.35 + .65 * rim) * (1. - uWash); }`)
        .replace("#include <tonemapping_fragment>", `{ vec3 air = vWp - cameraPosition; float ad = length(air); float af = 1. - exp(-pow(ad / uHaze, 1.35)); af = max(af, smoothstep(.45, 1., ad / uFar) * .96); air /= max(ad, .001); gl_FragColor.rgb = mix(gl_FragColor.rgb, skyBase(normalize(vec3(air.x, max(air.y, .012), air.z))), clamp(af, 0., 1.)); }
#include <tonemapping_fragment>`);
    };
    this.root = new T.Mesh(this.geo, mat);
    this.root.visible = false; this.root.frustumCulled = false; this.root.renderOrder = 2; this.root.name = "surge";
  }
  /** 배(x, z) 앞쪽 dist 에서 from 쪽으로부터 밀려오게 놓는다 */
  spawn(x: number, z: number, from: number) {
    this.from = from; this.dir.set(-Math.cos(from), -Math.sin(from)); this.at.set(x - this.dir.x * SURGE.dist, z - this.dir.y * SURGE.dist);
    this.rise = 0; this.gone = 0; this.wash = 0; this.hit = false; this.speed = SURGE.speed; this.active = true; this.root.visible = true; (this.root.material as T.MeshStandardMaterial).depthWrite = true; this.root.rotation.set(0, -Math.atan2(this.dir.y, this.dir.x), 0);
  }
  /** 물가 · 닻을 내린 곳에 닿았다 — 부서지며 잦아든다 */
  fade() { if (this.active && !this.gone) this.gone = 0.001; }
  /** 물 벽이 서 있나(부서지는 중 · 거품 자국은 아니다) */
  get standing() { return this.active && !this.gone; }
  /** 물리 걸음마다 — 움직이고, 배 자리가 파도 앞 얼굴을 지나면 한 번 알린다. 파도 앞에 물보라를 흩뿌릴 자리를 spray 로 준다.
   * 배나 사진기(cx, cz)에 닿으면 그 자리에서 부서진다 — 물 벽이 화면을 통째로 덮지 않게 */
  step(dt: number, bx: number, bz: number, cx: number, cz: number, spray: (x: number, y: number, z: number, big: boolean) => void): SurgeHit | null {
    if (!this.active) return null;
    const before = (bx - this.at.x) * this.dir.x + (bz - this.at.y) * this.dir.y;
    if (this.gone) this.speed *= Math.exp(-dt * 1.6);
    this.at.x += this.dir.x * this.speed * dt; this.at.y += this.dir.y * this.speed * dt;
    const after = (bx - this.at.x) * this.dir.x + (bz - this.at.y) * this.dir.y, lateral = -(bx - this.at.x) * this.dir.y + (bz - this.at.y) * this.dir.x;
    const cam = (cx - this.at.x) * this.dir.x + (cz - this.at.y) * this.dir.y, camIn = cam < 5 && Math.abs(-(cx - this.at.x) * this.dir.y + (cz - this.at.y) * this.dir.x) < SURGE.width * 0.5;
    const was = this.gone;
    if (this.gone) this.gone += dt * (this.hit ? 3.2 : 1.4); else if (after < 1 || camIn) this.gone = 0.001;
    if (this.gone >= BREAK_S) this.wash += dt;
    this.rise = Math.min(1, this.rise + dt / 2.2);
    if (this.wash > WASH_S) { this.active = false; this.root.visible = false; return null; }
    const h = this.height(), side = (v: number) => [this.at.x - this.dir.y * v + this.dir.x * 2.6, this.at.y + this.dir.x * v + this.dir.y * 2.6] as const;
    /* 꼭대기 물보라 — 서 있는 동안 드문드문, 부서지는 순간엔 너비 전체로 크게 한 번 */
    if (h > 0.6 && !this.gone && Math.random() < dt * 9) { const [px, pz] = side((Math.random() - 0.5) * SURGE.width * 0.7); spray(px, SURGE.height * 0.85 * h, pz, false); }
    if (!was && this.gone) for (let i = 0; i < 14; i++) { const [px, pz] = side((i / 13 - 0.5) * SURGE.width * 0.75 + (Math.random() - 0.5) * 6); spray(px, SURGE.height * 0.7, pz, true); }
    if (!this.hit && this.rise > 0.9 && this.gone < 0.9 && before > 0 && after <= 0 && Math.abs(lateral) < SURGE.width * 0.42) { this.hit = true; return { lateral, from: this.from }; }
    return null;
  }
  /** 골의 깊이(m) — 솟은 만큼, 부서지면 같이 잦아든다 */
  get troughDepth() { return this.active ? SURGE.height * TROUGH.share * this.height() : 0; }
  /** 바다에 넘길 골 — (가운데 x, z, 나아가는 방향 x, z) · 깊이 */
  troughTo(v: T.Vector4) { v.set(this.at.x, this.at.y, this.dir.x, this.dir.y); return this.troughDepth; }
  /** 그 자리의 골 높이(음수) — 배 · 사진기가 골을 따라 내려앉게 */
  troughAt(x: number, z: number) { const k = this.troughDepth; if (k < 0.01) return 0; const ox = x - this.at.x, oz = z - this.at.y; return -k * troughShape(ox * this.dir.x + oz * this.dir.y, -ox * this.dir.y + oz * this.dir.x); }
  /** 떠 있는 것이 타고 오르는 높이(m, 바다 위) — 앞의 골에서 내려갔다가 벽을 타고 올라 등으로 미끄러져 내려온다. 부표 밭이 쓴다 */
  rideAt(x: number, z: number) {
    const h = this.active ? this.height() : 0; if (h < 0.01) return 0; const ox = x - this.at.x, oz = z - this.at.y, u = ox * this.dir.x + oz * this.dir.y, v = Math.abs(-ox * this.dir.y + oz * this.dir.x);
    return rideShape(u) * SURGE.height * h * (1 - sm(SURGE.width * 0.3, SURGE.width * 0.5, v)) + this.troughAt(x, z);
  }
  private height() { return sm(0, 1, this.rise) * (1 - sm(0, BREAK_S, this.gone)); }
  /** 그릴 때 한 번 — 모양을 다시 짓는다. hAt 은 그 자리의 바다 높이(부서진 뒤 거품 자국이 물결을 따라 눕는다) */
  shape(t: number, hAt: (x: number, z: number) => number) {
    if (!this.active) return;
    /* 솟는 동안은 물속에서 올라오고(r), 부서지면(kc 가 0 으로) 그 자리 바다 높이로 눕는다(flat) */
    const r = sm(0, 1, this.rise), kc = 1 - sm(0, BREAK_S, this.gone), flat = 1 - kc, p = this.geo.attributes.position as T.BufferAttribute, a = p.array as Float32Array, nu = this.nu, dx = this.dir.x, dz = this.dir.y;
    for (let k = 0; k < a.length; k += 3) {
      const i = (k / 3) % nu, z = this.base[k + 2], sway = Math.sin(z * 0.09 + t * 1.3) * 0.5 + Math.sin(z * 0.23 - t * 2.1) * 0.25;
      /* 얼굴 전체도 너비를 따라 휜다 — 곧게 끌어 만든 면이라 옆에서 보면 윤곽이 자로 그은 직선이었다. 뒤로만 휘어 닿기 판정(step)보다 앞서지 않는다 */
      const bend = -(1.6 + Math.sin(z * 0.047 + t * 0.6) * 1.1 + Math.sin(z * 0.13 + 1.1 - t * 0.9) * 0.45) * r * kc;
      const lx = this.base[k] + bend + (i >= 8 && i <= 13 ? sway * 0.6 * r * kc : 0), stand = this.base[k + 1] * r * (1 + sway * 0.05) - (1 - r) * 0.8;
      let y = stand, fx = lx;
      if (flat > 0.01) { fx = lx * kc + this.flatX[i] * flat; const wx = this.at.x + fx * dx - z * dz, wz = this.at.y + fx * dz + z * dx; y = stand * kc + (hAt(wx, wz) + 0.07) * flat; }
      a[k] = fx; a[k + 1] = y;
    }
    p.needsUpdate = true; if (flat > 0.01 && flat < 0.99) this.geo.computeVertexNormals();
    this.root.position.set(this.at.x, 0, this.at.y);
    (this.root.material as T.MeshStandardMaterial).depthWrite = flat < 0.35;
    this.uniforms.uScroll.value.set(t * 0.006, -t * 0.05); this.uniforms.uWash.value = sm(0.2, 1, flat); this.uniforms.uFade.value = 1 - sm(WASH_S * 0.35, WASH_S, this.wash);
  }
  dispose() { this.geo.dispose(); (this.root.material as T.Material).dispose(); }
}
