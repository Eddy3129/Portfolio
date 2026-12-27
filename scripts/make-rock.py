# The scholar's rock on the study's long table: a tall limestone, thin at the foot, eaten through by water. Run:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/make-rock.py -- public/scans/rock.glb
import bpy, sys, random, math
from mathutils import Vector, noise
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(11)
out = sys.argv[sys.argv.index("--") + 1]
def ball(p, r, s=(1, 1, 1), sub=4):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=p); o = bpy.context.object; o.scale = s
    bpy.ops.object.transform_apply(scale=True, location=True); return o
# the mass: lobes climbing a leaning, twisting line, heavier above than below
lobes = []
for i in range(15):
    t = i / 14; a = t * 5.2
    lobes.append(ball((math.sin(a) * .1 * (.4 + t) + .06 * t, math.cos(a) * .06, .06 + t * .84), .1 + .085 * math.sin(math.pi * min(1, t * .8 + .18)) + random.uniform(-.02, .03), (1.15, .72, random.uniform(.8, 1.2))))
for p, r in (((.24, .02, .66), .1), ((-.2, 0, .8), .09), ((.16, .03, .34), .075), ((-.1, 0, .97), .07)): lobes.append(ball(p, r, (1.2, .7, 1)))
bpy.ops.object.select_all(action="DESELECT")
for o in lobes: o.select_set(True)
bpy.context.view_layer.objects.active = lobes[0]; bpy.ops.object.join(); rock = bpy.context.object
def remesh(v):
    m = rock.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = v; bpy.context.view_layer.objects.active = rock; bpy.ops.object.modifier_apply(modifier="r")
remesh(.012)
# the holes: right through, and hollows that don't get there
for i, (x, z, r) in enumerate(((.07, .6, .06), (-.09, .72, .048), (.17, .76, .042), (-.02, .43, .042), (.05, .87, .036), (-.05, .24, .03), (.2, .55, .028))):
    c = ball((x, 0, z), r, (1, 5, random.uniform(.8, 1.5)))
    c.rotation_euler = (0, 0, 0); m = rock.modifiers.new("b", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = c; m.solver = "EXACT"
    bpy.context.view_layer.objects.active = rock; bpy.ops.object.modifier_apply(modifier="b"); bpy.data.objects.remove(c)
remesh(.0075)
for _ in range(1):
    s = rock.modifiers.new("s", "SMOOTH"); s.factor = .6; s.iterations = 5; bpy.ops.object.modifier_apply(modifier="s")
# the surface: folds, pits and fine wrinkles
rock.data.update()
for v in rock.data.vertices:
    p = v.co; n = v.normal
    fold = noise.fractal(p * 7 + Vector((3, 1, 7)), 1, 2.1, 4)
    pit = max(0, noise.noise(p * 22 + Vector((9, 2, 4))) - .12)
    wrinkle = abs(noise.noise(Vector((p.x * 30, p.y * 30, p.z * 12))))
    v.co = p + n * (fold * .022 - pit * .034 - (1 - wrinkle) ** 6 * .006)
d = rock.modifiers.new("d", "DECIMATE"); d.ratio = min(1, 15000 / len(rock.data.polygons) / 2); bpy.ops.object.modifier_apply(modifier="d")
for p in rock.data.polygons: p.use_smooth = True
# darker in the hollows: how far each point is walled in, kept as a colour
from mathutils.bvhtree import BVHTree
tree = BVHTree.FromObject(rock, bpy.context.evaluated_depsgraph_get()); rays = []
for i in range(48):
    z = 1 - (i + .5) / 48; a = i * 2.39996; r = math.sqrt(1 - z * z); rays.append(Vector((r * math.cos(a), r * math.sin(a), z)))
col = rock.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
for v in rock.data.vertices:
    q = v.normal.to_track_quat("Z", "Y"); hit = sum(1 for r in rays if tree.ray_cast(v.co + v.normal * .003, q @ r, .3)[0])
    k = (1 - hit / 48) ** 1.3; g = .55 + .45 * noise.noise(v.co * 9); vein = max(0, 1 - abs(noise.noise(v.co * 5 + Vector((5, 5, 5)))) * 16)
    base = Vector((.40, .385, .35)).lerp(Vector((.56, .54, .49)), g).lerp(Vector((.8, .78, .72)), vein * .5)
    col.data[v.index].color = (*(base * (.22 + .78 * k)), 1)
m = bpy.data.materials.new("rock"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = .72
a = nt.nodes.new("ShaderNodeVertexColor"); a.layer_name = "Color"; nt.links.new(a.outputs[0], b.inputs[0]); rock.data.materials.clear(); rock.data.materials.append(m)
print("TRIS", sum(len(p.vertices) - 2 for p in rock.data.polygons))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False, export_vertex_color="MATERIAL", export_texcoords=False, export_yup=True)
