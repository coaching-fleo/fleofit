// C'è ancora contenuto sotto il bordo di un'area che scorre? (16/12/2026)
// Serve alla sfumatura dei fogli del builder (SfumaturaSotto): le barre di
// scorrimento sono nascoste in tutta l'app, e sui telefoni bassi un foglio
// sembrava finito dove continuava. 12px di tolleranza: iOS si ferma su valori
// frazionari, e a un pixel dalla fine la sfumatura resterebbe accesa.
export const SOGLIA_ALTRO_SOTTO = 12

export function altroSotto(el) {
  if (!el) return false
  return el.scrollHeight - el.scrollTop - el.clientHeight > SOGLIA_ALTRO_SOTTO
}
