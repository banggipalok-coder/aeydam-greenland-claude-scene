#!/usr/bin/env python3
"""Penyelaras paksa naskah <-> voiceover (tanpa internet, tanpa whisper).
   python3 timing.py assets/voiceover.wav assets/naskah.txt
Hasil: web/words.js (kata + bunyi vokal untuk gerak mulut) dan work/words.json.
Metode: HMM monofon flat-start (MFCC) khusus ejaan Indonesia, jeda opsional antar kata."""
import sys, re, json, wave, os
import numpy as np
from scipy.fftpack import dct
SR_HOP = 0.01
def load(p):
    w = wave.open(p); sr = w.getframerate(); x = np.frombuffer(w.readframes(-1), '<i2').astype(float) / 32768
    if w.getnchannels() == 2: x = x.reshape(-1, 2).mean(1)
    return x, sr
def feats(x, sr):
    hop = int(sr * SR_HOP); win = int(sr * .025); n = (len(x) - win) // hop + 1
    xp = np.append(x[0], x[1:] - .97 * x[:-1])
    F = np.lib.stride_tricks.sliding_window_view(xp, win)[::hop][:n] * np.hamming(win)
    P = np.abs(np.fft.rfft(F, 1024)) ** 2; fr = np.fft.rfftfreq(1024, 1 / sr)
    mel = lambda f: 2595 * np.log10(1 + f / 700); e = np.linspace(mel(80), mel(sr / 2 * .95), 28)
    B = np.array([np.clip(np.minimum((mel(fr) - e[i]) / (e[i+1] - e[i]), (e[i+2] - mel(fr)) / (e[i+2] - e[i+1])), 0, None) for i in range(26)])
    L = np.log(P @ B.T + 1e-7); C = dct(L, norm='ortho', axis=1)[:, :13]
    D = np.gradient(C, axis=0); X = np.hstack([C, D * 2.])
    raw = np.lib.stride_tricks.sliding_window_view(x, win)[::hop][:n]
    return (X - X.mean(0)) / X.std(0), 20 * np.log10(np.sqrt((raw ** 2).mean(1)) + 1e-6)
