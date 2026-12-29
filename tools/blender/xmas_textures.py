"""Рождественские текстуры. usage: xmas_textures.py <artDir> <outDir = public/textures/xmas> [only]   artDir готовит tools/art/xmas.mjs"""
import textures as T
from textures import *
def logs():
    """стена из круглых брёвен: 4 венца на тайл, брёвна лежат вдоль U"""
    n = 1024; x, y = grid(n); a, b, rg = [np.ascontiguousarray(z) for z in woodfn(n, 501, (1, 10))]; k = np.floor(y * 4); f = (y * 4) % 1 - .5; tone = np.array([.03, -.06, .07, -.02])[k.astype(int)]
    pr = np.sqrt(np.clip(1 - (f * 1.98) ** 2, 0, 1)); gap = sm(.42, .47, np.abs(f)); t = .50 + .10 * a + .06 * b + .14 * (rg - .5) + tone; cr = sm(1.5, 2.3, fbm(n, 1.6, 521, 1, 1e9, (1, 30)))
    knot = np.zeros((n, n), np.float32); r = np.random.default_rng(4)
    for i in range(7): cx, cy = r.random(), (r.integers(0, 4) + .5 + r.uniform(-.15, .15)) / 4; dx = (x - cx + .5) % 1 - .5; dy = y - cy; d = np.hypot(dx * .8, dy); knot = np.maximum(knot, sm(.022, .010, d) + .5 * sm(.004, 0, np.abs(d - .030)))
    c = ramp(t, [(0, '4a2812'), (.35, '7a4720'), (.6, 'a56a34'), (1, 'cf9555')]) * (1 - .45 * cr - .55 * knot)[..., None]; ch = np.stack([col('b9a88c')] * 1)[0]; c = c * (.42 + .58 * pr)[..., None]; c = c * (1 - gap[..., None]) + ch * (.55 + .12 * fbm(n, 1.4, 531))[..., None] * gap[..., None]
    out('x_log', c, pr * 1.6 * (1 - gap) + gap * .55 + .035 * a + .03 * b - .12 * cr - .06 * knot, 7, .68 + .08 * a + .1 * cr, ao=.45 + .55 * pr)
def planks(name, seed, stops, rows, k):
    n = 1024; x, y = grid(n); a, b, rg = [np.ascontiguousarray(z) for z in woodfn(n, seed, (1, 12))]; j = np.floor(y * rows).astype(int); r = np.random.default_rng(seed); off = r.random(rows); tn = r.uniform(-.13, .13, (rows, 2))
    xx = (x * 1 + off[j]) % 1; s = (xx * 2).astype(int) % 2; e = np.minimum(np.abs(((y * rows) % 1) - .5) * -1 + .5, np.minimum((xx * 2) % 1, 1 - (xx * 2) % 1) * rows / 2); g = sm(.004, .030, e)
    sh = np.stack([np.roll(a, int(off[q] * n), 1) for q in range(1)])[0]; t = .5 + .13 * sh + .07 * b + .13 * (rg - .5) + tn[j, s]; pore = sm(1.4, 2.4, b); nail = np.zeros((n, n), np.float32)
    for q in (.022, .978): nail = np.maximum(nail, sm(.045, .025, np.hypot((((xx * 2) % 1) - q) * rows / 2, ((y * rows) % 1 - .25))) + sm(.045, .025, np.hypot((((xx * 2) % 1) - q) * rows / 2, ((y * rows) % 1 - .75))))
    wear = sm(.2, 2, fbm(n, 2.3, seed + 9)); c = ramp(t, stops) * (1 - .35 * pore - .5 * nail)[..., None] * (.28 + .72 * g)[..., None] * (1 - .12 * wear)[..., None]
    out(name, c, g * .5 + .05 * sh + .03 * b - .1 * pore - .1 * nail, k, .42 + .12 * wear + .1 * pore + .3 * (1 - g), ao=.5 + .5 * g)
