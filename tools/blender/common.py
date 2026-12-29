import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Quaternion
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
TEX = ROOT + '/public/textures'
XMAS = os.environ.get('JB_EDITION') == 'xmas'   # рождественские текстуры лежат в textures/xmas и перекрывают общие
def texfile(k): p = f'{TEX}/xmas/{k}.webp'; return p if XMAS and os.path.exists(p) else f'{TEX}/{k}.webp'
pi, sin, cos = math.pi, math.sin, math.cos

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'

# ---------------------------------------------------------------- materials
BASE = {'wax': ('e8d9b4', .55, 0), 'black': ('0b0809', .24, 0), 'skin': ('d8a988', .5, 0), 'gem_r': ('8a0612', .06, 0), 'gem_b': ('10206e', .06, 0), 'gem_g': ('07502c', .06, 0),
        'btn': ('a00c14', .22, 0), 'white': ('efe9dc', .3, 0), 'dark': ('050404', .8, 0), 'flame': ('ffa040', 1, 0)}
ALPHA = {'x_fir'}
def srgb(h): return [((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (0, 2, 4)] + [1]
def img(name, cs='sRGB'):
    k = name + '.webp'
    im = bpy.data.images.get(k) or bpy.data.images.load(texfile(name)); im.colorspace_settings.name = cs; return im
def mat(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def tex(f, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = img(f, cs); return n
    if name in BASE:
        c, r, me = BASE[name]; b.inputs['Base Color'].default_value = srgb(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me
    elif os.path.exists(texfile(name + '_c')):
        nt.links.new(tex(name + '_c', 'sRGB').outputs[0], b.inputs['Base Color'])
        sep = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tex(name + '_r', 'Non-Color').outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[1], b.inputs['Roughness']); nt.links.new(sep.outputs[2], b.inputs['Metallic'])
        nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(name + '_n', 'Non-Color').outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    elif os.path.exists(texfile(name)):
        t = tex(name, 'sRGB'); nt.links.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85
        if name in ALPHA: nt.links.new(t.outputs[1], b.inputs['Alpha'])
    return m

# ---------------------------------------------------------------- mesh builders
def obj(name, verts, faces, material, uvs=None, smooth=True, col=None):
    """uvs: per-vertex list, or per-face-corner list-of-lists"""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if uvs is not None:
        l = me.uv_layers.new(name='UVMap')
        if len(uvs) == len(verts) and not isinstance(uvs[0][0], (list, tuple)):
            for lp in me.loops: l.data[lp.index].uv = uvs[lp.vertex_index]
        else:
            for p, fu in zip(me.polygons, uvs):
                for li, u in zip(p.loop_indices, fu): l.data[li].uv = u
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(mat(material))
    for p in me.polygons: p.use_smooth = smooth
    return o
def grid_faces(nu, nv, closed_u=True, flip=False):
    """vertices laid out as rows (v) of nu points; face corner uv indices use nu+1 columns"""
    f, c = [], []
    for j in range(nv - 1):
        for i in range(nu if closed_u else nu - 1):
            q = [(j, i), (j, i + 1), (j + 1, i + 1), (j + 1, i)]
            if flip: q.reverse()
            f.append([a * nu + (b % nu) for a, b in q]); c.append(q)
    return f, c
def loft(name, rings, material, uscale=1, vscale=1, caps=(True, True), closed=True, flip=False, smooth=True, uv01=False):
    """rings: list of lists of points, each same count. UV in metres*scale (or 0..1)"""
    rings = [[Vector(p) for p in r] for r in rings]; nu = len(rings[0]); nv = len(rings); f, c = grid_faces(nu, nv, closed, flip)
    V = [0.0]
    for j in range(1, nv): V.append(V[-1] + sum((rings[j][i] - rings[j - 1][i]).length for i in range(nu)) / nu)
    per = max(sum((r[(i + 1) % nu] - r[i]).length for i in range(nu if closed else nu - 1)) for r in rings); nc = nu if closed else nu - 1
    uv = (lambda j, i: (i / nc, V[j] / (V[-1] or 1))) if uv01 else (lambda j, i: (i / nc * round(max(1, per * uscale)) if closed and per * uscale > .7 else i / nc * per * uscale, V[j] * vscale))
    uvs = [[uv(a, b) for a, b in q] for q in c]; verts = [p for r in rings for p in r]
    for end, j in ((0, 0), (1, nv - 1)):
        if caps[end] and closed:
            idx = [j * nu + i for i in range(nu)]; fl = (end == 0) != flip; idx = idx[::-1] if fl else idx
            f.append(idx); uvs.append([(verts[k].x * uscale + verts[k].z * .3, verts[k].y * uscale + verts[k].z * .3) for k in idx])
    return obj(name, verts, f, material, uvs, smooth)
def lathe(name, prof, material, n=24, uscale=1, vscale=1, axis_pos=(0, 0, 0), smooth=True, sides=None):
    """prof: [(r,z)] bottom->top"""
    rings = [[(axis_pos[0] + r * cos(2 * pi * i / n), axis_pos[1] + r * sin(2 * pi * i / n), axis_pos[2] + z) for i in range(n)] for r, z in prof]
    return loft(name, rings, material, uscale, vscale, caps=(prof[0][0] > 1e-4, prof[-1][0] > 1e-4), smooth=smooth)
def frames(path):
    P = [Vector(p) for p in path]; T = []
    for i in range(len(P)): T.append((P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0)); N = [(up - T[0] * up.dot(T[0])).normalized()]
    for i in range(1, len(P)): N.append((T[i - 1].rotation_difference(T[i]) @ N[-1]).normalized())
    return P, T, N, [t.cross(n) for t, n in zip(T, N)]
def circ(n, a0=0): return [(cos(a0 + 2 * pi * i / n), sin(a0 + 2 * pi * i / n)) for i in range(n)]
def tube(name, path, radius, material, n=10, prof=None, uscale=1, vscale=1, caps=(True, True), smooth=True, twist=0):
    P, T, N, B = frames(path); prof = prof or circ(n); rings = []
    for k, p in enumerate(P):
        r = radius(k / (len(P) - 1)) if callable(radius) else radius; rx, ry = r if isinstance(r, tuple) else (r, r); a = twist * k / (len(P) - 1)
        rings.append([p + N[k] * (x * cos(a) - y * sin(a)) * rx + B[k] * (x * sin(a) + y * cos(a)) * ry for x, y in prof])
    return loft(name, rings, material, uscale, vscale, caps, smooth=smooth)
def bez(pts, n=16):
    """Catmull-Rom through points"""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o.append(P[-2]); return o
def box(name, c, s, material, bevel=0, scale=1.0, seg=2, rot=None):
    x, y, z = [k / 2 for k in s]; v = [(a, b, d) for a in (-x, x) for b in (-y, y) for d in (-z, z)]
    f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
    o = obj(name, v, f, material, smooth=False); 
    if rot is not None: o.data.transform(rot if isinstance(rot, Matrix) else Matrix.Rotation(rot, 4, 'Z'))
    o.data.transform(Matrix.Translation(c))
    if bevel: do_bevel(o, bevel, seg)
    boxuv(o, scale); return o
def do_bevel(o, w, seg=2, ang=.6):
    m = o.modifiers.new('b', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = ang; m.harden_normals = False; apply(o)
    for p in o.data.polygons: p.use_smooth = True
    wn = o.modifiers.new('w', 'WEIGHTED_NORMAL'); wn.keep_sharp = False; apply(o)
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); old = o.data; o.modifiers.clear(); o.data = me; bpy.data.meshes.remove(old)
def boxuv(o, s=1.0, grain=None):
    """world box projection; grain='z' maps U along z (our wood grain runs along U)"""
    me = o.data; l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); dims = [max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3)]; g = dims.index(max(dims))
    off = (hash(o.name) % 97) / 97
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda i: abs(n[i])); ax = [i for i in range(3) if i != a]
        if grain == 'auto' and ax[1] == g: ax.reverse()
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co; l.data[li].uv = (c[ax[0]] * s + (off if grain else 0), c[ax[1]] * s + (off if grain else 0))
def prism(name, poly, depth, material, bevel=0, seg=2, scale=1.0, axis='y'):
    """polygon in XZ plane (ccw seen from -Y) extruded along +Y centred"""
    bm = bmesh.new(); vs = [bm.verts.new((x, -depth / 2, z)) for x, z in poly]; f = bm.faces.new(vs); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(material))
    if bevel: do_bevel(o, bevel, seg)
    if axis == 'z': me = o.data; me.transform(Matrix.Rotation(-pi / 2, 4, 'X'))
    boxuv(o, scale); return o
