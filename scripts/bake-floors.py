"""Bakes the light on the study's and front desk's floors, under the furniture as it stands:
blender -b -P bake-floors.py -- <dump.json from dump-room.js> <out dir> [samples]
then: python3 encode-light.py --level <out dir> ../public/light study desk"""
import bpy, json, sys, time
import numpy as np

src, out, *rest = sys.argv[sys.argv.index("--") + 1:]
data = json.load(open(src))
FLOORS = {"study": (-21.82, -0.18, -11.82, 3.82), "desk": (0.18, 21.82, -11.82, 3.82)}  # x0, x1, z0, z1, as in Studio.jsx and Desk.jsx
W, H = 1536, 1112

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "METAL"
prefs.get_devices()
for d in prefs.devices: d.use = d.type == "METAL"
scene.cycles.device = "GPU"
scene.cycles.samples = int(rest[0]) if rest else 256
scene.cycles.sample_clamp_indirect = 3

def material(name, v):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes["Principled BSDF"].inputs
    n["Base Color"].default_value = (*v, 1)
    n["Specular IOR Level"].default_value = 0
    return m

def mesh(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o

p = np.array(data["pos"], dtype=np.float64).reshape(-1, 3)
p = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)
mesh("things", p.tolist(), np.arange(len(p)).reshape(-1, 3).tolist(), material("things", (0.3, 0.24, 0.19)))
for x0, x1 in ((-22, 0), (0, 22)):  # ceilings, in case the dump was taken from outside
    mesh("lid", [(x0, 12, 4.7), (x1, 12, 4.7), (x1, -4, 4.7), (x0, -4, 4.7)], [(0, 1, 2, 3)], material("lid", (0.5, 0.45, 0.38)))
for i, l in enumerate(data["lamps"]):
    b = bpy.data.lights.new(f"l{i}", "POINT")
    b.energy, b.color, b.shadow_soft_size = l["power"] * 40, l["color"], 0.16
    o = bpy.data.objects.new(f"l{i}", b)
    x, y, z = l["at"]
    o.location = (x, -z, y)
    scene.collection.objects.link(o)

floors = []
for name, (x0, x1, z0, z1) in FLOORS.items():
    o = mesh(name, [(x0, -z1, 0.024), (x1, -z1, 0.024), (x1, -z0, 0.024), (x0, -z0, 0.024)], [(0, 1, 2, 3)], material(name, (0.2, 0.13, 0.09) if name == "study" else (0.5, 0.46, 0.4)))
    o.data.uv_layers.new(name="light").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    floors.append(o)
for o in floors:
    t = time.time()
    img = bpy.data.images.new(o.name, W, H, float_buffer=True, is_data=True)
    nt = o.data.materials[0].node_tree
    n = nt.nodes.new("ShaderNodeTexImage")
    n.image = img
    nt.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    px = np.empty(W * H * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    np.save(f"{out}/{o.name}.npy", px.reshape(H, W, 4)[::-1, :, :3])
    print(f"BAKED {o.name} {time.time() - t:.0f}s", flush=True)
