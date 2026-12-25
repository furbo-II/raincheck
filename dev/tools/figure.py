"""Builds assets/figure.js: the woman in a hooded rain coat who stands over the city as a hologram.

Usage: python3 dev/tools/figure.py <folder with base.pack and targets.pack>
The folder is `assets` of the npm package ara3d-data 1.4.0, which holds the MakeHuman base mesh and its shapes (CC0 1.0).
Pose, coat, hood and hair are made here. Needs numpy, scipy, scikit-image, trimesh and fast_simplification. Takes about a minute.
"""
import base64, gzip, json, os, struct, sys
import numpy as np, trimesh, fast_simplification
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

SRC, OUT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/figure.js')
KIND = {'Uint32Array': '<u4', 'Float32Array': '<f4', 'Uint8Array': 'u1', 'Uint16Array': '<u2', 'Int16Array': '<i2', 'Int32Array': '<i4'}


class Pack:
    """gzip, 4 bytes magic, length of the header, header as JSON, then the arrays"""
    def __init__(self, name):
        self.b = gzip.decompress(open(os.path.join(SRC, name), 'rb').read())
        n = struct.unpack('<I', self.b[4:8])[0]
        h = json.loads(self.b[8:8 + n])
        self.meta, self.at, self.arrays = h['meta'], (8 + n + 3) // 4 * 4, {a['name']: a for a in h['arrays']}

    def __getitem__(self, name):
        a = self.arrays[name]
        return np.frombuffer(self.b, dtype=KIND[a['type']], count=a['length'], offset=self.at + a['offset'])


unit = lambda a: np.array(a, float) / np.linalg.norm(a)


def rot(axis, deg):
    a, t = unit(axis), np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K


def aim(a, b):
    c = np.cross(unit(a), unit(b))
    s = np.linalg.norm(c)
    return np.eye(3) if s < 1e-6 else rot(c, np.degrees(np.arctan2(s, unit(a) @ unit(b))))


# ---------- body: shape, then pose
base, shapes = Pack('base.pack'), Pack('targets.pack')
v, region, quads = base['positions'].reshape(-1, 3).astype(float).copy(), base['regions'], base['faceVerts'].reshape(-1, 4).astype(int)


def morph(name, k):  # places and distances are both stored as differences to the one before
    if name not in shapes.meta['targets']: return
    s, n, scale = shapes.meta['targets'][name]
    i = np.cumsum(shapes['idx'][s:s + n].astype(np.int64))
    d = [np.cumsum(shapes[a + 'lo'][s:s + n].astype(np.uint16) | (shapes[a + 'hi'][s:s + n].astype(np.uint16) << 8), dtype=np.uint16).astype(np.int16) * scale for a in 'xyz']
    np.add.at(v, np.where(i < len(v), i, 0), np.stack(d, 1) * k)


for name, k in [('macrodetails/asian-female-young', .45), ('macrodetails/caucasian-female-young', .55), ('macrodetails/universal-female-young-averagemuscle-averageweight', .6), ('macrodetails/universal-female-young-averagemuscle-minweight', .4), ('head/head-oval', .4), ('mouth/mouth-scale-vert-incr', .25), ('eyes/l-eye-scale-incr', .25), ('eyes/r-eye-scale-incr', .25), ('neck/neck-scale-vert-incr', .25)]:
    morph(name, k)

joints, bones = base.meta['joints'], {b['name']: b for b in base.meta['bones']}
head = {n: v[joints[b['head']]].mean(0) for n, b in bones.items()}
tail = {n: v[joints[b['tail']]].mean(0) for n, b in bones.items()}
done, extra = {}, {}  # turn and place of every bone; what is added to its parent's turn


def solve(n):
    if n in done: return done[n]
    R, t = solve(bones[n]['parent']) if bones[n]['parent'] else (np.eye(3), np.zeros(3))
    at = R @ head[n] + t
    R2 = (extra[n](R, R @ (tail[n] - head[n])) if n in extra else np.eye(3)) @ R
    done[n] = (R2, at - R2 @ head[n])
    return done[n]