def sphere(name, c, r, material, n=16, m=10, squash=(1, 1, 1)):
    return loft_tf(lathe(name, [(max(r * sin(pi * k / m), 1e-5), -r * cos(pi * k / m)) for k in range(m + 1)], material, n, 3, 3), Matrix.Translation(c) @ Matrix.Diagonal((*squash, 1)))
def loft_tf(o, m): o.data.transform(m); return o
def tf(o, loc=(0, 0, 0), rz=0, s=1, m=None): o.data.transform(m if m is not None else Matrix.Translation(loc) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(s, 4)); return o
def copy(o, m=None):
    c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c)
    if m is not None: c.data.transform(m)
    return c
def join(objs, name):
    objs = [o for o in objs if o]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
        if o.data.uv_layers: o.data.uv_layers[0].name = 'UVMap'
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); e.location = loc; bpy.context.scene.collection.objects.link(e); e.parent = parent; return e
def export(path, objs, **kw):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    a = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_image_format='NONE', export_materials='EXPORT', export_yup=True, export_animations=False, export_tangents=False); a.update(kw)
    bpy.ops.export_scene.gltf(**a); print('exported', path, os.path.getsize(path) // 1024, 'KB')
def render(path, cam, target, w=960, h=600, lens=35, samples=24, transparent=False):
    sc = bpy.context.scene; c = bpy.data.objects.get('_cam')
    if not c: cd = bpy.data.cameras.new('_cam'); c = bpy.data.objects.new('_cam', cd); sc.collection.objects.link(c)
    c.data.lens = lens; c.location = cam; c.rotation_mode = 'QUATERNION'; c.rotation_quaternion = (Vector(target) - Vector(cam)).to_track_quat('-Z', 'Y'); sc.camera = c
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100; sc.render.film_transparent = transparent; sc.render.filepath = path; sc.view_settings.view_transform = 'AgX'; bpy.ops.render.render(write_still=True)
def light(kind, loc, energy, color=(1, 1, 1), size=1, target=None, spot=None):
    d = bpy.data.lights.new('L', kind); d.energy = energy; d.color = color
    if kind == 'AREA': d.size = size
    elif kind != 'SUN': d.shadow_soft_size = size
    if spot: d.spot_size = spot
    o = bpy.data.objects.new('L', d); o.location = loc; bpy.context.scene.collection.objects.link(o)
    if target is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y')
    return o
def world(c, s):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = s
