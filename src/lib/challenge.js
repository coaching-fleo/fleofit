// PUSHFIT CHALLENGE — la logica pura: le stazioni, le `sections` del workout,
// il formato del tempo e il cronometro (una macchina a stati senza tempo proprio).
// 🔴 Il tempo si calcola SEMPRE da `Date.now()` alla partenza, mai contando i tick:
// con il telefono bloccato o l'app in secondo piano i tick si fermano, il tempo no.

// Nell'ordine in cui si fanno. `metri` ha l'unità, come l'app (`meters: '500m'`);
// `kg` no. Devono coincidere con la riga seme di `challenge.stazioni` nel database
// (`supabase/schema/challenge_2026-12-14.sql`): lo controlla `challenge.test.js`.
export const STAZIONI_CHALLENGE = {
  uomo: [
    { nome: 'SkiErg', metri: '500m' },
    { nome: 'Lunges', reps: '50', kg: '20' },
    { nome: 'Rowing', metri: '500m' },
    { nome: 'Wall Balls', reps: '50', kg: '6' },
  ],
  donna: [
    { nome: 'SkiErg', metri: '500m' },
    { nome: 'Lunges', reps: '50', kg: '10' },
    { nome: 'Rowing', metri: '500m' },
    { nome: 'Wall Balls', reps: '50', kg: '4' },
  ],
}

// Dopo quanti ms dall'inizio dell'ultima stazione lo STOP a tutto schermo si arma
// (contro i tocchi involontari).
export const ARMO_STOP_MS = 3000

// Quanto deve durare almeno una stazione prima che «Avanti» valga: un doppio
// tocco non salta una stazione (nessuna delle quattro si fa in 1,5 s).
export const AVANTI_MIN_MS = 1500

// Le stesse `sections` che scrive la RPC `challenge_inizia`, senza il titolo.
// Gli `id` sono casuali come quelli del builder.
export function sectionsChallenge(challengeId, sesso) {
  const stazioni = STAZIONI_CHALLENGE[sesso]
  if (!stazioni) throw new Error('sesso non valido')
  return {
    category: 'Hyrox',
    intensity: '9',
    challenge: challengeId,
    sesso,
    durataStimata: 15,
    blocks: [{
      id: Math.random(),
      type: 'For Time',
      params: { timecap: '30:00' },
      notes: '',
      exercises: stazioni.map((s) => {
        const e = { id: Math.random(), name: s.nome }
        if (s.metri) e.meters = s.metri
        if (s.reps) e.reps = s.reps
        if (s.kg) e.kg = s.kg
        return e
      }),
    }],
  }
}

export const eChallenge = (workout) => !!workout?.sections?.challenge

// Il workout con il tempo vero nel blocco della challenge (`fatto_ms`), come lo
// scrive il server (challenge_tempo_2026-12-15.sql): la scheda lo usa subito
// dopo lo STOP, senza rileggere. Copia, mai il workout di prima modificato;
// un workout che non è della challenge, o senza blocchi, torna com'è.
export function tempoChallengeSulWorkout(workout, ms) {
  const blocchi = workout?.sections?.blocks
  if (!eChallenge(workout) || !Array.isArray(blocchi) || !blocchi[0] || !(ms > 0)) return workout
  return {
    ...workout,
    sections: { ...workout.sections, blocks: [{ ...blocchi[0], fatto_ms: ms }, ...blocchi.slice(1)] },
  }
}

// Il FUCSIA della stazione più veloce del primo in classifica: il settore viola
// della Formula 1 (committente, 15/12/2026). Un valore JS e non un token: va in
// `style` sul telefono e sulla TV, dove nessun'altra cosa usa questo colore.
export const COLORE_PIU_VELOCE = '#C125C0'

/**
 * Per ogni stazione fatta, `true` se il suo parziale batte (strettamente)
 * quello del primo in classifica (`primo`: i parziali di
 * challenge_parziali_primo). Senza il primo, o col suo parziale assente o non
 * positivo (righe manuali senza parziali), `false`: niente fucsia inventato.
 */
export function piuVelociDelPrimo(parziali, primo) {
  const p = Array.isArray(parziali) ? parziali : []
  const q = Array.isArray(primo) ? primo : []
  return p.map((x, i) => Number.isFinite(x) && Number(q[i]) > 0 && x < Number(q[i]))
}

// Il verde e il giallo dei parziali (committente, 15/12/2026), come i settori
// della Formula 1: verde se la stazione batte la stessa stazione del MIO record
// (il mio tentativo migliore finora), giallo se no. Il fucsia vince su tutti e due.
export const COLORE_MEGLIO = '#33D635'
export const COLORE_PEGGIO = '#f1c517'

/**
 * Il colore di ogni parziale: fucsia se batte il primo in classifica
 * (`piuVelociDelPrimo`), se no verde o giallo contro il mio `record` (i parziali
 * del mio tentativo migliore prima di questo). Senza un riferimento — primo
 * tentativo, record senza parziali — `null`: il colore normale, niente inventato.
 */
