/** 삼천발이(Astrocladus euryale)의 움직임(2026-12-31) — 바닥에 붙어 사는 거미불가사리 무리라 헤엄치지 않는다.
 *   · 팔 밑동(뼈 둘)은 바닥을 짚는다 — 기어갈 때 짚은 자리는 그대로 두고 두 팔씩 차례로 들어 옮긴다(두 뼈 IK).
 *   · 그 위의 가지는 바구니처럼 펼쳐 물살에 천천히 물결친다 — 물살이 한쪽에서 건너오고, 뿌리보다 끝이 늦게 · 크게 흔들린다.
 *   · 이따금 한두 팔이 끝부터 말린 뒤 발을 떼고 바깥으로 휘어 내려가 원반 밑 가운데(입)로 들어갔다가, 되짚어 나와 펴진다. 그쪽 원반이 조금 들린다.
 *   · 길 때는 앞의 두 팔이 낮게 뻗어 번갈아 들었다 짚으며 끌고, 나머지 팔은 뒤로 쓸려 따라온다.
 *   · 잘 때(pose.sleep)는 원반을 바닥에 앉히고 발을 모은 뒤, 팔을 전부 위로 말아 원반을 덮으며 공처럼 뭉친다.
 *  뼈 이름은 design/aqua3d-review/cape/basket-star-build.mjs — bsk<팔>_0 · _1(밑동) · _2<갈래>(바닥에 닿는 자리) · 그 위는 자식을 따라가며 센다. 매 프레임 새 객체를 만들지 않는다 */
import * as T from "three";
import type { SwimPose } from "./anatomy.ts";
import { basis, clampN, ease, hasBones, lerp, mod1, Pace, twoBone } from "./rigpose.ts";
import { unitOf } from "./legmotion.ts";

export const BASKET_ARMS = 10;
export const isBasketStarRig = (inner: T.Object3D) => hasBones(inner, ["bsk0_1", "bsk0_2a", "bsk9_1", "bsk9_2a"]);
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), RAD = Math.PI / 180, CALM: SwimPose = {};
/** 짚고 있는 몫 — 열 팔의 박자가 0.1 씩 어긋나 늘 두 팔만 든다 */
const DUTY = 0.8;
/** 마디마다 서는 각(바깥 수평 0° · 위 90° · 가운데 쪽 180° · 밑으로 돌아 가운데 쪽 -180°) — 밑가지 … 끝을 0 ~ 3 으로 보고 사이는 잇는다 */
const BALL = [58, 96, 158, 236], /** 먹이를 감아쥔 꼴 → 입에 넣은 꼴 */ GRIP = [80, -96, -178, -258], MOUTH = [-38, -112, -186, -196];
/** 길 때 — 짚고 끄는 앞팔 · 들어 뻗는 앞팔 · 옆팔 · 끌려오는 뒤팔 */
const PULL = [19, 14, 9, 7], REACH = [40, 50, 34, -6], SIDE = [30, 38, 38, 36], DRAG = [19, 21, 18, 12];
/** 팔마다 걸음 박자(앞의 두 팔 0 · 1 은 반 바퀴 어긋난다) */
const BEAT = [0, 0.5, 0.8, 0.2, 0.6, 0.1, 0.4, 0.9, 0.3, 0.7];
/** 먹이 — 팔 하나에 15초, 9초마다 다음 팔(많아야 둘이 겹친다) */
const EVERY = 9, MEAL = 15;
const pick = (t: number[], k: number) => { const i = Math.min(2, Math.floor(k)); return lerp(t[i], t[i + 1], k - i); };
type Link = { b: T.Object3D; up: Link | null; /** 0 = 밑가지 … 3 = 끝 */ d: number; /** 안으로 마는 축 · 옆으로 흔들리는 축 */ roll: T.Vector3; side: T.Vector3; /** 처음에 서 있는 각 · 옆으로 벌어진 각 */ now: number; lat: number; ball: number; /** 몸 기준의 지금 자세 · 뿌리부터 쌓인 흔들림 */ qa: T.Quaternion; sway: number; yaw: number; x: number; ph: number; /** 길이(끝 마디는 덩굴손 끝까지) · 지금 관절 높이 · 다음 관절까지 오르는 높이 */ len: number; h: number; rise: number };
type Arm = { i: number; b0: T.Object3D; b1: T.Object3D; p0: T.Vector3; l1: number; l2: number; r1: T.Quaternion; r2: T.Quaternion; pole: T.Vector3; home: T.Vector3; links: Link[]; /** 짚은 자리(home 에서 벗어난 만큼) · 뗀 자리 */ ox: number; oz: number; fx: number; fz: number; swing: boolean; /** 방위 · 먹이 차례 */ az: number; out: T.Vector3; shift: number; /** 먹은 지 몇 초(-1 = 안 먹는다) · 발을 뗀 몫 */ meal: number; lift: number; /** 떼는 높이 — 마디가 적은 어린 것은 가지가 길게 늘어져 더 든다 */ high: number };

