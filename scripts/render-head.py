# The robot's head for the "look around" hint: YAWS turns by TILTS tilts, on one
# sheet (public/hud/head.webp, read by components/centre/LookHint.jsx). Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/render-head.py -- <empty folder> [one frame to try]
# then: python3 scripts/render-head.py <folder>
import sys, math, os
YAWS, TILTS, SIZE = 17, 3, 208
if "--" not in sys.argv:
    from PIL import Image
    d = sys.argv[1]
    sheet = Image.new("RGBA", (YAWS * SIZE, TILTS * SIZE))
    for r in range(TILTS):
        for c in range(YAWS): sheet.paste(Image.open(f"{d}/{r}-{c}.png").convert("RGBA").resize((SIZE, SIZE), Image.LANCZOS), (c * SIZE, r * SIZE))
    out = os.path.join(os.path.dirname(__file__), "../public/hud/head.webp")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sheet.save(out, quality=82, method=6)
    print(os.path.getsize(out) // 1024, "KB")
    sys.exit()

import bpy
from mathutils import Vector
args = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def mat(name, color, rough, metal=0, glow=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    if glow: b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = glow
    return m
SHELL, FRAME, GLASS = mat("shell", (.62, .59, .55), .34, 0, 0, .3), mat("frame", (.022, .025, .03), .4, .6), mat("glass", (.004, .004, .006), .06, 0, 0, 1)
STEEL, BRASS, LAMP = mat("steel", (.55, .57, .6), .25, 1), mat("brass", (.6, .4, .16), .28, 1), mat("lamp", (1, .46, .08), .4, 0, 9)

head = bpy.data.objects.new("head", None); scene.collection.objects.link(head)
def own(o, m, parent=head, smooth=True):
    o.data.materials.append(m); o.parent = parent
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o
# the skull: a rounded box of an egg; it faces -y. A point of it by longitude (0 in front) and latitude
def skin(lon, lat, k=1.0):
    f = lambda v, e: math.copysign(abs(v) ** e, v)
    x, y, z = f(math.cos(lat), .82) * f(math.sin(lon), .86), -f(math.cos(lat), .82) * f(math.cos(lon), .86), f(math.sin(lat), .82)
    chin = 1 - .24 * max(0, -z) ** 1.5 # narrower toward the jaw
    return (x * .8 * chin * k, y * .95 * (1 - .1 * max(0, -z)) * k, z * k)
# a plate of the shell between two longitudes and two latitudes, with thickness and eased edges
def plate(name, lon, lat, m, k=1.0, thick=.05, n=(48, 32), bevel=.014, shape=None):
    vs, fs = [], []
    for j in range(n[1] + 1):
        for i in range(n[0] + 1):
            u, v = i / n[0], j / n[1]
            a, b = lon[0] + (lon[1] - lon[0]) * u, lat[0] + (lat[1] - lat[0]) * v
            if shape: a, b = shape(a, b, u, v)
            vs.append(skin(a, b, k))
    w = n[0] + 1
    for j in range(n[1]):
        for i in range(n[0]): fs.append((j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); own(o, m)
    s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = thick; s.offset = -1
    b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"; b.angle_limit = math.radians(50)
    return o
P = math.pi; d = math.radians
plate("inner", (-P, P), (d(-88), d(88)), FRAME, .945, .02, (72, 48), 0)
# the visor wraps the face; its ends taper toward the ears
taper = lambda a, b, u, v: (a, d(9) + (b - d(9)) * (1 - .42 * abs(2 * u - 1) ** 3))
plate("visor", (d(-74), d(74)), (d(-15), d(31)), GLASS, .985, .05, (72, 24), .02, taper)
# the shell: brow and crown in two halves with a seam between, the back, the cheeks and jaw
brow = lambda a, b, u, v: (a, max(b, d(9) + d(26) * (1 - .42 * min(1, abs(a) / d(74)) ** 3)) if v == 0 else b)
for s in (-1, 1):
    side = lambda x0, x1: (x0, x1) if s > 0 else (-x1, -x0)
    plate("crown", side(d(1.1), d(78)), (d(12), d(86)), SHELL, 1.0, .05, (40, 36), .012, lambda a, b, u, v: (a, (d(9) + d(26) * (1 - .42 * min(1, abs(a) / d(74)) ** 3)) * (1 - v) + d(86) * v))
    plate("back", side(d(80.5), d(178.9)), (d(-34), d(86)), SHELL, 1.0, .05, (40, 36), .012)
    plate("cheek", side(d(30), d(78)), (d(-52), d(-10)), SHELL, 1.0, .05, (30, 20), .012, lambda a, b, u, v: (a, d(-52) * (1 - v) + (d(9) - d(28) * (1 - .42 * min(1, abs(a) / d(74)) ** 3)) * v))
plate("chin", (d(-27.5), d(27.5)), (d(-58), d(-20)), SHELL, 1.0, .05, (30, 20), .012)
# a grille of three slots in the chin
def cyl(r, h, loc, rot, m, parent=head, seg=64, bev=.01):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=seg)
    o = bpy.context.object; own(o, m, parent)
    b = o.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 3; b.limit_method = "ANGLE"
    bpy.ops.object.shade_auto_smooth(angle=d(40))
    return o
for i in range(3):
    x, y, z = skin(0, d(-31 - i * 6.5), 1.0)
    cyl(.012, .2 - i * .03, (x, y - .001, z), (0, P / 2, 0), FRAME, bev=.004)
# eyes: two lit rings behind the visor's glass
for s in (-1, 1):
    x, y, z = skin(d(23) * s, d(9), .992)
    n = Vector(skin(d(23) * s, d(9), 1.02)) - Vector((x, y, z))
    rot = n.to_track_quat("Z", "Y").to_euler()
    bpy.ops.mesh.primitive_torus_add(major_radius=.088, minor_radius=.0135, location=(x, y, z), rotation=rot, major_segments=64)
    own(bpy.context.object, LAMP)
    cyl(.03, .012, (x, y, z), rot, LAMP, bev=.003)
    # ears: a graphite hub, a brass ring, a steel cap
    e = skin(d(90) * s, d(4), 1.0)[0]
    cyl(.25, .1, (e - s * .01, .02, .04), (0, P / 2, 0), FRAME)
    cyl(.205, .13, (e, .02, .04), (0, P / 2, 0), BRASS)
    cyl(.185, .15, (e + s * .006, .02, .04), (0, P / 2, 0), SHELL, bev=.025)
    cyl(.05, .165, (e + s * .008, .02, .04), (0, P / 2, 0), STEEL)
# the neck doesn't turn: a graphite column in rings, two pistons, a collar
cyl(.3, .9, (0, .1, -1.15), (0, 0, 0), FRAME, None)
for i in range(4): cyl(.33, .05, (0, .1, -.93 - i * .13), (0, 0, 0), STEEL if i % 2 else FRAME, None, bev=.015)
for s in (-1, 1): cyl(.045, .8, (s * .4, .08, -1.15), (0, s * d(8), 0), STEEL, None)
cyl(.66, .2, (0, .1, -1.52), (0, 0, 0), SHELL, None, bev=.06)

def light(loc, size, power, color):
    l = bpy.data.lights.new("l", "AREA"); l.size = size; l.energy = power; l.color = color
    o = bpy.data.objects.new("l", l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o)
light((-3, -4, 4), 2.5, 420, (1, .86, .68)); light((4, -2.5, 1), 1.6, 110, (.75, .85, 1)); light((2.5, 4, 3), 2, 420, (1, .8, .55)); light((-4, 3, .5), 1.5, 150, (1, .8, .6))
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.05, .045, .04, 1)
c = bpy.data.cameras.new("c"); c.lens = 104; cam = bpy.data.objects.new("c", c); cam.location = (0, -8.2, .25); scene.collection.objects.link(cam); scene.camera = cam
cam.rotation_euler = (Vector((0, 0, -.3)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.render.engine = "CYCLES"; scene.render.film_transparent = True; scene.cycles.samples = 48; scene.cycles.use_denoising = True
prefs = bpy.context.preferences.addons["cycles"].preferences; prefs.compute_device_type = "METAL"; prefs.get_devices()
for dev in prefs.devices: dev.use = True
scene.cycles.device = "GPU"
scene.render.resolution_x = scene.render.resolution_y = SIZE * 2
scene.render.image_settings.file_format = "PNG"; scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
for r in range(TILTS):
    for q in range(YAWS):
        if len(args) > 1 and args[1] != f"{r}-{q}": continue
        head.rotation_euler = (d((1 - r) * -16), 0, d((q / (YAWS - 1) * 2 - 1) * 58))
        scene.render.filepath = f"{args[0]}/{r}-{q}.png"; bpy.ops.render.render(write_still=True)
