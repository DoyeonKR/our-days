/** 서서 걷는 사람 몸(갓파 · 유진)의 발 디딤(2026-12-28) [사용자: "해변에서 걸음이 너무 어색해 실제로 땅에 닿지 않는듯한 움직임이야"]
 *  예전엔 다리를 시계추처럼 흔들기만 했다 — 발이 어디 있는지 모르니 몸이 나아가는 만큼과 안 맞아 미끄러졌고(재 보니 몸 빠르기의 1 ~ 2.4배), 갓파는 발바닥이 모래 위 몸길이 0.21 에 떠 있었다.
 *  이제 발마다 '놓인 자리'를 기억한다. 디딘 발은 몸이 나아가고 도는 만큼 정확히 뒤로 밀려 땅에 붙어 있고, 차례가 되면 들어서 다음 자리로 옮긴다(뒤꿈치부터 닿고 앞꿈치로 민다).
 *  좌표는 모델 틀(몸길이 = 2)로, 서 있을 때 모델 −X 가 아래 · −Y 가 앞이다. 무릎이 있으면(유진) 두 뼈 IK, 없으면(갓파) 다리 하나를 향하고 길이를 조금 맞춘다.
 *  서면 두 발을 모아 짓는 자세 그대로 돌아온다(w = 0) — 춤 · 포즈는 그 위에 더한다. */
import * as T from "three";

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), lerp = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => t * t * (3 - 2 * t), mod1 = (x: number) => x - Math.floor(x);
/** 딛고 있는 몫 */
export const HUMAN_DUTY = 0.6;
type Foot = { bone: T.Object3D; knee: T.Object3D | null; ankle: T.Object3D | null; hip: T.Vector3; /** 허벅지 · 정강이 길이(무릎이 없으면 l2 = 0) */ l1: number; l2: number; /** 곧게 섰을 때 고관절에서 발바닥까지 · 발목에서 발바닥까지 */ drop: number; sole: number; /** 발목(없으면 다리 끝)에서 앞꿈치 · 뒤꿈치까지 앞뒤 */ toe: number; heel: number;
  /** 놓인 자리 — 고관절 아래에서 앞(+) · 옆(+Z) */ f: number; z: number; f0: number; z0: number; swing: boolean; phase: number; /** 지금 높이 · 발 기울기(+ = 뒤꿈치를 든다) */ h: number; pitch: number };

