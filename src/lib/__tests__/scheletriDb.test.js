import { describe, it, expect, vi, beforeEach } from 'vitest'
import { giorniVuoti, sedutaVuota } from '../scheletri'

const ctrl = await vi.hoisted(async () => ({ righe: [], guasti: [] }))
const finto = await vi.hoisted(async () => {
  const { fintoSupabase } = await import('../../test/fintoSupabase')
  return { crea: fintoSupabase }
})
let f
vi.mock('../../supabaseClient', () => ({ get supabase() { return f.supabase } }))

const { elencoScheletri, leggiScheletro, salvaScheletro, aggiornaScheletro, rinominaScheletro, eliminaScheletro, duplicaScheletro } =
  await import('../scheletriDb')

const monta = (codice) => { f = finto.crea(() => ({ scheletri: ctrl.righe }), { erroreSu: () => ctrl.guasti, codiceErrore: codice }) }
beforeEach(() => { ctrl.righe = []; ctrl.guasti = []; monta() })

const giorniConId = () => {
  const g = giorniVuoti()
  g[0].sedute.push({ ...sedutaVuota('Hyrox'), nome: 'a', sections: { category: 'Hyrox', blocks: [{ id: 0.5, exercises: [{ id: 0.7 }] }] } })
  return g
}

describe('scheletriDb', () => {
  it('elenco per nome', async () => {
    ctrl.righe = [{ id: '1', nome: 'Zeta', giorni: [] }, { id: '2', nome: 'Alfa', giorni: [] }]
    const r = await elencoScheletri()
    expect(r.disponibile).toBe(true)
    expect(r.scheletri.map(s => s.nome)).toEqual(['Alfa', 'Zeta'])
  })

  it('tabella assente: non disponibile', async () => {
    monta('42P01'); ctrl.guasti = ['scheletri']
    expect(await elencoScheletri()).toEqual({ disponibile: false, scheletri: [] })
  })

  it('nome vuoto: lancia senza chiamare insert', async () => {
    await expect(salvaScheletro({ coach: 'c1', nome: ' ', giorni: giorniConId() })).rejects.toThrow('Dai un nome alla settimana.')
    expect(f.chiamateA('scheletri', 'insert')).toHaveLength(0)
  })

  it('salva senza id', async () => {
    await salvaScheletro({ coach: 'c1', nome: ' Mio ', giorni: giorniConId() })
    const [c] = f.chiamateA('scheletri', 'insert')
    expect(c.args[0].nome).toBe('Mio')
    expect(c.args[0].coach).toBe('c1')
    expect(JSON.stringify(c.args[0].giorni)).not.toContain('"id"')
  })

  it('aggiorna senza id e con modificato_at', async () => {
    await aggiornaScheletro('9', { nome: 'N', giorni: giorniConId() })
    const [c] = f.chiamateA('scheletri', 'update')
    expect(JSON.stringify(c.args[0].giorni)).not.toContain('"id"')
    expect(c.args[0].modificato_at).toBeTypeOf('string')
    await expect(aggiornaScheletro('9', { nome: '', giorni: giorniConId() })).rejects.toThrow()
  })

  // Rinominare dalla lista non deve riscrivere i `giorni` con la copia che la
  // lista ha letto all'apertura: cancellerebbe un salvataggio fatto intanto da
  // un altro dispositivo. Si scrive solo il nome.
  it('rinomina scrive solo nome e modificato_at', async () => {
    await rinominaScheletro('9', ' Nuovo ')
    const [c] = f.chiamateA('scheletri', 'update')
    expect(Object.keys(c.args[0]).sort()).toEqual(['modificato_at', 'nome'])
    expect(c.args[0].nome).toBe('Nuovo')
    expect(c.args[0].modificato_at).toBeTypeOf('string')
    expect(f.chiamateA('scheletri', 'eq').map(x => x.args)).toEqual([['id', '9']])
  })

  it('rinomina valida solo il nome: vuoto o troppo lungo lancia senza scrivere', async () => {
    await expect(rinominaScheletro('9', '  ')).rejects.toThrow('Dai un nome alla settimana.')
    await expect(rinominaScheletro('9', 'x'.repeat(61))).rejects.toThrow('al massimo 60')
    expect(f.chiamateA('scheletri', 'update')).toHaveLength(0)
  })

  it('leggi ed elimina', async () => {
    ctrl.righe = [{ id: '1', nome: 'A', giorni: [] }]
    expect((await leggiScheletro('1')).id).toBe('1')
    await eliminaScheletro('1')
    expect(f.chiamateA('scheletri', 'delete')).toHaveLength(1)
  })

  it('duplica: nome (copia), troncato a 60', async () => {
    await duplicaScheletro({ nome: 'x'.repeat(60), giorni: giorniConId() }, 'c1')
    const [c] = f.chiamateA('scheletri', 'insert')
    expect(c.args[0].nome).toHaveLength(60)
    expect(c.args[0].nome.endsWith(' (copia)')).toBe(true)
    await duplicaScheletro({ nome: 'Base', giorni: giorniConId() }, 'c1')
    expect(f.chiamateA('scheletri', 'insert')[1].args[0].nome).toBe('Base (copia)')
  })
})
