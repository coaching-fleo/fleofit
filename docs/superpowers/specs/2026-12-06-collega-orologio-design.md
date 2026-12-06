# «Collega il tuo orologio» · la schermata sopra la Home

> 06/12/2026. Design breve (brainstorming in sessione). Decisioni del committente: **B** (Garmin e
> Apple Watch insieme), **A** (schermata sopra la Home).

## Perché
Garmin si collega solo da Profilo → «App e dispositivi connessi»: nessuno lo propone mai, e chi non
ci passa non scopre che l'orologio può segnare da solo gli allenamenti. Una schermata, una volta,
lo dice a tutti: a chi si iscrive subito dopo l'account, a chi ha già l'app alla prima apertura
della versione aggiornata.

## Cosa si vede
Una schermata intera (portale, sopra la Home), nello stile dei modali già presenti:
- titolo «Collega il tuo orologio», due righe su cosa fa (gli allenamenti si segnano da soli, il
  coach vede come sono andati);
- **Garmin Connect** (con la tile ufficiale, regole di marchio in `docs/memoria/garmin.md`) →
  apre il `FoglioGarmin` che c'è già, con la casella del consenso;
- **Apple Watch**, solo dove `useDispositivi` lo mostra già (iPhone, Salute disponibile,
  interruttore `apple_watch` acceso) → apre il `FoglioAppleWatch`;
- «Più tardi», e sotto «Puoi farlo quando vuoi da Profilo → App e dispositivi connessi»;
- la X con `aria-label="Chiudi"` (tasto indietro di Android, `indietroAndroid.js`).

## Quando compare
- **Una volta sola per account su quel dispositivo**: chiave `pushfit_collega_orologio_<uid>`,
  scritta appena la schermata si chiude in qualunque modo (Più tardi, X, indietro, o dopo aver
  aperto un foglio). Chi ha già l'app non ha la chiave → la vede alla prima apertura aggiornata.
  Su un telefono nuovo la rivede: è accettato, come per le notifiche.
- Solo chi `useDispositivi` lascia collegare (atleta vero; staff con profilo atleta; mai in
  «Simula atleta»).
- Solo se **nessuno** dei due è collegato (Garmin non `attivo`, Apple Watch spento). Chi è
  collegato a uno dei due: chiave scritta, mai mostrata.
- Solo con almeno un'opzione disponibile: se lo stato Garmin non si legge (rete giù, funzione
  mancante) e Apple Watch non c'è, non compare **e la chiave non si scrive** (ci riprova alla
  prossima apertura).
- Solo sulla Home (`/`): mai durante il timer, mai su un deep link a un workout, una TV, un invito.
  Su app e sito.
- **Mai insieme all'invito delle notifiche** nella stessa apertura. Dopo la registrazione
  (consenso e profilo prendono già il turno delle notifiche) la schermata deve comunque comparire.

## Come (approccio A)
Componente montato una volta in `ProtectedRoute`, accanto a `InvitoNotifiche`, caricato pigro
(il chunk `index` ha ~4 KB di margine, CLAUDE.md §2). Usa `useDispositivi` con
`riceviEsito: false`: collegamenti e fogli non si riscrivono. Logica pura (chi la vede, la chiave)
in `src/lib/collegaOrologio.js`, coperta da test. Nessuna modifica al database.

Scartati: **B** passaggio obbligato all'ingresso (avvio bloccato dalla rete, tocca il cancello
d'accesso); **C** pagina `/collega-orologio` (dirotta notifiche e link, fragile).

## Lasciato a chi costruisce
Testi esatti, come coordinare il turno con le notifiche, come attendere la prima lettura di
Garmin senza far lampeggiare la schermata. Verifica nell'ambiente di prova (`npm run demo:atleta`).
