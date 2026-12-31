/** 해변 수조의 바깥(2026-12-05) [사용자: "해변쪽 훨씬 더 진짜처럼 업그레이드"] — 예전엔 해변을 보면 네모난 하늘빛 판의 끝과 검은 방이 보였다.
 *  모래사장이 있는 단계(8 ~)는 수조를 **바다를 한 조각 잘라 낸 것**으로 본다:
 *   ① 하늘 — 시선 쪽으로만 정하는 둥근 하늘(해 · 엷은 구름 · 뿌연 수평선). 끝이 없다. 수평선 아래 앞쪽은 예전처럼 어두운 방
 *   ② 바다 — 수조 둘레 · 뒤로 수평선까지 이어지는 수면. 수조 안 수면(post.ts)과 같은 물결 · 같은 하늘 비침이라 유리 자리에서 안 끊긴다
 *   ③ 모래톱 — 수조 오른쪽 · 뒤 끝에서 잘리던 모래사장이 물속으로 낮게 잠겨 사라진다(얕은 데는 모래가 비치고 물가엔 거품)
 *   ④ 바다 단면 — 앞유리와 나란한 자리에서 잘린 물. 옆으로 갈수록 어둠에 묻힌다
 *  전부 움직이지 않는 그물 + 물 시계로 도는 셰이더라 프레임마다 CPU 일이 없다. 셰이더 원문은 ASCII 만. */
import * as T from "three";
import { duneRise, makeDuneGrass } from "./dunes.ts";
import { WORLD, clamp } from "./world.ts";
import { SUN_DIR, WAVE_GLSL, waterMaps } from "./waterlight.ts";

export const ROOM_DARK = 0x07191e;
/** 수평선 안개 — 바다가 하늘빛에 녹는 거리(월드). 장면의 far 는 이것보다 멀어야 한다 */
export const SEA_HAZE = [55, 190] as const;
export const SEA_FAR = 320;

