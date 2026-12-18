// misureCard.js — le due misure delle card «con la struttura» (18/12/2026):
// quella del telefono e quella, più piccola e leggera, del desktop, dove una
// griglia ne mostra molte insieme. Le usano l'Archivio e Modelli (allenamenti,
// sezioni, settimane): una misura sola per tutte, scritta qui.
//
// ⚠️ Classi Tailwind per intero: Tailwind le cerca nel testo dei file.

const NORMALE = {
  card: 'rounded-[20px] px-3.5 pt-3.5', raggio: 'rounded-[20px]', dentro: 'px-3.5 pt-3.5', titolo: 'text-[16px] font-extrabold',
  minuti: 'text-[20px] font-black', unita: 'text-[12px] font-bold', barra: 'mt-3 h-2',
  pezzi: 'mt-2 text-[12px] font-semibold', primo: 'font-bold',
  piede: 'mt-3 h-10 text-[12px] font-bold', corsia: 'font-extrabold', numero: 'text-sm font-black',
  giorni: 'mt-3', iniziali: 'text-[10px] font-black', menu: 'w-11 h-11',
}
const COMPATTA = {
  card: 'rounded-2xl px-3 pt-2.5', raggio: 'rounded-2xl', dentro: 'px-3 pt-2.5', titolo: 'text-[13.5px] font-semibold',
  minuti: 'text-[14px] font-bold', unita: 'text-[11px] font-medium', barra: 'mt-2 h-1.5',
  pezzi: 'mt-1.5 text-[11.5px] font-medium', primo: 'font-semibold',
  piede: 'mt-2 h-8 text-[11.5px] font-medium', corsia: 'font-semibold', numero: 'text-[12px] font-semibold',
  giorni: 'mt-2', iniziali: 'text-[9.5px] font-semibold', menu: 'w-8 h-8',
}

export const misureCard = (compatta) => (compatta ? COMPATTA : NORMALE)

/** La griglia delle card sul desktop: colonne di almeno 250 pixel. */
export const GRIGLIA_DESKTOP = 'grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3 items-start'
