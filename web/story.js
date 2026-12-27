// "Greenland Shark": hiu yang lahir sebelum Amerika ada. Tujuannya sederhana: terus berenang. Lawannya: kail, gelap, dingin, dan waktu.
// Objek kunci: lensa mata. Hampir buta -> diukur dengan radiokarbon -> membuka umur ratusan tahun -> rahasia hidup pelan.
// Semua waktu diambil dari kata voiceover (words.js). Struktur: BABAK (satu tempat, satu waktu) berisi GAMBAR (satu sudut kamera).
import { WORDS, ENV } from './words.js';
import { M, clamp, lerp, ramp } from './motion.js';
import { terrainH, ORG, lebarLambung } from './world.js';
import { mata, kulit } from './hiu.js';
import { POSE, EXPR, UPM } from './cast.js';
import { V, mat } from './engine.js';
export const FPS = 30, AKHIR_KATA = WORDS[WORDS.length - 1].e, TOTAL = Math.floor((AKHIR_KATA + .45) * FPS); // selesai < 0,5 detik setelah kata terakhir
const norm = (w) => w.toLowerCase().replace(/[^a-z]/g, '');
/** detik mulai kata ke-n (n mulai 1) */
export const W = (w, n = 1) => { let c = 0; for (const o of WORDS) if (norm(o.w) === w && ++c === n) return o.s; throw new Error('kata tidak ada: ' + w + n); };
/** tinggi subtitle dan watermark: satu angka untuk seluruh video, tidak pernah berpindah */
export const SUB_Y = 1600;
export const LEAD = .067, sm = M.smooth, R3 = Math.PI / 180;

// ---------- mulut narator ----------
const VW = { a: [1, 1], e: [.66, 1.1], i: [.45, 1.18], o: [.82, .74], u: [.5, .62] };
export const mouthAt = (t) => { let o = 0, w = 1; for (const d of [-.02, .02]) { const x = t + d, wd = WORDS.find((q) => x >= q.s && x <= q.e); if (!wd) continue; const v = wd.v.find((q) => x >= q[1] - .015 && x <= q[2] + .015), env = ENV[Math.min(ENV.length - 1, Math.max(0, Math.round(x * 30)))] || 0, k = v ? (VW[v[0]] || [0, 1]) : [.35, 1]; o += .5 * k[0] * clamp(env * 6.5, .25, 1); w = v && VW[v[0]] ? k[1] : w; } return [o, w]; };

// ---------- akting berbasis kunci ----------
const NUM = ['h', 'tilt', 'headTilt', 'look', 'lookY', 'bob', 'jump', 'dir', 'lean', 'duduk', 'baring', 'tegak', 'kh', 'ky', 'telinga', 'ekor', 'kibas', 'lidah', 'salju', 'garuk'];
const AWAL = { L: 'hang', R: 'hang', e: 'smile', h: 0, tilt: 0, headTilt: 0, look: 0, lookY: 0, bob: 0, jump: 0, dir: 0, lean: 0, duduk: 0, baring: 0, tegak: 0, kh: 0, ky: 0, telinga: 1, ekor: 1, kibas: .25, lidah: 0, salju: 0, garuk: 0 };
/** res(spec, sisi) mengubah pose bernama, koordinat gambar, atau titik dunia {w:[x,y,z]} menjadi koordinat tangan */
export function acting(t, keys, res) {
  let cur = { ...AWAL }, st = null; const N0 = (c) => ({ ...c, L: res(c.L, -1), R: res(c.R, 1), e: { ...EXPR[c.e] } });
  for (const [k0, v] of keys) {
    const k = k0 - LEAD, nx = { ...cur, ...v }; if (t < k && st) break; const u = st ? clamp((t - k) / (v.d || .22)) : 1, b = v.lurus ? sm(u) : M.back(u, 1.6), s = sm(u), N = N0(nx), P = st || N; st = {};
    const mx = (a, c) => [lerp(a[0], c[0], b), lerp(a[1], c[1], b), u > .3 ? c[2] : a[2], lerp(a[3], c[3], u)]; st.L = mx(P.L, N.L); st.R = mx(P.R, N.R); st.e = {}; for (const q in N.e) st.e[q] = lerp(P.e[q], N.e[q], clamp(u * 1.7)); for (const q of NUM) st[q] = lerp(P[q], N[q], q === 'headTilt' || q === 'tilt' ? b : s); cur = nx;
  }
  return st;
}
const blink = (t, s) => { const p = 1.9 + (s * .37) % 1.3, x = (t + s * 1.7) % p; return x < .13 ? 1 - Math.abs(x - .065) / .065 : 0; };

// ---------- langkah: telapak dikunci ke titik dunia ----------
export function gait(t, { at, len, t0, t1, n, angkat = .12 }) {
  const e = (x) => { x = clamp(x); const a = .14; return x < a ? x * x / (2 * a) / (1 - a) : x > 1 - a ? 1 - (1 - x) * (1 - x) / (2 * a) / (1 - a) : (x - a / 2) / (1 - a); };
  const T = (t - t0) / (t1 - t0), foot = [0, 0], lift = [0, 0]; for (let j = 0; j < n; j++) { const i = j % 2, u = clamp(T * n - j); if (u <= 0) break; const to = j >= n - 2 ? len : len * e((j + 1.5) / n); foot[i] = lerp(foot[i], to, sm(u)); lift[i] = u < 1 ? Math.sin(Math.PI * u) * angkat : 0; }
  return { body: at(len * e(T)), foot: foot.map(at), lift, moving: T > 0 && T < 1, ph: T * n };
}
/** jalur patah-patah dari titik-titik [x,z] */
const jalur = (P, t0, t1, n, o = {}) => { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = S[S.length - 1]; return { len, t0, t1, n, ...o, P, at: (u) => { let i = 1; while (i < S.length - 1 && u > S[i]) i++; const k = clamp((u - S[i - 1]) / (S[i] - S[i - 1] || 1)), x = lerp(P[i - 1][0], P[i][0], k), z = lerp(P[i - 1][1], P[i][1], k); return [x, 0, z]; } }; };

// ---------- pembuat tokoh ----------
const SEED = { hero: 3, dokter: 4, ilmuwan: 9, pelaut: 2, awak: 6 };
let ox = 0; // titik asal set yang sedang dibangun
const D3 = (p) => [p[0] + ox, p[1], p[2]];
/** o: walk, mouth, laugh, shiver, tutup (tinggi benda yang menutupi badan), miring (kartu ikut mendongak), pegang (tangan digambar di depan benda) */
function A(who, t, pos, keys, o = {}) {
  const sd = SEED[who] ?? 1 + (o.seed || 0) * 1.7, g = o.walk ? gait(t, o.walk) : null, p = g ? g.body : [pos[0], 0, pos[1]], B = [p[0] + ox, 0, p[2]]; B[1] = pos && pos[2] !== undefined && !g ? pos[2] : terrainH(B[0], B[2]);
  const foot = g ? g.foot.map((q) => { const x = q[0] + ox; return [x, terrainH(x, q[2]), q[2]]; }) : null; const kf = keys.map(([k, v]) => { const q = { ...v }; for (const s of ['L', 'R']) if (q[s] && q[s].w) { const w = q[s].w; q[s] = { ...q[s], w: typeof w === 'function' ? D3(w(t)) : D3(w) }; } return [k, q]; });
  let mouth = 0, mw = 1; if (who === 'hero' && o.narasi) [mouth, mw] = mouthAt(t); if (o.bicara && t > o.bicara[0] && t < o.bicara[1]) mouth = .25 + .65 * Math.abs(Math.sin(t * 17 + sd) * Math.sin(t * 7.3)); const tw = o.tawa && t > o.tawa[0] && t < o.tawa[1] ? 1 : 0; if (tw) mouth = .55 + .40 * Math.abs(Math.sin((t - o.tawa[0]) * 13));
  if (o.naik) B[1] += o.naik; return { who, naik: o.naik || 0, sk: o.sk || 1, terbang: o.terbang, B, foot, lift: g ? g.lift : [0, 0], keys: kf, stance: o.stance ?? .105, moving: !!(g && g.moving), ph: g ? g.ph : 0, walk: o.walk, tutup: o.tutup || 0, miring: o.miring || 0, pegang: o.pegang || '', dekat: o.dekat, pakai: o.pakai, helm: o.helm, duduk: o.duduk, figuran: !!o.figuran, gemetar: o.gemetar ? (o.gemetar === true ? 1 : o.gemetar) : 0, tw, sd, id: o.id || who,
    gaib: o.gaib || 0, jarakTutup: o.jarakTutup, dasar: { who, mouth, mw, f: t * 30, blink: blink(t, sd), hold: o.hold || null, tears: o.tears ? (t * .8) % 1 + .001 : 0, sweat: o.sweat ? (t * 1.1) % 1 + .001 : 0, steam: o.steam ? t % 1 + .001 : 0, blush: o.blush || 0, helm: o.helm || 0, janggut: o.janggut || 0 }, t };
}
const w = (x, y, z, s = 'fist', b = -1) => ({ w: [x, y, z], s, b });

// ---------- benda ----------
const nrm = V.norm, crs = V.cross;
/** matriks benda dari arah sumbu x dan atas */
const basis = (p, x, up, s) => { x = nrm(x); let z = nrm(crs(x, up)); const y = crs(z, x), S = Array.isArray(s) ? s : [s, s, s]; return [...x.map((v) => v * S[0]), 0, ...y.map((v) => v * S[1]), 0, ...z.map((v) => v * S[2]), 0, ...p, 1]; };
const B = (m, M4, c, k) => ({ m, M4, c, k }), P_ = (p, d, s) => p.map((v, i) => v + d[i] * s);
const kotak = (p, s, c, k = 3, ry = 0, rx = 0, rz = 0) => B('box', { trs: [p, ry, s, rx, rz] }, c, k), silinder = (p, s, c, k = 3, ry = 0, rx = 0, rz = 0) => B('cyl', { trs: [p, ry, s, rx, rz] }, c, k), papan = (n, p, w_, h, ry = 0, rx = 0, rz = 0, d = .03) => B('papan', { trs: [p, ry, [w_, h, d], rx, rz] }, n, 4);
const lintas = (a, b, h, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + h * 4 * u * (1 - u), lerp(a[2], b[2], u)];

