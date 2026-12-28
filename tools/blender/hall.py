"""Royal Throne Hall. usage: hall.py build | bake <cool|warm> <arch|decor> | preview <png>"""
from common import *
import props
W, Y0, Y1, BAY, SP, RISE = 7.0, -9.0, 15.0, 4.0, 4.7, 5.0
TMP = os.environ.get('JB_TMP', '/tmp/jb'); os.makedirs(TMP, exist_ok=True); U = 1 / 2.4
c_ = .55
def pa(t): t = min(1, abs(t)); return math.sqrt(max(0, (1 + c_) ** 2 - (t + c_) ** 2)) / math.sqrt(1 + 2 * c_)
def lancet(w, z0, z1, n=14):  # half width, sill, apex
    return [(x, z) for x, z in props.arch(w, z0, (z1 - w * 1.75, w * 1.75), n, True)]
def wall(name, L, H, holes, xf):
    o = box(name, (0, .3, H / 2), (L, .6, H), 'stone'); cut = [prism('k', h, 2, 'plain') for h in holes]
    for c in cut:
        m = o.modifiers.new('b', 'BOOLEAN'); m.object = c; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; apply(o); bpy.data.objects.remove(c)
    for p in o.data.polygons: p.use_smooth = False
    boxuv(o, U); o.data.transform(xf); return o
def window(w, z0, z1, glass, xf):
    pr = lancet(w, z0, z1); o = []
    rim = [(x * 1.0, -.02, z) for x, z in pr]; o.append(tube('r', rim + [rim[0]], .09, 'plain', 8, None, 1, 1, (False, False))); o.append(tube('r', [(x * 1.12, -.03, z + (.10 if z > z0 + .1 else 0)) for x, z in pr], .06, 'plain', 8, None, 1, 1))
    o.append(box('s', (0, -.06, z0 - .06), (w * 2 + .5, .34, .14), 'plain', .02, 1))
    for f in (-1 / 3, 1 / 3): top = z1 - w * 1.75 + w * 1.75 * pa(f) - .05; o.append(box('m', (f * w, .28, (z0 + top) / 2), (.06, .10, top - z0), 'plain', .012, 1))
    for k in range(1, 5): z = z0 + (z1 - w * 1.75 - z0) * k / 4; o.append(box('m', (0, .30, z), (w * 2, .045, .035), 'iron'))
    vs = [(x, .30, z) for x, z in pr]; g = obj('g', vs, [list(range(len(vs)))[::-1]], glass, [((x / w + 1) / 2, (z - z0) / (z1 - z0)) for x, z in pr], False); 
    if g.data.polygons[0].normal.y > 0: g.data.flip_normals()
    for a in o + [g]: a.data.transform(xf)
    return o, g
def column(x, y, wall_side):
    o = []; base = [(.62, 0), (.62, .16), (.58, .19), (.58, .30), (.53, .34), (.50, .42), (.46, .46)]; cap = [(.42, SP - .62), (.46, SP - .60), (.46, SP - .54), (.42, SP - .52), (.48, SP - .30), (.60, SP - .10), (.64, SP - .08), (.64, SP + .02)]
    o.append(lathe('c', base, 'plain', 8, 1, 1, (x, y, 0), False)); o.append(lathe('c', [(.36, .3), (.36, SP - .3)], 'plain', 20, 1, 1, (x, y, 0))); o.append(lathe('c', cap, 'plain', 8, 1, 1, (x, y, 0), False))
    for i in range(8): a = i * pi / 4 + pi / 8; o.append(lathe('s', [(.10, .4), (.085, .46), (.085, SP - .62), (.11, SP - .56), (.13, SP - .3)], 'plain', 10, 1, 1, (x + .385 * cos(a), y + .385 * sin(a), 0)))
    for z in (1.55,): o.append(props.ring_tube('b', (x, y, z), .47, .035, 'gold', 32, 8))
    return o
