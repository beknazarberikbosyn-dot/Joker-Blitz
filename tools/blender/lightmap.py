"""Запечённый свет (.npy из hall.py bake) -> public/textures/lm_*.webp. Кодирование: sqrt(L / LM_MAX), см. src/scene/materials.ts
usage: lightmap.py <dir с .npy> [имя,имя]; LM_OUT меняет папку (рождественский зал кладёт свои в textures/xmas)"""
import sys, os, numpy as np, cv2
from PIL import Image
MAX = {'cool': 6, 'warm': 12}; D = sys.argv[1]; OUT = os.environ.get('LM_OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/textures')
names = sys.argv[2].split(',') if len(sys.argv) > 2 else [f'{k}_{s}' for k in MAX for s in ('arch', 'decor')]
for n in names:
    a = np.load(f'{D}/{n}.npy')[..., :3].astype(np.float32); m = MAX[n.split('_')[0]]
    print(n, a.shape, 'p50 %.3f p99 %.2f p99.9 %.2f max %.2f' % (*np.percentile(a, [50, 99, 99.9]), a.max()))
    e = np.sqrt(np.clip(a / m, 0, 1)); e = cv2.medianBlur(e, 3); e = cv2.bilateralFilter(e, 7, .05, 3.0)
    Image.fromarray((np.clip(e + (np.random.default_rng(1).random(e.shape) - .5) / 255, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/lm_{n}.webp', quality=92, method=5)
