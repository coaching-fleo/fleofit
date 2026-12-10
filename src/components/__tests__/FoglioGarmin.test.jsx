import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import FoglioGarmin from '../FoglioGarmin'

// Il testo dell'interruttore «Manda i workout all'orologio» dice «allenamenti»
// solo quando l'Hyrox va davvero all'orologio di tutti (riga `garmin_hyrox` di
// funzioni_app a `tutti`): spec 2026-12-10-garmin-hyrox §7.
const apri = (props) => render(
  <FoglioGarmin stato="attivo" permessi={['WORKOUT_IMPORT']} dal="2026-12-01" inviaWorkout onChiudi={() => {}} {...props} />)

describe('FoglioGarmin — testo dell\'invio', () => {
  it('Hyrox acceso: «Gli allenamenti…»', () => {
    apri({ hyroxAcceso: true })
    expect(screen.getByText('Gli allenamenti che ti assegna il coach compaiono nel calendario di Garmin')).toBeTruthy()
  })
  it.each([false, null, undefined])('Hyrox %s: il testo di sempre', (v) => {
    apri({ hyroxAcceso: v })
    expect(screen.getByText('Le corse che ti assegna il coach compaiono nel calendario di Garmin')).toBeTruthy()
  })
})
