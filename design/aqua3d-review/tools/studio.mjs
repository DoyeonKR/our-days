// Aqua 3D Studio — 실제 게임 엔진(src/lib/aqua3d/) 기반 실시간 3D 검수 · 광학 튜닝 스튜디오 (2026-12-15)
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { glbUpright } from '/src/lib/aqua3d/anatomy.ts';
import { fishMotion, prepareFishSource } from '/src/lib/aqua3d/glb.ts';
import { calmSpecular, fishShading, underwaterEnvironment } from '/src/lib/aqua3d/post.ts';
import { WATER_LIGHT, waterLitTree } from '/src/lib/aqua3d/waterlight.ts';
import { BIO_OPTICS, resetBioOptics } from '/src/lib/aqua3d/biofx.ts';
import { MODEL_COLOR } from '/src/lib/aqua3d/color-quality.ts';
import { createAquaPhysics, MAX_BODIES } from '/src/lib/aqua3d/physics/engine.ts';

const qs = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// ---------- Lighting Presets ----------
const PRESETS = {
  studio:  { bg: 0x324653, hemiSky: 0xe8f3ff, hemiGnd: 0x5c6860, sun: 0xfff2e0, sunInt: 2.1, fill: 0x8fd6e8, fillInt: 0.85, rim: 0x5bbad5, sss: 0x9be2d8 },
  morning: { bg: 0x164a66, hemiSky: 0xdff5ff, hemiGnd: 0x1f4e5f, sun: 0xfff4d6, sunInt: 2.4, fill: 0x62c5e0, fillInt: 0.9,  rim: 0x52c8d8, sss: 0xa6efe6 },
  sunset:  { bg: 0x3b2242, hemiSky: 0xffb38a, hemiGnd: 0x2d1736, sun: 0xff8c52, sunInt: 2.3, fill: 0xd96b98, fillInt: 0.8,  rim: 0xf08c6c, sss: 0xffb899 },
  moon:    { bg: 0x0b1c36, hemiSky: 0x9ec5ff, hemiGnd: 0x0b1628, sun: 0xd9ecff, sunInt: 1.8, fill: 0x3a6fb8, fillInt: 0.9,  rim: 0x6ba6ff, sss: 0x8bc2ff },
  aurora:  { bg: 0x12263a, hemiSky: 0x7ef2d4, hemiGnd: 0x281845, sun: 0x8ef5d8, sunInt: 2.0, fill: 0xa972ff, fillInt: 1.1,  rim: 0x5be8c8, sss: 0x8cf7de },
  glow:    { bg: 0x05141f, hemiSky: 0x38e8f5, hemiGnd: 0x040d14, sun: 0x45e6f5, sunInt: 1.5, fill: 0x157a94, fillInt: 1.0,  rim: 0x30e5ff, sss: 0x5ef0ff },
  galaxy:  { bg: 0x170e2e, hemiSky: 0xc9a6ff, hemiGnd: 0x0e081f, sun: 0xe3ccff, sunInt: 1.9, fill: 0x7b52d9, fillInt: 1.0,  rim: 0xb084ff, sss: 0xd4b8ff },
  palace:  { bg: 0x3b290c, hemiSky: 0xffdf99, hemiGnd: 0x2b1b06, sun: 0xffc857, sunInt: 2.4, fill: 0xd48e2a, fillInt: 0.9,  rim: 0xf7b940, sss: 0xffe08a },
};

// ---------- Renderer & Scene ----------
const vp = $('#viewport');
const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1.3; // 게임 수조(scene.ts)와 같은 노출 · 환경광 · 조명 — 1.05 에 환경광이 없어, 여기서 맞춘 값이 수조에선 다르게 보였다
renderer.outputColorSpace = T.SRGBColorSpace;
vp.appendChild(renderer.domElement);

