# The lift you arrive in (components/home/Ride.jsx), rendered from inside: the cab with its doorway left clear, and one
# leaf of its doors, both lit by the same lamps. The page slides the leaves and moves what is behind their glass.
#   blender -b -P scripts/render-lift.py -- <out folder> [samples] [height]
# then: for f in cab doors; do cwebp -q 84 -alpha_q 90 <out>/$f.png -o public/lift/$f.webp; done
import bpy, sys, math, os
from mathutils import Vector
given = sys.argv[sys.argv.index("--") + 1:]
out, samples, H = given[0], int((given + ["", ""])[1] or 96), int((given + ["", ""])[2] or 1200)
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
OW, OH, WALL, CEIL, BACK = 1.36, 2.35, 1.5, 2.95, 3.0  # the doorway; half the cab's width; its height; its depth

def mat(name, color, rough, metal=0.0, emit=0, image=None, scale=1.0, coat=0.0, brushed=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.06
    if emit: b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    c = n.new("ShaderNodeTexCoord")
    if image:
        t = n.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(os.path.join(ROOT, "public/textures", image)); t.projection = "BOX"; t.projection_blend = 0.1
        mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (scale,) * 3
        mix = n.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1; mix.inputs["B"].default_value = (*color, 1)
        l.new(n.new("ShaderNodeNewGeometry").outputs["Position"], mp.inputs[0]); l.new(mp.outputs[0], t.inputs[0]); l.new(t.outputs[0], mix.inputs["A"]); l.new(mix.outputs["Result"], b.inputs["Base Color"])
    if metal > 0.5:  # years of polishing: uneven roughness, and fine lines where it is brushed
        t = n.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 5; t.inputs["Detail"].default_value = 8
        mp = n.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (60, 60, 0.6) if brushed else (1, 1, 1)
        r = n.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = rough * 0.7; r.inputs["To Max"].default_value = rough * 1.5
        l.new(c.outputs["Object"], mp.inputs[0]); l.new(mp.outputs[0], t.inputs[0]); l.new(t.outputs[0], r.inputs["Value"]); l.new(r.outputs[0], b.inputs["Roughness"])
    return m
BRASS = mat("brass", (0.83, 0.56, 0.24), 0.2, 1.0)
DULL = mat("dull", (0.42, 0.27, 0.12), 0.34, 1.0, brushed=True)
DARK = mat("dark", (0.05, 0.036, 0.026), 0.3, 0.85, brushed=True)
WOOD = mat("wood", (0.5, 0.4, 0.33), 0.32, image="rosewood.webp", scale=0.9, coat=0.7)
GREEN = mat("green", (0.018, 0.05, 0.038), 0.25, coat=0.8)
BLACK = mat("black", (0.012, 0.011, 0.01), 0.25, coat=0.5)
FLOOR = mat("floor", (0.55, 0.5, 0.45), 0.18, image="terrazzo-color.webp", scale=0.6, coat=0.4)
OPAL = mat("opal", (1.0, 0.72, 0.42), 0.5, emit=5)
IVORY = mat("ivory", (0.85, 0.76, 0.58), 0.5)

cab, doors = [], []
def add(o, m, group, bevel=0.0):
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3
        for p in o.data.polygons: p.use_smooth = True
    group.append(o); return o
# x right, y away from the viewer (the wall's face at y = 0), z up
def box(x0, x1, y0, y1, z0, z1, m, g=cab, bevel=0.003):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); o = bpy.context.object
    o.scale = (x1 - x0, y1 - y0, z1 - z0); bpy.ops.object.transform_apply(location=False, scale=True); return add(o, m, g, bevel)
def slab(pts, y0, y1, m, g=cab, bevel=0.002):  # a flat shape given in x, z
    me = bpy.data.meshes.new("s"); n = len(pts)
    a = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[(i + 1) % n][0] * pts[i][1] for i in range(n))
    if a < 0: pts = pts[::-1]
    me.from_pydata([(x, y0, z) for x, z in pts] + [(x, y1, z) for x, z in pts], [], [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)])
    o = bpy.data.objects.new("s", me); S.collection.objects.link(o); return add(o, m, g, bevel)