// ---------- kamera ----------
/** kunci [detik, posisi, titik lihat, fov, roll]; gerak halus dan tidak pernah berhenti total */
const cam = (...K) => (t) => { const l = K.length - 1; let i = 0; while (i < l - 1 && t > K[i + 1][0]) i++; const a = K[i], b = K[Math.min(l, i + 1)], u = clamp((t - a[0]) / ((b[0] - a[0]) || 1), -.05, 1.12), k = lerp(u, sm(u), l > 1 ? .75 : .35), m = (p, q) => p.map((v, j) => lerp(v, q[j], k)); return { pos: D3(m(a[1], b[1])), look: D3(m(a[2], b[2])), fov: lerp(a[3], b[3], k), roll: lerp(a[4] || 0, b[4] || 0, k) }; };

// ---------- suasana ----------
const LLb = [[-1.2, 2.75, .6], [1.2, 2.75, .6], [0, 2.75, 2.8]], AIR = { langit: [0, 0, 1, 0], ext: 13, lunak: 2.6, isi: .5, terang: 1, salju_laut: 1, tint: [1, 1, 1] };
export const SUASANA = {
  laut: { ...AIR, sun: nrm([.24, .93, .34]), cSun: [1.8, 2.7, 2.8], sky: [.25, .41, .52], gnd: [.08, .125, .15], fog: [.020, .100, .158], kf: .040, air: [1, 99, 1.5, 1.0], kartu: [.74, .82, .87] },
  terang: { ...AIR, sun: nrm([-.20, .94, .32]), cSun: [2.1, 3.0, 2.9], sky: [.28, .46, .55], gnd: [.11, .16, .18], fog: [.032, .165, .225], kf: .034, air: [1, 99, 1.9, 1.3], kartu: [.80, .87, .90] },
  gelap: { ...AIR, sun: nrm([.10, .96, -.16]), cSun: [.95, 1.60, 1.95], sky: [.17, .28, .39], gnd: [.045, .070, .095], fog: [.010, .046, .092], kf: .046, air: [1, 99, 1.1, 1.0], kartu: [.62, .70, .80] },
  hijau: { ...AIR, sun: nrm([.34, .88, .38]), cSun: [2.2, 2.7, 2.1], sky: [.28, .43, .42], gnd: [.10, .13, .11], fog: [.030, .122, .118], kf: .042, air: [1, 99, 1.6, 1.1], kartu: [.78, .84, .80], lampu: [[-37.7, 1.3, -.7], [-30.8, 2.1, -1.4]], cL: [.95, .66, .30], rL: 1.9 },
  senyap: { ...AIR, sun: nrm([.30, .90, .42]), cSun: [1.35, 1.7, 2.5], sky: [.23, .30, .50], gnd: [.07, .085, .145], fog: [.026, .052, .150], kf: .040, air: [1, 99, 1.3, 1.5], kartu: [.70, .74, .87] },
  es: { sun: nrm([-.56, .34, .42]), cSun: [2.7, 1.95, 1.35], sky: [.33, .42, .62], gnd: [.36, .38, .46], fog: [.80, .74, .78], kf: .0030, langit: [.72, .28, 0, 0], kartu: [.80, .80, .85], tint: [1.01, 1, 1.01], ext: 17, lunak: 2, salju: 1, terang: .5, turun: 'salju', isi: .5 },
  layar: { sun: nrm([-.62, .36, .46]), cSun: [3.0, 1.95, 1.05], sky: [.34, .36, .46], gnd: [.20, .20, .20], fog: [.026, .125, .155], kf: .030, langit: [.45, .55, 0, 0], air: [1, 0, 1.5, 1.2], kartu: [.80, .77, .74], tint: [1.03, 1, .97], ext: 13, lunak: 2, terang: .8, isi: .5, salju_laut: .7 },
  kini: { sun: nrm([.46, .58, .50]), cSun: [2.4, 2.25, 1.95], sky: [.36, .47, .62], gnd: [.20, .24, .28], fog: [.022, .130, .205], kf: .030, langit: [1, 0, 0, 0], air: [1, 0, 1.7, 1.2], kartu: [.84, .86, .88], tint: [.99, 1, 1.02], ext: 13, lunak: 2, terang: .3, isi: .5, salju_laut: .7 },
  abad: { sun: nrm([.50, .52, .55]), cSun: [2.5, 2.15, 1.6], sky: [.35, .43, .54], gnd: [.21, .21, .18], fog: [.024, .125, .172], kf: .028, langit: [1, 0, 0, 0], air: [1, 0, 1.6, 1.2], kartu: [.82, .82, .84], tint: [1.01, 1, .99], ext: 14, lunak: 2, isi: .5, salju_laut: .7 },
  abadsenja: { sun: nrm([-.55, .30, .50]), cSun: [2.6, 1.25, .60], sky: [.26, .24, .36], gnd: [.16, .13, .14], fog: [.034, .080, .130], kf: .028, langit: [.15, .85, 0, 0], air: [1, 0, 1.3, 1.1], kartu: [.76, .68, .68], tint: [1.04, 1, .97], ext: 14, lunak: 2.4, isi: .5, salju_laut: .7 },
  lab: { sun: nrm([-.82, .40, .12]), cSun: [2.4, 2.1, 1.7], sky: [.40, .45, .48], gnd: [.28, .295, .30], fog: [.55, .63, .67], kf: .004, langit: [1, 0, 0, 0], kartu: [.79, .81, .82], tint: [1, 1, 1], berkas: [.046, .046, .040], lampu: LLb, cL: [.74, .78, .80], rL: 2.5, ext: 8, lunak: 3, pusat: [0, 1, 0], pantul: .75, terang: .8, isi: .6 },
  labgelap: { sun: nrm([-.82, .34, .14]), cSun: [2.6, 1.6, .9], sky: [.27, .29, .345], gnd: [.17, .18, .20], fog: [.34, .32, .34], kf: .005, langit: [.4, .6, 0, 0], kartu: [.74, .72, .74], tint: [1.02, 1, .98], berkas: [.075, .050, .026], lampu: [[.35, 2.7, -1.2], ...LLb], cL: [1.05, .90, .64], rL: 2.2, ext: 8, lunak: 3, pusat: [0, 1, 0], pantul: .75, terang: 1, isi: .6 },
  lensa: { sun: nrm([.30, .62, .72]), cSun: [1.5, 1.35, 1.05], sky: [.17, .24, .29], gnd: [.07, .08, .09], fog: [.022, .050, .070], kf: .016, langit: [0, 0, 1, 0], kartu: [.76, .75, .72], tint: [1.02, 1, .98], lampu: [[0, 3.5, -2.9], [-3.5, 1.2, -2], [3.5, 1.2, -2]], cL: [1.5, .98, .42], rL: 2.6, ext: 10, lunak: 3, pantul: 1.05, terang: 1, isi: .55 },
};
const campur = (a, b, k) => { const o = {}; for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[q], y = b[q]; o[q] = typeof x === 'number' || typeof y === 'number' ? lerp(x ?? 0, y ?? 0, k) : Array.isArray(x) && typeof x[0] === 'number' && Array.isArray(y) ? x.map((v, i) => lerp(v, y[i], k)) : k < .5 ? x ?? y : y ?? x; } if (k < .5 ? !a.turun : !b.turun) delete o.turun; o.sun = nrm(o.sun); return o; };
/** cahaya berputar cepat: siang-senja berganti-ganti saat abad berlalu */
const berputar = (nama, a, b, t0, kali, lama) => { const f = (t) => campur(SUASANA[a], SUASANA[b], t < t0 ? 0 : .5 - .5 * Math.cos(Math.min(kali, (t - t0) / lama) * Math.PI * 2)); f.nama = nama; return f; };

// ---------- kejadian bersentuhan: sumber tunggal efek suara ----------
const kontak = []; let babakKini = '';
/** jenis: 'tangan' {who,s,ke}, 'benda' {a,b} (dua titik dunia harus bertemu), 'langkah' {who,i}, 'ekor' {n} (kibasan ekor hiu yang terlihat), 'wajah' {who,e} */
const bunyi = (t, b, v, jenis, d) => { const o = ox; kontak.push({ t: +t.toFixed(3), b, v, jenis, babak: babakKini, d: { ...d, ke: d && d.ke ? (x) => { const q = typeof d.ke === 'function' ? d.ke(x) : d.ke; return [q[0] + o, q[1], q[2]]; } : null, a: d && d.a ? (x) => d.a(x) : null, bb: d && d.bb ? (x) => d.bb(x) : null } }); };
export const BABAK = [];
/* benda menerima (t, tangan, tokoh); hiu mengembalikan daftar parameter hiu */ const babak = (id, set, sus, isi) => { ox = ORG[set][0]; babakKini = id; const q = isi(); BABAK.push({ id, set, sus, susNama: sus.nama, ...q, akt: (t) => q.akt(t).filter(Boolean) }); };
const L3 = (p) => D3(p);

// ---------- bahan bangunan benda ----------
const HX = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), fr = (x) => x - Math.floor(x), UP = [0, 1, 0], TAU = Math.PI * 2;
/** batang antara dua titik dunia */
const btg = (a, c, r, w_, k = 28) => { const d = V.sub(c, a), L = V.len(d) || .001, Y = V.mul(d, 1 / L), t = Math.abs(Y[1]) > .9 ? [1, 0, 0] : UP, X = nrm(crs(Y, t)); return B('cyl', basis(V.mul(V.add(a, c), .5), X, Y, [r, L, r]), w_, k); };
/** tandai satu benda yang tersusun dari banyak bagian, supaya bagian-bagiannya tidak dianggap saling menembus */
const G_ = (grp, L) => L.flat().map((o) => ({ ...o, grp }));
/** rangka lokal: benda disusun di ruang kapal lalu dipindah bersama kapalnya */
const lokal = (p, ry, rx = 0, rz = 0) => { const T = mat.trs(p, ry, 1, rx, rz), titik = (q) => [0, 1, 2].map((i) => T[i] * q[0] + T[4 + i] * q[1] + T[8 + i] * q[2] + T[12 + i]); return { titik, put: (m, q, s, c, k = 3, a = 0, b = 0, d = 0) => B(m, mat.mul(T, mat.trs(q, a, s, b, d)), typeof c === 'string' ? HX(c) : c, k) }; };

