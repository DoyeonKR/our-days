// Build C++20 AquaPhysics Engine -> standalone public/aqua/physics/aqua_physics.wasm + run native C++ tests
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const srcDir = path.join(root, 'engine/aqua-physics');
const outDir = path.join(root, 'public/aqua/physics');
mkdirSync(outDir, { recursive: true });

const cpp = path.join(srcDir, 'aqua_physics.cpp');
const wasmOut = path.join(outDir, 'aqua_physics.wasm');

console.log('[1/2] Compiling C++20 -> freestanding WebAssembly (wasm32, -O3)...');
execFileSync('clang++', [
  '--target=wasm32',
  '-std=c++20',
  '-O3',
  '-flto',
  '-nostdlib',
  '-fno-exceptions',
  '-fno-rtti',
  '-Wl,--no-entry',
  '-Wl,--export-dynamic',
  '-Wl,--strip-all',
  '-Wl,--lto-O3',
  '-o', wasmOut,
  cpp,
], { stdio: 'inherit' });

const kb = (statSync(wasmOut).size / 1024).toFixed(2);
console.log(`Built ${path.relative(root, wasmOut)} (${kb} KB)`);

console.log('[2/2] Compiling & running native C++20 unit tests...');
const testBin = '/tmp/aqua_physics_test';
execFileSync('g++', [
  '-std=c++20',
  '-O2',
  '-Wall',
  '-Wextra',
  '-I', srcDir,
  cpp,
  path.join(srcDir, 'test_native.cpp'),
  '-o', testBin,
], { stdio: 'inherit' });
execFileSync(testBin, [], { stdio: 'inherit' });
