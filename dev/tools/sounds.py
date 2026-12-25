#!/usr/bin/env python3
"""Builds assets/sounds.js from recorded CC0 sounds. See dev/README.md for how to fetch the sources.

Each entry in the recipes below layers a few recordings the way a film mixer would: the shot itself,
its weight, the mechanism, then the street answering. Every variant is a different recording, not a
repitched copy, so quick fire does not sound like a machine repeating itself.
"""
import base64, json, os, subprocess, sys, tempfile
import numpy as np, scipy.signal as sg, librosa

SR = 44100
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/npm'
A = SRC + '/_adatechnology_game-audio/package/assets/sfx/'
G = SRC + '/game-sound-effects/package/public/sounds/'
W = SRC + '/_fastmotion_sfx/package/sounds/'
LICENCE = {f['file']: (f['license'], f['author'], f['source']) for s in json.load(open(A + 'manifest.json'))['sounds'] for v in s['layers'].values() for f in v}
used = {}
rng = np.random.default_rng(7)

# ---------- tools
_c = {}
def load(p):
    """a: recorded library, g: Kenney and OpenGameArt, w: SFX Kit"""
    if p not in _c:
        k, f = p.split(':'); path = {'a': A, 'g': G, 'w': W}[k] + f
        if k == 'a':
            lic, who, src = LICENCE[f]; assert lic == 'CC0', f'{f} is {lic}'; used[who.split(' (')[0]] = src
        elif k == 'g': used['Kenney' if not f.startswith(('opengameart', 'freesound')) else 'OpenGameArt authors, via game-sound-effects'] = 'https://kenney.nl' if not f.startswith(('opengameart', 'freesound')) else 'https://www.npmjs.com/package/game-sound-effects'
        else: used['SFX Kit by Wyzowl'] = 'https://github.com/wyzowl/sfx-kit'
        x, _ = librosa.load(path, sr=SR, mono=True); i = np.argmax(np.abs(x) > .02 * np.abs(x).max()); x = x[max(0, i - 20):]; _c[p] = x / np.abs(x).max()
    return _c[p].copy()
def filt(x, kind, f, order=2): return sg.sosfilt(sg.butter(order, f, kind, fs=SR, output='sos'), x)
hp = lambda x, f, o=2: filt(x, 'highpass', f, o)
lp = lambda x, f, o=2: filt(x, 'lowpass', f, o)
def bell(x, f, db, q=1.):
    a = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / 2 / q
    return sg.lfilter([1 + al * a, -2 * np.cos(w), 1 - al * a], [1 + al / a, -2 * np.cos(w), 1 - al / a], x)
def pitch(x, k): n = int(len(x) / k); return np.interp(np.arange(n) * k, np.arange(len(x)), x) if k <= 1 else np.interp(np.arange(n) * k, np.arange(len(x)), lp(x, min(20000, SR / 2 / k * .95), 4))
def env(x, ms=4.): return np.sqrt(np.maximum(1e-12, sg.filtfilt(*sg.butter(1, 1000 / ms / 2, fs=SR), x ** 2, padlen=0)))
def lift(x, r):
    """bring up what is quiet behind the peak: the echo of the place it was recorded in"""
    e = env(x); e = e / e.max(); return x * np.maximum(e, 10 ** (-62 / 20)) ** (r - 1)
def sat(x, d): return np.tanh(x * d) / np.tanh(d)
def fade(x, s, out=None):
    n = min(len(x), int(s * SR)); x = x[:n].copy(); k = min(n, int((out or s * .5) * SR)); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return x
def norm(x, v=1.): return x * (v / max(1e-9, np.abs(x).max()))
def rms(x, v): e = np.sqrt((x[:int(.1 * SR)] ** 2).mean()); return x * (v / max(1e-9, e))
def mix(*ls):
    """(sound, gain, start in seconds)"""
    n = max(int(t * SR) + len(x) for x, _, t in ls); o = np.zeros(n)
    for x, g, t in ls: i = int(t * SR); o[i:i + len(x)] += x * g
    return o
