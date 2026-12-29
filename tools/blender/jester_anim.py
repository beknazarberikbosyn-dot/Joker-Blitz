"""Animation clips. Poses are authored with analytic two-bone IK: wrist position + finger direction + palm normal."""
from common import *
V = Vector; FPS = 30
FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')
# extra curl (deg) per joint (3 joints) for index..pinky, thumb curl
HANDS = {'open': ([0, 0, 0], [4, 2, 0], [8, 6, 2], [6, 6, 4], 0), 'relax': ([10, 14, 8], [18, 20, 10], [24, 24, 12], [26, 26, 14], 10), 'fist': ([62, 80, 48], [66, 84, 50], [68, 86, 50], [70, 86, 50], 38), 'point': ([-6, -8, -6], [66, 84, 50], [70, 86, 50], [70, 86, 50], 34),
         'pinch': ([46, 36, 16], [34, 26, 12], [22, 18, 8], [10, 10, 6], 26), 'splay': ([-12, -8, -6], [-8, -8, -6], [-8, -8, -6], [-12, -8, -6], -14), 'claw': ([-4, 42, 34], [-2, 44, 34], [-2, 44, 34], [-2, 42, 34], 14)}
class Rig:
    def __init__(s, arm, J, ARM, HF, HP):
        s.arm, s.J, s.ARM, s.HF, s.HP = arm, J, ARM, HF, HP; s.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}; s.par = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}; s.order = [b for b in J]
    def solve(s, p):
        """returns local quaternions for every bone + root offset"""
        A = {}; loc = {}; J = s.J
        def fk(b, q=None, desired=None):
            pa = s.par[b]; base = (A[pa] @ s.rest[pa].inverted() @ s.rest[b]) if pa else s.rest[b].copy()
            if desired is not None: l = (base.to_3x3().inverted() @ desired).to_quaternion()
            else:
                R = s.rest[b].to_3x3(); e = Matrix.Rotation(math.radians(q[2]), 3, 'Z') @ Matrix.Rotation(math.radians(q[1]), 3, 'Y') @ Matrix.Rotation(math.radians(q[0]), 3, 'X') if q else Matrix.Identity(3); l = (R.inverted() @ e @ R).to_quaternion()
            m = base @ l.to_matrix().to_4x4()
            if b == 'root' and p.get('off'): m.translation += V(p['off'])
            A[b] = m; loc[b] = l
        def basis(a, b): x = V(a).normalized(); z = x.cross(V(b)).normalized(); return Matrix((x, z.cross(x), z)).transposed()
        for b in ('root', 'hips', 'spine', 'chest', 'neck', 'head', 'eye_R', 'eye_L'): fk(b, p.get(b))
        for n in s.order:
            if n.startswith(('horn', 'petal', 'thigh', 'shin', 'foot')): fk(n, p.get(n))
        for S in 'RL':
            sg = -1 if S == 'R' else 1; h = p.get(S, {}); fk(f'clav_{S}', h.get('cl')); ra = s.ARM[S]; sh = A[f'clav_{S}'] @ s.rest[f'clav_{S}'].inverted() @ V(ra[1]); chm = A['chest'] @ s.rest['chest'].inverted(); k = h.get('sp', .5)
            def sp(v, pt=True): v = V((v[0] * sg, v[1], v[2])); w = chm @ v if pt else chm.to_3x3() @ v; return v.lerp(w, k)
            rw = V((abs(ra[3][0]), ra[3][1], ra[3][2])); w = sp(h.get('w', rw)); L1 = (V(ra[2]) - V(ra[1])).length; L2 = (V(ra[3]) - V(ra[2])).length; d = w - sh; D = min(d.length, (L1 + L2) * .995); d.normalize(); w = sh + d * D
            po = V((h['el'][0] * sg, h['el'][1], h['el'][2])) if 'el' in h else (V(ra[2]) - (V(ra[1]) + V(ra[3])) / 2); po = (po - d * po.dot(d)).normalized(); ca = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D); e = sh + d * L1 * ca + po * L1 * math.sqrt(max(0, 1 - ca * ca))
            # hinge normal keeps the elbow axis consistent
            r1, r2 = V(ra[2]) - V(ra[1]), V(ra[3]) - V(ra[2]); n1, n2 = e - sh, w - e
            fk(f'uarm_{S}', desired=basis(n1, n2) @ basis(r1, r2).transposed() @ s.rest[f'uarm_{S}'].to_3x3())
            fd = h.get('f'); pn = h.get('p'); f = sp(fd, False).normalized() if fd else (A['chest'].to_3x3() @ s.rest['chest'].to_3x3().inverted() @ s.HF[S]); q = sp(pn, False) if pn else V((-.25 * sg, .05, .97))
            Hd = basis(f, q) @ basis(s.HF[S], s.HP[S]).transposed()
            F0 = basis(n2, n1 * -1) @ basis(r2, r1 * -1).transposed(); tw = (Hd @ F0.transposed()).to_quaternion() # share part of the wrist twist with the forearm
            ax = n2.normalized(); ang = 2 * math.atan2(V((tw.x, tw.y, tw.z)).dot(ax), tw.w); ang = (ang + pi) % (2 * pi) - pi; fk(f'farm_{S}', desired=Matrix.Rotation(ang * .55, 3, ax) @ F0 @ s.rest[f'farm_{S}'].to_3x3()); fk(f'hand_{S}', desired=Hd @ s.rest[f'hand_{S}'].to_3x3())
            hd = h.get('h', 'relax'); mix = hd if isinstance(hd, tuple) else (hd, hd, 0); c0, c1, t = HANDS[mix[0]], HANDS[mix[1]], mix[2]
            f0 = s.HF[S].normalized(); pn0 = s.HP[S].copy(); pn0 = (pn0 - f0 * pn0.dot(f0)).normalized(); side = pn0.cross(f0)
            for i, fg in enumerate(FINGERS):
                for j in range(3):
                    b = f'{fg}{j}_{S}'
                    if fg == 'thumb': a = c0[4] + (c1[4] - c0[4]) * t; ax2 = (f0 * .45 - pn0 * .15 + (side * -.6 if S == 'R' else side * .6)).normalized(); a *= (.5, .8, 1)[j]; axis = -pn0.cross((V(s.J[b][1]) - V(s.J[b][0])).normalized()) ; axis = (V(s.J[b][1]) - V(s.J[b][0])).normalized().cross((pn0 * .5 + side * (1 if S == 'R' else -1) * .8).normalized())
                    else: a = c0[i - 1][j] + (c1[i - 1][j] - c0[i - 1][j]) * t; axis = (V(s.J[b][1]) - V(s.J[b][0])).normalized().cross(pn0)
                    R = s.rest[b].to_3x3(); e = Matrix.Rotation(math.radians(a), 3, axis.normalized()); pa = s.par[b]; l = (R.inverted() @ e @ R).to_quaternion(); A[b] = A[pa] @ s.rest[pa].inverted() @ s.rest[b] @ l.to_matrix().to_4x4(); loc[b] = l
        return loc