const scene = new T.Scene();
scene.environment = underwaterEnvironment(renderer); scene.environmentIntensity = 0.55;
const hemi = new T.HemisphereLight(0xe8f3ff, 0x5c6860, 1.35);
const sun = new T.DirectionalLight(0xfff2e0, 2.1);
sun.position.set(2.8, 5.2, 4.2);
const fill = new T.DirectionalLight(0x8fd6e8, 0.85);
fill.position.set(-3.5, 1.8, -4.5);
scene.add(hemi, sun, fill);

// Floor reference grid
const grid = new T.GridHelper(6, 24, 0x38bdf8, 0x233847);
grid.position.y = -0.7;
grid.visible = false;
scene.add(grid);

let perspCam = new T.PerspectiveCamera(36, 1, 0.02, 100);
let orthoCam = new T.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.02, 100);
let isOrtho = false;
let activeCam = perspCam;

let controls = new OrbitControls(activeCam, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 0.25;
controls.maxDistance = 12;

function syncSize() {
  const w = Math.max(1, vp.clientWidth), h = Math.max(1, vp.clientHeight);
  renderer.setSize(w, h, false);
  perspCam.aspect = w / h;
  perspCam.updateProjectionMatrix();
  const half = 1.15;
  orthoCam.left = -half * (w / h);
  orthoCam.right = half * (w / h);
  orthoCam.top = half;
  orthoCam.bottom = -half;
  orthoCam.updateProjectionMatrix();
}
syncSize();
window.addEventListener('resize', syncSize);

// ---------- State ----------
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
let catalog = [];
let currentGroup = 'all';
let currentItem = null;
let currentStage = qs.get('stage') || 'adult';
let currentPose = qs.get('pose') || 'swim';
let currentShade = 'lit';
let playing = true;
let simTime = 2.0;
let timeScale = 1.0;
let speedVal = 0.45;
let ampVal = 1.0;

let modelRoot = null;
let animFn = null;
let skelHelper = null;
let bones = [];
let origMats = new Map();
let clayMat = new T.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.65, metalness: 0.05 });
let currentCenter = new T.Vector3();
let currentSize = new T.Vector3(1, 1, 1);

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2000);
}

// ---------- Lighting Preset ----------
function applyPreset(name) {
  const p = PRESETS[name] ?? PRESETS.studio;
  scene.background = new T.Color(p.bg);
  hemi.color.setHex(p.hemiSky);
  hemi.groundColor.setHex(p.hemiGnd);
  sun.color.setHex(p.sun);
  sun.intensity = p.sunInt;
  fill.color.setHex(p.fill);
  fill.intensity = p.fillInt;
  WATER_LIGHT.aquaRimColor.value.setHex(p.rim);
  BIO_OPTICS.aquaSssTint.value.setHex(p.sss);
  WATER_LIGHT.aquaTop.value = 3.5;
  WATER_LIGHT.aquaFloorY.value = -3.5;
  WATER_LIGHT.aquaClarity.value = 1.0;
  $$('#preset-btns .btn').forEach((b) => b.classList.toggle('active', b.dataset.preset === name));
}
applyPreset(qs.get('preset') || 'studio');

// ---------- Camera Views ----------
const CAM_DIRS = {
  '3/4':    [1.0, 0.35, 1.15],
  side:     [0, 0.03, 1.0],
  front:    [1.0, 0.1, 0.001],
  top:      [0.001, 1.0, 0.01],
  bottom:   [0.05, -1.0, 0.25],
  back:     [-1.0, 0.4, 0.9],
  head:     [1.0, 0.2, 0.85],
};

function setCameraView(name) {
  const dir = CAM_DIRS[name] ?? CAM_DIRS['3/4'];
  const v = new T.Vector3(...dir).normalize();
  const maxDim = Math.max(currentSize.x, currentSize.y, currentSize.z, 0.6);
  const dist = name === 'head' ? maxDim * 1.15 : maxDim * 2.15;
  const target = currentCenter.clone();
  if (name === 'head') target.x += currentSize.x * 0.28;
  activeCam.position.copy(target).addScaledVector(v, dist);
  controls.target.copy(target);
  if (name === 'top' || name === 'bottom') {
    activeCam.up.set(0, 0, -1);
  } else {
    activeCam.up.set(0, 1, 0);
  }
  controls.update();
  $$('#cam-btns .btn[data-cam]').forEach((b) => b.classList.toggle('active', b.dataset.cam === name));
}

