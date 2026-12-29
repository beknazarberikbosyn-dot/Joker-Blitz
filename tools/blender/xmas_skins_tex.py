"""Лица рождественских скинов и их ткани. usage: xmas_skins_tex.py <out dir>   Пространство (u, v) как в skins_tex.py"""
import textures as T
from textures import *
#        тон кожи, тень, тёплый, губы, складки, мех (сила шума)
F = {'santa': ('e6a688', 'a3523e', 'd8453a', 'b85a4c', .55, 0), 'elf': ('f3c3a0', 'b86a50', 'e8574a', 'c8584c', .10, 0), 'deer': ('7a4d2d', '3f2413', 'a8683c', '2a1610', .0, .07), 'snowman': ('f1f6fa', '9fbcd0', 'f0a8a8', '3d5a70', .0, .02),
     'grump': ('5b3a80', '2c1740', '8a5fb0', '35184a', .55, .07), 'krampus': ('8f705d', '46302a', 'a86a56', '4e2a26', .55, .03), 'bear': ('f0efeb', 'a9a7a8', 'e8d8d4', '3a3336', .0, .05)}
SM = {'santa': .11, 'elf': .13, 'deer': .10, 'snowman': .17, 'grump': -.05, 'krampus': .13, 'bear': .10}
def ml(u, sm, m0=-.47): return m0 + sm * np.minimum(1.3, np.abs(u) / .42) ** 2
def face(who):
    base, dark, warm, lip, wr, fur = F[who]; n = 768; x, y = grid(n); u, v = x * 2 - 1, 1 - y * 2; au = np.abs(u); f = fbm(n, 2.2, 700 + len(who)); c = np.ones((n, n, 3)) * col(base) * (1 + .035 * f)[..., None]
    if fur: c = c * (1 + fur * fbm(n, 1.3, 711, 6, 1e9, (3, 14)) + fur * .5 * fbm(n, 1.0, 712, 20))[..., None]
    def over(m, k, a=1.0):
        nonlocal c; m = (np.clip(m, 0, 1) * a)[..., None]; c = c * (1 - m) + (col(k) if isinstance(k, str) else k) * m
    g = lambda cx, cy, sx, sy: np.exp(-((au - cx) / sx) ** 2 - ((v - cy) / sy) ** 2); an = who in ('deer', 'bear', 'snowman')
    over(g(.40, .15, .24, .17), dark, .30 if an else .50 if who in ('grump', 'krampus') else .36); over(g(.40, .34, .26, .05), dark, .10 if an else .25)
    if not an: over(g(.155, -.10, .035, .16), dark, .35); over(g(.0, -.225, .13, .03), dark, .55); over(g(.075, -.185, .035, .022), '2a120f', .75)
    over(g(.60, -.14, .20, .17), warm, dict(santa=.72, elf=.60, snowman=.42, grump=.30, krampus=.25).get(who, .0)); over(g(0, -.12, .15, .12), warm, dict(santa=.62, elf=.62).get(who, .0)); over(g(0, -.66, .22, .045), dark, .06 if an else .30); over(sm(.72, 1.0, au), dark, .10 if an else .30); over(sm(-.75, -1, v), dark, .10 if an else .35)
    fold = np.abs(au - (.20 + .36 * np.clip((-.12 - v) / .40, 0, 1) ** .8)); over(sm(.045, 0, fold) * sm(-.10, -.2, v) * sm(-.56, -.46, v), dark, wr * .9)
    if wr > .3:
        for k, h in enumerate((.52, .62, .73)): over(sm(.016, 0, np.abs(v - h - .02 * np.cos(u * 7 + k))) * sm(.62, .4, au), dark, .45)
        for k in (-1, 0, 1): over(sm(.012, 0, np.abs(v - .13 - k * .055 * (1 + (au - .64) * 5))) * sm(.64, .67, au) * sm(.84, .74, au), dark, .5)
        over(g(.40, -.03, .16, .035), dark, .45); over(sm(.014, 0, np.abs(au - .045 - .02 * (v - .3))) * g(.05, .36, .1, .09), dark, .5)
    if who == 'deer': over(np.clip(1.5 * np.exp(-(u / .40) ** 2 - ((v + .50) / .30) ** 2), 0, 1), 'dcc7a4', .85); over(g(.40, .17, .20, .16), 'c9a67c', .55); over(np.exp(-(u / .11) ** 2) * sm(-.3, .1, v), '54321c', .5)
    if who == 'bear': over(np.clip(1.4 * np.exp(-(u / .42) ** 2 - ((v + .42) / .30) ** 2), 0, 1), 'faf8f4', .8); over(sm(.020, .004, au) * sm(-.18, -.24, v) * (v > ml(u, SM[who])), '3a3336', .7)
    if who == 'deer': over(sm(.020, .004, au) * sm(-.22, -.28, v) * (v > ml(u, SM[who])), '2a1610', .7)
    if who == 'grump': over(np.clip(1.4 * np.exp(-(u / .52) ** 2 - ((v + .50) / .30) ** 2), 0, 1), 'a084c4', .7); over(g(.40, .16, .22, .15), '2a1238', .55)
    if who == 'krampus': over(g(.40, .16, .24, .16), '2c1c1c', .35)
    if who == 'elf': over(((np.random.default_rng(5).random((n // 8, n // 8)) > .93).astype(np.float32).repeat(8, 0).repeat(8, 1)) * g(.42, -.08, .28, .10), '9a5a38', .45)
    d = v - ml(u, SM[who]); q = np.clip(1 - (u / .43) ** 2, 0, 1); lu, ll = (.030, .050) if an else (.038, .066); bow = 1 - .35 * np.exp(-(u / .05) ** 2); lips = np.where(d > 0, sm(1.12, .9, d / (lu * bow * q ** .6 + 1e-4)), sm(1.12, .9, -d / (ll * q ** .7 + 1e-4))) * (q > .005)
    over(lips, lip, .30 if an else .75); over(np.exp(-((d + ll * .5) / .018) ** 2) * q * sm(.2, .05, au), 'f0b0a4', 0 if an else .3); over(sm(.018, 0, np.abs(d)) * (q > .0), '24100f' if who != 'snowman' else '2b3f50', .85)
    save('s_face_' + who, cv2.GaussianBlur(c.astype(np.float32), (0, 0), 1.0), 90)
def beast(who):
    """морда зверя в боковой проекции beasts.BOX: по горизонтали от носа к затылку, та же шерсть, что на теле"""
    n = 768; x, y = grid(n); Y, Z = -.26 + .42 * x, 1.54 - .32 * y; fur = cv2.cvtColor(cv2.resize(cv2.imread(T.OUT + '/x_fur.webp'), (n // 2, n // 2)), cv2.COLOR_BGR2RGB).astype(np.float32) / 255; fur = np.tile(fur, (2, 2, 1)); c = np.ones((n, n, 3), np.float32) * col('8a5a36' if who == 'deer' else 'f6f6f4')
    w = .012 * fbm(n, 1.6, 720, 5)
    def over(m, k, a=1.0):
        nonlocal c; m = (np.clip(m, 0, 1) * a)[..., None]; c = c * (1 - m) + col(k) * m
    g = lambda cy, cz, sy, sz: np.exp(-((Y - cy) / sy) ** 2 - ((Z - cz) / sz) ** 2)
    if who == 'deer':
        over(sm(-.105, -.150, Y + w), 'e2d3b8', .95); over(sm(1.352, 1.318, Z + w), 'd8c6a6', .85); over(g(-.075, 1.425, .055, .018), '5a3820', .55); over(g(-.022, 1.440, .042, .036), 'd9c19a', .75); over(g(-.022, 1.440, .026, .022), '2a170c', .8); over(g(-.200, 1.345, .020, .030), '4a3324', .5)
    else:
        over(sm(-.10, -.20, Y + w), 'e4dfd6', .8); over(g(-.055, 1.428, .022, .016), '5d5654', .55); over(g(-.195, 1.372, .016, .028), '4a4345', .55); over(sm(1.36, 1.28, Z), 'dcd8d0', .5)
    save('s_face_' + who, np.clip(c * fur, 0, 1), 90)
def cloths():
    n = 512; x, y = grid(n); R, G_, W = col('b51a24'), col('1f7040'), col('f2ece0'); kn = (.60 + .40 * np.clip(1 - np.abs(((y * 40 + np.abs((x * 32) % 1 - .5) * 1.1) % 1) - .5) * 2, 0, 1) ** .6) * (.78 + .22 * np.abs(np.sin(x * 32 * np.pi)))
    t = (y * 2) % 1; c = np.where((t < .36)[..., None], R, np.where((t < .46)[..., None], W, np.where((t < .82)[..., None], G_, np.where((t < .92)[..., None], W, R)))); save('x_scarf', c * kn[..., None], 88)
    t = (y * 4) % 1; c = np.where((t < .5)[..., None], R, G_) * (1 - .25 * sm(.06, 0, np.minimum(np.abs(t - .5), np.minimum(t, 1 - t))))[..., None]; save('x_tights', c * cloth_base(n, 801)[..., None], 88)
if __name__ == '__main__': os.makedirs(T.OUT, exist_ok=True); [face(k) for k in F if k not in ('deer', 'bear', 'snowman')]; beast('deer'); beast('bear'); cloths()
