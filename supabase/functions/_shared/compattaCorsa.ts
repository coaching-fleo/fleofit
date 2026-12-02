// Una corsa di Garmin ridotta a un pacchetto piccolo: parziali al km, giri,
// due curve (passo, battito, quota) e la forma del percorso. Funzione PURA:
// nessun Deno, nessuna rete. I campioni grezzi non si salvano mai.
// 🔒 Privacy: il pacchetto NON contiene latitudine né longitudine. La forma è un
// disegno normalizzato 0–1 (senza scala né posizione) e non include i primi e gli
// ultimi ZONA_PRIVACY_M metri, dove di solito c'è casa.
import type { Campione } from './dettagliGarmin.ts';
import type { PassoProgramma } from './programmaCorsa.ts';

export const ZONA_PRIVACY_M = 200;
export const PUNTI_FORMA = 300;
export const PUNTI_SERIE = 200;
export const VERSIONE_DETTAGLI = 1;

const VELOCITA_MIN = 0.5; // m/s: sotto, il passo non ha senso (sosta)
const SPEZZONE_MIN_M = 100;
const M_PER_GRADO = 111320;

export type Parziale = {
  km: number; // 1, 2, …; l'ultimo spezzone ha il decimale (es. 3.2)
  tempo_s: number;
  passo_s: number | null;
  fc: number | null;
  salita_m: number | null;
  discesa_m: number | null;
  cadenza: number | null;
};

export type Giro = {
  n: number;
  distanza_m: number | null;
  tempo_s: number;
  passo_s: number | null;
  fc: number | null;
};

export type Serie = {
  km: number[];
  passo_s: (number | null)[];
  fc: (number | null)[];
  alt: (number | null)[];
};

/** x, y in 0–1 a 3 decimali (y verso il basso, il nord è in alto); fascia di passo 0 (lento) – 4 (veloce). */
export type Forma = { punti: [number, number, number][] };

export type DettagliCorsa = {
  versione: 1;
  parziali: Parziale[];
  giri: Giro[];
  serie: Serie | null;
  forma: Forma | null;
  // Il programma confrontato con i giri. `compattaCorsa` non lo imposta mai.
  programma?: PassoProgramma[];
};

const passoDa = (v: number | null): number | null =>
  v === null || !(v >= VELOCITA_MIN) ? null : Math.round(1000 / v);

function media(valori: (number | null)[]): number | null {
  let somma = 0;
  let n = 0;
  for (const v of valori) {
    if (v !== null) {
      somma += v;
      n++;
    }
  }
  return n === 0 ? null : somma / n;
}

const arrotonda = (v: number | null, decimali = 0): number | null => {
  if (v === null) return null;
  const f = 10 ** decimali;
  return Math.round(v * f) / f;
};

/** Il «tempo che conta» di ogni campione: il timer (esclude le pause dell'orologio) se c'è ovunque, se no t. */
function orologio(campioni: Campione[]): (c: Campione) => number {
  const conTimer = campioni.every((c) => c.timer !== null);
  return conTimer ? (c) => c.timer as number : (c) => c.t;
}

/** Valore interpolato di `campo` all'istante `t` (fuori dall'intervallo: il campione più vicino). */
function allIstante(
  campioni: Campione[],
  t: number,
  valore: (c: Campione) => number | null,
): number | null {
  if (campioni.length === 0) return null;
  if (t <= campioni[0].t) return valore(campioni[0]);
  const ultimo = campioni[campioni.length - 1];
  if (t >= ultimo.t) return valore(ultimo);
  let lo = 0;
  let hi = campioni.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (campioni[m].t <= t) lo = m;
    else hi = m;
  }
  const a = valore(campioni[lo]);
  const b = valore(campioni[hi]);
  if (a === null || b === null) return a ?? b;
  const dt = campioni[hi].t - campioni[lo].t;
  return dt <= 0 ? b : a + ((b - a) * (t - campioni[lo].t)) / dt;
}

function mediaFcCampioni(campioni: Campione[]): number | null {
  return arrotonda(media(campioni.map((c) => c.fc)));
}

// ---------------------------------------------------------------- parziali

