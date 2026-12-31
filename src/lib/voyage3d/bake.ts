/* 무늬 굽기 — 그래픽 칩이 열 때 한 번 그려 두는 그림들. 물결 · 거품 · 재질 결 · 구름 덩어리(3차원).
 * 셰이더 글은 ASCII 만 쓴다(주석 속 한글도 컴파일 오류로 보는 기기가 있다). */
import * as T from "three";

/** 화면 가득 한 장 — 구울 때 같이 쓴다 */
export class Baker {
  readonly renderer: T.WebGLRenderer;
  private scene = new T.Scene(); private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad: T.Mesh;
  constructor(renderer: T.WebGLRenderer) { this.renderer = renderer; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.quad = new T.Mesh(g); this.quad.frustumCulled = false; this.scene.add(this.quad); }
  /** 그릴 곳 · 그릴 것 · (3차원이면) 몇 번째 장 */
  draw(target: T.WebGLRenderTarget | null, mat: T.Material, layer = 0) {
    const r = this.renderer, was = r.getRenderTarget(), auto = r.autoClear; this.quad.material = mat; r.autoClear = false; r.setRenderTarget(target, layer); r.render(this.scene, this.cam); r.setRenderTarget(was); r.autoClear = auto;
  }
  dispose() { this.quad.geometry.dispose(); }
}
export const pass = (fragmentShader: string, uniforms: Record<string, T.IUniform> = {}, extra: T.ShaderMaterialParameters = {}) => new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: `precision highp float; precision highp sampler3D; varying vec2 vUv; ${fragmentShader}`, ...extra });

const HASH = /* glsl */`
vec3 h33(vec3 p){ uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U); q=(q.x^q.y^q.z)*uvec3(1597334673U,3812015801U,2798796415U); return vec3(q)*(1./4294967295.); }
float h12(vec2 p){ return h33(vec3(p,7.)).x; }
vec3 md(vec3 p,float n){ return p-n*floor(p/n); }
float perl(vec3 x,float n){ vec3 i=floor(x),f=x-i; vec3 u=f*f*f*(f*(f*6.-15.)+10.); float r=0.;
 for(int k=0;k<8;k++){ vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1)); vec3 g=h33(md(i+o,n))*2.-1.; vec3 w=mix(1.-u,u,o); r+=w.x*w.y*w.z*dot(g,f-o); } return r; }
float worl(vec3 x,float n){ vec3 i=floor(x),f=x-i; float m=1.; for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){ vec3 o=vec3(float(a),float(b),float(c)); vec3 q=h33(md(i+o,n))+o-f; m=min(m,dot(q,q)); } return sqrt(m); }
float fbp(vec3 p,float n){ float s=0.,a=.55; for(int i=0;i<5;i++){ s+=a*perl(p*n,n); n*=2.; a*=.5; } return s; }
`;

/** 구름 덩어리 — R 뭉게 덩이 · G 잔 주름 · B 아주 느린 얼룩 · A 잔결 */
export function cloudNoise(b: Baker, n = 64): T.WebGL3DRenderTarget {
  const t = new T.WebGL3DRenderTarget(n, n, n, { depthBuffer: false }); const x = t.texture; x.format = T.RGBAFormat; x.type = T.UnsignedByteType; x.wrapS = x.wrapT = x.wrapR = T.RepeatWrapping; x.minFilter = x.magFilter = T.LinearFilter;
  const z = { value: 0 }, m = pass(/* glsl */`${HASH} uniform float uZ; void main(){ vec3 p=vec3(vUv,uZ);
   float pn=fbp(p,4.)*.5+.5; float w1=1.-worl(p*5.,5.),w2=1.-worl(p*10.,10.),w3=1.-worl(p*20.,20.); float bw=w1*.62+w2*.26+w3*.12;
   float body=clamp((pn-(1.-bw)*.55)/(1.-(1.-bw)*.55)*1.25,0.,1.);
   float slow=clamp(fbp(p+.31,2.)*1.35+.5,0.,1.); float fine=1.-worl(p*32.,32.);
   gl_FragColor=vec4(body,w2*.55+w3*.3+fine*.15,slow,fine); }`, { uZ: z });
  for (let i = 0; i < n; i++) { z.value = (i + 0.5) / n; b.draw(t, m, i); } m.dispose(); return t;
}

