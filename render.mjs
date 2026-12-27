// node render.mjs <folder> <"a-b" atau "1,2,3">   (SCALE=1.5 untuk supersampling, RESUME=1 melanjutkan)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { createRequire } from 'module'; import { execSync } from 'child_process';
const rq = createRequire(import.meta.url); let pw; try { pw = rq('playwright'); } catch { pw = rq(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const [,, dir, spec = '0'] = process.argv; const frames = [];
for (const p of spec.split(',')) { if (p.includes('-')) { const [a, b] = p.split('-').map(Number); for (let f = a; f <= b; f++) frames.push(f); } else frames.push(+p); }
export async function openPage() {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'web'), mime = { '.js': 'text/javascript', '.html': 'text/html', '.ttf': 'font/ttf' };
  const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(s); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.on('listening', r));
  const opt = { args: ['--use-angle=' + (process.env.ANGLE || 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }; let b; try { b = await pw.chromium.launch(opt); } catch { b = await pw.chromium.launch({ ...opt, channel: 'chrome' }); }
  const pg = await b.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('console', (m) => { if (!/GPU stall|GL Driver/.test(m.text())) console.log('PAGE', m.text()); }); pg.on('pageerror', (e) => console.log('ERR', e.message));
  await pg.goto(`http://127.0.0.1:${srv.address().port}/index.html?scale=${process.env.SCALE || 1}`); await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 240000 }); if (await pg.evaluate(() => window.err)) { console.log('halaman gagal'); process.exit(1); }
  return { pg, close: async () => { await b.close(); srv.close(); } };
}
const { pg, close } = await openPage();
if (dir === 'check') { const { gerbang } = await import('./check.mjs'); const kode = await gerbang(pg, fs); await close(); process.exit(kode); }
fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now(); let done = 0;
for (const f of frames) { const p = path.join(dir, `f${String(f).padStart(4, '0')}.jpg`); if (process.env.RESUME && fs.existsSync(p)) continue; const d = await pg.evaluate((f) => { window.renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', .95); }, f); fs.writeFileSync(p + '.tmp', Buffer.from(d.split(',')[1], 'base64')); fs.renameSync(p + '.tmp', p); if (++done % 30 === 0) console.log(done, '/', frames.length); }
console.log(`selesai ${done} frame, ${((Date.now() - t0) / Math.max(1, done) / 1000).toFixed(2)} dtk/frame`); await close();