function calcolaParziali(campioni: Campione[], clock: (c: Campione) => number): Parziale[] {
  // Solo i campioni con distanza, non decrescente.
  const cd: Campione[] = [];
  let ultimaD = -Infinity;
  for (const c of campioni) {
    if (c.d !== null && c.d >= ultimaD) {
      cd.push(c);
      ultimaD = c.d;
    }
  }
  if (cd.length < 2) return [];
  const dFin = cd[cd.length - 1].d as number;
  const tempoA = (d: number): number => {
    if (d <= (cd[0].d as number)) return clock(cd[0]);
    let lo = 0;
    let hi = cd.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if ((cd[m].d as number) < d) lo = m;
      else hi = m;
    }
    const da = cd[lo].d as number;
    const db = cd[hi].d as number;
    const ta = clock(cd[lo]);
    const tb = clock(cd[hi]);
    return db === da ? tb : ta + ((tb - ta) * (d - da)) / (db - da);
  };

  const confini: number[] = [];
  for (let k = 1000; k <= dFin; k += 1000) confini.push(k);
  const resto = dFin - (confini.length ? confini[confini.length - 1] : 0);
  if (resto >= SPEZZONE_MIN_M) confini.push(dFin);

  const parziali: Parziale[] = [];
  let da = 0;
  for (const fine of confini) {
    const dentro = cd.filter((c) => (c.d as number) > da && (c.d as number) <= fine);
    const tempo = tempoA(fine) - tempoA(da);
    const distanza = fine - da;
    // Salita e discesa dalle differenze di quota fra campioni consecutivi.
    let salita = 0;
    let discesa = 0;
    let conQuota = false;
    let prec: number | null = null;
    for (const c of dentro) {
      if (c.alt === null) continue;
      if (prec !== null) {
        conQuota = true;
        const delta = c.alt - prec;
        if (delta > 0) salita += delta;
        else discesa -= delta;
      }
      prec = c.alt;
    }
    parziali.push({
      // Lo spezzone finale (≥ 100 m) ha sempre un decimale: troncato, così 3960 m è 3.9 e mai «4».
      km: fine % 1000 === 0 ? fine / 1000 : Math.floor(fine / 100) / 10,
      tempo_s: Math.round(tempo),
      passo_s: distanza > 0 && tempo > 0 ? passoDa(distanza / tempo) : null,
      fc: mediaFcCampioni(dentro),
      salita_m: conQuota ? Math.round(salita) : null,
      discesa_m: conQuota ? Math.round(discesa) : null,
      cadenza: arrotonda(media(dentro.map((c) => c.cad))),
    });
    da = fine;
  }
  return parziali;
}

// -------------------------------------------------------------------- giri

function calcolaGiri(campioni: Campione[], laps: number[], clock: (c: Campione) => number): Giro[] {
  if (campioni.length === 0 || laps.length === 0) return [];
  const partenze = [...laps].sort((a, b) => a - b);
  const ultimoT = campioni[campioni.length - 1].t;
  const tempoCampione = (c: Campione) => clock(c);
  const giri: Giro[] = [];
  partenze.forEach((inizio, i) => {
    const ultimo = i === partenze.length - 1;
    const fine = ultimo ? ultimoT : partenze[i + 1];
    const dentro = campioni.filter((c) => c.t >= inizio && (ultimo ? c.t <= fine : c.t < fine));
    const t0 = allIstante(campioni, inizio, tempoCampione) as number;
    const t1 = allIstante(campioni, fine, tempoCampione) as number;
    const d0 = allIstante(campioni, inizio, (c) => c.d);
    const d1 = allIstante(campioni, fine, (c) => c.d);
    const distanza = d0 !== null && d1 !== null ? Math.max(0, d1 - d0) : null;
    const tempo = Math.max(0, t1 - t0);
    // Un giro fuori dai campioni (o di durata nulla) non è una riga a zero: si salta.
    if (inizio > ultimoT || tempo <= 0) return;
    giri.push({
      n: giri.length + 1,
      distanza_m: distanza === null ? null : Math.round(distanza),
      tempo_s: Math.round(tempo),
      passo_s: distanza !== null && distanza > 0 && tempo > 0 ? passoDa(distanza / tempo) : null,
      fc: mediaFcCampioni(dentro),
    });
  });
  return giri;
}

// ------------------------------------------------------------------- serie

function calcolaSerie(campioni: Campione[]): Serie | null {
  const cd = campioni.filter((c) => c.d !== null) as (Campione & { d: number })[];
  if (cd.length < 2) return null;
  const dFin = cd[cd.length - 1].d;
  if (!(dFin > 0)) return null;
  const n = Math.min(PUNTI_SERIE, Math.max(1, Math.round(dFin / 10)));
  const larghezza = dFin / n;
  const finestre: Campione[][] = Array.from({ length: n }, () => []);
  for (const c of cd) {
    const k = Math.min(n - 1, Math.floor(c.d / larghezza));
    finestre[k].push(c);
  }
  const serie: Serie = { km: [], passo_s: [], fc: [], alt: [] };
  finestre.forEach((f, k) => {
    serie.km.push(Math.round(((k + 0.5) * larghezza) / 10) / 100);
    // Il passo dai soli campioni in movimento; se la finestra è per lo più ferma
    // (semaforo, sosta) è un buco, non un picco.
    const inMoto = f.filter((c) => c.v !== null && c.v >= VELOCITA_MIN);
    serie.passo_s.push(
      inMoto.length > 0 && inMoto.length * 2 >= f.length ? passoDa(media(inMoto.map((c) => c.v))) : null,
    );
    serie.fc.push(arrotonda(media(f.map((c) => c.fc))));
    serie.alt.push(media(f.map((c) => c.alt)));
  });
  // L'altitudine si salva RELATIVA al punto più basso (0,1 m): al grafico basta
  // il profilo, e la quota vera direbbe dove si corre.
  const quote = serie.alt.filter((a): a is number => a !== null);
  if (quote.length > 0) {
    const minimo = Math.min(...quote);
    serie.alt = serie.alt.map((a) => (a === null ? null : arrotonda(a - minimo, 1)));
  }
  return serie;
}