// ---------- hiu ----------
/** perilaku dasar: maju pelan, ekor berayun lambat. o.v = m/detik searah hidung */
const hiu = (t, o) => { const u = t - (o.t0 || 0), h = o.h * R3, f = [Math.sin(h), 0, Math.cos(h)], v = o.v || 0; return { L: 5.4, umur: .8, senyum: .25, ...o, p: [o.p[0] + f[0] * v * u, o.p[1] + .05 * Math.sin(t * .9 + (o.f0 || 0)), o.p[2] + f[2] * v * u], ph: (o.f0 || 0) + t * TAU * (o.irama || .42) }; };
/** nilai yang berubah menurut kunci [detik, nilai] */
const kunci = (t, ...K) => { let v = K[0][1]; for (let i = 1; i < K.length; i++) v = lerp(v, K[i][1], sm(ramp(t, K[i][0], K[i][0] + (K[i][2] || .3)))); return v; };
/** kopepoda yang menumpang di mata hiu Greenland */
const kopepoda = (h, sisi, t) => { const m = mata(h, sisi), a = V.add(m.p, V.add(V.mul(m.n, m.R * .80), V.mul(m.y, -m.R * .70))), o = []; let p = a; for (let i = 0; i < 4; i++) { const q = V.add(p, [-.028 - .012 * Math.sin(t * 1.7 + i), -.034, m.n[2] * .026 + .006 * Math.sin(t * 2.1 + i)]); o.push({ ...btg(p, q, .017 - .003 * i, HX('#f0d8b0'), 27), hantu: 1 }); p = q; } for (const k of [-1, 1]) o.push({ ...btg(p, V.add(p, [k * .012, -.055, 0]), .008, HX('#e9b98a'), 27), hantu: 1 }); return G_('kopepoda', o); };
/** kail pemburu hiu zaman dulu: mata kail besar berkarat di ujung tali; p = ujung runcingnya */
const kail = (p, t, naik = 7) => { const c = HX('#8a4f34'), r = .085, C = [p[0] + r, p[1] - .03, p[2]], o = []; let q = p; for (let i = 1; i <= 8; i++) { const a = Math.PI + i / 8 * Math.PI, z = [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, C[2]]; o.push(btg(q, z, .017 + .001 * i, c)); q = z; } const at = [q[0] + .01, q[1] + .30, q[2]]; o.push(btg(q, at, .026, c)); o.push(btg(p, [p[0] - .030, p[1] - .045, p[2]], .012, c)); o.push(B('sph', { trs: [at, 0, [.055, .055, .055]] }, c, 28)); let s = at; for (let i = 1; i <= 6; i++) { const z = [at[0] + .10 * Math.sin(i * .8 + t * .8) * i * .3, at[1] + i * naik / 6, at[2] + .05 * i]; o.push({ ...btg(s, z, .022, HX('#b89a68'), 27), hantu: 1 }); s = z; } o[0].nama = 'kail'; o[0].besar = .35; return G_('kail', o); };

/** kapal layar abad ke-17; geladak setinggi 1.0 di atas pusat, panjang 9 */
const geladak = (K, y, L, b, c, k = 14) => { const o = []; for (let i = 0; i < 7; i++) { const u = .16 + i * .115, w_ = Math.min(lebarLambung(u), lebarLambung(u + .115)) * 2 * b * .95; o.push(K.put('box', [(u + .0575 - .5) * L, y, 0], [.115 * L + .01, .07, w_], c, k)); } return o; };
const kapalLayar = (t, p, ry) => { const K = lokal([p[0], p[1] + .07 * Math.sin(t * 1.3), p[2]], ry, .015 * Math.sin(t * 1.1), .02 * Math.sin(t * .9)), c = '#7a4a2a', o = [K.put('lambung', [0, .95, 0], [9, 2.3, 2.7], c, 14), K.put('lambung', [0, 1.0, 0], [9.12, .34, 2.84], '#c8952e', 14), ...geladak(K, .985, 9, 2.7, '#a9793f')]; o.push(K.put('box', [-3.05, 1.55, 0], [1.7, 1.1, 1.7], '#8a5a34', 14), K.put('box', [-3.05, 2.14, 0], [1.9, .09, 1.9], '#c8952e', 14)); for (let i = 0; i < 3; i++) o.push(K.put('box', [-3.6 + i * .55, 1.6, .86], [.30, .36, .03], [1.9, 1.3, .55], 5));
  const tm = (x, h, w_, ly) => { o.push(K.put('cyl', [x, 1 + h / 2, 0], [.15, h, .15], '#6a4424', 14)); for (const [y, l, b] of ly) { o.push(K.put('cyl', [x, y + l / 2, .06], [.08, b * 1.08, .08], '#6a4424', 14, Math.PI / 2, 0, Math.PI / 2)); o.push({ ...K.put('layar', [x + .10, y, 0], [b, l, 2.0 + .5 * Math.sin(t * 1.6 + x)], '#efe4c8', 32, Math.PI / 2), hantu: 1 }); } o.push({ ...K.put('box', [x - .30 - .02 * Math.sin(t * 7), 1 + h + .06, 0], [.62, .26, .02], '#c3262b', 27, .16 * Math.sin(t * 6)), hantu: 1 }); }; tm(1.9, 4.4, 0, [[2.75, 1.5, 2.3], [4.40, 1.2, 1.8]]); tm(-.6, 5.2, 0, [[2.95, 1.7, 2.7], [4.80, 1.35, 2.1]]); o.push(btg(K.titik([4.1, 1.25, 0]), K.titik([5.9, 2.1, 0]), .11, HX('#6a4424'), 14)); return { titik: K.titik, benda: G_('kapal', o) }; };