def thump(f0, f1, d, k=7.):
    t = np.arange(int(d * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 38); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * k / d) * np.minimum(1, t * 900)
def street(sec, low, high, taps=70, seed=1):
    """echo of a street canyon: a few hard walls first, then a wash that loses its highs. two ears."""
    r = np.random.default_rng(seed); n = int(sec * SR); t = np.arange(n) / SR; o = []
    for ear in range(2):
        w = np.zeros(n)
        for lo, hi, rt in ((60, 400, low), (400, 1800, (low + high) / 2), (1800, 7000, high)): w += sg.sosfilt(sg.butter(2, (lo, hi), 'band', fs=SR, output='sos'), r.standard_normal(n)) * np.exp(-6.9 * t / rt)
        w *= np.minimum(1, t / .03) * .06
        for _ in range(taps):
            i = int(r.uniform(.012, .16) * SR); b = lp(r.standard_normal(600) * np.hanning(600), 3200); w[i:i + 600] += b * .06 * (.05 / (.05 + i / SR))
        o.append(w)
    return np.array(o)
def wide(x, lag=.31): n = int(lag * SR); return np.array([x[n:], x[:-n]])
def echo(x, ir): return np.array([sg.fftconvolve(x, c) for c in ir])
def limit(x, v=.89):
    """look-ahead limiter, so loud layers stay clean"""
    a = np.abs(x) if x.ndim == 1 else np.abs(x).max(0); n = 90; pk = np.maximum.reduceat(np.pad(a, (0, n - len(a) % n)), np.arange(0, len(a) + 1, n)); g = np.minimum(1, v / np.maximum(1e-9, pk)); g = np.minimum(g, np.minimum(np.roll(g, -1), np.roll(g, 1)))
    for i in range(1, len(g)): g[i] = min(g[i], g[i - 1] + .006)
    return np.clip(x * np.interp(np.arange(len(a)), np.arange(len(g)) * n + n / 2, g), -.98, .98)

R, RATE = {}, {}
def put(name, *vs, kbps=80): R[name] = vs; RATE[name] = kbps
a = lambda f: load(f'a:armas/{f}.ogg')

# ---------- guns. fireN is the shot, tailN the street after it
def shot(rec, far, drive, weight, sub, mech, spice, sec, bright=0.):
    crack = sat(rec, drive * 2.2); body = lift(rec, .62); room = lift(far, .5)
    x = mix((norm(hp(crack, 90)), .8, 0), (norm(bell(body, 220, weight)), .8, 0), (norm(room), .42, .004), (thump(*sub), .75, .001), *mech, *spice)
    x = bell(bell(x, 380, -2.5, 1.2), 3200, bright, .8); return limit(fade(norm(sat(norm(x), 1.7)) * 1.25, sec, sec * .55), .93)
def tail(rec, sec, low, high, seed):
    x = norm(lift(rec, .55)); w = echo(x[:int(.03 * SR)], street(sec, low, high, seed=seed)); w = np.array([bell(hp(c, 55), 160, 2) for c in w]); w[:, :int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR)); return limit(np.array([fade(c, sec, sec * .5) for c in w]) / np.abs(w).max() * 1.5, .8)

put('fire0', *[shot(a(f'rifle_{c}'), a(f'rifle_{f}'), 2.2, 4, (150, 58, .11), [(norm(hp(a(f'charging_handle_release_medium_0{1 + i % 4}'), 900)), .10, .035)],
    [(norm(lp(fade(load(f'a:explosoes-fogo/explosion_small_bang_0{(1, 4, 7)[i % 3]}.ogg'), .26, .2), 6500)), .62, 0), (norm(hp(fade(load('g:sci-fi-sounds/laserSmall_001.mp3'), .09), 1500)), .06, .002)], .30, 2.) for i, (c, f) in enumerate([('5_56_close_01', '5_56_far_03'), ('5_56_close_04', '5_56_far_04'), ('7_62x39_close_05', '5_56_far_03'), ('5_56_close_02', '5_56_far_04'), ('7_62x39_close_07', '7_62x39_far_03')])], kbps=96)