def ring(cx, cz, r0, r1, a0, a1, y0, y1, m, g=cab, n=48):
    A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
    return slab([(cx + math.cos(a) * r1, cz + math.sin(a) * r1) for a in A] + [(cx + math.cos(a) * r0, cz + math.sin(a) * r0) for a in reversed(A)], y0, y1, m, g, 0.0015)
def ball(x, y, z, r, m, g=cab, s=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=40, ring_count=20); o = bpy.context.object; o.scale = s
    for p in o.data.polygons: p.use_smooth = True
    return add(o, m, g)

# ---- the cab ----
hw = OW / 2
for s in (-1, 1):
    a, b = sorted((s * hw, s * WALL))
    box(a, b, 0, 0.1, 0, CEIL, WOOD)
    # stepped brass round the doorway, each step standing further out
    for i, (w0, w1, d, m) in enumerate([(0.0, 0.03, 0.05, BRASS), (0.03, 0.055, 0.032, BLACK), (0.055, 0.085, 0.024, BRASS), (0.1, 0.108, 0.012, BRASS)]):
        a, b = sorted((s * (hw + w0), s * (hw + w1))); box(a, b, -d, 0.06 if i == 0 else 0.0, 0, OH + w1, m)
    # an opal light in a brass holder either side
    x = s * (hw + 0.36)
    for k in (-1, 0, 1): box(x + k * 0.05 - 0.017, x + k * 0.05 + 0.017, -0.055 if k == 0 else -0.04, -0.01, 1.32 - (0.06 if k == 0 else 0), 1.98 + (0.1 if k == 0 else 0), OPAL, bevel=0.012)
    for z, h in ((1.22, 0.035), (1.255, 0.02), (1.65, 0.02), (2.1, 0.02)): box(x - 0.1, x + 0.1, -0.062, 0, z, z + h, BRASS)
    slab([(x - 0.09, 1.22), (x + 0.09, 1.22), (x + 0.02, 1.02), (x - 0.02, 1.02)], -0.05, 0, BRASS)
    slab([(x - 0.09, 2.12), (x + 0.09, 2.12), (x + 0.02, 2.26), (x - 0.02, 2.26)], -0.04, 0, BRASS)
    # below, a panel of green lacquer in a brass bead
    a, b = sorted((s * (hw + 0.16), s * (WALL - 0.12))); box(a, b, -0.008, 0, 0.3, 0.9, BRASS); box(a + 0.012, b - 0.012, -0.012, 0, 0.312, 0.888, GREEN)
    # the side walls: rosewood in tall bays between brass fillets, a handrail, a glimpse of mirror
    box(*sorted((s * WALL, s * (WALL + 0.1))), -BACK, 0.1, 0, CEIL, WOOD)
    for y in (-0.08, -0.72, -1.36, -2.0, -2.64):
        for d in (0, 0.03, 0.06): box(*sorted((s * WALL, s * (WALL - 0.014))), y - d - 0.012, y - d, 0.14, CEIL - 0.2, BRASS)
    for y in (-0.44, -1.08, -1.72, -2.36): box(*sorted((s * WALL, s * (WALL - 0.01))), y - 0.2, y + 0.2, 0.3, 0.86, GREEN)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=BACK - 0.2, location=(s * (WALL - 0.09), -BACK / 2, 1.0), rotation=(math.pi / 2, 0, 0), vertices=40); add(bpy.context.object, BRASS, cab)
    for y in (-0.3, -1.0, -1.7, -2.4): box(*sorted((s * WALL, s * (WALL - 0.09))), y - 0.012, y + 0.012, 0.985, 1.005, BRASS)
