import { create } from 'zustand'
import type { RegistroOutbox } from '@/tipos/modelo'
import { db } from './db'

/**
 * Envía un lote de la outbox al servidor. En modo local solo simula la latencia;
 * para Supabase basta con reemplazar esta función (lanzar error si falla el envío).
 */
export type EnviarLote = (registros: RegistroOutbox[]) => Promise<void>

export const enviarLoteSimulado: EnviarLote = (registros) =>
  new Promise((resolver) => setTimeout(resolver, Math.min(1500, 400 + registros.length * 60)))

interface EstadoSincronizacion {
  sincronizando: boolean
  error: boolean
}

export const useSincronizacion = create<EstadoSincronizacion>()(() => ({ sincronizando: false, error: false }))

/** Vacía la outbox enviándola con `enviar`. Solo borra lo enviado (lo nuevo queda para la próxima vuelta). */
export async function sincronizarPendientes(enviar: EnviarLote = enviarLoteSimulado): Promise<number> {
  const registros = await db.outbox.toArray()
  if (registros.length === 0) return 0
  try {
    await enviar(registros)
  } catch (error) {
    const ids = registros.map((r) => r.id).filter((id): id is number => id !== undefined)
    await db.outbox.where('id').anyOf(ids).modify((r) => {
      r.intentos += 1
    })
    throw error
  }
  // Si un registro se volvió a encolar durante el envío, tiene otro id y se conserva
  await db.outbox.bulkDelete(registros.map((r) => r.id).filter((id): id is number => id !== undefined))
  return registros.length
}

const RETRASO_INICIAL_MS = 800
const RETRASO_MAXIMO_MS = 30_000

/** Espera antes del intento n (0, 1, 2…): 0,8 s, 1,6 s, 3,2 s… hasta 30 s. */
export function retrasoReintento(intento: number): number {
  return Math.min(RETRASO_MAXIMO_MS, RETRASO_INICIAL_MS * 2 ** intento)
}

/**
 * Sincroniza al volver la conexión (y al montar si ya hay conexión), con reintentos exponenciales.
 * Devuelve la función para detenerlo. Montar una sola vez.
 */
export function iniciarSincronizacion(enviar: EnviarLote = enviarLoteSimulado): () => void {
  let temporizador: ReturnType<typeof setTimeout> | undefined
  let activo = true
  let enCurso = false

  async function intentar(intento: number) {
    if (!activo || enCurso || !navigator.onLine) return
    enCurso = true
    try {
      if ((await db.outbox.count()) === 0) return
      useSincronizacion.setState({ sincronizando: true, error: false })
      await sincronizarPendientes(enviar)
      useSincronizacion.setState({ sincronizando: false })
    } catch (error) {
      console.error('No se pudo sincronizar', error)
      useSincronizacion.setState({ sincronizando: false, error: true })
      if (activo) temporizador = setTimeout(() => void intentar(intento + 1), retrasoReintento(intento + 1))
    } finally {
      enCurso = false
    }
  }

  function programar() {
    clearTimeout(temporizador)
    temporizador = setTimeout(() => void intentar(0), retrasoReintento(0))
  }

  function alDesconectar() {
    clearTimeout(temporizador)
    useSincronizacion.setState({ sincronizando: false, error: false })
  }

  window.addEventListener('online', programar)
  window.addEventListener('offline', alDesconectar)
  return () => {
    activo = false
    clearTimeout(temporizador)
    window.removeEventListener('online', programar)
    window.removeEventListener('offline', alDesconectar)
  }
}

/** Reintento manual (botón "Reintentar" del indicador). */
export async function reintentarSincronizacion(enviar: EnviarLote = enviarLoteSimulado): Promise<void> {
  useSincronizacion.setState({ sincronizando: true, error: false })
  try {
    await sincronizarPendientes(enviar)
    useSincronizacion.setState({ sincronizando: false })
  } catch (error) {
    console.error('No se pudo sincronizar', error)
    useSincronizacion.setState({ sincronizando: false, error: true })
  }
}