function toggleOrtho() {
  const pos = activeCam.position.clone();
  const tgt = controls.target.clone();
  isOrtho = !isOrtho;
  activeCam = isOrtho ? orthoCam : perspCam;
  activeCam.position.copy(pos);
  controls.dispose();
  controls = new OrbitControls(activeCam, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.copy(tgt);
  controls.update();
  $('#btn-ortho').classList.toggle('active', isOrtho);
  syncSize();
}

// ---------- Shading Modes ----------
function applyShade(mode) {
  currentShade = mode;
  $$('#shade-btns .btn[data-shade]').forEach((b) => b.classList.toggle('active', b.dataset.shade === mode));
  if (!modelRoot) return;
  modelRoot.traverse((o) => {
    if (!o.isMesh) return;
    const orig = origMats.get(o);
    if (!orig) return;
    if (mode === 'clay') {
      o.material = clayMat;
      clayMat.wireframe = false;
    } else {
      o.material = orig;
      for (const m of Array.isArray(orig) ? orig : [orig]) {
        m.wireframe = mode === 'wire';
      }
    }
  });
}

// ---------- Load Model ----------
const tmpV = new T.Vector3();
function computeBounds(root) {
  root.updateMatrixWorld(true);
  const box = new T.Box3();
  root.traverse((o) => {
    if (o.isSkinnedMesh) {
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) box.expandByPoint(o.getVertexPosition(i, tmpV));
    } else if (o.isMesh) {
      box.expandByObject(o);
    }
  });
  return box;
}

async function loadModel(item, stage) {
  const st = item.stages[stage] ?? item.stages.adult ?? Object.values(item.stages)[0];
  if (!st) return;
  currentItem = item;
  currentStage = stage;
  $('#status').textContent = `불러오는 중: ${st.key}.glb`;

  // Update stage buttons availability
  $$('#stage-btns .btn').forEach((b) => {
    const s = b.dataset.stage;
    b.disabled = !item.stages[s];
    b.style.opacity = item.stages[s] ? '1' : '0.35';
    b.classList.toggle('active', s === stage);
  });

  // Update sheet previews
  const hasSheet = Boolean(item.sheet);
  $('#btn-pip').disabled = !hasSheet;
  $('#btn-overlay').disabled = !hasSheet;
  if (hasSheet) {
    $('#sheet-pip-img').src = item.sheet;
    $('#sheet-overlay-img').src = item.sheet;
    $('#pip-label').textContent = `${item.family}-sheet.png`;
  } else {
    $('#sheet-pip').classList.remove('visible');
    $('#sheet-overlay').classList.remove('visible');
    $('#btn-pip').classList.remove('active');
    $('#btn-overlay').classList.remove('active');
  }

  // Cleanup previous model
  if (modelRoot) {
    scene.remove(modelRoot);
    modelRoot = null;
  }
  if (skelHelper) {
    scene.remove(skelHelper);
    skelHelper = null;
  }
  origMats.clear();
  bones = [];
  animFn = null;

  try {
    const res = await fetch(st.url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const bytes = await res.arrayBuffer();
    const gltf = await loader.parseAsync(bytes, '/');
    const root = gltf.scene;

    // Apply exact game pipeline: upright + prepareFishSource + waterLitTree + fishShading
    root.rotation.z = glbUpright(item.family, st.key);
    prepareFishSource(root, st.key);
    waterLitTree(root, true);
    calmSpecular(root);
    fishShading(root);

    let tris = 0, verts = 0;
    root.traverse((o) => {
      if (o.isBone) bones.push(o);
      if (o.isMesh) {
        origMats.set(o, o.material);
        const g = o.geometry;
        verts += g.attributes.position?.count ?? 0;
        tris += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m.map) m.map.anisotropy = 8;
        }
      }
    });

    scene.add(root);
    modelRoot = root;

    skelHelper = new T.SkeletonHelper(root);
    skelHelper.visible = $('#btn-skel').classList.contains('active');
    scene.add(skelHelper);

    animFn = fishMotion(root, item.family, st.key);
    simTime = 2.0;

    // Warm-up 1 frame if non-rest
    if (currentPose !== 'rest') stepMotion(1 / 60);

    const box = computeBounds(root);
    box.getCenter(currentCenter);
    box.getSize(currentSize);
    grid.position.y = box.min.y;

    applyShade(currentShade);
    setCameraView($$('#cam-btns .btn.active')[0]?.dataset.cam || '3/4');

    // Update HUD
    $('#hud-key').textContent = st.key;
    $('#hud-geo').textContent = `${Math.round(tris).toLocaleString()} tris / ${verts.toLocaleString()} v`;
    $('#hud-bones').textContent = `${bones.length} bones / ${st.sizeKB} KB`;
    const baseL = Math.max(currentSize.x, 0.001);
    $('#hud-ratio').textContent = `1.00 : ${(currentSize.y / baseL).toFixed(2)} : ${(currentSize.z / baseL).toFixed(2)}`;
    $('#bone-count').textContent = String(bones.length);
    renderBoneList();
    $('#status').textContent = `준비됨 · ${st.key} (${item.group})`;
  } catch (e) {
    $('#status').textContent = `오류: ${e.message}`;
    console.error(e);
  }
}