def lerp(a, b, t):
    if a is None: return b if t > 0 else None
    return tuple(x + (y - x) * t for x, y in zip(a, b))
REST_R = (.555, -.175, 1.085)
def P(**k):
    d = dict(R=dict(w=REST_R, f=(.80, -.52, .28), p=(-.25, .05, .97), el=(.25, .25, -.9), h='relax'), L=dict(w=REST_R, f=(.80, -.52, .28), p=(-.25, .05, .97), el=(.25, .25, -.9), h='relax')); 
    for a, v in k.items(): d[a] = {**d[a], **v} if a in 'RL' and len(a) == 1 else v
    return d
def bend(sp=0, ch=0, hd=0, yaw=0, hyaw=0, roll=0, hroll=0): return dict(spine=(sp, roll * .4, yaw * .4), chest=(ch, roll * .6, yaw * .6), neck=(hd * .3, hroll * .3, hyaw * .3), head=(hd * .7, hroll * .7, hyaw * .7))
UP = dict(f=(.45, -.30, .85), p=(-.55, -.75, .25))       # palm to the player, fingers up
def clips():
    C = {}; B = P
    sway = lambda a, b, **k: B(**bend(a, a * .6, -a * .8, b, -b * .6, b * .5, b * .8), **k)
    C['idle_a'] = (240, True, [(0, sway(0, 0)), (60, sway(1.8, 3, R=dict(w=(.560, -.185, 1.110)), L=dict(w=(.550, -.170, 1.070), h=('relax', 'open', .6)))), (120, sway(-.5, .5, R=dict(w=(.552, -.19, 1.078), h=('relax', 'open', .7)), L=dict(w=(.562, -.18, 1.105)))), (180, sway(1.6, -3, R=dict(w=(.548, -.17, 1.095)), L=dict(w=(.555, -.185, 1.085), h=('relax', 'pinch', .3)))), (240, sway(0, 0))])
    C['idle_b'] = (270, True, [(0, sway(0, 0)), (45, B(**bend(2, 2, 3, 6, 14, 2, 8), R=dict(w=(.50, -.24, 1.16), h='open'), L=dict(w=(.56, -.15, 1.06)))), (90, B(**bend(2, 2, 2, 7, 18, 2, 10), R=dict(w=(.46, -.27, 1.21), f=(.6, -.5, .6), h='pinch'), L=dict(w=(.56, -.15, 1.05)))), (140, B(**bend(1, 0, 0, -5, -16, -2, -7), R=dict(w=(.54, -.2, 1.10)), L=dict(w=(.50, -.24, 1.17), h='open'))), (190, B(**bend(2, 1, 2, -6, -18, -2, -9), L=dict(w=(.45, -.27, 1.21), f=(.6, -.5, .6), h='pinch'))), (270, sway(0, 0))])
    ck = []  # silent chuckle: shoulders bounce
    for i in range(9): k = i % 2; ck.append((40 + i * 5, B(**bend(5 - 3 * k, 4 - 2 * k, -6 + 7 * k, 0, 4, 0, 6), R=dict(w=(.40, -.24, 1.02 + .02 * k), f=(-.1, -.5, .85), p=(-.9, .3, .1), cl=(0, 6 * k, 0), h='relax'), L=dict(w=(.555, -.17, 1.07 + .015 * k), cl=(0, -6 * k, 0)))))
    C['idle_c'] = (150, True, [(0, sway(0, 0)), (28, B(**bend(4, 3, 0, 0, 4, 0, 6), R=dict(w=(.40, -.24, 1.02), f=(-.1, -.5, .85), p=(-.9, .3, .1))))] + ck + [(118, sway(1, 1)), (150, sway(0, 0))])
    C['talk_a'] = (180, True, [(0, sway(1, 0)), (24, B(**bend(4, 2, 4, 3, 6, 0, 5), R=dict(w=(.42, -.33, 1.12), f=(.4, -.85, .3), h='open'))), (54, B(**bend(3, 2, -3, -3, -5, 0, -5), R=dict(w=(.52, -.26, 1.16), h='open'), L=dict(w=(.40, -.33, 1.10), f=(.35, -.85, .3), h='open'))), (90, B(**bend(6, 3, 5, 0, 0, 0, 0), R=dict(w=(.44, -.32, 1.08), h='open'), L=dict(w=(.44, -.32, 1.08), h='open'))), (120, B(**bend(1, 0, -4, 4, 8, 1, 8), R=dict(w=(.60, -.2, 1.16), h='splay'), L=dict(w=(.58, -.2, 1.12), h='open'))), (150, B(**bend(3, 1, 2, -2, -4, 0, -4), L=dict(w=(.48, -.28, 1.12), h='pinch'))), (180, sway(1, 0))])
    fin = lambda x, z: dict(w=(x, -.30, z), f=(.10, -.35, .93), p=(-.35, -.9, -.2), h='point', el=(.5, .2, -.8))
    C['talk_b'] = (180, True, [(0, sway(1, 0)), (26, B(**bend(5, 3, 3, 2, 3, 0, 4), R=fin(.30, 1.17))), (42, B(**bend(5, 3, 6, 2, 3, 0, 4), R=fin(.32, 1.14))), (56, B(**bend(5, 3, 1, 2, 3, 0, 5), R=fin(.29, 1.19))), (72, B(**bend(5, 3, 6, 2, 3, 0, 4), R=fin(.32, 1.14))), (104, B(**bend(2, 1, -5, -4, -8, 0, -9), R=dict(w=(.50, -.24, 1.12), h='open'), L=dict(w=(.36, -.34, 1.13), f=(.3, -.85, .4), h='open'))), (140, B(**bend(2, 1, 1, 0, 0, 0, 0), R=dict(w=(.58, -.2, 1.10), h='open'), L=dict(w=(.58, -.2, 1.10), h='open'))), (180, sway(1, 0))])
    wind = B(**bend(-6, -4, -6, 0, 0, 0, 0), R=dict(w=(.50, -.10, 1.14), h='fist'), L=dict(w=(.50, -.10, 1.10), h='fist'))
    C['joker_a'] = (120, False, [(0, sway(0, 0)), (8, wind), (17, B(**bend(15, 9, -14, 0, 0, 0, 7), R=dict(w=(.46, -.30, 1.00), h='claw'), L=dict(w=(.46, -.30, 1.00), h='claw'))), (52, B(**bend(16, 10, -15, 0, 2, 0, 12), R=dict(w=(.46, -.30, .99), h='claw'), L=dict(w=(.46, -.30, .99), h='claw'))), (74, B(**bend(8, 5, -7, 2, 4, 0, 6), R=dict(w=(.36, -.26, 1.34), **UP, h='open'), L=dict(w=(.52, -.24, 1.02), h='claw'))), (98, B(**bend(7, 5, -6, 2, 4, 0, 5), R=dict(w=(.36, -.27, 1.35), **UP, h='splay'), L=dict(w=(.52, -.24, 1.02), h='relax'))), (120, sway(1, 0))])
    C['joker_b'] = (120, False, [(0, sway(0, 0)), (10, B(**bend(-9, -6, 6, 0, 0, 0, -10), R=dict(w=(.40, -.16, 1.24), **UP, h='splay'), L=dict(w=(.40, -.16, 1.24), **UP, h='splay'))), (40, B(**bend(-8, -6, 5, 0, 0, 0, -14), R=dict(w=(.40, -.16, 1.25), **UP, h='splay'), L=dict(w=(.40, -.16, 1.25), **UP, h='splay'))), (62, B(**bend(12, 8, -10, 0, 0, 0, 0), R=dict(w=(.16, -.36, 1.10), f=(-.4, -.7, .55), p=(-.8, .1, -.5), h='relax'), L=dict(w=(.16, -.36, 1.08), f=(-.4, -.7, .55), p=(-.8, .1, -.5), h='relax'))), (94, B(**bend(13, 8, -11, 0, 0, 0, 8), R=dict(w=(.15, -.36, 1.09), f=(-.4, -.7, .55), p=(-.8, .1, -.5), h='claw'), L=dict(w=(.15, -.36, 1.09), f=(-.4, -.7, .55), p=(-.8, .1, -.5), h='claw'))), (120, sway(1, 0))])
    C['point'] = (75, False, [(0, sway(0, 0)), (10, B(**bend(-4, -3, -3, -5, 0), R=dict(w=(.40, -.02, 1.22), h='relax', el=(.6, .3, -.5)))), (20, B(**bend(10, 6, -8, 8, 0, 0, 5), R=dict(w=(.20, -.46, 1.16), f=(-.10, -.99, .02), p=(-.5, 0, -.85), h='point', el=(.6, .2, -.7)))), (50, B(**bend(10, 6, -8, 8, 0, 0, 8), R=dict(w=(.20, -.46, 1.165), f=(-.10, -.99, .05), p=(-.5, 0, -.85), h='point', el=(.6, .2, -.7)))), (75, sway(1, 0))])
    C['invite'] = (105, False, [(0, sway(0, 0)), (16, B(**bend(3, 2, 2, -8, -6, 0, -4), R=dict(w=(.14, -.32, 1.02), f=(-.6, -.75, .2), p=(.2, .1, 1), h='relax'))), (44, B(**bend(5, 4, -8, 12, 6, 0, 8), R=dict(w=(.52, -.26, 1.30), f=(.75, -.35, .55), p=(-.3, -.55, .75), h='open'))), (78, B(**bend(4, 3, -10, 12, 4, 0, 10), R=dict(w=(.53, -.26, 1.32), f=(.75, -.35, .58), p=(-.3, -.55, .75), h='splay'))), (105, sway(1, 0))])
    C['press'] = (42, False, [(0, sway(0, 0)), (5, B(**bend(0, -2, -2), L=dict(w=(.40, -.22, 1.30), f=(.2, -.6, .75), p=(-.4, -.8, -.3), h='fist'))), (11, B(**bend(12, 7, -6, -4), L=dict(w=(.30, -.42, .98), f=(.05, -.98, -.15), p=(-.1, .1, -1), h='open'))), (22, B(**bend(12, 7, -6, -4), L=dict(w=(.30, -.42, .97), f=(.05, -.98, -.15), p=(-.1, .1, -1), h='open'))), (42, sway(0, 0))])
    C['play_a'] = (54, False, [(0, sway(0, 0)), (10, B(**bend(-2, -2, -3, 4, 6), L=dict(w=(.40, -.10, 1.42), f=(.1, -.2, .97), p=(-.8, -.5, 0), h='pinch', el=(.8, .2, -.4)))), (22, B(**bend(9, 6, 2, -6, 0), L=dict(w=(.24, -.44, 1.06), f=(-.1, -.98, .1), p=(-.3, .1, -.95), h=('pinch', 'open', .7)))), (32, B(**bend(8, 5, 2, -5, 0), L=dict(w=(.25, -.43, 1.05), f=(-.1, -.98, .1), p=(-.3, .1, -.95), h='open'))), (54, sway(0, 0))])
    C['play_b'] = (54, False, [(0, sway(0, 0)), (12, B(**bend(-3, -2, -4, -4, -6), R=dict(w=(.42, -.08, 1.40), f=(.1, -.2, .97), p=(-.8, -.5, 0), h='pinch', el=(.8, .2, -.4)))), (24, B(**bend(8, 5, 2, 7, 0), R=dict(w=(.28, -.43, 1.08), f=(.3, -.9, .2), p=(-.3, .1, .95), h='splay'))), (34, B(**bend(7, 5, 2, 6, 0), R=dict(w=(.29, -.42, 1.08), f=(.3, -.9, .2), p=(-.3, .1, .95), h='open'))), (54, sway(0, 0))])
    C['draw'] = (54, False, [(0, sway(0, 0)), (12, B(**bend(5, 3, 3, 5, 5), R=dict(w=(.32, -.42, .98), f=(.0, -.98, .1), p=(0, .1, 1), h='open'))), (28, B(**bend(-1, -1, -5, 1, 2), R=dict(w=(.44, -.20, 1.32), f=(.4, -.3, .85), p=(-.6, -.6, .3), h='pinch'))), (54, sway(0, 0))])
    hands_up = dict(w=(.50, -.10, 1.47), f=(.45, -.2, .87), p=(-.5, -.8, .2), h='splay', el=(.8, .2, -.5))
    C['win_a'] = (105, False, [(0, sway(0, 0)), (10, B(**bend(8, 5, 8), R=dict(w=(.38, -.28, .98), h='fist'), L=dict(w=(.38, -.28, .98), h='fist'))), (24, B(**bend(-8, -6, -10, 0, 0, 0, 0), R=hands_up, L=hands_up)), (40, B(**bend(-7, -5, -6, 0, 0, 0, 8), R={**hands_up, 'w': (.52, -.1, 1.43)}, L={**hands_up, 'w': (.52, -.1, 1.43)})), (54, B(**bend(-9, -6, -12, 0, 0, 0, -8), R=hands_up, L=hands_up)), (70, B(**bend(-7, -5, -6, 0, 0, 0, 6), R={**hands_up, 'w': (.52, -.1, 1.43)}, L={**hands_up, 'w': (.52, -.1, 1.43)})), (105, sway(0, 0))])
    lf = []
    for i in range(8): k = i % 2; lf.append((26 + i * 6, B(**bend(-5 + 5 * k, -4 + 3 * k, -13 + 10 * k, 5, 4, 0, 6), R=dict(w=(.22, -.44, 1.13 + .012 * k), f=(-.1, -.99, .0), p=(-.5, 0, -.85), h='point', el=(.6, .2, -.7)), L=dict(w=(.20, -.17, .92 + .015 * k), f=(-.9, -.3, .1), p=(0, .9, .2), h='relax', el=(.8, .2, -.3)))))
    C['win_b'] = (100, False, [(0, sway(0, 0)), (16, B(**bend(-3, -3, -8, 5, 4), R=dict(w=(.22, -.44, 1.13), f=(-.1, -.99, 0), p=(-.5, 0, -.85), h='point', el=(.6, .2, -.7)), L=dict(w=(.20, -.17, .92), f=(-.9, -.3, .1), p=(0, .9, .2), el=(.8, .2, -.3))))] + lf + [(100, sway(0, 0))])
    C['lose_a'] = (105, False, [(0, sway(0, 0)), (14, B(**bend(-4, -3, -8), R=dict(w=(.46, -.2, 1.2), h='claw'), L=dict(w=(.46, -.2, 1.2), h='claw'))), (36, B(**bend(12, 9, 18, 0, 0, 0, 6), R=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2), h='relax'), L=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2), h='relax'))), (56, B(**bend(12, 9, 16, 0, -10, 0, 5), R=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2)), L=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2)))), (72, B(**bend(12, 9, 16, 0, 10, 0, -5), R=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2)), L=dict(w=(.50, -.27, .93), f=(.7, -.6, -.2)))), (105, sway(0, 0))])
    C['lose_b'] = (96, False, [(0, sway(0, 0)), (16, B(**bend(-2, -3, 4, 0, 0, 0, 14), R=dict(w=(.56, -.20, 1.17), cl=(0, 16, 0), h='open'), L=dict(w=(.56, -.20, 1.17), cl=(0, -16, 0), h='open'))), (56, B(**bend(-2, -3, 3, 0, 0, 0, -12), R=dict(w=(.57, -.20, 1.18), cl=(0, 16, 0), h='splay'), L=dict(w=(.57, -.20, 1.18), cl=(0, -16, 0), h='splay'))), (96, sway(0, 0))])
    cl = []
    for i in range(9): k = i % 2; x = .035 + .10 * k; cl.append((18 + i * 7, B(**bend(4, 3, 2 + 2 * k, 0, 0, 0, 6), R=dict(w=(x + .02, -.38, 1.08), f=(-.05, -.75, .65), p=(-1, .0, .0), h='open', el=(.8, .2, -.6)), L=dict(w=(x + .02, -.38, 1.08), f=(-.05, -.75, .65), p=(-1, .0, .0), h='open', el=(.8, .2, -.6)))))
    C['applaud'] = (100, False, [(0, sway(0, 0))] + cl + [(100, sway(0, 0))])
    C['bow'] = (105, False, [(0, sway(0, 0)), (18, B(**bend(-4, -3, -5), R=dict(w=(.56, -.14, 1.26), h='open'), L=dict(w=(.50, -.2, 1.1)))), (42, B(**bend(17, 12, 14), R=dict(w=(.10, -.30, .98), f=(-.9, -.35, .1), p=(-.1, .9, .3), h='relax'), L=dict(w=(.62, -.08, 1.10), h='open'))), (68, B(**bend(17, 12, 13), R=dict(w=(.10, -.30, .98), f=(-.9, -.35, .1), p=(-.1, .9, .3), h='relax'), L=dict(w=(.62, -.08, 1.10), h='open'))), (105, sway(0, 0))])
    C['crown'] = (150, False, [(0, sway(0, 0)), (8, B(**bend(-9, -6, -8), R=dict(w=(.30, -.18, 1.34), **UP, h='splay'), L=dict(w=(.30, -.18, 1.34), **UP, h='splay'))), (40, B(**bend(-9, -7, -9, 0, 0, 0, 4), R=dict(w=(.29, -.18, 1.35), **UP, h='splay'), L=dict(w=(.29, -.18, 1.35), **UP, h='splay'))), (62, B(**bend(14, 8, -12), R=dict(w=(.30, -.42, 1.02), f=(.2, -.95, .2), p=(0, .1, 1), h='claw'), L=dict(w=(.30, -.42, 1.02), f=(.2, -.95, .2), p=(0, .1, 1), h='claw'))), (86, B(**bend(12, 8, -4, 0, 0, 0, 10), R=dict(w=(.32, -.40, 1.06), f=(.2, -.95, .2), p=(0, .1, 1), h='open'), L=dict(w=(.32, -.40, 1.06), f=(.2, -.95, .2), p=(0, .1, 1), h='open'))), (118, B(**bend(-6, -4, -10), R=hands_up, L=hands_up)), (150, sway(0, 0))])
    C['watch'] = (150, True, [(0, B(**bend(7, 5, -6, 0, 0, 0, 4), R=dict(w=(.40, -.33, 1.0), f=(.4, -.85, .3), h='claw'), L=dict(w=(.40, -.33, 1.0), f=(.4, -.85, .3), h='claw'))), (75, B(**bend(8, 6, -7, 0, 0, 0, -5), R=dict(w=(.40, -.33, 1.015), f=(.4, -.85, .3), h=('claw', 'open', .5)), L=dict(w=(.40, -.33, .99), f=(.4, -.85, .3), h='claw'))), (150, B(**bend(7, 5, -6, 0, 0, 0, 4), R=dict(w=(.40, -.33, 1.0), f=(.4, -.85, .3), h='claw'), L=dict(w=(.40, -.33, 1.0), f=(.4, -.85, .3), h='claw')))])
    return C
