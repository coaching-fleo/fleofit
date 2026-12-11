# Box: tasto indietro, ritorno nella settimana, profilo dell'iscritto — 11/12/2026

Breve (piccola modifica). Approvato in sessione dal committente («Sì, parti»).

## Perché
Chi gestisce il box deve muoversi senza perdere il punto: tornare dove era, e capire
per ogni iscritto **presenze e workout** (risposta del committente: «Presenze e workout»).

## Cosa
1. **Indietro dalla pagina del box** (`/centro/:id`, anche «PUSHFIT Demo Box»): torna alla
   schermata da cui si è entrati (`navigate(-1)`); la Libreria solo se non c'è una schermata
   precedente dell'app (pagina aperta da un link).
2. **Settimana → workout → indietro**: si torna alla stessa settimana e allo stesso punto
   di scorrimento. Il giorno sta già in `?giorno=`; la posizione si salva in sessionStorage
   prima di aprire il workout e si rimette dopo che le lezioni sono lette.
3. **Profilo dell'iscritto**, nuova pagina `/centro/:id/atleta/:atletaId`:
   - nome, scadenza (come oggi); al titolare restano «Ha rinnovato» e «Rimuovi dal centro»;
   - presenze dell'ultimo mese (lezioni passate con il workout segnato fatto);
   - calendario del mese, settimana da lunedì: verde = fatto, giallo = prenotato e non
     segnato (passato), grigio = futuro;
   - tocco su un giorno: classe e ora, workout, fatica (`rpeDichiarato`) e note.
   - lo apre ogni membro dello staff del box (prima solo il titolare toccava gli iscritti).

## Non-obiettivi
- Nessuna presenza «vera» (check-in): non esiste. «Presente» = workout segnato fatto.
- Nessuna modifica al database: le policy esistenti già lasciano leggere allo staff del box
  `centro_prenotazioni` e le righe `athlete_workouts` con `lezione_id` dei suoi atleti.
- Nessun allenamento personale dell'atleta fuori dal box.

## Approcci
- **Pagina nuova dentro il box** (scelto): ha un indirizzo, il tasto indietro funziona, sta
  larga su computer.
- Foglio sopra la lista: più leggero, ma un calendario mensile ci sta stretto e il ritorno
  dal workout aperto da lì perderebbe il foglio.
- Riusare `/athletes/:id`: è la scheda del personal trainer, legge dati che il coach del box
  non vede (RLS) e mostrerebbe una pagina mezza vuota.