function renderBoneList() {
  const el = $('#bone-list');
  if (!bones.length) {
    el.textContent = '뼈대가 없는 정적 메시입니다.';
    return;
  }
  el.innerHTML = bones.map((b, i) => `<div class="bone-row"><span class="bname">${b.name || 'bone_' + i}</span><span id="bone-rot-${i}">0, 0, 0</span></div>`).join('');
}

function updateBoneReadout() {
  for (let i = 0; i < bones.length; i++) {
    const el = document.getElementById(`bone-rot-${i}`);
    if (!el) continue;
    const r = bones[i].rotation;
    const deg = (rad) => Math.round((rad * 180) / Math.PI);
    el.textContent = `${deg(r.x)}°, ${deg(r.y)}°, ${deg(r.z)}°`;
  }
}

// ---------- Motion Step ----------
function stepMotion(dt) {
  if (!modelRoot || !animFn) return;
  simTime += dt;
  WATER_LIGHT.aquaTime.value = simTime;
  if (currentPose === 'rest') return;
  if (currentPose === 'walk') {
    animFn(simTime, 1, { dt, effort: 1, land: 1, upright: 1, amp: ampVal * 0.45, speed: speedVal, hover: 0 });
  } else if (currentPose === 'land') {
    const cyc = (simTime * 0.35) % 4;
    const rear = cyc > 1 && cyc < 2.2 ? Math.sin(((cyc - 1) / 1.2) * Math.PI) : 0;
    const look = Math.sin(simTime * 0.9) * 1.1;
    animFn(simTime, 1, {
      dt,
      effort: 1,
      land: 1,
      amp: ampVal * 0.4,
      speed: 0,
      gait: { f: 1, h: 1, dive: 0, look, sniff: cyc < 1 ? 0.8 : 0, rear, shake: 0, gf: 0, gh: 0 },
    });
  } else {
    animFn(simTime, 1, { dt, effort: 1, land: 0, amp: ampVal, speed: speedVal, hover: 0 });
  }
}

// ---------- Catalog UI ----------
function renderList() {
  const q = $('#search').value.trim().toLowerCase();
  const filtered = catalog.filter((it) => {
    if (currentGroup === 'sheet' && !it.sheet) return false;
    if (currentGroup !== 'all' && currentGroup !== 'sheet' && it.group !== currentGroup) return false;
    if (q && !it.family.toLowerCase().includes(q)) return false;
    return true;
  });
  const list = $('#species-list');
  list.innerHTML = '';
  for (const it of filtered) {
    const div = document.createElement('div');
    div.className = 'item' + (currentItem?.family === it.family ? ' active' : '');
    div.innerHTML = `<span class="item-name">${it.family}</span><span class="item-tags">${it.sheet ? '<span class="tag sheet">시트</span>' : ''}<span class="tag">${Object.keys(it.stages).length}모습</span></span>`;
    div.onclick = () => {
      $$('.item.active').forEach((n) => n.classList.remove('active'));
      div.classList.add('active');
      loadModel(it, it.stages[currentStage] ? currentStage : 'adult');
    };
    list.appendChild(div);
  }
}

