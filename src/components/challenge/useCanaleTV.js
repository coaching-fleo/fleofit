// useCanaleTV.js — il canale della PUSHFIT CHALLENGE verso la TV: manda lo
// stato nel `timer_state` di sempre, campo `challenge` (una TV vecchia ignora
// il campo e resta sulla locandina). Lo usano il cronometro con la sua
// schermata finale (TimerChallenge) e il telecomando di dopo (TelecomandoTV).
//
// Uscendo, il canale dice alla TV «timer chiuso» (`timer_close`, la TV torna
// alla locandina) SOLO se la prova non è arrivata alla fine: una prova
// annullata a metà non lascia un cronometro fermo sulla TV, una finita lascia
// il tempo grosso (o la classifica) finché qualcuno non manda altro
// (committente, 15/12/2026: prima «Classifica» riportava la TV all'inizio).
// Il telecomando passa `chiudi: false`: non chiude mai.

import { useCallback, useEffect, useRef } from 'react'
import { supabase } from '../../supabaseClient'

// Le fasi dopo lo STOP: da qui la TV resta su quello che mostra.
const DOPO_LA_FINE = ['fine', 'classifica']

/** Chiude la TV, uscendo, dopo l'ultimo stato `stato`? */
export const chiudeAllUscita = (stato) => !DOPO_LA_FINE.includes(stato?.fase)

export function useCanaleTV(tvCode, { chiudi = true } = {}) {
  const manda = useRef(null)
  const ultimo = useRef(null)
  useEffect(() => {
    if (!tvCode) return
    let unito = false
    const canale = supabase.channel(`tv_${tvCode}`, { config: { broadcast: { ack: false } } })
    const invia = (event, payload) => {
      try { Promise.resolve(canale.send({ type: 'broadcast', event, payload })).catch(() => {}) } catch { /* la TV è un di più */ }
    }
    // La TV riaccesa (corrente saltata) chiede lo stato: glielo si rimanda.
    canale.on?.('broadcast', { event: 'tv_pronta' }, () => {
      if (unito && ultimo.current) invia('timer_state', { challenge: ultimo.current })
    })
    canale.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      unito = true
      if (ultimo.current) invia('timer_state', { challenge: ultimo.current })
    })
    manda.current = (stato) => { if (unito) invia('timer_state', { challenge: stato }) }
    return () => {
      if (unito && chiudi && chiudeAllUscita(ultimo.current)) invia('timer_close', {})
      manda.current = null
      supabase.removeChannel(canale)
    }
  }, [tvCode, chiudi])
  return useCallback((stato) => {
    ultimo.current = stato
    manda.current?.(stato)
  }, [])
}