put('fire1', *[shot(pitch(a(f'shotgun_12_close_0{c}'), .86), pitch(a(f'shotgun_12_far_0{f}'), .9), 3., 7, (120, 42, .26), [], [(norm(lp(load(f'a:explosoes-fogo/explosion_small_bang_0{b}.ogg'), 5000)), .5, 0)], .75, 1.) for c, f, b in ((1, 3, 1), (3, 4, 4), (6, 3, 1))], kbps=96)
put('fire2', *[shot(pitch(a(f'sniper_338_300wm_close_0{c}'), .84), pitch(a(f'sniper_338_300wm_far_0{f}'), .88), 3.4, 6, (170, 36, .42), [], [(norm(load(f'a:explosoes-fogo/explosion_grenade_0{b}.ogg')), .32, .004), (norm(hp(fade(load('g:sci-fi-sounds/laserLarge_003.mp3'), .5), 700)), .13, .004)], 1.0, 2.5) for c, f, b in ((4, 4, 4), (6, 6, 5))], kbps=96)
put('fire3', *[shot(pitch(a(f'launcher_40mm_0{c}'), .8), pitch(a('shotgun_12_far_03'), .8), .5, 6, (125, 44, .3), [], [(norm(lp(fade(load('a:explosoes-fogo/explosion_small_bang_03.ogg'), .5), 2500)), 1., 0), (norm(lp(load('a:explosoes-fogo/explosion_rocket_01.ogg'), 5000)), .15, .03), (norm(lp(fade(load('g:sci-fi-sounds/laserLarge_001.mp3'), .35), 2600)), .16, 0)], .62, 0) for c in (5, 6, 7)], kbps=96)
put('tail0', tail(a('rifle_5_56_far_03'), 1.1, 1.0, .5, 3), kbps=80)
put('tail1', tail(pitch(a('shotgun_12_far_03'), .85), 1.6, 1.5, .6, 4), kbps=80)
put('tail2', tail(pitch(a('sniper_338_300wm_far_04'), .8), 2.4, 2.3, .8, 5), kbps=80)

# ---------- the mechanism. times follow the reload times in shared/sim.js and the hands in js/hands.js
def parts(*ls, sec): return limit(fade(mix(*[(norm(sat(norm(bell(lp(hp(x, 120), 7500, 1), 650, 4, .7)), 2.5)), g, t) for x, g, t in ls]), sec, .08) * .9, .85)
put('reload0', parts((a('mag_out_medium_01'), .7, .06), (a('mag_seat_medium_02'), .9, .62), (a('charging_handle_pull_medium_03'), .8, 1.02), (a('charging_handle_release_medium_02'), .9, 1.24), sec=1.45))
put('reload1', parts((a('shell_insert_heavy_06'), .8, .30), (a('shell_insert_heavy_02'), .75, .62), (a('shell_insert_heavy_07'), .8, .94), (a('pump_back_heavy_02'), .9, 1.2), (a('pump_forward_heavy_01'), 1, 1.42), sec=1.7))
put('reload2', parts((a('bolt_lift_medium_02'), .7, .05), (a('bolt_pull_heavy_01'), .8, .3), (a('mag_seat_heavy_01'), .95, .85), (a('bolt_push_heavy_01'), .9, 1.4), (a('bolt_lock_medium_03'), .8, 1.68), sec=2.0))
put('reload3', parts((a('breech_open_01'), .8, .05), (a('grenade_load_01'), .8, .7), (a('breech_close_heavy_01'), 1, 1.35), sec=1.9))
put('pump', parts((a('pump_back_heavy_02'), .8, 0), (a('pump_forward_heavy_01'), .9, .17), sec=.42))
put('bolt', parts((a('bolt_pull_medium_02'), .8, 0), (a('bolt_push_medium_02'), .85, .3), sec=.7))
put('dry', *[parts((a(f'slide_release_light_0{i}'), .8, 0), sec=.12) for i in (1, 4)])
put('sw', *[parts((load(f'w:foley/foley-fabric-{i}.flac'), .35, 0), (a(f'slide_release_medium_0{j}'), .6, .14), sec=.4) for i, j in (('slide', 1), ('touch', 3))])

