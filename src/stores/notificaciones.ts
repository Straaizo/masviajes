import { create } from 'zustand'

export interface AccionNotificacion {
  /** "Deshacer" */
  texto: string
  alPresionar: () => void
}

export interface DatosNotificacion {
  texto: string
  accion?: AccionNotificacion
  /** Milisegundos antes de cerrarse (default 6000) */
  duracion?: number
}

export interface NotificacionActiva extends Required<Pick<DatosNotificacion, 'texto' | 'duracion'>> {
  id: number
  accion?: AccionNotificacion
}

interface EstadoNotificaciones {
  actual: NotificacionActiva | null
  mostrar: (datos: DatosNotificacion) => number
  cerrar: (id?: number) => void
}

let siguienteId = 1

/** Una notificación a la vez: una nueva reemplaza a la anterior. */
export const useNotificacionesUi = create<EstadoNotificaciones>()((set) => ({
  actual: null,
  mostrar: ({ texto, accion, duracion = 6000 }) => {
    const id = siguienteId++
    set({ actual: { id, texto, accion, duracion } })
    return id
  },
  cerrar: (id) => set((s) => (id === undefined || s.actual?.id === id ? { actual: null } : s)),
}))

/**
 * Muestra un toast. Devuelve su id (para cerrarlo con `cerrarNotificacion(id)`).
 * @example notificar({ texto: 'Pórtico eliminado', accion: { texto: 'Deshacer', alPresionar: restaurar } })
 */
export function notificar(datos: DatosNotificacion): number {
  return useNotificacionesUi.getState().mostrar(datos)
}

/** Cierra la notificación indicada (o la actual si no se pasa id). */
export function cerrarNotificacion(id?: number): void {
  useNotificacionesUi.getState().cerrar(id)
}