def turn(*q):
    M = np.eye(3)
    for a, g in q: M = M @ rot(a, g)
    return lambda R, d: M


to = lambda b: lambda R, d: aim(d, b)
X, Y, Z, UP = [1, 0, 0], [0, 1, 0], [0, 0, 1], np.array([-.25, 1., -.1])
palm = lambda R: (R @ (tail['finger3-1.R'] - head['wrist.R']), R @ (head['finger5-1.R'] - head['finger2-1.R']))


def open_hand(R, d):  # fingers forward, palm up
    f, a = palm(R)
    f = unit(f); n = unit(np.cross(f, a)); f2 = unit([.12, .16, 1.]); n2 = unit(UP - f2 * (UP @ f2))
    return np.stack([f2, n2, np.cross(n2, f2)], 1) @ np.stack([f, n, np.cross(n, f)], 1).T


def twist(R, d):  # half of the hand's turn already happens in the forearm
    d = unit(d); f, a = palm(R); n = np.cross(f, a); n = unit(n - d * (n @ d)); g = unit(UP - d * (UP @ d))
    return rot(d, np.degrees(np.arctan2(np.cross(n, g) @ d, n @ g)) * .55)


# leaning towards the street, head turned down to it, right hand held out into the rain
extra |= {'spine05': turn((X, 9)), 'spine03': turn((X, 9), (Y, 7)), 'spine01': turn((X, 7), (Y, 6)), 'neck01': turn((X, 7)), 'neck03': turn((X, 3), (Y, -6)), 'head': turn((Z, -5), (Y, -9), (X, 2)),
          'clavicle.R': turn((Y, 14), (Z, -6)), 'upperarm01.R': to([-.42, -.52, .74]), 'lowerarm01.R': to([-.10, .02, 1.]), 'lowerarm02.R': twist, 'wrist.R': open_hand, 'upperarm01.L': to([.34, -.93, .10]), 'lowerarm01.L': to([.10, -.93, .36])}
for finger, g in {'finger1': 6, 'finger2': 10, 'finger3': 16, 'finger4': 22, 'finger5': 26}.items():
    for j in (1, 2, 3): extra[f'{finger}-{j}.R'] = lambda R, d, a=g * (.8 if j == 1 else 1.): rot(np.cross(d, [-.1, 1., -.1]), a)

names = [b['name'] for b in base.meta['bones']]
for n in names: solve(n)
Rs, ts = (np.stack([done[n][k] for n in names]) for k in (0, 1))
bone, w = base['wBone'].astype(int), base['wVal'].astype(float)
rows = np.repeat(np.arange(len(v)), np.diff(base['wOff'].astype(int)))
total, posed = np.zeros(len(v)), np.zeros_like(v)
np.add.at(total, rows, w)
np.add.at(posed, rows, w[:, None] * (np.einsum('nij,nj->ni', Rs[bone], v[rows]) + ts[bone]))
v, region = (posed / np.maximum(total, 1e-9)[:, None])[:13380], region[:13380]
place = lambda n, at: done[n][0] @ at[n] + done[n][1]
tri = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])

# ---------- coat, hood and hair: distances to surfaces on a grid (1 unit = 10 cm), then a mesh around the zero line
h, lo = .07, np.array([-5.2, .2, -3.2])
n = np.ceil((np.array([4.8, 9.6, 6.4]) - lo) / h).astype(int)
G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
x, y, z = G.T
blur = lambda a, s: gaussian_filter(a.reshape(n), s).ravel()
body = trimesh.Trimesh(v, tri, process=False)
pts, fi = trimesh.sample.sample_surface_even(body, 110000, seed=1)
part = np.where((region[tri[fi]] == 0).any(1), 0, region[tri[fi]].max(1))
D, i = cKDTree(pts).query(G, distance_upper_bound=1.7, workers=-1)
ok = np.isfinite(D)
skin, near = np.full(len(G), 1.7), np.full(len(G), 2)
skin[ok] = D[ok] * np.where(((G[ok] - pts[i[ok]]) * body.face_normals[fi[i[ok]]]).sum(1) < 0, -1, 1)
near[ok] = part[i[ok]]


