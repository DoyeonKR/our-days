/** 벼랑 지킴이(2026-12-30) [사용자: "해변 절벽에 … 톤앤매너에 맞게"] — 모래사장 밑 바위 절벽(reef.ts) 속 해식동굴에서 이쪽을 내다보는 바위 거인. 우리 바다를 위해 새로 지은 캐릭터다. 얼굴은 동굴 턱보다 안쪽 · 그늘 속에 있다[사용자: "벽 안에서 쳐다보는 느낌으로"].
 *  넓적한 바위 얼굴 · 처진 눈썹 바위 · 뭉툭한 코 · 다문 입 · 산호 왕관 · 졸린 물빛 눈. 바위 무늬는 절벽과 같은 사진이라 벽과 이어진다.
 *  자리로만 정한 결이라 두 폰이 같은 얼굴을 본다. 치수는 얼굴 반높이를 1 로 본 칸. 셰이더 원문은 ASCII 만 */
import * as T from "three";

const h2 = (x: number, y: number, s: number) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x: number, y: number, s: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), p = h2(i, j, s), q = h2(i + 1, j, s), r = h2(i, j + 1, s), t = h2(i + 1, j + 1, s); return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b; };
const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bell = (x: number, w: number) => Math.exp(-(x / w) * (x / w));
/** 얼굴 그물의 반폭 · 반높이, 눈 자리(얼굴 칸) */
export const FACE = { w: 1.3, h: 1.12 }, EYE = { x: 0.43, y: 0.1, r: 0.2 };
/** 얼굴의 앞뒤 · 밝기 · 물때 — 가장자리는 벽 속으로 묻힌다 */
export function relief(x: number, y: number): { z: number; shade: number; moss: number } {
  const ax = Math.abs(x), rr = Math.hypot(x / 1.16, y / 1.02) + (noise(x * 2.4, y * 2.4, 5) - 0.5) * 0.16, eye = Math.hypot((ax - EYE.x) / 0.31, (y - EYE.y) / 0.24);
  let z = 0.6 * Math.sqrt(Math.max(0, 1 - Math.min(1, rr) ** 2)) - 0.75 * sm(0.86, 1.12, rr);
  const brow = 0.36 - 0.2 * (ax / 0.7) ** 2; z += 0.2 * bell(y - brow, 0.1) * sm(0.86, 0.6, ax) * sm(0.02, 0.14, ax);
  z += 0.1 * bell(ax, 0.1) * sm(0.36, 0.1, y) * sm(-0.2, 0, y) + 0.3 * Math.sqrt(Math.max(0, 1 - (x / 0.25) ** 2 - ((y + 0.15) / 0.19) ** 2));
  z += 0.12 * bell(ax - 0.56, 0.2) * bell(y + 0.2, 0.16);
  const line = -0.47 + 0.11 * (ax / 0.5) ** 2, lips = sm(0.56, 0.42, ax), slit = lips * bell(y - line, 0.024); z += lips * 0.075 * (bell(y - line - 0.07, 0.05) + bell(y - line + 0.075, 0.055)) - 0.08 * slit;
  z -= 0.17 * sm(1.1, 0.4, eye);
  // 돌결 — 켜 · 금 · 잔 굴곡
  const lay = Math.abs((((y * 4.2 + x * 0.5 + noise(x * 2, y * 2, 13) * 1.3) % 1) + 1) % 1 - 0.5) * 2, crack = sm(0.1, 0.01, Math.abs(noise(x * 3.3, y * 3.3, 23) - 0.5)) * sm(0.45, 0.65, noise(x * 1.7, y * 1.7, 29));
  z += 0.03 * lay + 0.07 * (noise(x * 5, y * 5, 31) - 0.5) + 0.03 * (noise(x * 15, y * 15, 33) - 0.5) - 0.045 * crack;
  const shade = (0.72 + 0.4 * lay * 0.5 + 0.2 * noise(x * 5, y * 5, 31)) * (1 - 0.78 * sm(1.25, 0.6, eye)) * (1 - 0.4 * bell(y - brow + 0.14, 0.07) * sm(0.8, 0.6, ax)) * (1 - 0.35 * bell(y + 0.36, 0.05) * bell(ax, 0.26)) * (1 - 0.8 * slit) * (1 - 0.55 * crack);
  /* 동굴 그늘 — 가장자리 · 이마일수록 어둡다 */ const cave = (1 - 0.72 * sm(0.45, 0.95, Math.hypot(x / 1.16, y / 1.02))) * (1 - 0.35 * sm(0.2, 0.7, y));
  return { z, shade: Math.max(0.05, shade * cave * 0.8), moss: sm(0.45, 0.8, noise(x * 2.6 + 4, y * 2.2, 41) + 0.35 * bell(y - brow - 0.08, 0.1) + 0.25 * sm(0.55, 0.95, y)) };
}

