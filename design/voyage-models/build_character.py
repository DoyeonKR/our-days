"""바다 여행 주인공 후보 — MPFB2(MakeHuman) 로 사람을 만들고, 게임용으로 줄여 GLB 로 내보낸다. 화면 없이 돈다.

쓰기:
  blender -b --python design/voyage-models/build_character.py -- <out_dir> [name]
만드는 것: <out_dir>/<name>.raw.glb(압축 전) · <name>.blend(검수용) · <name>.build.json(수치)

필요: Blender 5.x + MPFB 2.0.18 확장 + 자산 팩(makehuman_system_assets · shirts01 · pants01, 전부 CC0).
MPFB 는 bl_ext.user_default.mpfb 의 서비스(HumanService 등)를 직접 부른다 — 패널 · 오퍼레이터를 거치지 않는다.
"""
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Vector

from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.assetservice import AssetService
from bl_ext.user_default.mpfb.services.objectservice import ObjectService

argv = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.abspath(argv[0]); NAME = argv[1] if len(argv) > 1 else "voyager_f"
os.makedirs(OUT, exist_ok=True)

# ── 무엇을 만드나 ────────────────────────────────────────────────
SPEC = {
    # MakeHuman 큰 틀: gender 0 여자 · 1 남자, age 0.5 = 25살쯤
    "phenotype": {"gender": 0.0, "age": 0.5, "muscle": 0.45, "weight": 0.45, "proportions": 0.6, "height": 0.5, "cupsize": 0.45, "firmness": 0.55,
                  "race": {"asian": 0.7, "caucasian": 0.3, "african": 0.0}},
    "rig": "game_engine",                       # 53뼈(UE 마네킹 이름), IK · 조종 뼈 없음
    "skin": "young_asian_female/young_asian_female.mhmat",
    "parts": {"eyes": "low-poly/low-poly.mhclo", "eyebrows": "eyebrow001/eyebrow001.mhclo", "eyelashes": "eyelashes01/eyelashes01.mhclo", "hair": "ponytail01/ponytail01.mhclo"},
    "clothes": ["toigo_camisole_top/toigo_camisole_top.mhclo", "cortu_jeans_shorts/cortu_jeans_shorts.mhclo"],
}
# 조각마다 삼각형 목표(0 = 그대로) — 합쳐 15k ~ 25k
TRI_BUDGET = {"hair": 5400, "top": 2400}
BODY_BUDGET = {"head": 5200, "hands": 3000, "feet": 1400, "rest": 3200}
# 텍스처 긴 변(px) · 색 손질(곱하는 색 / 채도)
TEX = {"body": 1024, "hair": 1024, "top": 512, "bottom": 512, "eyes": 256, "eyebrows": 256, "eyelashes": 256}
HAIR_TINT = (0.36, 0.30, 0.27)      # 갈색 묶은 머리 → 짙은 머리
TOP_LOOK = {"sat": 0.0, "tint": (0.93, 0.95, 0.94), "gain": 2.3}   # 분홍 무늬 → 흰 민소매(무늬는 옅은 결로 남는다)

log = lambda *a: print("[build]", *a, flush=True)

# ── 빈 장면 ──────────────────────────────────────────────────────
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)

# ── 사람 · 뼈대 · 몸 부속 · 옷 · 살갗 (MPFB 의 deserialize_from_dict 와 같은 순서) ──
base = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=SPEC["phenotype"])
base.name = NAME + ".body"
rig = HumanService.add_builtin_rig(base, SPEC["rig"], import_weights=True)
rig.name = rig.data.name = NAME + ".rig"
parts = {"body": base}
for kind, rel in SPEC["parts"].items():
    path = AssetService.find_asset_absolute_path(rel, asset_subdir=kind)
    if path is None: raise SystemExit(f"asset not found: {kind}/{rel}")
    parts[kind] = HumanService.add_mhclo_asset(path, base, asset_type=kind, subdiv_levels=0, material_type="GAMEENGINE")
for slot, rel in zip(("top", "bottom"), SPEC["clothes"]):
    path = AssetService.find_asset_absolute_path(rel, asset_subdir="clothes")
    if path is None: raise SystemExit(f"asset not found: clothes/{rel}")
    parts[slot] = HumanService.add_mhclo_asset(path, base, asset_type="clothes", subdiv_levels=0, material_type="GAMEENGINE")
