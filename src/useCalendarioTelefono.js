// Calendario del telefono: monta la sincronizzazione all'avvio e al ritorno in
// primo piano. Solo app nativa, solo atleta vero (non l'anteprima admin).
// La sincronizzazione si carica pigra: vedi src/lib/sincronizzaCalendario.js.
import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapacitorApp } from '@capacitor/app'

/** Sincronizza senza mai lanciare; carica il modulo solo al primo uso. */
export const sincronizzaPigro = (uid) =>
  import('./lib/sincronizzaCalendario').then(m => m.sincronizzaCalendario(uid)).catch(() => {})

const atletaVero = (role) => role === 'athlete' && localStorage.getItem('adminRoleOverride') !== 'athlete'

export function useCalendarioTelefono(uid, role) {
  useEffect(() => {
    if (!uid || !atletaVero(role) || !Capacitor.isNativePlatform()) return
    sincronizzaPigro(uid)
    let maniglia = null
    let vivo = true
    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) sincronizzaPigro(uid)
    }).then(h => { if (vivo) maniglia = h; else h.remove() }, () => {})
    return () => { vivo = false; maniglia?.remove() }
  }, [uid, role])
}
