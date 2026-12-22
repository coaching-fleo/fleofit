import { Riquadro } from '../../AnalisiUI'
import { COLORI_ZONE, NOMI_ZONE, testoQuota } from './formato'

const totaleDi = (intensita) => (intensita ? intensita.zone.reduce((a, b) => a + b, 0) : 0)

/** Una barra divisa per zona e la quota facile, medio, duro. `nome` solo in un confronto. */
function Barra({ intensita, nome = null, giallo = false }) {
  const totale = totaleDi(intensita)
  return (
    <div>
      {nome && <p className={`mb-1.5 text-[12px] font-bold ${giallo ? 'text-brand' : 'text-white'}`}>{nome}</p>}
      <div role="img" className="flex h-3.5 rounded-full overflow-hidden"
        aria-label={`${nome ? `${nome}: minuti` : 'Minuti'} per zona: ${NOMI_ZONE.map((n, k) => `${n} ${Math.round(intensita.zone[k])}`).join(', ')}`}>
        {intensita.zone.map((m, k) => <div key={k} style={{ width: `${(m / totale) * 100}%`, background: COLORI_ZONE[k] }} />)}
      </div>
      <p className="mt-2 text-[13px] text-gray-400 tabular-nums">
        Facile <b className="text-white">{testoQuota(intensita.facile / totale)}</b>
        {' · '}Medio <b className="text-white">{testoQuota(intensita.medio / totale)}</b>
        {' · '}Duro <b className="text-white">{testoQuota(intensita.duro / totale)}</b>
      </p>
    </div>
  )
}

/**
 * L'intensità del periodo (`intensita` di analisiCorsa.js): i minuti per zona
 * in una barra sola e la quota facile (Z1–Z2), medio (Z3), duro (Z4–Z5).
 * Le zone sono le nostre, dalle soglie: la nota lo dice. Con `zoneNonStimate`
 * (FC sì, soglie no) la frase dice che mancano le zone, non la FC.
 * `sullaMassima` (anche in `confronto`, per l'altro lato): le zone vengono dalla sola FC massima, dove una corsa facile
 * (70–80%) cade in Z3: senza dirlo «Facile 0%» sembrerebbe un giudizio.
 * `limiti`: i battiti di ogni zona (`limitiBattito`), assenti se i due lati hanno soglie diverse.
 * `confronto`: `{ nomeA, nome, intensita, sullaMassima }`, l'altro lato in una seconda barra.
 */
export default function IntensitaPeriodo({ intensita, zoneNonStimate = false, sullaMassima = false, limiti = null, confronto = null }) {
  const [mia, sua] = [totaleDi(intensita) > 0, totaleDi(confronto?.intensita) > 0]
  return (
    <Riquadro titolo="Intensità del periodo" spiega="La regola dell'80/20: circa l'80% del tempo a ritmo facile.">
      <div className="flex flex-col gap-4">
        {mia ? <Barra intensita={intensita} nome={confronto?.nomeA} /> : (
          // FC presente ma soglie non stimabili: il problema sono le zone, non la fascia.
          <p className="text-[13px] text-gray-400">
            {zoneNonStimate
              ? 'Per le zone servono più corse con il battito, sia facili sia intense.'
              : "Per l'intensità servono corse con il battito."}
          </p>
        )}
        {confronto && (sua ? <Barra intensita={confronto.intensita} nome={confronto.nome} giallo /> : (
          <p className="text-[13px] text-gray-400">
            <b className="text-brand">{confronto.nome}</b>: servono più corse con il battito, sia facili sia intense.
          </p>
        ))}
      </div>
      {(mia || sua) && (
        <table aria-label="Zona per zona" className="w-full mt-3 text-[13px] tabular-nums">
          {confronto && <thead className="sr-only"><tr><td /><td /><th scope="col">{confronto.nomeA}</th><th scope="col">{confronto.nome}</th></tr></thead>}
          <tbody>
            {NOMI_ZONE.map((n, k) => (
              <tr key={n} className="h-9 border-t border-white/[.06]">
                <th scope="row" className="text-left font-bold text-white whitespace-nowrap">
                  <span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{ background: COLORI_ZONE[k] }} aria-hidden="true" />{n}
                </th>
                <td className="text-gray-400">{limiti && `${limiti[k]} bpm`}</td>
                <td className="text-right font-bold text-white">{mia ? testoQuota(intensita.zone[k] / totaleDi(intensita)) : '—'}</td>
                {confronto && <td className="w-14 text-right font-bold text-brand">{sua ? testoQuota(confronto.intensita.zone[k] / totaleDi(confronto.intensita)) : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {((mia && sullaMassima) || (sua && confronto.sullaMassima)) && (
        <p className="mt-3 text-[11.5px] text-gray-400">
          Senza la FC di soglia le zone si calcolano sulla FC massima: una corsa facile può risultare di intensità media.
        </p>
      )}
      <p className="mt-3 text-[11.5px] text-gray-400">Le zone possono non coincidere con quelle dell'orologio dell'atleta</p>
    </Riquadro>
  )
}