// ---------- Event Wiring ----------
$('#search').addEventListener('input', renderList);
$$('#group-chips .chip').forEach((c) => c.addEventListener('click', () => {
  currentGroup = c.dataset.group;
  $$('#group-chips .chip').forEach((n) => n.classList.toggle('active', n === c));
  renderList();
}));

$$('#stage-btns .btn').forEach((b) => b.addEventListener('click', () => {
  if (currentItem && currentItem.stages[b.dataset.stage]) loadModel(currentItem, b.dataset.stage);
}));

$$('#cam-btns .btn[data-cam]').forEach((b) => b.addEventListener('click', () => setCameraView(b.dataset.cam)));
$('#btn-ortho').addEventListener('click', toggleOrtho);
$$('#shade-btns .btn[data-shade]').forEach((b) => b.addEventListener('click', () => applyShade(b.dataset.shade)));
$('#btn-skel').addEventListener('click', () => {
  const on = $('#btn-skel').classList.toggle('active');
  if (skelHelper) skelHelper.visible = on;
});
$('#btn-grid').addEventListener('click', () => {
  grid.visible = $('#btn-grid').classList.toggle('active');
});
$('#btn-shot').addEventListener('click', () => {
  renderer.render(scene, activeCam);
  const a = document.createElement('a');
  a.download = `studio-${currentItem?.family || 'model'}-${currentStage}.png`;
  a.href = renderer.domElement.toDataURL('image/png');
  a.click();
  toast('PNG 스크린샷 저장됨');
});

$$('#pose-btns .btn').forEach((b) => b.addEventListener('click', () => {
  currentPose = b.dataset.pose;
  $$('#pose-btns .btn').forEach((n) => n.classList.toggle('active', n === b));
  if (currentPose === 'rest' && currentItem) loadModel(currentItem, currentStage);
}));
$('#btn-play').addEventListener('click', () => {
  playing = !playing;
  $('#btn-play').textContent = playing ? '일시정지' : '재생';
});
$('#btn-step').addEventListener('click', () => {
  playing = false;
  $('#btn-play').textContent = '재생';
  stepMotion(1 / 60);
  updateBoneReadout();
});

$('#ctrl-timescale').addEventListener('input', (e) => { timeScale = +e.target.value; $('#val-timescale').textContent = `${timeScale.toFixed(1)}x`; });
$('#ctrl-speed').addEventListener('input', (e) => { speedVal = +e.target.value; $('#val-speed').textContent = speedVal.toFixed(2); });
$('#ctrl-amp').addEventListener('input', (e) => { ampVal = +e.target.value; $('#val-amp').textContent = ampVal.toFixed(2); });

$$('#preset-btns .btn').forEach((b) => b.addEventListener('click', () => applyPreset(b.dataset.preset)));

// Bio optics sliders
function bindOpt(id, valId, obj, fmt = (v) => v.toFixed(2)) {
  const el = $(id);
  el.addEventListener('input', () => {
    obj.value = +el.value;
    $(valId).textContent = fmt(obj.value);
  });
}
bindOpt('#opt-sss', '#val-sss', BIO_OPTICS.aquaSssStrength);
bindOpt('#opt-wet', '#val-wet', BIO_OPTICS.aquaWetSheen);
bindOpt('#opt-caustic', '#val-caustic', BIO_OPTICS.aquaCausticBoost);
bindOpt('#opt-rim', '#val-rim', BIO_OPTICS.aquaRimBoost);
bindOpt('#opt-absorb', '#val-absorb', BIO_OPTICS.aquaAbsorbBoost);
bindOpt('#opt-color', '#val-color', MODEL_COLOR.strength);