EN = {k: v.split() for k, v in {
 'adults':'a d a l t s','already':'o l r e d i','america':'a m e r i k a','animal':'e n i m a l','any':'e n i','arctic':'a k t i k','are':'a','backbone':'b e k b o n','become':'b i k a m','before':'b i f o','blind':'b l ai n d','born':'b o n','centimeter':'s e n t i m i t a','century':'s e n c u r i','dated':'d e t i d','do':'d u','either':'i d a','empires':'e m p ai a z','estimated':'e s t i m e t i d','existed':'e g z i s t i d','extremely':'e k s t r i m l i','eyes':'ai z','fell':'f e l','fifty':'f i f t i','freezing':'f r i z i ng','giant':'j ai a n t','greenland':'g r i n l a n d','grow':'g r o','grows':'g r o z','have':'h e v','imagine':'i m e j i n','is':'i z','largest':'l a j i s t','lenses':'l e n z i z','less':'l e s','life':'l ai f','lives':'l i v z','might':'m ai t','near':'n i a','nearly':'n i a l i','ninety':'n ai n t i','ocean':'o s a n','or':'o','other':'a d a','radiocarbon':'r e d i o k a b a n','rose':'r o z','scientists':'s ai a n t i s t s','secret':'s i k r i t','seventytwo':'s e v a n t i t u','shark':'s a k','sharks':'s a k s','slower':'s l o w a','studied':'s t a d i d','swimming':'s w i m i ng','swims':'s w i m z','three':'t r i','twelve':'t w e l v','until':'a n t i l','walks':'w o k s','young':'y a ng',
 'afternoon':'a f t a n u n','age':'e j','alaska':'a l e s k a','around':'a r au n d','attack':'a t e k','bb':'b i b i','being':'b i i ng','bills':'b i l z','box':'b o k s','called':'k o l d','cat':'k e t','catnip':'k e t n i p','cold':'k o l d','counter':'k au n t a','deep':'d i p','drank':'d r e ng k','duties':'d y u t i z','falling':'f o l i ng','forty':'f o t i','from':'f r o m','fryer':'f r ai a','general':'j e n r a l','ginger':'j i n j a','glass':'g l a s','greeting':'g r i t i ng','held':'h e l d','honorary':'o n a r a r i','its':'i t s','kitten':'k i t a n','lined':'l ai n d','locals':'l o k a l z','longer':'l o ng g a','lung':'l a ng','mayor':'m e a','mayors':'m e a z','medical':'m e d i k a l','money':'m a n i','most':'m o s t','nearby':'n i a b ai','ninetyseven':'n ai n t i s e v a n','office':'o f i s','politicians':'p o l i t i s a n z','punctured':'p a ng k c a d','real':'r i l','remembers':'r i m e m b a z','restaurant':'r e s t a r o n t','scandal':'s k e n d a l','sent':'s e n t','seriously':'s i r i a s l i','served':'s a v d','seventeen':'s e v a n t i n','short':'s o t','shot':'s o t','single':'s i ng g a l','store':'s t o','stubbs':'s t a b z','survived':'s a v ai v d','tail':'t e l','talkeetna':'t a l k i t n a','than':'d a n','thirty':'t a t i','title':'t ai t a l','took':'t u k','tourists':'t u r i s t s','town':'t au n','water':'w o t a','way':'w e','wine':'w ai n','world':'w a l d',
 'lived':'l i v d','five':'f ai v','fiftyfive':'f i f t i f ai v','days':'d e z','heart':'h a t','chest':'c e s t','stan':'s t e n','larkin':'l a k i n','sixteen':'s i k s t i n','basketball':'b a s k i t b o l','michigan':'m i s i g a n','doctors':'d o k t a z','genetic':'j e n e t i k','disease':'d i z i z','slowly':'s l o l i','destroying':'d i s t r o i i ng','by':'b ai','twentyfour':'t w e n t i f o','both':'b o f','sides':'s ai d z','were':'w a','failing':'f e l i ng','donor':'d o n a','available':'a v e l a b a l','surgeons':'s a j a n z','something':'s a m f i ng','radical':'r e d i k a l','removed':'r i m u v d','completely':'k o m p l i t l i','replaced':'r i p l e s t','mechanical':'m e k e n i k a l','pump':'p a m p','powered':'p au w a d','machine':'m a s i n','carried':'k e r i d','everywhere':'e v r i w e a','backpack':'b e k p e k','about':'a b au t','six':'s i k s','kilograms':'k i l o g r e m z','connected':'k o n e k t i d','body':'b o d i','tubes':'t y u b z','beat':'b i t','times':'t ai m z','minute':'m i n i t','loud':'l au d','chugging':'c a g i ng','sound':'s au n d','strangers':'s t r e n j a z','could':'k u d','hear':'h i a','quiet':'k w ai a t','rooms':'r u m z','went':'w e n t','hugged':'h a g d','daughters':'d o t a z','drove':'d r o v','even':'i v a n','played':'p l e d','surprising':'s a p r ai z i ng','eighteen':'e t i n','job':'j o b','human':'h y u m a n','second':'s e k a n d','without':'w i d au t','rest':'r e s t','may':'m e','finally':'f ai n a l i','received':'r i s i v d','transplant':'t r e n s p l a n t','half':'h a f',
 'this':'d i s','dog':'d o g','waited':'w e t i d','at':'e t','train':'t r e n','for':'f o','nine':'n ai n','years':'y i a z','who':'h u','never':'n e v a','coming':'k a m i ng','hachiko':'h a c i k o','white':'w ai t','akita':'a k i t a','puppy':'p a p i','given':'g i v a n','professor':'p r o f e s a','hidesaburo':'h i d e s a b u r o','ueno':'u e n o','tokyo':'t o k y o','morning':'m o n i ng','shibuya':'s i b u y a','evening':'i v n i ng','waiting':'w e t i ng','ticket':'t i k i t','gates':'g e t s','when':'w e n','arrived':'a r ai v d','together':'t u g e d a','day':'d e','twentyfive':'t w e n t i f ai v','collapsed':'k o l e p s t','work':'w a k','died':'d ai d','that':'d e t','as':'e z','usual':'y u j u a l','crowd':'k r au d','poured':'p o d','person':'p a s a n','there':'d e a','back':'b e k','next':'n e k s t','people':'p i p a l','gave':'g e v','new':'n y u','homes':'h o m z','always':'o l w e z','escaped':'e s k e p t','returned':'r i t a n d','same':'s e m','time':'t ai m','rain':'r e n','snow':'s n o','commuters':'k o m y u t a z','once':'w a n s','ignored':'i g n o d','began':'b i g e n','bringing':'b r i ng i ng','food':'f u d','thirtyfour':'f a t i f o','unveiled':'a n v e l d','bronze':'b r o n z','statue':'s t e c u','of':'o v','old':'o l d','attended':'a t e n d i d','own':'o n','ceremony':'s e r e m o n i','thirtyfive':'f a t i f ai v','still':'s t i l','today':'t u d e','stands':'s t e n d z','millions':'m i l y a n z','meet':'m i t','year':'y i a','where':'w e a',
 'he':'h i','robbed':'r o b d','a':'a','bank':'b e ng k','with':'w i d','banana':'b a n a n a','and':'e n d','it':'i t','worked':'w a k t','in':'i n','twenty':'t w e n t i','nineteen':'n ai n t i n','man':'m e n','walked':'w o k t','into':'i n t u','bournemouth':'b o n m a f','england':'i ng l a n d','holding':'h o l d i ng','plastic':'p l e s t i k','bag':'b e g','inside':'i n s ai d','the':'d a','was':'w o z','his':'h i z','weapon':'w e p a n','one':'w a n','pointed':'p o i n t i d','like':'l ai k','gun':'g a n','told':'t o l d','cashier':'k e s i a','stick':'s t i k','stickup':'s t i k a p','up':'a p','she':'s i','handed':'h e n d i d','him':'h i m','eleven':'i l e v a n','hundred':'h a n d r a d','pounds':'p au n d z','first':'f a s t','tried':'t r ai d','had':'h e d','been':'b i n','too':'t u','busy':'b i z i','so':'s o','simply':'s i m p l i','to':'t u','another':'a n a d a','then':'d e n','did':'d i d','strangest':'s t r e n j i s t','part':'p a t','not':'n o t','run':'r a n','outside':'au t s ai d','found':'f au n d','two':'t u','police':'p o l i s','officers':'o f i s a z','confessed':'k o n f e s t','on':'o n','spot':'s p o t','they':'d e','believe':'b i l i v','miles':'m ai l z','station':'s t e s a n','turned':'t a n d','himself':'h i m s e l f','again':'a g e n','court':'k o t','truth':'t r u f','came':'k e m','out':'au t','lost':'l o s t','home':'h o m','hoping':'h o p i ng','be':'b i','arrested':'a r e s t i d','because':'b i k o z','prison':'p r i z a n','meant':'m e n t','roof':'r u f','over':'o v a','head':'h e d','judge':'j a j','said':'s e d','sounded':'s au n d i d','laughable':'l a f a b a l','but':'b a t','no':'n o','idea':'ai d i a','got':'g o t','fourteen':'f o t i n','months':'m a n f s','every':'e v r i','pound':'p au n d','recovered':'r i k a v a d','wanted':'w o n t i d','shelter':'s e l t a','cell':'s e l','dont':'d o n t','forget':'f o g e t','follow':'f o l o','aeydmotion':'e d m o s a n'}.items()}
