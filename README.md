# Greenland Shark: paket kode utuh
1080x1920, 30 fps, 1619 frame = 53,97 detik. Voiceover asli 53,54 detik, tidak diubah. Video berhenti 0,44 detik setelah kata terakhir.

## Render di GitHub
1. Unggah SELURUH isi folder ini ke akar repo, termasuk folder tersembunyi `.github` dan folder `work`.
2. Tab **Actions** > **Render Greenland Shark** > **Run workflow**.
3. Hasilnya ada di artifact **greenlandshark-final** (`greenlandshark.mp4` + `lembar-cek.jpg`).

Pekerjaan dibagi 20 mesin dan baru mulai bila gerbang pemeriksaan lolos. Bila satu segmen gagal, pilih *Re-run failed jobs*.

## Render di komputer sendiri
```
npm install && npx playwright install chromium
node render.mjs check                 # gerbang: 36 pemeriksaan atas 1619 frame, termasuk tabrakan antarobjek, tanpa render
node render.mjs stills/a "95,500,1660" # still frame tertentu
bash segmen.sh 0 1 && bash gabung.sh  # penuh; bisa dilanjutkan bila terputus
```
Mesin berGPU: `ANGLE=gl` (Linux), `ANGLE=d3d11` (Windows), `ANGLE=metal` (Mac). Tepi lebih halus: `SCALE=1.5`.

## Kebutuhan
| Alat | Untuk |
|---|---|
| Node 22, Playwright 1.63.0 + Chromium | render |
| ffmpeg | encode dan suara |
| Python 3 + numpy | musik/efek (hasilnya sudah ada di `work/mix.wav`) |
| scipy | hanya bila voiceover diganti (`timing.py`) |

Tidak memakai three.js, model 3D, gambar, atau sampel suara dari luar. Font Anton (SIL OFL) disertakan.

## Sebelas teknik render
| Teknik | Letak |
|---|---|
| 01 Procedural Noise, 02 Bump Mapping (`timbul`), 03 Roughness Map (`ro`) | `FS` di `web/shaders.js` |
| 04 Ambient Occlusion | `SSAO_FS`, `AOMUL_FS` |
| 05 Directional Shadow | `pcf` |
| 06 Subsurface Scattering (`tembus`): kulit hiu, lensa mata, es, salju, layar kapal | `FS` |
| 07 Planar Reflection: dunia dan tokoh dirender terbalik lewat lantai | `lukis` di `web/main.js`, `uRef` |
| 08 Fresnel Rim: tepi benda dan tepi tokoh | `FS`, `CARD_FS` |
| 09 Distance Fog: udara `fogIt`; di dalam air `airW` (warna memudar, merah terserap, berkas cahaya, kaustik `kaus`) | `web/shaders.js` |
| 10 Emissive Bloom + halo lampu | `DOWN_FS`, `BLUR_FS`, `FX_FS` |
| 11 ACES Tone Mapping | `GRADE_FS` |

Dipakai menurut adegan: di dalam air ada kabut air, kaustik, dan berkas cahaya dari es, tanpa genangan; pantulan lantai hanya di vinil laboratorium dan lantai ruang lensa; salju turun hanya di permukaan es; cahaya jendela hanya di laboratorium.

## Objek kunci
Lensa mata: di mata hiu dilukis bahan `k==37`, sebagai lensa lepas dan irisan raksasa oleh `k==39` di `web/shaders.js`. Keruhnya mata, kelopak, dan arah lirik diatur per waktu lewat `buram`, `lid`, `look` di `web/story.js`.

## Isi
| Berkas | Isi |
|---|---|
| `web/story.js` | babak, kamera, transisi, pose per kata, suasana, daftar sentuhan. **Paling sering diedit** |
| `web/hiu.js` | tokoh utama: badan 3D yang meliuk tiap frame (dewasa, muda, anak), sirip, mata, dan bola tabrakannya |
| `web/tabrak.js` | **pemeriksa tabrakan**: siluet tiap tokoh, tubuh dan sirip hiu, benda bergerak, dan kamera diuji di setiap frame |
| `web/cast.js` | narator (helm selam, janggut), ilmuwan, pelaut, awak kapal, semua papan dan banner |
| `web/world.js` | laut dalam di bawah es (paus, bangkai kapal, gerbang), laut beku, setengah air, laboratorium, ruang lensa; jala lambung kapal dan layar |
| `web/shaders.js`, `web/main.js`, `web/engine.js`, `web/motion.js` | bahan dan cahaya, perakit frame, mesin WebGL2 kecil, kurva gerak |
| `check.mjs` | **gerbang checklist**; `audio.py` menolak jalan bila belum lolos |
| `web/words.js`, `work/words.json`, `work/sfx.json` | waktu tiap kata, daftar efek suara yang sentuhannya terukur |
| `timing.py`, `audio.py`, `mix.py`, `suara.sh` | penyelaras kata, musik satu tema, efek, campuran suara |
| `segmen.sh`, `gabung.sh`, `.github/` | render bertahap dan penggabungan |

## Penyetelan cepat
- Tinggi subtitle dan watermark: `SUB_Y` di `story.js`, satu angka untuk seluruh video. Kamera menunduk sendiri agar wajah dan badan tidak masuk jalur itu.
- Cahaya, kabut, pantulan, dan cuaca per suasana: `SUASANA` (`kf` kabut, `pantul` pantulan lantai, `terang` lampu, `turun` hujan/salju/daun).
- Transisi: `masuk` pada tiap gambar (`potong`, `whip`, `larut`, `tembus`, `luncur`).
- Level: musik -17 dB dan efek -9 dB di `mix.py`.

Setelah mengubah apa pun jalankan `node render.mjs check` lalu `bash suara.sh`.
Setelah mengganti voiceover/naskah, jalankan `python3 timing.py assets/voiceover.wav assets/naskah.txt` lebih dulu; kata baru harus punya ejaan bunyi di kamus `EN` di `timing.py`.
