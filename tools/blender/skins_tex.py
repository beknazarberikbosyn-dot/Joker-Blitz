"""Textures for the player skins. usage: skins_tex.py <out dir>   Faces are painted in the (u, v) space of skins.py: u, v in -1..1, v up."""
import textures as T
from textures import *
SKIN = {'king': 'e2ab88', 'queen': 'efc4a6', 'bishop': 'e6b395', 'exec': 'cf9673', 'peasant': 'd39c76'}
def ml(u, smile=.07, m0=-.47): return m0 + smile * np.minimum(1.3, np.abs(u) / .42) ** 2     # shared with skins.py
def face(who):
    n = 768; x, y = grid(n); u, v = x * 2 - 1, 1 - y * 2; au = np.abs(u); f = fbm(n, 2.2, 700 + len(who)); c = np.ones((n, n, 3)) * col(SKIN[who]) * (1 + .035 * f)[..., None]
    def over(m, k, a=1.0):
        nonlocal c; m = (np.clip(m, 0, 1) * a)[..., None]; c = c * (1 - m) + (col(k) if isinstance(k, str) else k) * m
    g = lambda cx, cy, sx, sy: np.exp(-((au - cx) / sx) ** 2 - ((v - cy) / sy) ** 2)
    dark, warm = {'king': ('9a5038', 'cf5a44'), 'queen': ('b06a5a', 'e0605c'), 'bishop': ('a8604c', 'd86a58'), 'exec': ('7c4a34', 'b05a40'), 'peasant': ('8e5236', 'c86044')}[who]
    over(g(.40, .15, .24, .17), dark, .42); over(g(.40, .34, .26, .05), dark, .25)                     # sockets, lid crease
    over(g(.155, -.10, .035, .16), dark, .35); over(g(.0, -.225, .13, .03), dark, .6); over(g(.075, -.185, .035, .022), '3a1a14', .75)   # nose side, under the tip, nostrils
    over(g(0, -.10, .13, .10), warm, .38); over(g(.60, -.12, .20, .17), warm, {'queen': .62, 'bishop': .6}.get(who, .38))
    over(g(0, -.66, .22, .045), dark, .32); over(sm(.72, 1.0, au), dark, .30); over(sm(-.75, -1, v), dark, .35)
    fold = np.abs(au - (.20 + .36 * np.clip((-.12 - v) / .40, 0, 1) ** .8)); over(sm(.045, 0, fold) * sm(-.10, -.2, v) * sm(-.56, -.46, v), dark, {'queen': .12, 'bishop': .6}.get(who, .4))
    if who in ('bishop', 'exec', 'king'):
        for k, h in enumerate((.52, .62, .73)): over(sm(.016, 0, np.abs(v - h - .02 * np.cos(u * 7 + k))) * sm(.62, .4, au), dark, .5 if who == 'bishop' else .25)
        for k in (-1, 0, 1): over(sm(.012, 0, np.abs(v - .13 - k * .055 * (1 + (au - .64) * 5))) * sm(.64, .67, au) * sm(.84, .74, au), dark, .5 if who == 'bishop' else .25)
        over(g(.40, -.03, .16, .035), dark, .4)
    if who == 'exec': over(sm(-.15, -.45, v) * (.55 + .25 * fbm(n, 1.0, 733)) * sm(.05, .12, np.abs(v - ml(u)) + (au > .42) * .2), '5a4a44', .5)
    d = v - ml(u); q = np.clip(1 - (u / .43) ** 2, 0, 1); lu, ll = (.060, .092) if who == 'queen' else (.036, .062); bow = 1 - .35 * np.exp(-(u / .05) ** 2)
    lips = np.where(d > 0, sm(1.12, .9, d / (lu * bow * q ** .6 + 1e-4)), sm(1.12, .9, -d / (ll * q ** .7 + 1e-4))) * (q > .005); lip = {'queen': 'b41c28', 'king': 'b0584a', 'bishop': 'c0705f', 'exec': '94523f', 'peasant': 'b0604c'}[who]
    over(lips, lip, .95 if who == 'queen' else .75); over(np.exp(-((d + ll * .5) / .018) ** 2) * q * sm(.2, .05, au), 'f0b0a4', .35); over(sm(.016, 0, np.abs(d)) * (q > .0), '4a1812', .8)
    if who == 'queen': over(sm(.028, .018, np.hypot(u - .50, v + .34)), '2a1210', .9); over(g(.42, .27, .20, .07), 'a05a78', .45)
    if who == 'peasant': over(((np.random.default_rng(5).random((n // 8, n // 8)) > .93).astype(np.float32).repeat(8, 0).repeat(8, 1)) * g(.45, -.05, .26, .10), '9a5a38', .35)
    save('s_face_' + who, cv2.GaussianBlur(c.astype(np.float32), (0, 0), 1.0), 90)
def cloths():
    n = 512; x, y = grid(n); r = np.random.default_rng(9)
    c = np.ones((n, n, 3)) * col('ece6da') * (1 + .05 * fbm(n, 2, 741))[..., None]                       # ermine: white fur with black tails
    for i in range(5):
        for j in range(5):
            cx, cy = (i + .5 * (j % 2) + .25) / 5, (j + .5) / 5; dx = (x - cx + .5) % 1 - .5; dy = (y - cy + .5) % 1 - .5; m = sm(.030, .016, np.hypot(dx * 1.5, dy * .62) + .012 * (dy < 0)); c = c * (1 - m[..., None]) + col('2a1414') * m[..., None]
    save('s_ermine', c, 88)
    cb = cloth_base(n, 751)
    def orn(X, Y): R = np.hypot(X, Y); A = np.arctan2(Y, X); return np.clip(sm(.02, 0, np.abs(R - .20 - .07 * np.cos(4 * A))) + sm(.05, .04, R) + sm(.014, 0, np.abs(R - .34 - .04 * np.cos(8 * A))), 0, 1)
    X, Y = (x * 4) % 1 - .5, (y * 4) % 1 - .5; o = orn(X, Y)[..., None]
    for nm, b, k in (('s_blue', '16407e', 'c08a2e'), ('s_cream', 'e2cf9c', 'b98a34')): save(nm, (col(b) * (1 - .32 * o) + col(k) * .32 * o) * cb[..., None], 88)
    X, Y = (x * 24), (y * 24); row = np.floor(Y); X = X + .5 * (row % 2); d = np.hypot(X % 1 - .5, (Y % 1 - .5) * 1.1); save('s_mail', (np.ones((n, n, 3)) * (.05 + .42 * sm(.14, 0, np.abs(d - .40)))[..., None]) * col('cfd4dc'), 86)
    h = fbm(n, 2.0, 761, 1, 1e9, (22, 1)); h = (h - h.min()) / (h.max() - h.min()); save('s_hair', np.ones((n, n, 3)) * (.42 + .58 * h)[..., None], 86)
if __name__ == '__main__':
    os.makedirs(T.OUT, exist_ok=True); [face(k) for k in SKIN]; cloths()