box(-WALL, WALL, -BACK, 0.1, -0.05, 0, FLOOR)
box(-hw, hw, -0.02, 0.1, 0, 0.006, DULL)
box(-hw, hw, 0, 0.1, OH, CEIL, WOOD)
box(-hw - 0.085, hw + 0.085, -0.024, 0, OH + 0.055, OH + 0.085, BRASS); box(-hw - 0.055, hw + 0.055, -0.032, 0, OH + 0.03, OH + 0.055, BLACK); box(-hw - 0.03, hw + 0.03, -0.05, 0.06, OH, OH + 0.03, BRASS)
box(-WALL, WALL, -BACK, 0.1, CEIL, CEIL + 0.05, IVORY)
box(-WALL, WALL, -0.03, 0, 0, 0.14, BLACK); box(-WALL, WALL, -0.034, 0, 0.14, 0.155, BRASS)
for i, z in enumerate((CEIL - 0.05, CEIL - 0.1, CEIL - 0.14)): box(-WALL, WALL, -0.09 + i * 0.03, 0, z, z + 0.036, BRASS)
box(-WALL, WALL, -BACK - 0.05, -BACK, 0, CEIL, WOOD)
box(-0.55, 0.55, -2.1, -0.9, CEIL - 0.02, CEIL - 0.005, OPAL)  # the ceiling light

# the dial over the door: a half round of ivory, its floors marked, rays above. The needle is the page's
DZ = OH + 0.15
ring(0, DZ, 0.0, 0.3, 0, math.pi, -0.03, 0, IVORY); ring(0, DZ, 0.3, 0.33, 0, math.pi, -0.045, 0, BRASS); ring(0, DZ, 0.345, 0.353, 0, math.pi, -0.03, 0, BRASS)
box(-0.36, 0.36, -0.045, 0, DZ - 0.03, DZ, BRASS)
for i in range(29):
    a = math.pi * (0.06 + 0.88 * i / 28); big = i % 7 == 0; r0, w = (0.235 if big else 0.262), (0.004 if big else 0.0018)
    c, sn = math.cos(a), math.sin(a)
    slab([(c * r + sn * w * k, DZ + sn * r - c * w * k) for r, k in ((r0, 1), (0.288, 1), (0.288, -1), (r0, -1))], -0.032, -0.029, BLACK, bevel=0)
for i, t in enumerate(["G", "1", "2", "3", "4"]):
    a = math.pi * (0.94 - 0.88 * i / 4)
    c = bpy.data.curves.new(t, "FONT"); c.body = t; c.size = 0.062; c.align_x = "CENTER"; c.align_y = "CENTER"; c.extrude = 0.0008
    o = bpy.data.objects.new(t, c); o.location = (math.cos(a) * 0.195, -0.0315, DZ + 0.012 + math.sin(a) * 0.195); o.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(o); c.materials.append(BLACK); cab.append(o)
# the buttons, on a plate at the right
px = hw + 0.62
box(px - 0.06, px + 0.06, -0.01, 0, 1.12, 1.62, BRASS)
for i in range(5): ball(px, -0.012, 1.2 + i * 0.085, 0.02, OPAL if i == 4 else IVORY, s=(1, 0.5, 1))

