"""Bakes the museum's light with Cycles: blender -b -P bake-museum.py -- <scene.json> <out dir> [samples]
Each atlas is written as a float .npy of the light falling on it (what a white surface would show there)."""
import bpy, json, sys, time
import numpy as np
from mathutils import Vector

src, out, *rest = sys.argv[sys.argv.index("--") + 1:]
samples = int(rest[0]) if rest else 64
data = json.load(open(src))
ALBEDO = {"oak": (0.15, 0.1, 0.07), "stone": (0.72, 0.6, 0.42), "plaster": (0.78, 0.74, 0.67), "dark": (0.05, 0.045, 0.04), "concrete": (0.55, 0.53, 0.49)}
Y = lambda p: (p[0], -p[2], p[1])  # three.js is y up, Blender z up

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices: d.use = d.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = samples
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 6
scene.cycles.sample_clamp_indirect = 4
scene.world = bpy.data.worlds.new("w")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.85, 0.8, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.05

def material(name, rgb):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"].inputs
    n["Base Color"].default_value = (*rgb, 1)
    n["Roughness"].default_value = 1
    n["Specular IOR Level"].default_value = 0
    return m

def mesh(name, g, mat):
    p = np.array(g["position"]).reshape(-1, 3)
    f = np.array(g["index"]).reshape(-1, 3)
    me = bpy.data.meshes.new(name)
    me.from_pydata([Y(v) for v in p], [], f.tolist())
    if g.get("uv1"):
        uv = np.array(g["uv1"]).reshape(-1, 2)[f.reshape(-1)]
        me.uv_layers.new(name="light").data.foreach_set("uv", uv.reshape(-1))
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o

targets = {}
for s in data["surfaces"]:
    targets.setdefault(s["atlas"], []).append(mesh(s["name"], s, material(s["name"], ALBEDO[s["material"]])))
for i, b in enumerate(data["boxes"]): mesh(f"box{i}", b, material(f"box{i}", (b["albedo"],) * 3))

def lamp(kind, name, at, aim, power, color, **kw):
    l = bpy.data.lights.new(name, kind)
    l.energy, l.color = power, color
    for k, v in kw.items(): setattr(l, k, v)
    o = bpy.data.objects.new(name, l)
    o.location = Y(at)
    o.rotation_euler = (Vector(Y(aim)) - Vector(Y(at))).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)

for i, l in enumerate(data["lamps"]):
    lamp("SPOT", f"spot{i}", l["from"], l["to"], l["power"], (1, 0.87, 0.71), spot_size=l["size"], spot_blend=l["blend"], shadow_soft_size=0.07)
for i, s in enumerate(data["slots"]):
    # daylight through the slot, and the reflector under it that throws it back over the vault
    lamp("AREA", f"day{i}", (s["x"], s["y"], s["z"]), (s["x"], 0, s["z"]), 170, (0.93, 0.97, 1), shape="RECTANGLE", size=s["w"], size_y=s["d"])
    lamp("AREA", f"up{i}", (s["x"], s["y"] - 0.75, s["z"]), (s["x"], 99, s["z"]), 300, (0.95, 0.97, 1), shape="RECTANGLE", size=s["w"], size_y=1.1)

scene.render.bake.margin = 6
for name, objs in targets.items():
    t, size = time.time(), data["atlas"][name]["size"]
    img = bpy.data.images.new(name, size, size, float_buffer=True, is_data=True)
    for o in objs:
        nt = o.data.materials[0].node_tree
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        nt.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    scene.render.bake.use_clear = True
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    np.save(f"{out}/{name}.npy", px.reshape(size, size, 4)[::-1, :, :3])
    print(f"BAKED {name} {size}px {time.time() - t:.0f}s", flush=True)
