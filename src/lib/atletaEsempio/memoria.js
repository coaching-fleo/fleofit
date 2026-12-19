import { leggiJson, scriviJson } from '../offlineQueue'

// La memoria di Marco sta SOLO sul dispositivo: mai una riga nel database.
// `assegnati` sono gli allenamenti che il coach gli ha «assegnato» durante il
// tutorial; `nascosto` è la scelta di non vederlo più.
export const chiaveEsempio = (uid) => `pushfit_atleta_esempio_${uid}`

const VUOTA = () => ({ nascosto: false, assegnati: [] })

export function memoriaEsempio(uid) {
  const m = leggiJson(chiaveEsempio(uid), null)
  if (!m || typeof m !== 'object') return VUOTA()
  return {
    nascosto: m.nascosto === true,
    assegnati: Array.isArray(m.assegnati) ? m.assegnati : [],
  }
}

export function nascondiEsempio(uid, nascosto) {
  const m = memoriaEsempio(uid)
  scriviJson(chiaveEsempio(uid), { ...m, nascosto: !!nascosto })
}

/** voci: [{ titolo, sections, data: 'yyyy-MM-dd' }] */
export function aggiungiAssegnatiEsempio(uid, voci) {
  const m = memoriaEsempio(uid)
  const base = Date.now()
  const nuovi = (voci || []).map((v, i) => {
    const wid = `esempio-w-m-${base}-${m.assegnati.length + i}`
    return {
      id: `esempio-a-m-${base}-${m.assegnati.length + i}`,
      athlete_id: 'esempio',
      status: 'pending',
      completed_date: v.data,
      notes: '',
      workouts: { id: wid, title: v.titolo, sections: v.sections },
    }
  })
  scriviJson(chiaveEsempio(uid), { ...m, assegnati: [...m.assegnati, ...nuovi] })
}
