# Valutazione del legittimo interesse — statistiche d'uso (PostHog)

> **BOZZA** del 10/12/2026, da far rileggere a un legale. Documento **interno**: non si
> pubblica, si conserva e si mostra al Garante se lo chiede (principio di responsabilizzazione,
> art. 5.2 GDPR). Si rifà a ogni cambio della configurazione (`docs/memoria/statistiche-uso.md`).

| | |
|---|---|
| Titolare | Federico Leo (PUSHFIT), Via Altaguardia 3, 20135 Milano, P.IVA 12721740962 |
| Trattamento | Statistiche d'uso dell'app PUSHFIT (iOS, Android, web) con PostHog |
| Base giuridica | Legittimo interesse, art. 6.1.f GDPR |
| Fornitore | PostHog, Inc. — responsabile del trattamento (art. 28), server UE (Francoforte) |
| Data / versione | 10/12/2026 · v1 |
| Prossima revisione | a ogni modifica degli eventi o delle opzioni, e comunque entro 12 mesi |

## 1. Test della finalità — l'interesse è legittimo?

**Interesse:** capire quali funzioni dell'app si usano e dove l'interfaccia crea difficoltà
(percorsi abbandonati, tocchi ripetuti, errori mostrati), per correggerla e migliorarla.

- È un interesse **lecito, concreto e attuale**: l'app è in sviluppo continuo, usata da coach e
  atleti, e oggi non c'è alcun modo di sapere dove le persone si bloccano.
- Va **anche a vantaggio degli interessati**: un'app più facile e con meno errori.
- **Esclusi** esplicitamente: marketing, pubblicità, profilazione delle persone, vendita o
  cessione dei dati, decisioni su singoli utenti.

**Esito:** superato.

## 2. Test della necessità — servono davvero questi dati?

- Senza misurare non si sa quali funzioni vengono usate né dove ci si blocca: le segnalazioni
  spontanee sono rare e non dicono quanti hanno lo stesso problema.
- **Alternative considerate:**
  - *Chiedere agli utenti (sondaggi, interviste):* utile ma parziale, non vede i percorsi interrotti.
    Resta come complemento.
  - *Statistiche con consenso e banner:* raccoglierebbero dati più ricchi, quindi più invasivi; e il
    consenso porterebbe numeri parziali e distorti.
  - *Nessuna misura:* lascerebbe i problemi invisibili.
- **Minimizzazione applicata** (il minimo che serve allo scopo):
  - elenco **chiuso** di eventi, filtrato due volte prima di uscire dal dispositivo; tutto il resto è scartato;
  - schermate indicate solo come **tipo di pagina**, mai con l'indirizzo o gli id;
  - **niente** nome, email, id utente, testi scritti, valori di salute (RPE, sonno, dolori, note);
  - **niente** identify, profili persona, session replay, autocapture, heatmap, modello del
    dispositivo, referrer, parametri delle campagne;
  - sistema operativo con la sola versione principale; ruolo ridotto ad atleta / coach / ospite
    (gli amministratori, pochissimi, contano come coach);
  - **niente scritto sul dispositivo**: identificativo casuale in memoria, nuovo a ogni apertura;
  - **IP scartato** dal server, nessuna posizione ricavata (GeoIP spento);
  - conservazione **3 mesi** (PostHog cancella una volta al mese: al più circa 4 mesi).

Impostazioni di PostHog verificate nel pannello il 10/12/2026: «Discard client IP data» acceso,
GeoIP in pausa, conservazione 3 mesi, session replay, autocapture, heatmap, web vitals e dead
clicks spenti, DPA firmato.

**Esito:** superato.

## 3. Test del bilanciamento — prevalgono i diritti delle persone?

### Natura dei dati
Dati di utilizzo dell'app, **pseudonimi**: dentro una sessione gli eventi sono legati da un
identificativo casuale. Non sono anonimi in senso stretto perché, incrociando ruolo, orario e i
registri degli accessi, il titolare potrebbe in teoria risalire a una persona. Non lo fa e non
conserva nulla che lo renda pratico. **Nessun dato di salute**, anche se l'app ne tratta in altre parti.

### Aspettative ragionevoli
Chi usa un'app si aspetta che il fornitore ne misuri il funzionamento in forma aggregata, purché
non lo segua fuori dall'app, non ne faccia pubblicità e non legga i suoi contenuti. Il trattamento
è descritto in modo chiaro nell'informativa (sezione 14).

### Impatto possibile
| Rischio | Probabilità | Gravità | Misure |
|---|---|---|---|
| Re-identificazione di una persona | bassa | bassa | niente id duraturi, IP scartato, ruoli larghi, nessun incrocio fatto |
| Dati di salute finiti negli eventi | molto bassa | alta | elenco chiuso, nessun testo libero, filtro in uscita con test automatici |
| Uso dei dati da parte di PostHog per scopi suoi | bassa | media | DPA (art. 28), server UE |
| Accesso da autorità USA alla società madre | bassa | bassa | dati pseudonimi e poveri; PostHog Inc. **iscritta al Data Privacy Framework** UE-USA (attiva, dati non-HR coperti, verificato il 10/12/2026 su dataprivacyframework.gov, prossima ricertificazione 03/10/2027) |
| Utenti vulnerabili (atleti 14-17 anni) | — | bassa | stesso trattamento minimo, nessuna profilazione |

### Garanzie per le persone
- **Opposizione** (art. 21) in un tocco: Impostazioni → Privacy → «Statistiche d'uso»; con il no
  non parte niente e la libreria non si scarica.
- Rispetto del segnale del browser (Global Privacy Control / Do Not Track), anche senza account.
- Interruttore remoto per spegnere tutto, per tutti, in ogni momento.
- Account dimostrativo e ambiente di prova esclusi.

**Esito:** l'impatto è basso e le garanzie lo riducono ancora; l'interesse del titolare **non è
superato** dai diritti e dalle libertà degli interessati.

## 4. ePrivacy (art. 122 Codice privacy)

L'app legge dal dispositivo poche informazioni tecniche (sistema operativo, versione) e tiene un
identificativo in memoria. Secondo le linee guida cookie del Garante (10/06/2021) gli strumenti
di statistica ridotti al minimo, per un solo servizio, con potere identificativo ridotto e senza
incroci da parte del fornitore, sono assimilati a quelli tecnici: **niente consenso preventivo**,
basta l'informativa. Le condizioni che lo reggono sono elencate in `docs/memoria/statistiche-uso.md`
(«Niente banner»). Il segno temporaneo in sessionStorage per l'accesso con Google, unica scrittura
sul dispositivo fatta per misurare, è stato tolto il 10/12/2026.

## 5. Conclusione

Il trattamento può basarsi sul legittimo interesse, **a condizione che**:
1. resti firmato il DPA con PostHog (firmato e salvato il 10/12/2026) e PostHog resti iscritta al Data Privacy Framework;
2. la configurazione resti quella descritta (nessun session replay, identify, autocapture);
3. l'informativa venga pubblicata **prima** di accendere la misurazione per tutti;
4. la valutazione venga rifatta se cambiano eventi, opzioni o fornitore.

Firma del titolare: ____________________ Data: ____________