type Bag = { p: number[]; c: number[]; m: number[]; i: number[] };
const bag = (): Bag => ({ p: [], c: [], m: [], i: [] });
/** 덩이 하나를 그물에 더한다. rock = 절벽 무늬를 쓰는 몫 */
function lump(b: Bag, g: T.BufferGeometry, at: T.Matrix4, tint: (x: number, y: number, z: number, o: T.Color) => void, rock = 0) {
  const q = g.attributes.position, v = new T.Vector3(), o = new T.Color(), n = b.p.length / 3, ix = g.index!;
  for (let k = 0; k < q.count; k++) { v.fromBufferAttribute(q, k); tint(v.x, v.y, v.z, o); v.applyMatrix4(at); b.p.push(v.x, v.y, v.z); b.c.push(o.r, o.g, o.b); b.m.push(rock, 1); }
  for (let k = 0; k < ix.count; k++) b.i.push(n + ix.getX(k)); g.dispose();
}
const seal = (b: Bag) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(b.p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(b.c, 3)); g.setAttribute("aMix", new T.Float32BufferAttribute(b.m, 2)); g.setIndex(b.i); g.computeVertexNormals(); return g; };
const UP = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1);

/** 바위 얼굴 + 산호 왕관 + 따개비 */
export function faceGeometry(): T.BufferGeometry {
  const b = bag(), nu = 64, nv = 56, M = new T.Matrix4(), Q = new T.Quaternion();
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const x = -FACE.w + (2 * FACE.w * u) / nu, y = -FACE.h + (2 * FACE.h * v) / nv, r = relief(x, y); b.p.push(x, y, r.z); b.c.push(0.13 * r.shade, 0.24 * r.shade, 0.16 * r.shade); b.m.push(1 - 0.62 * r.moss, r.shade); }
  for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) { const a = v * (nu + 1) + u, x = -FACE.w + (2 * FACE.w * (u + 0.5)) / nu, y = -FACE.h + (2 * FACE.h * (v + 0.5)) / nv; if (Math.hypot(x / 1.16, y / 1.02) > 1.09) continue; /* 네모난 그물의 귀는 버린다 */ b.i.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  // 산호 왕관 — 이마 위에 가지 친 산호가 부채처럼 선다
  const hues = [new T.Color(0.86, 0.34, 0.24), new T.Color(0.9, 0.56, 0.3), new T.Color(0.78, 0.36, 0.46)], tip = new T.Color(0.98, 0.86, 0.68);
  const grow = (from: T.Vector3, dir: T.Vector3, len: number, rad: number, deep: number, id: number) => {
    const to = from.clone().addScaledVector(dir, len), hue = hues[id % 3]; Q.setFromUnitVectors(UP, dir); lump(b, new T.CylinderGeometry(rad * 0.68, rad, len, 7, 2), M.compose(from.clone().add(to).multiplyScalar(0.5), Q, ONE), (_x, y, _z, o) => { o.copy(hue).lerp(tip, deep ? 0 : 0.65 * sm(-0.2, 0.5, y / len)); });
    if (!deep) { lump(b, new T.SphereGeometry(rad * 0.74, 7, 5), M.makeTranslation(to.x, to.y, to.z), (_x, _y, _z, o) => { o.copy(hue).lerp(tip, 0.7); }); return; }
    for (const s of [-1, 1]) { const k = id * 7 + s + deep * 3, turn = s * (0.36 + 0.3 * h2(k, 1, 51)), c = Math.cos(turn), n = Math.sin(turn); grow(to, new T.Vector3(dir.x * c - dir.y * n, dir.x * n + dir.y * c, dir.z + 0.35 * (h2(k, 2, 52) - 0.4)).normalize(), len * (0.66 + 0.2 * h2(k, 3, 53)), rad * 0.7, deep - 1, id); }
  };
  for (let k = 0; k < 9; k++) { const t = (k / 8) * 2 - 1, x = t * 0.72, y = 0.72 - 0.2 * t * t; grow(new T.Vector3(x, y, relief(x, y).z + 0.12), new T.Vector3(t * 0.55, 1, 0.95).normalize(), 0.15 + 0.08 * h2(k, 5, 54) + 0.05 * (1 - Math.abs(t)), 0.036, 2, k); }
  // 따개비 — 볼 옆과 코 옆에 무리 지어
  const N = new T.Vector3(), at = new T.Vector3(); for (const [cx, cy, n, sp] of [[0.86, 0.02, 11, 0.13], [-0.8, -0.3, 9, 0.13], [0.3, 0.52, 6, 0.09]] as const) for (let k = 0; k < n; k++) {
    const a = h2(k, cx * 9, 61) * 6.28, d = Math.sqrt(h2(k, cy * 9, 62)) * sp, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = 0.02 + 0.022 * h2(k, cx + cy, 63), e = 0.03; N.set(relief(x - e, y).z - relief(x + e, y).z, relief(x, y - e).z - relief(x, y + e).z, 2 * e).normalize(); Q.setFromUnitVectors(UP, N); at.set(x, y, relief(x, y).z).addScaledVector(N, r * 0.35);
    lump(b, new T.CylinderGeometry(r * 0.45, r, r * 1.1, 7, 1), M.compose(at, Q, ONE), (px, py, pz, o) => { o.setRGB(0.66, 0.63, 0.55); if (py > 0 && Math.hypot(px, pz) < r * 0.2) o.multiplyScalar(0.2); }); }
  return seal(b);
}
/** 눈알 — 진주빛 흰자 · 물빛 눈동자. 극을 앞으로 돌려 테가 그물 줄과 맞는다 */
export function eyeGeometry(): T.BufferGeometry {
  const g = new T.SphereGeometry(EYE.r, 26, 30); g.rotateX(Math.PI / 2); const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), d = new T.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / EYE.r, y = p.getY(i) / EYE.r, r = Math.hypot(x, y), ray = 0.8 + 0.3 * noise(Math.atan2(y, x) * 7 + 30, r * 6, 81);
    if (p.getZ(i) < 0) c.setRGB(0.3, 0.3, 0.28); else if (r < 0.26) c.setRGB(0.01, 0.03, 0.05); else if (r < 0.62) c.setRGB(0.1, 0.62, 0.66).lerp(d.setRGB(0.5, 0.95, 0.8), sm(0.6, 0.3, r)).multiplyScalar(ray * 1.3); else if (r < 0.69) c.setRGB(0.03, 0.16, 0.2); else c.setRGB(0.82, 0.84, 0.76);
    c.toArray(col, i * 3); }
  g.setAttribute("color", new T.BufferAttribute(col, 3)); return g;
}
/** 눈꺼풀 — 눈알을 덮는 돌 뚜껑. 가로축으로 돌려 여닫는다 */
function lidGeometry(up: 1 | -1): T.BufferGeometry {
  const b = bag(), g = new T.SphereGeometry(EYE.r * 1.12, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2); if (up < 0) g.rotateX(Math.PI);
  lump(b, g, new T.Matrix4(), (x, y, _z, o) => { o.setRGB(0.13, 0.2, 0.15).multiplyScalar(0.8 + 0.5 * noise(x * 24, y * 24, 91)); }, 0.85); return seal(b);
}