def make(arm, J, ARM, HF, HP, C=None):
    rig = Rig(arm, J, ARM, HF, HP); C = C or clips(); ad = arm.animation_data_create(); out = {}
    for n, (L, loop, keys) in C.items():
        act = bpy.data.actions.new(n); slot = act.slots.new('OBJECT', arm.name); act.use_fake_user = True; cb = act.layers.new('L').strips.new(type='KEYFRAME').channelbag(slot, ensure=True); prev = {}; tr = {}
        for fr, p in keys:
            q = rig.solve(p)
            for b, x in q.items():
                if b in prev and prev[b].dot(x) < 0: x = -x
                prev[b] = x; tr.setdefault(b, []).append((fr, x))
        # overlap: extremities lag slightly behind the body for a softer, less robotic motion
        for b, ks in tr.items():
            if all((x - ks[0][1]).magnitude < 1e-4 for _, x in ks) and abs(ks[0][1].w) > .99999: continue
            lag = 0 if loop else {'hand': 1.5, 'farm': .7}.get(b[:4], 2.2 if b[:-3] in FINGERS else 0)
            for i in range(4):
                fc = cb.fcurves.new(data_path=f'pose.bones["{b}"].rotation_quaternion', index=i); fc.keyframe_points.add(len(ks))
                for k, (fr, x) in zip(fc.keyframe_points, ks): k.co = (fr + (lag if 0 < fr < L else 0), x[i]); k.interpolation = 'BEZIER'; k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
                if loop: fc.modifiers.new('CYCLES')
                fc.update()
        t = ad.nla_tracks.new(); t.name = n; s = t.strips.new(n, 0, act); s.action_slot = slot; t.mute = True; out[n] = (act, slot)
    ad.action = None; return out
def show(arm, clips, n, fr):
    ad = arm.animation_data
    if n in clips: ad.action, ad.action_slot = clips[n]
    else: ad.action = None
    bpy.context.scene.frame_set(fr)