def phones(w):
    w = re.sub('[^a-z]', '', w.lower()); o = []
    for p in EN[w]: o += {'ai': ['a', 'i'], 'au': ['a', 'u']}.get(p, [p])
    return o
def main(wav, txt):
    x, sr = load(wav); X, db = feats(x, sr); T = len(X); words = open(txt).read().split()
    st = [('sil', -1)]
    for i, w in enumerate(words):
        st += [(p, i) for p in phones(w)] + [('sil', i)]
    S = len(st); names = sorted({p for p, _ in st}); V = set('aiueo')
    issil = np.array([p == 'sil' for p, _ in st]); end = np.array([p == 'sil' and i >= 0 and words[i][-1] in '.,?' for p, i in st])
    q = db < (np.percentile(db, 95) - 28)
    # inisialisasi: sebar bunyi merata pada frame bersuara
    sp = np.where(~q)[0]; ph = [k for k in range(S) if not issil[k]]
    lab = np.array(['sil'] * T, dtype=object); wt = np.array([1.4 if st[k][0] in V else 1. for k in ph]); c = np.cumsum(wt) / wt.sum()
    for j, t in enumerate(sp): lab[t] = st[ph[min(len(ph) - 1, np.searchsorted(c, (j + .5) / len(sp)))]][0]
    MIN = 3; N = S * MIN
    M = np.zeros((T, S)); wi = np.array([i for _, i in st]); tt_ = np.arange(T) * SR_HOP
    aj = os.path.join(os.path.dirname(txt) or '.', 'jangkar.json')
    if os.path.exists(aj):
        for k, te in json.load(open(aj)).items():
            if k == '_' or not te: continue
            k = int(k); M[np.ix_(tt_ > te + .03, (wi <= k) & ~issil)] = -1e4; M[np.ix_(tt_ < te - .03, wi > k)] = -1e4
    for it in range(40):
        G = {}
        for n in names:
            m = lab == n; k = m.sum(); a = 8.
            pool = X[~q] if n != 'sil' else X[q]
            mu = (X[m].sum(0) + a * pool.mean(0)) / (k + a); va = (((X[m] - mu) ** 2).sum(0) + 20 * pool.var(0)) / (k + 20) + .02
            G[n] = -.5 * (((X - mu) ** 2) / va + np.log(va)).sum(1)
        E = np.stack([G[p] for p, _ in st], 1) * .35
        E[:, issil] += np.where(q, 1.5, -3.5)[:, None]; E[:, ~issil] += np.where(q, -.9, 0)[:, None]
        E = E + M
        # viterbi: tiap bunyi minimal 3 frame, sil boleh dilewati (penalti bila ada tanda baca)
        stay = np.array([np.log(.97) if s else np.log(.75) for s in issil]); go = np.log(1 - np.exp(stay))
        D = np.full((S, MIN), -1e18); D[0, 0] = E[0, 0]; D[1, 0] = E[0, 1]; bp = np.zeros((T, S, MIN), np.int8)
        for t in range(1, T):
            nD = np.full_like(D, -1e18); fin = D[:, MIN - 1]
            c1 = np.full(S, -1e18); c1[1:] = fin[:-1] + go[:-1]
            c2 = np.full(S, -1e18); c2[2:] = np.where(issil[1:-1], fin[:-2] + go[:-2] - np.where(end[1:-1], 25., 0.), -1e18)
            nD[:, 0] = np.maximum(c1, c2); bp[t, :, 0] = np.where(c1 >= c2, 1, 2)
            nD[:, 1:] = D[:, :-1]
            s2 = D[:, MIN - 1] + stay; b = s2 > nD[:, MIN - 1]; nD[:, MIN - 1] = np.where(b, s2, nD[:, MIN - 1]); bp[t, :, MIN - 1] = np.where(b, 3, 0)
            D = nD + E[t][:, None]
        s, m = S - 1, MIN - 1; path = np.zeros(T, int)
        if D[S-2, MIN-1] > D[s, m]: s = S - 2
        for t in range(T - 1, -1, -1):
            path[t] = s; b = bp[t, s, m]
            if m == 0: s -= int(b); m = MIN - 1
            elif m == MIN - 1 and b == 3: pass
            else: m -= 1
        new = np.array([st[k][0] for k in path], dtype=object); ch = (new != lab).mean(); lab = new
        if ch < 1e-4: break
    out = []
    for i, w in enumerate(words):
        ks = [k for k in range(S) if st[k][1] == i and not issil[k]]
        ph_ = []
        for k in ks:
            tt = np.where(path == k)[0]
            if len(tt): ph_.append([st[k][0], round(tt[0] * SR_HOP + .005, 3), round((tt[-1] + 1) * SR_HOP + .005, 3)])
        out.append({'w': w, 's': ph_[0][1], 'e': ph_[-1][2], 'v': [p for p in ph_ if p[0] in V or p[0] in 'mbp']})
    os.makedirs('work', exist_ok=True); json.dump(out, open('work/words.json', 'w'), indent=0)
    hop = int(sr / 30); env = [round(float(np.sqrt((x[i:i+hop] ** 2).mean())), 3) for i in range(0, len(x), hop)]
    open('web/words.js', 'w').write('// dibuat oleh timing.py, jangan diedit manual\nexport const VO_DUR = %.3f;\nexport const WORDS = %s;\nexport const ENV = %s;\n' % (len(x) / sr, json.dumps(out, separators=(',', ':')), json.dumps(env, separators=(',', ':'))))
    print('iterasi', it + 1)
    for i, o in enumerate(out):
        nx = out[i + 1]['s'] if i + 1 < len(out) else len(x) / sr
        print('%6.2f %6.2f %s%s' % (o['s'], o['e'], o['w'], '   |jeda %.2f' % (nx - o['e']) if nx - o['e'] > .12 else ''))
main(*sys.argv[1:3])
