// Attrezzi comuni delle catture: Chrome guidato, dati finti senza «Hyrox» nei titoli, orologio a comando.
// PUP = cartella con node_modules/puppeteer-core (fuori dal repo).
import { createRequire } from 'node:module'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
export const puppeteer = createRequire(process.env.PUP.replace(/\/?$/, '/') + 'x.js')('puppeteer-core')
// Di norma i server di `npm run demo:coach` e `demo:atleta`; se il codice sta cambiando, una build ferma della demo (DEMO_COACH, DEMO_ATLETA).
export const COACH = process.env.DEMO_COACH || 'http://localhost:5176', ATLETA = process.env.DEMO_ATLETA || 'http://localhost:5175'
export const CATTURE = new URL('./catture/', import.meta.url).pathname
export const dormi = (ms) => new Promise(r => setTimeout(r, ms))
export const DESK = { width: 1440, height: 900, deviceScaleFactor: 3 }
export const TEL = { width: 402, height: 874, deviceScaleFactor: 3, isMobile: true, hasTouch: true }
export const apriChrome = () => puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--hide-scrollbars', '--force-color-profile=srgb', '--disable-background-timer-throttling'], protocolTimeout: 600000 })

// Orologio nostro: finché `manuale` è falso segue quello vero, poi avanza solo con __passo(ms).
function orologio() {
  const D = Date, pn = performance.now.bind(performance), raf = requestAnimationFrame.bind(window)
  const m0 = new D(); m0.setHours(16, 30, 0, 0) // sempre le 16:30: stesso saluto in ogni cattura
  let base = +m0, t = 0, manuale = false, ultimo = pn(), id = 1
  const timer = new Map(); let rafs = new Map()
  const NuovaData = function (...a) { return new.target ? (a.length ? new D(...a) : new D(base + t)) : new D(base + t).toString() }
  NuovaData.prototype = D.prototype; NuovaData.now = () => Math.floor(base + t); NuovaData.UTC = D.UTC; NuovaData.parse = D.parse
  window.Date = NuovaData; performance.now = () => t
  window.setTimeout = (f, ms = 0, ...a) => { const i = id++; timer.set(i, { f, a, q: t + Math.max(0, +ms || 0) }); return i }
  window.setInterval = (f, ms = 0, ...a) => { const i = id++; const p = Math.max(4, +ms || 0); timer.set(i, { f, a, q: t + p, p }); return i }
  window.clearTimeout = window.clearInterval = (i) => { timer.delete(i) }
  window.requestAnimationFrame = (f) => { const i = id++; rafs.set(i, f); return i }
  window.cancelAnimationFrame = (i) => { rafs.delete(i) }
  const chiama = (f, a) => { try { typeof f === 'function' ? f(...a) : 0 } catch (e) { console.error(e) } }
  const avanza = (dt) => {
    const fine = t + dt
    for (let n = 0; n < 5000; n++) {
      let m = null, mi
      for (const [i, x] of timer) if (x.q <= fine && (!m || x.q < m.q)) { m = x; mi = i }
      if (!m) break
      t = Math.max(t, m.q); if (m.p) m.q = t + m.p; else timer.delete(mi)
      chiama(m.f, m.a)
    }
    t = fine; const r = rafs; rafs = new Map(); for (const f of r.values()) chiama(f, [t])
  }
  const giro = () => { if (!manuale) { const o = pn(); avanza(Math.min(100, o - ultimo)); ultimo = o } raf(giro) }
  raf(giro)
  const visti = new WeakSet()
  window.__manuale = () => { manuale = true; for (const a of document.getAnimations()) { a.pause(); visti.add(a) } }
  window.__passo = async (dt) => {
    for (const a of document.getAnimations()) {
      if (!visti.has(a)) { visti.add(a); a.pause(); a.currentTime = 0; continue }
      const fine = a.effect?.getComputedTiming().endTime ?? 0, ora = (+a.currentTime || 0) + dt
      if (ora >= fine) a.finish(); else a.currentTime = ora
    }
    avanza(dt); await new Promise(r => raf(() => raf(r)))
    for (const a of document.getAnimations()) if (!visti.has(a)) { visti.add(a); a.pause(); a.currentTime = 0 }
  }
}
export async function apri(b, base, url, vista, { prima } = {}) {
  const ctx = await b.createBrowserContext(), page = await ctx.newPage()
  page.on('pageerror', e => console.log('ERRORE', e.message)); page.on('dialog', d => d.accept())
  await page.setViewport(vista)
  await page.evaluateOnNewDocument(orologio)
  if (base === ATLETA) await page.evaluateOnNewDocument(() => { localStorage.setItem('adminRoleOverride', 'athlete'); window.__fatti = false })
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => localStorage.getItem('pushfit_demo_db'), { timeout: 60000 }); await dormi(1500)
  await page.evaluate((extra) => {
    const db = JSON.parse(localStorage.getItem('pushfit_demo_db'))
    const pulisci = (o) => { if (!o || typeof o !== 'object') return; for (const k of Object.keys(o)) {
      if (['title', 'nome', 'message', 'titolo', 'name'].includes(k) && typeof o[k] === 'string') o[k] = o[k].replace(/HYROX Turin/g, 'Gara Torino').replace(/Hyrox Milano/g, 'Gara Milano').replace(/hyrox/gi, 'Ibrido').replace(/CrossFit Demo/g, 'Box Demo')
      else pulisci(o[k]) } }
    for (const [k, v] of Object.entries(db)) if (k !== '__versione' && k !== 'funzioni_app') pulisci(v)
    // Una squadra di prova più piccola e in ordine: niente arretrati, niente «CrossFit» (marchio di altri).
    const oggi = new Date(), g = (n) => { const d = new Date(oggi); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }, H = g(0)
    const via = (id) => ['at-libero', 'at-elisa', 'at-test'].includes(id) || (/^af-\d+$/.test(id || '') && +id.slice(3) > 12)
    db.athletes = db.athletes.filter(a => !via(a.id))
    for (const k of Object.keys(db)) if (Array.isArray(db[k]) && k !== 'athletes') db[k] = db[k].filter(r => !via(r?.athlete_id))
    db.come_stai = (db.come_stai || []).filter(r => r.giorno !== H)
    let aw = db.athlete_workouts.filter(r => !(r.completed_date >= H) && !/^w-seg/.test(r.workout_id)).map(r => r.status === 'completed' ? r : { ...r, status: 'completed', notes: '[RPE: 7/10]\n' })
    const giro = ['w-medio', 'w-corsa', 'w-gym', 'w-forte', 'w-corsa2', 'w-gym', 'w-completo']; let n = 0
    const persone = db.athletes.filter(a => /^(at|af)-/.test(a.id) && !a.deleted_at)
    persone.forEach((a, i) => { for (let d = -3; d <= 13; d++) {
      if ((d + i + 21) % 3 === 2 && !(a.id === 'at-sara' && d === 0)) continue
      if (d < 0 && aw.some(r => r.athlete_id === a.id && r.completed_date === g(d))) continue
      const w = a.id === 'at-sara' && d === 0 ? 'w-medio' : giro[(d + i + 21) % 7], fatto = d < 0 || (d === 0 && window.__fatti !== false && i % 3 !== 1)
      aw.push({ id: `aw-v${++n}`, athlete_id: a.id, workout_id: w, completed_date: g(d), status: fatto ? 'completed' : 'pending', notes: fatto ? `[RPE: ${6 + (i + d + 9) % 3}/10]\n` : '', voice_note_url: null })
    } })
    db.athlete_workouts = aw; db.team_sfide = []
    for (const u of ['coach-demo', 'at-sara']) {
      localStorage.setItem('pushfit_tutorial_' + u, JSON.stringify({ capitolo1: 'fatto', capitolo2: { stato: 'saltato' }, cardChiusa: true }))
      localStorage.setItem('pushfit_atleta_esempio_' + u, JSON.stringify({ nascosto: true, assegnati: [] }))
      localStorage.setItem('pushfit_anno_visto_' + u, String(oggi.getFullYear())); localStorage.setItem('pushfit_accenno_swipe_' + u, 'true')
      localStorage.setItem('pushfit_come_stai_saltato', H)
    }
    if (extra) (0, eval)('(' + extra + ')')(db)
    localStorage.setItem('pushfit_demo_db', JSON.stringify(db))
  }, prima ? prima.toString() : null)
  await page.goto(base + url, { waitUntil: 'domcontentloaded' })
  await page.addStyleTag({ content: '.fixed.top-0.left-0.z-\\[200\\]{display:none!important} *{caret-color:transparent!important}' })
  await dormi(4000); await page.evaluate(() => document.fonts.ready)
  return page
}
export const clicca = (page, t) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('button,a')].filter(b => b.offsetParent !== null || b.getClientRects().length).find(b => ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '')).includes(t))
  if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true
}, t)
export const dove = (page, t, n = 0) => page.evaluate((t, n) => {
  const b = [...document.querySelectorAll('button,a,textarea,input,[role=button]')].filter(b => b.getClientRects().length && ((b.innerText || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.placeholder || '')).includes(t))[n]
  if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, vista: innerHeight }
}, t, n)
// Registratore: un'immagine intera per fotogramma a 60 fps, più gli eventi (tocchi e puntatore) per la grafica.
export async function registra(page, nome, FPS = 60) {
  const dir = `${process.env.TMPF}/${nome}`; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  await page.evaluate(() => window.__manuale())
  const r = { n: 0, eventi: [], pos: null }
  r.fotogrammi = async (n, ogni) => { for (let i = 0; i < n; i++) { if (ogni) await ogni(i, n); await page.evaluate(d => window.__passo(d), 1000 / FPS); await page.screenshot({ path: `${dir}/${String(r.n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93, optimizeForSpeed: true }) } }
  r.secondi = (s, ogni) => r.fotogrammi(Math.round(s * FPS), ogni)
  r.segna = (tipo, x, y) => r.eventi.push({ f: r.n, t: +(r.n / FPS).toFixed(3), tipo, x: Math.round(x), y: Math.round(y) })
  r.muovi = async (x, y, s = .5) => { const da = r.pos || { x: x + 160, y: y + 140 }, e = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; r.segna('da', da.x, da.y)
    await r.secondi(s, async (i, n) => { const p = e((i + 1) / n), c = Math.sin(p * Math.PI) * 24; r.pos = { x: da.x + (x - da.x) * p + c, y: da.y + (y - da.y) * p }; await page.mouse.move(r.pos.x, r.pos.y) }); r.pos = { x, y }; r.segna('a', x, y) }
  r.clic = async (x, y, tocco) => { r.segna(tocco ? 'tocco' : 'clic', x, y); if (tocco) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y) }
  r.chiudi = () => { const u = `${CATTURE}video/${nome}`; writeFileSync(u + '.json', JSON.stringify({ fps: FPS, fotogrammi: r.n, eventi: r.eventi }, null, 1))
    const x = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', `${dir}/%05d.jpg`, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2,scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-crf', '12', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', u + '.mp4']); if (x.status) console.log(String(x.stderr)); console.log(nome, r.n, 'fotogrammi') }
  return r
}
