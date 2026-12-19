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
//   Atleti: il passo 5 porta lì.
// · L'IA: `contesto.iaAbilitata === false` cambia il passo 9 (il regista lo
//   chiede a `iaAbilitataOra` e ricostruisce i passi quando arriva la risposta;
//   finché non c'è vale «accesa», come in useIaAbilitata).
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
      testo: 'In due minuti crei e assegni il tuo primo allenamento.',
      bottoni: [{ etichetta: 'Iniziamo', azione: 'avanti' }, { etichetta: 'Salta', azione: 'salta' }],
    },
    // La barra, una voce alla volta.
    { id: 'barra-home', tipo: 'guarda', guida: 'nav-home', titolo: 'Home',
      testo: 'Come stanno andando i tuoi atleti, a colpo d\'occhio.' },
    { id: 'barra-calendario', tipo: 'guarda', guida: 'nav-calendario', titolo: 'Calendario',
      testo: 'Gli allenamenti assegnati, giorno per giorno.' },
    { id: 'barra-crea', tipo: 'guarda', guida: 'nav-crea', titolo: 'Crea',
      testo: 'Il tasto giallo crea un workout nuovo.' },
    { id: 'barra-atleti', tipo: 'guarda', guida: 'nav-atleti', titolo: 'Atleti',
      testo: 'I tuoi atleti, ognuno con la sua scheda.' },
    desktop
      ? { id: 'barra-libreria', tipo: 'guarda', guida: ['nav-modelli', 'nav-libreria'], titolo: 'Modelli',
          testo: 'Allenamenti, settimane e sezioni che salvi per riusarli. Accanto trovi Report e Archivio.' }
      : { id: 'barra-libreria', tipo: 'guarda', guida: ['nav-modelli', 'nav-libreria'], titolo: 'Libreria',
          testo: 'I workout che hai creato, i modelli da riusare e i numeri dei tuoi atleti.' },
    {
      id: 'atleti', tipo: 'fai', guida: 'nav-atleti',
      titolo: 'Ecco i tuoi atleti.',
      testo: 'Tocca Atleti. Per ora c\'è Marco, un atleta di esempio: ti serve per provare.',
      finito: rotta('/athletes'),
    },
    {
      id: 'marco', tipo: 'guarda', guida: 'atleta-esempio', rotta: '/athletes',
      titolo: 'Toccalo quando vuoi.',
      testo: 'Marco ha già qualche settimana di allenamenti, da guardare con calma.',
    },
    {
      id: 'codice', tipo: 'guarda', guida: 'codice-invito', rotta: '/settings',
      titolo: 'Così inviti i tuoi atleti veri.',
      testo: 'Da Codici invito mandi all\'atleta il codice o il link: si iscrive e lo trovi fra i tuoi atleti.',
    },
    {
      id: 'crea', tipo: 'fai', guida: 'nav-crea',
      titolo: 'Crea il tuo primo workout.',
      testo: 'Tocca il tasto giallo.',
      finito: rotta('/create'),
    },
    {
      id: 'categoria', tipo: 'fai', guida: 'categoria-hyrox',
      titolo: 'Scegli una disciplina.',
      testo: 'Partiamo da Hyrox.',
      finito: evento('categoria-scelta'),
    },
    // «Aggiungi blocco» → un tipo → un esercizio: un passo per tocco.
    {
      id: 'blocco', tipo: 'fai', guida: 'aggiungi-blocco',
      titolo: 'Aggiungi un blocco.',
      testo: 'Un workout Hyrox è fatto di blocchi, uno dopo l\'altro.',
      finito: foglio('blocco'),
    },
    {
      id: 'tipo', tipo: 'fai', guida: ['parametri-blocco', 'tipo-blocco'],
      titolo: 'Scegli il tipo.',
      testo: 'Per esempio un EMOM: poi regola i tempi e tocca Aggiungi blocco.',
      finito: evento('blocco-aggiunto'),
    },
    {
      id: 'esercizio', tipo: 'fai', guida: ['scegli-esercizio', 'aggiungi-esercizio'],
      titolo: 'Aggiungi un esercizio.',
      testo: 'Scegli il movimento, metti ripetizioni o metri e confermalo.',
      finito: evento('esercizio-aggiunto'),
    },
    {
      id: 'ia', tipo: 'guarda', guida: 'genera-ia',
      titolo: iaSpenta ? 'L\'IA si attiva quando ti abilitiamo.' : 'L\'IA lo scrive per te.',
      testo: iaSpenta
        ? 'Intanto scrivi i workout a mano, come hai appena fatto.'
        : 'Le dici che allenamento vuoi, a parole, e lei prepara i blocchi.',
    },
    {
      id: 'salva', tipo: 'fai', guida: 'salva-workout',
      titolo: 'Salva il workout.',
      testo: 'Il nome lo sceglie l\'app dai blocchi; se vuoi, lo cambi tu.',
      finito: evento('salvato'),
    },
    // «Assegna» → Marco → oggi.
    {
      id: 'assegna', tipo: 'fai', guida: 'assegna',
      titolo: 'Assegnalo all\'atleta di esempio.',
      testo: 'Tocca qui per scegliere a chi mandarlo.',
      finito: foglio('assegna'),
    },
    {
      id: 'assegna-marco', tipo: 'fai', guida: ['assegna-procedi', 'assegna-esempio'],
      titolo: 'Scegli Marco.',
      testo: 'Poi tocca Procedi.',
      finito: foglio('assegna-quando'),
    },
    {
      id: 'assegna-oggi', tipo: 'fai', guida: 'assegna-oggi',
      titolo: 'Per oggi.',
      testo: 'La data è già quella di oggi: tocca Conferma.',
      finito: (e) => e.tipo === 'assegnato',
    },
    {
      id: 'come-atleta', tipo: 'fai', guida: 'guarda-come-atleta', rotta: '/athletes/esempio',
      titolo: 'Ecco cosa riceve il tuo atleta.',
      testo: 'Tocca qui: vedi la Home di Marco, con il workout che gli hai appena assegnato.',
      finito: rotta('/athletes/esempio/come-atleta'),
    },
    {
      id: 'fine', tipo: 'guarda', guida: null, velo: false,
      titolo: 'Fatto.',
      testo: 'Prossimo passo: programmare una settimana intera.',
      bottoni: [{ etichetta: 'Continua', azione: 'capitolo2' }, { etichetta: 'Più tardi', azione: 'piu_tardi' }],
    },
  ]
}
