# raw floats -> 8 bit files the page loads: value = (byte/255)^2 * 6
import numpy as np, subprocess, io, base64
from PIL import Image
aw, ah = map(int, subprocess.check_output(['node', '-e', "for(const f of ['map','sim','faces'])require('./public/shared/'+f+'.js');console.log(FACES.AW,FACES.AH)"]).split())
enc = lambda a: (np.sqrt(np.clip(np.nan_to_num(a), 0, 6) / 6) * 255 + .5).astype(np.uint8)
a = np.fromfile('/tmp/bake/lm.raw', np.float32).reshape(ah, aw, 3); b = io.BytesIO(); Image.fromarray(enc(a)).save(b, 'PNG', optimize=True)
p = np.fromfile('/tmp/bake/pr.raw', np.float32); q = base64.b64encode(enc(p).tobytes()).decode(); open('public/assets/baked.js', 'w').write('// Baked lighting, written by tools/bake.sh. Do not edit.\nconst BAKED = {\n  probes: "' + q + '",\n  light: "data:image/png;base64,' + base64.b64encode(b.getvalue()).decode() + '"\n};\n'); print(a.mean((0, 1)), np.percentile(a, [50, 90, 99, 99.9]), p.mean())