/** kapal riset pemecah es masa kini */
const kapalRiset = (t, p, ry) => { const K = lokal([p[0], p[1] + .04 * Math.sin(t * 1.1), p[2]], ry, .008 * Math.sin(t), .010 * Math.sin(t * .8)), o = [K.put('lambung', [0, .95, 0], [10, 2.5, 3.1], '#c3262b', 48), K.put('lambung', [0, 1.02, 0], [10.1, .30, 3.2], '#f1eee6', 48), ...geladak(K, .985, 10, 3.1, '#5f7f6a', 48)]; o.push(K.put('bulat', [-1.9, 1.75, 0], [2.7, 1.5, 2.0], '#f1f3f4', 48), K.put('bulat', [-1.7, 2.95, 0], [2.0, 1.0, 1.9], '#f1f3f4', 48), K.put('box', [-1.7, 3.05, 0], [2.04, .34, 1.94], '#23415a', 48), K.put('cyl', [-2.9, 3.0, 0], [.6, 1.2, .6], '#e8852f', 48), K.put('cyl', [-1.5, 4.2, 0], [.07, 1.6, .07], '#c4cbd1', 28), K.put('box', [-1.5, 4.7, 0], [.06, .10, 1.2 * Math.abs(Math.cos(t * 2)) + .1], '#c4cbd1', 28)); o.push(btg(K.titik([2.6, 1.0, -.5]), K.titik([2.6, 2.9, -.5]), .16, HX('#e8b63a'), 48), btg(K.titik([2.6, 2.9, -.5]), K.titik([4.3, 3.5, -.5]), .12, HX('#e8b63a'), 48)); for (let i = 0; i < 3; i++) o.push(K.put('cyl', [-2.6 + i * .7, 1.75, 1.0], [.30, .05, .30], '#23415a', 48, 0, Math.PI / 2)); return { titik: K.titik, benda: G_('kapal', o) }; };
const SELAM = { narasi: 1, helm: 1 };
// ===================== 1. KAIL DI DEPAN MATA (pembuka) =====================
babak('awal', 'laut', 'laut', () => {
  const H = (t) => hiu(t, { p: [0, 1.36, -1.45], h: 90, L: 5.2, v: .05, irama: .5, look: [kunci(t, [0, .75], [.95, .1, .4]), kunci(t, [0, .1], [.95, .15, .4])], lid: kunci(t, [0, .02], [1.15, .22]), alis: kunci(t, [0, -.6], [1.1, -.1]), senyum: kunci(t, [0, -.5], [1.1, .3]) }), M = mata(H(.4), -1).p, tk = .70;
  const uj = (t) => { const a = Math.pow(ramp(t, -.35, tk), .8), b = sm(ramp(t, tk + .10, tk + .62)); return [lerp(M[0] + .42, M[0] + .245, a) + b * .36, lerp(M[1] + .20, M[1] + .045, a) - b * .10, M[2] + .19]; }, tg = (t) => { const p = uj(t); return [p[0] + .17, p[1] + .16, p[2] + .02]; };
  bunyi(tk + .02, 'tangkap', 1, 'tangan', { who: 'hero', s: 'L', ke: tg, longgar: .10 }); bunyi(1.34, 'ekor', .5, 'ekor', {});
  return { hiu: (t) => [H(t)], cahaya: () => [[[1.6, 2.0, .3], 1.7, [1.2, .95, .60], .9]], akt: (t) => [A('hero', t, [2.22, -.92], [[-1, { h: -40, L: 'high', R: 'fwd', e: 'shock', lookY: .4, tilt: -4 }], [-.02, { L: { w: (x) => (x < tk ? V.add(tg(tk), [lerp(.07, 0, ramp(x, 0, tk)), lerp(-.27, 0, ramp(x, 0, tk)), 0]) : tg(x)), s: 'fist', b: 1 }, tilt: -8, d: .2 }], [1.05, { e: 'relief', tilt: -2 }]], { ...SELAM, pegang: 'L', dekat: .5 })],
    benda: (t) => [...kail(uj(t), t)],
    gambar: [{ id: 'awal', a: 0, ukuran: 'ECU', dof: 4, titik: () => M, makro: 1, kam: cam([0, [M[0] + .36, M[1] + .14, 1.15], [M[0] + .26, M[1] + .03, -1], 34, -3], [1.6, [M[0] + .60, M[1] + .30, 1.9], [M[0] + .42, M[1] + .08, -1], 38, 2]) }] };
});
// ===================== 2. SEBELUM AMERIKA ADA -> MASIH BERENANG HARI INI =====================
babak('layar', 'belah', 'layar', () => {
  const kp = (t) => kapalLayar(t, [-.6 + (t - 1.5) * .55, -.1, -8.2], -.62); bunyi(2.32, 'derit', .7, 'benda', { a: (S) => S.kaki('hero'), bb: () => { const q = kp(2.32).titik([.55, 1.02, .25]); return q; }, tol: .06 });
  return { grup: () => ['pantai'], hiu: (t) => [hiu(t, { p: [1.5, -1.75, -2.6], h: -82, L: 3.3, v: .5, t0: 1.5, umur: 0, irama: .6, look: [.1, .8], senyum: .5, angguk: 5 })], akt: (t) => { const K = kp(t), a = K.titik([.55, 1.02, .25]), b = K.titik([3.0, 1.02, .1]); return [A('hero', t, [a[0], a[2], a[1]], [[-1, { h: 10, L: 'hip', R: 'topi', e: 'awe' }], [2.1, { L: 'show', R: 'pointLow', e: 'shock' }]], { narasi: 1, terbang: 1 }), A('pelaut', t, [b[0], b[2], b[1]], [[-1, { h: 30, L: 'high', R: 'pointUp', e: 'happy' }]], { figuran: true, terbang: 1 })]; },
    benda: (t) => kp(t).benda,
    gambar: [{ id: 'layar', a: W('before') - .05, masuk: 'larut', ukuran: 'XW', dof: 0, skala: 1, titik: () => [0, 0, -6], kam: cam([1.4, [2.2, .05, 8.2], [.1, .25, -6], 50, -2], [3.4, [1.0, .05, 6.6], [-.1, .10, -6], 50, 1]) }] };
});
babak('kini', 'belah', 'kini', () => {
  const kp = (t) => kapalRiset(t, [.9 - (t - 3.2) * .30, -.1, -9.4], -.70); for (const q of [3.95, 5.05]) bunyi(q, 'ekor', .7, 'ekor', {});
  return { grup: () => ['pantai', 'bongkahes'], hiu: (t) => [hiu(t, { p: [2.5, -1.35, -1.4], h: -84, L: 4.8, v: .62, t0: 3.2, irama: .45, f0: 1, look: [.2, kunci(t, [0, .2], [4.4, .7])], senyum: kunci(t, [0, .1], [4.5, .9]), lid: .18 })], akt: (t) => { const K = kp(t), a = K.titik([.9, 1.02, .55]), b = K.titik([3.7, 1.02, .2]); return [A('hero', t, [a[0], a[2], a[1]], [[-1, { h: 0, L: 'show', R: 'lambai', e: 'happy' }], [4.3, { L: 'high', R: 'high', e: 'laugh' }], [5.1, { L: 'heart', R: 'pointLow', e: 'awe' }]], { narasi: 1, terbang: 1 }), A('awak', t, [b[0], b[2], b[1]], [[-1, { h: 10, L: 'hip', R: 'topi', e: 'awe' }], [4.6, { L: 'cheek', R: 'cheek', e: 'shock' }]], { figuran: true, terbang: 1 })]; },
    benda: (t) => kp(t).benda, gambar: [{ id: 'kini', a: 3.24, masuk: 'larut', ukuran: 'W', dof: 0, titik: 'hiu', skala: 1, kam: cam([3.1, [1.5, -.02, 5.8], [.75, -.75, -4], 50, 2], [6.0, [-.55, .03, 5.0], [-.2, -.45, -4], 50, -1]) }] };
});
// ===================== 3. LUBANG DI LAUT BEKU, LALU TURUN =====================
babak('es', 'es', 'es', () => {
  const J = jalur([[3.5, 1.5], [1.72, .45]], 5.7, 7.05, 4); for (const j of [2, 3]) bunyi(5.7 + 1.35 * (j + 1) / 4, 'salju', .8, 'langkah', { who: 'hero', i: j }); const dn = [.62, .10, .82]; bunyi(6.42, 'bor', .7, 'tangan', { who: 'awak', s: 'R', ke: [-1.30, 1.22, .55], longgar: .12 });
  return { akt: (t) => [A('hero', t, 0, [[-1, { h: -120, L: 'hang', R: 'hang', e: 'happy', dir: 1 }], [7.05, { h: -35, dir: 0, L: 'pointLow', R: 'high', e: 'awe', tilt: -5 }]], { walk: J, narasi: 1 }), A('awak', t, [-1.75, .35], [[-1, { h: 60, L: 'hold', R: w(-1.30, 1.22, .55), e: 'strain' }], [7.0, { e: 'shock', tilt: -4 }]], { pegang: 'R', pakai: ['bor'] })],
    benda: (t) => { const a = t * 9; return G_('bor', [btg([-1.30, .02, .55], [-1.30, 1.42, .55], .05, HX('#c4cbd1')), btg([-1.30, 1.22, .55], [-1.30 + .16 * Math.cos(a) * .3, 1.22, .75], .045, HX('#e8852f'), 48), ...Array.from({ length: 7 }, (_, i) => btg([-1.30 + .10 * Math.cos(a + i), .12 + i * .10, .55 + .10 * Math.sin(a + i)], [-1.30 - .10 * Math.cos(a + i), .16 + i * .10, .55 - .10 * Math.sin(a + i)], .03, HX('#e8852f'), 48))]).map((o) => ({ ...o, hantu: 1 })); },
    gambar: [{ id: 'es', a: 5.86, masuk: 'whip', arah: 1, ukuran: 'XW', dof: 0, titik: () => [0, 0, 0], skala: 1, kam: cam([5.7, [5.5, 15.5, 18.5], [-.6, 0, -5.5], 48, 5], [7.35, [2.2, 7.4, 8.6], [.1, .2, -.3], 46, 0], [8.0, [.25, 3.9, 3.3], [0, .1, .15], 44, 3]) }] };
});
babak('bertemu', 'laut', 'gelap', () => {
  for (const q of [9.62]) bunyi(q, 'ekor', .7, 'ekor', {}); bunyi(8.10, 'mendarat', .8, 'benda', { a: (S) => S.kaki('hero'), bb: () => [-1.25, 0, -.35], tol: .05 });
  return { hiu: (t) => [hiu(t, { p: [lerp(1.5, .35, sm(ramp(t, 7.7, 9.6))), 2.35, lerp(-8.0, -3.5, ramp(t, 7.6, 10.6))], h: kunci(t, [0, 12], [8.2, 46, 2.2]), L: 5.6, belok: -.35, look: [.3, -.3], lid: .22, alis: .2, senyum: .15 })], cahaya: () => [[[-.4, 2.1, .2], 2.6, [.95, .80, .55], .9]],
    akt: (t) => [A('hero', t, [-1.25, -.35], [[-1, { h: 80, L: 'high', R: 'high', e: 'awe', jump: .5 }], [8.12, { jump: 0, d: .24, lurus: 1 }], [8.5, { h: 88, L: 'fwd', R: 'pointUp', e: 'shock' }], [9.2, { h: 60, L: 'show', R: 'cheek', e: 'awe', lookY: -.6 }], [10.2, { L: 'high', R: 'show', e: 'happy' }]], SELAM)],
    gambar: [{ id: 'muncul', a: W('lives') - .08, masuk: 'tembus', warna: [.010, .050, .085], ukuran: 'W', dof: 1, titik: 'hiu', kam: cam([7.8, [-1.3, .75, 4.6], [-.1, 2.0, -4], 47, 3], [9.5, [-.8, .95, 4.2], [.0, 1.95, -4], 46, 0]) },
      { id: 'raksasa', a: 9.36, masuk: 'luncur', d: .7, ukuran: 'MW', dof: 1, titik: 'hiu', kam: cam([9.2, [1.0, 1.35, 5.0], [.35, 1.90, -4.0], 45, -2], [11.2, [-1.9, 1.75, 4.4], [-.75, 1.95, -4], 46, 2]) }] };
});
// ===================== 4. SATU SENTIMETER SETAHUN =====================
babak('mistar', 'laut', 'laut', () => {
  const H = (t) => hiu(t, { p: [2.75, 1.45, -1.75], h: 90, L: 5.4, v: .015, amp: .25, irama: .25, t0: 11 }), tp = 11.36, Z = -1.12, u = (t) => sm(ramp(t, 10.8, tp)), P = (t) => [-.02 + .0 * t, lerp(1.05, 1.42, u(t)), Z], hL = (t) => V.add(P(t), [.27, -.005, .02]), hR = (t) => V.add(P(t), [-.27, -.005, .02]); bunyi(tp + .02, 'mistar', .8, 'benda', { a: (S) => S.nama('mistar'), bb: () => [-.02, 1.42, Z], tol: .03 }); bunyi(12.24, 'coret', .7, 'tangan', { who: 'hero', s: 'L', ke: [.115, 1.49, Z + .03], longgar: .08 });
  return { hiu: (t) => [H(t)], cahaya: () => [[[.3, 2.0, .2], 1.8, [1.15, .92, .60], .8]], akt: (t) => [A('hero', t, [.94, -.86], [[-1, { h: -35, L: { w: hL, s: 'fist', b: 1 }, R: 'hip', e: 'serious', lookY: .5, look: -.5 }], [11.95, { L: { w: (x) => [lerp(.27, .115, sm(ramp(x, 11.9, 12.2))), lerp(1.42, 1.49, sm(ramp(x, 11.9, 12.2))), Z + .03], s: 'one', b: 1 }, e: 'confused', headTilt: 6 }], [12.45, { e: 'shock', headTilt: -4 }]], { ...SELAM, pegang: 'LR', dekat: .4, pakai: ['mistar'] })],
    benda: (t) => { const p = P(t); return G_('mistar', [{ ...B('papan', { trs: [p, 0, [.70, .10, .016]] }, 'mistar', 4.5), nama: 'mistar', besar: .7 }]); },
    gambar: [{ id: 'mistar', a: W('one') - .22, masuk: 'larut', ukuran: 'CU', dof: 4, titik: () => [0, 1.4, Z], kam: cam([10.9, [.95, 1.68, 2.15], [.66, 1.42, -1.1], 43, 3], [13.1, [.74, 1.56, 1.75], [.66, 1.42, -1.1], 43, -1]) }] };
});
// ===================== 5. KALAH CEPAT DARI ORANG JALAN KAKI =====================
babak('balapan', 'laut', 'terang', () => {
  const J = jalur([[-1.9, .35], [1.95, .35]], 12.9, 14.95, 6); for (const j of [0, 2, 4]) bunyi(12.9 + 2.05 * (j + 1) / 6, 'pasir', .75, 'langkah', { who: 'hero', i: j });
  return { hiu: (t) => [hiu(t, { p: [-.75, 2.35, -2.3], h: 90, L: 4.7, v: .34, t0: 13, irama: .5, look: [kunci(t, [0, 0], [13.9, .8]), -.5], alis: kunci(t, [0, 0], [14.1, .5]), lid: .25, senyum: kunci(t, [0, .3], [14.1, -.4]) })], akt: (t) => [A('hero', t, 0, [[-1, { h: 90, dir: 1, L: 'hang', R: 'hang', e: 'happy' }], [13.9, { h: 62, e: 'smug' }], [14.42, { L: 'lambai', e: 'laugh' }], [14.96, { h: 20, dir: 0, L: 'show', R: 'hip', e: 'smug' }]], { ...SELAM, walk: J })],
    gambar: [{ id: 'balapan', a: 13.03, masuk: 'whip', arah: 1, ukuran: 'W', dof: 1, titik: 'hiu', kam: cam([12.9, [-1.5, 1.45, 6.6], [-.45, 1.85, -1.6], 46, -2], [15.1, [1.35, 1.7, 6.2], [.95, 1.85, -1.6], 45, 1]) }] };
});
// ===================== 6. HAMPIR BUTA =====================
babak('buta', 'laut', 'gelap', () => {
  const H = (t) => hiu(t, { p: [0, 1.36, -1.45], h: 90, L: 5.2, v: .02, amp: .5, irama: .35, t0: 15, buram: .95, lid: kunci(t, [0, .30], [15.9, .12], [16.25, .34]), alis: -.35, look: [.05 * Math.sin(t * 2), .05], senyum: -.1 }), M = mata(H(15.4), -1).p, tg = (t) => [M[0] + .42 + .13 * Math.sin((t - 15) * 9), M[1] + .08, M[2] + .26]; bunyi(15.98, 'denyut', .8, 'benda', { a: (S) => S.hiu(0).mata[1].p, bb: () => mata(H(15.98), -1).p, tol: .03 });
  return { hiu: (t) => [H(t)], cahaya: () => [[[M[0] + .5, M[1] + .7, .1], 1.3, [1.1, 1.0, .80], .95]], akt: (t) => [A('hero', t, [2.0, -.22], [[-1, { h: -30, L: { w: tg, s: 'palm', b: 1 }, R: 'fwd', e: 'confused' }], [15.8, { e: 'worry', headTilt: -5 }]], { ...SELAM, pegang: 'L', dekat: .5 })], benda: (t) => kopepoda(H(t), -1, t),
    gambar: [{ id: 'buta', a: 15.04, masuk: 'potong', ukuran: 'ECU', dof: 5, makro: 1, titik: () => M, kam: cam([14.9, [M[0] + .30, M[1] + .13, -.12], [M[0] + .08, M[1] + .02, -1.2], 39, 4], [16.7, [M[0] + .20, M[1] + .05, -.28], [M[0] + .05, M[1] + .01, -1.2], 38, -1]) }] };
});
// ===================== 7. LEBIH LAMA DARI SEMUA YANG BERTULANG PUNGGUNG =====================
babak('paus', 'laut', 'terang', () => {
  for (const q of [17.62, 19.05]) bunyi(q, 'ekor', .8, 'ekor', {}); bunyi(18.62, 'tulang', .8, 'tangan', { who: 'hero', s: 'R', ke: [30.70, 1.33, -2.0], longgar: .12 });
  return { grup: () => ['paus'], hiu: (t) => [hiu(t, { p: [29.4, 4.15, -3.0], h: 90, L: 5.4, v: .95, t0: 16.6, irama: .5, look: [.1, -.7], lid: .2, senyum: kunci(t, [0, .1], [18.2, .9]) })], akt: (t) => [A('hero', t, [30.15, -1.15], [[-1, { h: 60, L: 'chin', R: 'hip', e: 'worry', lookY: .4 }], [17.4, { h: 40, L: 'show', R: 'show', e: 'awe', lookY: -.8 }], [18.40, { h: 70, R: { w: [30.70, 1.33, -2.0], s: 'palm', b: -1 }, L: 'high', e: 'happy' }], [19.3, { L: 'lambai', e: 'laugh' }]], { ...SELAM, pegang: '' })],
    gambar: [{ id: 'paus', a: 16.66, masuk: 'larut', ukuran: 'XW', dof: 1, titik: 'hiu', skala: 1, kam: cam([16.5, [30.4, .75, 1.9], [30.9, 2.3, -3], 50, -3], [18.4, [28.3, 2.1, 4.0], [31.6, 2.75, -3], 49, 0], [20.5, [26.6, 3.3, 4.6], [33.2, 2.65, -3], 48, 1]) }] };
});
// ===================== 8. LABORATORIUM 2016: LENSA DIUKUR =====================
const PV = [.35, 1.321], ZJ = -2.42, sudut = (v) => Math.PI * (1.12 - 1.24 * (v - 200) / 400), ujungJ = (v, r = .50) => [PV[0] + Math.cos(sudut(v)) * r, PV[1] + Math.sin(sudut(v)) * r, ZJ];
const jarum = (v) => { const a = sudut(v), c = [PV[0] + Math.cos(a) * .23, PV[1] + Math.sin(a) * .23, ZJ], e = ujungJ(v); return G_('jarum', [{ ...B('box', { trs: [c, 0, [.56, .034, .018], 0, a] }, HX('#c3161b'), 48) }, B('cyl', { trs: [[PV[0], PV[1], ZJ], 0, [.12, .03, .12], Math.PI / 2] }, HX('#23303a'), 48), { ...B('sph', { trs: [e, 0, [.055, .055, .03]] }, HX('#ffd23c'), 48), nama: 'jarum', besar: .45 }]); };
const cawan = (p) => G_('cawan', [B('cyl', { trs: [[p[0], p[1] + .008, p[2]], 0, [.30, .016, .30]] }, HX('#d9e9ee'), 48.5), ...Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return B('box', { trs: [[p[0] + Math.cos(a) * .148, p[1] + .025, p[2] + Math.sin(a) * .148], -a, [.010, .034, .048]] }, HX('#eaf6fa'), 48.5); }), { ...B('papan', { trs: [[p[0] + .02, p[1] + .052, p[2] + .245], 0, [.24, .085, .014], -.35] }, 'cawan', 4.5) }]);
const lensa = (p, d, pendar) => ({ ...B('sph', { trs: [p, 0, [d, d * .86, d]] }, [.9, pendar, .4], 39), nama: 'lensa', besar: d, grp: 'lensa' });
babak('lab', 'lab', 'lab', () => {
  const D = [.10, .92, .16], t1 = 22.52, LP = (t) => { const a = sm(ramp(t, 21.45, t1)); return [lerp(.34, D[0], a), lerp(1.18, 1.0, a), lerp(.02, D[2], a)]; }, lepas = 22.80, pj = (t) => { const p = LP(Math.min(t, lepas)), n = sm(ramp(t, lepas, lepas + .3)); return [p[0], p[1] + .05 + n * .22, p[2]]; }, tgn = (t) => { const p = pj(t); return [p[0] + .10, p[1] + .25, p[2] - .02]; };
  const J = jalur([[1.9, 2.0], [.98, 1.02]], 20.0, 21.05, 3); bunyi(t1 + .02, 'ting', 1, 'benda', { a: (S) => S.nama('lensa'), bb: () => [D[0], 1.0, D[2]], tol: .03 });
  return { grup: () => ['alat', 'dial'], akt: (t) => [A('dokter', t, [.70, -.80], [[-1, { h: -14, L: { w: tgn, s: 'fist', b: 1 }, R: 'hold', e: 'serious', lookY: .8 }], [t1 + .1, { e: 'awe', headTilt: 5 }]], { tutup: .92, jarakTutup: 1.25, pegang: 'L', pakai: ['pinset', 'lensa'], dekat: .95 }), A('ilmuwan', t, [-1.42, -.92], [[-1, { h: 30, R: w(-.98, 1.14, .02), L: 'hip', e: 'serious', lookY: .8 }], [21.2, { e: 'awe', headTilt: 8 }]], { tutup: .92, jarakTutup: 1.4, pakai: ['alat'] }), A('hero', t, 0, [[-1, { h: -120, L: 'hang', R: 'hang', e: 'awe', dir: 1 }], [21.05, { h: -62, dir: 0, L: 'show', R: 'chin', e: 'awe', lookY: .5 }], [22.5, { L: 'cheek', R: 'cheek' }]], { walk: J, narasi: 1 })],
    benda: (t) => { const p = pj(t); return [...G_('alas', [B('bulat', { trs: [[D[0], .926, D[2] + .02], 0, [.62, .012, .46]] }, HX('#1d3a50'), 27)]), ...cawan([D[0], .934, D[2]]), lensa(LP(t), .115, sm(ramp(t, t1, 23.1))), ...G_('pinset', [-1, 1].map((s) => ({ ...btg([p[0] + s * (t > lepas ? .064 : .052), p[1] - .045, p[2]], [p[0] + .10 + s * .012, p[1] + .25, p[2] - .02], .013, HX('#77848e')), hantu: 1 }))), ...jarum(200)]; },
    gambar: [{ id: 'lab', a: 20.34, masuk: 'whip', arah: -1, ukuran: 'W', dof: 1, titik: () => [0, 1.3, 0], kam: cam([20.2, [-1.1, 1.75, 4.45], [.40, 1.45, -1], 47, -2], [21.8, [-.45, 1.62, 4.2], [.56, 1.42, -1], 47, 0]) },
      { id: 'cawan', a: W('scientists') - .04, masuk: 'luncur', d: .55, ukuran: 'ECU', dof: 6, makro: 1, titik: () => [D[0], 1.02, D[2]], kam: cam([21.5, [.34, 1.40, 1.02], [.16, 1.12, .12], 33, 3], [23.2, [.14, 1.24, .74], [.11, 1.045, .15], 31, -2]) }] };
});
babak('cincin', 'lensa', 'lensa', () => {
  const t0 = 23.06, tw = 23.68; bunyi(tw, 'gema', 1, 'tangan', { who: 'hero', s: 'R', ke: [.42, 1.36, -2.72], longgar: .12 });
  return { cahaya: (t) => [[[0, 3.5, -2.8], 3.2, [2.0, 1.3, .55], .4 + 1.0 * sm(ramp(t, tw, tw + .5))]], akt: (t) => [A('hero', t, [-.10, -2.55], [[-1, { h: 165, L: 'high', R: 'high', e: 'awe' }], [23.40, { h: 60, R: { w: [.42, 1.36, -2.72], s: 'palm', b: -1 }, L: 'show', e: 'awe', d: .26 }], [tw + .25, { h: 10, L: 'high', R: 'high', e: 'happy' }]], { narasi: 1 })],
    benda: (t) => [{ ...B('cyl', { trs: [[0, 3.55, -4.0], 0, [7, .9, 7], Math.PI / 2] }, [t < tw ? -.2 : 1.25 * Math.pow(ramp(t, tw, 24.9), .8), t < tw ? .25 : .25 + .75 * sm(ramp(t, tw, tw + .3)), 0], 39.5), nama: 'lensa', besar: 7, grp: 'lensa', hantu: 1 }],
    gambar: [{ id: 'cincin', a: t0, masuk: 'tembus', warna: [.95, .66, .26], ukuran: 'XW', dof: 0, makro: 1, skala: 1, titik: () => [0, 3, -4], kam: cam([22.9, [.5, 1.2, 4.6], [0, 2.9, -4], 50, 4], [25.0, [-.5, 1.7, 7.0], [0, 2.75, -4], 51, -1]) }] };
});
babak('terbesar', 'laut', 'terang', () => {
  const J = jalur([[-2.75, -.55], [2.0, -.55]], 24.75, 26.75, 7), Hn = (t) => { const b = gait(t, J).body; return [b[0] + .34, 1.02, -.42]; }; for (const j of [3]) bunyi(24.75 + 2 * (j + 1) / 7, 'pasir', .6, 'langkah', { who: 'hero', i: j }); bunyi(26.05, 'pita', .8, 'tangan', { who: 'hero', s: 'R', ke: Hn, longgar: .16 });
  return { hiu: (t) => [hiu(t, { p: [.45, 2.55, -2.3], h: 90, L: 5.7, v: .12, t0: 25, irama: .4, lid: .2, look: [0, -.6], umur: 1 })], akt: (t) => [A('hero', t, 0, [[-1, { h: 90, dir: 1, R: { w: Hn, s: 'fist', b: -1 }, L: 'hang', e: 'happy' }], [26.0, { h: 70, e: 'awe' }], [26.75, { dir: 0, h: 20, L: 'high', e: 'shock' }]], { ...SELAM, walk: J, pegang: 'R', pakai: ['pita'] })],
    benda: (t) => { const h = Hn(t), a = [-3.05, 1.02, -.42]; return G_('pita', [btg([-3.1, 0, -.42], [-3.1, 1.12, -.42], .09, HX('#6a4a34'), 14), B('box', { trs: [[(a[0] + h[0]) / 2, 1.02, -.42], 0, [Math.max(.1, h[0] - a[0]), .055, .015]] }, HX('#ffd23c'), 48), B('bulat', { trs: [[h[0] + .03, 1.02, -.42], 0, [.15, .15, .08]] }, HX('#c3262b'), 48)]); },
    gambar: [{ id: 'terbesar', a: 24.84, masuk: 'whip', arah: 1, ukuran: 'W', dof: 0, titik: 'hiu', kam: cam([24.7, [-3.4, 4.4, 5.2], [-.7, 1.9, -1.8], 49, 4], [27.0, [2.7, 3.2, 6.4], [.65, 1.95, -1.8], 49, -1]) }] };
});
babak('umur', 'lab', 'labgelap', () => {
  const v = (t) => { if (t < 29.6) return t < 27.40 ? 200 : 200 + 190 * M.spring((t - 27.40) * ramp(t, 27.3, 27.6), .95, 3.8); if (t < 31.45) return lerp(390, 272, sm(ramp(t, 29.9, 30.5))); return lerp(272, 512, sm(ramp(t, 31.62, 32.36))) + 5 * Math.sin((t - 32.3) * 30) * Math.exp(-(t - 32.3) * 5) * (t > 32.3 ? 1 : 0); };
  const D1 = (t) => V.add(ujungJ(v(t)), [-.03, .02, .06]), H1 = (t) => V.add(ujungJ(v(t)), [.02, .03, .06]); bunyi(28.22, 'detak', 1, 'benda', { a: (S) => S.nama('jarum'), bb: () => ujungJ(390), tol: .10 }); bunyi(29.92, 'klik', .7, 'tangan', { who: 'dokter', s: 'R', ke: D1, longgar: .16 }); bunyi(30.52, 'detak', .9, 'benda', { a: (S) => S.nama('jarum'), bb: () => ujungJ(272), tol: .04 }); bunyi(31.64, 'klik', .7, 'tangan', { who: 'hero', s: 'L', ke: H1, longgar: .18 }); bunyi(32.38, 'lonceng', 1, 'benda', { a: (S) => S.nama('jarum'), bb: () => ujungJ(512), tol: .06 });
  return { grup: () => ['alat', 'dial'], akt: (t) => [
    A('dokter', t, [-.72, -1.60], [[-1, { h: 60, L: 'chin', R: 'fwd', e: 'serious', lookY: -.3 }], [28.25, { h: 30, L: 'cheek', R: 'cheek', e: 'shock' }], [29.35, { h: 70, e: 'serious', L: 'hip', R: 'fwd' }], [29.75, { R: { w: D1, s: 'fist', b: -1 }, e: 'strain', d: .18 }], [30.6, { e: 'smug' }], [31.62, { R: 'high', L: 'high', e: 'shock', d: .16 }]], { tutup: .92, jarakTutup: 1.6, pakai: ['jarum'], pegang: t > 29.7 && t < 31.6 ? 'R' : '', dekat: .3 }),
    A('hero', t, [1.40, -1.30], [[-1, { h: -55, L: 'show', R: 'hip', e: 'awe' }], [28.25, { h: -20, L: 'high', R: 'high', e: 'shock' }], [29.4, { h: -60, L: 'chin', R: 'hip', e: 'confused' }], [31.30, { L: { w: H1, s: 'fist', b: 1 }, h: -50, e: 'serious', d: .20 }], [31.64, { e: 'strain', tilt: -7 }], [32.42, { e: 'laugh', tilt: 0 }], [32.95, { L: 'show', R: 'high', e: 'awe', h: -15 }]], { narasi: 1, tutup: .92, jarakTutup: 1.6, pakai: ['jarum'], pegang: t > 31.3 && t < 32.9 ? 'L' : '', dekat: .3 }),
    A('ilmuwan', t, [-1.95, .62], [[-1, { h: 140, L: 'hip', R: 'chin', e: 'serious' }], [28.3, { h: 120, L: 'high', R: 'cheek', e: 'shock' }], [32.45, { L: 'cheek', R: 'cheek' }]], { figuran: true })],
    benda: (t) => [...jarum(v(t)), ...cawan([.10, .92, .16]), lensa([.10, 1.0, .16], .115, .6)],
    gambar: [{ id: 'jarum', a: 26.92, masuk: 'larut', ukuran: 'MW', dof: 2, titik: () => [PV[0], 1.6, -2.4], kam: cam([26.8, [.05, 1.62, 4.35], [.32, 1.42, -2.4], 46, 2], [29.4, [.36, 1.68, 3.45], [.35, 1.45, -2.4], 45, -1]) },
      { id: 'muda', a: 29.24, masuk: 'luncur', d: .6, ukuran: 'CU', dof: 4, titik: () => ujungJ(272), kam: cam([29.1, [.18, 1.72, .28], [-.16, 1.52, -2.3], 41, -3], [31.5, [.42, 1.66, .20], [-.08, 1.52, -2.3], 40, 0]) },
      { id: 'tua', a: 31.36, masuk: 'luncur', d: .55, ukuran: 'M', dof: 3, titik: () => ujungJ(512), kam: cam([31.2, [.70, 1.66, .20], [.90, 1.52, -2.3], 43, 3], [32.5, [.72, 1.60, .75], [1.02, 1.54, -2.3], 44, -2], [34.1, [.42, 1.70, 1.35], [.52, 1.55, -2.3], 44, 0]) }] };
});
// ===================== 9. KERAJAAN BANGKIT DAN RUNTUH, HIU TETAP BERENANG =====================
babak('zaman', 'belah', berputar('abad', 'abad', 'abadsenja', 34.0, 3, 1.55), () => {
  const DR = .80, X = [-1.95, 0, 1.95], N = [3, 4, 3], Zp = [-8.6, -9.4, -8.6], T0 = 34.12, UR = []; { const m = Math.max(...N); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) if (i < N[k]) UR.push([k, i]); } const jt = (n) => T0 + .30 + n * .285, tr = 37.48, GR = 8, jatuh = (y) => (2 + Math.sqrt(4 + 4 * GR * (y + .2))) / (2 * GR), TD = .22;
  const pos = (n, t) => { const [k, i] = UR[n], y = .92 + DR * (i + .5), a = jt(n); if (t < a - .26) return null; if (t < a) { const u = ramp(t, a - .26, a); return { p: [X[k], y + 2.3 * (1 - u * u), Zp[k]], r: 0 }; } const at = N[k] - 1 - i, D = at === 0 ? [[-6.6, -1.8], [.3, 6.8], [6.6, -1.8]][k] : at === 1 && k !== 1 ? [[.15, 7.6], 0, [-.15, 7.6]][k] : null, u = t - tr - (at === 0 ? 0 : TD); if (!D || u <= 0) return { p: [X[k], y, Zp[k]], r: 0 }; let q = [X[k] + D[0] * u, y + 2 * u - GR * u * u, Zp[k] + D[1] * u]; if (q[1] < -.2) { const ua = jatuh(y), w_ = u - ua; q = [X[k] + D[0] * (ua + .22 * (1 - Math.exp(-w_ * 5))), -.2 - 1.1 * (1 - Math.exp(-w_ * 2.4)), Zp[k] + D[1] * (ua + .22 * (1 - Math.exp(-w_ * 5)))]; } return { p: q, r: (D[0] > 0 ? -1.4 : 1.4) * Math.max(0, u - .26) * (k === 1 ? .3 : 1), rx: 1.5 * Math.max(0, u - .26) }; };
  const benda = (t) => { const o = []; UR.forEach(([k, i], n) => { const q = pos(n, t); if (!q) return; const top = i === N[k] - 1, M4 = mat.trs(q.p, 0, 1, q.rx || 0, q.r), L = [{ ...B('cyl', mat.mul(M4, mat.trs([0, 0, 0], 0, [1.36, DR, 1.36])), HX(i % 2 ? '#a9a294' : '#b8b0a0'), 33), nama: 'balok' + n, besar: 1.4 }]; if (!top) L.push(B('cyl', mat.mul(M4, mat.trs([0, DR / 2 - .05, 0], 0, [1.46, .10, 1.46])), HX('#8f8878'), 33)); else { for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; L.push(B('box', mat.mul(M4, mat.trs([Math.cos(a) * .58, DR / 2 + .13, Math.sin(a) * .58], -a, [.18, .26, .26])), HX('#b8b0a0'), 33)); } L.push(B('cyl', mat.mul(M4, mat.trs([0, DR / 2 + .55, 0], 0, [.05, 1.1, .05])), HX('#6a4424'), 14)); L.push({ ...B('box', mat.mul(M4, mat.trs([.32, DR / 2 + .92, 0], .15 * Math.sin(t * 6 + k), [.60, .30, .02])), HX(['#2a5da8', '#c3262b', '#d8a83c'][k]), 27), hantu: 1 }); } if (i === 1) L.push(B('box', mat.mul(M4, mat.trs([0, 0, .672], 0, [.24, .44, .05])), HX('#23201d'), 3)); o.push(...G_('balok' + n, L)); });
    o.push(...G_('tembok', t > T0 + .1 ? [-1, 1].map((s) => { const y = lerp(3.2, .92 + .32, Math.pow(ramp(t, T0 + .1, T0 + .42), 2)); return B('box', { trs: [[s * .975, y, -8.35], s * .12, [.50, .64, .30]] }, HX('#a9a294'), 33); }) : [])); return o; };
  for (const n of [1, 4, 7]) { const [k, i] = UR[n]; bunyi(jt(n) + .01, 'batu', .75, 'benda', { a: (S) => S.nama('balok' + n), bb: () => [X[k], .92 + DR * (i + .5), Zp[k]], tol: .05 }); } bunyi(tr + .02, 'retak', 1, 'benda', { a: (S) => S.nama('balok9'), bb: () => [0, .92 + DR * 3.5, -9.4], tol: .25 }); const idx = UR.findIndex(([k, i]) => k === 0 && i === 1), idy = UR.findIndex(([k, i]) => k === 1 && i === 3); for (const [n, D, i] of [[idx, TD, 1], [idy, 0, 3]]) { const y = .92 + DR * (i + .5), ts = tr + D + jatuh(y); bunyi(ts, 'cebur', .9, 'benda', { a: (S) => S.nama('balok' + n), bb: () => pos(n, ts).p, tol: .12 }); }
  const sr = [[0, 1, .15, 7.6, TD], [2, 1, -.15, 7.6, TD], [1, 3, .3, 6.8, 0]].map(([k, i, a, b, d]) => { const y = .92 + DR * (i + .5), ua = jatuh(y); return [[X[k] + a * ua, .1, Zp[k] + b * ua], tr + d + ua, 22, [.80, .92, .96], 1]; });
  return { grup: () => ['pantai', 'pulau'], serpih: sr, hiu: (t) => [hiu(t, { p: [-1.25, -1.65, 1.0], h: 90, L: 4.1, v: .66, t0: 33.9, umur: .15, irama: .55, look: [.1, kunci(t, [0, .8], [36.5, .3])], senyum: .6, lid: .18, angguk: 2 })], akt: (t) => [A('hero', t, [3.12, -7.5, .90], [[-1, { h: -40, L: 'pointUp', R: 'hip', e: 'happy' }], [35.2, { L: 'high', R: 'high', e: 'laugh' }], [36.4, { L: 'show', R: 'hip', e: 'awe', h: -20 }], [tr + .02, { L: 'cheek', R: 'cheek', e: 'shock', h: 0 }]], { narasi: 1 }), A('pelaut', t, [-3.12, -7.3, .90], [[-1, { h: 40, L: 'fwd', R: 'pointUp', e: 'strain' }], [35.6, { L: 'high', R: 'lambai', e: 'happy' }], [tr, { L: 'cheek', R: 'cheek', e: 'shock' }]], { figuran: true })], benda,
    gambar: [{ id: 'zaman', a: 33.88, masuk: 'whip', arah: -1, ukuran: 'XW', dof: 0, titik: () => [0, 0, -6], skala: 1, kam: cam([33.7, [-1.3, .02, 9.4], [-.35, -.45, -6], 51, 2], [36.5, [.25, .05, 8.3], [0, -.15, -6], 51, -1]) },
      { id: 'runtuh', a: W('when') + .08, masuk: 'luncur', d: .7, ukuran: 'W', dof: 0, titik: () => [0, 1, -8], skala: 1, kam: cam([36.2, [1.4, .13, 4.4], [.05, 1.35, -8.8], 49, -2], [38.8, [.7, .10, 6.3], [.0, .75, -8.8], 51, 2]) }] };
});
// ===================== 10. BELUM DEWASA SEBELUM 150 TAHUN =====================
const pup = (t, o) => hiu(t, { L: 1.2, bayi: 1, umur: 0, irama: .9, id: 'anak', f0: 2, amp: .9, ...o });
babak('karam', 'laut', 'hijau', () => {
  const lompat = (t) => .13 * sm(ramp(t, 40.05, 40.25)) * (1 - sm(ramp(t, 40.5, 40.8))), yp = 1.16, PJ = 42.12, bv = (t) => t < 40.95 ? null : 1, px = (t) => lerp(-33.4, -31.55, sm(ramp(t, 40.95, PJ))) - .16 * Math.sin(Math.PI * ramp(t, PJ, PJ + .4)), nx = (t) => px(t) + .36;
  const Hn = (t) => [-35.42, yp + .36 + .055 + lompat(t), -1.98], Pl = [nx(PJ) + .055, 1.33, -1.42]; bunyi(39.36, 'tepuk', .8, 'tangan', { who: 'hero', s: 'L', ke: Hn, longgar: .10 }); bunyi(40.27, 'desis', .6, 'ekor', {}); bunyi(PJ + .01, 'boing', 1, 'benda', { a: (S) => S.H('hero', 'L'), bb: () => Pl, tol: .16 });
  return { grup: () => ['karam', 'gerbang'], cahaya: (t) => (t < 40.98 ? [[[-35.0, 2.2, -1.0], 1.9, [1.5, 1.3, .9], .9]] : [[[-31.4, 2.3, -.5], 2.0, [1.5, 1.3, .9], .9]]), hiu: (t) => [!bv(t) ? pup(t, { p: [-35.42, yp + lompat(t), -2.05], h: 90, angguk: 88, look: [.3, kunci(t, [0, .6], [39.5, .1])], senyum: kunci(t, [0, .8], [39.62, -.7], [40.05, .5], [40.55, -.9]), alis: kunci(t, [0, 0], [39.62, -.7], [40.05, .3], [40.55, -.9]), lid: .06 }) : pup(t, { p: [px(t), 1.33, -1.50], h: 90, angguk: kunci(t, [0, 0], [42.5, -20, .5]), look: [.3, kunci(t, [0, .3], [42.3, .9], [42.85, -.6])], senyum: kunci(t, [0, .9], [42.25, -.9]), alis: kunci(t, [0, .3], [42.25, -.9]), lid: kunci(t, [0, .04], [42.7, .28]) })],
    akt: (t) => [t < 40.95 ? A('hero', t, [-34.52, -1.86], [[-1, { h: -40, L: 'high', R: 'hip', e: 'happy' }], [39.12, { L: { w: Hn, s: 'palm', b: 1 }, e: 'serious', d: .24 }], [39.75, { headTilt: -8, e: 'worry' }], [40.0, { headTilt: 8 }], [40.25, { headTilt: -8, e: 'serious' }], [40.55, { headTilt: 6, L: 'shrug', R: 'shrug', e: 'sad' }]], { ...SELAM, pegang: 'L', dekat: .25 }) : A('hero', t, [-30.42, -1.30], [[-1, { h: -40, L: 'hip', R: 'hip', e: 'stern' }], [41.6, { L: { w: Pl, s: 'palm', b: 1 }, e: 'stern', d: .24 }], [42.35, { R: 'pointUp', e: 'serious' }], [42.85, { e: 'worry', headTilt: 6 }]], { ...SELAM, dekat: .25, pegang: 'L' })],
    gambar: [{ id: 'ukur', a: W('greenland', 2) - .06, masuk: 'larut', ukuran: 'M', dof: 3, titik: 'hiu', kam: cam([38.4, [-34.7, 1.35, 3.0], [-35.25, 1.66, -2.2], 45, 3], [41.1, [-35.5, 1.65, 2.4], [-35.22, 1.60, -2.2], 45, -1]) },
      { id: 'gerbang', a: 40.98, masuk: 'whip', arah: 1, ukuran: 'W', dof: 2, titik: 'hiu', kam: cam([40.8, [-31.5, 1.05, 4.3], [-31.0, 1.92, -2.2], 46, -3], [43.4, [-30.9, 1.45, 3.3], [-30.98, 1.80, -2.2], 45, 1]) }] };
});
babak('tunggu', 'laut', berputar('waktu', 'hijau', 'senyap', 43.4, 4, .70), () => {
  const X = -39.3, jg = (t) => clamp(.16 * ramp(t, 43.55, 44.1) + .34 * sm(ramp(t, 44.0, 44.9)) + .50 * sm(ramp(t, 45.0, 45.75))), tb = (t) => sm(ramp(t, 43.6, 45.9)), J = [43.98, 44.32]; bunyi(45.12, 'tumbuh', .7, 'tangan', { who: 'hero', s: 'R', ke: [X + .02, .78, -.36], longgar: .14 }); bunyi(46.08, 'desah', .7, 'wajah', { who: 'hero', e: 'cur' });
  const rumput = (x, z, h, t, s) => { const o = []; let p = [x, 0, z]; for (let i = 0; i < 7; i++) { const q = [x + .16 * Math.sin(i * .7 + t * 1.3 + s) * i / 7 * h, h * (i + 1) / 7, z + .05 * Math.cos(i + s)]; o.push({ ...btg(p, q, .055 - .005 * i, HX(i % 2 ? '#7a8f3a' : '#93a548'), 27), hantu: 1 }); if (i > 1) o.push({ ...B('bulat', { trs: [[q[0] + (i % 2 ? .06 : -.06), q[1], q[2]], 0, [.15, .035, .02], 0, i % 2 ? .6 : -.6] }, HX('#93a548'), 27), hantu: 1 }); p = q; } return G_('rumput' + s, o); };
  return { grup: () => ['karam'], hiu: (t) => [pup(t, { L: 1.2 + .10 * tb(t), p: [X + 1.12, 1.55, -1.55], h: -80, look: [.1, kunci(t, [0, .5], [44.6, -.3])], senyum: kunci(t, [0, .5], [44.5, -.2]), alis: kunci(t, [0, 0], [44.4, -.6]), lid: kunci(t, [0, .06], [44.3, .42], [45.4, .60]), irama: .6 })],
    akt: (t) => [A('hero', t, [X, -.55], [[-1, { h: 10, L: 'hip', R: 'fwd', e: 'happy' }], [43.8, { e: 'confused', R: 'chin', headTilt: 5 }], [44.5, { e: 'tired', L: 'hip', R: 'hang', headTilt: -5 }], [45.0, { R: { w: [X + .02, .78, -.36], s: 'fist', b: -1 }, e: 'shock', lookY: .8 }], [45.75, { e: 'tired', headTilt: 8, lookY: 0, L: 'shrug' }], [46.05, { e: 'sad', headTilt: 10 }]], { ...SELAM, janggut: jg(t) })],
    benda: (t) => [...rumput(X - .78, -1.05, .25 + 1.9 * tb(t), t, 1), ...rumput(X - 1.05, -1.6, .2 + 2.5 * tb(t), t, 2), ...rumput(X + .62, .05, .12 + .75 * tb(t), t, 3), ...rumput(X + 1.5, -2.2, .3 + 2.6 * tb(t), t, 4)],
    gambar: [{ id: 'tunggu', a: W('imagine') - .05, masuk: 'larut', ukuran: 'MW', dof: 2, titik: 'hero', kam: cam([43.1, [X + 1.25, 1.55, 4.0], [X + .25, 1.38, -.8], 44, 2], [45.1, [X + .75, 1.40, 3.5], [X + .22, 1.34, -.8], 43, 0]) },
      { id: 'jenggot', a: 44.98, masuk: 'luncur', d: .7, ukuran: 'CU', dof: 4, titik: 'hero', kam: cam([44.8, [X - .30, 1.55, 1.75], [X + .04, 1.22, -.6], 42, -3], [46.9, [X - .05, 1.45, 1.95], [X + .10, 1.18, -.6], 43, 1]) }] };
});
// ===================== 11. RAHASIANYA: HIDUP SANGAT PELAN =====================
babak('rahasia', 'laut', 'senyap', () => {
  const H = (t) => hiu(t, { p: [0, 2.25, -2.1], h: 90, L: 5.6, v: .10, t0: 46.6, irama: .22, amp: .9, umur: 1, buram: .45, lid: kunci(t, [0, .80], [46.95, .16, .9], [48.9, .42, .8]), look: [kunci(t, [0, .1], [47.7, -.35, .8]), -.1], senyum: .55, alis: -.1 }), M = mata(H(47), -1).p, tg = (t) => kulit(H(t), .42, 232, 1.06); bunyi(46.98, 'denyut', .7, 'benda', { a: (S) => S.hiu(0).mata[1].p, bb: () => mata(H(46.98), -1).p, tol: .03 }); bunyi(49.24, 'usap', .7, 'tangan', { who: 'hero', s: 'L', ke: tg, longgar: .14 });
  return { hiu: (t) => [H(t)], cahaya: () => [[[M[0] + .2, M[1] + .6, -.6], 1.5, [.95, .95, 1.10], .7]], akt: (t) => [A('hero', t, [.02, -1.16], [[-1, { h: 70, L: 'hang', R: 'hang', e: 'awe' }], [48.96, { h: 60, R: { w: tg, s: 'palm', b: 1 }, e: 'smile' }], [48.98, { h: -30, L: { w: tg, s: 'palm', b: 1 }, R: 'heart', e: 'relief', headTilt: 5 }]], { ...SELAM })], benda: (t) => kopepoda(H(t), -1, t),
    gambar: [{ id: 'rahasia', a: 46.62, masuk: 'larut', ukuran: 'ECU', dof: 4, makro: 1, titik: () => M, kam: cam([46.4, [M[0] + .16, M[1] + .06, -.80], [M[0] + .03, M[1] + .01, -1.75], 40, -2], [47.75, [M[0] + .22, M[1] + .05, -.35], [M[0] + .04, M[1] - .01, -1.9], 41, 0], [50.1, [-1.3, 1.95, 4.4], [-.35, 2.02, -1.9], 47, 2]) }] };
});
babak('dingin', 'laut', 'gelap', () => {
  bunyi(50.42, 'gigil', .8, 'wajah', { who: 'hero', e: 'by' }); bunyi(50.9, 'ekor', .7, 'ekor', {}); bunyi(51.36, 'peluk', .6, 'tangan', { who: 'hero', s: 'R', ke: (t) => [-.86, 1.05, .35], longgar: .30 });
  return { hiu: (t) => [hiu(t, { p: [.9, 2.45, -3.3], h: 142, L: 5.6, v: .75, t0: 49.9, belok: .25, irama: .42, umur: 1, lid: .25, senyum: .4 })], cahaya: () => [[[-.6, 2.0, 1.4], 2.1, [.80, .90, 1.05], .8]], akt: (t) => [A('hero', t, [-.72, .15], [[-1, { h: 30, L: 'hug', R: 'hug', e: 'worry', lookY: 0 }], [50.3, { e: 'strain', headTilt: 4 }], [51.1, { h: 88, e: 'awe', headTilt: -4, lookY: -.4 }], [51.75, { R: 'lambai', e: 'smile' }]], { ...SELAM, gemetar: t < 51.6 ? 1 : 0 })],
    gambar: [{ id: 'dingin', a: 49.93, masuk: 'larut', ukuran: 'MW', dof: 1, titik: 'hero', kam: cam([49.7, [-1.35, 1.55, 4.0], [-.10, 1.75, -1.4], 45, 2], [52.2, [-1.05, 1.75, 4.6], [.05, 1.85, -1.4], 46, -1]) }] };
});
// ===================== 12. BANNER DI ANTARA DUA TIANG =====================
babak('banner', 'laut', 'terang', () => {
  const tk = 52.50, Yb = 3.98, f = (t) => (u, q) => { const j = sm(ramp(t, 51.6, 52.35)), x = (u - .5) * 3.42, y = Yb - q * 1.36 * lerp(.55, 1, j); return [x, y + .025 * Math.sin(u * 7 + t * 2.4) * q, -1.12 + (.09 * Math.sin(u * 6.5 - t * 3.0) + .05 * Math.sin(u * 13 + t * 2.1)) * Math.pow(Math.max(0, q), .8) + .16 * q * Math.sin(t * 1.4)]; }; bunyi(52.36, 'kain', .8, 'tangan', { who: 'hero', s: 'R', ke: [.62, 1.80, -.25], longgar: .60 }); bunyi(52.95, 'ekor', .6, 'ekor', {}); bunyi(53.26, 'mendarat', .7, 'benda', { a: (S) => S.kaki('hero'), bb: () => [.10, 0, -.35], tol: .05 });
  return { grup: () => ['tiang'], hiu: (t) => [hiu(t, { p: [-2.5, 1.72, -3.1], h: 90, L: 4.6, v: 1.15, t0: 52, irama: .75, look: [.3, .2], senyum: 1, lid: .2 })], akt: (t) => [A('hero', t, [.10, -.35], [[-1, { h: 10, L: 'high', R: 'high', e: 'happy' }], [tk - .2, { L: 'hip', R: 'pointUp', e: 'happy', headTilt: 5 }], [52.98, { L: 'high', R: 'high', e: 'laugh', jump: .22, d: .16 }], [53.24, { jump: 0, d: .12, lurus: 1 }], [53.34, { L: 'show', R: 'pointUp', e: 'happy', headTilt: -5 }]], SELAM)],
    benda: (t) => [{ m: 'kain', grp: 'banner', c: 'banner', kain: { f: f(t) }, pusat: [0, 3.3, -1.1] }], gambar: [{ id: 'banner', a: 52.05, banner: 1, masuk: 'whip', arah: 1, ukuran: 'W', dof: 0, titik: 'hero', kam: cam([51.9, [-.75, 1.55, 6.7], [0, 2.18, -1], 47, -3], [54.1, [.35, 1.85, 5.95], [0, 2.15, -1], 47, 1]) }] };
});