$('#btn-reset-optics').addEventListener('click', () => {
  resetBioOptics();
  MODEL_COLOR.strength.value = 0.28;
  $('#opt-sss').value = 0.26; $('#val-sss').textContent = '0.26';
  $('#opt-wet').value = 0.22; $('#val-wet').textContent = '0.22';
  $('#opt-caustic').value = 1.0; $('#val-caustic').textContent = '1.00';
  $('#opt-rim').value = 1.0; $('#val-rim').textContent = '1.00';
  $('#opt-absorb').value = 1.0; $('#val-absorb').textContent = '1.00';
  $('#opt-color').value = 0.28; $('#val-color').textContent = '0.28';
  toast('생물 광학 수치 초기화됨');
});

$('#btn-copy-optics').addEventListener('click', async () => {
  const payload = {
    model: currentItem?.family ?? null,
    aquaSssStrength: BIO_OPTICS.aquaSssStrength.value,
    aquaWetSheen: BIO_OPTICS.aquaWetSheen.value,
    aquaCausticBoost: BIO_OPTICS.aquaCausticBoost.value,
    aquaRimBoost: BIO_OPTICS.aquaRimBoost.value,
    aquaAbsorbBoost: BIO_OPTICS.aquaAbsorbBoost.value,
    modelColorStrength: MODEL_COLOR.strength.value,
  };
  await navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
  toast('광학 수치 JSON 복사됨');
});

// Sheet overlay controls
$('#btn-pip').addEventListener('click', () => {
  const on = $('#btn-pip').classList.toggle('active');
  $('#sheet-pip').classList.toggle('visible', on);
});
$('#btn-overlay').addEventListener('click', () => {
  const on = $('#btn-overlay').classList.toggle('active');
  $('#sheet-overlay').classList.toggle('visible', on);
  $('#sheet-overlay-img').style.opacity = String(+$('#opt-overlay').value / 100);
});
$('#opt-overlay').addEventListener('input', (e) => {
  const v = +e.target.value;
  $('#val-overlay').textContent = `${v}%`;
  $('#sheet-overlay-img').style.opacity = String(v / 100);
});

// ---------- C++20 WASM Physics Sandbox ----------
let phys = null;
let physEnabled = false;
let physGroup = new T.Group();
physGroup.visible = false;
scene.add(physGroup);

let physFloorMesh = null;
let physBodyInst = null;
let physChainMeta = [];
let physChainLines = [];
let physVortexMesh = null;
const physDummy = new T.Object3D();
const physCol = new T.Color();
let physStepMs = 0;

