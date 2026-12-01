import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { db } from '@/datos/db'
import { sembrarSiVacia } from '@/datos/semilla'
import { esCorreo, limpiarRut } from '@/lib/rut'
import type { Rol, Usuario } from '@/tipos/modelo'

/** Modo local: contraseña de demostración común para todos los usuarios semilla. */
export const CLAVE_DEMO = 'viajes123'

/** El navegador no permite guardar datos locales (modo incógnito estricto o almacenamiento bloqueado). */
export class ErrorAlmacenamiento extends Error {
  constructor() {
    super('Este navegador no permite guardar los datos de la demostración. Ábrela fuera del modo incógnito o prueba con otro navegador.')
    this.name = 'ErrorAlmacenamiento'
  }
}

/** Cuentas demo que muestra la pantalla de ingreso. */
export const CUENTAS_DEMO: readonly { correo: string; etiqueta: string; rol: Rol }[] = [
  { correo: 'admin@demo.cl', etiqueta: 'Administradora', rol: 'admin' },
  { correo: 'despacho@demo.cl', etiqueta: 'Despachador', rol: 'despachador' },
  { correo: 'conductor@demo.cl', etiqueta: 'Conductor principal', rol: 'conductor' },
  { correo: 'conductor2@demo.cl', etiqueta: 'Conductor de apoyo', rol: 'conductor' },
]

/** Inicio de cada rol: conductor → /app, despachador → /despacho, admin → /admin. */
export const RUTA_INICIO: Record<Rol, string> = {
  conductor: '/app',
  despachador: '/despacho',
  admin: '/admin',
}

/** Destino tras ingresar: la ruta pedida si corresponde al rol; si no, el inicio del rol. */
export function destinoPorRol(rol: Rol, desde?: string): string {
  const base = RUTA_INICIO[rol]
  return desde && (desde === base || desde.startsWith(`${base}/`)) ? desde : base
}

interface EstadoSesion {
  usuario: Usuario | null
  recordar: boolean
  ingresar: (identificador: string, clave: string, recordar: boolean) => Promise<Usuario>
  salir: () => void
}

/** Guarda en localStorage si "Recordarme", si no en sessionStorage. */
const almacenamiento = createJSONStorage<Pick<EstadoSesion, 'usuario' | 'recordar'>>(() => ({
  getItem: (k) => {
    try {
      return localStorage.getItem(k) ?? sessionStorage.getItem(k)
    } catch {
      return null
    }
  },
  setItem: (k, v) => {
    try {
      const recordar = (JSON.parse(v) as { state?: { recordar?: boolean } }).state?.recordar
      ;(recordar ? localStorage : sessionStorage).setItem(k, v)
      ;(recordar ? sessionStorage : localStorage).removeItem(k)
    } catch {
      // almacenamiento no disponible (modo privado): la sesión vive solo en memoria
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k)
      sessionStorage.removeItem(k)
    } catch {
      // sin almacenamiento
    }
  },
}))

export const useSesion = create<EstadoSesion>()(
  persist(
    (set) => ({
      usuario: null,
      recordar: false,
      ingresar: async (identificador, clave, recordar) => {
        const valor = identificador.trim()
        // Si la carga inicial de la demo falló (p. ej. en el teléfono), se reintenta antes de buscar la cuenta
        try {
          if ((await db.usuarios.count()) === 0) await sembrarSiVacia(db)
        } catch (error) {
          console.error('No se pudo preparar la base local', error)
          throw new ErrorAlmacenamiento()
        }
        const usuario = esCorreo(valor)
          ? await db.usuarios.where('correo').equalsIgnoreCase(valor).first()
          : (await db.usuarios.toArray()).find((u) => limpiarRut(u.rut) === limpiarRut(valor))
        if (!usuario || clave !== CLAVE_DEMO) throw new Error('RUT, correo o contraseña incorrectos')
        if (!usuario.activo) throw new Error('La cuenta está desactivada')
        set({ usuario, recordar })
        return usuario
      },
      salir: () => set({ usuario: null }),
    }),
    {
      name: 'mas-viajes-demo-sesion',
      storage: almacenamiento,
      partialize: (s) => ({ usuario: s.usuario, recordar: s.recordar }),
    },
  ),
)