export function coloriParziali(parziali, primo, record) {
  const p = Array.isArray(parziali) ? parziali : []
  const r = Array.isArray(record) ? record : []
  const veloci = piuVelociDelPrimo(p, primo)
  return p.map((x, i) => {
    if (veloci[i]) return COLORE_PIU_VELOCE
    if (!Number.isFinite(x) || !(Number(r[i]) > 0)) return null
    return x < Number(r[i]) ? COLORE_MEGLIO : COLORE_PEGGIO
  })
}

// Per quanto il tempo fucsia resta in evidenza dopo «Avanti».
export const LAMPO_MS = 5000

/**
 * La stazione appena chiusa da far lampeggiare in fucsia, o `null`: l'ultima
 * dei `parziali`, se batte il primo e se dalla sua fine (il tempo totale meno
 * la somma dei parziali) sono passati meno di LAMPO_MS. Si calcola dal tempo
 * che il telefono e la TV hanno già, senza timer: una TV aperta a metà prova
 * non fa lampeggiare una stazione vecchia.
 */
export function lampoVeloce(parziali, primo, trascorsoMs) {
  const p = Array.isArray(parziali) ? parziali : []
  if (p.length === 0) return null
  const ultima = p.length - 1
  if (!piuVelociDelPrimo(p, primo)[ultima]) return null
  const somma = p.reduce((t, x) => t + (Number(x) || 0), 0)
  const dalla = (Number(trascorsoMs) || 0) - somma
  return dalla >= 0 && dalla < LAMPO_MS ? ultima : null
}

