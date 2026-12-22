# Il PDF del coach — piano

> Esecuzione: in sessione, senza subagent (il committente ha già dato il via). Niente commit: li fa lui dalla fascia.

**Goal:** proporre una volta al coach, dopo il primo workout salvato da solo, di personalizzare il PDF.
**Spec:** `docs/superpowers/specs/2026-12-22-pdf-del-coach-design.md`

## Vincoli
- Il PDF si esporta sempre; colonne nuove assenti = come prima, con i campi nuovi nascosti.
- Limiti: nome 60, contatti 100, nota 600. Solo i test toccati. Mai emoji.

## Da tenere d'occhio
1. Colonne assenti: la lettura (42703) ripiega sulle vecchie e il salvataggio non manda i campi nuovi.
2. Lettura fallita: la proposta non si apre vuota e non si segna.
3. Doppia finestra con «Assegna» o con l'invito alle notifiche: mai insieme.
4. Nome svuotato apposta dal coach: non si riempie da solo (solo se la riga non esiste).
5. Pagine 2+: fondo scuro, e il glossario mai sopra il contenuto.

## Task
- [x] 1. `supabase/schema/pdf_coach_campi_2026-12-22.sql` + `_indietro.sql`: `contatti text ≤100`, `glossario boolean not null default true`.
- [x] 2. `src/lib/templatePdf.js`: `leggiTemplatePdf` → `{nome, note, contatti, glossario}`; `leggiMioTemplatePdf` → anche `{esiste, campiNuovi, errore}`; `salvaTemplatePdf` manda i campi nuovi solo se presenti; `paginaScura(doc)`→20; `scriviContatti(doc,y,testo)`→y; `scriviNoteAggiuntive(doc,y,note,fine=240)`. `buildPDFDoc` li usa. Test: `templatePdf.test.js`, `WorkoutDetailPdf.test.jsx`.
- [x] 3. `FoglioPdf.jsx` (anteprima, contatti, glossario, `primaVolta`), `Settings.jsx`. Test: `FoglioPdf.test.jsx`, `Impostazioni.test.jsx`.
- [x] 4. `src/lib/propostaPdf.js`: `puoProporrePdf({uid,email,role,centro,tutorial})`, `segnaPropostaPdf(workoutId)`, `haPropostaPdf(workoutId)`, `chiudiPropostaPdf(uid)`, `giaPersonalizzato(letto)`; `PropostaPdf.jsx` pigro nella scheda; aggancio in `CreateWorkout.handleSave`. Test: `PropostaPdf.test.jsx`, un caso nel builder.
- [x] 5. Prova nel browser (`demo:coach`), eslint sui file toccati, memoria.