# ---------- the world
I = lambda f: load(f'a:impactos/{f}.ogg'); X = lambda f: load(f'a:explosoes-fogo/{f}.ogg'); V = lambda f: load(f'a:veiculos/{f}.ogg'); K_ = lambda f: load(f'g:{f}.mp3'); Z = lambda f: load(f'w:{f}.flac')
def made(*ls, sec, out=None, drive=1.4, v=.9): return limit(fade(sat(norm(mix(*[(norm(x), g, t) for x, g, t in ls])), drive) * 1.1, sec, out or sec * .6), v)
def loop(x, sec, over=1.2, pad=.15):
    """a seamless loop: the end is blended into the start, with a little spare on both sides for the mp3 frames"""
    n, k, p = int(sec * SR), int(over * SR), int(pad * SR); y = x[..., :n].copy(); f = np.sin(np.linspace(0, np.pi / 2, k)); y[..., :k] = y[..., :k] * f + x[..., n:n + k] * f[::-1]; return np.concatenate([y[..., -p:], y, y[..., :p]], -1)

put('blast', *[made((X(f'explosion_grenade_0{g}'), 1, 0), (V_, .8, 0), (thump(78, 26, .9), .9, 0), (X(f'debris_rain_mixed_0{d}'), .16, .5), sec=2.3, drive=1.2) for g, V_, d in ((4, X('explosion_car_01'), 1), (5, X('explosion_car_04'), 4), (6, X('explosion_car_01'), 7))], kbps=96)
put('boom', *[made((X(f'explosion_small_bang_0{g}'), 1, 0), (X('explosion_flashbang_01'), .35, 0), (thump(95, 34, .5), .8, 0), (hp(fade(X('explosion_rocket_02'), .5), 1200), .14, .02), sec=1.2, drive=1.2) for g in (1, 4, 6)], kbps=96)
rumble = lift(X('explosion_big_03'), .9)[int(.1 * SR):int(2.9 * SR)]; put('tailx', limit(norm(fade(lp(rumble, 3000) * np.exp(-np.arange(len(rumble)) / SR * 1.6), 2.7, 1.5)), .8), kbps=64)
put('strike', made((lp(Z('risers-and-fallers/riser-1s-strong'), 7000), .8, 0), (lp(Z('digital/digital-interference'), 5000), .18, 0), sec=1.2, out=.1))
put('thunder', *[limit(fade(lp(norm(lift(x, .85)), 2600), 5, 3.5), .7) for x in (X('explosion_big_02'), K_('opengameart/thunder-1')[int(.45 * SR):])], kbps=56)
put('creak', made((pitch(I('concrete_block_drag_close_02'), .7), .5, 0), (V('crash_dent_01'), .9, .05), (V('crash_fold_02'), .5, .3), sec=1.4))
put('clang', made((V('crash_wreck_01'), 1, 0), (X('explosion_car_01'), .8, 0), (thump(70, 28, .8), .8, 0), (pitch(I('clang_06'), .55), .3, .02), sec=2.4, drive=2), kbps=96)
put('rubble', *[made((I(f'masonry_blunt_close_0{m}'), .8, 0), (lp(I(f'rubble_falling_close_0{r}'), 6000), .6, .03), (lp(X(f'debris_rain_stone_0{d}'), 6000), .4, .25), (thump(90, 40, .3), .7, 0), sec=1.2) for m, r, d in ((1, 1, 3), (2, 3, 9))])
put('crack', *[made((I(f'crack_close_0{c}'), .9, 0), (I(f'masonry_blunt_close_0{m}'), .6, 0), sec=.5) for c, m in ((1, 4), (4, 6))])
put('glass', *[made((I(f'glass_shatter_close_0{g}'), 1, 0), (I(f'glass_debris_fall_close_0{d}'), .5, .25), (I('glass_shatter_close_02'), .35, .015), sec=1.1) for g, d in ((1, 2), (3, 4), (6, 3))])
put('crate', *[made((I(f'wood_splinter_{w}'), .9, 0), (I(f'wood_hit_close_0{h}'), .8, 0), (thump(110, 48, .22), .6, 0), sec=.9) for w, h in (('heavy_02', 1), ('medium_04', 2))])
put('zap', *[made((hp(fade(norm(K_('opengameart/electric-1')[int(o * SR):int((o + .7) * SR)]), .7), 300), .9, 0), (I('glass_shatter_close_05'), .15, 0), sec=.65) for o in (.3, 2.1)])
put('burn', made((hp(X('fire_ignite_02'), 130, 4), .9, 0), (hp(X('fire_loop_gas_01')[:int(2.2 * SR)], 90, 4), .7, .15), (X('fire_crackle_01'), .4, .5), (X('fire_crackle_05'), .5, 1.1), sec=2.1, out=.4))
put('toss', made((load('a:personagem/swing_whoosh_alt_05.ogg'), .6, .05), (load('a:itens-portas/metal_latch_01.ogg'), .6, 0), sec=.5))
put('clink', *[made((lp(I(f'metal_blunt_light_close_0{c}'), 7000), .9, 0), (I(f'masonry_blunt_close_0{m}'), .35, 0), sec=.35) for c, m in ((1, 4), (2, 6), (4, 5))])
put('ric', *[made((lp(I(f'metal_bullet_close_{b}'), 9000), .5, 0), (I(f'masonry_bullet_close_{m}'), .7, 0), (lp(I(f'rubble_falling_close_0{r}'), 6500), .5, .02), sec=.45) for b, m, r in (('02', 21, 2), ('05', 22, 4), (26, 23, 7), (24, 25, 9))])
put('whiz', *[made((hp(pitch(load(f'a:personagem/swing_whoosh_alt_{w}.ogg'), 1.9), 900), .9, 0), (hp(I('metal_bullet_close_31'), 2500), .35, 0), sec=.22) for w in ('02', '09', '27')])
# what you feel yourself
put('hit', *[made((hp(I(f'metal_bullet_close_0{b}'), 500), .8, 0), (I(f'metal_blunt_heavy_close_0{h}'), .7, 0), sec=.13, out=.08) for b, h in ((1, 1), (4, 3), (6, 5))])
put('head', made((I('metal_ping_01'), .9, 0), (I('metal_blunt_heavy_close_02'), .8, 0), sec=.3))
put('kill', made((I('metal_blunt_heavy_close_04'), .9, 0), (Z('impacts/impact-deep-hard'), 1, 0), (V('crash_dent_02'), .5, .01), sec=.45))
put('hurt', *[made((lp(I(f'metal_blunt_heavy_close_0{h}'), 5000), .8, 0), (Z('impacts/impact-heavy-hard'), .9, 0), (I(f'soft_bullet_close_0{t}'), .5, 0), sec=.3) for h, t in ((1, 1), (4, 4))])
put('die', *[made((V(f'crash_dent_0{d}'), .9, 0), (X('explosion_small_bang_05'), .55, 0), (I(f'metal_fall_close_0{f}'), .5, .35), (lp(Z('digital/digital-power-down'), 3000), .22, .1), sec=1.4) for d, f in ((1, 6), (3, 7))])
# movement
hard = lambda i: load(f'g:impact-sounds/footstep_concrete_00{i - 1}.mp3')
put('step', *[made((lp(hard(i), 4200), .9, 0), (load('w:foley/foley-fabric-touch.flac'), .08, .02), (thump(95, 55, .06), .2, 0), sec=.2, drive=1) for i in (1, 2, 3, 4, 5)])
put('jump', made((load('w:foley/foley-fabric-touch.flac'), .7, 0), (lp(hard(2), 3000), .6, 0), sec=.25))
put('land', *[made((lp(hard(i), 3500), .8, 0), (Z('impacts/impact-heavy-soft'), .8, 0), (lp(I(f'metal_thin_close_1{i + 5}'), 4000), .15, .02), sec=.32) for i in (1, 3)])
jet = lambda s, o: hp(fade(norm(K_('sci-fi-sounds/thrusterFire_001')[int(o * SR):int((o + s) * SR)]), s, s * .85), 140)
put('dash', made((jet(.35, .1), .9, 0), (Z('whooshes/whoosh-fast-hard'), .6, 0), sec=.42))
put('djump', made((jet(.25, .3), .9, 0), (Z('whooshes/whoosh-fast-medium'), .5, 0), sec=.32))
put('pad', made((jet(.55, .0), .8, 0), (Z('whooshes/whoosh-medium-hard'), .8, 0), (thump(110, 45, .3), .7, 0), sec=.8))
# ---------- the spider tank
def spool(x, r0, r1, sec, bend=.7):
    """a motor that runs up or down: the recording is played faster and faster, or slower and slower"""
    r = r0 + (r1 - r0) * np.linspace(0, 1, int(sec * SR)) ** bend; at = np.cumsum(r) % (len(x) - 2); return np.interp(at, np.arange(len(x)), x)
