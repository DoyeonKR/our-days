/* 표면 사진 — 실물을 찍은 재질(Poly Haven, CC0)을 켠 뒤에 받아 겹 그림(texture array)에 옮긴다. 다 받기 전 · 못 받았을 때 · 느린 기기는 bake.matterTile 로 그린 결이 그대로 나온다.
   사진은 색을 정하지 않는다 — 칸의 평균색으로 나눠 명암과 얼룩만 쓰고, 색은 섬 · 배 · 옷이 정한 그대로다(섬마다 · 물들인 옷마다 달라야 한다). */
import * as T from "three";
import { asset } from "../base.ts";
import { pass, type Baker } from "./bake.ts";
import { LAYERS, PHOTO } from "./photolayers.ts";

/** 그림을 바꾸면 올린다 — 주소가 같으면 옛 그림이 캐시에 남는다 */
const REVISION = 2;
export const LAYER = Object.fromEntries(LAYERS.map((l, i) => [l.key, i])) as Record<(typeof LAYERS)[number]["key"], number>;
const blank = (r: number, g: number, b: number) => { const t = new T.DataArrayTexture(new Uint8Array([r, g, b, 255]), 1, 1, 1); t.needsUpdate = true; return t; };
export type Photos = { uniforms: { uPhoC: T.IUniform<T.Texture>; uPhoR: T.IUniform<T.Texture>; uPho: T.IUniform<number>; uPhoM: T.IUniform<T.Vector3[]> }; /** 한 프레임 — 다 받았으면 서서히 켠다. on 이 false 면 끈다 */ step(dt: number, on: boolean): void; dispose(): void };
export function makePhotos(b: Baker, want: boolean, ready: () => void): Photos {
  const c0 = blank(128, 128, 128), r0 = blank(128, 128, 200), made: T.WebGLArrayRenderTarget[] = []; let gone = false, have = false;
  const uniforms: Photos["uniforms"] = { uPhoC: { value: c0 }, uPhoR: { value: r0 }, uPho: { value: 0 }, uPhoM: { value: LAYERS.map((l) => new T.Vector3(...l.mean)) } };
  if (want) {
    const load = new T.TextureLoader(), get = (f: string) => load.loadAsync(asset(`/assets/voyage/${f}.webp?v=${REVISION}`));
    void Promise.allSettled([get("surface-color"), get("surface-relief")]).then((got) => {
      const sheets = got.flatMap((g) => (g.status === "fulfilled" ? [g.value] : [])); if (gone || sheets.length < 2) { for (const s of sheets) s.dispose(); return; }
      const out = sheets.map((s) => {
        s.colorSpace = T.NoColorSpace; s.generateMipmaps = false; s.minFilter = s.magFilter = T.LinearFilter;
        const t = new T.WebGLArrayRenderTarget(PHOTO.size, PHOTO.size, LAYERS.length, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 });
        const cell = { value: new T.Vector2() }, m = pass(`uniform sampler2D uS; uniform vec2 uCell; void main(){ gl_FragColor=texture2D(uS,(uCell+vUv)/vec2(${PHOTO.cols}.,${PHOTO.rows}.)); }`, { uS: { value: s }, uCell: cell });
        for (let i = 0; i < LAYERS.length; i++) { cell.value.set(i % PHOTO.cols, PHOTO.rows - 1 - Math.floor(i / PHOTO.cols)); t.texture.mipmapsAutoUpdate = i === LAYERS.length - 1; b.draw(t, m, i); }
        m.dispose(); s.dispose(); made.push(t); return t.texture;
      });
      uniforms.uPhoC.value = out[0]; uniforms.uPhoR.value = out[1]; have = true; ready();
    });
  }
  return { uniforms, step(dt, on) { const to = have && on ? 1 : 0, v = uniforms.uPho; v.value = Math.max(0, Math.min(1, v.value + Math.sign(to - v.value) * dt * 2.5)); if (Math.abs(to - v.value) < 0.02) v.value = to; }, dispose() { gone = true; c0.dispose(); r0.dispose(); for (const t of made) t.dispose(); } };
}
/** 사진 한 칸을 얹는다 — uv 는 자리 × s, dx · dy 는 uv 의 화면 기울기(가지 안에서 재면 값이 깨져 밖에서 잰다), w 몫, k 돋움. C 에 (평균으로 나눈 색, 거칠기), D 에 높이의 화면 기울기를 더한다 */
export const PHOTO_GLSL = /* glsl */`
uniform highp sampler2DArray uPhoC,uPhoR; uniform float uPho; uniform vec3 uPhoM[${LAYERS.length}];
void phot(int L,vec2 uv,vec2 dx,vec2 dy,float s,float w,float k,inout vec4 C,inout vec2 D){ if(w<.02)return; vec3 u=vec3(uv,float(L)); vec3 t=textureGrad(uPhoC,u,dx,dy).rgb; vec3 r=textureGrad(uPhoR,u,dx,dy).rgb; vec2 n=r.xy*2.-1.; vec2 sl=-n/sqrt(max(.06,1.-dot(n,n)))*k/s; C+=vec4(min(t*t/uPhoM[L],vec3(3.5)),r.b)*w; D+=vec2(dot(sl,dx),dot(sl,dy))*w; }
/* same photo, different piece per area: n picks a shifted copy, neighbours cross-fade */
void roam(int L,vec2 uv,vec2 dx,vec2 dy,float s,float w,float k,float n,inout vec4 C,inout vec2 D){ float l=n*9.,i=floor(l),f=smoothstep(.3,.7,l-i); phot(L,uv+sin(vec2(3.,7.)*i)*.5,dx,dy,s,w*(1.-f),k,C,D); phot(L,uv+sin(vec2(3.,7.)*(i+1.))*.5,dx,dy,s,w*f,k,C,D); }
vec3 tone(vec3 d,float chroma,float hard){ float l=dot(d,vec3(.3,.6,.1)); return pow(max(mix(vec3(l),d,chroma),vec3(.01)),vec3(hard)); }
vec3 bump2(vec3 n,vec2 dh,float far){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec3 r1=cross(py,n),r2=cross(n,px); float det=dot(px,r1); vec3 g=sign(det)*(dh.x*r1+dh.y*r2); return normalize(mix(n,normalize(abs(det)*n-g),far)); }`;
