/* AquaPhysics Engine TypeScript 브릿지 + 제로-GC TS 폴백 (2026-12-15)
 *  - 기본 백엔드: C++20 으로 컴파일된 Standalone WebAssembly (public/aqua/physics/aqua_physics.wasm)
 *    → WASM 선형 메모리를 Float32Array 로 Zero-Copy 매핑하여 프레임당 복사 비용 0.
 *  - 폴백 백엔드: WASM 로드 불가 환경에서도 100% 동일한 API · 수식으로 동작하는 순수 TS SoA 엔진. */

/* ⚠ 실험용이다(2026-12-16) — 검수 스튜디오의 물리 놀이터만 쓴다. 게임 수조의 물은 ../flow.ts(유체) · ../tankwater.ts 다:
 *  이 코어는 상자 수조 · 공 모양 몸뿐이고 수조의 모래 · 해변 · 터널을 모르며, 이 PC 에 컴파일러가 없어 wasm 을 다시 굽지 못한다. */
import { asset } from "../../base.ts";

export const MAX_BODIES = 256;
export const MAX_NODES = 512;
export const MAX_EDGES = 512;
export const MAX_BENDS = 512;
export const MAX_VORTICES = 8;
const HASH_SIZE = 1024;

export interface AquaPhysicsWorld {
  readonly backend: "wasm" | "ts";
  /** wasm 을 못 써서 TS 로 물러난 까닭 — 예전엔 말없이 물러나, 주소가 틀려도 아무도 몰랐다 */
  fallbackReason?: string;
  reset(): void;
  setTank(minX: number, maxX: number, floorY: number, waterTop: number, minZ: number, maxZ: number): void;
  setCurrent(cx: number, cy: number, cz: number, turbulence: number): void;
  addBody(x: number, y: number, z: number, radius: number, mass: number, buoyancy: number, restitution?: number, drag?: number): number;
  setBodyVel(id: number, vx: number, vy: number, vz: number): void;
  addChain(rootX: number, rootY: number, rootZ: number, segments: number, segLen: number, buoyancy: number, compliance?: number, radius?: number, growDir?: number): number;
  pinNode(id: number, x: number, y: number, z: number): void;
  addVortex(x: number, y: number, z: number, strength: number, radius: number): number;
  clearVortices(): void;
  solveFootIK(
    hipX: number, hipY: number, hipZ: number,
    targetX: number, targetY: number, targetZ: number,
    len1: number, len2: number,
    poleX: number, poleY: number, poleZ: number,
  ): Float32Array;
  floorAt(x: number, z: number): number;
  step(dt: number, substeps?: number): void;
  bodyCount(): number;
  nodeCount(): number;
  vortexCount(): number;
  bodyPositions(): Float32Array;
  bodyVelocities(): Float32Array;
  bodyRadii(): Float32Array;
  nodePositions(): Float32Array;
}

interface WasmExports {
  memory: WebAssembly.Memory;
  aqua_reset(): void;
  aqua_set_tank(minX: number, maxX: number, floorY: number, waterTop: number, minZ: number, maxZ: number): void;
  aqua_set_current(cx: number, cy: number, cz: number, turbulence: number): void;
  aqua_add_body(x: number, y: number, z: number, radius: number, mass: number, buoyancy: number, restitution: number, drag: number): number;
  aqua_set_body_vel(id: number, vx: number, vy: number, vz: number): void;
  aqua_add_chain(rootX: number, rootY: number, rootZ: number, segments: number, segLen: number, buoyancy: number, compliance: number, radius: number, growDir: number): number;
  aqua_pin_node(id: number, x: number, y: number, z: number): void;
  aqua_add_vortex(x: number, y: number, z: number, strength: number, radius: number): number;
  aqua_clear_vortices(): void;
  aqua_solve_foot_ik(
    hipX: number, hipY: number, hipZ: number,
    targetX: number, targetY: number, targetZ: number,
    len1: number, len2: number,
    poleX: number, poleY: number, poleZ: number,
  ): void;
  aqua_step(dt: number, substeps: number): void;
  aqua_floor_at(x: number, z: number): number;
  aqua_body_count(): number;
  aqua_node_count(): number;
  aqua_vortex_count(): number;
  aqua_body_pos_ptr(): number;
  aqua_body_vel_ptr(): number;
  aqua_body_radius_ptr(): number;
  aqua_node_pos_ptr(): number;
  aqua_ik_out_ptr(): number;
}

