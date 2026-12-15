#include "aqua_physics.hpp"
#include <cassert>
#include <chrono>
#include <cmath>
#include <cstdio>

static float dist3(const float* a, const float* b) {
  float dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
  return std::sqrt(dx * dx + dy * dy + dz * dz);
}

int main() {
  aqua::World w;
  w.reset();

  // 1. Buoyancy vs sinking test
  int32_t floater = w.addBody(-1.0f, 0.0f, 0.0f, 0.1f, 1.0f, 1.45f, 0.5f, 1.5f);
  int32_t sinker  = w.addBody( 1.0f, 0.0f, 0.0f, 0.1f, 1.0f, 0.40f, 0.5f, 1.5f);
  for (int i = 0; i < 120; ++i) w.step(1.0f / 60.0f, 4);
  assert(w.bodyPos[floater * 3 + 1] > 1.2f && "Buoyant body must rise toward water surface");
  assert(w.bodyPos[sinker * 3 + 1] < -1.1f && "Heavy body must sink to sand floor");
  std::printf("[PASS] buoyancy vs sinking (floater y=%.3f, sinker y=%.3f)\n",
              w.bodyPos[floater * 3 + 1], w.bodyPos[sinker * 3 + 1]);

  // 2. Rigid-rigid collision via spatial hash
  w.reset();
  w.tank.gravity = 0.0f;
  w.tank.currentX = w.tank.currentY = w.tank.currentZ = w.tank.turbulence = 0.0f;
  int32_t b0 = w.addBody(-0.5f, 0.0f, 0.0f, 0.2f, 1.0f, 1.0f, 0.9f, 0.0f);
  int32_t b1 = w.addBody( 0.5f, 0.0f, 0.0f, 0.2f, 1.0f, 1.0f, 0.9f, 0.0f);
  w.bodyVel[b0 * 3 + 0] =  2.0f;
  w.bodyVel[b1 * 3 + 0] = -2.0f;
  for (int i = 0; i < 40; ++i) w.step(1.0f / 60.0f, 4);
  assert(w.bodyVel[b0 * 3 + 0] < -0.5f && w.bodyVel[b1 * 3 + 0] > 0.5f && "Head-on collision must bounce");
  assert(dist3(&w.bodyPos[b0 * 3], &w.bodyPos[b1 * 3]) >= 0.39f && "Bodies must not interpenetrate");
  std::printf("[PASS] spatial-hash rigid collision (v0=%.2f, v1=%.2f)\n",
              w.bodyVel[b0 * 3 + 0], w.bodyVel[b1 * 3 + 0]);

  // 3. XPBD kelp/tentacle chain length preservation under current + vortex
  w.reset();
  w.addVortex(0.0f, 0.0f, 0.0f, 3.0f, 2.0f);
  int32_t root = w.addChain(0.0f, -1.5f, 0.0f, 10, 0.16f, 1.35f, 0.0f, 0.04f, 1);
  for (int i = 0; i < 120; ++i) w.step(1.0f / 60.0f, 6);
  float maxErr = 0.0f;
  for (int i = 0; i < 10; ++i) {
    float d = dist3(&w.nodePos[(root + i) * 3], &w.nodePos[(root + i + 1) * 3]);
    float err = std::fabs(d - 0.16f);
    if (err > maxErr) maxErr = err;
  }
  assert(maxErr < 0.015f && "XPBD chain must preserve segment lengths");
  assert(std::fabs(w.nodePos[(root + 10) * 3 + 0]) > 0.05f && "Current/vortex must bend kelp chain");
  std::printf("[PASS] XPBD chain + vortex (maxLenErr=%.5f, tipX=%.3f)\n",
              maxErr, w.nodePos[(root + 10) * 3 + 0]);

  // 4. Analytic 2-bone foot IK precision & ground clamping
  w.reset();
  w.solveFootIK(0.0f, 0.0f, 0.0f, 0.2f, -3.0f, 0.0f, 0.9f, 0.9f, 1.0f, 0.0f, 0.0f);
  float hip[3] = {0.0f, 0.0f, 0.0f};
  float* knee = &w.ikOut[0];
  float* foot = &w.ikOut[3];
  float l1 = dist3(hip, knee);
  float l2 = dist3(knee, foot);
  float floorY = w.floorAt(0.2f, 0.0f);
  assert(foot[1] >= floorY - 1e-4f && "Foot IK must clamp to sand floor");
  assert(std::fabs(l1 - 0.9f) < 0.005f && std::fabs(l2 - 0.9f) < 0.005f && "IK limb lengths must be exact");
  std::printf("[PASS] 2-bone foot IK (L1=%.4f, L2=%.4f, footY=%.3f >= floorY=%.3f)\n",
              l1, l2, foot[1], floorY);

  // 5. Stress benchmark: 120 rigid bodies + 200 XPBD nodes
  w.reset();
  for (int i = 0; i < 120; ++i) {
    float x = -2.2f + (i % 12) * 0.4f;
    float y = -0.8f + (i / 12) * 0.18f;
    w.addBody(x, y, 0.0f, 0.08f, 1.0f, 0.8f + (i % 5) * 0.1f, 0.6f, 1.4f);
  }
  for (int c = 0; c < 20; ++c) {
    w.addChain(-2.0f + c * 0.2f, -1.5f, -0.5f + (c % 3) * 0.5f, 9, 0.14f, 1.3f, 0.0005f, 0.03f, 1);
  }
  w.addVortex(0.0f, 0.0f, 0.0f, 2.5f, 2.0f);
  auto t0 = std::chrono::high_resolution_clock::now();
  for (int f = 0; f < 60; ++f) w.step(1.0f / 60.0f, 4);
  auto t1 = std::chrono::high_resolution_clock::now();
  double msPerFrame = std::chrono::duration<double, std::milli>(t1 - t0).count() / 60.0;
  std::printf("[PASS] stress bench (120 bodies + 200 XPBD nodes, 4 substeps): %.3f ms/frame\n", msPerFrame);
  assert(msPerFrame < 5.0 && "Physics step must be well under 5ms/frame");
  return 0;
}
