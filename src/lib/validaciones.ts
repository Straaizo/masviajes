import type { MedioPago } from '@/tipos/modelo'
import { minutosDelDia } from './tarifas'

/* Validaciones de negocio (spec sección 3, punto 10). Devuelven el mensaje listo para mostrar o null. */

export const IVA_CHILE = 0.19
/** Tolerancia en pesos para neto + IVA = total e IVA = 19 % del neto */
export const TOLERANCIA_BOLETA = 1

/** km ≥ 0 con máximo 1 decimal. */
export function validarKm(km: number | null | undefined, obligatorio = true): string | null {
  if (km === null || km === undefined || Number.isNaN(km)) return obligatorio ? 'Ingresa los kilómetros' : null
  if (!Number.isFinite(km) || km < 0) return 'Los kilómetros no pueden ser negativos'
  if (Math.abs(km * 10 - Math.round(km * 10)) > 1e-6) return 'Usa máximo 1 decimal en los kilómetros'
  return null
}

/** Monto en pesos: entero ≥ 0 (peaje, estacionamiento, montos de carga). */
export function validarMontoPesos(monto: number | null | undefined, etiqueta: string, obligatorio = false): string | null {
  if (monto === null || monto === undefined || Number.isNaN(monto)) return obligatorio ? `Ingresa ${etiqueta}` : null
  if (!Number.isFinite(monto) || monto < 0) return `${capitalizar(etiqueta)} no puede ser negativo`
  if (!Number.isInteger(monto)) return `${capitalizar(etiqueta)} debe ser un monto en pesos, sin decimales`
  return null
}

/** Monto obligatorio y mayor que cero (Pago Móvil manual, montos de pago y carga). */
export function validarMontoPositivo(monto: number | null | undefined, etiqueta: string): string | null {
  const error = validarMontoPesos(monto, etiqueta, true)
  if (error) return error
  return (monto ?? 0) > 0 ? null : `${capitalizar(etiqueta)} debe ser mayor que cero`
}

export function validarHora(hora: string | null | undefined, etiqueta: string, obligatoria = true): string | null {
  if (!hora) return obligatoria ? `Ingresa la ${etiqueta}` : null
  return minutosDelDia(hora) === null ? `Revisa la ${etiqueta} (formato HH:mm)` : null
}

export function validarPasajeros(n: number | null | undefined): string | null {
  if (n === null || n === undefined || Number.isNaN(n)) return 'Ingresa la cantidad de pasajeros'
  if (!Number.isInteger(n) || n < 1) return 'Debe haber al menos 1 pasajero'
  return null
}

/* ---------- Teléfono ---------- */

function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, '')
}

/**
 * Normaliza a "+56 9 1234 5678" los móviles chilenos (acepta "912345678", "56912345678", "+56 9 ...").
 * Fijos chilenos de 9 dígitos → "+56 2 2345 6789". Extranjeros (empiezan con + y otro código) quedan
 * como "+<dígitos>". Si no se reconoce, devuelve el texto recortado.
 */
export function formatearTelefono(texto: string): string {
  const limpio = texto.trim()
  let d = soloDigitos(limpio)
  if (d.length === 11 && d.startsWith('56')) d = d.slice(2)
  else if (d.length === 8 && !limpio.startsWith('+')) d = `9${d}`
  if (d.length === 9 && (!limpio.startsWith('+') || limpio.replace(/\s/g, '').startsWith('+56'))) {
    return `+56 ${d.slice(0, 1)} ${d.slice(1, 5)} ${d.slice(5)}`
  }
  if (limpio.startsWith('+') && d.length >= 8 && d.length <= 15) return `+${d}`
  return limpio
}

/** Teléfono chileno (9 dígitos tras +56) o extranjero (+ y 8 a 15 dígitos). */
export function validarTelefono(texto: string | null | undefined, obligatorio = false): string | null {
  const valor = (texto ?? '').trim()
  if (!valor) return obligatorio ? 'Ingresa el teléfono' : null
  const formateado = formatearTelefono(valor)
  if (/^\+56 \d \d{4} \d{4}$/.test(formateado)) return null
  if (/^\+\d{8,15}$/.test(formateado) && !formateado.startsWith('+56')) return null
  return 'Revisa el teléfono. Ejemplo: +56 9 1234 5678'
}

/* ---------- Completar viaje ---------- */

export interface DatosValidarViaje {
  hora_inicio: string
  hora_termino: string
  km: number | null
  peaje: number | null
  estacionamiento: number | null
  pasajeros: number | null
  medio_pago: MedioPago | null
  telefono_pasajero?: string
  /** Se requiere monto manual (sin tarifa o pasajero fuera de lista) */
  requiere_monto_manual: boolean
  pago_movil_manual?: number | null
}

export type ErroresViaje = Partial<Record<keyof DatosValidarViaje, string>>

/** Errores del formulario Completar viaje (objeto vacío = válido). */
export function validarCompletarViaje(datos: DatosValidarViaje): ErroresViaje {
  const errores: ErroresViaje = {}
  const poner = (campo: keyof DatosValidarViaje, mensaje: string | null) => {
    if (mensaje) errores[campo] = mensaje
  }
  poner('hora_inicio', validarHora(datos.hora_inicio, 'hora de inicio'))
  poner('hora_termino', validarHora(datos.hora_termino, 'hora de término'))
  poner('km', validarKm(datos.km))
  poner('peaje', validarMontoPesos(datos.peaje, 'el peaje'))
  poner('estacionamiento', validarMontoPesos(datos.estacionamiento, 'el estacionamiento'))
  poner('pasajeros', validarPasajeros(datos.pasajeros))
  if (!datos.medio_pago) poner('medio_pago', 'Elige el medio de pago')
  poner('telefono_pasajero', validarTelefono(datos.telefono_pasajero))
  if (datos.requiere_monto_manual) poner('pago_movil_manual', validarMontoPositivo(datos.pago_movil_manual, 'el cobro'))
  return errores
}

/* ---------- Boleta de combustible ---------- */

/** IVA del neto (redondeado). */
export function calcularIva(neto: number): number {
  return Math.round(neto * IVA_CHILE)
}

/** Neto e IVA a partir del total (para autocompletar la boleta). */
export function desglosarTotal(total: number): { neto: number; iva: number } {
  const neto = Math.round(total / (1 + IVA_CHILE))
  return { neto, iva: total - neto }
}

export interface ResultadoBoleta {
  /** Bloquea guardar: neto + IVA ≠ total (± tolerancia) o montos inválidos */
  error: string | null
  /** No bloquea: el IVA no es el 19 % del neto */
  aviso: string | null
}

export function validarBoleta(b: { neto: number; iva: number; total: number }): ResultadoBoleta {
  const invalido =
    validarMontoPesos(b.neto, 'el neto', true) ??
    validarMontoPesos(b.iva, 'el IVA', true) ??
    validarMontoPesos(b.total, 'el total', true)
  if (invalido) return { error: invalido, aviso: null }
  const error =
    Math.abs(b.neto + b.iva - b.total) > TOLERANCIA_BOLETA ? 'Neto + IVA no coincide con el total de la boleta' : null
  const aviso =
    Math.abs(calcularIva(b.neto) - b.iva) > TOLERANCIA_BOLETA ? 'El IVA no corresponde al 19 % del neto. Revísalo.' : null
  return { error, aviso }
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