# ---- the doors: two leaves of dark bronze, a scallop fanned from where they meet, tall panes of glass ----
Y = 0.05
def leaf(s):
    g = doors
    X = lambda x: s * x
    def bx(x0, x1, y0, y1, z0, z1, m, bevel=0.003): return box(*sorted((X(x0), X(x1))), y0, y1, z0, z1, m, g, bevel)
    wx0, wx1, wz0, wz1 = 0.2, 0.5, 1.06, 2.0  # the pane
    for a in ((0, wx0, 0, OH), (wx1, hw + 0.03, 0, OH), (wx0, wx1, 0, wz0), (wx0, wx1, wz1, OH)): bx(a[0], a[1], Y, Y + 0.035, a[2], a[3], DARK, 0)
    for d, w, m in ((0.0, 0.018, BRASS), (0.026, 0.01, DULL), (0.046, 0.006, BRASS)):  # stepped frame
        x0, x1, z0, z1, t = wx0 - d, wx1 + d, wz0 - d, wz1 + d, 0.02 - d * 0.25
        bx(x0 - w, x0, Y - t, Y + 0.03, z0 - w, z1 + w, m); bx(x1, x1 + w, Y - t, Y + 0.03, z0 - w, z1 + w, m); bx(x0, x1, Y - t, Y + 0.03, z0 - w, z0, m); bx(x0, x1, Y - t, Y + 0.03, z1, z1 + w, m)
    # bars across the pane, like a rising stair
    for x, z1_ in ((0.275, 1.52), (0.35, 1.72), (0.425, 1.92)): bx(x - 0.004, x + 0.004, Y - 0.008, Y + 0.012, wz0, z1_, BRASS, 0.001)
    for k, z in enumerate((1.52, 1.72, 1.92)): bx(0.275 + k * 0.075 - 0.004, wx1, Y - 0.008, Y + 0.012, z - 0.004, z + 0.004, BRASS, 0.001)
    # the scallop below
    c0 = 0.1; R = 0.62; n = 7
    for i in range(n):
        a0, a1 = math.pi / 2 * (i + 0.06) / n, math.pi / 2 * (i + 0.94) / n
        for r0, r1, y, m in ((0.13, R - 0.03, 0.012, DULL if i % 2 else BRASS),):
            pts = [(r0, a0), (r0, a1)] + [(r1 + 0.03 * math.sin(math.pi * j / 8), a1 + (a0 - a1) * j / 8) for j in range(9)]
            slab([(X(math.cos(a) * r + 0.004), c0 + math.sin(a) * r) for r, a in pts], Y - y, Y, m, g, 0.005)
    ring(0, c0, R + 0.02, R + 0.034, *( (0.006, math.pi / 2 - 0.006) if s > 0 else (math.pi / 2 + 0.006, math.pi - 0.006)), Y - 0.014, Y, BRASS, g)
    ring(0, c0, 0.02, 0.11, *((0.03, math.pi / 2 - 0.03) if s > 0 else (math.pi / 2 + 0.03, math.pi - 0.03)), Y - 0.018, Y, BRASS, g)
    for z, h in ((0.03, 0.03), (0.8, 0.012), (0.83, 0.006), (2.14, 0.006), (2.16, 0.012), (2.27, 0.03)): bx(0.004, hw + 0.03, Y - 0.01, Y, z, z + h, BRASS)
    for k in range(3): bx(0.03 + k * 0.03, 0.042 + k * 0.03, Y - 0.012, Y, 0.86, 2.13, BRASS if k == 1 else DULL)  # reeds by the seam
    bx(0.0015, 0.016, Y - 0.016, Y + 0.03, 0, OH, BRASS)
    for k in range(9): slab([(X(0.06 + k * 0.066), 2.19), (X(0.06 + k * 0.066 + 0.05), 2.19), (X(0.06 + k * 0.066 + 0.025), 2.25)], Y - 0.008, Y, DULL, g)
for s in (-1, 1): leaf(s)

# ---- light, camera ----
def area(loc, to, size, power, color):
    l = bpy.data.lights.new("a", "AREA"); l.shape = "RECTANGLE"; l.size, l.size_y = size; l.energy = power; l.color = color
    o = bpy.data.objects.new("a", l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; S.collection.objects.link(o)
area((0, -1.5, CEIL - 0.03), (0, -1.5, 0), (1.1, 1.2), 34, (1, 0.8, 0.56))
area((0, -2.8, 1.9), (0, 0, 1.0), (2.2, 0.5), 9, (1, 0.78, 0.55))
w = bpy.data.worlds.new("w"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1); S.world = w
D, HALF = 2.35, 1.5
c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); S.collection.objects.link(o); S.camera = o
o.location = (0, -D, 1.5); o.rotation_euler = (math.pi / 2, 0, 0); c.sensor_fit = "VERTICAL"; c.angle = 2 * math.atan(HALF / D); c.clip_start = 0.01
S.render.engine = "CYCLES"; S.cycles.samples = samples; S.cycles.use_denoising = True; S.cycles.max_bounces = 8
try:
    p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices()
    for d in p.devices: d.use = True
    S.cycles.device = "GPU"
except Exception as e: print("cpu", e)
S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = H * 2, H; S.render.image_settings.color_mode = "RGBA"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
def shoot(name, seen):
    for x in cab + doors: x.visible_camera = x in seen
    S.render.filepath = os.path.join(out, name + ".png"); bpy.ops.render.render(write_still=True)
shoot("cab", cab)
shoot("doors", doors)