export const SKY_VERT = "varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}";
export const SKY_FRAG = `varying vec3 vDir;uniform vec3 sunDir;uniform vec3 room;uniform sampler2D tWave;uniform float aquaTime;
${WAVE_GLSL}
float skyPuff(vec2 p){return texture2D(tWave,p*vec2(6.,.52)).b*.48+texture2D(tWave,p*vec2(16.,1.37)+.37).b*.28+texture2D(tWave,p*vec2(39.,3.3)+.11).b*.16+texture2D(tWave,p*vec2(97.,8.1)+.23).b*.08;}
void main(){vec3 d=normalize(vDir);vec3 c=aquaSkyLight(vec3(d.x,max(d.y,0.),d.z),sunDir);
if(d.y>.015){vec2 q=d.xz/(d.y+.16);float n=texture2D(tWave,q*.055+vec2(.0011,.0004)*aquaTime).b*.6+texture2D(tWave,q*.15-vec2(.0016,.0003)*aquaTime).b*.28+texture2D(tWave,q*.41).b*.12;
float k=smoothstep(.50,.74,n)*smoothstep(.015,.2,d.y);c=mix(c,mix(vec3(.86,.91,.95),vec3(1.06,1.05,1.02),smoothstep(.55,.85,n)),k*.75);}
// horizon cumulus bank: the beach camera only sees the first few degrees above the sea, where the layer above is squashed into haze.
c=mix(c,vec3(.17,.43,.78),smoothstep(-.02,.26,d.y)*.80);
if(d.y>0.&&d.y<.30){
// az in turns, whole repeats per turn: no seam behind the viewer. az2 is the same angle cut on the other side, for the pixels on the cut.
float az=atan(d.x,-d.z)*.15915494,az2=atan(-d.x,d.z)*.15915494+.5;if(fwidth(az)>fwidth(az2)+.001)az=az2;az+=aquaTime*.000143;
float h1=texture2D(tWave,vec2(az,.37)).b*.62+texture2D(tWave,vec2(az*4.+.4,.81)).b*.38;
float H=mix(.030,.205,smoothstep(.36,.66,h1));vec2 p=vec2(az,d.y*3.1);
float n=skyPuff(p);float n2=skyPuff(p+vec2(.0025,.055));
float t=d.y/H;float k=smoothstep(.0,.055,n-mix(.30,.70,t))*smoothstep(.002,.022,d.y)*(1.-smoothstep(.85,1.15,t));
float lit=clamp(.34+(n-n2)*4.6+t*.52,0.,1.);c=mix(c,mix(vec3(.52,.62,.74),vec3(1.10,1.08,1.04),lit),k*.94);}
c+=vec3(1.,.95,.82)*smoothstep(.9992,.9997,dot(d,sunDir))*2.;
float low=smoothstep(-.16,-.30,d.y);c=mix(c,room,low);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

/** 물가 거품 · 얕은 물 — 수조 안(post.ts)과 같은 식. dep = 그 자리 물 깊이(월드) */
export const SEA_VERT = `attribute float aDepth;attribute float aFront;varying vec3 vW;varying float vDep;uniform float uFrontZ;
void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vDep=aDepth;if(aFront>.5&&cameraPosition.z>uFrontZ)w.y=-1e5;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SEA_FRAG = `varying vec3 vW;varying float vDep;uniform sampler2D tWave;uniform float aquaTime;uniform vec3 sunDir;uniform vec3 deep;uniform vec3 shallow;uniform float uFar0;
${WAVE_GLSL}
void main(){vec3 V=cameraPosition-vW;float dist=length(V);V/=dist;if(V.y<0.)discard;float far=smoothstep(14.,90.,dist);
vec2 s=aquaSlope(tWave,vW.xz,aquaTime,far);vec3 n=normalize(vec3(-s.x*.75,1.,-s.y*.75));
float F=.02+.98*pow(1.-clamp(dot(n,V),0.,1.),5.);vec3 R=reflect(-V,n);R.y=abs(R.y);
vec3 body=mix(deep,shallow,exp(-max(vDep,0.)*.22));float a=1.-exp(-max(vDep,0.)*1.15/max(.25,V.y));
vec3 c=mix(body,aquaSkyLight(R,sunDir),F);a=max(a,F);
c+=aquaGlint(R,sunDir);
float foam=aquaFoam(tWave,vW.xz,s,vDep,aquaTime)*step(-.02,vDep);
c=mix(c,vec3(.90,.95,.97),foam*.85);a=max(a,foam*.85)*smoothstep(-.06,.0,vDep);
// the whole-sea view stands far back: measure the haze from where the sea starts, not from the camera, or the entire surface washes out.
float back=max(0.,cameraPosition.z-uFar0);float h=smoothstep(${SEA_HAZE[0].toFixed(1)}+back,${SEA_HAZE[1].toFixed(1)}+back,dist);c=mix(c,aquaSkyLight(vec3(-V.x,0.,-V.z),sunDir),h);a=mix(a,1.,h);
gl_FragColor=vec4(c,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export const CUT_VERT = "attribute float aBed;varying vec3 vP;varying float vBed;void main(){vP=position;vBed=aBed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
export const CUT_FRAG = `varying vec3 vP;varying float vBed;uniform vec3 deep;uniform vec3 shallow;uniform vec3 room;uniform vec3 sandC;uniform sampler2D tWave;uniform vec2 uScale;uniform float top;uniform float bottom;uniform float uRight;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// buried stones: one rounded pebble per cell, lit from above. x = tone, y = mask
vec2 stones(vec2 q,float dense){vec2 o=vec2(1.,0.),b=floor(q);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=b+vec2(float(i),float(j));float r=hs(c+3.1);if(r>dense)continue;vec2 e=(q-c-.25-.5*vec2(hs(c+7.7),hs(c+13.3)))/((.22+.3*hs(c+21.9))*vec2(1.,.5+.4*hs(c+31.7)));float k=dot(e,e);if(k<1.){o=vec2((.62+.62*hs(c+43.1))*(1.02+.3*e.y-.26*k),smoothstep(1.,.78,k));}}return o;}
void main(){float d=clamp((top-vP.y)/(top-bottom),0.,1.);vec3 c=mix(shallow*.55,deep,smoothstep(0.,.45,d))*(1.-.6*d);float side=vP.x>0.?smoothstep(uRight,uRight+5.,vP.x):smoothstep(5.,9.5,-vP.x);
vec2 w=vP.xy*uScale;float n=texture2D(tWave,w*vec2(.021,.05)).b,fine=texture2D(tWave,w*vec2(.19,.43)+.37).b;
float below=(vBed+(n-.5)*.05-vP.y)*uScale.y;float ground=smoothstep(-.02,.05,below);
float ly=w.y*.42+(n-.5)*.9+w.x*.012,li=floor(ly),lt=hs(vec2(li,5.)),ln=hs(vec2(li+1.,5.));float lay=mix(.34,.5,mix(lt,ln,smoothstep(.86,1.,fract(ly))))*(.8+.4*hs(floor(w*7.)))*(.86+.28*fine);
if(ground>.001&&below<16.){vec2 s1=stones(w*.95,.16+.42*lt),s2=stones(w*2.7+9.,.3+.3*ln);lay=mix(mix(lay,.42*s2.x,s2.y*.75),.46*s1.x,s1.y);}
vec3 base=sandC*vec3(.96,.88,.73);vec3 soil=base*lay*mix(vec3(.70,.74,.78),vec3(1.),smoothstep(0.,1.2,below))*(1.-.38*smoothstep(1.,14.,below));
soil=mix(soil,base*.95,exp(-below*below*30.)*.5);
c+=shallow*.16*exp(-pow((top-vP.y)*uScale.y*5.,2.))*(1.-ground);
c=mix(c,soil,ground);
float far=vP.x>0.?smoothstep(6.,10.5,vP.x)*smoothstep(.5,5.,below):0.;
c=mix(c,room,max(side,max(smoothstep(.30,.85,d),far)*ground+smoothstep(.55,1.,d)*(1.-ground)));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;

export type Seaside = { group: T.Group; setColors: (deep: T.Color, shallow: T.Color) => void };
/** bed — root 안 모래 높이 · top — 수면(root 안) · sand — 바닥 모래 재질(같은 모래로 잇는다) · scale — 이 단계의 기본 늘림 */
export function makeSeaside(opts: { bed: (x: number, z: number) => number; top: number; sand: T.Material; time: { value: number }; scale: readonly [number, number, number]; beachRight?: number; /** 먼 바다(tiers.SEA_EXT) — 모래톱을 왼쪽 · 뒤로 이만큼 더 잇는다(root 안 칸) */ ext?: readonly [number, number] }): Seaside {
  const { bed, top, sand, time } = opts, [sx, sy, sz] = opts.scale, beachRight = opts.beachRight ?? 5, group = new T.Group();
  group.name = "seaside";
  const wave = waterMaps().wave, room = new T.Color(ROOM_DARK);
  /** 수조 밖 모래 높이 — 확장된 해변 끝(beachRight)에서 이어져 바다 밑으로 낮아진다. 물속이던 끝은 그대로 깊은 바닥 */
  const outsideRaw = (x: number, z: number) => {
    const cx = clamp(x, -5, beachRight), cz = clamp(z, -3, 3), edge = bed(cx, cz), d = Math.hypot((x - cx) * sx, (z - cz) * sz);
    if (d < 1e-5) return edge;
    if (edge < top - 0.6) return edge;
    const wob = Math.sin(x * 2.1 + z * 1.3) * 0.5 + Math.sin(x * 0.9 - z * 2.3) * 0.5;
    const k = clamp(d / (7.5 + wob * 1.6), 0, 3);
    return edge - (k * k * 0.42 + k * 0.08) * 2.3 / sy * 1.6 + Math.sin(d * 0.9 + wob * 3) * 0.02 * Math.min(1, d);
  };
  // 수조 뒤(z < -3)의 둑 비탈(수조 v2 다듬기, 2026-12-24) — 암벽 자리의 높이 차가 그대로 뒤로 이어져 물속에서 보면 곧게 선 평평한 모래 벽이었다.
  //  뒤로 갈수록 옆(x)으로 넓게 고르게 해 완만한 비탈로 푼다. 수조 바로 뒤(d = 0)는 그대로라 암벽과 이어진다. 먼 바다(ext)에서만
  const slope = (x: number, z: number) => {
    if (!opts.ext || z >= -3) return outsideRaw(x, z);
    const w = Math.min((-3 - z) * sz * 0.5, 30) / sx / 3;
    if (w < 1e-4) return outsideRaw(x, z);
    let s = 0; for (let i = -3; i <= 3; i++) s += outsideRaw(x + i * w, z) * (4 - Math.abs(i));
    return s / 16;
  };
  // 해변 뒤 모래언덕(2026-12-31, dunes.ts) — 수조 밖(z < -3)만. 앞 수조 끝이 뭍인 자리에서만 솟는다
  const land = (x: number) => { const h = bed(clamp(x, -5, beachRight), -3) - top; return clamp(h / 0.16, 0, 1) * (1 - clamp((x - beachRight) * sx / 9, 0, 1)); };
  /* 옆으로 고르게 푼 뭍 — 암벽 끝에서 언덕이 칼로 자른 듯 서지 않게 6칸(월드)에 걸쳐 낮아진다 */
  const inland = (x: number) => { let s = 0; for (let i = -3; i <= 3; i++) s += land(x - (2 - i) * 1.7 / sx); return (s / 7) ** 1.5; };
  const outside = (x: number, z: number) => (z >= -3 ? slope(x, z) : slope(x, z) + duneRise(x * sx, (-3 - z) * sz, inland(x)) / sy);

  // ① 하늘
  const sky = new T.Mesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { sunDir: { value: SUN_DIR }, room: { value: room }, tWave: { value: wave }, aquaTime: time }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG }));
  sky.name = "open-sky"; sky.frustumCulled = false; sky.renderOrder = -10; sky.raycast = () => {};
  group.add(sky);

  // ② 바다 — 물가 가까이는 촘촘하게, 멀리는 성기게. 수조 물 상자(-5..5, -3..3)만 비운다(그 안은 후처리가 그린다 · 오른쪽 확장 해변의 앞쪽 얕은 물엔 거품이 이어진다)
  const span = (a: number, b: number, step: number) => { const n = Math.max(1, Math.round((b - a) / step)); return Array.from({ length: n }, (_, i) => a + (b - a) * i / n); };
  const spitEnd = beachRight + 4.5;
  const xs = [-70, -34, -17, -9, -7, ...span(-5, 1.4, 1.6), ...span(1.4, 5, 0.3), ...(beachRight > 5 ? [5, 5.08, ...span(5.3, beachRight, 0.3)] : []), ...span(beachRight, spitEnd, 0.3), spitEnd, spitEnd + 3, spitEnd + 10, 38, 70], zs = [-90, -42, -20, -12, ...span(-9, -3, 0.35), ...span(-3, 2.1, 0.34), ...span(2.1, 3, 0.1), 3, 5, 9, 20, 60];
  const p: number[] = [], dep: number[] = [], front: number[] = [], idx: number[] = [];
  for (const z of zs) for (const x of xs) { p.push(x, top, z); dep.push((top - outside(x, z)) * sy); front.push(0); }
  const W = xs.length;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) {
    const inX = xs[i] >= -5 - 1e-6 && xs[i + 1] <= 5 + 1e-6, inZ = zs[j] >= -3 - 1e-6 && zs[j + 1] <= 3 + 1e-6;
    if (inX && inZ) continue;
    if (zs[j] >= 3 - 1e-6) { // 앞쪽(잘라 낸 자리) — 뒤에서 볼 때만. 꼭짓점을 따로 둬야 표시가 안 섞인다
      const b = p.length / 3; for (const [a, c] of [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]]) { p.push(xs[a], top, zs[c]); dep.push(20); front.push(1); }
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); continue;
    }
    const k = j * W + i; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("aDepth", new T.Float32BufferAttribute(dep, 1)); g.setAttribute("aFront", new T.Float32BufferAttribute(front, 1)); g.setIndex(idx);
  const seaMat = new T.ShaderMaterial({ transparent: true, depthWrite: true, side: T.DoubleSide, forceSinglePass: true, fog: false,
    uniforms: { tWave: { value: wave }, aquaTime: time, sunDir: { value: SUN_DIR }, deep: { value: new T.Color(0x0a3a55) }, shallow: { value: new T.Color(0x4db8d4) }, uFrontZ: { value: 3 * sz }, uFar0: { value: 3 * sz + 28 } }, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG });
  const sea = new T.Mesh(g, seaMat); sea.name = "open-sea"; sea.frustumCulled = false; sea.raycast = () => {}; sea.renderOrder = 1;
  group.add(sea);

  // ③ 모래톱 — 확장 해변 바깥(오른쪽 · 뒤쪽)에서 물속으로 자연스럽게 낮아지는 자리만
  // 먼 바닥(수조 v2, 2026-12-24) — ext 가 있으면 물속 깊은 쪽(왼쪽 · 뒤)도 같은 모래로 잇는다(성긴 칸). 헤엄치는 물 바깥이 빈 어둠이 아니라 멀어지는 바닥이 된다
  const [EX, EZ] = opts.ext ?? [0, 0], farX = EX > 0 ? [...span(-5 - EX, -5, 1), ...span(-5, 1.5, 0.5)] : [], farZ = EZ > 0.6 ? span(-3 - EZ, -6.6, 0.8) : [];
  const tx = [...farX, ...span(1.5, beachRight, 0.25), ...span(beachRight, spitEnd, 0.25), spitEnd], tz = [...farZ, ...span(-6.6, -3, 0.25), ...span(-3, 3, 0.2), 3], q: number[] = [], qi: number[] = [], TW = tx.length;
  for (const z of tz) for (const x of tx) q.push(x, outside(x, z) - (x <= beachRight && z >= -3 ? 0.01 : 0), Math.min(z, 2.99));
  for (let j = 0; j < tz.length - 1; j++) for (let i = 0; i < TW - 1; i++) {
    if (tx[i] >= -5 - 1e-6 && tx[i + 1] <= beachRight + 1e-6 && tz[j] >= -3 - 1e-6) continue;
    const k = j * TW + i; if (!opts.ext && Math.max(q[k * 3 + 1], q[(k + 1) * 3 + 1], q[(k + TW) * 3 + 1], q[(k + TW + 1) * 3 + 1]) < top - 3.4) continue;
    qi.push(k, k + TW, k + 1, k + 1, k + TW, k + TW + 1);
  }
  const bar = new T.BufferGeometry(); bar.setAttribute("position", new T.Float32BufferAttribute(q, 3)); bar.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(q.length / 3 * 2), 2)); bar.setIndex(qi); bar.computeVertexNormals();
  const spit = new T.Mesh(bar, sand); spit.name = "sand-spit"; spit.raycast = () => {};
  group.add(spit);
  if (opts.ext) group.add(makeDuneGrass({ ground: outside, land, x0: 1.5, x1: spitEnd, scale: opts.scale, time, sand: (opts.sand as T.MeshStandardMaterial).color }));

  // ④ 바다 단면 — 앞유리와 나란히(확장 해변 앞 가장자리는 수면 아래로 잠겨 바다 단면 뒤로 매끈히 숨는다)
  //  2026-12-22 — 물빛 한 장이라 해변을 위에서 보면 모래 앞에 회청색 벽이 선 것처럼 보였다. 잘린 자리의 모래 높이(aBed)를 기둥마다 실어 그 아래는 모래층, 위만 물로 그린다(그리기 1번 그대로)
  const sandC = (sand as T.MeshStandardMaterial).color ?? new T.Color(0xd8c49a);
  const cutMat = new T.ShaderMaterial({ fog: false, side: T.DoubleSide, uniforms: { deep: seaMat.uniforms.deep, shallow: seaMat.uniforms.shallow, room: { value: room }, sandC: { value: sandC }, tWave: { value: wave }, uScale: { value: new T.Vector2(sx, sy) }, top: { value: top }, bottom: { value: WORLD.floor - 0.4 }, uRight: { value: beachRight } },
    vertexShader: CUT_VERT, fragmentShader: CUT_FRAG });
  const cp: number[] = [], cb: number[] = [], ci: number[] = [];
  const cols = [...span(5.02, 6.2, 0.07), ...span(6.2, beachRight + 6, 0.3), beachRight + 6, 26, 40];
  for (const s of [-1, 1]) { const b = cp.length / 3;
    cols.forEach((x, i) => { const h = Math.min(top, outside(s * x, 3)); cp.push(s * x, WORLD.floor - 0.4, 3.005, s * x, top, 3.005); cb.push(h, h); if (i < cols.length - 1) { const k = b + i * 2; ci.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }); }
  const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.Float32BufferAttribute(cp, 3)); cg.setAttribute("aBed", new T.Float32BufferAttribute(cb, 1)); cg.setIndex(ci);
  const cut = new T.Mesh(cg, cutMat); cut.name = "sea-section"; cut.raycast = () => {}; cut.frustumCulled = false;
  group.add(cut);

  return { group, setColors(deep, shallow) { seaMat.uniforms.deep.value.copy(deep); seaMat.uniforms.shallow.value.copy(shallow); } };
}