def smin(a, b, k):
    t = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - t) + a * t - k * t * (1 - t)


def noise(scale, seed):
    r = np.random.RandomState(seed); g = r.rand(40, 40, 40); q = G * np.array(scale) + 100 * r.rand(3); i = np.floor(q).astype(int) % 40; w = q - np.floor(q); w = w * w * (3 - 2 * w); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + g[(i[:, 0] + a) % 40, (i[:, 1] + b) % 40, (i[:, 2] + c) % 40] * (w[:, 0] if a else 1 - w[:, 0]) * (w[:, 1] if b else 1 - w[:, 1]) * (w[:, 2] if c else 1 - w[:, 2])
    return o


fold = noise([1.5, .42, 1.5], 1) * .62 + noise([3.1, .8, 3.1], 2) * .38
wrists = [place('wrist.' + a, head) for a in 'RL']
cuff = (near == 6) & (np.minimum(*[np.linalg.norm(G - q, axis=1) for q in wrists]) < .42)
arm, bare = np.isin(near, [4, 5]) | cuff, np.isin(near, [0, 6]) & ~cuff
flare = np.clip((4.4 - y) / 4.2, 0, 1.2) * ~arm
waist = np.exp(-((y - 1.75 - .12 * z) / .7) ** 2) * ~arm
thick = blur(np.where(bare, -.55, np.where(arm, .17, .19 + .34 * flare - .13 * waist)), 2.6)
soft = blur(np.where(near == 2, blur(skin, 3.2) - .10, skin), .8)
pleat = np.sin(np.arctan2(x - .05 * y, z - .6) * 17 + noise([.8, .3, .8], 9) * 7) * .045 * np.clip((2.5 - y) / 1.2, 0, 1) * ~arm
coat = soft - thick - (fold - .5) * (.20 + .34 * flare) - pleat
zipper = np.maximum(np.maximum(soft - thick - .055, np.abs(x - (.02 + .035 * (y - 1))) - .07), -(z - .4))
coat = np.minimum(coat, np.where(arm | (y > 5.4), 9, zipper))

# hood: an egg around the head, drawn out a little at the back, open at the front, resting on the shoulders
R, top = done['head'][0], (place('head', head) + place('head', tail)) / 2
e = (G - top) @ R  # x left, y up, z front of the head
ex, ey, ez = e.T
egg = lambda o, r: (np.linalg.norm((e - np.array(o)) / np.array(r), axis=1) - 1) * min(r)
neck = egg([0, -1.12, -.02], [1.22, .74, 1.10])
outer = smin(smin(egg([0, .02, .16], [1.06, 1.24, 1.30]), egg([0, .52, -.62], [.66, .74, .80]), .45), neck, .45)
outer = outer - (noise([1.6, 1.6, 1.6], 5) - .5) * .13 - (noise([3.2, 1.2, 3.2], 6) - .5) * .06
gap = np.maximum(egg([0, -.10, 1.95], [.92, 1.30, 1.75]), -(ez - .30))
hood = np.maximum(np.abs(outer + .05) - .07, -gap)
hood = smin(hood, np.sqrt(np.maximum(outer + .03, -1) ** 2 + (gap - .02) ** 2) - .075, .08)
collar = np.maximum(neck, -egg([0, -.30, .30], [.93, 1.15, 1.20]))
cloth = smin(smin(coat, collar, .40), hood, .10)
cloth = np.maximum(cloth, -(np.maximum(egg([0, -.12, 1.1], [.84, 1.16, 1.25]), -(ez - .10))))

