/** Periodos de consulta del panel admin. Todas las fechas en hora local del navegador. */

export type ClavePeriodo = 'semana' | 'mes' | '30d' | 'personalizado'

export interface Rango {
  /** Inicio inclusivo */
  desde: Date
  /** Fin exclusivo */
  hasta: Date
}

export const OPCIONES_PERIODO: readonly { valor: ClavePeriodo; etiqueta: string }[] = [
  { valor: 'semana', etiqueta: 'Esta semana' },
  { valor: 'mes', etiqueta: 'Este mes' },
  { valor: '30d', etiqueta: 'Últimos 30 días' },
  { valor: 'personalizado', etiqueta: 'Personalizado' },
]

const TEXTO_ANTERIOR: Record<ClavePeriodo, string> = {
  semana: 'la semana anterior',
  mes: 'el mes anterior',
  '30d': 'los 30 días anteriores',
  personalizado: 'el periodo anterior',
}

export function textoPeriodoAnterior(clave: ClavePeriodo): string {
  return TEXTO_ANTERIOR[clave]
}

export function esClavePeriodo(valor: string | null): valor is ClavePeriodo {
  return valor === 'semana' || valor === 'mes' || valor === '30d' || valor === 'personalizado'
}

export function inicioDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
}

export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias, fecha.getHours(), fecha.getMinutes(), fecha.getSeconds(), fecha.getMilliseconds())
}

/** Lunes 00:00 de la semana de `fecha`. */
export function inicioSemana(fecha: Date): Date {
  const dia = inicioDia(fecha)
  const desdeLunes = (dia.getDay() + 6) % 7
  return sumarDias(dia, -desdeLunes)
}

/** "2026-11-27" (local) → Date 00:00 local; null si no es válida. */
export function parsearFechaIso(texto: string | null | undefined): Date | null {
  if (!texto || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return null
  const [a, m, d] = texto.split('-').map(Number) as [number, number, number]
  const fecha = new Date(a, m - 1, d)
  return fecha.getMonth() === m - 1 ? fecha : null
}

/** Date → "2026-11-27" (local). */
export function fechaIso(fecha: Date): string {
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${m}-${d}`
}

/**
 * Rango del periodo. En 'personalizado' `desde`/`hasta` son días inclusivos ("2026-11-01".."2026-11-30");
 * si faltan, se usa el mes actual.
 */
export function rangoPeriodo(clave: ClavePeriodo, ahora: Date, desde?: string | null, hasta?: string | null): Rango {
  const hoy = inicioDia(ahora)
  switch (clave) {
    case 'semana': {
      const inicio = inicioSemana(hoy)
      return { desde: inicio, hasta: sumarDias(inicio, 7) }
    }
    case 'mes':
      return { desde: new Date(hoy.getFullYear(), hoy.getMonth(), 1), hasta: new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1) }
    case '30d':
      return { desde: sumarDias(hoy, -29), hasta: sumarDias(hoy, 1) }
    case 'personalizado': {
      const d = parsearFechaIso(desde)
      const h = parsearFechaIso(hasta)
      if (!d || !h) return rangoPeriodo('mes', ahora)
      const [a, b] = d <= h ? [d, h] : [h, d]
      return { desde: a, hasta: sumarDias(b, 1) }
    }
  }
}

/**
 * Periodo anterior comparable "a la fecha": si el periodo actual aún no termina, se compara
 * el mismo tramo transcurrido (p. ej. lunes a jueves contra lunes a jueves de la semana anterior).
 */
export function rangoAnterior(clave: ClavePeriodo, rango: Rango, ahora: Date): Rango {
  const finEfectivo = ahora < rango.hasta ? (ahora > rango.desde ? ahora : rango.desde) : rango.hasta
  const transcurrido = finEfectivo.getTime() - rango.desde.getTime()
  let desde: Date
  if (clave === 'mes') desde = new Date(rango.desde.getFullYear(), rango.desde.getMonth() - 1, 1)
  else if (clave === 'semana') desde = sumarDias(rango.desde, -7)
  else if (clave === '30d') desde = sumarDias(rango.desde, -30)
  else {
    const dias = Math.round((rango.hasta.getTime() - rango.desde.getTime()) / 86_400_000)
    desde = sumarDias(rango.desde, -dias)
  }
  const hasta = new Date(Math.min(desde.getTime() + transcurrido, rango.desde.getTime()))
  return { desde, hasta }
}

export function enRango(fecha: string | Date, rango: Rango): boolean {
  const t = new Date(fecha).getTime()
  return t >= rango.desde.getTime() && t < rango.hasta.getTime()
}

/** Variación porcentual redondeada; null si no hay base de comparación. */
export function variacion(actual: number, anterior: number): number | null {
  if (!Number.isFinite(anterior) || anterior <= 0) return null
  return Math.round(((actual - anterior) / anterior) * 100)
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** "27 nov" */
export function fechaCorta(fecha: Date | string): string {
  const f = new Date(fecha)
  return `${f.getDate()} ${MESES[f.getMonth()]}`
}

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/** "Mar 1" (chips de fecha) */
export function diaCorto(fecha: Date | string): string {
  const f = new Date(fecha)
  return `${DIAS_CORTOS[f.getDay()]} ${f.getDate()}`
}

/** "27 nov 2026" */
export function fechaMedia(fecha: Date | string): string {
  const f = new Date(fecha)
  return `${fechaCorta(f)} ${f.getFullYear()}`
}

/** "23 nov – 29 nov 2026" (hasta exclusivo → muestra el día anterior) */
export function textoRango(rango: Rango): string {
  const ultimo = sumarDias(rango.hasta, -1)
  return `${fechaCorta(rango.desde)} – ${fechaMedia(ultimo)}`
}

/** Días enteros entre hoy y la fecha "YYYY-MM-DD" (negativo si ya pasó). */
export function diasHasta(fechaTexto: string, ahora: Date): number | null {
  const fecha = parsearFechaIso(fechaTexto.slice(0, 10))
  if (!fecha) return null
  return Math.round((fecha.getTime() - inicioDia(ahora).getTime()) / 86_400_000)
}

/** "Vence hoy", "Vence en 9 días", "Venció hace 3 días" */
export function textoVencimiento(dias: number): string {
  if (dias === 0) return 'Vence hoy'
  if (dias === 1) return 'Vence mañana'
  if (dias > 0) return `Vence en ${dias} días`
  return dias === -1 ? 'Venció ayer' : `Venció hace ${-dias} días`
}

/* ---------- Días y meses como texto ('YYYY-MM-DD' / 'aaaa-mm', hora local) ---------- */

const MESES_LARGOS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

/** Hoy como 'YYYY-MM-DD' (local). */
export function hoyIso(ahora: Date = new Date()): string {
  return fechaIso(ahora)
}

/** 'YYYY-MM-DD' + n días → 'YYYY-MM-DD'. */
export function desplazarFechaIso(fecha: string, dias: number): string {
  const base = parsearFechaIso(fecha)
  if (!base) return fecha
  return fechaIso(sumarDias(base, dias))
}

/** 'YYYY-MM-DD' → Date a mediodía local (seguro para formatear sin saltos de día). */
export function fechaDesdeIso(fecha: string): Date {
  const base = parsearFechaIso(fecha.slice(0, 10)) ?? new Date()
  return new Date(base.getFullYear(), base.getMonth(), base.getDate(), 12)
}

/** (2026, 10) → '2026-10' */
export function formarPeriodo(anio: number, mes: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}`
}

/** '2026-10' → { anio: 2026, mes: 10 }; null si no es válido. */
export function parsearPeriodo(periodo: string | null | undefined): { anio: number; mes: number } | null {
  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) return null
  const [anio, mes] = periodo.split('-').map(Number) as [number, number]
  return mes >= 1 && mes <= 12 ? { anio, mes } : null
}

