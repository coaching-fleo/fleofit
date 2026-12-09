// La decodifica del file FIT con l'SDK ufficiale di Garmin (`@garmin/fitsdk`,
// licenza FIT di Garmin: uso dentro il nostro software, nessuna ridistribuzione).
// File a parte perché è l'unico che importa l'SDK: `giriFit.ts` resta puro.
// Nei test Vitest l'indirizzo `npm:` è un alias della devDependency
// (vitest.config.js): stessa versione, da tenere uguale nei due posti.

import { Decoder, Stream } from "npm:@garmin/fitsdk@21.223.0"
import { giriDaLap, type GiroFit } from "./giriFit.ts"

/** I giri di un FIT, o null se il file non si legge o non ne ha. */
export function decodificaGiri(bytes: Uint8Array): GiroFit[] | null {
  try {
    const stream = Stream.fromByteArray(bytes);
    if (!Decoder.isFIT(stream)) return null;
    const { messages } = new Decoder(stream).read({ convertDateTimesToDates: false });
    const giri = giriDaLap(messages?.lapMesgs ?? []);
    return giri.length ? giri : null;
  } catch {
    return null;
  }
}
