# La sfumatura «c'è altro sotto» nei fogli del builder — progetto breve

16/12/2026, scelta del committente dopo la prova in localhost (copia `fleofit-app-prove-scorri`).

## Perché
Sui telefoni bassi (iPhone SE, mini, Android piccoli) i fogli del builder sembrano finiti dove
in realtà continuano: le barre di scorrimento sono nascoste in tutta l'app, e il pulsante fisso
in fondo («Aggiungi fase», «Aggiungi esercizio»…) con la sua riga sembra la fine della pagina.
Esempio: in «Nuova fase» il righello del passo arriva al pulsante, e intensità e note stanno
sotto senza che niente lo dica.

## Obiettivo
Quando sotto il bordo c'è ancora contenuto, una sfumatura scura sul fondo dell'area che scorre
fa vedere il contenuto tagliato. Sparisce quando si arriva in fondo; su un telefono alto, dove
tutto ci sta, non compare mai.

Non obiettivi: non si cambia il layout dei fogli, non si rimostrano le barre di scorrimento.

## Approcci considerati
- **A. Sfumatura più pillola «Altro sotto»** con la freccia (tocco = scorre giù). Provata, scartata dal committente.
- **B. Solo sfumatura** — **scelta del committente**.
- C. Compattare i fogli per farli stare in uno schermo piccolo: scartata, ogni telefono è
  diverso e con le ripetute il foglio cresce comunque.

## Come
- `src/lib/altroSotto.js`: la regola pura (c'è altro se mancano più di 12px alla fine), con test.
- `src/components/SfumaturaSotto.jsx`: ultimo figlio del contenitore che scorre, `sticky` in
  fondo e alto zero; ascolta lo scorrimento del genitore, il suo ridimensionamento e i cambi del
  contenuto. Il colore del fondo si passa (`#0B0B0B` fogli a pagina intera, `#141416` fogli dal
  basso, `#1e1e1e` card). Non intercetta i tocchi.
- Dove: Nuova fase (corsa), scelta dell'esercizio (Hyrox), i fogli Gym (cornice `Foglio` di
  `CreaGym`), «Aggiungi Blocco» e «Genera con IA». Vale anche su desktop (stessi componenti).