def build():
    reset(); A, D, G, F = [], [], [], []
    n = 14; fl = obj('floor', [(-W, Y0, 0), (W, Y0, 0), (W, Y1, 0), (-W, Y1, 0)], [[0, 1, 2, 3]], 'floor', [(x / 2 + .5, y / 2 + .5) for x, y in [(-W, Y0), (W, Y0), (W, Y1), (-W, Y1)]], False); A.append(fl)
    H = SP + RISE + .3; nb = 6; gl = ['glass_s', 'glass_h', 'glass_c', 'glass_d']
    for sx in (-1, 1):
        xf = Matrix.Translation((sx * W, (Y0 + Y1) / 2, 0)) @ Matrix.Rotation(-sx * pi / 2, 4, 'Z')  # local -Y faces inside
        holes, spots = [], []
        for b in range(nb):
            yc = Y0 + (b + .5) * BAY; lx = (yc - (Y0 + Y1) / 2) * (-sx) * 1.0
            if b % 2 == 0: holes.append([(x + lx, z) for x, z in lancet(.95, 2.3, 7.9)]); spots.append((b, lx))
        A.append(wall('w', Y1 - Y0, H, holes, xf))
        for b, lx in spots: o, g = window(.95, 2.3, 7.9, gl[(b // 2 + (0 if sx < 0 else 2)) % 4], xf @ Matrix.Translation((lx, 0, 0))); A += o; G.append(g)
        for b in range(nb):
            if b % 2 == 1:
                yc = Y0 + (b + .5) * BAY; w, z0, z1 = 1.0, 2.1, 6.1; N = 24; vs, uv, f = [], [], []
                for j in range(13):
                    for i in range(N + 1): u, v = i / N, j / 12; vs.append((sx * (W - .10 - .035 * sin(u * 19 + 1) * (1 - v * .6)), yc + (u - .5) * 2 * w * (1 if sx < 0 else -1), z0 + (z1 - z0) * v - .05 * (1 - v) * sin(u * pi))); uv.append((1 - u if 0 else u, v))
                for j in range(12):
                    for i in range(N): a = j * (N + 1) + i; f.append([a, a + 1, a + N + 2, a + N + 1])
                t = obj('t', vs, f, f'tap{(b // 2 + (2 if sx > 0 else 0)) % 4}', uv)
                if t.data.polygons[0].normal.x * sx > 0: t.data.flip_normals(); 
                if sx < 0:
                    for l in t.data.uv_layers[0].data: l.uv.x = 1 - l.uv.x
                if sx > 0:
                    for l in t.data.uv_layers[0].data: l.uv.x = 1 - l.uv.x
                D.append(t); D.append(tube('p', [(sx * (W - .1), yc - w - .15, z1 + .03), (sx * (W - .1), yc + w + .15, z1 + .03)], .035, 'gold', 10, None, 3, 3)); [D.append(sphere('p', (sx * (W - .1), yc + k * (w + .18), z1 + .03), .06, 'gold', 12, 8)) for k in (-1, 1)]
            A.append(tube('wa', [(sx * (W - .05), Y0 + b * BAY + BAY / 2 * (1 + t), SP + RISE * pa(t)) for t in np.linspace(-1, 1, 25)], .10, 'plain', 8, None, 1, 1))
        A.append(box('pl', (sx * (W - .05), (Y0 + Y1) / 2, .25), (.22, Y1 - Y0, .5), 'plain', .04, 1)); A.append(box('pl', (sx * (W - .04), (Y0 + Y1) / 2, 1.95), (.16, Y1 - Y0, .12), 'plain', .03, 1))
        for b in range(nb + 1):
            y = Y0 + b * BAY; y = min(max(y, Y0 + .3), Y1 - .3); A += column(sx * (W - .42), y, sx)
            if 1 <= b <= nb - 0: # torch
                x = sx * (W - .42 - .50); s = -sx; D.append(tube('t', bez([(x, y, 2.05), (x + s * .12, y, 2.02), (x + s * .22, y, 2.12)], 6), .018, 'iron', 8)); D.append(lathe('t', [(.02, 1.9), (.03, 2.05), (.028, 2.25), (.07, 2.36), (.085, 2.46), (.07, 2.46), (.0001, 2.40)], 'iron', 14, 2, 2, (x + s * .22, y, 0))); D.append(props.ring_tube('t', (x + s * .22, y, 2.42), .085, .010, 'gold', 20, 6)); F.append(('torch', (x + s * .22, y, 2.50)))
    # end walls
    rose = [(1.75 * cos(a), 6.75 + 1.75 * sin(a)) for a in np.linspace(0, 2 * pi, 49)[:-1]]; side = [[(x + s * 4.1, z) for x, z in lancet(.62, 2.6, 6.2)] for s in (-1, 1)]
    xf = Matrix.Translation((0, Y1, 0)); A.append(wall('w', W * 2, H, [rose] + side, xf)); g = obj('g', [(x, Y1 + .3, z) for x, z in rose], [list(range(48))[::-1]], 'glass_r', [(x / 3.5 + .5, (z - 6.75) / 3.5 + .5) for x, z in rose], False); G.append(g)
    if g.data.polygons[0].normal.y > 0: g.data.flip_normals()
    for r, t in ((1.75, .12), (1.98, .07)): A.append(tf(props.ring_tube('r', (0, 0, 0), r, t, 'plain', 64, 8, 'y'), (0, Y1 - .02, 6.75)))
    for i in range(8): a = i * pi / 4 + pi / 8; A.append(tube('r', [(.52 * cos(a), Y1 + .24, 6.75 + .52 * sin(a)), (1.75 * cos(a), Y1 + .24, 6.75 + 1.75 * sin(a))], .035, 'plain', 6))
    A.append(tf(props.ring_tube('r', (0, 0, 0), .52, .04, 'plain', 40, 6, 'y'), (0, Y1 + .24, 6.75)))
    for s, k in ((-1, 'glass_h'), (1, 'glass_s')): o, g = window(.62, 2.6, 6.2, k, xf @ Matrix.Translation((s * 4.1, 0, 0))); A += o; G.append(g)
    A.append(wall('w', W * 2, H, [], Matrix.Translation((0, Y0, 0)) @ Matrix.Rotation(pi, 4, 'Z')))
    dr = lancet(1.3, 0, 4.2); A.append(tf(prism('d', dr, .12, 'wood', .02, 1, 1), (0, Y0 + .05, 0))); A.append(tube('d', [(x * 1.08, Y0 + .06, z * 1.03) for x, z in dr], .14, 'plain', 8))
    for z in (.7, 1.9, 3.0): D.append(box('d', (0, Y0 + .13, z), (2.3, .03, .10), 'iron', .008))
    # vault
    for b in range(nb):
        N, M = 40, 16; yc = Y0 + (b + .5) * BAY; vs, uv, f = [], [], []
        for j in range(M + 1):
            for i in range(N + 1): u, v = i / N * 2 - 1, j / M * 2 - 1; z = SP + RISE * max(pa(u), pa(v)); vs.append((u * W, yc + v * BAY / 2, z)); uv.append((u * W * U * 1.2, (yc + v * BAY / 2) * U))
        for j in range(M):
            for i in range(N): a = j * (N + 1) + i; f.append([a, a + N + 1, a + N + 2, a + 1])
        A.append(obj('v', vs, f, 'stone', uv, True))
        for s in (-1, 1): A.append(tube('rb', [(t * W, yc + s * t * BAY / 2, SP + RISE * pa(t) - .04) for t in np.linspace(-.97, .97, 41)], (.10, .13), 'plain', 8, None, 1, 1))
        D.append(tf(props.ring_tube('bs', (0, 0, 0), .17, .05, 'gold', 24, 8), (0, yc, SP + RISE - .16))); A.append(sphere('bs', (0, yc, SP + RISE - .1), .2, 'plain', 16, 8, (1, 1, .6)))
    for b in range(nb + 1): y = min(max(Y0 + b * BAY, Y0 + .15), Y1 - .15); A.append(tube('rb', [(t * W, y, SP + RISE * pa(t) - .06) for t in np.linspace(-.97, .97, 41)], (.17, .17), 'plain', 8, circ(8, pi / 8), 1, 1, smooth=False))
    # carpet
    cw = 1.35; ys = np.linspace(Y0 + 1, 11.35, 30); vs = [(x, y, .012) for y in ys for x in (-cw, cw)]; D.append(obj('cp', vs, [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(29)], 'carpet', [(u, y / 2.7) for y in ys for u in (0, 1)], False))
    # throne dais
    for i, (w, d) in enumerate([(3.6, 3.6), (3.0, 2.9), (2.4, 2.2)]):
        h = .17; D.append(box('ds', (0, Y1 - d / 2, h * (i + .5)), (w * 2, d, h), 'plain', .02, 1)); D.append(box('ds', (0, Y1 - d - .004, h * (i + 1) - .03), (w * 2, .012, .025), 'gold', .003, 3)); r = 1.35 - i * .05
        D.append(box('cp', (0, Y1 - d / 2 + (.0 if i == 2 else -d / 2 + .3) * 1.0, h * (i + 1) + .006), (r * 2, d if i == 2 else .7, .012), 'velvet', 0, .8)); D.append(box('cp', (0, Y1 - d - .012, h * (i + .5) + .006), (r * 2, .014, h), 'velvet', 0, .8))
    # canopy
    for s in (-1, 1):
        N, M = 48, 22; vs, uv, f = [], [], []
        for j in range(M + 1):
            v = j / M
            for i in range(N + 1):
                u = i / N; z = 4.55 * (1 - v) + .55 * v; spread = .12 + 1.0 * min(1, v / .55) ** .6 - .35 * sin(pi * min(1, max(0, (v - .35) / .5))) ** 2 * (1); x = s * (spread * (0.35 + .65 * u) + .18 * (v > .0) * v); y = Y1 - .35 - .9 * (1 - u) * min(1, v * 2) ** .5 * .75 - .3 + .055 * sin(u * 40) * (.25 + v); vs.append((x, y, z)); uv.append((u * 2.2, v * 3.2))
        for j in range(M):
            for i in range(N): a = j * (N + 1) + i; f.append([a, a + 1, a + N + 2, a + N + 1])
        t = obj('cn', vs, f, 'velvet', uv); m = t.modifiers.new('s', 'SOLIDIFY'); m.thickness = .02; m.offset = 0; apply(t); D.append(t)
    D.append(tf(props.crown('cc', 4.2, True), (0, Y1 - .75, 4.42)))
    # jester podium
    jy = 2.95
    for i, (r, z0, z1) in enumerate([(1.45, 0, .17), (1.22, .17, .34)]):
        D.append(lathe('pd', [(r, z0), (r, z1 - .05), (r + .03, z1 - .04), (r + .03, z1 - .01), (r + .015, z1), (.0001, z1)], 'plain' if i == 0 else 'wood', 64, 1, 1, (0, jy, 0))); D.append(props.ring_tube('pd', (0, jy, z1 - .025), r + .032, .012, 'gold', 72, 6))
    D.append(lathe('pd', [(1.08, .345), (.0001, .346)], 'velvet', 64, .9, .9, (0, jy, 0))); D.append(props.ring_tube('pd', (0, jy, .345), 1.09, .014, 'gold', 64, 6))
    for i in range(16): a = 2 * pi * (i + .5) / 16; D.append(tf(prism('s', props.suit_poly('SHDC'[i % 4], .045), .02, 'gold', .003, 1, 3), m=Matrix.Translation((0, jy, .245)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -1.225, 0))))
    # candelabra
    def candelabrum(x, y, z=0, h=1.65):
        D.append(lathe('cb', [(.20, 0), (.20, .03), (.10, .07), (.05, .12), (.03, .2), (.025, h * .45), (.055, h * .48), (.025, h * .52), (.022, h - .1), (.05, h - .05), (.03, h)], 'gold', 16, 3, 3, (x, y, z)))
        for i in range(5):
            a = 2 * pi * i / 5; r = .27 if i < 5 else 0; p = (x + r * cos(a), y + r * sin(a)); D.append(tube('cb', bez([(x, y, z + h * .72), (x + .16 * cos(a), y + .16 * sin(a), z + h * .68), (p[0], p[1], z + h * .8), (p[0], p[1], z + h - .10)], 6), .013, 'gold', 8, None, 3, 3)); cand(p[0], p[1], z + h - .10)
        cand(x, y, z + h)
    def cand(x, y, z, s=1):
        D.append(lathe('cb', [(.015 * s, 0), (.05 * s, .02), (.052 * s, .03), (.0001, .025)], 'gold', 12, 3, 3, (x, y, z))); D.append(lathe('wx', [(.018 * s, .025), (.017 * s, .16), (.0001, .155)], 'wax', 8, 1, 1, (x, y, z))); F.append(('candle', (x, y, z + .175)))
    for x, y in ((-2.7, 3.5), (2.7, 3.5), (-3.0, 11.0), (3.0, 11.0), (-3.1, -2.5), (3.1, -2.5)): candelabrum(x, y)
    # chandelier
    cz, R = 4.35, 1.55
    D.append(props.ring_tube('ch', (0, 0, cz), R, .035, 'iron', 72, 8)); D.append(props.ring_tube('ch', (0, 0, cz + .10), R, .012, 'gold', 72, 6)); D.append(props.ring_tube('ch', (0, 0, cz - .08), R - .06, .015, 'gold', 72, 6))
    for i in range(12):
        a = 2 * pi * i / 12; p = (R * cos(a), R * sin(a)); cand(p[0], p[1], cz + .03, 1.25)
        if i % 3 == 0:
            for k in range(60): t = k / 60; q = Vector((p[0], p[1], cz + .05)).lerp(Vector((0, 0, SP + RISE - .4)), t); l = tube('ch', [(.022 * cos(b), 0, .042 * sin(b)) for b in np.linspace(0, 2 * pi, 9)], .007, 'iron', 4, None, 2, 2, (False, False)); D.append(tf(l, m=Matrix.Translation(q) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(-.3, 4, 'Y') @ Matrix.Rotation(pi / 2 * (k % 2), 4, 'Z')))
        D.append(tf(prism('s', props.suit_poly('SHDC'[i % 4], .07), .02, 'gold', .003, 1, 3), m=Matrix.Rotation(a + pi / 24, 4, 'Z') @ Matrix.Translation((0, -R - .035, cz - .02))))
    a, d, g = join(A, 'hall_arch'), join(D, 'hall_decor'), join(G, 'hall_glass')
    for o in (a, d):
        o.data.uv_layers.new(name='LM'); o.data.uv_layers.active_index = 1; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=.0012 if o is a else .0008, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); o.data.uv_layers[0].active_render = True
    ex = [a, d, g] + [empty(f'flame_{k}_{i}', p) for i, (k, p) in enumerate(F)]
    export(ROOT + '/public/models/hall.glb', ex); print(len(a.data.polygons), len(d.data.polygons), len(F))
    # occluders for the bake
    occ = props.table() + [props.throne(), props.jester_chair()]; tf(occ[-2], (0, 13.6, .51)); tf(occ[-1], (0, 2.95, .34)); ch = props.chair('seat_chair', .27, .47, 1.35, 'wood', 'leather', 1, 1, 0, .69)
    for i in range(1, 8):
        if i != 4: an = i * pi / 4; occ.append(copy(ch, Matrix.Rotation(an, 4, 'Z') @ Matrix.Translation((0, -1.95, 0)) @ Matrix.Rotation(pi, 4, 'Z')))
    bpy.data.objects.remove(ch); join(occ, 'occluders'); bpy.ops.wm.save_as_mainfile(filepath=TMP + '/hall.blend')
def lights(which):
    F = [o for o in bpy.data.objects if o.name.startswith('flame_')]
    for m in bpy.data.materials: # coloured transparent glass
        if m.name.startswith('glass'):
            nt = m.node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); t = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; mx.inputs['Scale'].default_value = 1.6; nt.links.new(t.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[0], tr.inputs[0]); nt.links.new(tr.outputs[0], out.inputs[0])
    if which in ('cool', 'both'):
        world((.42, .58, 1.0), 2.6); s = light('SUN', (0, 0, 0), 9, (.80, .88, 1.0), 1, (1.0, .30, -.74)); s.data.angle = .02
        for i in range(3):
            for sx in (-1, 1): l = light('AREA', (sx * (W - .05), -7 + i * 8, 5), 95, (.55, .70, 1), 1.6, (0, -7 + i * 8, 2.2)); l.data.shape = 'RECTANGLE'; l.data.size_y = 4.6
        light('AREA', (0, Y1 - .1, 6.75), 90, (.75, .62, 1), 2.8, (0, 6, 1))
    else: world((0, 0, 0), 0)
    if which in ('warm', 'both'):
        for o in F: k = 'torch' in o.name; light('POINT', o.location + Vector((0, 0, .08 if k else .02)), 62 if k else 4.5, (1, .50, .19) if k else (1, .60, .27), .06 if k else .02)
def bake(which, target):
    bpy.ops.wm.open_mainfile(filepath=TMP + '/hall.blend'); lights(which); o = bpy.data.objects['hall_' + target]; n = 2048
    im = bpy.data.images.new('bk', n, n, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; t.select = True
    o.data.uv_layers.active_index = 1; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 96)); sc.cycles.use_denoising = False; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 4; sc.cycles.sample_clamp_indirect = 4; sc.cycles.use_light_tree = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THR', 2))
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='ADJACENT_FACES', use_clear=True)
    a = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{TMP}/{which}_{target}.npy', a.reshape(n, n, 4)[::-1, :, :3]); print('baked', which, target, a.max())
if __name__ == '__main__':
    k = sys.argv[1]
    if k == 'build': build()
    if k == 'bake': bake(sys.argv[2], sys.argv[3])
    if k == 'preview':
        bpy.ops.wm.open_mainfile(filepath=TMP + '/hall.blend'); lights('both'); bpy.context.scene.view_settings.exposure = .3
        for m in bpy.data.materials:
            if m.name.startswith('glass'): nt = m.node_tree
        render(sys.argv[2], (0, -2.2, 1.5), (0, 6, 2.1), 1280, 720, 22, 24)
