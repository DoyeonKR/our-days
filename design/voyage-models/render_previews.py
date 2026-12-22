"""사람 GLB 검수 그림 네 장(앞 · 옆 · 비스듬히 · 얼굴) — 배포용 GLB 를 다시 불러와 그린다(만들던 장면이 아니라 실제로 나갈 파일).

쓰기: blender -b --python design/voyage-models/render_previews.py -- <glb> <out_dir> [name]
  <glb> 는 압축을 푼 <name>.expanded.glb 를 준다(같은 정점 · 같은 WebP 그림. Blender 가 meshopt GLB 를 못 열 때를 대비).
"""
import bpy, math, os, sys
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
GLB, OUT = os.path.abspath(argv[0]), os.path.abspath(argv[1]); NAME = argv[2] if len(argv) > 2 else "voyager_f"
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=GLB)
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
meshes = [o for o in bpy.data.objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]
for o in [o for o in bpy.data.objects if o.type == "MESH" and o not in meshes]: bpy.data.objects.remove(o, do_unlink=True)   # 불러오기가 만든 뼈 표시용 공
pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
H = hi.z - lo.z; head = rig.matrix_world @ rig.data.bones["head"].head_local
print("[render] bounds", tuple(round(x, 3) for x in lo), tuple(round(x, 3) for x in hi), "head", tuple(round(x, 3) for x in head))

sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 96; sc.cycles.use_denoising = True
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "METAL"; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = "GPU"
except Exception as e: print("[render] GPU 못 씀, CPU 로:", e)
sc.render.resolution_x, sc.render.resolution_y = 900, 1200; sc.render.image_settings.file_format = "PNG"
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
# 중립 조명 — 회색 바탕 + 부드러운 주광 · 보조광 · 뒤 테두리광
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.5, 0.5, 0.5, 1); bg.inputs[1].default_value = 0.5
def light(name, loc, power, size, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.energy = power; d.size = size; d.color = color
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, lo.z + H * 0.6)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
light("key", (1.6, -2.6, 2.4), 95, 2.0, (1.0, 0.98, 0.95)); light("fill", (-2.4, -1.8, 1.4), 40, 3.0, (0.95, 0.97, 1.0)); light("rim", (0.6, 2.6, 2.2), 60, 1.5)
# 바닥(그림자 받이)
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, lo.z)); floor = bpy.context.object
fm = bpy.data.materials.new("floor"); fm.use_nodes = True; fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.42, 0.42, 0.42, 1); fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9; floor.data.materials.append(fm)

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam
def shot(file, target, yaw_deg, dist, lens, rise=0.0):
    a = math.radians(yaw_deg); cam_d.lens = lens
    cam.location = Vector((target.x + math.sin(a) * dist, target.y - math.cos(a) * dist, target.z + rise))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = os.path.join(OUT, f"{NAME}.{file}.png"); bpy.ops.render.render(write_still=True); print("[render] wrote", sc.render.filepath)
mid = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + H * 0.5))
shot("front", mid, 0, 4.6, 70); shot("side", mid, 90, 4.6, 70); shot("threequarter", mid, 35, 4.6, 70, 0.25)
face = Vector((head.x, head.y - 0.02, head.z + 0.045)); shot("face", face, 12, 1.0, 85, 0.02)