// ------------------------------------------------------------------- forma

type Punto = { x: number; y: number; i: number };

function semplifica(punti: Punto[], tolleranza: number): Punto[] {
  const n = punti.length;
  if (n < 3) return punti;
  const tieni = new Uint8Array(n);
  tieni[0] = 1;
  tieni[n - 1] = 1;
  const pila: [number, number][] = [[0, n - 1]];
  while (pila.length) {
    const [a, b] = pila.pop() as [number, number];
    const dx = punti[b].x - punti[a].x;
    const dy = punti[b].y - punti[a].y;
    const lung = Math.hypot(dx, dy);
    let massimo = 0;
    let dove = -1;
    for (let k = a + 1; k < b; k++) {
      const dist =
        lung === 0
          ? Math.hypot(punti[k].x - punti[a].x, punti[k].y - punti[a].y)
          : Math.abs(dy * (punti[k].x - punti[a].x) - dx * (punti[k].y - punti[a].y)) / lung;
      if (dist > massimo) {
        massimo = dist;
        dove = k;
      }
    }
    if (dove !== -1 && massimo > tolleranza) {
      tieni[dove] = 1;
      pila.push([a, dove], [dove, b]);
    }
  }
  return punti.filter((_, k) => tieni[k] === 1);
}

/** Il passo di ogni campione, lisciato su ±7 campioni; null dove si è fermi. */
function passiLisciati(campioni: Campione[]): (number | null)[] {
  return campioni.map((_, i) => {
    const finestra = campioni.slice(Math.max(0, i - 7), i + 8).map((c) => c.v);
    return passoDa(media(finestra));
  });
}

function calcolaForma(campioni: Campione[], tapis: boolean): Forma | null {
  if (tapis) return null;
  const dFin = campioni.reduce((m, c) => (c.d !== null && c.d > m ? c.d : m), 0);
  const passi = passiLisciati(campioni);
  const ordinati = passi.filter((p): p is number => p !== null).sort((a, b) => a - b);
  const soglie = [1, 2, 3, 4].map((k) => ordinati[Math.floor((k * ordinati.length) / 5)]);

  const conGps = campioni
    .map((c, i) => ({ c, i }))
    .filter(
      ({ c }) =>
        c.lat !== null &&
        c.lon !== null &&
        c.d !== null &&
        c.d >= ZONA_PRIVACY_M &&
        c.d <= dFin - ZONA_PRIVACY_M,
    );
  if (conGps.length < 2) return null;
  const dPrimo = conGps[0].c.d as number;
  const dUltimo = conGps[conGps.length - 1].c.d as number;
  if (dUltimo - dPrimo < 200) return null;

  // Centro: la media del tratto rimasto (non serve esatto, è solo l'origine del disegno).
  const lat0 = conGps.reduce((s, { c }) => s + (c.lat as number), 0) / conGps.length;
  const lon0 = conGps.reduce((s, { c }) => s + (c.lon as number), 0) / conGps.length;
  const cosLat = Math.cos(lat0 * (Math.PI / 180));
  let punti: Punto[] = conGps.map(({ c, i }) => ({
    x: ((c.lon as number) - lon0) * M_PER_GRADO * cosLat,
    y: ((c.lat as number) - lat0) * M_PER_GRADO,
    i,
  }));

  let tolleranza = 2;
  let semp = semplifica(punti, tolleranza);
  while (semp.length > PUNTI_FORMA) {
    tolleranza *= 1.5;
    semp = semplifica(punti, tolleranza);
  }
  punti = semp;

  const xs = punti.map((p) => p.x);
  const ys = punti.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const lato = Math.max(maxX - minX, maxY - minY);
  if (!(lato > 0)) return null;
  const spazioX = (lato - (maxX - minX)) / 2;
  const spazioY = (lato - (maxY - minY)) / 2;

  let fasciaPrec = 0;
  const risultato: [number, number, number][] = punti.map((p) => {
    const passo = passi[p.i];
    if (passo !== null && soglie[0] !== undefined) {
      const piuLenti = soglie.filter((s) => s <= passo).length; // 0 = quintile più veloce
      fasciaPrec = 4 - piuLenti;
    }
    return [
      Math.round(((p.x - minX + spazioX) / lato) * 1000) / 1000,
      Math.round(((maxY - p.y + spazioY) / lato) * 1000) / 1000,
      fasciaPrec,
    ];
  });
  return { punti: risultato };
}

// ------------------------------------------------------------------ insieme

export function compattaCorsa(
  campioni: Campione[],
  giri: number[],
  opz: { tapis?: boolean } = {},
): DettagliCorsa {
  if (campioni.length === 0) {
    return { versione: 1, parziali: [], giri: [], serie: null, forma: null };
  }
  const ordinati = [...campioni].sort((a, b) => a.t - b.t);
  const clock = orologio(ordinati);
  return {
    versione: 1,
    parziali: calcolaParziali(ordinati, clock),
    giri: calcolaGiri(ordinati, giri, clock),
    serie: calcolaSerie(ordinati),
    forma: calcolaForma(ordinati, opz.tapis === true),
  };
}
