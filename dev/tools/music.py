#!/usr/bin/env python3
"""Masters the music loops into assets/music. Usage: music.py <folder with the .flac loops listed in TRACKS>
The loops are CC0 by Tsorthan Grove, all at 100 beats a minute, so they can change over on the bar. The pages are linked in assets/SOUNDS.md."""
import os, subprocess, sys, tempfile
import numpy as np, scipy.signal as sg, soundfile as sf, pyloudnorm as pyln

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'music'); PAD = .15 # spare sound on both sides of the loop, js/audio.js skips it
TRACKS = {'menu': ('tension_loop.flac', -18), 'streets': ('electric_city_-_part_1_loop.flac', -19), 'roofs': ('streets_loop.flac', -19), 'fight': ('electric_city_-_part_2_loop.flac', -18)}


def eq(y, sr, kind, f, db, q=.7):
    """One equaliser band (Bristow-Johnson): kind is 'low' for a shelf below f or 'bell' around f."""
    a, w = 10 ** (db / 40), 2 * np.pi * f / sr; c, al = np.cos(w), np.sin(w) / 2 / q; r = 2 * np.sqrt(a) * al
    if kind == 'low': B = [a * ((a + 1) - (a - 1) * c + r), 2 * a * ((a - 1) - (a + 1) * c), a * ((a + 1) - (a - 1) * c - r)]; A = [(a + 1) + (a - 1) * c + r, -2 * ((a - 1) + (a + 1) * c), (a + 1) + (a - 1) * c - r]
    else: B = [1 + al * a, -2 * c, 1 - al * a]; A = [1 + al / a, -2 * c, 1 - al / a]
    return sg.lfilter(np.array(B) / A[0], np.array(A) / A[0], y, axis=0)


def carry(y, sr):
    """The tracks live below 180 Hz, which phones and laptops cannot play: less of that, more middle, and overtones of the bass so the ear fills it in."""
    band = sg.sosfilt(sg.butter(2, [60, 220], 'bandpass', fs=sr, output='sos'), y, axis=0); band /= np.sqrt((band ** 2).mean()) * 3; over = np.tanh(3 * band + .6) - np.tanh(.6)
    over = sg.sosfilt(sg.butter(2, [260, 1600], 'bandpass', fs=sr, output='sos'), over, axis=0); over *= np.sqrt((y ** 2).mean() / (over ** 2).mean())
    return eq(eq(y, sr, 'low', 150, -7), sr, 'bell', 900, 5, .5) + .16 * over


for name, (f, loud) in TRACKS.items():
    x, sr = sf.read(os.path.join(sys.argv[1], f), always_2d=True); n = len(x); y = np.concatenate([x, x, x]) # filtered with its neighbours, so the seam stays silent
    y = carry(sg.sosfilt(sg.butter(2, 35, 'highpass', fs=sr, output='sos'), y, axis=0), sr)
    if name == 'fight': b = sg.sosfilt(sg.butter(1, 5000, 'lowpass', fs=sr, output='sos'), y, axis=0); y = .45 * y + .55 * b # leave the crack of the guns some room
    y = y[n - int(PAD * sr):2 * n + int(PAD * sr)]; y = y * 10 ** ((loud - pyln.Meter(sr).integrated_loudness(y)) / 20); y = np.tanh(y / .9) * .9
    with tempfile.NamedTemporaryFile(suffix='.wav') as t: sf.write(t.name, y, sr, subtype='PCM_16'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', os.path.join(OUT, name + '.mp3')], check=True)
    print(name, round(n / sr, 2), 's', round(abs(y).max(), 2), os.path.getsize(os.path.join(OUT, name + '.mp3')) // 1024, 'KB')