// ---------- susun garis waktu ----------
export const KONTAK = kontak.sort((a, b) => a.t - b.t);
const semua = BABAK.flatMap((b) => b.gambar.map((g, i) => ({ ...g, babak: b, i, g0: b.gambar[i - 1] })));
export const GAMBAR = semua.map((g, i) => ({ ...g, fa: Math.round(g.a * FPS), fb: (i + 1 < semua.length ? Math.round(semua[i + 1].a * FPS) : TOTAL) - 1, n: i }));
export const gambarAt = (f) => GAMBAR.find((g) => f >= g.fa && f <= g.fb) || GAMBAR[GAMBAR.length - 1];
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
/** kamera satu gambar, termasuk luncuran dari gambar sebelumnya di babak yang sama */
export function kamera(g, t) {
  let c = g.kam(t); const t0 = g.a; if (g.masuk === 'luncur' && g.g0 && t < t0 + g.d) { const p = kamera(g.g0, t), k = sm(ramp(t, t0, t0 + g.d)); c = { pos: mix3(p.pos, c.pos, k), look: mix3(p.look, c.look, k), fov: lerp(p.fov, c.fov, k), roll: lerp(p.roll || 0, c.roll || 0, k) }; }
  c.pos = [c.pos[0] + Math.sin(t * 1.1) * .006, c.pos[1] + Math.sin(t * 1.6 + 1) * .005, c.pos[2]]; if (g.guncang) { const d = (t - g.guncang[0]) * 30; if (d >= 0 && d < 9) { const s = (Math.floor(d) % 2 ? -1 : 1) * g.guncang[1] * (1 - d / 9); c.look = [c.look[0], c.look[1] + s * 2, c.look[2]]; c.roll = (c.roll || 0) + s * 70; } } return c;
}
/** keadaan transisi pada frame f: gambar mana saja yang dirender dan efek layarnya */
export function transisi(f) {
  const g = gambarAt(f), nx = GAMBAR[g.n + 1], pv = GAMBAR[g.n - 1], r = { g, lain: null, larut: 0, yaw: 0, kabur: 0, zoom: 0, isi: 0, warna: [0, 0, 0] }, e = (x) => x * x * x, YW = 34;
  if (g.masuk === 'whip' && f - g.fa < 7) { const x = (n) => -e(1 - (n - g.fa + 1) / 8) * YW * g.arah; r.yaw = x(f); r.kabur = Math.abs(x(f) - x(f - 1)) * 34 * g.arah; }
  if (nx && nx.masuk === 'whip' && nx.fa - f <= 5) { const x = (n) => e(1 - (nx.fa - n - 1) / 6) * YW * nx.arah; r.yaw = x(f); r.kabur = Math.max(2, Math.abs(x(f) - x(f - 1)) * 34) * nx.arah; }
  if (g.masuk === 'larut' && f - g.fa < 6) { r.lain = pv; r.larut = 1 - (f - g.fa + 6.5) / 12; } if (nx && nx.masuk === 'larut' && nx.fa - f <= 6) { r.lain = nx; r.larut = 1 - (nx.fa - f + 5.5) / 12; }
  if (g.masuk === 'tembus' && f - g.fa < 7) { const k = 1 - (f - g.fa + .5) / 7; r.isi = k; r.zoom = k * .22; r.warna = g.warna; } if (nx && nx.masuk === 'tembus' && nx.fa - f <= 6) { const k = 1 - (nx.fa - f - .5) / 6; r.isi = k; r.zoom = k * .30; r.warna = nx.warna; } return r;
}
// ---------- subtitle: maksimal 2 kata, kata berjalan kuning ----------
export const CHUNKS = (() => { const out = []; let c = []; const push = () => { if (c.length) out.push(c); c = []; }; for (const x of WORDS) { c.push(x); if (/[.,]$/.test(x.w) || c.length === 2 || c.map((q) => q.w).join(' ').length > 13) push(); } push(); return out.map((ws, i, a) => ({ ws, s: ws[0].s - .04, e: Math.min(ws[ws.length - 1].e + .22, i + 1 < a.length ? a[i + 1][0].s - .04 : 99) })); })();
export const subAt = (t) => { const c = CHUNKS.find((q) => t >= q.s && t < q.e); if (!c) return null; let k = 0; c.ws.forEach((x, i) => { if (t >= x.s - .03) k = i; }); return { words: c.ws.map((x) => x.w), k }; };
