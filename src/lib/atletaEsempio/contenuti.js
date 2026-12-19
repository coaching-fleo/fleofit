// SEGNAPOSTO: li riscrive il committente.
// Allenamenti finti di Marco, nel formato del §5 di CLAUDE.md. Sono funzioni:
// niente costanti costruite a livello di modulo (sorveglia-demo).

export function sedutaEsempio(tipo, settimana = 0) {
  const n = Math.abs(Number(settimana) || 0)
  if (tipo === 'hyrox') {
    return {
      title: 'Hyrox: sled e wall ball',
      sections: {
        intensity: '7',
        category: 'Hyrox',
        blocks: [
          { id: 0.11, type: 'WarmUp', params: { duration: '8:00' }, notes: '', exercises: [] },
          {
            id: 0.12, type: 'For Time', params: { timecap: '20:00' }, notes: '',
            exercises: [
              { id: 0.121, name: 'Wall Balls', reps: String(15 + n), meters: '-', kg: '6', intensity: '7', notes: '' },
              { id: 0.122, name: 'Sled Push', reps: '-', meters: '25m', kg: '50', intensity: '8', notes: '' },
            ],
          },
        ],
      },
    }
  }
  if (tipo === 'ripetute') {
    return {
      title: 'Ripetute in pista',
      sections: {
        intensity: '8',
        category: 'Running',
        steps: [
          { id: 0.21, type: 'warmup', duration: '15 min', pace: 'Z2', intensity: '4', notes: '' },
          {
            id: 0.22, type: 'repeat', rounds: String(5 + (n % 3)),
            runDuration: '400m', runPace: 'Z4', runIntensity: '8',
            recDuration: '1 min', recPace: 'Libero', recIntensity: '3',
          },
          { id: 0.23, type: 'cooldown', duration: '10 min', pace: 'Z1', intensity: '3', notes: '' },
        ],
      },
    }
  }
  if (tipo === 'gym') {
    return {
      title: 'Forza: gambe e spinta',
      sections: {
        intensity: '7',
        category: 'Gym',
        gym: [
          {
            id: 0.31, fase: 'principale', serie: '4', recupero: '1:30', note: '',
            esercizi: [{ id: 0.311, name: 'Squat', reps: '8', kg: `${60 + n * 2} kg`, rir: '2', notes: '' }],
          },
          {
            id: 0.32, fase: 'principale', serie: '3', recupero: '1:00', note: '',
            esercizi: [{ id: 0.321, name: 'Panca piana con bilanciere', reps: '10', kg: '40 kg', rir: '2', notes: '' }],
          },
        ],
      },
    }
  }
  return {
    title: 'Lungo della domenica',
    sections: {
      intensity: '5',
      category: 'Running',
      steps: [
        { id: 0.41, type: 'warmup', duration: '10 min', pace: 'Z1', intensity: '3', notes: '' },
        { id: 0.42, type: 'run', duration: `${10 + n} km`, pace: 'Z2', intensity: '5', notes: '' },
        { id: 0.43, type: 'cooldown', duration: '5 min', pace: 'Camminata', intensity: '2', notes: '' },
      ],
    },
  }
}

export function garaEsempio() {
  return {
    title: 'Gara Hyrox',
    sections: { category: 'Event', isEvent: true, isAutonomous: true },
  }
}