motor = K_('opengameart/drill-3')[int(.2 * SR):int(1.15 * SR)]; heavy = K_('opengameart/drill-2')[int(.05 * SR):int(.65 * SR)]; spark = lambda o, d: hp(fade(norm(K_('opengameart/electric-1')[int(o * SR):int((o + d) * SR)]), d), 300); steam = hp(V('air_brake_04'), 250)
soft = lambda x, ms: x * np.minimum(1, np.arange(len(x)) / (ms * SR / 1000)) ** .5 # tons set down, not a hammer
put('tankstep', *[made((soft(lp(I(f'masonry_blunt_close_0{m}'), 2200), 8), 1, 0), (soft(lp(Z('impacts/impact-heavy-hard'), 1500), 8), .8, 0), (soft(lp(pitch(V('crash_dent_02'), .7), 2200), 8), .5, .004), (lp(I(f'gravel_hit_close_{g}'), 4400), .3, .015),
    (lp(fade(spool(motor, .45, .8, .24), .24, .1), 5000) * np.sin(np.linspace(0, np.pi, int(.24 * SR))), .5, .06), (lp(fade(steam[int(o * SR):], .2), 6000), .14, .08), sec=.42, drive=1.8) for m, g, o in ((1, 22, .1), (2, 24, .5), (4, 25, .9), (3, 23, 1.2))])
