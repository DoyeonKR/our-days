#pragma once
// AquaPhysics Engine v1 (2026-12-15)
// Standalone C++20 underwater physics core:
//   - Hydrodynamics (buoyancy, anisotropic drag, 3D flow & vortex field)
//   - Rigid body collision + O(N) spatial hash grid + tank/floor bounds
//   - XPBD soft-body / tentacle / kelp rope chains with distance & bending constraints
//   - Analytic 2-bone foot IK solver for amphibious/land creatures
// Zero heap allocations (static SoA buffers) for direct Zero-Copy WASM <-> JS Float32Array interop.

#include <stdint.h>

namespace aqua {

constexpr int32_t MAX_BODIES   = 256;
constexpr int32_t MAX_NODES    = 512;
constexpr int32_t MAX_EDGES    = 512;
constexpr int32_t MAX_BENDS    = 512;
constexpr int32_t MAX_VORTICES = 8;
constexpr int32_t HASH_SIZE    = 1024; // power of two

struct TankBounds {
  float minX = -3.0f, maxX = 3.0f;
  float floorY = -1.6f, waterTop = 1.6f;
  float minZ = -2.2f, maxZ = 2.2f;
  float gravity = -9.81f;
  float waterDensity = 1.0f;
  float currentX = 0.35f, currentY = 0.0f, currentZ = 0.08f;
  float turbulence = 0.45f;
};

struct World {
  TankBounds tank;
  float time = 0.0f;

  // --- Rigid Bodies (SoA, 3 floats per vec3) ---
  int32_t bodyCount = 0;
  float bodyPos[MAX_BODIES * 3];
  float bodyVel[MAX_BODIES * 3];
  float bodyRadius[MAX_BODIES];
  float bodyInvMass[MAX_BODIES];
  float bodyBuoyancy[MAX_BODIES];    // >1 floats, <1 sinks, ~1 neutral
  float bodyRestitution[MAX_BODIES];
  float bodyDrag[MAX_BODIES];

  // --- XPBD Soft Nodes (SoA) ---
  int32_t nodeCount = 0;
  float nodePos[MAX_NODES * 3];
  float nodePrev[MAX_NODES * 3];
  float nodeVel[MAX_NODES * 3];
  float nodeInvMass[MAX_NODES];      // 0 = pinned
  float nodeRadius[MAX_NODES];
  float nodeBuoyancy[MAX_NODES];

  // --- XPBD Distance Constraints ---
  int32_t edgeCount = 0;
  int32_t edgeA[MAX_EDGES];
  int32_t edgeB[MAX_EDGES];
  float edgeRest[MAX_EDGES];
  float edgeCompliance[MAX_EDGES];

  // --- XPBD Bending Constraints (2-hop A - mid - C) ---
  int32_t bendCount = 0;
  int32_t bendA[MAX_BENDS];
  int32_t bendC[MAX_BENDS];
  float bendRest[MAX_BENDS];
  float bendCompliance[MAX_BENDS];

  // --- Dynamic Vortices ---
  int32_t vortexCount = 0;
  float vortexPos[MAX_VORTICES * 3];
  float vortexStrength[MAX_VORTICES];
  float vortexRadius[MAX_VORTICES];

  // --- Spatial Hash Scratch ---
  int32_t hashHead[HASH_SIZE];
  int32_t hashNext[MAX_BODIES];

  // --- 2-Bone IK Output Scratch (knee xyz, foot xyz) ---
  float ikOut[6];

  void reset();
  float floorAt(float x, float z) const;
  void sampleFlow(float x, float y, float z, float& fx, float& fy, float& fz) const;

  int32_t addBody(float x, float y, float z, float radius, float mass, float buoyancy, float restitution, float drag);
  int32_t addNode(float x, float y, float z, float radius, float invMass, float buoyancy);
  int32_t addEdge(int32_t a, int32_t b, float restLen, float compliance);
  int32_t addBend(int32_t a, int32_t c, float restLen, float compliance);
  int32_t addChain(float rootX, float rootY, float rootZ, int32_t segments, float segLen, float buoyancy, float compliance, float radius, int32_t growDir);
  void pinNode(int32_t id, float x, float y, float z);

  int32_t addVortex(float x, float y, float z, float strength, float radius);
  void clearVortices();

  void solveFootIK(
      float hipX, float hipY, float hipZ,
      float targetX, float targetY, float targetZ,
      float len1, float len2,
      float poleX, float poleY, float poleZ);

  void step(float dt, int32_t substeps);

 private:
  void stepRigid(float h);
  void stepXPBD(float h);
};

} // namespace aqua