export type CliffKeeper = { group: T.Group; update: (seconds: number) => void };
/** rock = 절벽과 같은 사진 무늬 · 밝기(사진이 오면 함께 바뀐다) */
export function makeCliffKeeper(rock: { tex: { value: T.Texture }; tone: { value: T.Vector3 }; tile: number }, lit: (m: T.Material) => void, still: boolean): CliffKeeper {
  const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  skin.onBeforeCompile = (s) => {
    s.uniforms.kpTex = rock.tex; s.uniforms.kpTone = rock.tone;
    s.vertexShader = `attribute vec2 aMix;varying vec2 vMix;varying vec3 vKpP;varying vec3 vKpN;\n${s.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMix=aMix;vKpP=(modelMatrix*vec4(position,1.)).xyz;vKpN=mat3(modelMatrix)*normal;");
    s.fragmentShader = `varying vec2 vMix;varying vec3 vKpP;varying vec3 vKpN;uniform sampler2D kpTex;uniform vec3 kpTone;float kpH=0.;\n${s.fragmentShader}`
      .replace("#include <color_fragment>", `{
        vec3 rn=normalize(vKpN),bw=pow(abs(rn),vec3(5.));bw/=bw.x+bw.y+bw.z;vec3 q=vKpP*${rock.tile.toFixed(4)};
        vec3 a=(texture2D(kpTex,q.zy).rgb*bw.x+texture2D(kpTex,q.xz).rgb*bw.y+texture2D(kpTex,q.xy+.37).rgb*bw.z)*kpTone;
        vec3 b=(texture2D(kpTex,q.zy*3.7+.2).rgb*bw.x+texture2D(kpTex,q.xz*3.7+.2).rgb*bw.y+texture2D(kpTex,q.xy*3.7+.2).rgb*bw.z)*kpTone;
        kpH=(dot(a,vec3(.5))+dot(b,vec3(.22)))*vMix.x;vec3 st=a*mix(vec3(1.),b*4.2,.5)*1.7*vMix.y;
        diffuseColor.rgb=mix(vColor.rgb*(.8+kpH),st,vMix.x);
      }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);vec3 r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
          vec3 gr=sign(det)*(dFdx(kpH)*r1+dFdy(kpH)*r2);normal=normalize(abs(det)*normal-.4*gr); }`);
  };
  lit(skin);
  const wet = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, emissive: 0x3fd8cf, emissiveIntensity: 0.34 }); lit(wet);
  const group = new T.Group(); group.name = "cliff-keeper"; group.add(new T.Mesh(faceGeometry(), skin));
  const ballG = eyeGeometry(), topG = lidGeometry(1), lowG = lidGeometry(-1), eyes: { ball: T.Mesh; top: T.Mesh; low: T.Mesh }[] = [];
  for (const side of [-1, 1]) { const e = { ball: new T.Mesh(ballG, wet), top: new T.Mesh(topG, skin), low: new T.Mesh(lowG, skin) }; for (const m of [e.ball, e.top, e.low]) { m.position.set(side * EYE.x, EYE.y, relief(EYE.x, EYE.y).z + 0.05); group.add(m); } eyes.push(e); }
  group.traverse((o) => { o.raycast = () => {}; });
  /* 졸린 눈으로 천천히 바다를 훑고 무겁게 깜박인다. 움직임 줄이기면 가만히 */
  const pose = (t: number) => {
    const u = t + 4 + 1.7 * Math.sin(t * 0.31), c = ((u % 8.1) + 8.1) % 8.1, shut = c < 0.9 ? Math.sin((c / 0.9) * Math.PI) ** 0.7 : 0, yaw = 0.3 * Math.sin(t * 0.17), pitch = -0.2 + 0.08 * Math.sin(t * 0.23 + 0.6);
    for (const e of eyes) { e.ball.rotation.set(pitch, yaw, 0); e.top.rotation.x = -0.62 + 1.0 * shut; e.low.rotation.x = 0.5 - 0.14 * shut; }
  };
  pose(3); const moving = [...eyes.flatMap((e) => [e.ball, e.top, e.low])];
  /* 배경이 굳어 있어도(matrixAutoUpdate 꺼짐) 눈만은 스스로 자리를 고친다 */
  return { group, update: (t) => { if (still) return; pose(t); for (const m of moving) { m.updateMatrix(); m.matrixWorldNeedsUpdate = true; } } };
}
