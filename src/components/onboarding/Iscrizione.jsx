// L'iscrizione: lo stato del profilo e il suo salvataggio (era `Onboarding` in
// App.jsx fino al 10/12/2026). Le schermate, una domanda alla volta, sono
// `IscrizioneGuidata.jsx`. Pigra (App.jsx): la vede una persona una volta sola,
// e fuori dal chunk `index`.
//
// 🔴 Sta in un PORTALE su `document.body`, a tutto schermo. Non per estetica: il
// tasto indietro di Android tocca il bottone «Indietro» solo in ciò che sta
// fuori da `#root` (`src/lib/indietroAndroid.js`). Dentro `#root` farebbe
// `history.back()`, porterebbe al login e, tornando, `ProtectedRoute` si
// rimonterebbe: tutto ciò che è stato scritto sparirebbe.

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../supabaseClient'
import { riduciFotoProfilo, estFotoProfilo } from '../../lib/fotoProfilo'
import { datiAccordo, datiTermini } from '../../lib/consenso'
import { erroreProfilo } from '../../lib/profiloAtleta'
import { ERRORE_TERMINI, ERRORE_ACCORDO } from '../../lib/iscrizioneGuidata'
import { scriviJson } from '../../lib/offlineQueue'
import { CHIAVE_TUTORIAL } from '../../lib/tutorialVisto'
import { mostraAlert } from '../../lib/alert'
import IscrizioneGuidata from './IscrizioneGuidata'
import { useFunzione } from '../../useFunzione'

