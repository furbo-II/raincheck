# Second step after signs.js: sheet of letters -> distance to the nearest edge, which stays sharp however close you stand.
# python3 dev/tools/signs.py <in.png> assets/signs.webp     needs numpy, scipy, Pillow
import json, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
src, out = sys.argv[1:3]; A = json.load(open(src + '.json')); m = np.asarray(Image.open(src).convert('L')) > 127; S = m.shape[0] // 4; N = 320; O = np.zeros((N * 4, N * 8), 'uint8')
for n, a in enumerate(A):
    X = ((n & 3) + (n >> 4) * 4) * S; Y = (n >> 2 & 3) * S; c = m[Y:Y + S, X:X + S]; w, h = max(a, 1.), max(1. / a, 1.)  # true proportions, shorter side = 1
    q = (h / S, w / S); d = edt(c, sampling=q) - edt(~c, sampling=q); v = np.clip(.5 + d / .16, 0, 1)
    x = (n & 3) + (n >> 4) * 4; y = n >> 2 & 3; O[y * N:(y + 1) * N, x * N:(x + 1) * N] = np.asarray(Image.fromarray((v * 255).astype('uint8')).resize((N, N), Image.BOX))
Image.fromarray(O).save(out, quality=88, method=6); print(O.shape)
