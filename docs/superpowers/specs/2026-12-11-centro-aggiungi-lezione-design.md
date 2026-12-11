# Centro: il «+» nel giorno e il mese per spostarsi

> Disegno breve dell'11/12/2026, approvato in sessione dal committente («Sì, approvo»).
> Si appoggia a `docs/superpowers/specs/2026-12-11-centro-orario-guidato-design.md` e al suo
> piano (`docs/superpowers/plans/2026-12-11-centro-orario-guidato.md`, Task 2 e Task 5):
> **si esegue dopo** che quella migrazione è applicata e quel Task 5 è fatto.

## Perché

Dalla Home del box («Da programmare») il committente vede la settimana ma non può aggiungere
una lezione: oggi le lezioni nascono solo dalle Classi (orario fisso), e da nessuna parte c'è
scritto «Aggiungi lezione». Vuole un «+» sul giorno e un posto chiaro dove creare le lezioni.

## Obiettivi

1. **Il «+» nel giorno**, da oggi in poi, nella settimana della Home del box e della pagina del
   box, telefono e computer:
   - giorno senza lezioni: al posto di «Nessuna lezione» un riquadro tratteggiato
     «+ Aggiungi lezione»;
   - giorno con lezioni: un «+» piccolo nella testata del giorno;
   - niente nei giorni passati, niente con «Seleziona» acceso.
2. **Un solo foglio** per creare: nome, ora, durata, posti; il giorno già scelto, scritto in
   testa. In fondo la scelta **«Solo questo giorno»** (predefinita → lezione singola,
   `creaLezioneSingola`) o **«Ogni {martedì}»** (→ classe fissa con quel giorno, `salvaClasse`,
   come «Nuova classe»).
3. **Il mese per spostarsi**: toccando le date della settimana («1 – 7 dic») si apre un mese
   piccolo; ogni giorno ha un pallino giallo se ha lezioni senza workout ancora assegnabili,
   grigio se è chiuso. Un tocco porta alla settimana di quel giorno.
4. **Scheda Classi**: resta per l'orario fisso; sopra «Nuova classe» una riga: «Le lezioni di
   un giorno solo le aggiungi dal calendario, col +».

## Non obiettivi

- Una vista del mese **al posto** della settimana (il committente ha scelto di restare sulla
  settimana: nel mese non ci stanno il workout né «Scegli workout»).
- Ricorrenze diverse da «ogni settimana in quel giorno».

## Vincoli

- Dopo la ventitreesima eccezione (`centro_orario_2026-12-11.sql`) applicata. Se la lezione
  singola non è disponibile (database vecchio, `leggiChiusure` → `disponibile: false` come nel
  Task 5 dell'altro piano), il «+» non compare.
- Fogli in `CorniceFoglio`, stile del centro. Tutto dietro l'interruttore `centro`.
- Giorni in Italia (`oggiRoma()`), settimana da lunedì.

## Approcci

- **A. Riusare il «Aggiungi lezione» del Task 5 e dargli la forma decisa qui** — ✅ scelto:
  un solo foglio (`FoglioLezioneSingola`) con la scelta della ricorrenza in fondo.
- B. Due bottoni separati (lezione / classe) nel giorno: due posti per la stessa idea, scartato.
- C. Il «+» subito, prima della migrazione, solo «ogni settimana»: scartato dal committente
  («aspetto di finire la modifica del database»).

## Lasciato al costruttore

- Testi esatti, i pallini del mese (lettura delle lezioni del mese con `leggiLezioni` e delle
  chiusure con `leggiChiusure`), dove si chiude il mese piccolo (foglio o tendina).
