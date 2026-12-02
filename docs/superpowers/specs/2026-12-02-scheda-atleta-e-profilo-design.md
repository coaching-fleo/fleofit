# Scheda atleta (coach) e profilo (atleta) — design

Data: 02/12/2026 · Stato: approvato dal committente il 02/12/2026 · Bozze: `.superpowers/brainstorm/…/scheda-e-profilo-v4.html` (locali, fuori da git)

## Perché

Sul telefono la testata con la foto (`TestataAtleta`, 312px + safe area, dal 25/11/2026)
occupa quasi tutto il primo schermo. Il coach apre la scheda di un atleta per capire
**se segue il programma**, e quella risposta oggi sta sotto la foto. Il committente
vuole:

- **la scheda vista dal coach** (`/athletes/:id`) come un cruscotto a riquadri (riferimento:
  lo screen «MotionIQ»), molto simile alla Home dell'atleta, con **la settimana in cima**;
- **il profilo dell'atleta** (`/profile`) **basic**, come lo screen «Profile» chiaro: titolo,
  avatar tondo, nome, gruppi di righe con icona e freccia.

**Dove va il profilo** (committente, 02/12/2026): la Home sta diventando il vero «profilo»
dell'atleta, dove stanno i dati (note, storico, segna fatto). `/profile` è la pagina delle
**informazioni e dell'account**: in futuro ci passerà anche la gestione dell'abbonamento
all'app. Le righe dati di oggi («Come sto andando», «Prossimi», «Record») vanno bene **per
ora**; chi aggiunge cose qui le pensa come account, non come cruscotto.

## Obiettivi

1. Coach, telefono: in due secondi, senza scorrere, si vede la settimana dell'atleta
   (lunedì–domenica, ogni workout col suo stato) e quanto segue il programma.
2. Atleta, `/profile`: una pagina corta e ordinata; i dati stanno dietro le righe.
3. Nessuna perdita di funzioni: tutto ciò che oggi si fa dalla scheda si fa ancora.

## Non obiettivi

- **Il desktop non cambia** (né scheda coach né profilo: il desktop è solo coach,
  memoria «Desktop solo coach»).
- Nessun dato nuovo, **nessuna migrazione** (schema congelato, §0-bis). Tutto ciò che si
  mostra è già calcolato in `AthleteDetail` / `src/lib/andamento.js`.
