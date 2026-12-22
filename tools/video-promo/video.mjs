// node video.mjs <A|B|C|D|E> [fps]  — un video per volta, così girano in parallelo
import { apriChrome, apri, registra, dove, COACH, ATLETA, DESK, TEL } from './lib.mjs'
const [, , Q, F = '60'] = process.argv, FPS = +F
const b = await apriChrome()
const ease = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2
const trova = async (p, t, n) => { const d = await dove(p, t, n); if (!d) { await p.screenshot({ path: `${process.env.TMPF}/errore-${Q}.png` }); throw new Error(Q + ': non trovo «' + t + '»') } return d }
const scorri = (p, r, y, s) => { let da; return r.secondi(s, async (i, n) => { da ??= await p.evaluate(() => scrollY); await p.evaluate(v => scrollTo(0, v), da + (y - da) * ease((i + 1) / n)) }) }
const clip = {
  async A() { // costruttore: chiude il For Time, cambia tipo al Cash In, sposta un blocco
    const p = await apri(b, COACH, '/create?edit=w-completo', DESK)
    const blocchi = () => p.evaluate(() => [...document.querySelectorAll('[draggable=true]')].filter(e => e.parentElement.closest('[draggable=true]') === null).map(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, t: e.innerText.slice(0, 20) } }))
    const r = await registra(p, 'A-costruttore', FPS); await r.secondi(.4)
    let B = await blocchi(); console.log(B)
    await r.muovi(B[2].x + 200, B[2].y + 30, .7); await r.clic(B[2].x + 200, B[2].y + 30); await r.secondi(.7)   // chiude For Time
    await r.muovi(B[1].x + 200, B[1].y + 30, .5); await r.clic(B[1].x + 200, B[1].y + 30); await r.secondi(.9)   // apre Cash In
    let d = await trova(p, 'Cambia tipo di blocco'); await r.muovi(d.x - 100, d.y, .5); await r.clic(d.x - 100, d.y); await r.secondi(.9)
    d = await trova(p, 'AMRAP'); await r.muovi(d.x, d.y, .6); await r.clic(d.x, d.y); await r.secondi(1.4)
    B = await blocchi(); console.log(B)
    await r.muovi(B[1].x + 200, B[1].y + 30, .5); await r.clic(B[1].x + 200, B[1].y + 30); await r.secondi(.8)   // lo richiude
    B = await blocchi(); console.log(B)
    // Trascinamento HTML5: gli eventi li mandiamo noi, l'ombra che segue la mano la fa la grafica (evento «presa»).
    const x = B[2].x + 220, y0 = B[2].y + 30, y1 = B[1].y + 30
    await r.muovi(x, y0, .5); r.segna('presa', x, y0)
    await p.evaluate((x, y) => { window.__dt = new DataTransfer(); window.__el = document.elementFromPoint(x, y).closest('[draggable=true]'); window.__el.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientX: x, clientY: y })) }, x, y0)
    await r.secondi(.9, async (i, n) => { const y = y0 + (y1 - y0) * ease((i + 1) / n); r.pos = { x, y }; await p.evaluate((x, y) => { const t = document.elementFromPoint(x, y); if (t !== window.__su) { window.__su = t; t.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientX: x, clientY: y })) } t.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientX: x, clientY: y })) }, x, y) })
    await p.evaluate(() => { window.__su?.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: window.__dt })); window.__el.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: window.__dt })) })
    r.segna('rilascio', x, y1); await r.secondi(1.2); console.log(await blocchi()); r.chiudi()
  },
  async B() { // «Prepara workout con IA»
    const p = await apri(b, COACH, '/athletes/at-giulia', DESK, { prima: (db) => { const lib = [2, 4, 6]; const oggi = new Date().getDay(); db.athlete_workouts = db.athlete_workouts.filter(r => !(r.athlete_id === 'at-giulia' && r.status === 'pending' && lib.includes(new Date(r.completed_date + 'T12:00').getDay()))) } })
    const r = await registra(p, 'B-prepara-ia', FPS); await r.secondi(.3)
    let d = { x: 1306, y: 139 }   // i tre puntini sulla foto
    await r.muovi(d.x, d.y, .6); await r.clic(d.x, d.y); await r.secondi(.6)
    d = await trova(p, 'Prepara workout con IA'); await r.muovi(d.x, d.y, .5); await r.clic(d.x, d.y); await r.secondi(.9)
    d = await trova(p, 'Cosa preparare'); await r.muovi(d.x - 60, d.y, .4); await r.clic(d.x - 60, d.y); await r.secondi(.2)
    const frase = 'martedì corsa di 40 minuti, giovedì SkiErg e wall balls, sabato palestra'; r.segna('scrive', d.x, d.y)
    let resto = 0
    for (const c of frase) { await p.keyboard.sendCharacter(c); resto += FPS / 30; const k = Math.floor(resto); resto -= k; await r.fotogrammi(k) }
    await r.secondi(.4)
    d = await p.evaluate(() => { const e = [...document.querySelectorAll('button')].find(e => e.innerText.trim() === 'Prepara'), q = e.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 } })
    await r.muovi(d.x, d.y, .4); await r.clic(d.x, d.y); r.segna('risposta', d.x, d.y)
    // La demo risponde subito e con due avvisi in cima: si porta in vista la corsa prima di registrare ancora.
    for (let i = 0; i < 200 && (i < 12 || !(await p.evaluate(() => document.body.innerText.includes('Assegna 3 workout')))); i++) await p.evaluate(() => window.__passo(50))
    console.log(await p.evaluate(() => { const c = [...document.querySelectorAll('*')].filter(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.innerText.includes('Assegna 3 workout')).pop(); if (!c) throw new Error('il foglio non scorre'); c.scrollTop = 1e5; return c.scrollTop }))
    await r.secondi(2.6); r.chiudi()
  },
  async C() { // timer: avvio, poi l'ultimo tratto di un giro e l'inizio del successivo
    const p = await apri(b, ATLETA, '/workout/w-medio', TEL)
    const r = await registra(p, 'C1-avvio-timer', FPS); await r.secondi(.5)
    const d = await trova(p, 'Avvia allenamento'); await r.muovi(d.x, d.y, .4); await r.clic(d.x, d.y, true); await r.secondi(1)
    r.segna('tocco', 201, 763); await p.touchscreen.tap(201, 763); await r.secondi(2.5); r.chiudi()
    const salta = async s => { for (let i = 0; i < s * 4; i++) await p.evaluate(() => window.__passo(250)) }
    const tempo = () => p.evaluate(() => [...document.querySelectorAll('*')].filter(e => !e.children.length && /^\d?\d:\d\d$/.test(e.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) > 60).pop()?.textContent.trim())
    await salta(9); await p.touchscreen.tap(300, 763); await salta(2); console.log('dopo il salto', await tempo())
    await salta(125)
    let s; for (let i = 0; i < 700; i++) { s = await tempo(); if (/^0?0:06$/.test(s || '')) break; await p.evaluate(() => window.__passo(100)) }
    console.log('parto da', s)
    const r2 = await registra(p, 'C2-cambio-giro', FPS); await r2.secondi(9); r2.chiudi()
  },
  async D() { // fine allenamento: RPE e salvataggio
    const p = await apri(b, ATLETA, '/', TEL)
    const r = await registra(p, 'D-fine-allenamento', FPS); await r.secondi(.6)
    let d = await trova(p, 'Completa'); await r.muovi(d.x, d.y, .5); await r.clic(d.x, d.y, true); await r.secondi(.8)
    const s = await p.evaluate(() => { const e = document.querySelector('.touch-none.select-none'), q = e.getBoundingClientRect(); return { x: q.x, y: q.y + q.height / 2, w: q.width } })
    const px = v => s.x + s.w * (v - .5) / 10
    await r.muovi(px(4), s.y, .4); r.segna('presa', px(4), s.y); await p.touchscreen.touchStart(px(4), s.y)
    await r.secondi(.9, async (i, n) => { const x = px(4) + (px(8) - px(4)) * ease((i + 1) / n); r.pos = { x, y: s.y }; await p.touchscreen.touchMove(x, s.y) })
    await p.touchscreen.touchEnd(); r.segna('rilascio', px(8), s.y); await r.secondi(.5)
    d = await trova(p, 'Fatto!'); await r.muovi(d.x, d.y, .5); await r.clic(d.x, d.y, true); await r.secondi(3); r.chiudi()
  },
  async E() { // il coach: Home, poi Report
    const p = await apri(b, COACH, '/', DESK)
    const r = await registra(p, 'E-coach-report', FPS); await r.secondi(.8); r.pos = { x: 1000, y: 620 }
    await scorri(p, r, 330, 1.5); await r.secondi(.6); await scorri(p, r, 0, .9)
    const d = await trova(p, 'Report'); await r.muovi(d.x, d.y, .6); await r.clic(d.x, d.y); await r.secondi(2.2); await scorri(p, r, 300, 1.3); await r.secondi(.6); r.chiudi()
  },
}
try { await clip[Q]() } catch (e) { console.log(Q, 'FALLITO', e.message) }
await b.close(); process.exit(0)
