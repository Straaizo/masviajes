import type { Configuracion, ModeloTarifa, Tarifa, TarifaFijaPasajero, TarifaVariable } from '@/tipos/modelo'
import { fechaIso } from './periodo'
import { normalizar } from './texto'
import { comunaDeDireccion } from './rutas'

/* Motor de cálculo puro del cobro de un viaje (spec sección 3). Sin acceso a datos. */

const MINUTOS_DIA = 24 * 60
const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/

/* ---------- Tiempo ---------- */

/** 'HH:mm' → minutos desde las 00:00; null si el formato no es válido. */
export function minutosDelDia(hora: string): number | null {
  const m = HORA.exec(hora.trim())
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

/** Minutos entre dos horas 'HH:mm'. Si el término es menor que el inicio, el viaje cruzó la medianoche. */
export function minutosEntreHoras(horaInicio: string, horaTermino: string): number {
  const i = minutosDelDia(horaInicio)
  const f = minutosDelDia(horaTermino)
  if (i === null || f === null) return 0
  return (f - i + MINUTOS_DIA) % MINUTOS_DIA
}

/** Minutos entre dos instantes ISO (redondeado, nunca negativo). */
export function minutosEntreInstantes(inicioIso: string, finIso: string): number {
  const ms = new Date(finIso).getTime() - new Date(inicioIso).getTime()
  if (!Number.isFinite(ms)) return 0
  return Math.max(0, Math.round(ms / 60_000))
}

/**
 * Instantes ISO a partir del día del servicio y las horas 'HH:mm' (hora local).
 * Si el término es menor que el inicio, el término cae al día siguiente.
 */
export function instantesDesdeHoras(
  fecha: string,
  horaInicio: string,
  horaTermino: string,
): { inicio_at: string; fin_at: string } {
  const [a = 0, mes = 1, d = 1] = fecha.split('-').map(Number)
  const i = minutosDelDia(horaInicio) ?? 0
  const inicio = new Date(a, mes - 1, d, Math.floor(i / 60), i % 60)
  const fin = new Date(inicio.getTime() + minutosEntreHoras(horaInicio, horaTermino) * 60_000)
  return { inicio_at: inicio.toISOString(), fin_at: fin.toISOString() }
}

/** Instante ISO → 'HH:mm' (hora local). */
export function horaDeInstante(iso: string): string {
  const f = new Date(iso)
  return `${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`
}

/** Instante ISO → día local 'YYYY-MM-DD'. */
export function fechaDeInstante(iso: string): string {
  return fechaIso(new Date(iso))
}

/* ---------- Elección de tarifa ---------- */

/** La tarifa está vigente el día `fecha` ('YYYY-MM-DD'). */
export function tarifaVigente(tarifa: Pick<Tarifa, 'vigente_desde' | 'vigente_hasta'>, fecha: string): boolean {
  if (tarifa.vigente_desde && fecha < tarifa.vigente_desde) return false
  if (tarifa.vigente_hasta && fecha > tarifa.vigente_hasta) return false
  return true
}

/** La variante cubre `pasajeros` (fija por pasajero y variables sin rango cubren cualquier cantidad). */
export function tarifaCubrePasajeros(tarifa: Tarifa, pasajeros: number): boolean {
  if (tarifa.modelo !== 'variable') return true
  if (tarifa.pasajeros_min !== null && pasajeros < tarifa.pasajeros_min) return false
  if (tarifa.pasajeros_max !== null && pasajeros > tarifa.pasajeros_max) return false
  return true
}

function tieneRango(t: Tarifa): boolean {
  return t.modelo === 'variable' && (t.pasajeros_min !== null || t.pasajeros_max !== null)
}

/** Tarifas activas y vigentes de la empresa, en el orden recibido. */
export function tarifasDisponibles(tarifas: readonly Tarifa[], empresaId: string, fecha: string): Tarifa[] {
  return tarifas.filter((t) => t.empresa_id === empresaId && t.activa && tarifaVigente(t, fecha))
}

/**
 * Tarifa sugerida para un viaje: entre las activas y vigentes de la empresa, primero la variante
 * con rango de pasajeros que cubre `pasajeros`; si no, la primera sin rango; si no, la primera.
 * null si la empresa no tiene tarifas (particular → cobro manual).
 */
export function elegirTarifa(
  tarifas: readonly Tarifa[],
  criterio: { empresa_id: string; pasajeros: number; fecha: string },
): Tarifa | null {
  const candidatas = tarifasDisponibles(tarifas, criterio.empresa_id, criterio.fecha)
  return (
    candidatas.find((t) => tieneRango(t) && tarifaCubrePasajeros(t, criterio.pasajeros)) ??
    candidatas.find((t) => !tieneRango(t)) ??
    candidatas[0] ??
    null
  )
}

/** Monto fijo del pasajero en la lista de la tarifa (comparación sin tildes ni mayúsculas); null si no está. */
export function montoPasajero(tarifa: TarifaFijaPasajero, nombre: string): number | null {
  const buscado = normalizar(nombre)
  if (!buscado) return null
  return tarifa.pasajeros.find((p) => normalizar(p.nombre_pasajero) === buscado)?.monto ?? null
}

/* ---------- Pago Móvil ---------- */

export interface DatosRecorrido {
  km: number
  minutos: number
  peaje: number
  estacionamiento: number
}

export type MotivoManual = 'sin_tarifa' | 'pasajero_no_listado'

export interface DesgloseCobro {
  modelo: ModeloTarifa | 'manual'
  bajada: number
  /** km × costo_km (redondeado para mostrar) */
  monto_km: number
  /** Variable: minutos × costo_minuto. Fija: minutos extra × costo_minuto_extra */
  monto_minutos: number
  /** Minutos cobrados: variable = todos; fija = solo los que exceden los incluidos */
  minutos_cobrados: number
  /** Monto fijo del pasajero (tarifa fija por pasajero) */
  monto_pasajero: number
  peaje: number
  estacionamiento: number
  /** Pago Móvil; null si requiere monto manual y no se ingresó */
  total: number | null
  /** Se necesita (o se usó) un monto a mano */
  requiere_manual: boolean
  motivo_manual: MotivoManual | null
}

function desgloseVacio(datos: DatosRecorrido): DesgloseCobro {
  return {
    modelo: 'manual',
    bajada: 0,
    monto_km: 0,
    monto_minutos: 0,
    minutos_cobrados: 0,
    monto_pasajero: 0,
    peaje: Math.round(datos.peaje),
    estacionamiento: Math.round(datos.estacionamiento),
    total: null,
    requiere_manual: true,
    motivo_manual: 'sin_tarifa',
  }
}

/** Pago Móvil = bajada + km × costo_km + minutos × costo_minuto + peaje + estacionamiento (redondeado). */
export function calcularTarifaVariable(tarifa: TarifaVariable, datos: DatosRecorrido): DesgloseCobro {
  const km = datos.km * tarifa.costo_km
  const min = datos.minutos * tarifa.costo_minuto
  return {
    modelo: 'variable',
    bajada: tarifa.bajada,
    monto_km: Math.round(km),
    monto_minutos: Math.round(min),
    minutos_cobrados: datos.minutos,
    monto_pasajero: 0,
    peaje: Math.round(datos.peaje),
    estacionamiento: Math.round(datos.estacionamiento),
    total: Math.round(tarifa.bajada + km + min + datos.peaje + datos.estacionamiento),
    requiere_manual: false,
    motivo_manual: null,
  }
}

/**
 * Pago Móvil = monto del pasajero + max(0, minutos − incluidos) × costo_minuto_extra + peaje + estacionamiento.
 * Si el pasajero no está en la lista, `total` es null y `requiere_manual` true.
 */
export function calcularTarifaFijaPasajero(
  tarifa: TarifaFijaPasajero,
  datos: DatosRecorrido & { nombre_pasajero: string },
): DesgloseCobro {
  const extra = Math.max(0, datos.minutos - tarifa.minutos_incluidos)
  const montoExtra = extra * tarifa.costo_minuto_extra
  const fijo = montoPasajero(tarifa, datos.nombre_pasajero)
  return {
    modelo: 'fija_pasajero',
    bajada: 0,
    monto_km: 0,
    monto_minutos: Math.round(montoExtra),
    minutos_cobrados: extra,
    monto_pasajero: fijo ?? 0,
    peaje: Math.round(datos.peaje),
    estacionamiento: Math.round(datos.estacionamiento),
    total: fijo === null ? null : Math.round(fijo + montoExtra + datos.peaje + datos.estacionamiento),
    requiere_manual: fijo === null,
    motivo_manual: fijo === null ? 'pasajero_no_listado' : null,
  }
}

/**
 * Pago Móvil según la tarifa. Sin tarifa (particular) o con pasajero fuera de la lista, el cobro es manual:
 * `pago_movil_manual` es el Pago Móvil total (no se le suman peaje ni estacionamiento).
 * Si se entrega `pago_movil_manual` con tarifa, prevalece sobre el cálculo (queda como manual).
 */
export function calcularPagoMovil(
  tarifa: Tarifa | null,
  datos: DatosRecorrido & { nombre_pasajero?: string; pago_movil_manual?: number | null },
): DesgloseCobro {
  const base: DesgloseCobro =
    tarifa === null
      ? desgloseVacio(datos)
      : tarifa.modelo === 'variable'
        ? calcularTarifaVariable(tarifa, datos)
        : calcularTarifaFijaPasajero(tarifa, { ...datos, nombre_pasajero: datos.nombre_pasajero ?? '' })
  const manual = datos.pago_movil_manual
  if (manual !== null && manual !== undefined && Number.isFinite(manual)) {
    return {
      ...base,
      total: Math.round(manual),
      requiere_manual: true,
      motivo_manual: base.motivo_manual ?? (tarifa === null ? 'sin_tarifa' : null),
    }
  }
  return base
}

/* ---------- Valor (comisión del conductor) ---------- */

export interface ComisionAplicada {
  tipo: 'porcentaje' | 'monto'
  /** % (20 = 20 %) o monto en pesos */
  valor: number
}

/** Comisión del conductor que corresponde: la de la tarifa o el % por defecto de Configuración. */
export function comisionAplicada(
  tarifa: Pick<Tarifa, 'comision_conductor_tipo' | 'comision_conductor_valor'> | null,
  config: Pick<Configuracion, 'comision_conductor_pct_defecto'>,
): ComisionAplicada {
  if (tarifa?.comision_conductor_tipo === 'monto' && tarifa.comision_conductor_valor !== null)
    return { tipo: 'monto', valor: tarifa.comision_conductor_valor }
  return { tipo: 'porcentaje', valor: tarifa?.comision_conductor_valor ?? config.comision_conductor_pct_defecto }
}

/** Valor = round(Pago Móvil × comisión %) o el monto fijo de la tarifa. */
export function calcularValor(
  pagoMovil: number,
  tarifa: Pick<Tarifa, 'comision_conductor_tipo' | 'comision_conductor_valor'> | null,
  config: Pick<Configuracion, 'comision_conductor_pct_defecto'>,
): number {
  const c = comisionAplicada(tarifa, config)
  return c.tipo === 'monto' ? Math.round(c.valor) : Math.round((pagoMovil * c.valor) / 100)
}

/* ---------- Comentario de pago ---------- */

/** "Av. Apoquindo 4500, Las Condes[, Región Metropolitana, Chile]" → "Las Condes" (ignora región y país). */
export function extraerComuna(direccion: string): string {
  return comunaDeDireccion(direccion)
}

/** "Traslado Las Condes a Pudahuel (3 pasajeros)"; el sufijo solo si hay más de 1 pasajero. */
export function generarComentario(origen: string, destino: string, pasajeros: number): string {
  const desde = extraerComuna(origen).trim()
  const hasta = extraerComuna(destino).trim()
  // Sin origen o destino no se genera ("Traslado  a" se veía con huecos)
  if (!desde || !hasta) return ''
  const base = `Traslado ${desde} a ${hasta}`
  return pasajeros > 1 ? `${base} (${pasajeros} pasajeros)` : base
}

/* ---------- Cálculo completo ---------- */

export interface EntradaCobroViaje extends DatosRecorrido {
  tarifa: Tarifa | null
  config: Pick<Configuracion, 'comision_conductor_pct_defecto'>
  nombre_pasajero?: string
  /** Pago Móvil a mano (particular, pasajero fuera de lista o corrección) */
  pago_movil_manual?: number | null
  /** Valor a mano (sobrescribe la comisión calculada) */
  valor_manual?: number | null
}

export interface ResultadoCobroViaje {
  desglose: DesgloseCobro
  comision: ComisionAplicada
  /** null si falta el monto manual */
  pago_movil: number | null
  valor: number | null
  monto_manual: boolean
  valor_manual: boolean
}

/** Pago Móvil + Valor de un viaje, listo para la tarjeta de cálculo en vivo y para guardar. */
export function calcularCobroViaje(entrada: EntradaCobroViaje): ResultadoCobroViaje {
  const desglose = calcularPagoMovil(entrada.tarifa, entrada)
  const comision = comisionAplicada(entrada.tarifa, entrada.config)
  const valorManual = entrada.valor_manual
  const hayValorManual = valorManual !== null && valorManual !== undefined && Number.isFinite(valorManual)
  const valor = hayValorManual
    ? Math.round(valorManual)
    : desglose.total === null
      ? null
      : calcularValor(desglose.total, entrada.tarifa, entrada.config)
  return {
    desglose,
    comision,
    pago_movil: desglose.total,
    valor,
    monto_manual: desglose.requiere_manual,
    valor_manual: hayValorManual,
  }
}