function wrapWasm(exp: WasmExports): AquaPhysicsWorld {
  exp.aqua_reset();
  const buf = exp.memory.buffer;
  const bodyPosView = new Float32Array(buf, exp.aqua_body_pos_ptr(), MAX_BODIES * 3);
  const bodyVelView = new Float32Array(buf, exp.aqua_body_vel_ptr(), MAX_BODIES * 3);
  const bodyRadView = new Float32Array(buf, exp.aqua_body_radius_ptr(), MAX_BODIES);
  const nodePosView = new Float32Array(buf, exp.aqua_node_pos_ptr(), MAX_NODES * 3);
  const ikOutView = new Float32Array(buf, exp.aqua_ik_out_ptr(), 6);

  return {
    backend: "wasm",
    reset: () => exp.aqua_reset(),
    setTank: (minX, maxX, floorY, waterTop, minZ, maxZ) => exp.aqua_set_tank(minX, maxX, floorY, waterTop, minZ, maxZ),
    setCurrent: (cx, cy, cz, turb) => exp.aqua_set_current(cx, cy, cz, turb),
    addBody: (x, y, z, r, mass, buoy, rest = 0.55, drag = 1.5) => exp.aqua_add_body(x, y, z, r, mass, buoy, rest, drag),
    setBodyVel: (id, vx, vy, vz) => exp.aqua_set_body_vel(id, vx, vy, vz),
    addChain: (rx, ry, rz, segs, segLen, buoy, comp = 0.0005, rad = 0.035, growDir = 1) =>
      exp.aqua_add_chain(rx, ry, rz, segs, segLen, buoy, comp, rad, growDir),
    pinNode: (id, x, y, z) => exp.aqua_pin_node(id, x, y, z),
    addVortex: (x, y, z, str, rad) => exp.aqua_add_vortex(x, y, z, str, rad),
    clearVortices: () => exp.aqua_clear_vortices(),
    solveFootIK: (hx, hy, hz, tx, ty, tz, l1, l2, px, py, pz) => {
      exp.aqua_solve_foot_ik(hx, hy, hz, tx, ty, tz, l1, l2, px, py, pz);
      return ikOutView;
    },
    floorAt: (x, z) => exp.aqua_floor_at(x, z),
    step: (dt, substeps = 4) => exp.aqua_step(dt, substeps),
    bodyCount: () => exp.aqua_body_count(),
    nodeCount: () => exp.aqua_node_count(),
    vortexCount: () => exp.aqua_vortex_count(),
    bodyPositions: () => bodyPosView,
    bodyVelocities: () => bodyVelView,
    bodyRadii: () => bodyRadView,
    nodePositions: () => nodePosView,
  };
}

/** C++20 WASM 코어 인스턴스 생성 (URL 또는 ArrayBuffer/Uint8Array 지원). 실패 시 TS 폴백으로 자동 전환. */
export async function createAquaPhysics(source: string | ArrayBuffer | Uint8Array = asset("/aqua/physics/aqua_physics.wasm")): Promise<AquaPhysicsWorld> {
  try {
    let bytes: ArrayBuffer;
    if (typeof source === "string") {
      const res = await fetch(source);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      bytes = await res.arrayBuffer();
    } else if (source instanceof Uint8Array) {
      bytes = source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength) as ArrayBuffer;
    } else {
      bytes = source;
    }
    const { instance } = await WebAssembly.instantiate(bytes, {});
    return wrapWasm(instance.exports as unknown as WasmExports);
  } catch (e) {
    const world = createTsAquaPhysics();
    world.fallbackReason = e instanceof Error ? e.message : String(e);
    return world;
  }
}