- Non si tocca la scheda workout, né la Home (salvo la prop opzionale di `SettimanaInVista`).
- Niente navigazione fra settimane nella scheda coach (per oltre c'è il calendario sotto).

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- **Fogli dal basso**: il committente non li vuole qui. Ogni riga del profilo apre una
  **pagina**.
- **Emoji o icone colorate** nelle righe: solo **Lucide** (`lucide-react`, già nel progetto),
  monocolore.
- Tema chiaro: gli screen di riferimento sono chiari, l'app resta scura con la palette del §6.
- Una foto grande in cima, di nuovo.

## Approcci considerati

- **A. Una pagina, due impaginazioni + sotto-pagine dello stesso componente** — *scelto.*
  `AthleteDetail` continua a caricare i dati una volta; il ramo coach-telefono monta la
  nuova scheda, il ramo `/profile` monta il nuovo profilo, e le sotto-pagine
  `/profile/<sezione>` sono rotte che montano lo stesso `AthleteDetail` e mostrano solo
  quella sezione. Dati in un posto, indietro e link nativi.
- B. Ogni sotto-pagina componente a sé, con il suo caricamento — scartato: duplica la logica
  di carico che il progetto sta togliendo dai file grandi.
- C. Solo altri rami `isOwnProfile` nel file attuale — scartato: intreccia ancora di più due
  viste che il committente vuole diverse.
- (Fogli dal basso al posto delle sotto-pagine — scartato dal committente.)

## 1. Scheda atleta vista dal coach (telefono)

Ordine dall'alto (bozza a sinistra):

1. **Testata compatta** (sostituisce `TestataAtleta` solo sul telefono): bottone vetro
   indietro · avatar tondo 52px con bordo giallo · nome (`<h1>`, i test lo cercano lì) e
   sotto anagrafica + icone social piccole (`IconaSocial`) · bottone vetro «…» (il menu di
   oggi, `vociMenu`, invariato). La pillola «In pausa» resta, sotto il nome. Senza foto:
   monogramma nel tondo; un tocco sul tondo vuoto apre «Modifica scheda» (oggi è la
   pillola «Aggiungi foto»). Testo della pausa (`pausaAtleta.testo`) sotto, come ora.
2. **La settimana**: `SettimanaInVista` (la rotaia della Home), **lunedì–domenica**, si apre su
   oggi. Mostra **tutti** i workout dell'atleta del giorno scelto (fatti, da fare, saltati),
   ognuno con la barra della categoria e lo stato. È già montata come prova
   (`pSettimana`, 01/12/2026): oggi filtra le voci a quelle con data; va controllato che
   passi lo stato giusto (Fatto / Da fare / Saltato) e, se serve, RPE nella riga sotto.
   **Le azioni di «Oggi» passano qui**: sulle righe, a destra, gli stessi bottoni di
   `RigaProssimo` — Nota (apre sotto la riga nota scritta e vocale, `ProssimoConNota`),
   Sposta (solo se `spostabile`), Elimina, **e Segna fatto / Fatto** (`onToggleStatus`, quello
   di `TodayAthleteWorkoutCard`: deciso dal committente). Il tocco sulla riga apre il workout.
   **«Saltato»** non esiste nel database: si ricava, `status = 'pending'` con data **prima di
   oggi**; oggi resta «Da fare».
   Più di 4 workout in un giorno: per la scheda si passa un `massimo` alto (nessun «Tutti i N»
   che non porta da nessuna parte). Solo la settimana corrente, niente frecce (deciso).
   ⚠️ Le azioni arrivano a `SettimanaInVista` con un **render-prop della riga** passato da
   `AthleteDetail`: `SettimanaInVista` non importa niente della scheda (il chunk della Home,
   `HomeChunk.test.jsx`, resta leggero).
   → `SettimanaInVista` ha bisogno di un modo per ricevere queste azioni per riga (prop
   nuova, opzionale: la Home non la passa e non cambia).
3. **Riquadro largo «Segue il programma»**: aderenza % grande, tacche, «12 su 14 fatti ·
   ultimi 30 giorni».
4. **Riquadri a due colonne**: Obiettivo (giorni alla gara, tocco apre la gara; assente
   senza gara) · Sforzo medio (RPE + barra delle fasce) · Carico 4 settimane (delta % +
   quattro barre) · Come sta oggi (le quattro risposte di `come_stai`; assente se non ha
   risposto) · Recupero Garmin, largo (solo se `riepilogo` esiste). Volume: dentro il
   riquadro Carico come riga sotto, o riquadro suo — scelta del builder. La frase di
   `andamento.frase` (la riga «caricare o scaricare») resta visibile: sotto i riquadri, una
   riga di testo.
   Un riquadro assente non lascia un buco: la griglia si richiude. Con zero assegnati negli
   ultimi 30 giorni il riquadro «Segue il programma» mostra «—» e «niente assegnato» (mai 0%).
   Le «tacche» sono le dieci di `Tacche` in `SchedaAtletaUI` (aderenza / 10).
5. Poi, in colonna come oggi: **Prossimi allenamenti** + calendario (`pPiano`), gruppo
   Scarpe/Team/Gruppi/Coach (`pProfilo`), «Dalle note», Storico e Record (`pStoricoRecord`).
6. **La sezione «Oggi» (`pOggi`) sparisce sul telefono** — oggi è già nella settimana.
   `TodayAthleteWorkoutCard` resta per il desktop.
7. Barra in basso Assegna / + invariata.

## 2. Profilo dell'atleta (`/profile`, telefono)

Bozza a destra (v4). Dall'alto:

1. Riga titolo: «Profilo». **Niente «⋮»** per l'atleta: il suo menu aveva solo «Modifica
   scheda», che ora sta sulla matita e nella riga (scelta di Claude).
2. Avatar tondo ~96px al centro, con un bollino giallo con la matita (Lucide `Pencil`) che
   apre la modale «Modifica scheda» di oggi (foto, dati, Instagram, Strava). Senza foto:
   monogramma.
3. Nome, e sotto una riga grigia: il nome del coach (`coachSalvato` / `leggiMioCoach` di
   `src/lib/coach.js`: una chiamata in più a `mio-coach`, nessuna migrazione), se c'è.
4. **«Dal tuo coach»**: se c'è `pausaAtleta.testo` (la nota del coach, mai `athlete.notes`
   grezzo), un riquadro piccolo sotto il nome (deciso). Senza nota, niente.
   Social e anagrafica (età, altezza, peso) **non** sono in pagina: stanno in «Modifica
   profilo» (deciso).