HumanService.set_character_skin(AssetService.find_asset_absolute_path(SPEC["skin"], "skins"), base, skin_type="GAMEENGINE", material_instances=False)
log("built", {k: (len(o.data.vertices), len(o.data.polygons), [m.type + ":" + m.name for m in o.modifiers]) for k, o in parts.items()})

# ── 모양을 굳힌다: 모양 키 굽기 → 가림(MASK) 적용 → 나머지 수정자 정리 ──
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)
def activate(o):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
for kind, o in parts.items():
    if o.data.shape_keys: TargetService.bake_targets(o)
    activate(o)
    for m in list(o.modifiers):
        if m.type == "MASK": bpy.ops.object.modifier_apply(modifier=m.name)      # 도우미 면 · 옷 밑에 가려진 몸(delete group)
        elif m.type != "ARMATURE": o.modifiers.remove(m)                          # SUBSURF 등
    o.data.materials.update()
before = {k: tris(o) for k, o in parts.items()}
log("after masks (tris)", before, "sum", sum(before.values()))

# ── 면 줄이기 — 부위마다 따로(얼굴 · 손은 덜). 편집 모드의 decimate 는 고른 면만 줄이고 이음매는 그대로 둔다 ──
REGIONS = {"head": ("head", "neck_"), "hands": ("hand_", "thumb_", "index_", "middle_", "ring_", "pinky_"), "feet": ("foot_", "ball_")}
def region_faces(o):
    """면마다 부위 — 꼭짓점이 전부 같은 부위(가장 센 뼈 기준)면 그 부위, 아니면 rest"""
    bones = set(b.name for b in rig.data.bones); names = {g.index: g.name for g in o.vertex_groups if g.name in bones}; vr = []
    for v in o.data.vertices:
        top = max((g for g in v.groups if g.group in names), key=lambda g: g.weight, default=None); n = names[top.group] if top else ""
        vr.append(next((r for r, pre in REGIONS.items() if n.startswith(pre)), "rest"))
    return [vr[f.vertices[0]] if len(set(vr[i] for i in f.vertices)) == 1 else "rest" for f in o.data.polygons]
def region_tris(o):
    fr = region_faces(o); out = {}
    for f, r in zip(o.data.polygons, fr): out[r] = out.get(r, 0) + len(f.vertices) - 2
    return out
def decimate_selected(o, pick, goal):
    """pick(면 번호) 인 면을 삼각형 goal 개쯤으로"""
    activate(o); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE"); bpy.ops.mesh.select_all(action="DESELECT"); bpy.ops.object.mode_set(mode="OBJECT")
    n = 0
    for f in o.data.polygons:
        f.select = pick(f.index); n += (len(f.vertices) - 2) if f.select else 0
    if n > goal:
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.decimate(ratio=goal / n, use_symmetry=False); bpy.ops.object.mode_set(mode="OBJECT")
    return n
body_regions_before = region_tris(base)
for r, goal in BODY_BUDGET.items():
    fr = region_faces(base); decimate_selected(base, lambda i: fr[i] == r, goal)
body_regions = region_tris(base)
log("body regions (tris)", body_regions_before, "->", body_regions)
for kind, o in parts.items():
    goal = TRI_BUDGET.get(kind, 0)
    if goal and tris(o) > goal: decimate_selected(o, lambda i: True, goal)
after = {k: tris(o) for k, o in parts.items()}
log("after decimate (tris)", after, "sum", sum(after.values()))

# ── 텍스처: 줄이고 색을 손본다 ──
def base_image(o):
    for n in o.data.materials[0].node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image and n.name == "DiffuseTexture": return n.image
    return None