export default function Iscrizione({ user, onComplete, scegli = false }) {
  // Il ruolo nei metadati è sempre 'athlete': coach e centro diventano staff
  // con la riga in `staff` (`iscrivimi_staff`), che il cancello legge a ogni giro.
  const role = 'athlete'
  const meta = user.user_metadata || {}
  const [name, setName] = useState(meta.first_name || meta.full_name?.split(' ')[0] || '')
  const [surname, setSurname] = useState(meta.last_name || meta.full_name?.split(' ').slice(1).join(' ') || '')
  const [dob, setDob] = useState('')
  const [weight, setWeight] = useState('')
  const [height, setHeight] = useState('')
  const [saving, setSaving] = useState(false)
  const [errore, setErrore] = useState(null)
  // L'accordo sul trattamento dei dati: obbligatorio a chi si iscrive da coach o centro.
  const [accordo, setAccordo] = useState(false)
  // I termini e condizioni: obbligatori per TUTTI, atleti compresi (10/12/2026).
  const [termini, setTermini] = useState(false)
  // Registrazione aperta: Atleta · Coach · Centro, solo a chi non ha un codice.
  const [tipo, setTipo] = useState('athlete')
  const [nomeCentro, setNomeCentro] = useState('')
  // «Centro» fra le scelte solo con l'interruttore `centro` acceso (funzioni_app):
  // spento il 14/12/2026, si riaccende dal SQL editor senza aggiornare l'app.
  // Finché non si sa (null) non si mostra: meglio due scelte per un attimo che una che sparisce.
  const centroAcceso = useFunzione('centro') === true
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(meta.avatar_url || '')

  const handlePhotoChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setPhotoFile(file)
      setPhotoPreview(URL.createObjectURL(file))
    }
  }

  const handleComplete = async () => {
    // Le schermate controllano già passo per passo: questi controlli sono la
    // rete di sicurezza, con gli stessi testi.
    const manca = erroreProfilo({ name, surname, dob, weight, height })
    if (manca) return setErrore(manca)
    if (scegli && tipo === 'centro' && !nomeCentro.trim()) return setErrore('Scrivi il nome del centro.')
    if (scegli && tipo !== 'athlete' && !accordo) return setErrore(ERRORE_ACCORDO)
    if (!termini) return setErrore(ERRORE_TERMINI)
    setErrore(null)
    setSaving(true)

    try {
      let photoUrl = meta.avatar_url || null

      if (photoFile) {
        const daCaricare = await riduciFotoProfilo(photoFile)
        const fileName = `${Date.now()}_${user.id}.${estFotoProfilo(daCaricare)}`
        const { error: uploadError } = await supabase.storage
          .from('athlete-photos')
          .upload(fileName, daCaricare, { contentType: daCaricare.type })

        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('athlete-photos').getPublicUrl(fileName)
          photoUrl = urlData.publicUrl
        } else {
          console.error('Foto profilo non caricata:', uploadError.message)
        }
      }

      const nome = name.trim()
      const cognome = surname.trim()

      // 🔴 PRIMA la riga atleta, POI i metadati. `updateUser` fa partire
      // USER_UPDATED, e `ProtectedRoute` a quel punto rilegge la riga: se non
      // c'è ancora, rimette questa schermata — è il «confermo e torna
      // indietro» del 02/11/2026. Nell'ordine opposto lo faceva quasi sempre.
      const { error: dbError } = await supabase.from('athletes').upsert({
        id: user.id,
        name: nome,
        surname: cognome,
        birth_date: dob,
        weight: weight ? parseFloat(String(weight).replace(',', '.')) : null,
        height: height ? parseFloat(String(height).replace(',', '.')) : null,
        photo_url: photoUrl
      }, { onConflict: 'id' })

      if (dbError) {
        setErrore('Non siamo riusciti a salvare il profilo: ' + dbError.message)
        return
      }
      localStorage.setItem(`pushfit_name_${user.id}`, nome)

      // «Nuovo atleta» al coach del codice invito (11/11/2026). DOPO la riga
      // `athletes`: è il suo inserimento a far scattare `assegna_coach`, e senza
      // quella il server non saprebbe a chi mandarla. Nome e destinatari li
      // decide il server; una volta sola (se c'è già, non ne crea un'altra).
      // Non si aspetta: una push che non parte non deve fermare l'ingresso.
      // Con la scelta aperta nessuno ha un codice: non c'è un coach da avvisare.
      if (!scegli) {
        supabase.functions.invoke('send-reminders', {
          body: { mode: 'coach_notification', action: 'registered' },
        }).catch(() => {})
      }

      // Coach o Centro (registrazione aperta): la riga `staff` si crea PRIMA di
      // `updateUser`, perché `updateUser` fa rileggere il ruolo al cancello
      // (`handleSession` lo legge da `staff` a ogni giro: nessun riavvio).
      // Se non parte, il profilo è salvato: si entra da atleta e si può riprovare.
      let metaExtra = {}
      if (scegli && tipo === 'athlete') metaExtra = { iscrizione: 'libera' }
      if (scegli && tipo !== 'athlete') {
        const { iscrivimiStaff, inviaRichiestaStaff } = await import('../../lib/iscrizione')
        const { esito } = await iscrivimiStaff(supabase, tipo, tipo === 'centro' ? nomeCentro.trim() : null)
        if (esito === 'chiusa') {
          // Il server ha chiuso le iscrizioni da coach e centro (interruttore spento
          // dopo che questa schermata l'ha letto): si resta qui, il profilo salvato
          // non si perde, e «Atleta» entra come sempre. Niente richiesta da riprovare.
          setErrore('Le iscrizioni da coach e da centro sono chiuse in questo momento. Puoi entrare come atleta, o riprovare più tardi.')
          return
        }
        if (esito === 'fatto' || esito === 'gia_staff') {
          // Anche su `gia_staff`: una risposta persa può aver lasciato la riga fatta
          // e la mail no (il server la manda una volta sola). Se non risponde, si
          // riprova all'avvio. Una mail che non parte non blocca niente.
          localStorage.removeItem(`pushfit_richiesta_staff_${user.id}`)
          // Coach nuovo: la chiave è ciò che dice «chi è nuovo» al tutorial.
          // Scritta qui, senza caricare il motore: un import() che fallisce
          // (rete giù) non deve poter rompere l'iscrizione.
          if (tipo === 'coach' && esito === 'fatto') {
            scriviJson(CHIAVE_TUTORIAL + user.id, { capitolo1: null, capitolo2: { tappa: null, stato: null }, cardChiusa: false })
          }
          await inviaRichiestaStaff(supabase, user.id)
        } else {
          // Entra da atleta: per il database è un atleta libero, e la Home deve
          // dirglielo anche qui (revisione finale, M5).
          metaExtra = { iscrizione: 'libera' }
          scriviJson(`pushfit_richiesta_staff_${user.id}`, tipo === 'centro' ? { tipo, nomeCentro: nomeCentro.trim() } : { tipo })
          mostraAlert({ title: 'Richiesta non partita', message: 'La richiesta da coach non è partita: puoi riprovare dal profilo.', type: 'error' })
        }
      }

      const { data, error: metaError } = await supabase.auth.updateUser({
        data: { role, first_name: nome, last_name: cognome, avatar_url: photoUrl, ...metaExtra,
          ...(scegli && tipo !== 'athlete' ? { accordo: datiAccordo() } : {}),
          termini: datiTermini() }
      })
      if (metaError) {
        setErrore('Profilo salvato, ma non siamo riusciti a completare l\'accesso. Controlla la connessione e riprova.')
        return
      }

      await onComplete(data?.user ?? { ...user, user_metadata: { ...meta, role, first_name: nome, last_name: cognome } })
    } catch (err) {
      setErrore('Qualcosa non ha funzionato. Controlla la connessione e riprova.' + (err?.message ? ` (${err.message})` : ''))
    } finally {
      setSaving(false)
    }
  }

  const p = {
    scegli, tipo, setTipo, name, setName, surname, setSurname, dob, setDob, weight, setWeight, height, setHeight,
    nomeCentro, setNomeCentro, accordo, setAccordo, termini, setTermini, photoPreview, setPhotoPreview, handlePhotoChange,
    saving, errore, setErrore, salva: handleComplete, centroAcceso,
  }
  // z-[90]: sopra la pagina, sotto gli avvisi (150) e l'apertura (200), che deve coprirla all'avvio.
  return createPortal(
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#0B0B0B]" data-iscrizione>
      <IscrizioneGuidata p={p} />
    </div>,
    document.body,
  )
}
