# Promo PUSHFIT: storyboard definitivo

44 secondi, 3840×2160, 30 fps, senza audio. Le schermate sono quelle vere dell'app con i dati finti
della demo (`catture/`). I testi a schermo sono solo quelli scritti qui.

| # | Tempo | Cosa si vede | Catture | Titolo |
|---|---|---|---|---|
| 1 | 0–5 s | Una linea gialla corre sul pavimento e colpisce la kettlebell di vetro. I filamenti si accendono uno alla volta, gli anelli scattano al loro posto, la camera attraversa il vetro. | nessuna | nessuno |
| 2 | 5–13 s | Il logo si compone lettera per lettera. Salgono il portatile (Home del coach) e il telefono (Home dell'atleta) e ruotano piano. | `desktop/home.png`, `mobile/atleta-home.png` | Allenati con un piano, **non a caso.** |
| 3 | 13–23 s | La camera entra nel portatile. Il Cash In diventa un AMRAP, poi il For Time si stacca dallo schermo e cambia posto. Stacco sull'IA: la richiesta si scrive, luce viola, arriva la corsa. | `video/A-costruttore`, `video/B-prepara-ia` | Scrivi la seduta. **O chiedila all'IA.** |
| 4 | 23–31 s | Il telefono viene avanti col timer. Il tempo esce dallo schermo come una lastra di vetro, a zero scoppiano le scintille, dal giro 3 si passa al 4. Il timer va sempre a velocità vera. | `video/C1-avvio-timer`, `video/C2-cambio-giro` | Il timer **ti guida.** |
| 5 | 31–38 s | L'atleta segna lo sforzo (8 su 10) e tocca «Fatto!». Un fascio di luce parte dal telefono e arriva al portatile: Home del coach, poi Report. | `video/D-fine-allenamento`, `video/E-coach-report` | Il coach vede **com'è andata.** |
| 6 | 38–44 s | Sorge un orizzonte di luce, la kettlebell sale come un sole. Logo, `pushfit.it`, bottone. Clic, onda di luce, nero. Il logo resta fermo almeno 2 secondi. | nessuna | Scarica l'app (bottone) |

## Attenzioni
- **Scena 3, IA**: la risposta della demo porta due avvisi in cima al foglio («Non ho capito», «Non ritrovo: 6 kg»).
  L'inquadratura sta sulla scheda della corsa, sotto y = 505 della cattura.
- **«Hyrox»** resta solo dove lo scrive l'app (la categoria): nei titoli dei workout di prova è «Ibrido».
- **Trascinamento**: l'ombra del blocco la fa la grafica, seguendo gli eventi «presa» e «rilascio» di `A-costruttore.json`.
- Sul portatile si vede un cursore, sul telefono un cerchio morbido: posizioni e istanti sono nei `.json` accanto ai video.

## Rifare tutto
```bash
PUP=<cartella con puppeteer-core e three> TMPF=<cartella temporanea> node schermate.mjs
PUP=… TMPF=… node video.mjs A 60     # e B, C, D, E
PUP=… TMPF=… node rendi.mjs <uscita> f=0-1319   # oppure t=27.5 per un istante
```
Non aggiungere file `.html` al progetto mentre `video.mjs` registra dal server di sviluppo: ricarica la pagina.

## Montaggio

`./monta.sh <cartella dei fotogrammi>`: un file per scena in `scene-video/`, unione senza ricodifica nel master 4K, anteprima 1080p.