def floor(): planks('x_floor', 551, [(0, '3a1f10'), (.35, '6a3d1e'), (.65, '94602f'), (1, 'b98247')], 8, 5)
def roof(): planks('x_roof', 571, [(0, '32200f'), (.35, '5c3a1d'), (.65, '85592e'), (1, 'a87a45')], 6, 5)
def snowf(X, Y, r):
    """маска шестилучевой снежинки радиуса r"""
    R = np.hypot(X, Y); A = np.arctan2(X, Y); a = np.abs(((A + np.pi / 6) % (np.pi / 3)) - np.pi / 6); u, v = R * np.cos(a), R * np.sin(a); w = r * .055
    m = sm(w * 1.4, w, v) * (u < r); 
    for q, l in ((.42, .30), (.70, .22)): m = np.maximum(m, sm(w * 1.3, w * .8, np.abs((u - r * q) * .7071 - v * .7071)) * (v < r * l) * (u > r * q - w))
    return m
def velvet():
    n = 1024; x, y = grid(n); o = np.zeros((n, n), np.float32)
    for cx, cy, r in ((.25, .25, .115), (.75, .75, .115), (.75, .25, .05), (.25, .75, .05)): X, Y = (x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5; o = np.maximum(o, snowf(X, Y, r))
    f = fbm(n, 2.2, 151); f2 = fbm(n, .4, 152, 100); c = ramp(.5 + .1 * f + .06 * f2, [(0, '4a040a'), (.5, '940f1a'), (1, 'c02a32')]); c = c * (1 - o[..., None] * .92) + col('ecd9b0') * o[..., None] * .92; out('velvet', c, .05 * f2 + .15 * blur(o, 1.5) + .03 * f, 5, .84 - .1 * o + .03 * f)
def leather():
    n = 512; f = fbm(n, 1.4, 191, 14, 60); cre = 1 - sm(0, .5, np.abs(f)); g = fbm(n, 2.2, 192); out('leather', ramp(.45 + .12 * g, [(0, '062015'), (.6, '10492f'), (1, '26704a')]) * (1 - .35 * cre)[..., None], -.22 * cre + .05 * g, 4, .5 + .08 * g + .12 * cre)
def wood():
    n = 1024; a, b, rg = [np.ascontiguousarray(z) for z in woodfn(n, 101)]; t = .45 + .13 * a + .08 * b + .16 * (rg - .5); pore = sm(1.3, 2.4, b); c = ramp(t, [(0, '2a1208'), (.35, '55290f'), (.65, '824818'), (1, 'ab6c30')]) * (1 - .4 * pore)[..., None]; sc = cracks(n, 131, .015, 5); out('wood', c * (1 + .3 * sc)[..., None], .06 * a + .04 * b - .16 * pore - .08 * sc, 5, .42 + .07 * a + .18 * pore + .12 * sc)
def table():
    """та же столешница, но со своей инкрустацией и чуть теплее"""
    T.table(); p = f'{T.OUT}/table_c.webp'; im = cv2.imread(p).astype(np.float32) / 255; cv2.imwrite(p, (np.clip(im * np.array([.86, .97, 1.10], np.float32), 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
def fir():
    """еловая лапа со снегом, альфа; растёт вдоль +V"""
    n = 1024; k = 4; N = n; im = np.zeros((N, N, 3), np.float32); al = np.zeros((N, N), np.float32); r = np.random.default_rng(12); im[:] = col('14402a')
    def line(p, q, c, w):
        c = [float(v) for v in c]; f = lambda v: (int(v[0] * 16 * N), int((1 - v[1]) * 16 * N)); cv2.line(im, f(p), f(q), c, w, cv2.LINE_AA, 4); cv2.line(al, f(p), f(q), 1., w, cv2.LINE_AA, 4)
    def twig(p, ang, L, dens, w0):
        d = np.array([np.sin(ang), np.cos(ang)]); m = int(L * dens); s0 = []
        for i in range(m):
            t = i / m; q = p + d * L * t; ln = (.062 * (1 - .55 * t) + .012) * r.uniform(.85, 1.15)
            for s in (-1, 1):
                a = ang + s * r.uniform(.55, 1.0); e = q + np.array([np.sin(a), np.cos(a)]) * ln; g = r.random(); c = ramp(np.array([[g]]), [(0, '0c3020'), (.5, '1c6038'), (.85, '3b8b52'), (1, '6fb27a')])[0, 0]; line(q, e, c, 3); s0.append((q, e))
        line(p, p + d * L * .97, col('4a3018'), w0)
        for q, e in s0:
            if r.random() < .10: line(q + (e - q) * .45, e, col('f2f7fa') * r.uniform(.86, 1), 4)
    base = np.array([.5, .02])
    for t in np.linspace(.10, .80, 9):
        for s in (-1, 1): twig(base + np.array([0, .96]) * t, s * (.95 - .25 * t), .46 * (1 - t) ** .75 + .05, 150, 4)
    twig(base, 0, .94, 160, 7); a = np.clip(al, 0, 1); cv2.imwrite(f'{T.OUT}/x_fir.webp', np.dstack([np.clip(im[..., ::-1], 0, 1), a]).__mul__(255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
def sweets():
    n = 512; x, y = grid(n); f = fbm(n, 2.0, 601); f2 = fbm(n, 1.0, 602, 20); save('x_ginger', ramp(.5 + .12 * f + .07 * f2, [(0, '6b3513'), (.5, 'a45c22'), (1, 'd08a42')]) * (1 - .25 * sm(1.6, 2.6, f2))[..., None], 88)
    s = ((x + y) * 2) % 1; k = sm(0, .02, np.minimum(np.abs(s - .0), np.abs(s - .5))) ; c = np.where((s < .5)[..., None], col('c1121f'), col('f7f2ea')); t = sm(.012, .004, np.abs(s - .75) - .02)[..., None]; c = c * (1 - t) + col('1f7a48') * t; save('x_candy', cv2.GaussianBlur(c.astype(np.float32), (0, 0), .8), 90)
    # вязаный узор для чулок, подушек и свитеров
    n = 512; g = 32; X, Y = np.floor(x * g).astype(int), np.floor(y * g).astype(int); rows = {0: '1', 1: '1', 4: '10', 5: '01', 8: '0001000', 9: '1001001', 10: '0101010', 11: '1111111', 12: '0101010', 13: '1001001', 14: '0001000', 17: '01', 18: '10', 21: '1', 24: '00100', 25: '01110', 26: '11111', 27: '00100'}; m = np.zeros((g, g))
    for j, r in rows.items():
        for i in range(g): m[j, i] = r[(i + (2 if j > 23 else 0)) % (len(r) + (1 if len(r) > 2 else 0))] == '1' if (i + (2 if j > 23 else 0)) % (len(r) + (1 if len(r) > 2 else 0)) < len(r) else 0
    v = (.55 + .45 * np.clip(1 - np.abs(((y * g + np.abs((x * g) % 1 - .5) * 1.1) % 1) - .5) * 2, 0, 1) ** .6) * (.75 + .25 * np.abs(np.sin(x * g * np.pi))); c = np.where((m[Y, X] > 0)[..., None], col('f4ecdd'), col('b0151f')); c[(Y == 0) | (Y == 21)] = col('1c6b44'); save('x_knit', c * v[..., None] * (1 + .06 * fbm(n, 1.5, 611))[..., None], 88)
    c = np.ones((n, n, 3), np.float32) * col('eef2f5'); f = fbm(n, 1.5, 621, 6); h = fbm(n, 1.2, 622, 1, 1e9, (3, 14)); save('x_fur', c * (.93 + .035 * f + .025 * h)[..., None], 86)
def art():
    for k in ('carpet', 'x_list'): im = cv2.imread(f'{T.ART}/{k}.png').astype(np.float32)[..., ::-1] / 255; H, W = im.shape[:2]; f = cv2.resize(fbm(1024, 2.4, 301 + len(k)), (W, H)); save(k, im * (1 + .07 * f)[..., None] * .97)
    for k in ('reel', 'x_wrap'): save(k, cv2.imread(f'{T.ART}/{k}.png').astype(np.float32)[..., ::-1] / 255, 90)
    im = cv2.imread(f'{T.ART}/cards.png').astype(np.float32)[..., ::-1] / 255; r = np.random.default_rng(1); save('cards', im + cv2.GaussianBlur(r.normal(0, 1, im.shape[:2]).astype(np.float32), (0, 0), 1)[..., None] * .02, 91)
def jester():
    """костюм Джестера в рождественских цветах: те же выкройки, другая ткань"""
    n = 1024; x, y = grid(n); RD, GR, GO, WH, DG = col('b01420'), col('135a38'), col('d09a3c'), col('f2ece0'), col('0a3522')
    d = np.abs(x - .5) + np.abs(y - .5); k = sm(.496, .502, d)[..., None]; dd = np.abs(d - .5); c = RD * (1 - k) + GR * k; fl = np.zeros((n, n), np.float32)
    for cx, cy, r in ((.5, .5, .17), (0, 0, .17)): fl = np.maximum(fl, snowf((x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5, r))
    c = c * (1 - .9 * fl[..., None]) + WH * .9 * fl[..., None]; se = sm(.026, .017, dd)[..., None]; c = c * (1 - se) + WH * se; st = np.minimum(np.hypot(np.minimum(x, 1 - x), y - .5), np.hypot(x - .5, np.minimum(y, 1 - y))); st = sm(.055, .047, st)[..., None]; c = c * (1 - st) + col('f0c052') * st; save('j_harl', c * cloth_base(n, 401)[..., None], 90)
    s = ((x + y) * 2) % 1; c = np.where((s < .5)[..., None], RD, WH); t = sm(.03, .02, np.abs(s - .75))[..., None]; c = c * (1 - t) + GR * t; save('j_strp', c * cloth_base(n, 411)[..., None], 90)
    for nm, b in (('j_viol', GR), ('j_crim', RD)):
        o = np.zeros((n, n), np.float32)
        for cx, cy, r in ((.25, .25, .10), (.75, .75, .10), (.75, .25, .04), (.25, .75, .04)): o = np.maximum(o, snowf((x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5, r))
        o = o[..., None] * .75; save(nm, (b * (1 - o) + WH * o) * cloth_base(n, 421)[..., None], 90)
    f = fbm(n, 2.4, 431, 1, 1e9, (1, 6)); save('j_gold', ramp(.55 + .13 * f, [(0, 'c8bfae'), (.5, 'ece5d8'), (1, 'ffffff')]) * (cloth_base(n, 432)[..., None]), 90)
    # маска: румянец, красный нос, зелёные и красные ромбы вместо фиолетовых
    m = cv2.imread(f'{T.OUT}/../j_mask.webp').astype(np.float32)[..., ::-1] / 255; N = m.shape[0]; X, Y = grid(N); u, v = X * 2 - 1, 1 - Y * 2; vi = np.clip((m[..., 2] - m[..., 1]) * 4 - .15, 0, 1) * (m.max(2) < .55); m = m * (1 - vi[..., None]) + col('12633d') * vi[..., None]
    ns = sm(.105, .075, np.hypot(u, (v + .165) * .9)); m = m * (1 - ns[..., None]) + col('d3121f') * ns[..., None]; hl = sm(.022, .01, np.hypot(u + .03, v + .11)); m = m * (1 - hl[..., None]) + hl[..., None]; save('j_mask', m, 93)
if __name__ == '__main__':
    os.makedirs(T.OUT, exist_ok=True); jobs = [logs, floor, roof, velvet, leather, wood, table, fir, sweets, art, jester]
    if len(sys.argv) > 3: jobs = [globals()[k] for k in sys.argv[3].split(',')]
    with Pool(4) as p: rs = [p.apply_async(j) for j in jobs]; [r.get() for r in rs]
