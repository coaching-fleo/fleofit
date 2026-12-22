// node rendi.mjs <uscita> <t=secondi | f=da-a> …  — fotogrammi 4K del palco. FOT = cartella dei fotogrammi dei video.
import http from 'node:http'; import { createReadStream, existsSync, readFileSync, mkdirSync, renameSync } from 'node:fs'; import { extname } from 'node:path'
import { puppeteer } from './lib.mjs'
const QUI = new URL('./', import.meta.url).pathname, [, , OUT, ...VOCI] = process.argv; mkdirSync(OUT, { recursive: true })
const TIPI = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg' }
const srv = http.createServer((q, a) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u.includes('..')) return a.writeHead(400).end(); const f = u === '/logo.png' ? QUI + '../../src/assets/marchio/pushfit-logo-grande.png' : u.startsWith('/three/') ? process.env.PUP + '/node_modules' + u : u.startsWith('/fot/') ? process.env.TMPF + u.slice(4) : QUI + u.slice(1); if (!existsSync(f)) { console.log('manca', u); return a.writeHead(404).end() } a.writeHead(200, { 'content-type': TIPI[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(a) }).listen(0, '127.0.0.1')
await new Promise(r => srv.once('listening', r))
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--force-color-profile=srgb'], protocolTimeout: 300000 })
const p = await b.newPage(); p.on('console', m => /error|warn/i.test(m.type()) && console.log(m.text().slice(0, 400))); p.on('pageerror', e => console.log('ERRORE', e.message))
await p.setViewport({ width: 3840, height: 2160 }); await p.goto(`http://127.0.0.1:${srv.address().port}/scena.html`); await p.waitForFunction('window.pronto', { timeout: 60000 })
const dati = existsSync(QUI + 'fotogrammi.json') ? JSON.parse(readFileSync(QUI + 'fotogrammi.json')) : {}
// Voci: «t=12.5» un istante; «f=0-149» un tratto di fotogrammi a 30 fps, saltando quelli già fatti.
const FPS = 30, voci = VOCI.flatMap(v => { const [k, x] = v.split('='); if (k === 't') return [[+x, `t-${x.padStart(5, '0')}`]]; const [a, b] = x.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => [(a + i) / FPS, String(a + i).padStart(5, '0')]) })
let fatti = 0; const via = Date.now()
for (const [T, nome] of voci) { const f = `${OUT}/${nome}.jpg`; if (nome[0] !== 't' && existsSync(f)) continue; await p.evaluate((T, d) => window.disegnaT(T, d), T, dati); await p.screenshot({ path: f + '.tmp', type: 'jpeg', quality: 97 }); renameSync(f + '.tmp', f); if (++fatti % 50 === 0) console.log(nome, Math.round((Date.now() - via) / fatti), 'ms l\'uno') }
console.log('fatti', fatti, 'in', Math.round((Date.now() - via) / 1000), 's'); await b.close(); process.exit(0)
