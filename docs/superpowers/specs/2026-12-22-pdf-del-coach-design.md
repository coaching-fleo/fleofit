# Il PDF dei workout, come lo vuole il coach — design breve

Data: 22/12/2026 · Stato: **approvato in sessione** («Sì, procedi», opzione B).
Amplia `2026-11-11-template-pdf-design.md`, che ammetteva solo nome e note.

## Perché
Il coach che salva il suo primo workout da solo (non nella guida) scopre che il PDF
scaricato dagli atleti può portare la sua firma. Può farlo subito o lasciar perdere.

## Cosa si personalizza
Nome in testa (60), contatti sotto il nome (100, nuovo), nota finale (600), glossario
acceso/spento (nuovo, acceso di base). Restano fissi logo PUSHFIT, colori e ordine.
Vale per tutti i PDF del coach, anche dei workout già creati.

## Quando compare
- Una volta, sopra la scheda del workout appena CREATO e già salvato. Mai prima: il
  salvataggio non aspetta la schermata.
- Con `?assegna=1` aspetta che i fogli dell'assegnazione siano chiusi.
- Mai: tutorial aperto, workout del centro, modifiche, `demo@fleofit.it` (la RLS non lo
  fa scrivere), chi non è staff.
- Coach già iscritti: una volta, al prossimo workout creato, se non hanno già una nota
  (o i contatti). Il solo nome non conta: l'ha messo la semina della migrazione.
- Lettura fallita: non compare e non si segna; si riprova al prossimo workout.
- «Non ora» o chiusura: non torna su quel dispositivo; un avviso dice dov'è in Impostazioni.

## Approcci
- A. Solo nome e nota: niente database, ma poco da personalizzare.
- **B. Più contatti e glossario (scelta)**: due colonne additive su `pdf_coach`.
- C. Anche il logo: caricamento e gestione delle immagini, rimandato.

## Vincoli
- Il PDF si esporta sempre: senza le colonne nuove si legge come prima.
- Senza le colonne nuove il salvataggio di nome e nota deve continuare a funzionare;
  se il coach ha usato i campi nuovi si dice che non sono ancora attivi, senza perderli.
- Stile della modale già in app; niente `jspdf` nella schermata (l'anteprima è HTML).
- Nello stesso lavoro: le pagine dopo la prima devono avere lo sfondo scuro.

## Aggiunta del 22/12/2026 (richiesta del committente)
«Nota finale» diventa «Note aggiuntive», testo libero. Note e glossario (anche il testo) hanno una base
e si cambiano nel singolo workout: `pdf_coach.glossario_testo` per la base, `sections.pdf` per il workout.
