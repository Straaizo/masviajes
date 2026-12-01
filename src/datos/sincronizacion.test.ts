import { db } from './db'
import { guardarFoto } from './repositorio'

const encolarAlgo = () => guardarFoto(new Blob(['x'], { type: 'image/jpeg' }), 'boleta')
import {
  iniciarSincronizacion,
  retrasoReintento,
  sincronizarPendientes,
  useSincronizacion,
  type EnviarLote,
} from './sincronizacion'

describe('sincronización de la outbox', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    useSincronizacion.setState({ sincronizando: false, error: false })
  })

  it('envía y vacía la outbox', async () => {
    await encolarAlgo()
    await encolarAlgo()
    const enviar = vi.fn<EnviarLote>(async () => {})
    expect(await sincronizarPendientes(enviar)).toBe(2)
    expect(enviar).toHaveBeenCalledTimes(1)
    expect(enviar.mock.calls[0]?.[0]).toHaveLength(2)
    expect(await db.outbox.count()).toBe(0)
    expect(await sincronizarPendientes(enviar)).toBe(0)
  })

  it('si el envío falla conserva los registros y suma un intento', async () => {
    await encolarAlgo()
    await expect(sincronizarPendientes(async () => Promise.reject(new Error('sin red')))).rejects.toThrow('sin red')
    const [registro] = await db.outbox.toArray()
    expect(registro?.intentos).toBe(1)
  })

  it('reintenta con espera exponencial y tope', () => {
    expect(retrasoReintento(0)).toBe(800)
    expect(retrasoReintento(1)).toBe(1600)
    expect(retrasoReintento(3)).toBe(6400)
    expect(retrasoReintento(20)).toBe(30_000)
  })

  it('al volver la conexión sincroniza y muestra el estado', async () => {
    await encolarAlgo()
    let liberar: () => void = () => {}
    const enviar = vi.fn<EnviarLote>(() => new Promise<void>((r) => (liberar = r)))
    const detener = iniciarSincronizacion(enviar)
    try {
      window.dispatchEvent(new Event('online'))
      await vi.waitFor(() => expect(useSincronizacion.getState().sincronizando).toBe(true), { timeout: 3000 })
      liberar()
      await vi.waitFor(() => expect(useSincronizacion.getState().sincronizando).toBe(false))
      expect(await db.outbox.count()).toBe(0)
    } finally {
      detener()
    }
  })
})