put('tanklock', made((lp(spool(heavy, .28, 1.2, 1.), 4500), .7, 0), (lp(spool(motor, .4, 1.5, 1.), 9000) * np.linspace(.25, 1, int(1. * SR)), .7, 0), (Z('mechanical/mechanical-ratchet-heavy'), .45, 0), (Z('mechanical/mechanical-lock-heavy'), .8, .84), sec=1.12, out=.12))
put('tankgun', *[shot(pitch(a(f'rifle_308_3006_close_0{c}'), .72), pitch(a(f'rifle_308_3006_far_0{f}'), .8), 3., 7, (128, 48, .1), [(norm(hp(a(f'charging_handle_release_medium_0{1 + i % 4}'), 900)), .12, .02)], [(norm(lp(fade(X(f'explosion_small_bang_0{b}'), .2, .15), 4500)), .6, 0)], .24, 1.5) for i, (c, f, b) in enumerate([(1, 1, 1), (3, 2, 4), (4, 3, 7), (5, 4, 1), (6, 5, 4)])], kbps=96)
put('tankrocket', *[made((X_, 1, 0), (thump(92, 36, .3), .7, 0), (hp(X('explosion_rocket_02'), 900), .2, .02), sec=1.7, out=1.2) for X_ in (a('rocket_launch_01'), a('rocket_launch_03'))], kbps=96)
put('tankleap', made((fade(steam, .7), .4, 0), (jet(.6, .0), .9, .08), (pitch(V('crash_dent_03'), .7), .5, 0), (thump(85, 38, .35), .9, .05), (Z('whooshes/whoosh-medium-hard'), .5, .12), sec=1.15))
put('tankland', made((K_('opengameart/ground_slam-2'), .8, 0), (I('masonry_blunt_close_04'), .7, 0), (V('crash_wreck_01'), .9, 0), (X('explosion_small_bang_04'), .7, 0), (thump(66, 26, .7), .6, 0), (X('debris_rain_stone_03'), .5, .25), (lp(I('rubble_falling_close_04'), 7000), .5, .08), (pitch(I('metal_blunt_heavy_close_01'), .5), .4, 0), sec=2.2, drive=2.2), kbps=96)
put('tankvent', made((Z('mechanical/mechanical-latch-heavy'), .8, 0), (Z('mechanical/mechanical-shutter-heavy'), .5, .05), (fade(steam, 1.85, 1.3), .8, .12), (K_('opengameart/hiss-2'), .3, .1), sec=2., out=1.))
put('tankping', *[made((hp(I(f'metal_bullet_close_{b}'), 700), .8, 0), (lp(pitch(V(f'crash_dent_0{d}'), 1.2), 5000), .5, 0), (pitch(I('metal_blunt_medium_close_01'), .6), .5, 0), sec=.26, out=.2) for b, d in (('01', 4), ('04', 3), ('06', 4), (21, 3), (24, 4))]) # one and the same ring, or a burst plays a tune
put('tankweak', *[made((V('crash_dent_02'), .9, 0), (I(f'glass_shatter_close_0{g}'), .35, 0), (spark(o, .4), .4, .02), (Z('impacts/impact-deep-hard'), .8, 0), (thump(140, 55, .12), .5, 0), sec=.5) for g, o in ((2, .3), (5, 1.2), (3, 2.1))])
put('tankdown', made((X('explosion_small_bang_05'), .9, 0), (lp(spool(heavy, 1., .15, 2.1, 1.3), 5000) * np.linspace(1, .4, int(2.1 * SR)), .3, .05), (pitch(V('crash_fold_03'), .8), .9, .1), (pitch(V('crash_dent_06'), .7), .5, .2), (spark(.3, .35), .35, .35), (spark(1.2, .35), .4, .95), (spark(2.1, .4), .45, 1.55), (fade(steam, 1.6, 1.), .3, .5), sec=2.3, out=.5))
put('tankboom', made((X('explosion_big_05'), 1, 0), (X('explosion_car_01'), .9, 0), (X('explosion_grenade_05'), .7, 0), (thump(60, 21, 1.4), 1.1, 0), (X('debris_rain_mixed_04'), .3, .5), (V('crash_wreck_04'), .35, .3), sec=3.4, out=2.4, drive=1.6), kbps=96)
horn = norm(fade(lp(pitch(V('horn_truck_05'), .74), 3200), 2.2, .5)); far = echo(horn, street(1.6, 1.6, .5, seed=8))[0]
put('tankarrive', made((Z('cinematic-hits/cinematic-slam-massive'), .7, 0), (horn, .5, .3), (far, .6, .3), (horn, .3, 1.75), (far, .5, 1.75), sec=4.2, out=1.8, drive=1.1))
# signals: short, sober, no melodies
sig = lambda f, sec=1.2, cut=6500: made((lp(Z(f), cut), 1, 0), sec=sec, drive=1, v=.8)
put('health', made((lp(Z('digital/digital-process-clear'), 6000), .5, 0), (Z('mechanical/mechanical-latch-light'), .7, 0), sec=.7)); put('shield', made((lp(Z('digital/digital-power-up'), 5000), .8, 0), (Z('mechanical/mechanical-lock-light'), .5, 0), sec=.9)); put('over', made((lp(Z('digital/digital-power-up'), 5000), .7, 0), (Z('booms-and-bass/boom-hit-strong'), .9, .05), sec=1.3))
put('zone', made((Z('cinematic-hits/cinematic-drum-big'), .9, 0), (lp(Z('logo-stings/sting-minimal-short'), 4000), .35, .05), sec=1.6)); put('cnew', sig('digital/digital-scan-clear', 1)); put('ctake', made((Z('booms-and-bass/boom-hit-medium'), .8, 0), (lp(Z('notifications/notification-success-soft'), 5000), .5, .03), sec=1.1)); put('calarm', sig('notifications/notification-alert-clear', 1.1, 4500)); put('cdrop', sig('digital/digital-power-down', 1))
put('goal', made((Z('cinematic-hits/cinematic-slam-big'), 1, 0), (Z('booms-and-bass/bass-sub-drop-medium'), .6, 0), (Z('cinematic-hits/cinematic-metal-big'), .5, 0), sec=2.4)); put('goalx', made((Z('cinematic-hits/cinematic-drum-massive'), 1, 0), (lp(Z('notifications/notification-failure-low'), 3000), .4, .15), sec=2.2))
put('win', made((Z('logo-stings/sting-bold-long'), .9, 0), (Z('cinematic-hits/cinematic-slam-massive'), .6, 0), sec=3.2)); put('lose', made((Z('cinematic-hits/cinematic-drum-massive'), .9, 0), (lp(Z('notifications/notification-failure-minor'), 2500), .35, .2), sec=2.4))
put('warn', sig('notifications/notification-attention-clear', .8, 4500)); put('tick', sig('interface/click-rocker-medium', .15)); put('ui', sig('interface/click-toggle-soft', .15))
# places
r = K_('opengameart/rain-3'); q = load('a:ambiente/rain_loop_01.ogg'); q = np.tile(loop(q, 5.4, 1.2, 0), 3)[:len(r)] if len(r) > 9 * SR else np.tile(loop(q, 5.4, 1.2, 0), 3)
def bed(x, sec): x = limit(norm(sat(norm(x), 1.2)), .5); return loop(x, sec)
put('rain', bed(wide(lift(hp(q, 90), .7)), 12), kbps=80)
wsrc = rng.standard_normal(int(17 * SR)); tt = np.arange(len(wsrc)) / SR
gust = lambda s: .55 + .45 * np.interp(tt, np.arange(0, 20, .9), np.random.default_rng(s).random(23))
put('wind', bed(np.array([lp(hp(np.random.default_rng(s).standard_normal(len(tt)), 90), 320) * gust(3) * 2.2 + sg.sosfilt(sg.butter(2, (420, 700), 'band', fs=SR, output='sos'), np.random.default_rng(s + 9).standard_normal(len(tt))) * gust(4) ** 3 * .5 for s in (1, 2)]), 14), kbps=48)
put('ir', limit(street(1.3, 1.3, .55, seed=11) * 1.0, .9), kbps=64)

