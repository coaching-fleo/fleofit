// capitolo1.js — il capitolo 1 del tutorial del coach, «Il primo allenamento»
// (spec 2026-12-19-tutorial-coach §3). Solo dati: i passi in fila, come li
// legge il regista (Tutorial.jsx). Pigro: lo carica `caricaCapitolo.js`.
//
// · `guida`: il `data-guida` del tasto. Due nomi = il primo che si vede: serve
//   quando il tocco apre un foglio e il buco deve seguirlo (il foglio dei
//   parametri del blocco, quello dell'esercizio, «Procedi» dopo aver scelto
//   Marco). Telefono e PC usano gli STESSI nomi: Navbar e BarraAlta non ci
//   sono mai insieme. Sul PC «Libreria» non c'è: si accende la pillola
//   «Modelli» (`nav-modelli`), e il titolo del passo dice quella.
// · `contesto.desktop`: la barra del PC; senza, lo dice la classe `desktop` su
//   <html>, che App.jsx accende con la barra in alto.
// · `finito(evento)`: per i «fai». Eventi da `segnalaTutorial` (tutorialEventi.js)
//   e `{ tipo: 'rotta', pathname }` dal regista a ogni cambio di pagina.
// · Il codice d'invito sta in Impostazioni (riga «Codici invito»), non in
//   Atleti: il coach ci va toccando l'ingranaggio della Home (sul PC il cerchio
//   con le iniziali), `nav-impostazioni`, e da lì va agli Atleti.
// · L'IA: `contesto.iaAbilitata === false` cambia il passo 9 (il regista lo
//   chiede a `iaAbilitataOra` e ricostruisce i passi quando arriva la risposta;
//   finché non c'è vale «accesa», come in useIaAbilitata).
// · Mai bloccati (20/12/2026): `ritorno` è il passo che apre il foglio del tasto
//   («Riportami lì» rifà quello), `saltaFinoA` il primo passo dopo quelli che
//   dipendono da questo («Salta questo passo» arriva lì). Senza il builder o
//   senza una disciplina non c'è niente da costruire né da salvare: si salta a
//   Marco. Senza un blocco, tipo ed esercizio non esistono: si salta all'IA.
// · I testi: ogni «fai» nomina il tasto con la parola sullo schermo, e il testo
//   sta in 90 caratteri (il fumetto è largo 300). Lo controlla il test.
//
// ⚠️ I nomi dei tasti li controlla Capitolo1.test.js nel sorgente: chi ne
// rinomina uno lo scopre lì.

import { NOME_APP } from '../../lib/marchio'

const rotta = (pathname) => (e) => e.tipo === 'rotta' && e.pathname === pathname
const foglio = (nome) => (e) => e.tipo === 'foglio-aperto' && e.foglio === nome
const evento = (tipo) => (e) => e.tipo === tipo

/** La barra in alto del PC è accesa? (App.jsx mette `desktop` su <html>.) */
const suDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('desktop')

/**
 * @param {string} _uid
 * @param {{ iaAbilitata?: boolean|null, desktop?: boolean }} [contesto]
 * @returns {import('../../lib/tutorial').Passo[]}
 */
