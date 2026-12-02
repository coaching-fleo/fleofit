# Home atleta: nuovo ordine e testata con il logo — piano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La Home atleta si legge in quest'ordine: testata (logo + saluto), 7 giorni, allenamento di oggi, messaggio del coach, dati (Garmin o settimana), poi gara/In arrivo/Extra.

**Architecture:** Si riordina il ramo atleta di `src/pages/Home.jsx` riusando i pezzi esistenti. `HeaderHome` perde data/settimana/frase e prende il logo. `SettimanaInVista` impara a non mostrare l'elenco quando il giorno scelto è oggi. Un componente nuovo e **pigro**, `DatiAtleta.jsx`, legge le giornate Garmin dell'atleta e mostra `CardRecupero`, o in mancanza il riquadro della settimana che gli passa Home.

**Tech Stack:** React 19, Tailwind 4, Vitest + Testing Library, Supabase (solo letture già esistenti).

**Spec:** `docs/superpowers/specs/2026-12-02-home-atleta-ordine-design.md`

## Global Constraints
- Nessuna migrazione, nessuna tabella: si legge solo `garmin_giornate` con `leggiGiornate` (CLAUDE.md §0-bis).
- `recuperoGarmin`, `riepilogoRecupero`, `CardRecupero` **mai** importati in testa a `Home.jsx`: solo dentro `DatiAtleta.jsx`, caricato con `lazy()` (`index` vicino al limite, §2; `HomeChunk.test.jsx`).
- `HeroOggi` e il suo wrapper dello swipe non si toccano (tre trappole, `docs/memoria/home-atleta.md`).
- Il logo si mostra solo con `<Logo altezza={…} />` (`src/components/Logo.jsx`), mai un testo «PUSHFIT» a mano.
- Testi in italiano: «Buongiorno,» viene da `getGreeting()` (può essere «Buonasera»), seguito dalla virgola.
- La Home coach non cambia: `SettimanaInVista` col nuovo prop resta identico per chi non lo passa.

## Review Focus
1. Atleta **senza Garmin** (nessuna riga in `garmin_giornate`): si vede il riquadro della settimana, mai una sezione «Recupero» vuota → test in Task 3.
2. Lettura Garmin **che fallisce** (rete giù, tabella assente): stesso ripiego del punto 1, nessun errore a schermo → test in Task 3.
3. **Due allenamenti oggi**: entrambe le `HeroOggi` restano, e la striscia non li ripete sotto i giorni → test in Task 2.
4. Atleta che tocca **un altro giorno e poi torna su oggi**: l'elenco sparisce di nuovo → test in Task 2.
5. **Nome lungo** («Maria Antonietta»): il nome va a capo sotto il saluto senza spingere fuori la campanella → controllo a vista in Task 4 (`npm run demo:atleta`).

---

### Task 1: Testata con il logo