def pixels(img): a = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32); img.pixels.foreach_get(a); return a.reshape(-1, 4)
tex_info = {}
for kind, o in parts.items():
    mat = o.data.materials[0]; mat.name = NAME + "." + kind
    img = base_image(o)
    if img is None: raise SystemExit(f"no diffuse texture on {kind}")
    src = tuple(img.size); lim = TEX[kind]
    if max(src) > lim: img.scale(max(1, round(src[0] * lim / max(src))), max(1, round(src[1] * lim / max(src))))
    if kind in ("hair", "top"):
        p = pixels(img)
        if kind == "hair": p[:, :3] *= np.array(HAIR_TINT, dtype=np.float32)
        else:
            g = (p[:, :3] @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32))[:, None]
            p[:, :3] = np.clip((g + (p[:, :3] - g) * TOP_LOOK["sat"]) * TOP_LOOK["gain"], 0, 1) * np.array(TOP_LOOK["tint"], dtype=np.float32)
        img.pixels.foreach_set(p.ravel()); img.update()
    img.name = NAME + "." + kind; img.pack()
    # 노멀맵 · 따로 둔 알파 노드는 내보내지 않는다(바이트만 는다) — 알파는 바탕색 그림의 알파를 쓴다
    nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); diff = nt.nodes["DiffuseTexture"]
    for l in list(nt.links):
        if l.to_node == bsdf and l.to_socket.name in ("Normal", "Alpha"): nt.links.remove(l)
    for n in list(nt.nodes):
        if n.type in ("NORMAL_MAP",) or (n.type == "TEX_IMAGE" and n != diff): nt.nodes.remove(n)
    opaque = kind in ("body", "eyes", "top", "bottom")
    if not opaque: nt.links.new(diff.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = {"body": 0.62, "hair": 0.55, "eyes": 0.25}.get(kind, 0.85)
    tex_info[kind] = {"source": list(src), "size": list(img.size), "alpha": not opaque}
log("textures", tex_info)

# ── 한 메시로 합친다(재질마다 primitive) — 압축기(glb-compress)가 skin 하나에 배율 하나만 받는다 ──
for kind, o in parts.items():
    me = o.data
    for uv in me.uv_layers[1:]: me.uv_layers.remove(uv)
    me.uv_layers[0].name = "UVMap"
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    # 뼈가 아닌 정점 그룹(도우미 · delete · 부위 이름)은 뺀다
    bones = set(b.name for b in rig.data.bones)
    for g in list(o.vertex_groups):
        if g.name not in bones: o.vertex_groups.remove(g)
order = ["body", "eyes", "top", "bottom", "hair", "eyebrows", "eyelashes"]   # 불투명 먼저
bpy.ops.object.select_all(action="DESELECT")
for k in order: parts[k].select_set(True)
bpy.context.view_layer.objects.active = base
bpy.ops.object.join()
body = base; body.name = body.data.name = NAME
# 정점마다 뼈 4개까지 · 합 1
activate(body)
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
bpy.ops.object.shade_smooth()

# ── 수치 ──
body.data.calc_loop_triangles()
deform = [b for b in rig.data.bones if b.use_deform]
bb = [body.matrix_world @ v.co for v in body.data.vertices]
rest = {}
for b in rig.data.bones:
    h = rig.matrix_world @ b.head_local; t = rig.matrix_world @ b.tail_local; d = (t - h).normalized()
    # Blender(z 위, -y 앞) → 게임(y 위, +x 앞, +z 오른쪽): x_game = -y_b, y_game = z_b, z_game = -x_b
    g = lambda v: [round(-v.y, 4), round(v.z, 4), round(-v.x, 4)]
    rest[b.name] = {"parent": b.parent.name if b.parent else None, "head": g(h), "tail": g(t), "dir": g(d), "len": round((t - h).length, 4)}
stats = {"name": NAME, "spec": SPEC, "blender": bpy.app.version_string, "triangles": len(body.data.loop_triangles), "vertices": len(body.data.vertices),
         "triangles_by_part_before": before, "triangles_by_part": after, "body_regions_before": body_regions_before, "body_regions": body_regions, "bones": len(rig.data.bones), "deform_bones": len(deform),
         "height_m": round(max(v.z for v in bb) - min(v.z for v in bb), 4), "textures": tex_info, "rest_game_axes": rest,
         "materials": [m.name for m in body.data.materials]}
log("stats", {k: v for k, v in stats.items() if k not in ("rest_game_axes", "spec")})

# ── 내보내기 ──
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, NAME + ".blend"))
bpy.ops.object.select_all(action="DESELECT"); body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
want = dict(filepath=os.path.join(OUT, NAME + ".raw.glb"), export_format="GLB", use_selection=True, export_apply=False, export_yup=True,
            export_texcoords=True, export_normals=True, export_tangents=False, export_materials="EXPORT", export_image_format="AUTO",
            export_skins=True, export_def_bones=True, export_all_influences=False, export_morph=False, export_animations=False,
            export_cameras=False, export_lights=False, export_extras=False, export_vertex_color="NONE", export_attributes=False)
known = set(p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties)
skipped = sorted(k for k in want if k not in known)
if skipped: log("exporter does not know", skipped)
bpy.ops.export_scene.gltf(**{k: v for k, v in want.items() if k in known})
stats["raw_glb_bytes"] = os.path.getsize(want["filepath"])
json.dump(stats, open(os.path.join(OUT, NAME + ".build.json"), "w"), indent=1)
log("DONE", want["filepath"], stats["raw_glb_bytes"])
