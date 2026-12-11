// 📺 I file della TV per i browser vecchi (/tv-vecchia) devono essere ES5.
// @vitejs/plugin-legacy traduce il codice dell'app, ma con Vite 8 il file dei
// polyfill esce con l'aiutante di rolldown scritto con `=>`: prima di Chrome 45
// quel file si ferma alla prima riga e la pagina resta vuota (11/12/2026).
// Qui si ritraduce e, se resta qualcosa di non ES5, la build si ferma.
import { parse } from 'acorn'
import { transformAsync } from '@babel/core'
import { minify } from 'terser'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function eEs5(codice) {
  try { parse(codice, { ecmaVersion: 5 }); return true } catch { return false }
}

export async function rendiEs5(codice) {
  const { code } = await transformAsync(codice, {
    babelrc: false,
    configFile: false,
    sourceType: 'script',
    compact: true,
    presets: [['@babel/preset-env', { targets: { chrome: '30', android: '4.4' }, modules: false, useBuiltIns: false }]],
  })
  const piccolo = await minify(code, { ecma: 5, safari10: true })
  return piccolo.code
}

// Plugin per vite.config.tv-vecchia.ts: a build finita ritraduce i file
// *-legacy-*.js che non sono ES5, e si ferma se non ci riesce.
export function pluginEs5(cartella = 'dist/assets') {
  return {
    name: 'tv-vecchia-es5',
    apply: 'build',
    async closeBundle() {
      for (const nome of readdirSync(cartella)) {
        if (!/-legacy-.*\.js$/.test(nome)) continue
        const percorso = join(cartella, nome)
        const codice = readFileSync(percorso, 'utf8')
        if (eEs5(codice)) continue
        const tradotto = await rendiEs5(codice)
        if (!eEs5(tradotto)) throw new Error(`${nome}: non è ES5 nemmeno dopo la traduzione, /tv-vecchia non partirebbe sui browser vecchi`)
        writeFileSync(percorso, tradotto)
      }
    },
  }
}
