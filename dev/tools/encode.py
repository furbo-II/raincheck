# raw floats -> 8 bit pictures the page loads. Light = (byte/255)^2 * 6, direction = byte/255*2-1
import numpy as np, subprocess, io, base64, os
from PIL import Image
n = int(os.environ.get('MAP', 0)); D = '/tmp/bake%d/' % n
aw, ah = map(int, subprocess.check_output(['node', '-e', "require('./test/load.js');console.log(FACES.AW,FACES.AH)"]).split())
raw = lambda f: np.fromfile(D + f, np.float32)
enc = lambda a: (np.sqrt(np.clip(np.nan_to_num(a), 0, 6) / 6) * 255 + .5).astype(np.uint8)
def pic(a, **o): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', method=6, **o); return '"data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode() + '"'
a = raw('lm.raw').reshape(ah, aw, 3); d = raw('dir.raw').reshape(ah, aw, 3); p = raw('pr.raw'); v = raw('vol.raw').reshape(12, 59, 75, 3)
out = {'probes': '"' + base64.b64encode(enc(p).tobytes()).decode() + '"', 'light': pic(enc(a), quality=95), 'dir': pic((np.clip(np.nan_to_num(d), -1, 1) * 127.5 + 127.5).astype(np.uint8), quality=72), 'vol': pic(enc(v).reshape(12 * 59, 75, 3), lossless=True)}
open('public/assets/' + ('baked-roofs.js' if n else 'baked.js'), 'w').write('// Baked lighting, written by tools/bake.sh. Do not edit.\nconst ' + ('BAKED2' if n else 'BAKED') + ' = {\n' + ',\n'.join('  %s: %s' % q for q in out.items()) + '\n};\n')
print({k: len(q) // 1024 for k, q in out.items()}, 'light', a.mean((0, 1)), np.percentile(a, [10, 50, 90, 99, 99.9]), 'probes', p.mean(), 'air', v.mean(), np.percentile(v, [50, 90, 99]))
