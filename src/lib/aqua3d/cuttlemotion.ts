/** 갑오징어(조각보갑오징어)의 움직임 — 떠 있을 땐 몸 둘레 지느러미의 물결만으로 간다. 물결은 앞 → 뒤로 흐르고, 빠르면 잦고 크게, 뒤로 갈 땐 거꾸로 흐른다(도는 쪽 지느러미는 느리게).
 *   · 팔 — 앞으로 모아 두고 끝만 저마다 말았다 편다. 가끔(14 ~ 26초) 앞 두 팔을 V 로 치켜든다(놀람 · 경계 자세). 먹이를 볼 땐 여덟 팔을 꽃처럼 편다
 *   · 물 뿜기 — 길이 rev · jet 을 주면(habits.ceph) 외투막을 조이고 지느러미를 접어 팔을 한 다발로 끈다
 *   뼈는 design/aqua3d-review/cape/cuttlefish-build.mjs — hem_L1~12(앞 → 뒤) · arm_L1_1 ~ arm_R4_5(1 이 등 쪽). 프레임마다 새 객체를 만들지 않는다 */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { clamp01, clampN, ease, hasBones, lerp, mod1, Pace } from "./rigpose.ts";

export const HEM = 12, CUTTLE_SEG = 5;
export const isCuttleRig = (inner: T.Object3D) => hasBones(inner, ["hem_L12", "hem_R12", "mantle_2", "arm_L4_5"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
/** 치켜든 팔 — 마디마다 드는 몫 · 벌리는 몫 · 비트는 몫(무늬 있는 바깥 면이 옆을 보게 — 안 비틀면 앞에서 흰 안쪽 면만 보여 뿔 같다) */
const RAISE = [0.78, 0.4, 0.16, -0.3, -0.72], SPLAY = [0.54, 0.12, 0, 0, 0], TWIST = [0.5, 0.5, 0.2, 0, 0];
const rand = (n: number) => mod1(Math.sin(n * 127.1 + 11.7) * 43758.5453);
/** 앞 두 팔을 치켜드는 몫 0 ~ 1 — 20초에 한 번, 때는 저마다. 0.45초에 들고 3초쯤 버티다 천천히 내린다 */
export function threat(clk: number, seed: number) { const n = Math.floor(clk / 20), u = clk - n * 20, a = 3 + 11 * rand(n + seed * 3.7); return ease(a, a + 0.45, u) * (1 - ease(a + 3.1, a + 4.3, u)); }

export function cuttleMotion(inner: T.Group): (time: number, effort: number, pose?: SwimPose) => void {
  const get = (n: string) => inner.getObjectByName(n)!, root = get("spine_0"), p0 = root.position.clone(), m1 = get("mantle_1"), m2 = get("mantle_2"), head = get("head"), fun = get("funnel");
  const at = (b: T.Object3D) => { const v = new T.Vector3(); for (let o: T.Object3D | null = b; o && o !== inner; o = o.parent) v.add(o.position); return v; };
  // 지느러미 — 마디마다 뿌리 선의 방향을 축으로 여닫는다(뒤에서는 몸을 돌아 감긴다)
  const hems = ([["L", 1], ["R", -1]] as const).flatMap(([s, side]) => { const b = Array.from({ length: HEM }, (_, k) => get(`hem_${s}${k + 1}`)), P = b.map(at); return b.map((bone, k) => ({ bone, side, k, axis: P[Math.max(0, k - 1)].clone().sub(P[Math.min(HEM - 1, k + 1)]).setY(0).normalize() })); });
  const arms = ([["L", 1], ["R", -1]] as const).flatMap(([s, side]) => [1, 2, 3, 4].map((i) => ({ side, i, b: Array.from({ length: CUTTLE_SEG }, (_, k) => get(`arm_${s}${i}_${k + 1}`)), up: Math.cos([0.36, 1.1, 1.92, 2.72][i - 1]), out: Math.sin([0.36, 1.1, 1.92, 2.72][i - 1]), seed: i * 1.9 + (side > 0 ? 0 : 2.6) })));
  const q = new T.Quaternion(), pace = new Pace(), seed = inner.id % 97, ph = seed * 0.41; let phL = ph, phR = ph + 0.5, revS = 0, jetS = 0, feedS = 0, lowS = 0, sp = 0, breath = 0;
  return (time, _e, pose) => {
    const p = (pose ?? {}) as SwimPose; pace.step(inner, time, p, 0.3); const { dt, turn } = pace, clk = pace.clock + ph, vel = pace.vel;
    const rev0 = clamp01(p.rev ?? 0), jet0 = clamp01(p.jet ?? 0); revS += (rev0 - revS) * pace.ex(0.25); jetS += (jet0 - jetS) * pace.ex(jet0 > jetS ? 0.09 : 0.35); feedS += (clamp01(p.feed ?? 0) - feedS) * pace.ex(0.5); lowS += (Math.max(clamp01(p.ground ?? 0) * 0.75, clamp01(p.sleep ?? 0)) - lowS) * pace.ex(0.8);
    sp += (clamp01(vel / 0.5) - sp) * pace.ex(0.4); const rush = Math.max(jetS, revS * 0.55), calm = lowS * (1 - rush);
    // 물결 — 초당 1.05번에서 1.9번까지. 뒤로 갈 땐 거꾸로
    const hz = lerp(lerp(1.05, 1.9, sp), 0.45, calm), way = lerp(1, -1, ease(0.3, 0.7, revS)), bias = clampN(turn, -1, 1) * 0.25; phL = mod1(phL + hz * way * (1 + bias) * dt); phR = mod1(phR + hz * way * (1 - bias) * dt);
    const amp = lerp(lerp(0.46, 0.6, sp), 0.12, calm) * (1 - 0.72 * rush), fold = -0.05 - 0.55 * rush - 0.12 * calm;
    for (const h of hems) { const s = h.k / (HEM - 1), env = (0.5 + 0.5 * ease(0, 0.3, s)) * (1 - 0.18 * ease(0.8, 1, s)), a = 2 * Math.PI * ((h.side > 0 ? phL : phR) - s * 1.7), w = Math.sin(a) + 0.16 * Math.sin(2 * a + 0.6); h.bone.quaternion.setFromAxisAngle(h.axis, -h.side * (fold + amp * env * w)); }
    // 몸 — 천천히 떠서 오르내리고, 도는 쪽으로 기울고, 외투막은 숨을 쉰다(뿜을 땐 조인다)
    breath = mod1(breath + dt * lerp(0.42, 1.1, Math.max(sp * 0.4, rush))); const br = Math.sin(breath * Math.PI * 2), puff = 0.022 * br * (1 - 0.5 * calm) - 0.13 * jetS, bob = (1 - calm) * (1 - rush), v = threat(clk, seed) * (1 - calm) * (1 - rush) * (1 - feedS);
    root.position.copy(p0); root.position.y += 0.03 * bob * Math.sin(clk * 0.83) + 0.02 * v; root.position.x -= 0.03 * v;
    root.quaternion.setFromAxisAngle(Z, 0.05 * bob * Math.sin(clk * 0.61 + 1) + 0.1 * v - 0.06 * rush).multiply(q.setFromAxisAngle(X, -clampN(turn, -1, 1) * 0.2 + 0.035 * bob * Math.sin(clk * 0.47)));
    m1.scale.set(1 - puff * 0.3, 1 + puff, 1 + puff); m2.scale.set(1, 1 + puff * 0.4, 1 + puff * 0.4); m1.quaternion.setFromAxisAngle(Y, -clampN(turn, -1, 1) * 0.07); m2.quaternion.setFromAxisAngle(Z, 0.02 * Math.sin(clk * 0.7)).multiply(q.setFromAxisAngle(Y, -clampN(turn, -1, 1) * 0.09));
    head.quaternion.setFromAxisAngle(Y, clampN(turn, -1, 1) * 0.16 + 0.05 * bob * Math.sin(clk * 0.29)).multiply(q.setFromAxisAngle(Z, 0.05 * v + 0.03 * bob * Math.sin(clk * 0.53) - 0.05 * calm));
    fun.scale.setScalar(1 + 0.05 * br + 0.22 * jetS); fun.quaternion.setFromAxisAngle(Z, -0.06 * br - 0.12 * jetS).multiply(q.setFromAxisAngle(Y, clampN(turn, -1, 1) * 0.3));
    // 팔 — 뿌리는 거의 그대로, 끝으로 갈수록 저마다 말았다 편다
    const free = (1 - 0.8 * rush) * (1 - 0.55 * calm) * (1 - 0.35 * sp);
    for (const a of arms) {
      const top = a.i === 1 ? v : a.i === 2 ? v * 0.12 : 0, curl = 0.17 + 0.15 * Math.sin(clk * 0.37 + a.seed) + 0.09 * Math.sin(clk * 0.91 + a.seed * 2.3), sw = Math.sin(clk * 0.62 + a.seed);
      for (let k = 0; k < CUTTLE_SEG; k++) {
        const t = k / (CUTTLE_SEG - 1), wave = Math.sin(clk * 1.05 - k * 0.8 + a.seed), end = ease(0.35, 1, t);
        let up = free * (0.035 * wave * (0.4 + t) - (a.i === 1 ? -0.5 : 1) * curl * end * 0.8), yaw = free * (0.03 * sw * (0.5 + t) + 0.025 * a.side * wave * t);
        up += top * RAISE[k]; yaw -= a.side * top * SPLAY[k];
        const open = feedS * [0.34, 0.1, -0.12, -0.22, -0.3][k]; up += open * a.up; yaw -= a.side * open * a.out;
        up += rush * (k < 2 ? 0.05 : 0.02) * (a.up > 0 ? -0.4 : 1) + calm * (k < 2 ? -0.05 : 0.04);
        a.b[k].quaternion.setFromAxisAngle(Y, yaw).multiply(q.setFromAxisAngle(Z, up)); if (top > 0 && TWIST[k]) a.b[k].quaternion.multiply(q.setFromAxisAngle(X, a.side * top * TWIST[k]));
      }
    }
  };
}