# ---------- write
MUSIC = """
## Music

By Tsorthan Grove, also CC0:

- Menu, "Tension": https://opengameart.org/content/tension-0
- Neon block and fights, "Electric City" parts 1 and 2: https://opengameart.org/content/electric-city
- High roofs, "Streets" from "Background Drones Vol. 2": https://opengameart.org/content/background-drones-vol-2

`dev/tools/music.py` masters the loops into `assets/music`.
"""

if __name__ == '__main__':
    pick = os.environ.get('WAV'); out = {}; tot = 0; tmp = tempfile.mkdtemp()
    import soundfile as sf
    for name, vs in R.items():
        out[name] = []
        for i, x in enumerate(vs):
            w = f'{pick or tmp}/{name}_{i}.wav'; m = f'{tmp}/{name}_{i}.mp3'; sf.write(w, x.T if x.ndim > 1 else x, SR, subtype='PCM_16')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', f'{RATE[name]}k', '-map_metadata', '-1', '-id3v2_version', '0', m], check=True); b = open(m, 'rb').read(); tot += len(b); out[name].append(base64.b64encode(b).decode())
    open(os.path.join(ROOT, 'assets', 'sounds.js'), 'w').write("'use strict';\n// Built by dev/tools/sounds.py from CC0 recordings, see assets/SOUNDS.md\nconst SOUNDS = " + json.dumps(out, separators=(',', ':')) + ';\n')
    open(os.path.join(ROOT, 'assets', 'SOUNDS.md'), 'w').write('# Where the sounds come from\n\nAll recordings are CC0 (public domain). Credit is not required, but deserved:\n\n' + ''.join(f'- {k}: {v}\n' for k, v in sorted(used.items())) + '\n`dev/tools/sounds.py` layers and masters them into `sounds.js`.\n' + MUSIC)
    print(len(R), 'sounds', sum(map(len, R.values())), 'files', tot // 1024, 'KB')
