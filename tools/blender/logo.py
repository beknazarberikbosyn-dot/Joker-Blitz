"""3D logo built from the outlines of the original sketch (assets-src/logo-sketch.png). usage: logo.py out.png [w] [samples]"""
from common import *
import props, cv2
im = cv2.imread(ROOT + '/assets-src/logo-sketch.png', cv2.IMREAD_UNCHANGED); a = im[..., 3:4] / 255; g = cv2.cvtColor((im[..., :3] * a + 255 * (1 - a)).astype(np.uint8), cv2.COLOR_BGR2GRAY); K = 4; g = cv2.resize(g, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC); hsv = cv2.cvtColor(cv2.resize((im[..., :3] * a + 255 * (1 - a)).astype(np.uint8), None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC), cv2.COLOR_BGR2HSV)
S_, CX, CY = 1 / (100 * K), 380 * K, 285 * K; P = lambda c: [((x - CX) * S_, -(y - CY) * S_) for x, y in c.reshape(-1, 2)]
def polys(mask, eps, minA):
    cs, h = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); o = []
    for i, c in enumerate(cs):
        if h[0][i][3] < 0 and cv2.contourArea(c) > minA:
            hs = [k for k in range(len(cs)) if h[0][k][3] == i and cv2.contourArea(cs[k]) > minA / 40]; o.append([P(cv2.approxPolyDP(c, eps, True))] + [P(cv2.approxPolyDP(cs[k], eps, True)) for k in hs])
    return o
def extr(name, rings, depth, y, bevel, material, res=3):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth; cu.bevel_depth = bevel; cu.bevel_resolution = res; cu.offset = -bevel
    for r in rings: s = cu.splines.new('POLY'); s.points.add(len(r) - 1); s.use_cyclic_u = True; [setattr(p, 'co', (x, z, 0, 1)) for p, (x, z) in zip(s.points, r)]
    o = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); m = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(m); bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(material if not isinstance(material, str) else mat(material)); me.transform(Matrix.Translation((0, y, 0)) @ Matrix.Rotation(pi / 2, 4, 'X')); boxuv(m, .9); return m
def pbr(n, c, r, me=0, coat=0):
    m = bpy.data.materials.new(n); m.use_nodes = True; b = next(k for k in m.node_tree.nodes if k.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = srgb(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; b.inputs['Coat Weight'].default_value = coat; return m
reset(); H = g.shape[0]; top = np.zeros_like(g); top[:368 * K] = 255; low = 255 - top
low[:, :455 * K] = 0; crownm = (hsv[..., 1] > 70).astype(np.uint8) * 255; crownm = cv2.dilate(crownm, np.ones((9 * K // 4,) * 2, np.uint8))
fill = ((g > 195) & (g < 236)).astype(np.uint8) * 255 & top & ~crownm; fill = cv2.morphologyEx(fill, cv2.MORPH_OPEN, np.ones((13, 13), np.uint8))
letters = polys(fill, 5, 9000); print('letters', len(letters), [len(l) for l in letters])
big = np.zeros_like(g)
for l in letters: cv2.fillPoly(big, [np.array([(x / S_ + CX, -z / S_ + CY) for x, z in r], np.int32) for r in l], 255)
grow = lambda m, r: cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1,) * 2))
solid = lambda ls, keep=0: [[l[0]] + [h for h in l[1:] if keep and area(h) > keep] for l in ls]; area = lambda r: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2
gold2 = pbr('gold2', 'f0b23e', .24, 1); gold3 = pbr('gold3', 'd08a2c', .20, 1); blackm = pbr('lacq', '12070c', .22, 0, .6); red = pbr('enam', '8c0716', .30, 0, .35)
face = pbr('face', 'f0b23e', .30, .82, .25); nt = face.node_tree; geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); cr = nt.nodes.new('ShaderNodeValToRGB'); mr.inputs['From Min'].default_value = -1.0; mr.inputs['From Max'].default_value = 1.7
nt.links.new(geo.outputs['Position'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], cr.inputs[0]); e = cr.color_ramp.elements; e[0].color = srgb('8a3208'); e[1].color = srgb('fff0b0'); x = e.new(.42); x.color = srgb('f09a1c'); x = e.new(.62); x.color = srgb('ffd45e')
nt.links.new(cr.outputs[0], next(k for k in nt.nodes if k.type == 'BSDF_PRINCIPLED').inputs['Base Color'])
for l in letters: extr('L', l, .16, -.10, .038, face, 4)
for l in solid(polys(grow(big, 30), 4, 9000)): extr('B', l, .13, .06, .020, blackm)
for l in solid(polys(grow(big, 42), 4, 9000)): extr('R', l, .09, .13, .022, gold3)
st = ((g < 110).astype(np.uint8) * 255) & low; st = cv2.morphologyEx(st, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
n_, lb, stt, _ = cv2.connectedComponentsWithStats(st)
for i in range(1, n_):
    if stt[i, 4] < 2500 or stt[i, 1] < 372 * K: st[lb == i] = 0 # обрывки контура JOKER
for l in polys(st, 2, 300): extr('Z', l, .07, -.20, .030, red, 4)
for l in solid(polys(grow(st, 13), 2, 3000), .004): extr('ZB', l, .06, -.08, .016, gold2)
for l in solid(polys(grow(st, 26), 2, 3000)): extr('ZC', l, .05, .0, .016, blackm)
c = props.crown('crown', 1.0); T = Matrix.Translation(((272 * K - CX) * S_, -.10, -(186 * K - CY) * S_ + .02)) @ Matrix.Rotation(math.radians(24), 4, 'Y') @ Matrix.Rotation(math.radians(16), 4, 'X') @ Matrix.Scale(4.6, 4); tf(c, m=T)
sp = prism('sp', props.suit_poly('S', .085), .05, red, .012, 3) if 0 else extr('sp', [[(x + (303 * K - CX) * S_, z - (284 * K - CY) * S_) for x, z in props.suit_poly('S', .10)]], .03, -.05, .012, red)
world((.55, .5, .6), .55); light('AREA', (-3, -5, 4.5), 620, (1, .86, .66), 2.2, (0, 0, 0)); light('AREA', (4, -3.5, 1), 260, (.72, .6, 1), 2, (0, 0, 0)); light('AREA', (0, -2.5, -3.5), 150, (1, .45, .3), 3, (0, 0, 0)); light('AREA', (0, 2.5, 4), 300, (1, .8, .5), 2, (0, 0, 0))
w = int(sys.argv[2]) if len(sys.argv) > 2 else 1600; bpy.context.scene.view_settings.view_transform = 'Standard'; bpy.context.scene.view_settings.exposure = -.15
render(sys.argv[1], (-.9, -12, .9), (.30, 0, .13), w, int(w * .62), 62, int(sys.argv[3]) if len(sys.argv) > 3 else 48, True)
