// Spot → fotogrammi. node esporta.mjs <cartella con node_modules/puppeteer-core> <cartella uscita> <fps> [parte/parti] [t1,t2,…]
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const [, , PUP, USCITA, FPS = '30', PARTE = '0/1', SOLO] = process.argv
const puppeteer = createRequire(PUP.replace(/\/?$/, '/') + 'x.js')('puppeteer-core')
mkdirSync(USCITA, { recursive: true })
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--allow-file-access-from-files', '--enable-automation'] })
const p = await b.newPage(); p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERRORE', e.message))
await p.setViewport({ width: 1920, height: 1080 })
await p.goto(new URL((process.env.PAGINA||'spot.html')+'?t=0', import.meta.url).href); await p.evaluate(() => window.pronto)
const [i, n] = PARTE.split('/').map(Number), tot = Math.round(30 * FPS)
const lista = SOLO ? SOLO.split(',').map(t => [t, +t]) : Array.from({ length: tot }, (_, f) => [String(f).padStart(5, '0'), f / FPS]).slice(Math.floor(tot * i / n), Math.floor(tot * (i + 1) / n))
for (const [nome, t] of lista) { await p.evaluate(t => { window.render(t); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))) }, t); await p.screenshot({ path: `${USCITA}/${nome}.jpg`, type: 'jpeg', quality: 95 }) }
await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); b.process()?.kill("SIGKILL"); process.exit(0)