/** 순수 TypeScript 제로-GC SoA 폴백 (C++20 코어와 동일한 물리 수식) */
export function createTsAquaPhysics(): AquaPhysicsWorld {
  let minX = -3, maxX = 3, floorY = -1.6, waterTop = 1.6, minZ = -2.2, maxZ = 2.2;
  const gravity = -9.81, waterDensity = 1.0;
  let currentX = 0.35, currentY = 0, currentZ = 0.08, turbulence = 0.45, time = 0;

  let bCount = 0;
  const bPos = new Float32Array(MAX_BODIES * 3);
  const bVel = new Float32Array(MAX_BODIES * 3);
  const bRad = new Float32Array(MAX_BODIES);
  const bInvM = new Float32Array(MAX_BODIES);
  const bBuoy = new Float32Array(MAX_BODIES);
  const bRest = new Float32Array(MAX_BODIES);
  const bDrag = new Float32Array(MAX_BODIES);

  let nCount = 0;
  const nPos = new Float32Array(MAX_NODES * 3);
  const nPrev = new Float32Array(MAX_NODES * 3);
  const nVel = new Float32Array(MAX_NODES * 3);
  const nInvM = new Float32Array(MAX_NODES);
  const nRad = new Float32Array(MAX_NODES);
  const nBuoy = new Float32Array(MAX_NODES);

  let eCount = 0;
  const eA = new Int32Array(MAX_EDGES), eB = new Int32Array(MAX_EDGES);
  const eRest = new Float32Array(MAX_EDGES), eComp = new Float32Array(MAX_EDGES);

  let kCount = 0;
  const kA = new Int32Array(MAX_BENDS), kC = new Int32Array(MAX_BENDS);
  const kRest = new Float32Array(MAX_BENDS), kComp = new Float32Array(MAX_BENDS);

  let vCount = 0;
  const vPos = new Float32Array(MAX_VORTICES * 3);
  const vStr = new Float32Array(MAX_VORTICES);
  const vRad = new Float32Array(MAX_VORTICES);

  const hashHead = new Int32Array(HASH_SIZE);
  const hashNext = new Int32Array(MAX_BODIES);
  const ikOut = new Float32Array(6);
  const flowTmp = new Float32Array(3);

  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
  const floorAt = (x: number, z: number) =>
    floorY + 0.07 * Math.sin(x * 1.15 + 0.4) * Math.cos(z * 1.35) + 0.03 * Math.sin(x * 2.7 - z * 1.9);

  const hashCell = (cx: number, cy: number, cz: number) =>
    ((Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663) ^ Math.imul(cz, 83492791)) >>> 0) & (HASH_SIZE - 1);

  function sampleFlow(x: number, y: number, z: number) {
    let fx = currentX + turbulence * (0.45 * Math.sin(y * 1.4 + time * 1.3) + 0.30 * Math.cos(z * 1.7 - time * 0.9));
    let fy = currentY + turbulence * (0.28 * Math.sin(x * 1.2 + time * 1.1) * Math.cos(z * 1.1 + time * 0.7));
    let fz = currentZ + turbulence * (0.35 * Math.cos(x * 1.5 - time * 1.0) + 0.25 * Math.sin(y * 1.3 + time * 0.8));
    for (let i = 0; i < vCount; i++) {
      const dx = x - vPos[i * 3], dy = y - vPos[i * 3 + 1], dz = z - vPos[i * 3 + 2];
      const r = vRad[i], d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < r * r && d2 > 1e-6) {
        const d = Math.sqrt(d2), f = 1 - d / r, w = vStr[i] * f * f, invD = 1 / d;
        fx += (-dz * invD) * w - dx * invD * w * 0.18;
        fz += (dx * invD) * w - dz * invD * w * 0.18;
        fy += 0.22 * f * w - dy * invD * w * 0.12;
      }
    }
    flowTmp[0] = fx; flowTmp[1] = fy; flowTmp[2] = fz;
  }

  function stepRigid(h: number) {
    if (bCount <= 0) return;
    for (let i = 0; i < bCount; i++) {
      if (bInvM[i] <= 0) continue;
      let x = bPos[i * 3], y = bPos[i * 3 + 1], z = bPos[i * 3 + 2];
      let vx = bVel[i * 3], vy = bVel[i * 3 + 1], vz = bVel[i * 3 + 2];
      const r = bRad[i], sub = clamp((waterTop - (y - r)) / (2 * r), 0, 1);
      let ax = 0, ay = gravity * (1 - bBuoy[i] * sub * waterDensity), az = 0;
      if (sub > 0) {
        sampleFlow(x, y, z);
        const rvx = flowTmp[0] - vx, rvy = flowTmp[1] - vy, rvz = flowTmp[2] - vz;
        const k = bDrag[i] * sub * (1 + 0.35 * Math.sqrt(rvx * rvx + rvy * rvy + rvz * rvz));
        ax += rvx * k; ay += rvy * k; az += rvz * k;
      }
      const damp = 1 / (1 + (0.04 + 0.15 * sub) * h);
      vx = (vx + ax * h) * damp; vy = (vy + ay * h) * damp; vz = (vz + az * h) * damp;
      x += vx * h; y += vy * h; z += vz * h;
      bPos[i * 3] = x; bPos[i * 3 + 1] = y; bPos[i * 3 + 2] = z;
      bVel[i * 3] = vx; bVel[i * 3 + 1] = vy; bVel[i * 3 + 2] = vz;
    }

    let maxR = 0.12;
    for (let i = 0; i < bCount; i++) if (bRad[i] > maxR) maxR = bRad[i];
    const invCell = 1 / (maxR * 2.2);
    hashHead.fill(-1);
    for (let i = 0; i < bCount; i++) {
      const bucket = hashCell(Math.floor(bPos[i * 3] * invCell), Math.floor(bPos[i * 3 + 1] * invCell), Math.floor(bPos[i * 3 + 2] * invCell));
      hashNext[i] = hashHead[bucket]; hashHead[bucket] = i;
    }
    for (let i = 0; i < bCount; i++) {
      let xi = bPos[i * 3], yi = bPos[i * 3 + 1], zi = bPos[i * 3 + 2];
      const ri = bRad[i], wi = bInvM[i];
      const cx = Math.floor(xi * invCell), cy = Math.floor(yi * invCell), cz = Math.floor(zi * invCell);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (let oz = -1; oz <= 1; oz++) {
        for (let j = hashHead[hashCell(cx + ox, cy + oy, cz + oz)]; j !== -1; j = hashNext[j]) {
          if (j <= i) continue;
          const wj = bInvM[j], wSum = wi + wj; if (wSum <= 0) continue;
          const dx = bPos[j * 3] - xi, dy = bPos[j * 3 + 1] - yi, dz = bPos[j * 3 + 2] - zi;
          const minD = ri + bRad[j], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 >= minD * minD) continue;
          const d = Math.sqrt(d2);
          const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1, nz = d > 1e-6 ? dz / d : 0;
          const corr = (minD - d) / wSum;
          xi -= nx * corr * wi; yi -= ny * corr * wi; zi -= nz * corr * wi;
          bPos[i * 3] = xi; bPos[i * 3 + 1] = yi; bPos[i * 3 + 2] = zi;
          bPos[j * 3] += nx * corr * wj; bPos[j * 3 + 1] += ny * corr * wj; bPos[j * 3 + 2] += nz * corr * wj;
          const vn = (bVel[j * 3] - bVel[i * 3]) * nx + (bVel[j * 3 + 1] - bVel[i * 3 + 1]) * ny + (bVel[j * 3 + 2] - bVel[i * 3 + 2]) * nz;
          if (vn < 0) {
            const e = Math.min(bRest[i], bRest[j]), imp = -(1 + e) * vn / wSum;
            bVel[i * 3] -= nx * imp * wi; bVel[i * 3 + 1] -= ny * imp * wi; bVel[i * 3 + 2] -= nz * imp * wi;
            bVel[j * 3] += nx * imp * wj; bVel[j * 3 + 1] += ny * imp * wj; bVel[j * 3 + 2] += nz * imp * wj;
          }
        }
      }
    }

    for (let i = 0; i < bCount; i++) {
      if (bInvM[i] <= 0) continue;
      const r = bRad[i], e = bRest[i];
      let x = bPos[i * 3], y = bPos[i * 3 + 1], z = bPos[i * 3 + 2];
      let vx = bVel[i * 3], vy = bVel[i * 3 + 1], vz = bVel[i * 3 + 2];
      if (x - r < minX) { x = minX + r; if (vx < 0) vx = -vx * e; }
      else if (x + r > maxX) { x = maxX - r; if (vx > 0) vx = -vx * e; }
      if (z - r < minZ) { z = minZ + r; if (vz < 0) vz = -vz * e; }
      else if (z + r > maxZ) { z = maxZ - r; if (vz > 0) vz = -vz * e; }
      const fy = floorAt(x, z) + r;
      if (y < fy) { y = fy; if (vy < 0) vy = -vy * e * 0.65; vx *= 0.92; vz *= 0.92; }
      const ceilY = waterTop + 1.2 - r;
      if (y > ceilY) { y = ceilY; if (vy > 0) vy = -vy * e; }
      bPos[i * 3] = x; bPos[i * 3 + 1] = y; bPos[i * 3 + 2] = z;
      bVel[i * 3] = vx; bVel[i * 3 + 1] = vy; bVel[i * 3 + 2] = vz;
    }
  }

  function stepXPBD(h: number) {
    if (nCount <= 0) return;
    for (let i = 0; i < nCount; i++) {
      const x = nPos[i * 3], y = nPos[i * 3 + 1], z = nPos[i * 3 + 2];
      nPrev[i * 3] = x; nPrev[i * 3 + 1] = y; nPrev[i * 3 + 2] = z;
      if (nInvM[i] <= 0) continue;
      let vx = nVel[i * 3], vy = nVel[i * 3 + 1], vz = nVel[i * 3 + 2];
      const sub = y < waterTop ? 1 : 0;
      let ax = 0, ay = gravity * (1 - nBuoy[i] * sub * waterDensity), az = 0;
      if (sub > 0) {
        sampleFlow(x, y, z);
        ax += (flowTmp[0] - vx) * 3.2; ay += (flowTmp[1] - vy) * 3.2; az += (flowTmp[2] - vz) * 3.2;
      }
      vx = (vx + ax * h) * 0.992; vy = (vy + ay * h) * 0.992; vz = (vz + az * h) * 0.992;
      nPos[i * 3] = x + vx * h; nPos[i * 3 + 1] = y + vy * h; nPos[i * 3 + 2] = z + vz * h;
    }
    const invH2 = 1 / (h * h);
    const solvePairs = (count: number, idxA: Int32Array, idxB: Int32Array, rest: Float32Array, comp: Float32Array) => {
      for (let i = 0; i < count; i++) {
        const a = idxA[i], b = idxB[i], wa = nInvM[a], wb = nInvM[b], wSum = wa + wb;
        if (wSum <= 0) continue;
        const dx = nPos[b * 3] - nPos[a * 3], dy = nPos[b * 3 + 1] - nPos[a * 3 + 1], dz = nPos[b * 3 + 2] - nPos[a * 3 + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len < 1e-6) continue;
        const lambda = -(len - rest[i]) / (wSum + comp[i] * invH2);
        const px = (dx / len) * lambda, py = (dy / len) * lambda, pz = (dz / len) * lambda;
        nPos[a * 3] -= px * wa; nPos[a * 3 + 1] -= py * wa; nPos[a * 3 + 2] -= pz * wa;
        nPos[b * 3] += px * wb; nPos[b * 3 + 1] += py * wb; nPos[b * 3 + 2] += pz * wb;
      }
    };
    solvePairs(eCount, eA, eB, eRest, eComp);
    solvePairs(kCount, kA, kC, kRest, kComp);
    const invH = 1 / h;
    for (let i = 0; i < nCount; i++) {
      if (nInvM[i] <= 0) continue;
      const r = nRad[i];
      const x = clamp(nPos[i * 3], minX + r, maxX - r);
      const z = clamp(nPos[i * 3 + 2], minZ + r, maxZ - r);
      const y = Math.max(floorAt(x, z) + r, nPos[i * 3 + 1]);
      nPos[i * 3] = x; nPos[i * 3 + 1] = y; nPos[i * 3 + 2] = z;
      nVel[i * 3] = (x - nPrev[i * 3]) * invH; nVel[i * 3 + 1] = (y - nPrev[i * 3 + 1]) * invH; nVel[i * 3 + 2] = (z - nPrev[i * 3 + 2]) * invH;
    }
  }

  return {
    backend: "ts",
    reset() { minX = -3; maxX = 3; floorY = -1.6; waterTop = 1.6; minZ = -2.2; maxZ = 2.2; currentX = 0.35; currentY = 0; currentZ = 0.08; turbulence = 0.45; time = 0; bCount = nCount = eCount = kCount = vCount = 0; ikOut.fill(0); },
    setTank(a, b, c, d, e, f) { minX = a; maxX = b; floorY = c; waterTop = d; minZ = e; maxZ = f; },
    setCurrent(cx, cy, cz, t) { currentX = cx; currentY = cy; currentZ = cz; turbulence = t; },
    addBody(x, y, z, r, mass, buoy, rest = 0.55, drag = 1.5) {
      if (bCount >= MAX_BODIES) return -1;
      const id = bCount++;
      bPos[id * 3] = x; bPos[id * 3 + 1] = y; bPos[id * 3 + 2] = z;
      bVel[id * 3] = bVel[id * 3 + 1] = bVel[id * 3 + 2] = 0;
      bRad[id] = Math.max(0.01, r); bInvM[id] = mass > 0 ? 1 / mass : 0;
      bBuoy[id] = buoy; bRest[id] = clamp(rest, 0, 0.98); bDrag[id] = Math.max(0, drag);
      return id;
    },
    setBodyVel(id, vx, vy, vz) { if (id >= 0 && id < bCount) { bVel[id * 3] = vx; bVel[id * 3 + 1] = vy; bVel[id * 3 + 2] = vz; } },
    addChain(rx, ry, rz, segs, segLen, buoy, comp = 0.0005, rad = 0.035, growDir = 1) {
      if (segs < 1 || nCount + segs + 1 > MAX_NODES) return -1;
      const dy = growDir >= 0 ? segLen : -segLen, first = nCount;
      for (let i = 0; i <= segs; i++) {
        const id = nCount++;
        nPos[id * 3] = nPrev[id * 3] = rx; nPos[id * 3 + 1] = nPrev[id * 3 + 1] = ry + dy * i; nPos[id * 3 + 2] = nPrev[id * 3 + 2] = rz;
        nVel[id * 3] = nVel[id * 3 + 1] = nVel[id * 3 + 2] = 0;
        nInvM[id] = i === 0 ? 0 : 1 / (0.18 + 0.04 * (segs - i));
        nRad[id] = Math.max(0.005, rad); nBuoy[id] = buoy;
        if (i >= 1 && eCount < MAX_EDGES) { eA[eCount] = id - 1; eB[eCount] = id; eRest[eCount] = segLen; eComp[eCount] = Math.max(0, comp); eCount++; }
        if (i >= 2 && kCount < MAX_BENDS) { kA[kCount] = id - 2; kC[kCount] = id; kRest[kCount] = segLen * 2; kComp[kCount] = Math.max(0, comp) + 0.008; kCount++; }
      }
      return first;
    },
    pinNode(id, x, y, z) {
      if (id < 0 || id >= nCount) return;
      nInvM[id] = 0; nPos[id * 3] = nPrev[id * 3] = x; nPos[id * 3 + 1] = nPrev[id * 3 + 1] = y; nPos[id * 3 + 2] = nPrev[id * 3 + 2] = z;
      nVel[id * 3] = nVel[id * 3 + 1] = nVel[id * 3 + 2] = 0;
    },
    addVortex(x, y, z, str, rad) {
      if (vCount >= MAX_VORTICES) return -1;
      const id = vCount++;
      vPos[id * 3] = x; vPos[id * 3 + 1] = y; vPos[id * 3 + 2] = z;
      vStr[id] = str; vRad[id] = Math.max(0.1, rad);
      return id;
    },
    clearVortices() { vCount = 0; },
    solveFootIK(hx, hy, hz, tx, ty, tz, l1, l2, px, py, pz) {
      const fy0 = Math.max(ty, floorAt(tx, tz));
      const dx = tx - hx, dy = fy0 - hy, dz = tz - hz, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const clamped = clamp(dist, Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001);
      const dirX = dist > 1e-5 ? dx / dist : 0, dirY = dist > 1e-5 ? dy / dist : -1, dirZ = dist > 1e-5 ? dz / dist : 0;
      const fx = hx + dirX * clamped, fy = hy + dirY * clamped, fz = hz + dirZ * clamped;
      const cosA = clamp((l1 * l1 + clamped * clamped - l2 * l2) / (2 * l1 * clamped), -1, 1);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const pDot = px * dirX + py * dirY + pz * dirZ;
      let bx = px - dirX * pDot, by = py - dirY * pDot, bz = pz - dirZ * pDot;
      const bLen = Math.sqrt(bx * bx + by * by + bz * bz);
      if (bLen > 1e-5) { bx /= bLen; by /= bLen; bz /= bLen; } else { bx = 1; by = 0; bz = 0; }
      ikOut[0] = hx + dirX * l1 * cosA + bx * l1 * sinA;
      ikOut[1] = hy + dirY * l1 * cosA + by * l1 * sinA;
      ikOut[2] = hz + dirZ * l1 * cosA + bz * l1 * sinA;
      ikOut[3] = fx; ikOut[4] = fy; ikOut[5] = fz;
      return ikOut;
    },
    floorAt,
    step(dt, substeps = 4) {
      if (dt <= 0) return;
      const d = Math.min(dt, 0.05), s = Math.max(1, Math.min(16, substeps | 0)), h = d / s;
      for (let i = 0; i < s; i++) { time += h; stepRigid(h); stepXPBD(h); }
    },
    bodyCount: () => bCount,
    nodeCount: () => nCount,
    vortexCount: () => vCount,
    bodyPositions: () => bPos,
    bodyVelocities: () => bVel,
    bodyRadii: () => bRad,
    nodePositions: () => nPos,
  };
}