const tile = (size: number, type: T.TextureDataType, aniso = 4) => { const t = new T.WebGLRenderTarget(size, size, { depthBuffer: false, type, format: T.RGBAFormat, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: aniso }); return t; };

/** 물결 — R 높이 · GB 기울기(제곱 평균이 1 이 되게). 바람 쪽으로 몰린 사인 물결 100개를 겹친다 */
export function waveTile(b: Baker, size = 512): T.WebGLRenderTarget {
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, W: [number, number, number, number][] = []; let sum = 0;
  for (let i = 0; i < 100; i++) { const f = 2 + Math.floor(34 * rnd() ** 1.7), a = (rnd() + rnd() + rnd() - 1.5) * 1.55, kx = Math.round(Math.cos(a) * f), ky = Math.round(Math.sin(a) * f), k = Math.hypot(kx, ky); if (k < 1) continue; const amp = 1 / k ** 1.45; W.push([kx, ky, rnd() * 6.2832, amp]); sum += (amp * k) ** 2 / 2; }
  const n = W.length, t = tile(size, T.HalfFloatType, 8), m = pass(/* glsl */`uniform vec4 uW[${n}]; void main(){ float h=0.; vec2 g=vec2(0.); for(int i=0;i<${n};i++){ vec4 w=uW[i]; float p=6.2831853*dot(w.xy,vUv)+w.z; float e=exp(sin(p)-1.); h+=w.w*(e-.45); g+=w.xy*w.w*cos(p)*e*1.9; } gl_FragColor=vec4(h,g*${(1 / Math.sqrt(sum)).toFixed(5)},1.); }`, { uW: { value: W.map((w) => new T.Vector4(...w)) } });
  b.draw(t, m); m.dispose(); return t;
}
/** 거품 — R 거품 그물 · G 얼룩 · B 잔 알갱이 · A 큰 얼룩 */
export function foamTile(b: Baker, size = 512): T.WebGLRenderTarget {
  const t = tile(size, T.UnsignedByteType), m = pass(/* glsl */`${HASH}
   float w2(vec2 p,float n,float z){ return worl(vec3(p*n,z),n); }
   void main(){ vec2 q=vUv+.035*vec2(fbp(vec3(vUv,.2),4.),fbp(vec3(vUv,.7),4.)); float a=w2(q,9.,.5),b=w2(q+.37,18.,.5),c=w2(q,40.,.5); float net=smoothstep(.28,.75,a)*.55+smoothstep(.3,.75,b)*.35+smoothstep(.3,.8,c)*.25;
   float blot=fbp(vec3(vUv,.4),5.)*1.3+.5; float big=fbp(vec3(vUv,.9),2.)*1.5+.5; float gr=1.-c; gl_FragColor=clamp(vec4(net,blot,gr,big),0.,1.); }`);
  b.draw(t, m); m.dispose(); return t;
}
/** 물속 빛 그물 — R 굵은 그물 · G 잔 그물 · B 거품 레이스(값이 고르게 퍼져 있어 1 - 양 에서 자르면 그만큼 덮인다). 그물 둘을 다른 빠르기로 흘려 작은 쪽을 고르면 그물이 끊임없이 다시 짜인다(2026-12-31 — 닻을 내린 물이 거품 무늬를 써서 이끼 낀 얼룩처럼 보였다) */
export function lightNetTile(b: Baker, size = 512): T.WebGLRenderTarget {
  const t = tile(size, T.UnsignedByteType), m = pass(/* glsl */`${HASH}
   float web(vec2 p,float n,float z){ p*=n; vec2 i=floor(p),f=p-i; float a=9.,b=9.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 o=vec2(float(x),float(y)); vec3 h=h33(vec3(md(vec3(i+o,0.),n).xy,z)); float d=length(o+h.xy-f); if(d<a){ b=a; a=d; } else if(d<b)b=d; } return b-a; }
   void main(){ vec2 w=vec2(fbp(vec3(vUv,.15),4.),fbp(vec3(vUv,.65),4.)); float a=1.-clamp(web(vUv+w*.06,6.,3.)*1.7,0.,1.),c=1.-clamp(web(vUv+w.yx*.045,9.,5.)*1.7,0.,1.);
   float l1=1.-clamp(web(vUv+w*.07,8.,7.)*1.35,0.,1.),l2=1.-clamp(web(vUv+w.yx*.05,18.,11.)*1.35,0.,1.),l3=1.-clamp(web(vUv+w*.02,40.,13.)*1.35,0.,1.);
   gl_FragColor=vec4(a*a,c*c,smoothstep(.34,.98,l1*.5+l2*.34+l3*.22+w.x*.22),1.); }`);
  b.draw(t, m); m.dispose(); return t;
}
/** 재질 결 — R 나뭇결(가로로 길다) · G 고운 얼룩 · B 짠 천 · A 바위 · 흙 결. 높이로도 쓴다 */
export function matterTile(b: Baker, size = 1024): T.WebGLRenderTarget {
  const t = tile(size, T.UnsignedByteType, 8), m = pass(/* glsl */`${HASH}
   float ridge(vec3 p,float n){ float s=0.,a=.5; for(int i=0;i<5;i++){ float v=1.-abs(perl(p*n,n))*2.2; s+=a*v*v; n*=2.; a*=.5; } return s; }
   void main(){ vec2 u=vUv; float bend=fbp(vec3(u.x,u.y,.15),3.)*.05; float y=u.y+bend; float ring=.5+.5*sin(6.2831853*(y*22.+fbp(vec3(u.x,u.y,.3),3.)*2.2)); float fib=0.; { vec3 q=vec3(u.x*8.,y*128.,3.); vec3 i=floor(q),f=q-i; f=f*f*(3.-2.*f); float a0=h33(vec3(mod(i.x,8.),mod(i.y,128.),1.)).x,a1=h33(vec3(mod(i.x+1.,8.),mod(i.y,128.),1.)).x,b0=h33(vec3(mod(i.x,8.),mod(i.y+1.,128.),1.)).x,b1=h33(vec3(mod(i.x+1.,8.),mod(i.y+1.,128.),1.)).x; fib=mix(mix(a0,a1,f.x),mix(b0,b1,f.x),f.y); }
   float wood=clamp(.22+ring*.36+fib*.42-.35*smoothstep(.86,1.,fib),0.,1.);
   float fine=clamp(fbp(vec3(u,.6),6.)*.9+.5,0.,1.);
   vec2 w=u*96.; float wa=abs(sin(3.14159265*w.x)),wb=abs(sin(3.14159265*w.y)); float odd=mod(floor(w.x)+floor(w.y),2.); float weave=mix(wa*(.65+.35*wb),wb*(.65+.35*wa),odd)*(.85+.15*h12(mod(floor(w),96.)));
   float r1=ridge(vec3(u,.25),4.); float cell=worl(vec3(u*7.+fbp(vec3(u,.1),4.)*.5,.5),7.); float rock=clamp(r1*.62+cell*.3+fbp(vec3(u,.8),16.)*.35-.08,0.,1.);
   gl_FragColor=vec4(wood,fine,weave,rock); }`);
  b.draw(t, m); m.dispose(); return t;
}
/** 잎 다발 넷(2 × 2) — 넓은잎 · 솔잎 · 야자 잎 · 풀잎(버들). R 밝기 · G 누런 기 · A 모양. 카드 한 장이 잎 수십 장으로 보인다 */
export function leafTile(b: Baker, size = 1024): T.WebGLRenderTarget {
  const t = tile(size, T.UnsignedByteType, 4), m = pass(/* glsl */`${HASH}
   vec4 broad(vec2 p){ vec4 o=vec4(.4,.3,0.,0.); for(int i=0;i<84;i++){ vec3 h=h33(vec3(float(i),3.,1.)),k=h33(vec3(float(i),9.,2.)); float a=h.x*6.2832,r=pow(h.y,.62)*.4; vec2 c=.5+vec2(cos(a),sin(a))*r; float q=a+(k.x-.5)*2.6; vec2 d=p-c; d=vec2(dot(d,vec2(cos(q),sin(q))),dot(d,vec2(-sin(q),cos(q)))); float L=.072+.03*k.y,u=d.x/L; if(abs(u)<1.){ float w=L*.5*(1.-u*u)*(1.-.25*u); if(abs(d.y)<w){ float f=float(i)/84.; o=vec4(.3+.42*f+.2*k.z-.16*smoothstep(.12,0.,abs(d.y)/w)+(d.y>0.?.09:-.05),k.y*k.y,0.,1.); } } } return o; }
   vec4 pine(vec2 p){ vec4 o=vec4(.4,.2,0.,0.); for(int i=0;i<34;i++){ vec3 h=h33(vec3(float(i),21.,4.)); float a=h.x*6.2832,r=sqrt(h.y)*.33; vec2 c=.5+vec2(cos(a)*1.08,sin(a)*.86)*r; vec2 d=p-c; float l=length(d),R=.105+.04*h.z; if(l<R){ float an=atan(d.y,d.x)+h.z*9.; float n=30.,cell=fract(an/6.2832*n),id=mod(floor(an/6.2832*n),n); vec3 k=h33(vec3(id,float(i),6.)); if(l<R*(.62+.38*k.x)&&abs(cell-.5)<mix(.5,.15,smoothstep(0.,.8,l/R))) o=vec4(.3+.35*float(i)/34.+.28*k.y+.12*l/R,k.z*.5,0.,1.); } } return o; }
   vec4 palm(vec2 p){ float v=abs(p.y-.5),u=p.x; float len=.45*pow(max(0.,sin(3.1416*clamp(u*.93+.05,0.,1.))),.62); float s=(u-v*.62)*34.,c=abs(fract(s)-.5),id=floor(s); float k=h12(vec2(id,p.y>.5?1.:2.)); float L=len*(.86+.14*k); float a=(v<L&&c<.4*(1.-pow(v/max(L,.001),2.2))+.04)?1.:0.; if(v<.012*(1.2-u))a=1.; if(u<.015||u>.985)a=0.; return vec4(.45+.3*k+.2*(.5-c)-.25*smoothstep(.04,0.,v),.25+.5*k*smoothstep(.5,1.,v/max(L,.001)),0.,a); }
   vec4 blade(vec2 p){ vec4 o=vec4(.5,.4,0.,0.); for(int i=0;i<34;i++){ vec3 h=h33(vec3(float(i),41.,8.)),k=h33(vec3(float(i),43.,8.)); float H=.55+.42*h.y,v=p.y/H; if(v<1.){ float x=.12+.76*h.x+(h.z-.5)*.34*v*v; float w=.0125*(1.-v*v)*(.7+.6*k.x)+.0012; if(abs(p.x-x)<w&&p.x>.02&&p.x<.98) o=vec4(.34+.34*v+.3*k.y,k.z*(.3+.7*v),0.,1.); } } return o; }
   void main(){ vec2 g=vUv*2.,i=floor(g),p=fract(g); vec4 c=i.y<1.?(i.x<1.?broad(p):pine(p)):(i.x<1.?palm(p):blade(p)); gl_FragColor=vec4(clamp(c.rgb,0.,1.),c.a); }`);
  b.draw(t, m); m.dispose(); return t;
}