// '7:05.34' sotto l'ora, '1:02:05.34' sopra: coi centesimi (dal 15/12/2026, prima
// i decimi). Si troncano, mai per eccesso.
export function formatTempoChallenge(ms) {
  const centesimi = Math.floor(Math.max(0, Number(ms) || 0) / 10)
  const c = String(centesimi % 100).padStart(2, '0')
  const s = Math.floor(centesimi / 100) % 60
  const m = Math.floor(centesimi / 6000) % 60
  const h = Math.floor(centesimi / 360000)
  const ss = String(s).padStart(2, '0')
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}.${c}`
  return `${m}:${ss}.${c}`
}

// Quanto fare in una stazione, da leggere: '500m' → '500 m'; 50 con 20 kg → '50 · 20 kg'.
// Lo mostrano il cronometro del telefono e la TV.
export const quantoStazione = (s) => (s.metri
  ? s.metri.replace(/^(\d+)\s*m$/, '$1 m')
  : [s.reps, s.kg ? `${s.kg} kg` : null].filter(Boolean).join(' · '))

// 'Mario','Rossi' → 'M. R.'; un solo nome → 'M.'; vuoti → '—'.
export function iniziali(nome, cognome) {
  const lettere = [nome, cognome]
    .map((t) => String(t ?? '').trim())
    .filter(Boolean)
    .map((t) => `${Array.from(t)[0].toUpperCase()}.`)
  return lettere.length ? lettere.join(' ') : '—'
}

// La sigla dell'avatar in classifica, dal nome che la classifica mostra
// (15/12/2026): «Mario Rossi» → «MR», «M. R.» → «MR», «SESPO» → «SE»,
// «Giulia (ospite)» → «GO»; vuoto o «—» → «?». Al massimo due lettere.
export function siglaClassifica(nome) {
  const parole = String(nome ?? '').split(/[\s.()]+/).map((p) => p.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)
  if (parole.length === 0) return '?'
  const lettere = parole.length === 1 ? Array.from(parole[0]).slice(0, 2) : parole.slice(0, 2).map((p) => Array.from(p)[0])
  return lettere.join('').toUpperCase()
}

// La ricerca in classifica (committente, 15/12/2026): le righe il cui nome
// contiene il testo, senza badare a maiuscole e accenti («nicolo» trova
// «Nicolò»); ogni parola cercata deve esserci («mario ro» trova «Mario Rossi»).
// Le righe restano com'erano, posizione compresa. Testo vuoto = nessun filtro.
const pulisci = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function cercaInClassifica(righe, testo) {
  const parole = pulisci(testo).split(/\s+/).filter(Boolean)
  if (parole.length === 0) return righe
  return righe.filter((r) => { const n = pulisci(r.nome); return parole.every((p) => n.includes(p)) })
}

// L'anteprima del foglio «Come compari» (FoglioComeCompari).
/**
 * Cosa mostra l'anteprima, come la scrive `challenge_classifica`: il nome
 * scelto dallo staff vince su tutto; se no nome e cognome, o le iniziali.
 * `profilo`: { nome, cognome, nomeClassifica } o null (non letto): allora la
 * propria riga in classifica (`inClassifica`), se c'è.
 */
export function anteprimaCompari(scelta, profilo, inClassifica) {
  if (scelta.fuori) return { titolo: 'Non sei in classifica', sotto: 'Nessuno vede i tuoi tempi', sigla: '—' }
  if (profilo?.nomeClassifica) {
    return { titolo: profilo.nomeClassifica, sotto: 'Il nome che lo staff ha scelto per te', sigla: siglaClassifica(profilo.nomeClassifica), scelto: true }
  }
  const completo = profilo ? `${profilo.nome} ${profilo.cognome}`.trim() : ''
  const titolo = completo
    ? (scelta.mostra === 'iniziali' ? iniziali(profilo.nome, profilo.cognome) : completo)
    : inClassifica
  if (!titolo) return null
  return { titolo, sotto: 'Il nome che tutti vedono in classifica', sigla: siglaClassifica(titolo) }
}

// ── Il cronometro ──────────────────────────────────────────────────────────
// `ora` la passa sempre il chiamante (Date.now()): qui dentro non c'è nessun orologio.
const N_STAZIONI = 4

export const cronoNuovo = () => ({ partenza: null, parziali: [], fine: null, stazione: 0 })

export function cronoParti(c, ora) {
  if (c.partenza != null) return c
  return { ...c, partenza: ora }
}

// Quando è cominciata la stazione in corso.
const inizioStazione = (c) => c.partenza + c.parziali.reduce((a, b) => a + b, 0)

// ⚠️ Mai sotto zero: se l'orologio del telefono torna indietro (ora legale,
// sincronizzazione di rete) un parziale negativo farebbe rifiutare a
// challenge_salva tutto il tempo («parziali non validi»).
const parziale = (c, ora) => Math.max(0, ora - inizioStazione(c))

export function cronoAvanti(c, ora) {
  if (c.partenza == null || c.fine != null) return c
  if (c.stazione >= N_STAZIONI - 1) return c
  return { ...c, parziali: [...c.parziali, parziale(c, ora)], stazione: c.stazione + 1 }
}

export function cronoStop(c, ora) {
  if (c.partenza == null || c.fine != null) return c
  if (c.stazione !== N_STAZIONI - 1) return c
  return { ...c, parziali: [...c.parziali, parziale(c, ora)], fine: ora }
}

export function cronoTrascorso(c, ora) {
  if (c.partenza == null) return 0
  return Math.max(0, (c.fine ?? ora) - c.partenza)
}

export function stopArmato(c, ora) {
  if (c.partenza == null || c.fine != null) return false
  if (c.stazione !== N_STAZIONI - 1) return false
  return ora - inizioStazione(c) >= ARMO_STOP_MS
}

// «Avanti» vale? Solo a cronometro partito, prima dell'ultima stazione (lì c'è
// lo STOP) e dopo AVANTI_MIN_MS dall'inizio di quella in corso.
export function avantiPermesso(c, ora) {
  if (c.partenza == null || c.fine != null) return false
  if (c.stazione >= N_STAZIONI - 1) return false
  return ora - inizioStazione(c) >= AVANTI_MIN_MS
}

// Quale beep suona la TV fra due stati della challenge mandati dal telefono:
// gli stessi del telefono (TimerChallenge). 'corto' sugli ultimi tre secondi
// della preparazione (solo se il numero scende di UNO: un salto non suona),
// 'lungo' al via, 'finale' all'arrivo della fine. Il cambio di stazione no:
// il telefono lì vibra soltanto.
export function beepChallengeTV(prima, adesso) {
  if (!prima || !adesso) return null
  if (adesso.fase === 'fine') return prima.fase === 'fine' || prima.fase === 'classifica' ? null : 'finale'
  if (adesso.fase === 'corsa') return prima.fase === 'pronto' ? 'lungo' : null
  const p = prima.preparazione, a = adesso.preparazione
  if (p != null && a != null && p - a === 1 && a >= 1 && a <= 3) return 'corto'
  return null
}

// La classifica sulla TV a pagine: `righe` (già ordinate) a `perPagina` per volta,
// e l'indice della pagina che contiene `evidenzia` (una `chiave`, confrontata e
// mai letta: 0 se manca). Ordinamento e posizioni arrivano dal telefono.
export function paginaClassifica(righe, evidenzia, perPagina = 10) {
  const lista = Array.isArray(righe) ? righe : []
  const pagine = []
  for (let i = 0; i < lista.length; i += perPagina) pagine.push(lista.slice(i, i + perPagina))
  const indice = evidenzia == null ? -1 : lista.findIndex((r) => r.chiave === evidenzia)
  return { pagine, paginaEvidenziata: indice < 0 ? 0 : Math.floor(indice / perPagina) }
}

// Un tempo scritto a mano, 'm:ss' o 'm:ss.d' → millisecondi; illeggibile → null.
// I secondi stanno sotto i 60 e i decimi sono uno solo; un tempo a zero non è un tempo.
export function leggiTempoScritto(testo) {
  // Decimi o centesimi: '7:05.3' e '7:05.34'.
  const m = /^(\d{1,3}):([0-5]\d)(?:\.(\d{1,2}))?$/.exec(String(testo ?? '').trim())
  if (!m) return null
  const ms = (Number(m[1]) * 60 + Number(m[2])) * 1000 + Number((m[3] || '0').padEnd(2, '0')) * 10
  return ms > 0 ? ms : null
}
