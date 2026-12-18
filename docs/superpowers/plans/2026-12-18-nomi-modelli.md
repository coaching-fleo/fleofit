# Piano: un nome solo, «Modelli» (18/12/2026)

Decisione del committente, in sessione: «modello, allenamento tipo, scheletro: troppi nomi
diversi per cose simili». Una sola voce in Libreria, **Modelli**, con tre schede:

| Cosa si salva | Bottone | Scheda in Modelli |
|---|---|---|
| un blocco (Hyrox), una fase (Corsa), un gruppo (Gym) | «Salva blocco» / «Salva fase» / «Salva gruppo» | **Sezioni** |
| un workout intero (era «allenamento tipo») | «Salva allenamento» | **Allenamenti** |
| una settimana (era «scheletro») | «Salva settimana» | **Settimane** |

Scartati: «Parti» (no), «Salvati» come nome della voce (resta «Modelli»).

Solo testi e una scheda in più: tabelle, colonne, rotte interne (`/scheletri/:id`,
`?bozza_scheletro=`, `?tipo=allenamento`), chiavi del dispositivo e nomi nel codice
restano come sono. Niente migrazione.

## Passi

1. **Modelli con tre schede.** `?tipo=` accetta `settimana`. La scheda Settimane c'è solo
   con l'interruttore `scheletri` acceso; lì sparisce la fila delle categorie e c'è la
   lista che oggi sta in `Scheletri.jsx` (estratta in `ListaSettimane`). «Nuovo» apre la
   guida (`/scheletri/nuovo`).
2. **`/scheletri` rimanda** a `/modelli?tipo=settimana` (costante `ROTTA_SETTIMANE` in
   `lib/scheletri.js`); gli «indietro» e i ritorni di modifica, guida e riproposta puntano lì.
3. **Libreria e barra desktop:** niente più voce Scheletri; la riga Modelli dice
   «Sezioni, allenamenti e settimane».
4. **Testi:** «scheletro» diventa «settimana», «allenamento tipo» diventa «allenamento»,
   «modello» di un pezzo diventa blocco/fase/gruppo secondo la categoria. Il foglio di
   salvataggio: titolo «Salva allenamento», bottone «Salva».
5. **Test** aggiornati ai testi nuovi; un test nuovo per le tre schede e il rimando.
6. **Prova nel browser** (`prove-scheletri`, dati finti) a misura di telefono.
7. **Memoria:** `docs/memoria/scheletri.md` e `crea-workout.md`, la decisione e i nomi.