function rebuildPhysicsScene() {
  if (!phys) return;
  while (physGroup.children.length) physGroup.remove(physGroup.children[0]);
  physChainMeta = [];
  physChainLines = [];

  phys.reset();
  phys.setTank(-2.4, 2.4, -1.15, 1.35, -1.7, 1.7);
  const cur = +$('#opt-current').value;
  phys.setCurrent(cur, 0, cur * 0.18, 0.45);

  // 1. Sand heightmap floor matching world.floorAt(x, z)
  const fg = new T.PlaneGeometry(4.8, 3.4, 32, 24);
  fg.rotateX(-Math.PI / 2);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    fp.setY(i, phys.floorAt(fp.getX(i), fp.getZ(i)));
  }
  fg.computeVertexNormals();
  physFloorMesh = new T.Mesh(fg, new T.MeshStandardMaterial({ color: 0xc9b489, roughness: 0.9, metalness: 0.02, transparent: true, opacity: 0.72 }));
  physGroup.add(physFloorMesh);

  // Subtle tank glass bounds wireframe
  const boxGeo = new T.EdgesGeometry(new T.BoxGeometry(4.8, 2.5, 3.4));
  const boxLine = new T.LineSegments(boxGeo, new T.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 }));
  boxLine.position.y = 0.1;
  physGroup.add(boxLine);

  // 2. XPBD kelp / soft chains (6 strands x 10 segments)
  const kelpSpots = [
    [-1.7, -0.9], [-1.3, 0.7], [-0.7, -1.1],
    [ 1.5, -0.8], [ 1.8, 0.6], [ 0.9,  1.1],
  ];
  for (const [kx, kz] of kelpSpots) {
    const ky = phys.floorAt(kx, kz);
    const segs = 10;
    const rootId = phys.addChain(kx, ky, kz, segs, 0.145, 1.38, 0.0004, 0.03, 1);
    physChainMeta.push({ rootId, count: segs + 1 });
    const lGeo = new T.BufferGeometry();
    lGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
    const line = new T.Line(lGeo, new T.LineBasicMaterial({ color: 0x34d399, linewidth: 2 }));
    physChainLines.push(line);
    physGroup.add(line);
  }

  // 3. InstancedMesh for rigid bodies (buoyant orbs & sinking pebbles/pellets)
  const bGeo = new T.SphereGeometry(1, 14, 10);
  const bMat = new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1 });
  physBodyInst = new T.InstancedMesh(bGeo, bMat, MAX_BODIES);
  physBodyInst.count = 0;
  physBodyInst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  physGroup.add(physBodyInst);

  // 4. Vortex visual ring
  const vGeo = new T.TorusGeometry(0.65, 0.018, 8, 40);
  vGeo.rotateX(Math.PI / 2);
  physVortexMesh = new T.Mesh(vGeo, new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }));
  physVortexMesh.visible = false;
  physGroup.add(physVortexMesh);

  spawnPhysicsBodies(14);
}

function spawnPhysicsBodies(n) {
  if (!phys || !physBodyInst) return;
  for (let i = 0; i < n; i++) {
    const isFloater = i % 3 === 0;
    const x = (Math.random() - 0.5) * 3.4;
    const y = isFloater ? -0.5 + Math.random() * 0.4 : 0.9 + Math.random() * 0.45;
    const z = (Math.random() - 0.5) * 2.2;
    const r = isFloater ? 0.055 + Math.random() * 0.025 : 0.065 + Math.random() * 0.03;
    const buoy = isFloater ? 1.25 + Math.random() * 0.25 : 0.42 + Math.random() * 0.22;
    const id = phys.addBody(x, y, z, r, 1.0, buoy, 0.65, 1.4);
    if (id < 0) break;
    physCol.setHex(isFloater ? 0x38bdf8 : 0xfbbf24);
    physBodyInst.setColorAt(id, physCol);
  }
  if (physBodyInst.instanceColor) physBodyInst.instanceColor.needsUpdate = true;
}

function stepPhysics(dt) {
  if (!phys || !physEnabled) return;
  const t0 = performance.now();
  phys.step(dt, 4);
  physStepMs = performance.now() - t0;

  // Sync rigid bodies (Zero-copy WASM Float32Array read)
  const bCount = phys.bodyCount();
  const bPos = phys.bodyPositions();
  const bRad = phys.bodyRadii();
  physBodyInst.count = bCount;
  for (let i = 0; i < bCount; i++) {
    physDummy.position.set(bPos[i * 3], bPos[i * 3 + 1], bPos[i * 3 + 2]);
    const r = bRad[i];
    physDummy.scale.set(r, r, r);
    physDummy.updateMatrix();
    physBodyInst.setMatrixAt(i, physDummy.matrix);
  }
  physBodyInst.instanceMatrix.needsUpdate = true;

  // Sync XPBD kelp chains (Zero-copy WASM Float32Array read)
  const nPos = phys.nodePositions();
  for (let c = 0; c < physChainMeta.length; c++) {
    const { rootId, count } = physChainMeta[c];
    const attr = physChainLines[c].geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const idx = (rootId + i) * 3;
      attr.setXYZ(i, nPos[idx], nPos[idx + 1], nPos[idx + 2]);
    }
    attr.needsUpdate = true;
  }

  if (physVortexMesh && physVortexMesh.visible) {
    physVortexMesh.rotation.y += dt * 3.5;
  }

  $('#phys-stats').textContent = `${phys.backend.toUpperCase()} · ${physStepMs.toFixed(2)}ms · 강체 ${bCount} · XPBD ${phys.nodeCount()} · 소용돌이 ${phys.vortexCount()}`;
}

