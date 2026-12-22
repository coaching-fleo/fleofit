import { apriChrome, apri, clicca, dormi, COACH, ATLETA, DESK, TEL, CATTURE } from './lib.mjs'
const b = await apriChrome(), SOLO = process.argv[2]
const coda = []
const c = (...a) => coda.push(a)
async function fai(dove, nome, base, url, prima) {
  if (SOLO && !nome.includes(SOLO)) return
  const p = await apri(b, base, url, dove === 'desktop' ? DESK : TEL)
  if (prima) await prima(p)
  await p.screenshot({ path: `${CATTURE}${dove}/${nome}.png` }); console.log(dove, nome); await p.browserContext().close()
}
const timer = async p => { console.log(await clicca(p, 'Avvia allenamento')); await dormi(2000); await p.touchscreen.tap(201, 763); await dormi(14000) }
for (const [n, u] of [['home', '/'], ['builder', '/create?edit=w-completo'], ['calendario', '/calendar'], ['atleti', '/athletes'], ['atleta', '/athletes/at-giulia'], ['report', '/report']]) c('desktop', n, COACH, u)
for (const [n, u] of [['coach-home', '/'], ['coach-builder', '/create?edit=w-medio']]) c('mobile', n, COACH, u)
for (const [n, u, f] of [['atleta-home', '/'], ['atleta-scheda', '/workout/w-medio'], ['atleta-timer', '/workout/w-medio', timer], ['atleta-calendario', '/calendar']]) c('mobile', n, ATLETA, u, f)
await Promise.all([0, 1, 2].map(async () => { while (coda.length) await fai(...coda.shift()) }))
await b.close(); process.exit(0)
