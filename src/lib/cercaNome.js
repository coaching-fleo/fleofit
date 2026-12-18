// cercaNome.js — la ricerca per nome di Modelli (18/12/2026): il nome contiene
// quello che si è scritto, senza badare a maiuscole e accenti. Vuota = tutto.
const piano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const nomeCombacia = (nome, cerca = '') => !String(cerca).trim() || piano(nome).includes(piano(String(cerca).trim()))