5. **Gruppo «Il mio allenamento»** (superficie `#18181b`, raggio 24, titolo del gruppo,
   righe: icona Lucide grigio chiaro in cerchio `#232327` · etichetta · `ChevronRight`):
   - Come sto andando → `/profile/andamento`: «Come stai andando» (CardAnalisi) + Recupero
   - Prossimi allenamenti → `/profile/prossimi`: obiettivo (CardObiettivo), oggi, prossimi
   - Storico → **`/storico`**, la pagina che l'atleta ha già (deciso: niente doppione)
   - Personal record → `/profile/record`: i record + «Aggiungi personal record»
   - Le mie scarpe → la pagina `/scarpe` che esiste già; la riga c'è solo se
     l'interruttore `scarpe` è acceso per lui (oggi `conScarpe`)
   - Aggiungi allenamento libero → apre la modale di oggi (è una modale, non un foglio)
6. **Gruppo «Account»**: Modifica profilo (stessa modale del punto 2) · Impostazioni
   (`/settings`).
7. Niente foto di sfondo, niente numeri in fila.

**Le sotto-pagine** `/profile/:sezione` (`andamento`, `prossimi`, `record`): rotte nuove in
`App.jsx` che montano `AthleteDetail`. ⚠️ Il parametro si chiama `sezione`, **non** `id`
(`id = paramId || user?.id` leggerebbe «andamento» come un atleta). La voce «Profilo» della
navbar resta accesa sulle sotto-pagine (prop `anche` o `NavLink` senza `end`); in testa una riga con bottone vetro indietro (torna a `/profile`) e il
titolo della sezione; sotto, solo quel pezzo (`pDati`, `pObiettivo`+`pOggi`+`pPiano`,
storico aperto, record aperti). Una sezione sconosciuta torna a `/profile` con `replace`. La voce
«Profilo» della navbar resta attiva anche sulle sotto-pagine.

Le sotto-pagine esistono **solo per l'atleta**: uno staff che finisce su `/profile/...` è
rimandato (`replace`) a `/profile`, che per lui resta com'è oggi.

## Vincoli

- Colori §6 invariati; superfici e raggi già in uso (`SUPERFICIE`, `TitoloSezione`).
- Componenti nuovi di sola presentazione in `SchedaAtletaUI.jsx` (o un file `ProfiloAtletaUI.jsx`
  se cresce troppo): niente `supabase` né effetti di rete.
- Tasto indietro Android: le sotto-pagine sono rotte, quindi funziona già; il bottone
  indietro ha `aria-label` «Torna indietro».
- Test esistenti della scheda (`src/pages/__tests__/SchedaAtleta*.test.jsx`,
  `AthleteDetail*.test.jsx`, `NavigazioneApp.test.jsx`) vanno tenuti verdi o aggiornati
  dicendo perché. In particolare: il nome è un `<h1>`; l'atleta su `/profile` non ha una
  regione «Calendario»; «Come sta andando» è un `<h2>` con «30 giorni» a parte.
- `SettimanaInVista` è condivisa con la Home e `HomeRiepilogoTelefono`: le modifiche sono
  solo aggiunte opzionali.
- Memoria da aggiornare: `docs/memoria/scheda-atleta.md` (nuova sezione) e `DESIGN.md`,
  «La scheda atleta».

## Lasciato al builder

- Misure esatte, spaziature, animazioni (entrata `.cascata` come nel resto dell'app).
- Dove sta il volume (riquadro o riga nel Carico).
- Icone Lucide precise per ogni riga (proposta: `TrendingUp`, `CalendarDays`, `FolderArchive`,
  `Trophy`, `Footprints`, `Plus`, `Pencil`, `Settings`).
- Come `SettimanaInVista` riceve le azioni per riga (render-prop o oggetto azioni).