export function basketStarMotion(inner: T.Group, family: string, hug: number): (time: number, effort: number, pose?: SwimPose) => void {
  const root = inner.getObjectByName("spine_0")!, at0 = root.position.clone(), id = inner.id % 97, seed = id * 0.71; inner.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), rest = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inv); // 몸통(spine_0) 기준 처음 자리
  // 자식 없는 끝 마디가 어느 쪽으로 뻗었는지는 그물에서 잰다
  const tip = new Map<string, T.Vector3>(), count = new Map<string, number>(), long = new Map<string, number>(), joint = new T.Vector3(); inner.traverse((o) => { if (!(o instanceof T.SkinnedMesh)) return; const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new T.Vector3(), m = inv.clone().multiply(o.matrixWorld); for (let i = 0; i < si.count; i++) if (sw.getX(i) > 0.9) { const name = o.skeleton.bones[si.getX(i)].name; o.getVertexPosition(i, v).applyMatrix4(m); long.set(name, Math.max(long.get(name) ?? 0, v.distanceTo(joint.setFromMatrixPosition(o.skeleton.bones[si.getX(i)].matrixWorld).applyMatrix4(inv)))); const c = tip.get(name); count.set(name, (count.get(name) ?? 0) + 1); if (c) c.add(v); else tip.set(name, v.clone()); } });
  const tipDir = (b: T.Object3D, p: T.Vector3) => { const c = tip.get(b.name); if (!c) return null; const k = count.get(b.name)!; return c.clone().divideScalar(k).sub(p).normalize(); };
  const arms: Arm[] = []; for (let i = 0; i < BASKET_ARMS; i++) {
    const b0 = inner.getObjectByName(`bsk${i}_0`), b1 = inner.getObjectByName(`bsk${i}_1`), kids = b1?.children.filter((c) => c.name.startsWith(`bsk${i}_2`)) ?? []; if (!b0 || !b1 || !kids.length) continue;
    const p0 = rest(b0), p1 = rest(b1), home = rest(kids[0]), e1 = p1.clone().sub(p0), e2 = home.clone().sub(p1), n = e1.clone().cross(e2).normalize(), out = home.clone().setY(0).normalize(), links: Link[] = [];
    let deep = 0; for (let c: T.Object3D | undefined = kids[0]; (c = c?.children.find((k) => k.name.startsWith("bsk"))); ) deep++;
    const walk = (b: T.Object3D, step: number, dir: T.Vector3, up: Link | null) => {
      const p = rest(b), next = b.children.filter((c) => c.name.startsWith("bsk")), len = next.length ? rest(next[0]).distanceTo(p) : long.get(b.name) ?? 0, e = next.length ? next.reduce((s, c) => s.add(rest(c)), new T.Vector3()).divideScalar(next.length).sub(p).normalize() : tipDir(b, p) ?? dir.clone();
      const d = deep ? (step * 3) / deep : 0, o = p.clone().setY(0).normalize(), roll = o.clone().cross(Y).normalize(), now = Math.atan2(e.y, e.dot(o)), lat = Math.asin(clampN(e.dot(roll), -1, 1)), ball = (pick(BALL, d) + (d ? 14 * Math.sin(i * 2.4 + links.length * 1.9) : 0)) * RAD - now;
      const l: Link = { b, up, d, roll, side: e.clone().cross(roll).normalize(), now, lat, ball, qa: new T.Quaternion(), sway: 0, yaw: 0, x: p.x, ph: i * 1.3 + links.length * 0.6, len, h: 0, rise: 0 }; links.push(l); next.forEach((c) => walk(c, step + 1, e, l));
    };
    kids.forEach((c) => walk(c, 0, e2.clone().normalize(), null));
    arms.push({ i, b0, b1, p0, l1: e1.length(), l2: e2.length(), r1: basis(e1, n, new T.Quaternion()).invert(), r2: basis(e2, n, new T.Quaternion()).invert(), pole: out.clone().multiplyScalar(0.6).setY(1), home, links, ox: 0, oz: 0, fx: 0, fz: 0, swing: false, az: Math.atan2(home.z, home.x), out, shift: (((i + id) * 7) % BASKET_ARMS) * EVERY, meal: -1, lift: 0, high: deep < 3 ? 1 : 0.84 });
  }
  let low = Infinity; inner.traverse((o) => { if (o instanceof T.SkinnedMesh) { const v = new T.Vector3(); for (let i = 0; i < o.geometry.attributes.position.count; i++) low = Math.min(low, o.getVertexPosition(i, v).y); } });
  const mesh = low < Infinity, unit = mesh ? unitOf(inner, family) : 2, footY = arms.reduce((m, a) => Math.min(m, a.home.y), Infinity); if (!mesh) low = at0.y + footY - 0.04; // 그물이 없으면(시험의 뼈대) 발 두께만큼 아래를 바닥으로
  const base = at0.y - unit * hug - low, reach = arms.reduce((s, a) => s + a.l1 + a.l2, 0) / Math.max(1, arms.length), half = reach * 0.13, up = reach * 0.17, far = arms.reduce((m, a) => Math.max(m, Math.hypot(a.home.x, a.home.z)), 0); // 한 걸음의 반 · 드는 높이 · 가장 먼 발
  const q = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), qr = new T.Quaternion(), qt = new T.Quaternion(), F = new T.Vector3(), d1 = new T.Vector3(), d2 = new T.Vector3(), n = new T.Vector3(), at = new T.Vector3(), pace = new Pace(); let walk = mod1(id * 0.13), nap = 0, crawl = 0;
  for (const a of arms) { const u = mod1(walk + BEAT[a.i]); a.ox = u < DUTY ? half * (1 - (2 * u) / DUTY) : -half; } // 처음부터 걸음 가운데의 발자리 — 첫걸음에 멀리 끌려가는 발이 없다
  return (time, _e, pose) => {
    const p = pose ?? CALM; pace.step(inner, time, p, 0.5); const t = pace.clock + seed, dt = pace.dt, V = pace.raw * (p.speed === undefined ? 2 : unit), om = pace.om, sl = clampN(p.sleep ?? 0, 0, 1); nap = pace.dt > 0 ? nap + (sl - nap) * pace.ex(0.35) : sl;
    const eat = clampN(p.feed ?? 0, 0, 1), breathe = Math.sin(t * 0.55), tuck = ease(0.15, 0.95, nap); crawl = dt > 0 ? crawl + (ease(0.006, 0.03, V / unit) - crawl) * pace.ex(0.8) : ease(0.006, 0.03, V / unit); const mv = crawl * (1 - tuck), squat = 1 - 0.3 * tuck - 0.05 * mv; // 잘 땐 발을 모은다
    let tx = 0, tz = 0; for (const a of arms) { tx += a.out.x * a.lift; tz += a.out.z * a.lift; } const tilt = Math.min(1, Math.hypot(tx, tz)); // 먹는 팔 쪽 원반이 들린다
    at.copy(at0); at.y = base + reach * (-0.33 * tuck + 0.012 * breathe - 0.1 * mv + 0.05 * tilt); root.position.copy(at); root.quaternion.setFromAxisAngle(Y, 0.03 * Math.sin(t * 0.11)).multiply(q.setFromAxisAngle(Z, 0.018 * Math.sin(t * 0.33))).multiply(q.setFromAxisAngle(X, 0.018 * Math.sin(t * 0.27 + 1))); if (tilt > 1e-3) { root.quaternion.multiply(qt.setFromAxisAngle(n.set(-tz, 0, tx).normalize(), 0.14 * tilt)); qt.invert(); } else qt.identity(); qr.copy(root.quaternion).invert(); const cover = at.y - base - footY + 0.045 * unit; // 원반 윗면의 높이(발 관절에서)
    const go = V + Math.abs(om) * far, rate = Math.min((go * DUTY) / (2 * half), 2.4); walk = mod1(walk + rate * dt); // 박자는 가장 빠른 발에 맞춘다
    for (const a of arms) {
      // 짚은 발 — 몸이 나아가고 돈 만큼 몸 틀에서 뒤로 물러난다(바닥에선 그대로). 든 발은 가는 쪽 앞으로 — 떼고 놓는 순간의 빠르기는 바닥과 같다(c)
      const hx = a.home.x * squat, hz = a.home.z * squat, sx = -V - (hz + a.oz) * om, sz = (hx + a.ox) * om, u = mod1(walk + BEAT[a.i]), sw = go > 1e-3 && u >= DUTY, m = Math.hypot(sx, sz) || 1, nx = sx / m, nz = sz / m, step = rate > 0 ? Math.min((m * DUTY) / (2 * rate), half) : half; let lift = 0; // step = 이 발이 짚은 동안 밀리는 거리의 반
      if (sw) {
        const k = (u - DUTY) / (1 - DUTY), g = k * k * (3 - 2 * k), slide = (2 * step * (1 - DUTY)) / DUTY, c = slide * k * (1 - k) * (1 - 2 * k); // slide = 드는 동안 바닥이 밀리는 거리
        if (!a.swing) { a.fx = a.ox + sx * dt - nx * slide * k; a.fz = a.oz + sz * dt - nz * slide * k; } a.ox = lerp(a.fx, -nx * step, g) + nx * c; a.oz = lerp(a.fz, -nz * step, g) + nz * c; lift = Math.sin(Math.PI * k) * up;
      } else if (a.swing && u < 0.1) { const r = (2 * u) / DUTY - 1; a.ox = nx * step * r; a.oz = nz * step * r; } // 방금 놓은 발
      else { a.ox = clampN(a.ox + sx * dt, -1.3 * half, 1.3 * half); a.oz = clampN(a.oz + sz * dt, -1.3 * half, 1.3 * half); }
      a.swing = sw;
      // 먹이(초) — 발을 떼고 밑가지를 든다(~ 2) → 끝부터 감아쥔다(1.8 ~ 4.8) → 휘어 내려 원반 밑으로(4 ~ 6) → 입에 넣고 오물거린다(~ 9) → 되짚어 나와 편다(15). 한번 시작하면 끝까지 한다
      if (a.meal < 0 ? mv < 0.2 && tuck < 0.1 && (mod1((t + a.shift) / (EVERY * BASKET_ARMS)) * EVERY * BASKET_ARMS < 0.2 || (eat > 0.05 && (a.i === id % BASKET_ARMS || a.i === (id + 4) % BASKET_ARMS))) : false) a.meal = 0; else if (a.meal >= 0) { a.meal += dt * (eat > 0.05 && a.meal < 6 ? 1.6 : 1); if (eat > 0.5 && a.meal > 8.5 && a.meal < 9) a.meal = 8.5; if (a.meal > MEAL) a.meal = -1; }
      const e = Math.max(0, a.meal), dip = ease(4, 6, e) * (1 - ease(9.6, 11.4, e)), put = ease(4.8, 6.4, e) * (1 - ease(8.8, 10.2, e)), grip = e < 9.8 ? clampN((e - 1.8) / 3, 0, 1) : 1 - clampN((e - 10.4) / 3.4, 0, 1); a.lift = ease(0, 1.9, e) * (1 - ease(13.4, MEAL, e)) * (1 - tuck);
      lift = Math.max(lift, reach * a.high * a.lift); const pull = 1 - 0.05 * a.lift, lead = a.i < 2, far0 = Math.abs(a.az), back = clampN(0.35 - Math.cos(a.az), 0, 1), hoist = lead && go > 1e-3 ? Math.sin(Math.PI * clampN((u - 0.77) / 0.23, 0, 1)) ** 2 : 0, sweep = -Math.sign(a.az) * mv * (lead ? -0.55 * far0 : 0.55 * (Math.PI - far0)); // 길 때 앞팔은 가운데로 모으고 나머지는 뒤로 쓸린다
      F.set(at0.x + (hx + a.ox) * pull, base + a.home.y + lift, at0.z + (hz + a.oz) * pull).sub(at).applyQuaternion(qr).sub(a.p0);
      twoBone(F, a.l1, a.l2, a.pole, d1, d2, n); basis(d1, n, q1).multiply(a.r1); basis(d2, n, q2).multiply(a.r2); a.b0.quaternion.copy(q1); a.b1.quaternion.copy(q1.invert()).multiply(q2); q2.invert();
      for (const l of a.links) {
        const d = l.d, late = (3 - d) * 0.16, sleep = ease(late, 0.5 + late, nap), g = ease(late * 0.9, 0.55 + late * 0.9, grip), go4 = lead ? lerp(pick(PULL, d), pick(REACH, d), hoist) : lerp(pick(SIDE, d), pick(DRAG, d), back) + 7 * Math.sin(l.ph * 1.7);
        const loose = (1 - 0.85 * Math.max(sleep, g)) * (1 - 0.4 * mv), gust = 0.7 + 0.3 * Math.sin(t * 0.17 - l.x), A = (0.018 + 0.036 * d) * loose * gust, w = t * 0.62 - l.x * 1.5 - d * 0.6;
        // 서는 각 — 쉼 → 기기 → 먹기 → 잠 순서로 덮는다. 몸 기준으로 정하고 부모의 자세를 빼서 뼈에 준다
        let to = (go4 * RAD - l.now) * mv; to = d ? lerp(to, lerp(pick(GRIP, d), pick(MOUTH, d), put) * RAD - l.now, g) : lerp(lerp(to, GRIP[0] * RAD - l.now, a.lift), MOUTH[0] * RAD - l.now, dip); if (d > 2) to += 0.14 * put * Math.sin(t * 2.1);
        l.sway = (l.up ? l.up.sway : 0) + A * (Math.sin(w) + 0.35 * Math.sin(w * 1.7 + l.ph)); l.yaw = (l.up ? l.up.yaw : 0) + 0.8 * A * Math.sin(t * 0.47 - l.x * 1.1 - d * 0.7 + l.ph * 0.4);
        // 안으로 마는 가지는 끝이 바닥에 닿는 각까지만 — 잘 때는 원반 위에 얹히는 각까지(가지마다 조금씩 다르게 겹친다)
        let turn = lerp(to, l.ball, sleep) + l.sway + 0.012 * sleep * breathe; l.h = l.up ? l.up.h + l.up.rise : lift + 0.012 * unit; if (l.now + turn > Math.PI / 2) turn = Math.min(turn, Math.PI + Math.asin(clampN((l.h - lerp(0.03 * unit, cover + 0.03 * unit * Math.sin(l.ph * 5), sleep)) / (l.len || 1), -0.9, 0.98)) - l.now); l.rise = l.len * Math.sin(l.now + turn);
        l.qa.setFromAxisAngle(l.roll, turn).multiply(q.setFromAxisAngle(l.side, l.yaw - l.lat * (0.9 * (d ? g : dip) + 0.3 * mv) * (1 - sleep)));
        if (l.up) l.b.quaternion.copy(l.up.qa).invert().multiply(l.qa);
        else l.b.quaternion.copy(q2).multiply(qt).multiply(q.setFromAxisAngle(Y, sweep)).multiply(l.qa); // 밑동이 어떻게 놓여도, 원반이 들려도 바구니는 그대로 선다
      }
    }
  };
}