# hair: a fringe under the hood and two strands that fall over the collar
wave = np.sin(ex * 21 + np.sin(ey * 3) * 1.2) * .018 + np.sin(ex * 47 + ey * 2) * .009
fringe = np.maximum(np.abs(egg([0, .10, .10], [.80, 1.07, 1.02]) - .03 + wave) - .045, np.maximum(-(ey - (.40 + .42 * np.abs(ex) - .25 * np.abs(ex) ** 2)), -(ez - .05)))


def strand(P, r0, r1):
    P, best = np.array(P, float), np.full(len(G), 9.)
    for k in range(len(P) - 1):
        a, d = P[k], P[k + 1] - P[k]
        t = np.clip(((e - a) @ d) / (d @ d), 0, 1)
        best = np.minimum(best, np.linalg.norm(e - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * ((k + t) / (len(P) - 1))))
    return best + wave * .8


hair = np.minimum(fringe, np.minimum(strand([[.66, .55, .62], [.80, .05, .72], [.78, -.55, .80], [.62, -1.15, 1.02], [.60, -1.75, 1.20]], .13, .03), strand([[-.66, .55, .62], [-.81, .02, .70], [-.76, -.60, .80], [-.66, -1.10, .98], [-.52, -1.55, 1.16]], .13, .03)))


def surface(field, s):
    p, f, _, _ = marching_cubes(gaussian_filter(field.reshape(n), s), 0, spacing=(h,) * 3)
    return trimesh.Trimesh(p + lo, f, process=True)


hair, cloth = surface(hair, .35), surface(cloth, .7)
cloth = trimesh.util.concatenate([p for p in cloth.split(only_watertight=False) if len(p.faces) > 1500])
trimesh.smoothing.filter_taubin(cloth, lamb=.5, nu=.53, iterations=6)

# ---------- head and hands from the body itself, without what the hood hides
flesh = trimesh.Trimesh(v, tri[np.isin(region, [0, 1, 6])[tri].all(1)], process=False)
flesh.remove_unreferenced_vertices()
for m in (cloth, flesh):
    m.update_faces(m.triangles_center[:, 1] > .35); m.remove_unreferenced_vertices()
flesh = flesh.subdivide()
q = (flesh.triangles_center - top) @ R
flesh.update_faces(~((q[:, 2] < -.05) & (np.abs(q[:, 1]) < 1.6) & (np.linalg.norm(q, axis=1) < 1.6))); flesh.remove_unreferenced_vertices()


def simple(m, count):
    p, f = fast_simplification.simplify(np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32), target_count=count, agg=3)
    return trimesh.Trimesh(p, f, process=True)


parts = [(simple(cloth, 7600), 0), (simple(flesh, 5600), 1), (simple(hair, 1300), 2)]
parts[2][0].fix_normals()
P, N, K, I, o = [], [], [], [], 0
for a in 'RL':
    at, r = place('eye.' + a, head), .138
    E = trimesh.creation.icosphere(subdivisions=2, radius=r); E.apply_translation(at)
    parts.append((E, np.where(((E.vertices - at) / r) @ unit(place('eye.' + a, tail) - at) > .90, 5, 4)))  # 4 white of the eye, 5 iris
for m, k in parts:
    P.append(m.vertices); N.append(m.vertex_normals); K.append(np.zeros(len(m.vertices)) + k); I.append(m.faces + o); o += len(m.vertices)
P, N, K, I = (np.concatenate(a) for a in (P, N, K, I))
low = P.min(0); step = (P.max(0) - low).max() / 65535
b64 = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode()
with open(OUT, 'w') as f:
    f.write('// Woman in a hooded rain coat, for the giant hologram. Body and head from the MakeHuman base mesh (CC0), coat, hair and pose made for this game.\n// Built by dev/tools/figure.py\nconst FIGURE = ' + json.dumps(dict(at=[round(float(a), 4) for a in low], s=float('%.6g' % step), p=b64(np.round((P - low) / step), '<u2'), n=b64(np.round(N * 127), 'i1'), k=b64(K, 'u1'), i=b64(I, '<u2'))) + ';\n')
print(len(P), 'points,', len(I), 'triangles,', os.path.getsize(OUT), 'bytes')
