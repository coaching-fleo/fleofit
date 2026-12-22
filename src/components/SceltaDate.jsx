import { X } from 'lucide-react'
import CustomDatePicker from './CustomDatePicker'
import { LABEL } from '../lib/stiliCard'
import { aggiungiData, togliData, etichettaGiorno as etichetta } from '../lib/dateAssegnazione'

/**
 * I giorni di un'assegnazione (14/12/2026): lo stesso workout su più date.
 * Con una data il selettore la cambia, come sempre; con più date diventano
 * pillole con la X (mai meno di una). «+ Aggiungi un altro giorno» ne aggiunge.
 * Lo usano i due fogli «Assegna Workout»: della scheda workout e della scheda
 * atleta. Spec: docs/superpowers/specs/2026-12-14-assegna-piu-date-design.md
 *
 * @param date      `yyyy-MM-dd`, almeno una, in ordine
 * @param onChange  (nuoveDate) => void
 */
export default function SceltaDate({ date, onChange }) {
  return (
    <div>
      {/* L'etichetta di sezione dei fogli (LABEL), come «Per chi» sopra (21/12/2026). */}
      <p className={`${LABEL} px-1 mb-1.5`}>
        {date.length > 1 ? `Quando · ${date.length} giorni` : 'Quando'}
      </p>
      {date.length === 1 ? (
        <CustomDatePicker
          date={date[0]}
          onChange={(d) => onChange([d])}
          className="bg-[#111] border border-[#333] rounded-xl px-4 py-3 hover:border-brand text-base w-full"
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {date.map(d => (
            <span key={d} className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 bg-brand/10 text-brand border border-brand/30 rounded-full text-xs font-bold">
              {etichetta(d)}
              <button type="button" aria-label={`Togli ${etichetta(d)}`}
                onClick={() => onChange(togliData(date, d))}
                className="tocco-ampio p-0.5 rounded-full hover:bg-brand/20 transition">
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}
      <CustomDatePicker
        date={null}
        onChange={(d) => onChange(aggiungiData(date, d))}
        meseIniziale={date[date.length - 1]}
        placeholder="Aggiungi un altro giorno"
        ariaLabel="Aggiungi un altro giorno"
        className="mt-2 border border-dashed border-[#333] rounded-xl px-4 py-2.5 hover:border-brand text-sm w-full"
      />
    </div>
  )
}