**Files:**
- Modify: `src/components/HomeAtletaUI.jsx` (`HeaderHome`)
- Modify: `src/pages/Home.jsx` (la chiamata a `HeaderHome` nel ramo `role === 'athlete'`; togliere `randomMotiv` e l'import di `getDailyMotivation` se non servono più altrove)
- Test: `src/components/__tests__/HeaderHome.test.jsx` (nuovo)

**Interfaces:**
- Produces: `HeaderHome({ saluto: string, nome: string, azioni: ReactNode })` — i prop `dataOggi`, `settimana`, `motivazione` spariscono.

- [ ] **Step 1: Test che fallisce**

```jsx
it('mostra logo, saluto e nome su due righe, senza data né frase', () => {
  render(<HeaderHome saluto="Buongiorno" nome="Sofia" azioni={<button aria-label="Notifiche" />} />)
  expect(screen.getByRole('img', { name: 'PUSHFIT' })).toBeInTheDocument()
  expect(screen.getByText('Buongiorno,')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1, name: 'Sofia' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Notifiche' })).toBeInTheDocument()
  expect(screen.queryByText(/Settimana \d+/)).toBeNull()
})
```

- [ ] **Step 2:** `npx vitest run src/components/__tests__/HeaderHome.test.jsx` → FAIL (manca il logo).
- [ ] **Step 3: Implementare.** Riga 1: `<Logo altezza={28} />` a sinistra, `azioni` a destra (`flex items-center justify-between`). Riga 2 (`mt-2.5 leading-[1.05]`): `<p>` «{saluto},» `text-[17px] font-bold text-gray-400`, `<h1>` {nome} `text-[26px] font-black tracking-[-.03em] text-white break-words`. Aggiornare il commento in testa: il logo torna nella Home per scelta del committente (02/12/2026).
- [ ] **Step 4:** stesso comando → PASS; poi `npx vitest run src/pages/__tests__/` → tutto verde (correggere i test che cercavano la data o la frase).
- [ ] **Step 5: Commit** `git add src/components/HomeAtletaUI.jsx src/pages/Home.jsx src/components/__tests__/HeaderHome.test.jsx` — «Home atleta: testata con il logo, senza data né frase».

### Task 2: I 7 giorni senza il doppione di oggi

**Files:**
- Modify: `src/components/SettimanaInVista.jsx`, `src/components/SettimanaAtleta.jsx`
- Test: `src/components/__tests__/SettimanaInVista.test.jsx`

**Interfaces:**
- Produces: `SettimanaInVista({ …, senzaElencoOggi?: boolean = false })`. Con `true` e giorno scelto = oggi, sotto la rotaia non si renderizza niente (né elenco né «vuoto»). `SettimanaAtleta` lo passa sempre a `true`.

- [ ] **Step 1: Test che falliscono**

```jsx
it('con senzaElencoOggi oggi non ripete le sedute, un altro giorno sì', async () => {
  // voci: una oggi («Ripetute 6×800»), una domani («Scarico»)
  render(<SettimanaInVista voci={voci} senzaElencoOggi />)
  expect(screen.queryByText('Ripetute 6×800')).toBeNull()
  await user.click(tabDiDomani)
  expect(screen.getByText('Scarico')).toBeInTheDocument()
  await user.click(tabDiOggi)
  expect(screen.queryByText('Ripetute 6×800')).toBeNull()
})
it('senza il prop oggi mostra l\'elenco come prima', () => { /* «Ripetute 6×800» c'è */ })
```
(Se domani cade nella settimana successiva — domenica — usare ieri: `vi.setSystemTime` a un mercoledì.)

- [ ] **Step 2:** `npx vitest run src/components/__tests__/SettimanaInVista.test.jsx` → FAIL.
- [ ] **Step 3:** Implementare il prop; aggiornare il commento di `SettimanaAtleta` (non più «PROVA»).
- [ ] **Step 4:** stesso comando → PASS; `npx vitest run src/pages/__tests__/HomeVuoti.test.jsx` → verde (la nota in `home-atleta.md` sui titoli doppi non vale più: i `getByRole('heading')` restano validi).
- [ ] **Step 5: Commit** — «Home atleta: i sette giorni non ripetono l'allenamento di oggi».

### Task 3: I dati dell'atleta (Garmin o settimana)

**Files:**
- Create: `src/components/DatiAtleta.jsx`
- Test: `src/components/__tests__/DatiAtleta.test.jsx`

**Interfaces:**
- Consumes: `leggiGiornate(supabase, athleteId, da, a)` e `oggiItalia()` da `src/lib/recuperoGarmin.js`; `riepilogoRecupero(righe, { comeStai, proprio: true })` e `GIORNI_LETTURA` da `src/lib/riepilogoRecupero.js`; `leggiComeStai(athleteId, giorno)` da `src/lib/comeStai.js`; `CardRecupero` (default, `{ riepilogo, proprio }`).
- Produces: `export default function DatiAtleta({ athleteId: string, altrimenti: ReactNode })`.
  Finché la lettura è in corso → `null`. Riepilogo non `null` → `<CardRecupero riepilogo proprio />`. Riepilogo `null` o lettura fallita → `altrimenti`.

- [ ] **Step 1: Test che falliscono** (con `fintoSupabase` di `src/test/`):

```jsx
it('con giornate Garmin mostra la sezione Recupero', async () => {
  // garmin_giornate: 14 righe con sonno e hrv per athleteId
  render(<DatiAtleta athleteId="at-1" altrimenti={<p>Settimana</p>} />)
  expect(await screen.findByRole('region', { name: 'Recupero' })).toBeInTheDocument()
  expect(screen.queryByText('Settimana')).toBeNull()
})
it('senza giornate mostra il riquadro della settimana', async () => {
  expect(await screen.findByText('Settimana')).toBeInTheDocument()
  expect(screen.queryByRole('region', { name: 'Recupero' })).toBeNull()
})
it('se la lettura fallisce mostra il riquadro della settimana', async () => { /* select → errore */ })
```

- [ ] **Step 2:** `npx vitest run src/components/__tests__/DatiAtleta.test.jsx` → FAIL (file assente).
- [ ] **Step 3:** Implementare; la finestra di lettura è la stessa di `AthleteDetail` (`GIORNI_LETTURA` giorni fino a `oggiItalia()`), con la guardia `vivo` sullo smontaggio.
- [ ] **Step 4:** stesso comando → PASS.
- [ ] **Step 5: Commit** — «Home atleta: i dati del Garmin, o la settimana se non c'è».

### Task 4: Il nuovo ordine in Home

**Files:**
- Modify: `src/pages/Home.jsx` (ramo atleta, non `vuoto`)
- Modify: `docs/memoria/home-atleta.md` (sezione nuova «Il nuovo ordine (02/12/2026)», sostituisce «La settimana in cima (PROVA)»)
- Test: `src/pages/__tests__/HomeVuoti.test.jsx` (o `HomeCascata.test.jsx` se più adatto)

**Interfaces:**
- Consumes: `DatiAtleta` (Task 3) con `const DatiAtleta = lazy(() => import('../components/DatiAtleta'))`; `SettimanaAtleta` già pigro.

- [ ] **Step 1: Test che fallisce:** a Home montata come atleta con un workout oggi e un messaggio non visto, l'ordine nel DOM è: regione «Questa settimana» → heading del workout di oggi → card «Dal coach» → anello «Settimana» (atleta senza Garmin). Si confronta con `compareDocumentPosition`.
- [ ] **Step 2:** `npx vitest run src/pages/__tests__/HomeVuoti.test.jsx` → FAIL (oggi il bento sta già dopo, ma l'ordine dei riquadri va verificato; se passa già, rompere apposta spostando `cardDalCoach` e vederlo fallire).
- [ ] **Step 3:** In Home: il riquadro della settimana (il `grid` con `AnelloSettimana` e celle) va in una costante e passa come `altrimenti` a `<Suspense fallback={null}><DatiAtleta athleteId={user.id} altrimenti={…} /></Suspense>`, messo subito dopo `{cardDalCoach}`. Il resto (InvitoRisultato, BannerObiettivo, ListaInArrivo, DagliExtra) resta sotto, invariato.
- [ ] **Step 4:** `npm test` → tutto verde; `npm run build` → `index` non sale oltre ~1 KB rispetto a prima (annotare il numero).
- [ ] **Step 5:** `npm run demo:atleta`, aprire la Home nel browser a 375px: testata, giorni, card di oggi, messaggio, dati; nome lungo (`DEMO_ATLETA` con un nome lungo, o modificarlo a mano nel demo) non spinge fuori la campanella. Screenshot.
- [ ] **Step 6: Commit** `src/pages/Home.jsx`, il test, `docs/memoria/home-atleta.md` — «Home atleta: nuovo ordine (giorni, oggi, coach, dati)».