export function capitolo1(_uid, { iaAbilitata = null, desktop = suDesktop() } = {}) {
  const iaSpenta = iaAbilitata === false
  return [
    {
      id: 'benvenuto', tipo: 'guarda', guida: null, rotta: '/',
      titolo: `Benvenuto in ${NOME_APP}.`,
      testo: 'Pochi minuti: crei il tuo primo allenamento e lo mandi a un atleta di prova.',
      bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
    },
    // La barra, una voce alla volta.
    { id: 'barra-home', tipo: 'guarda', guida: 'nav-home', titolo: 'Home',
      testo: 'Come stanno andando i tuoi atleti, a colpo d\'occhio.' },
    { id: 'barra-calendario', tipo: 'guarda', guida: 'nav-calendario', titolo: 'Calendario',
      testo: 'Gli allenamenti assegnati, giorno per giorno.' },
    // Crea e Atleti non si mostrano qui: li si tocca poco dopo («atleti», «crea»), e
    // lì si imparano. Il giro della barra era di cinque «Guarda» di fila (revisione UX,
    // 21/12/2026).
    desktop
      ? { id: 'barra-libreria', tipo: 'guarda', guida: ['nav-modelli', 'nav-libreria'], titolo: 'Modelli',
          testo: 'Allenamenti, settimane e sezioni che salvi per riusarli. Accanto trovi Report e Archivio.' }
      : { id: 'barra-libreria', tipo: 'guarda', guida: ['nav-modelli', 'nav-libreria'], titolo: 'Libreria',
          testo: 'I workout che hai creato, i modelli da riusare e i numeri dei tuoi atleti.' },
    // Gli inviti stanno in Atleti (21/12/2026: il tasto «Invita», con il QR, al posto di
    // «Nuovo»). Prima la guida passava da Impostazioni → Codici invito: dal 21/12 si
    // invita da dove poi l'atleta compare, e quel giro non serve più.
    {
      id: 'atleti', tipo: 'fai', guida: 'nav-atleti',
      titolo: 'Ora vai ai tuoi atleti.',
      testo: desktop ? 'Tocca Atleti nella barra in alto.' : 'Tocca Atleti nella barra in basso.',
      finito: rotta('/athletes'),
    },
    {
      id: 'invita', tipo: 'guarda', guida: 'invita-atleta',
      titolo: 'I tuoi atleti veri li inviti da qui.',
      testo: `Tocca ${desktop ? 'Invita atleta' : 'Invita'} e mandagli il link o il QR: quando si iscrive, compare qui.`,
    },
    {
      id: 'marco', tipo: 'guarda', guida: 'atleta-esempio', rotta: '/athletes',
      titolo: 'Questo è Marco.',
      // Sul PC Marco sta su questo computer, non su un telefono (prova sul PC, 21/12/2026).
      testo: `È un atleta di prova, solo su questo ${desktop ? 'computer' : 'telefono'}: gli manderai il tuo primo workout.`,
    },
    {
      id: 'crea', tipo: 'fai', guida: 'nav-crea',
      titolo: 'Crea il tuo primo workout.',
      // Sul PC il tasto ha il nome scritto: lo si dice (prova sul PC, 21/12/2026).
      testo: desktop ? 'Tocca Crea workout, il tasto giallo in alto.' : 'Tocca il tasto giallo con il +.',
      finito: rotta('/create'),
      saltaFinoA: 'marco-apri',
    },
    {
      id: 'categoria', tipo: 'fai', guida: 'categoria-hyrox',
      titolo: 'Scegli una disciplina.',
      testo: 'Tocca Hyrox, per cominciare.',
      finito: evento('categoria-scelta'),
      saltaFinoA: 'marco-apri',
    },
    // «Aggiungi blocco» → un tipo → un esercizio: un passo per tocco.
    {
      id: 'blocco', tipo: 'fai', guida: 'aggiungi-blocco',
      titolo: 'Aggiungi un blocco.',
      testo: 'Un workout Hyrox è fatto di blocchi, uno dopo l\'altro. Tocca Aggiungi blocco.',
      finito: foglio('blocco'),
      saltaFinoA: 'ia',
    },
    {
      id: 'tipo', tipo: 'fai', guida: ['parametri-blocco', 'tipo-blocco'],
      // Un titolo che vale per tutti e due i fogli: «Scegli il tipo» restava anche sopra i tempi
      // (prova sul telefono, 21/12/2026).
      titolo: 'Il tuo primo blocco.',
      testo: 'Tocca EMOM, per esempio, poi regola i tempi e tocca Aggiungi blocco.',
      // Con i tempi aperti il tipo è già scelto: il fumetto dice il passo dopo (21/12/2026).
      testoPer: {
        'tipo-blocco': 'Tocca EMOM, per esempio: un esercizio a ogni minuto.',
        'parametri-blocco': 'Regola i tempi, se vuoi, poi tocca Aggiungi blocco.',
      },
      finito: evento('blocco-aggiunto'),
      ritorno: 'blocco', saltaFinoA: 'ia',
    },
    {
      id: 'esercizio', tipo: 'fai', guida: ['scegli-esercizio', 'aggiungi-esercizio'],
      titolo: 'Aggiungi un esercizio.',
      testo: 'Tocca Esercizio, scegli il movimento e poi tocca Aggiungi esercizio.',
      // Il foglio dei movimenti è a tutto schermo: lì il fumetto sta in basso, e corto
      // («l'hint copre troppo», il committente, 21/12/2026).
      testoPer: {
        'aggiungi-esercizio': 'Tocca + Esercizio: si apre la lista dei movimenti.',
        'scegli-esercizio': 'Scegli un movimento, poi tocca Aggiungi esercizio.',
      },
      finito: evento('esercizio-aggiunto'),
      saltaFinoA: 'ia',
    },
    {
      id: 'ia', tipo: 'guarda', guida: 'genera-ia',
      titolo: iaSpenta ? 'L\'IA si attiva quando ti abilitiamo.' : 'L\'IA lo scrive per te.',
      testo: iaSpenta
        ? 'Intanto scrivi i workout a mano, come hai appena fatto.'
        : 'Le descrivi a parole l\'allenamento che vuoi e lei prepara i blocchi.',
    },
    {
      id: 'salva', tipo: 'fai', guida: 'salva-workout',
      titolo: 'Salva il workout.',
      testo: 'Tocca Salva workout. Il nome lo sceglie l\'app dai blocchi, ma puoi cambiarlo.',
      finito: evento('salvato'),
      saltaFinoA: 'marco-apri',
    },
    // «Assegna» → Marco → oggi.
    {
      id: 'assegna', tipo: 'fai', guida: 'assegna',
      // Salvato il workout, prima lo si guarda un attimo; poi il velo sfuma (21/12/2026).
      pausa: 1600,
      titolo: 'Assegnalo a Marco.',
      // Sul telefono il tasto è un quadrato con l'icona delle persone, senza scritta: il testo
      // dice com'è fatto e il suo nome, che sul PC si legge (prova sul telefono, 21/12/2026).
      testo: 'Tocca Assegna ad atleta, il tasto con le persone.',
      finito: foglio('assegna'),
      saltaFinoA: 'marco-apri',
    },
    {
      id: 'assegna-marco', tipo: 'fai', guida: ['assegna-procedi', 'assegna-esempio'],
      titolo: 'Scegli Marco.',
      testo: 'Toccalo nella lista, poi tocca Procedi.',
      testoPer: {
        'assegna-esempio': 'Toccalo nella lista.',
        'assegna-procedi': 'Marco è scelto: tocca Procedi.',
      },
      finito: foglio('assegna-quando'),
      ritorno: 'assegna', saltaFinoA: 'marco-apri',
    },
    {
      id: 'assegna-oggi', tipo: 'fai', guida: 'assegna-oggi',
      // «Per oggi va bene» si leggeva come «per oggi può andare» (prova sul telefono, 21/12/2026).
      titolo: 'Lo assegni per oggi.',
      testo: 'La data è già impostata: tocca Conferma.',
      finito: (e) => e.tipo === 'assegnato',
      ritorno: 'assegna',
    },
    // Dopo l'assegnazione si va da Marco a mano, senza teletrasporti, e si vede il
    // workout dai due lati: il suo calendario, poi la sua Home (il committente,
    // 21/12/2026: «non ho capito che cosa stai mostrando»). Percorso scritto:
    // docs/memoria/tutorial-percorso.md.
    {
      id: 'marco-apri', tipo: 'fai', guida: 'nav-atleti', pausa: 1200,
      titolo: 'Fatto: Marco ce l\'ha.',
      testo: 'Ora lo ritroviamo nella sua scheda: tocca Atleti.',
      finito: rotta('/athletes'),
    },
    {
      id: 'marco-tocca', tipo: 'fai', guida: 'atleta-esempio',
      titolo: 'Apri Marco.',
      testo: 'Tocca il suo nome: si apre la sua scheda.',
      finito: rotta('/athletes/esempio'),
    },
    {
      id: 'marco-calendario', tipo: 'guarda', guida: ['calendario-oggi', 'calendario-atleta'],
      titolo: 'Eccolo nel calendario di Marco.',
      testo: 'Oggi c\'è il workout che gli hai appena assegnato.',
    },
    {
      id: 'come-atleta', tipo: 'fai', guida: 'guarda-come-atleta',
      titolo: 'E Marco, cosa vede?',
      testo: 'Tocca Guarda come lo vede l\'atleta: è la sua Home, sul suo telefono.',
      finito: rotta('/athletes/esempio/come-atleta'),
    },
    {
      id: 'fine', tipo: 'guarda', guida: null, velo: false,
      titolo: 'Il tuo primo workout è arrivato a Marco.',
      testo: 'Questa è la sua Home: lo trova qui, oggi. Il primo capitolo è finito.',
      bottoni: [{ etichetta: 'Programma una settimana', azione: 'capitolo2' }, { etichetta: 'Più tardi', azione: 'piu_tardi' }],
    },
  ]
}