async function setPhysicsEnabled(on) {
  if (on && !phys) {
    phys = await createAquaPhysics('/public/aqua/physics/aqua_physics.wasm');
    rebuildPhysicsScene();
  }
  physEnabled = on;
  physGroup.visible = on;
  $('#btn-phys-toggle').textContent = on ? '물리 샌드박스 끄기' : '물리 샌드박스 켜기';
  $('#phys-badge').textContent = on ? (phys?.backend === 'wasm' ? 'C++20 WASM' : 'TS FALLBACK') : 'OFF';
  if (!on) $('#phys-stats').textContent = '일시 중지됨';
}

$('#btn-phys-toggle').addEventListener('click', () => setPhysicsEnabled(!physEnabled));
$('#btn-phys-reset').addEventListener('click', () => {
  if (!phys) return;
  rebuildPhysicsScene();
  toast('물리 월드 초기화됨');
});
$('#btn-phys-drop').addEventListener('click', async () => {
  if (!physEnabled) await setPhysicsEnabled(true);
  spawnPhysicsBodies(12);
  toast('강체 12개 투하 (부력 · 충돌 활성)');
});
$('#btn-phys-vortex').addEventListener('click', async () => {
  if (!physEnabled) await setPhysicsEnabled(true);
  if (phys.vortexCount() > 0) {
    phys.clearVortices();
    if (physVortexMesh) physVortexMesh.visible = false;
    toast('소용돌이 해제됨');
  } else {
    phys.addVortex(0, 0.0, 0, 3.2, 2.2);
    if (physVortexMesh) physVortexMesh.visible = true;
    toast('3D 수중 소용돌이 활성화');
  }
});
$('#opt-current').addEventListener('input', (e) => {
  const v = +e.target.value;
  $('#val-current').textContent = v.toFixed(2);
  if (phys) phys.setCurrent(v, 0, v * 0.18, 0.45);
});

// ---------- Render Loop ----------
let lastTs = performance.now(), fpsFrames = 0, fpsAcc = 0, boneTick = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  fpsFrames++;
  fpsAcc += dt;
  if (fpsAcc >= 0.4) {
    $('#hud-fps').textContent = `${Math.round(fpsFrames / fpsAcc)} fps`;
    fpsFrames = 0;
    fpsAcc = 0;
  }
  if (playing) {
    stepMotion(dt * timeScale);
    stepPhysics(dt * timeScale);
  }
  boneTick++;
  if (boneTick % 8 === 0 && bones.length) updateBoneReadout();
  controls.update();
  renderer.render(scene, activeCam);
}
requestAnimationFrame(tick);

// ---------- Boot ----------
(async () => {
  const res = await fetch('/api/catalog');
  const data = await res.json();
  catalog = data.items;
  $('#catalog-count').textContent = `${data.totalFamilies}종 · 총 ${data.totalModels}개 GLB 모델`;
  renderList();

  const initKey = (qs.get('key') || 'beluga').replace(/^(fry|juv)_/, '');
  const found = catalog.find((it) => it.family === initKey) ?? catalog[0];
  if (qs.get('skeleton') === '1') $('#btn-skel').classList.add('active');
  if (qs.get('pip') === '1') { $('#btn-pip').classList.add('active'); $('#sheet-pip').classList.add('visible'); }
  if (found) {
    await loadModel(found, currentStage);
    renderList();
  }
  if (qs.get('physics') === '1') {
    await setPhysicsEnabled(true);
    if (qs.get('vortex') === '1') {
      phys.addVortex(0, 0, 0, 3.2, 2.2);
      if (physVortexMesh) physVortexMesh.visible = true;
    }
  }
})();
