#!/usr/bin/env python3
"""Fetch the photo-scanned surfaces from Poly Haven (CC0) and pack them for the game.

usage: textures.py CACHE_DIR
Writes assets/tex/{l,s}-<name>.webp (colour) and {l,s}-<name>-n.webp, one tall grey picture
with normal x, normal y and roughness above each other, so that chroma compression cannot blur them.
l is 1024 px for computers, s is 512 px for phones. Colours are pulled to mid grey, the maps tint them.
"""
import os, sys, urllib.request
import numpy as np
from PIL import Image

# name: (Poly Haven asset, how much of its own colour stays, contrast)
SET = {
    'concrete': ('concrete_wall_008', .25, 1.15), 'panel': ('blue_metal_plate', .15, 1.0), 'plaster': ('grey_plaster_02', .5, 1.0),
    'stain': ('concrete_wall_006', .4, 1.35), 'brick': ('factory_brick', .8, .9), 'asphalt': ('asphalt_04', .4, 1.7),
    'container': ('container_side', .0, 2.4), 'trim': ('concrete_layers_02', .5, 1.4), 'tile': ('grey_tiles', .5, 1.6),
    'tread': ('metal_plate', .35, .75), 'wood': ('weathered_planks', .8, .9), 'rust': ('rusty_painted_metal', .25, 1.5),
}
cache = sys.argv[1]; os.makedirs(cache, exist_ok=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'tex'); os.makedirs(out, exist_ok=True)

def get(a, kind):
    p = os.path.join(cache, f'{a}_{kind}.jpg')
    if not os.path.exists(p):
        q = urllib.request.Request(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{a}/{a}_{kind}_1k.jpg', headers={'User-Agent': 'texture-fetch'})
        open(p, 'wb').write(urllib.request.urlopen(q, timeout=60).read())
    return Image.open(p)

for name, (a, keep, con) in SET.items():
    c = np.asarray(get(a, 'diff').convert('RGB'), np.float32); ao = np.asarray(get(a, 'ao').convert('L'), np.float32)[..., None] / 255
    g = c.mean(2, keepdims=True); c = g + (c - g) * keep; c *= .45 + .55 * ao
    m = c.reshape(-1, 3).mean(0); lum = m.mean(); c = c / lum * 126          # average brightness 126
    c = np.clip(126 + (c - 126) * con, 4, 250); c += 126 - c.mean()
    n = np.asarray(get(a, 'nor_gl').convert('RGB')); r = np.asarray(get(a, 'rough').convert('L'))
    col = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
    for tag, s, q in (('l', 1024, 72), ('s', 512, 66)):
        col.resize((s, s), Image.LANCZOS).save(f'{out}/{tag}-{name}.webp', quality=q, method=6)
        if name == 'rust': continue  # only laid over others as stains
        stack = Image.new('L', (s, s * 3))
        for i, ch in enumerate((n[..., 0], n[..., 1], r)): stack.paste(Image.fromarray(ch).resize((s, s), Image.LANCZOS), (0, s * i))
        stack.save(f'{out}/{tag}-{name}-n.webp', quality=q - 6, method=6)
    print(name, 'mean rough', int(r.mean()), 'mean colour', col.resize((1, 1)).getpixel((0, 0)))
