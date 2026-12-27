#!/usr/bin/env python3
"""Musik + efek suara orisinal (disintesis, tanpa sampel luar).
Efek suara HANYA dibuat dari work/sfx.json, yaitu daftar sentuhan yang sudah diukur jaraknya oleh `node render.mjs check`.
Kalau gerbang belum lolos, skrip ini menolak jalan. Musik: satu tema pendek yang berubah mengikuti nasib tokohnya."""
import json, os, sys, wave, numpy as np
os.chdir(os.path.dirname(os.path.abspath(__file__)))
if not os.path.exists('work/sfx.json'): sys.exit('Belum ada work/sfx.json. Jalankan dulu: node render.mjs check')
G = json.load(open('work/sfx.json'))
if not G['lolos']: sys.exit('Gerbang belum lolos: perbaiki dulu butir yang GAGAL di node render.mjs check')
if any(not k['ok'] for k in G['kontak']): sys.exit('Ada efek suara tanpa penyebab di gambar')
SR = 48000; DUR = G['TOTAL'] / 30; N = int(round(SR * DUR)); rng = np.random.default_rng(392)
T = lambda d: np.arange(int(d * SR)) / SR
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, lo=0, hi=20000):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4) if lo else 1); return np.fft.irfft(X, len(x))
noise = lambda d: rng.standard_normal(int(d * SR))
def put(b, s, t, g=1.):
    i = int(round(t * SR)); j = min(N, i + len(s))
    if j > i >= 0: b[i:j] += s[:j - i] * g
E = lambda t, k: np.exp(-np.clip(t, 0, None) * k)
sweep = lambda f0, f1, t, k=30: np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * k)) / SR)
# ---------- alat musik ----------
def petik(m, d=.5, k=9): t = T(d); return sum(np.sin(2 * np.pi * hz(m) * h * t) * E(t, k * (.7 + .35 * h)) / h ** 1.25 for h in range(1, 7)) * np.minimum(1, t / .003)
def piano(m, d=1.8): t = T(d); return sum(np.sin(2 * np.pi * hz(m) * h * (1 + .0004 * h * h) * t) * E(t, 1.5 + .8 * h) / h ** 1.6 for h in range(1, 8)) * np.minimum(1, t / .004)
def klarinet(m, d): t = T(d); v = 1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .3); p = 2 * np.pi * np.cumsum(hz(m) * v) / SR; return (np.sin(p) + .38 * np.sin(3 * p) + .16 * np.sin(5 * p)) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .06).clip(0)
def pad(ms, d, a=.5): t = T(d); return sum(np.sin(2 * np.pi * hz(m) * r * t + m) / (1 + h) for m in ms for h, r in enumerate((1, 1.003, 2.001, 3.002))) * np.minimum(1, t / a) * np.minimum(1, (d - t) / a).clip(0) / len(ms)
def drum(f=60, d=.4): t = T(d); return sweep(f * 2.4, f, t, 32) * E(t, 9)
def sikat(): t = T(.12); return filt(noise(.12), 3500, 9000) * E(t, 34)
# ---------- satu tema delapan nada; alat, tempo, dan mayor/minornya ikut nasib hiu ----------
def gitar(m, d=1.4):
    n = int(SR / hz(m)); b = rng.uniform(-1, 1, n); L = int(d * SR); o = np.zeros(L); b = np.convolve(np.r_[b, b[:3]], np.ones(4) / 4, 'valid')[:n]
    for i in range(0, L, n): k = min(n, L - i); o[i:i + k] = b[:k]; b = .5 * (b + np.roll(b, 1)) * .9965
    return o * 2.2 * np.minimum(1, T(d)[:L] / .002) * np.minimum(1, (d - T(d)[:L]) / .1)