export class HumanStep {
  feet: Foot[] = []; /** 한 바퀴(두 걸음) 박자 0 ~ 1 — 0 이면 legs[0] 이 앞에 막 닿은 때 */ walk = 0.25; /** 걷는 몫(0 = 두 발을 모으고 선다) */ w = 0; /** 고관절이 곧게 섰을 때보다 내려온 깊이 */ down = 0; private vs = 0; private os = 0;
  /** legs[s] 의 뼈 · 자리(모델 틀) · 곧게 펴는 회전(hang) — 무릎 · 발목은 그 자식에서 찾는다 */
  constructor(inner: T.Object3D, legs: { bone: T.Object3D; hang: T.Quaternion }[]) {
    const v = new T.Vector3(), par = inner.parent; par?.remove(inner); const m0 = inner.position.clone(), q0 = inner.quaternion.clone(), s0 = inner.scale.clone(); inner.position.set(0, 0, 0); inner.quaternion.identity(); inner.scale.setScalar(1); inner.updateMatrixWorld(true);
    legs.forEach(({ bone, hang }, s) => {
      const knee = bone.children.find((c) => /^knee_/.test(c.name)) ?? null, ankle = knee?.children.find((c) => /^ankle_/.test(c.name)) ?? null, hip = bone.getWorldPosition(new T.Vector3()), end = ankle ? ankle.getWorldPosition(new T.Vector3()) : null, mine = new Set<string>(); bone.traverse((o) => { mine.add(o.name); });
      // 발바닥 — 이 다리에 묶인 점 가운데 (곧게 편 뒤) 가장 아래, 그 둘레 점들의 앞뒤 끝
      const pts: [number, number][] = []; inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; for (let i = 0; i < si.count; i++) { let bi = 0, bw = -1; for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > bw) { bw = sw.getComponent(i, c); bi = si.getComponent(i, c); } if (!mine.has(o.skeleton.bones[bi].name)) continue; o.getVertexPosition(i, v); o.localToWorld(v); v.sub(hip).applyQuaternion(hang); pts.push([-v.x, -v.y]); } });
      let drop = 0.01; for (const p of pts) if (p[0] > drop) drop = p[0]; const at = end ? -(end.y - hip.y) : 0; let toe = 0.01, heel = 0.01; for (const p of pts) if (p[0] > drop - 0.03) { toe = Math.max(toe, p[1] - at); heel = Math.max(heel, at - p[1]); }
      const kn = knee ? knee.getWorldPosition(new T.Vector3()) : null, l1 = kn && end ? kn.distanceTo(hip) : drop, l2 = kn && end ? end.distanceTo(kn) : 0;
      this.feet.push({ bone, knee, ankle, hip, l1, l2, drop, sole: end ? drop - (hip.x - end.x) : 0, toe, heel, f: 0, z: 0, f0: 0, z0: 0, swing: false, phase: s * 0.5, h: 0, pitch: 0 });
    });
    inner.position.copy(m0); inner.quaternion.copy(q0); inner.scale.copy(s0); par?.add(inner); inner.updateMatrixWorld(true);
  }
  get leg() { return this.feet[0].l1 + this.feet[0].l2; }
  /** 몸 자리(root 의 자식 inner)의 원점에서 발바닥까지(모델 틀) */
  get soleDepth() { return Math.max(...this.feet.map((k) => k.drop - k.hip.x)); }
  /** 박자(춤 · 팔이 쓰는 예전 stepPh 와 같은 뜻 — −sin 이 legs[0] 의 앞뒤) */
  get stepPh() { return this.walk * Math.PI * 2 + Math.PI * 1.5; }
  /** v · side: 이번 프레임에 몸이 앞 · 옆(+Z)으로 간 빠르기(모델 단위/초) · om: 도는 빠르기(rad/초, + = 앞이 −Z 쪽으로) · on: 땅 위에 선 몫.
   *  디딘 발은 이번 프레임 값 그대로 뒤로 밀고(안 미끄러진다), 보폭 · 박자는 고른 빠르기(vs)로 정한다(프레임마다 흔들리지 않는다) */
  step(dt: number, now: number, side: number, om: number, on: number) {
    if (dt <= 0 || !this.feet.length) return; this.vs += (now - this.vs) * (1 - Math.exp(-dt / 0.14)); this.os += (om - this.os) * (1 - Math.exp(-dt / 0.14)); const v = Math.abs(this.vs) < 1e-4 ? 0 : this.vs, L = this.leg, D = HUMAN_DUTY, turn = Math.abs(this.os) * 0.16 * L, sp = Math.abs(v) + turn, moving = sp > 0.03 * L;
    const apart = this.feet.some((k) => Math.hypot(k.f, k.z) > 0.03 * L || k.swing), settle = !moving && apart;
    // 한 바퀴에 나아가는 거리 — 느리면 잔걸음. 도는 걸음은 제자리에서 밟는다
    const S = L * clamp(0.5 + 0.55 * (Math.abs(v) / L), 0.5, 1.32), rate = moving ? Math.min(2.4, Math.max(Math.abs(v) / S, turn > 0.02 * L ? 0.9 * Math.min(1, turn / (0.1 * L)) : 0)) : settle ? 1.1 : 0;
    this.walk = mod1(this.walk + rate * dt); this.w += (((moving || settle) && on > 0.5 ? 1 : 0) - this.w) * (1 - Math.exp(-dt / (moving ? 0.16 : 0.24)));
    const T2 = rate > 1e-3 ? (D / rate) * 0.5 : 0, cs = Math.cos(om * dt), sn = Math.sin(om * dt);
    for (const k of this.feet) {
      const p = mod1(this.walk + k.phase), sw = p >= D && rate > 0;
      if (!sw) { k.swing = false; const hf = -k.hip.y, f = k.f + hf - now * dt, z = k.z + k.hip.z - side * dt; k.f = f * cs - z * sn - hf; k.z = f * sn + z * cs - k.hip.z; const r = Math.hypot(k.f, k.z), m = 0.62 * L; if (r > m) { k.f *= m / r; k.z *= m / r; }
        // 뒤꿈치부터 닿고(발끝이 들려 있다) · 끝에는 앞꿈치로 민다
        const g = Math.min(1, Math.abs(v) / (0.5 * L)); k.pitch = rate > 0 ? g * (p < 0.12 ? -0.24 * (1 - ease(p / 0.12)) : p > 0.43 ? 0.62 * ease((p - 0.43) / (D - 0.43)) : 0) : k.pitch * Math.exp(-dt / 0.12); k.h = 0;
      } else { if (!k.swing) { k.swing = true; k.f0 = k.f; k.z0 = k.z; } const u = (p - D) / (1 - D), e = ease(u), g = Math.min(1, Math.abs(v) / (0.5 * L)); k.f = lerp(k.f0, v * T2 + k.hip.z * Math.sin(this.os * T2), e); k.z = lerp(k.z0, 0, e); k.h = (0.05 + 0.055 * g) * L * Math.sin(Math.PI * u) ** 1.2; k.pitch = g * (u < 0.55 ? 0.62 * (1 - ease(u / 0.55)) : -0.24 * ease((u - 0.55) / 0.45)); }
    }
    // 몸 높이 — 두 발이 벌어진 때 가장 낮고 한 발로 설 때 높다. 디딘 발이 닿을 만큼은 꼭 내려온다
    let need = 0; for (const k of this.feet) { if (k.swing) continue; const [f, up] = this.lift(k), reach = (k.l1 + k.l2) * (k.l2 ? 0.992 : 1.06), h = k.l2 ? k.drop - k.sole : k.drop; need = Math.max(need, h - up - Math.sqrt(Math.max(0.01, reach * reach - f * f - k.z * k.z))); }
    const want = Math.max(0.005 * L, need) * this.w; this.down += (want - this.down) * (1 - Math.exp(-dt / (want > this.down ? 0.03 : 0.035)));
  }
  /** 발목(다리 끝)의 앞뒤 · 땅 위로 더 올라간 높이 — 뒤꿈치 · 앞꿈치를 축으로 기운 만큼 */
  private lift(k: Foot): [number, number] { const a = k.pitch, piv = a > 0 ? k.toe : -k.heel, c = Math.cos(a), s = Math.sin(a); return k.l2 ? [k.f + piv - (piv * c - k.sole * s), Math.max(0, piv * s + k.sole * c - k.sole)] : [k.f, 0]; }
  /** 다리 뼈에 얹는다 — u: 선 몫. 이미 얹힌 회전(펴기 · 춤)의 앞에 곱한다. 돌려주는 값 = 몸을 내릴 깊이(모델 단위) */
  pose(u: number): number {
    const w = this.w * u; if (w < 0.001) { for (const k of this.feet) if (!k.l2) k.bone.scale.setScalar(1); return 0; }
    for (const k of this.feet) {
      const [f, up] = this.lift(k), drop = k.l2 ? k.drop - k.sole : k.drop, d = Math.max(0.05, drop - this.down - up - k.h), dz = Math.hypot(d, k.z), side = Math.atan2(k.z, d), r = Math.hypot(dz, f), aim = Math.atan2(f, dz);
      if (k.l2 && k.knee && k.ankle) {
        const R = Math.min(r, (k.l1 + k.l2) * 0.9995), ca = clamp((k.l1 * k.l1 + R * R - k.l2 * k.l2) / (2 * k.l1 * R), -1, 1), cb = clamp((k.l1 * k.l1 + k.l2 * k.l2 - R * R) / (2 * k.l1 * k.l2), -1, 1), hip = aim + Math.acos(ca), bend = Math.PI - Math.acos(cb);
        k.bone.quaternion.premultiply(Q1.setFromAxisAngle(Z, hip * w)).premultiply(Q2.setFromAxisAngle(Y, side * w)); k.knee.quaternion.premultiply(Q1.setFromAxisAngle(Z, -bend * w)); k.ankle.quaternion.premultiply(Q1.setFromAxisAngle(Z, (bend - hip - k.pitch) * w));
      } else { // 무릎이 없다 — 다리 끝이 그 자리에 가게 향하고 길이를 맞춘다. 기운 발의 앞 · 뒤 끝이 모래에 박히지 않게 그만큼 짧게
        const foot = aim > 0 ? k.heel : k.toe, len = r - foot * Math.abs(Math.sin(aim)); k.bone.quaternion.premultiply(Q1.setFromAxisAngle(Z, aim * w)).premultiply(Q2.setFromAxisAngle(Y, side * w)); k.bone.scale.set(lerp(1, clamp(len / k.drop, 0.78, 1.08), w), 1, 1);
      }
    }
    return this.down * u;
  }
}
const Q1 = new T.Quaternion(), Q2 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);
