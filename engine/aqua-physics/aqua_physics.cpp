#include "aqua_physics.hpp"

#ifdef __wasm__
#define AQUA_EXPORT(name) __attribute__((export_name(name)))
extern "C" void* memset(void* dst, int val, unsigned long n) {
  auto* p = static_cast<unsigned char*>(dst);
  unsigned char b = static_cast<unsigned char>(val);
  for (unsigned long i = 0; i < n; ++i) p[i] = b;
  return dst;
}
extern "C" void* memcpy(void* dst, const void* src, unsigned long n) {
  auto* d = static_cast<unsigned char*>(dst);
  auto* s = static_cast<const unsigned char*>(src);
  for (unsigned long i = 0; i < n; ++i) d[i] = s[i];
  return dst;
}
#else
#define AQUA_EXPORT(name)
#endif

namespace aqua {

namespace {

constexpr float PI = 3.14159265358979323846f;
constexpr float TWO_PI = 6.28318530717958647692f;

inline float clampf(float v, float lo, float hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

inline float sqrtf_safe(float x) {
  return x > 0.0f ? __builtin_sqrtf(x) : 0.0f;
}

// Accurate minimax polynomial sin/cos in [-pi, pi], zero libm dependency for freestanding WASM
inline float wrapPi(float x) {
  int32_t k = static_cast<int32_t>(x * (1.0f / TWO_PI) + (x >= 0.0f ? 0.5f : -0.5f));
  return x - static_cast<float>(k) * TWO_PI;
}

inline float fastSin(float x) {
  x = wrapPi(x);
  // Fold to [-pi/2, pi/2]
  if (x > 1.57079632679f) x = PI - x;
  else if (x < -1.57079632679f) x = -PI - x;
  float x2 = x * x;
  return x * (1.0f - x2 * (0.16666667f - x2 * (0.0083333310f - x2 * 0.0001984127f)));
}

inline float fastCos(float x) {
  return fastSin(x + 1.57079632679f);
}

inline int32_t cellCoord(float v, float invCell) {
  float s = v * invCell;
  int32_t i = static_cast<int32_t>(s);
  return (s < 0.0f && static_cast<float>(i) != s) ? (i - 1) : i;
}

inline int32_t hashCell(int32_t cx, int32_t cy, int32_t cz) {
  uint32_t h = static_cast<uint32_t>(cx * 73856093) ^
               static_cast<uint32_t>(cy * 19349663) ^
               static_cast<uint32_t>(cz * 83492791);
  return static_cast<int32_t>(h & static_cast<uint32_t>(HASH_SIZE - 1));
}

} // namespace

void World::reset() {
  tank = TankBounds{};
  time = 0.0f;
  bodyCount = 0;
  nodeCount = 0;
  edgeCount = 0;
  bendCount = 0;
  vortexCount = 0;
  for (int32_t i = 0; i < 6; ++i) ikOut[i] = 0.0f;
}

// Gentle natural sand-ripple floor heightmap inside the tank
float World::floorAt(float x, float z) const {
  return tank.floorY + 0.07f * fastSin(x * 1.15f + 0.4f) * fastCos(z * 1.35f) + 0.03f * fastSin(x * 2.7f - z * 1.9f);
}

void World::sampleFlow(float x, float y, float z, float& fx, float& fy, float& fz) const {
  // Base horizontal circulation + layered curl-like wave turbulence
  float t = time;
  float turb = tank.turbulence;
  fx = tank.currentX + turb * (0.45f * fastSin(y * 1.4f + t * 1.3f) + 0.30f * fastCos(z * 1.7f - t * 0.9f));
  fy = tank.currentY + turb * (0.28f * fastSin(x * 1.2f + t * 1.1f) * fastCos(z * 1.1f + t * 0.7f));
  fz = tank.currentZ + turb * (0.35f * fastCos(x * 1.5f - t * 1.0f) + 0.25f * fastSin(y * 1.3f + t * 0.8f));

  // Add dynamic 3D vortices (swirling tangential + mild inward suction)
  for (int32_t i = 0; i < vortexCount; ++i) {
    float vx = vortexPos[i * 3 + 0];
    float vy = vortexPos[i * 3 + 1];
    float vz = vortexPos[i * 3 + 2];
    float dx = x - vx;
    float dy = y - vy;
    float dz = z - vz;
    float r = vortexRadius[i];
    float d2 = dx * dx + dy * dy + dz * dz;
    float r2 = r * r;
    if (d2 < r2 && d2 > 1e-6f) {
      float d = sqrtf_safe(d2);
      float falloff = 1.0f - d / r;
      float w = vortexStrength[i] * falloff * falloff;
      // Tangential swirl around Y axis + gentle upward/inward pull
      float invD = 1.0f / d;
      fx += (-dz * invD) * w - dx * invD * w * 0.18f;
      fz += (dx * invD) * w - dz * invD * w * 0.18f;
      fy += (0.22f * falloff) * w - dy * invD * w * 0.12f;
    }
  }
}

int32_t World::addBody(float x, float y, float z, float radius, float mass, float buoyancy, float restitution, float drag) {
  if (bodyCount >= MAX_BODIES) return -1;
  int32_t id = bodyCount++;
  bodyPos[id * 3 + 0] = x;
  bodyPos[id * 3 + 1] = y;
  bodyPos[id * 3 + 2] = z;
  bodyVel[id * 3 + 0] = 0.0f;
  bodyVel[id * 3 + 1] = 0.0f;
  bodyVel[id * 3 + 2] = 0.0f;
  bodyRadius[id] = radius > 0.01f ? radius : 0.01f;
  bodyInvMass[id] = mass > 0.0f ? (1.0f / mass) : 0.0f;
  bodyBuoyancy[id] = buoyancy;
  bodyRestitution[id] = clampf(restitution, 0.0f, 0.98f);
  bodyDrag[id] = drag >= 0.0f ? drag : 1.5f;
  return id;
}

int32_t World::addNode(float x, float y, float z, float radius, float invMass, float buoyancy) {
  if (nodeCount >= MAX_NODES) return -1;
  int32_t id = nodeCount++;
  nodePos[id * 3 + 0] = x;
  nodePos[id * 3 + 1] = y;
  nodePos[id * 3 + 2] = z;
  nodePrev[id * 3 + 0] = x;
  nodePrev[id * 3 + 1] = y;
  nodePrev[id * 3 + 2] = z;
  nodeVel[id * 3 + 0] = 0.0f;
  nodeVel[id * 3 + 1] = 0.0f;
  nodeVel[id * 3 + 2] = 0.0f;
  nodeInvMass[id] = invMass;
  nodeRadius[id] = radius > 0.005f ? radius : 0.005f;
  nodeBuoyancy[id] = buoyancy;
  return id;
}

int32_t World::addEdge(int32_t a, int32_t b, float restLen, float compliance) {
  if (edgeCount >= MAX_EDGES || a < 0 || b < 0 || a >= nodeCount || b >= nodeCount) return -1;
  int32_t id = edgeCount++;
  edgeA[id] = a;
  edgeB[id] = b;
  edgeRest[id] = restLen;
  edgeCompliance[id] = compliance >= 0.0f ? compliance : 0.0f;
  return id;
}

int32_t World::addBend(int32_t a, int32_t c, float restLen, float compliance) {
  if (bendCount >= MAX_BENDS || a < 0 || c < 0 || a >= nodeCount || c >= nodeCount) return -1;
  int32_t id = bendCount++;
  bendA[id] = a;
  bendC[id] = c;
  bendRest[id] = restLen;
  bendCompliance[id] = compliance >= 0.0f ? compliance : 0.002f;
  return id;
}

int32_t World::addChain(float rootX, float rootY, float rootZ, int32_t segments, float segLen, float buoyancy, float compliance, float radius, int32_t growDir) {
  if (segments < 1 || nodeCount + segments + 1 > MAX_NODES) return -1;
  float dy = growDir >= 0 ? segLen : -segLen;
  int32_t first = addNode(rootX, rootY, rootZ, radius, 0.0f, buoyancy); // pinned root
  if (first < 0) return -1;
  int32_t prev = first;
  for (int32_t i = 1; i <= segments; ++i) {
    float invM = 1.0f / (0.18f + 0.04f * static_cast<float>(segments - i));
    int32_t cur = addNode(rootX, rootY + dy * static_cast<float>(i), rootZ, radius, invM, buoyancy);
    addEdge(prev, cur, segLen, compliance);
    if (i >= 2) {
      addBend(cur - 2, cur, segLen * 2.0f, compliance + 0.008f);
    }
    prev = cur;
  }
  return first;
}

void World::pinNode(int32_t id, float x, float y, float z) {
  if (id < 0 || id >= nodeCount) return;
  nodeInvMass[id] = 0.0f;
  nodePos[id * 3 + 0] = x;
  nodePos[id * 3 + 1] = y;
  nodePos[id * 3 + 2] = z;
  nodePrev[id * 3 + 0] = x;
  nodePrev[id * 3 + 1] = y;
  nodePrev[id * 3 + 2] = z;
  nodeVel[id * 3 + 0] = 0.0f;
  nodeVel[id * 3 + 1] = 0.0f;
  nodeVel[id * 3 + 2] = 0.0f;
}

int32_t World::addVortex(float x, float y, float z, float strength, float radius) {
  if (vortexCount >= MAX_VORTICES) return -1;
  int32_t id = vortexCount++;
  vortexPos[id * 3 + 0] = x;
  vortexPos[id * 3 + 1] = y;
  vortexPos[id * 3 + 2] = z;
  vortexStrength[id] = strength;
  vortexRadius[id] = radius > 0.1f ? radius : 0.1f;
  return id;
}

void World::clearVortices() {
  vortexCount = 0;
}

// Analytic 2-bone foot IK solver with ground height clamping
void World::solveFootIK(
    float hipX, float hipY, float hipZ,
    float targetX, float targetY, float targetZ,
    float len1, float len2,
    float poleX, float poleY, float poleZ) {
  // Snap foot target so it never penetrates below sand floor
  float groundY = floorAt(targetX, targetZ);
  float fx = targetX;
  float fy = targetY < groundY ? groundY : targetY;
  float fz = targetZ;

  float dx = fx - hipX;
  float dy = fy - hipY;
  float dz = fz - hipZ;
  float dist = sqrtf_safe(dx * dx + dy * dy + dz * dz);

  float minReach = (len1 > len2 ? len1 - len2 : len2 - len1) + 0.001f;
  float maxReach = (len1 + len2) - 0.001f;
  float clamped = clampf(dist, minReach, maxReach);

  float dirX = 0.0f, dirY = -1.0f, dirZ = 0.0f;
  if (dist > 1e-5f) {
    float invD = 1.0f / dist;
    dirX = dx * invD;
    dirY = dy * invD;
    dirZ = dz * invD;
  }

  // Clamp foot to reachable sphere
  fx = hipX + dirX * clamped;
  fy = hipY + dirY * clamped;
  fz = hipZ + dirZ * clamped;

  // Law of cosines for shoulder/hip angle
  float cosA = clampf((len1 * len1 + clamped * clamped - len2 * len2) / (2.0f * len1 * clamped), -1.0f, 1.0f);
  float sinA = sqrtf_safe(1.0f - cosA * cosA);

  // Orthogonalize pole vector against hip->foot direction
  float pDot = poleX * dirX + poleY * dirY + poleZ * dirZ;
  float bx = poleX - dirX * pDot;
  float by = poleY - dirY * pDot;
  float bz = poleZ - dirZ * pDot;
  float bLen = sqrtf_safe(bx * bx + by * by + bz * bz);
  if (bLen > 1e-5f) {
    float invB = 1.0f / bLen;
    bx *= invB;
    by *= invB;
    bz *= invB;
  } else {
    bx = 1.0f; by = 0.0f; bz = 0.0f;
  }

  float along = len1 * cosA;
  float bend = len1 * sinA;
  ikOut[0] = hipX + dirX * along + bx * bend;
  ikOut[1] = hipY + dirY * along + by * bend;
  ikOut[2] = hipZ + dirZ * along + bz * bend;
  ikOut[3] = fx;
  ikOut[4] = fy;
  ikOut[5] = fz;
}

void World::stepRigid(float h) {
  if (bodyCount <= 0) return;

  // 1. Hydrodynamic integration (gravity + buoyancy + relative-flow drag)
  for (int32_t i = 0; i < bodyCount; ++i) {
    if (bodyInvMass[i] <= 0.0f) continue;
    float x = bodyPos[i * 3 + 0];
    float y = bodyPos[i * 3 + 1];
    float z = bodyPos[i * 3 + 2];
    float vx = bodyVel[i * 3 + 0];
    float vy = bodyVel[i * 3 + 1];
    float vz = bodyVel[i * 3 + 2];
    float r = bodyRadius[i];

    // Smooth submergence fraction [0..1] across waterTop
    float sub = clampf((tank.waterTop - (y - r)) / (2.0f * r), 0.0f, 1.0f);
    // Net vertical acceleration: gravity + Archimedes buoyancy
    float ay = tank.gravity * (1.0f - bodyBuoyancy[i] * sub * tank.waterDensity);
    float ax = 0.0f;
    float az = 0.0f;

    if (sub > 0.0f) {
      float fx, fy, fz;
      sampleFlow(x, y, z, fx, fy, fz);
      float rvx = fx - vx;
      float rvy = fy - vy;
      float rvz = fz - vz;
      float relSpd = sqrtf_safe(rvx * rvx + rvy * rvy + rvz * rvz);
      // Linear + quadratic hydrodynamic drag pulling velocity toward water flow
      float k = bodyDrag[i] * sub * (1.0f + 0.35f * relSpd);
      ax += rvx * k;
      ay += rvy * k;
      az += rvz * k;
    }

    vx += ax * h;
    vy += ay * h;
    vz += az * h;

    // Gentle air/water damping stability cap
    float damp = 1.0f / (1.0f + (0.04f + 0.15f * sub) * h);
    vx *= damp;
    vy *= damp;
    vz *= damp;

    x += vx * h;
    y += vy * h;
    z += vz * h;

    bodyPos[i * 3 + 0] = x;
    bodyPos[i * 3 + 1] = y;
    bodyPos[i * 3 + 2] = z;
    bodyVel[i * 3 + 0] = vx;
    bodyVel[i * 3 + 1] = vy;
    bodyVel[i * 3 + 2] = vz;
  }

  // 2. O(N) Spatial Hash Grid for rigid-rigid sphere collision
  float maxR = 0.12f;
  for (int32_t i = 0; i < bodyCount; ++i) {
    if (bodyRadius[i] > maxR) maxR = bodyRadius[i];
  }
  float cellSize = maxR * 2.2f;
  float invCell = 1.0f / cellSize;

  for (int32_t hIdx = 0; hIdx < HASH_SIZE; ++hIdx) hashHead[hIdx] = -1;
  for (int32_t i = 0; i < bodyCount; ++i) {
    int32_t cx = cellCoord(bodyPos[i * 3 + 0], invCell);
    int32_t cy = cellCoord(bodyPos[i * 3 + 1], invCell);
    int32_t cz = cellCoord(bodyPos[i * 3 + 2], invCell);
    int32_t bucket = hashCell(cx, cy, cz);
    hashNext[i] = hashHead[bucket];
    hashHead[bucket] = i;
  }

  for (int32_t i = 0; i < bodyCount; ++i) {
    float xi = bodyPos[i * 3 + 0];
    float yi = bodyPos[i * 3 + 1];
    float zi = bodyPos[i * 3 + 2];
    float ri = bodyRadius[i];
    float wi = bodyInvMass[i];
    int32_t cx = cellCoord(xi, invCell);
    int32_t cy = cellCoord(yi, invCell);
    int32_t cz = cellCoord(zi, invCell);

    for (int32_t ox = -1; ox <= 1; ++ox) {
      for (int32_t oy = -1; oy <= 1; ++oy) {
        for (int32_t oz = -1; oz <= 1; ++oz) {
          int32_t bucket = hashCell(cx + ox, cy + oy, cz + oz);
          for (int32_t j = hashHead[bucket]; j != -1; j = hashNext[j]) {
            if (j <= i) continue;
            float wj = bodyInvMass[j];
            float wSum = wi + wj;
            if (wSum <= 0.0f) continue;

            float dx = bodyPos[j * 3 + 0] - xi;
            float dy = bodyPos[j * 3 + 1] - yi;
            float dz = bodyPos[j * 3 + 2] - zi;
            float minD = ri + bodyRadius[j];
            float d2 = dx * dx + dy * dy + dz * dz;
            if (d2 >= minD * minD) continue;

            float d = sqrtf_safe(d2);
            float nx = 0.0f, ny = 1.0f, nz = 0.0f;
            if (d > 1e-6f) {
              float invD = 1.0f / d;
              nx = dx * invD;
              ny = dy * invD;
              nz = dz * invD;
            }
            float pen = minD - d;
            float corr = pen / wSum;
            xi -= nx * corr * wi;
            yi -= ny * corr * wi;
            zi -= nz * corr * wi;
            bodyPos[i * 3 + 0] = xi;
            bodyPos[i * 3 + 1] = yi;
            bodyPos[i * 3 + 2] = zi;
            bodyPos[j * 3 + 0] += nx * corr * wj;
            bodyPos[j * 3 + 1] += ny * corr * wj;
            bodyPos[j * 3 + 2] += nz * corr * wj;

            float rvx = bodyVel[j * 3 + 0] - bodyVel[i * 3 + 0];
            float rvy = bodyVel[j * 3 + 1] - bodyVel[i * 3 + 1];
            float rvz = bodyVel[j * 3 + 2] - bodyVel[i * 3 + 2];
            float vn = rvx * nx + rvy * ny + rvz * nz;
            if (vn < 0.0f) {
              float e = bodyRestitution[i] < bodyRestitution[j] ? bodyRestitution[i] : bodyRestitution[j];
              float imp = -(1.0f + e) * vn / wSum;
              bodyVel[i * 3 + 0] -= nx * imp * wi;
              bodyVel[i * 3 + 1] -= ny * imp * wi;
              bodyVel[i * 3 + 2] -= nz * imp * wi;
              bodyVel[j * 3 + 0] += nx * imp * wj;
              bodyVel[j * 3 + 1] += ny * imp * wj;
              bodyVel[j * 3 + 2] += nz * imp * wj;
            }
          }
        }
      }
    }
  }

  // 3. Tank glass walls + sand heightmap floor collision
  for (int32_t i = 0; i < bodyCount; ++i) {
    if (bodyInvMass[i] <= 0.0f) continue;
    float r = bodyRadius[i];
    float e = bodyRestitution[i];
    float x = bodyPos[i * 3 + 0];
    float y = bodyPos[i * 3 + 1];
    float z = bodyPos[i * 3 + 2];
    float vx = bodyVel[i * 3 + 0];
    float vy = bodyVel[i * 3 + 1];
    float vz = bodyVel[i * 3 + 2];

    if (x - r < tank.minX) { x = tank.minX + r; if (vx < 0.0f) vx = -vx * e; }
    else if (x + r > tank.maxX) { x = tank.maxX - r; if (vx > 0.0f) vx = -vx * e; }

    if (z - r < tank.minZ) { z = tank.minZ + r; if (vz < 0.0f) vz = -vz * e; }
    else if (z + r > tank.maxZ) { z = tank.maxZ - r; if (vz > 0.0f) vz = -vz * e; }

    float fy = floorAt(x, z) + r;
    if (y < fy) {
      y = fy;
      if (vy < 0.0f) vy = -vy * e * 0.65f;
      // Sand friction
      vx *= 0.92f;
      vz *= 0.92f;
    }
    float ceilY = tank.waterTop + 1.2f - r;
    if (y > ceilY) {
      y = ceilY;
      if (vy > 0.0f) vy = -vy * e;
    }

    bodyPos[i * 3 + 0] = x;
    bodyPos[i * 3 + 1] = y;
    bodyPos[i * 3 + 2] = z;
    bodyVel[i * 3 + 0] = vx;
    bodyVel[i * 3 + 1] = vy;
    bodyVel[i * 3 + 2] = vz;
  }
}

void World::stepXPBD(float h) {
  if (nodeCount <= 0) return;

  // 1. Predict node positions with hydrodynamics
  for (int32_t i = 0; i < nodeCount; ++i) {
    float x = nodePos[i * 3 + 0];
    float y = nodePos[i * 3 + 1];
    float z = nodePos[i * 3 + 2];
    nodePrev[i * 3 + 0] = x;
    nodePrev[i * 3 + 1] = y;
    nodePrev[i * 3 + 2] = z;
    if (nodeInvMass[i] <= 0.0f) continue;

    float vx = nodeVel[i * 3 + 0];
    float vy = nodeVel[i * 3 + 1];
    float vz = nodeVel[i * 3 + 2];

    float sub = y < tank.waterTop ? 1.0f : 0.0f;
    float ay = tank.gravity * (1.0f - nodeBuoyancy[i] * sub * tank.waterDensity);
    float ax = 0.0f, az = 0.0f;

    if (sub > 0.0f) {
      float fx, fy, fz;
      sampleFlow(x, y, z, fx, fy, fz);
      float k = 3.2f;
      ax += (fx - vx) * k;
      ay += (fy - vy) * k;
      az += (fz - vz) * k;
    }

    vx = (vx + ax * h) * 0.992f;
    vy = (vy + ay * h) * 0.992f;
    vz = (vz + az * h) * 0.992f;

    nodePos[i * 3 + 0] = x + vx * h;
    nodePos[i * 3 + 1] = y + vy * h;
    nodePos[i * 3 + 2] = z + vz * h;
  }

  float invH2 = 1.0f / (h * h);

  // 2. Solve XPBD distance constraints (stretch)
  for (int32_t e = 0; e < edgeCount; ++e) {
    int32_t a = edgeA[e];
    int32_t b = edgeB[e];
    float wa = nodeInvMass[a];
    float wb = nodeInvMass[b];
    float wSum = wa + wb;
    if (wSum <= 0.0f) continue;

    float dx = nodePos[b * 3 + 0] - nodePos[a * 3 + 0];
    float dy = nodePos[b * 3 + 1] - nodePos[a * 3 + 1];
    float dz = nodePos[b * 3 + 2] - nodePos[a * 3 + 2];
    float len = sqrtf_safe(dx * dx + dy * dy + dz * dz);
    if (len < 1e-6f) continue;

    float C = len - edgeRest[e];
    float alpha = edgeCompliance[e] * invH2;
    float lambda = -C / (wSum + alpha);
    float invL = 1.0f / len;
    float px = dx * invL * lambda;
    float py = dy * invL * lambda;
    float pz = dz * invL * lambda;

    nodePos[a * 3 + 0] -= px * wa;
    nodePos[a * 3 + 1] -= py * wa;
    nodePos[a * 3 + 2] -= pz * wa;
    nodePos[b * 3 + 0] += px * wb;
    nodePos[b * 3 + 1] += py * wb;
    nodePos[b * 3 + 2] += pz * wb;
  }

  // 3. Solve XPBD bending constraints (soft 2-hop curvature resistance)
  for (int32_t k = 0; k < bendCount; ++k) {
    int32_t a = bendA[k];
    int32_t c = bendC[k];
    float wa = nodeInvMass[a];
    float wc = nodeInvMass[c];
    float wSum = wa + wc;
    if (wSum <= 0.0f) continue;

    float dx = nodePos[c * 3 + 0] - nodePos[a * 3 + 0];
    float dy = nodePos[c * 3 + 1] - nodePos[a * 3 + 1];
    float dz = nodePos[c * 3 + 2] - nodePos[a * 3 + 2];
    float len = sqrtf_safe(dx * dx + dy * dy + dz * dz);
    if (len < 1e-6f) continue;

    float C = len - bendRest[k];
    float alpha = bendCompliance[k] * invH2;
    float lambda = -C / (wSum + alpha);
    float invL = 1.0f / len;
    float px = dx * invL * lambda;
    float py = dy * invL * lambda;
    float pz = dz * invL * lambda;

    nodePos[a * 3 + 0] -= px * wa;
    nodePos[a * 3 + 1] -= py * wa;
    nodePos[a * 3 + 2] -= pz * wa;
    nodePos[c * 3 + 0] += px * wc;
    nodePos[c * 3 + 1] += py * wc;
    nodePos[c * 3 + 2] += pz * wc;
  }

  // 4. Floor/wall bounds + velocity derivation
  float invH = 1.0f / h;
  for (int32_t i = 0; i < nodeCount; ++i) {
    if (nodeInvMass[i] <= 0.0f) continue;
    float r = nodeRadius[i];
    float x = clampf(nodePos[i * 3 + 0], tank.minX + r, tank.maxX - r);
    float z = clampf(nodePos[i * 3 + 2], tank.minZ + r, tank.maxZ - r);
    float minY = floorAt(x, z) + r;
    float y = nodePos[i * 3 + 1] < minY ? minY : nodePos[i * 3 + 1];
    nodePos[i * 3 + 0] = x;
    nodePos[i * 3 + 1] = y;
    nodePos[i * 3 + 2] = z;

    nodeVel[i * 3 + 0] = (x - nodePrev[i * 3 + 0]) * invH;
    nodeVel[i * 3 + 1] = (y - nodePrev[i * 3 + 1]) * invH;
    nodeVel[i * 3 + 2] = (z - nodePrev[i * 3 + 2]) * invH;
  }
}

void World::step(float dt, int32_t substeps) {
  if (dt <= 0.0f) return;
  if (dt > 0.05f) dt = 0.05f;
  if (substeps < 1) substeps = 1;
  if (substeps > 16) substeps = 16;
  float h = dt / static_cast<float>(substeps);
  for (int32_t s = 0; s < substeps; ++s) {
    time += h;
    stepRigid(h);
    stepXPBD(h);
  }
}

} // namespace aqua

// ==================== Flat C ABI for Zero-Copy WASM ====================
static aqua::World gWorld;

extern "C" {

AQUA_EXPORT("aqua_reset")
void aqua_reset() { gWorld.reset(); }

AQUA_EXPORT("aqua_set_tank")
void aqua_set_tank(float minX, float maxX, float floorY, float waterTop, float minZ, float maxZ) {
  gWorld.tank.minX = minX;
  gWorld.tank.maxX = maxX;
  gWorld.tank.floorY = floorY;
  gWorld.tank.waterTop = waterTop;
  gWorld.tank.minZ = minZ;
  gWorld.tank.maxZ = maxZ;
}

AQUA_EXPORT("aqua_set_current")
void aqua_set_current(float cx, float cy, float cz, float turbulence) {
  gWorld.tank.currentX = cx;
  gWorld.tank.currentY = cy;
  gWorld.tank.currentZ = cz;
  gWorld.tank.turbulence = turbulence;
}

AQUA_EXPORT("aqua_add_body")
int32_t aqua_add_body(float x, float y, float z, float radius, float mass, float buoyancy, float restitution, float drag) {
  return gWorld.addBody(x, y, z, radius, mass, buoyancy, restitution, drag);
}

AQUA_EXPORT("aqua_set_body_vel")
void aqua_set_body_vel(int32_t id, float vx, float vy, float vz) {
  if (id < 0 || id >= gWorld.bodyCount) return;
  gWorld.bodyVel[id * 3 + 0] = vx;
  gWorld.bodyVel[id * 3 + 1] = vy;
  gWorld.bodyVel[id * 3 + 2] = vz;
}

AQUA_EXPORT("aqua_add_chain")
int32_t aqua_add_chain(float rootX, float rootY, float rootZ, int32_t segments, float segLen, float buoyancy, float compliance, float radius, int32_t growDir) {
  return gWorld.addChain(rootX, rootY, rootZ, segments, segLen, buoyancy, compliance, radius, growDir);
}

AQUA_EXPORT("aqua_pin_node")
void aqua_pin_node(int32_t id, float x, float y, float z) {
  gWorld.pinNode(id, x, y, z);
}

AQUA_EXPORT("aqua_add_vortex")
int32_t aqua_add_vortex(float x, float y, float z, float strength, float radius) {
  return gWorld.addVortex(x, y, z, strength, radius);
}

AQUA_EXPORT("aqua_clear_vortices")
void aqua_clear_vortices() { gWorld.clearVortices(); }

AQUA_EXPORT("aqua_solve_foot_ik")
void aqua_solve_foot_ik(
    float hipX, float hipY, float hipZ,
    float targetX, float targetY, float targetZ,
    float len1, float len2,
    float poleX, float poleY, float poleZ) {
  gWorld.solveFootIK(hipX, hipY, hipZ, targetX, targetY, targetZ, len1, len2, poleX, poleY, poleZ);
}

AQUA_EXPORT("aqua_step")
void aqua_step(float dt, int32_t substeps) { gWorld.step(dt, substeps); }

AQUA_EXPORT("aqua_floor_at")
float aqua_floor_at(float x, float z) { return gWorld.floorAt(x, z); }

AQUA_EXPORT("aqua_body_count")
int32_t aqua_body_count() { return gWorld.bodyCount; }

AQUA_EXPORT("aqua_node_count")
int32_t aqua_node_count() { return gWorld.nodeCount; }

AQUA_EXPORT("aqua_vortex_count")
int32_t aqua_vortex_count() { return gWorld.vortexCount; }

AQUA_EXPORT("aqua_body_pos_ptr")
float* aqua_body_pos_ptr() { return gWorld.bodyPos; }

AQUA_EXPORT("aqua_body_vel_ptr")
float* aqua_body_vel_ptr() { return gWorld.bodyVel; }

AQUA_EXPORT("aqua_body_radius_ptr")
float* aqua_body_radius_ptr() { return gWorld.bodyRadius; }

AQUA_EXPORT("aqua_node_pos_ptr")
float* aqua_node_pos_ptr() { return gWorld.nodePos; }

AQUA_EXPORT("aqua_ik_out_ptr")
float* aqua_ik_out_ptr() { return gWorld.ikOut; }

} // extern "C"