def senar(ms, d, a=.7): t = T(d); return sum(np.sin(2 * np.pi * hz(m) * h * t * (1 + .0012 * np.sin(2 * np.pi * 5.1 * t + m)) + m * h) / h ** 1.35 for m in ms for h in range(1, 6)) * np.minimum(1, t / a) * np.minimum(1, (d - t) / a).clip(0) / len(ms)
MIN, MAY = [0, 3, 7, 8, 7, 3, 2, 0], [0, 4, 7, 9, 7, 5, 4, 2]; D = 55
# (mulai, suasana, mayor, ketukan detik)
BABAK = [(0, 'tekad', 0, .46), (1.52, 'megah', 1, .56), (3.24, 'riang', 1, .52), (5.86, 'hangat', 1, .58), (7.95, 'laut', 0, .92), (10.98, 'lucu', 1, .52), (13.03, 'riang', 1, .50), (15.04, 'sepi', 0, .90), (16.66, 'megah', 1, .60), (20.34, 'mesin', 1, .48), (23.06, 'cahaya', 1, .62), (24.84, 'laut', 1, .70), (26.92, 'naik', 1, .46), (29.24, 'lucu', 0, .46), (31.36, 'naik', 1, .42), (33.88, 'megah', 1, .56), (37.48, 'lari', 0, .24), (38.58, 'lucu', 1, .56), (43.29, 'sepi', 1, .84), (46.62, 'laut', 1, 1.02), (49.93, 'akhir', 1, .92), (52.05, 'megah', 1, .44)]
KERAS = {'diam': .40, 'sepi': .8, 'akhir': .75, 'megah': 1.15, 'naik': 1.05, 'malam': .75, 'riang': 1.0, 'cahaya': .9, 'laut': .85}; music = np.zeros(N)
for i, (a, s, my, st) in enumerate(BABAK):
    b = BABAK[i + 1][0] if i + 1 < len(BABAK) else DUR; seg = np.zeros(N); n = 0; t = a; tema = MAY if my else MIN; ak = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]] if my else [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]]
    while t < b - .02:
        m = D + tema[n % 8]; c = [D + q for q in ak[(n // 4) % 4]]
        if n % 4 == 0 and s not in ('lari', 'diam', 'tekad', 'sepi', 'lucu', 'riang'): put(seg, senar([c[0] - 12] + c, min(4 * st + 1.2, b - t + .8), .5), t, {'naik': .34, 'megah': .40, 'bulan': .34, 'harap': .32}.get(s, .24))
        if s == 'laut': n % 4 == 0 and put(seg, senar([D - 12, D - 5, c[1], c[2]], min(4 * st + 2, b - t + .8), 1.1), t, .44); put(seg, piano(m + 12, 2.6), t, .30); n % 2 == 1 and put(seg, piano(m + 24, 1.8), t + st * .5, .10)
        if s in ('sepi', 'akhir', 'cahaya', 'malam', 'harap'): put(seg, piano(m + 12, 2.2), t, .46); n % 4 == 0 and put(seg, piano(c[0] - 12, 2.6), t, .34)
        if s in ('hangat', 'pulang', 'bulan', 'tekad', 'megah', 'mesin', 'riang'): put(seg, gitar(m + 12), t, .40); n % 2 == 1 and put(seg, gitar(c[(n // 2) % 3], 1.0), t + st / 2, .20)
        if s in ('bulan', 'pulang') and n % 8 < 6: put(seg, piano(m + 24, 1.6), t, .16)
        if s in ('tekad', 'lari', 'riang', 'mesin', 'lucu'): put(seg, petik(c[0] - 12 + (0 if n % 2 == 0 else 7), .4, 9), t, .42); put(seg, sikat(), t, .05)
        if s == 'lari': put(seg, gitar(m + 12, .5), t, .42); n % 4 == 0 and put(seg, drum(56), t, .45)
        if s == 'naik': put(seg, gitar(m + 12, .8), t, .30 + .02 * n); n % 2 == 0 and put(seg, drum(50), t, .22 + .02 * n)
        if s == 'lucu': put(seg, petik(m + 12, .22, 20), t, .5)
        if s in ('megah', 'mesin', 'riang') and n % 4 == 0: put(seg, drum(48, .6), t, .55)
        if s == 'diam' and n == 0: put(seg, senar([D - 12, D - 9, D - 5], b - t, .9), t, .30)
        t += st; n += 1
    x = np.arange(N) / SR; seg *= (np.clip((x - a) / .05 + 1e-3, 0, 1) if a else 1) * np.clip((b + .55 - x) / .55, 0, 1); r = np.sqrt(np.mean(seg[int(a * SR):int(b * SR)] ** 2) + 1e-12); music += seg * (.12 / r) * KERAS.get(s, 1)
for q in (D, D + 4, D + 7, D + 12): put(music, piano(q + 12, 1.1), DUR - 1.05, .16)
music[-int(.35 * SR):] *= np.linspace(1, 0, int(.35 * SR)) ** 1.4
# ---------- efek: setiap bunyi mulai tepat di frame sentuh ----------
def lapis(*p): L = max(len(x) for x in p); o = np.zeros(L); [o.__setitem__(slice(0, len(x)), o[:len(x)] + x) for x in p]; return o
def tok(f, d=.22, k=26, n=.4): t = T(d); return sweep(f * 1.8, f, t, 60) * E(t, k) + n * filt(noise(d), 500, 5000) * E(t, 90)
def kresek(d=.4, k=9): t = T(d); g = (rng.random(len(t)) < .012).astype(float); return filt(np.convolve(g, np.exp(-np.arange(400) / 60), 'same') * noise(d), 1500, 9000) * E(t, k) * 1.6
def logam(fs, d, k): t = T(d); return sum(np.sin(2 * np.pi * f * t + i) * E(t, k * (1 + .35 * i)) for i, f in enumerate(fs)) / len(fs) * 2
def suara(f0, f1, d, form=900, k=4): t = T(d); p = 2 * np.pi * np.cumsum(f0 + (f1 - f0) * t / d) / SR; return filt(sum(np.sin(h * p) / h for h in range(1, 14)), form * .5, form * 1.7) * np.minimum(1, t / .02) * E(t, k)
def ha(f=210, n=5, form=1000): o = np.zeros(int((n * .155 + .2) * SR)); [o.__setitem__(slice(int(i * .155 * SR), int(i * .155 * SR) + int(.13 * SR)), suara(f * (1.12 - .05 * i), f * (.95 - .05 * i), .13, form, 14) + .15 * filt(noise(.13), 800, 3500) * E(T(.13), 18)) for i in range(n)]; return o
nafas = lambda d, k, lo, hi: filt(noise(d), lo, hi) * E(T(d), k) * np.minimum(1, T(d) / .02)
P = lambda x, t: np.pad(x, (int(t * SR), 0))
def pantul(f, n=.4): return lapis(sweep(f * 1.5, f, T(.20), 40) * E(T(.20), 20), filt(noise(.05), 600, 4500) * E(T(.05), 80) * n, logam([f * 4.1, f * 6.3], .12, 34) * .12)
def degup(): return lapis(sweep(95, 46, T(.22), 26) * E(T(.22), 15), P(sweep(120, 58, T(.18), 30) * E(T(.18), 20) * .7, .17))
def dalam_air(x, hi=1500): return filt(x, 40, hi)
def gelembung(n=5, f=420): return lapis(*[P(sweep(f + 70 * k, (f + 70 * k) * 1.9, T(.08), 18) * E(T(.08), 34) * (.5 + .5 * rng.random()), .045 * k + .02 * rng.random()) for k in range(n)])
S = {
 'tangkap': lambda: lapis(dalam_air(tok(190, .16, 26, .6), 2600), P(logam([1180, 1960, 3100], .40, 9) * .30, .01), P(gelembung(4) * .5, .05)), 'ekor': lambda: lapis(dalam_air(noise(.75), 420) * np.sin(np.pi * T(.75) / .75) ** 1.5 * 1.4, sweep(70, 44, T(.6), 6) * E(T(.6), 5) * .4), 'desis': lambda: dalam_air(noise(.32), 1300) * np.sin(np.pi * T(.32) / .32) ** 1.5,
 'derit': lambda: lapis(suara(150, 210, .42, 700, 5) * .7, tok(110, .2, 24, .5) * .6), 'salju': lambda: lapis(kresek(.20, 16) * .8, tok(120, .10, 40, .4) * .5), 'bor': lambda: lapis(filt(np.sign(np.sin(2 * np.pi * 74 * T(.5))) * (.5 + .5 * noise(.5)), 200, 2600) * np.sin(np.pi * T(.5) / .5) ** .7 * .5, kresek(.4, 5) * .5),
 'mendarat': lambda: lapis(dalam_air(tok(82, .26, 16, .6), 1400) * 1.2, P(gelembung(5, 360) * .4, .06)), 'mistar': lambda: lapis(tok(620, .07, 60, 1.), P(tok(840, .05, 80, .8) * .5, .05)), 'coret': lambda: filt(noise(.22), 1400, 6500) * (np.sin(2 * np.pi * 9 * T(.22)) ** 2) * E(T(.22), 7), 'pasir': lambda: lapis(dalam_air(tok(96, .16, 26, .8), 1500), dalam_air(noise(.16), 2200) * E(T(.16), 22) * .5),
 'denyut': lambda: degup(), 'tulang': lambda: lapis(tok(540, .16, 26, .9), P(tok(760, .10, 36, .8) * .5, .04)), 'ting': lambda: lapis(logam([1980, 3160, 4720], .80, 6) * .5, tok(900, .04, 80, .5) * .4), 'gema': lambda: lapis(logam([392, 588, 784, 1176], 1.3, 2.6) * .8, sweep(98, 49, T(.9), 5) * E(T(.9), 4) * .9), 'pita': lambda: lapis(filt(noise(.30), 900, 5200) * np.sin(np.pi * T(.30) / .30) ** 1.6, P(tok(700, .05, 70, 1.) * .6, .24)),
 'detak': lambda: lapis(tok(420, .10, 44, .9), P(logam([1240, 2080], .30, 12) * .35, .01)), 'klik': lambda: tok(880, .05, 90, 1.), 'lonceng': lambda: lapis(logam([1046, 1568, 2093, 3136], 1.0, 4) * .8, tok(300, .1, 40, .6) * .5), 'batu': lambda: lapis(tok(84, .30, 15, .9) * 1.2, kresek(.26, 14) * .4), 'retak': lambda: lapis(tok(62, .45, 9, .9) * 1.2, kresek(.55, 5), P(tok(110, .25, 16, .9) * .6, .12)),
 'cebur': lambda: lapis(tok(90, .3, 15, .5) * 1.1, filt(noise(.60), 260, 3000) * E(T(.60), 6) * .9, P(gelembung(5, 300) * .5, .18)), 'tepuk': lambda: lapis(dalam_air(tok(300, .09, 44, 1.), 2600), P(gelembung(3) * .3, .03)), 'boing': lambda: lapis(np.sin(2 * np.pi * np.cumsum(230 + 90 * np.sin(2 * np.pi * 13 * T(.42)) * E(T(.42), 6)) / SR) * E(T(.42), 7), tok(170, .12, 30, .5) * .5), 'tumbuh': lambda: sweep(620, 240, T(.36), 5) * np.sin(np.pi * T(.36) / .36) ** .8 * .8, 'desah': lambda: nafas(.60, 5, 250, 1500),
 'usap': lambda: dalam_air(noise(.46), 1700) * np.sin(np.pi * T(.46) / .46) ** 2, 'gigil': lambda: lapis(*[P(tok(1500 + 120 * (k % 3), .03, 130, 1.) * .7, .065 * k) for k in range(7)]), 'peluk': lambda: dalam_air(noise(.26), 1500) * np.sin(np.pi * T(.26) / .26) ** 1.5, 'kain': lambda: dalam_air(noise(.6), 1500) * (E(T(.6), 8) + .5 * np.sin(2 * np.pi * 7 * T(.6)) ** 2 * E(T(.6), 5)),
}
sfx = np.zeros(N)
for k in G['kontak']:
    if k['b'] not in S: sys.exit('Bunyi tidak dikenal: ' + k['b'])
    x = S[k['b']](); x = x / np.abs(x).max(); f = round(k['t'] * 30) / 30; put(sfx, x * (.9 if k['jenis'] != 'wajah' else .55), f, k['v'])
for p, x in (('work/music.wav', music), ('work/sfx.wav', sfx)):
    x = x / np.abs(x).max() * .9
    with wave.open(p, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
print(f"stem siap {DUR:.2f} dtk, {len(G['kontak'])} bunyi dari sentuhan yang terukur")