/** Mes de una fecha 'YYYY-MM-DD' o Date → 'aaaa-mm'. */
export function periodoDe(fecha: string | Date): string {
  return typeof fecha === 'string' ? fecha.slice(0, 7) : fechaIso(fecha).slice(0, 7)
}

export function periodoActual(ahora: Date = new Date()): string {
  return periodoDe(ahora)
}

/** '2026-01' → '2025-12' (n negativo retrocede, positivo avanza). */
export function desplazarPeriodo(periodo: string, meses: number): string {
  const p = parsearPeriodo(periodo)
  if (!p) return periodo
  const d = new Date(p.anio, p.mes - 1 + meses, 1)
  return formarPeriodo(d.getFullYear(), d.getMonth() + 1)
}

/** Fechas 'YYYY-MM-DD' → "octubre y noviembre" (meses distintos en orden; agrega el año si hay más de uno). */
export function listaMeses(fechas: readonly string[]): string {
  const periodos = [...new Set(fechas.map((f) => f.slice(0, 7)))].sort()
  const variosAnios = new Set(periodos.map((p) => p.slice(0, 4))).size > 1
  const nombres = periodos.map((p) => (variosAnios ? nombrePeriodo(p) : (nombrePeriodo(p).split(' ')[0] ?? p)).toLowerCase())
  if (nombres.length <= 1) return nombres[0] ?? ''
  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`
}

/** '2026-10' → "Octubre 2026" */
export function nombrePeriodo(periodo: string): string {
  const p = parsearPeriodo(periodo)
  return p ? `${MESES_LARGOS[p.mes - 1]} ${p.anio}` : periodo
}

/** Primer y último día del mes ('YYYY-MM-DD', inclusivos). */
export function limitesPeriodo(periodo: string): { desde: string; hasta: string } {
  const p = parsearPeriodo(periodo) ?? parsearPeriodo(periodoActual())!
  const ultimo = new Date(p.anio, p.mes, 0).getDate()
  return { desde: `${formarPeriodo(p.anio, p.mes)}-01`, hasta: `${formarPeriodo(p.anio, p.mes)}-${String(ultimo).padStart(2, '0')}` }
}
