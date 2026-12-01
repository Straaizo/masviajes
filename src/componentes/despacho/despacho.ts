import type { ViajeDetallado } from '@/datos/consultas'
import { formatearDuracion } from '@/componentes/viaje'
import { compararCronologico } from '@/lib/pagos'
import { minutosDelDia } from '@/lib/tarifas'
import type { EstadoViaje } from '@/tipos/modelo'

/* Reglas de presentación del tablero de despacho (spec UX §4.4). Sin acceso a datos. */

export type ColumnaTablero = 'programados' | 'en_curso' | 'completados'

export const COLUMNAS: readonly { valor: ColumnaTablero; etiqueta: string; vacio: string; estado: EstadoViaje }[] = [
  { valor: 'programados', etiqueta: 'Programados', vacio: 'Sin viajes programados', estado: 'programado' },
  { valor: 'en_curso', etiqueta: 'En curso', vacio: 'Ninguno en curso', estado: 'en_curso' },
  { valor: 'completados', etiqueta: 'Completados', vacio: 'Aún no se completan viajes', estado: 'completado' },
]

/** Minutos de tolerancia antes de marcar "Atrasado". */
export const TOLERANCIA_ATRASO = 15
/** Minutos en curso desde los que se marca "Más de 2 h". */
export const LIMITE_EN_CURSO = 120

/** Instante local de la hora programada del viaje (null si no tiene hora). */
export function instanteProgramado(v: Pick<ViajeDetallado, 'fecha' | 'hora_programada'>): Date | null {
  if (!v.hora_programada) return null
  const minutos = minutosDelDia(v.hora_programada)
  if (minutos === null) return null
  const [a = 0, m = 1, d = 1] = v.fecha.split('-').map(Number)
  return new Date(a, m - 1, d, Math.floor(minutos / 60), minutos % 60)
}

/** Minutos de atraso de un programado (0 si no está atrasado más allá de la tolerancia). */
export function minutosAtraso(v: ViajeDetallado, ahora: Date): number {
  if (v.estado !== 'programado') return 0
  const programado = instanteProgramado(v)
  if (!programado) return 0
  const minutos = Math.floor((ahora.getTime() - programado.getTime()) / 60_000)
  return minutos > TOLERANCIA_ATRASO ? minutos : 0
}

/** Minutos que lleva en curso (0 si no ha iniciado). */
export function minutosEnCurso(v: ViajeDetallado, ahora: Date): number {
  if (v.estado !== 'en_curso' || !v.inicio_at) return 0
  return Math.max(0, Math.floor((ahora.getTime() - new Date(v.inicio_at).getTime()) / 60_000))
}

/** Textos de alerta de la tarjeta: "Atrasado 20 min", "Más de 2 h". */
export function alertasDespacho(v: ViajeDetallado, ahora: Date): string[] {
  const alertas: string[] = []
  const atraso = minutosAtraso(v, ahora)
  if (atraso > 0) alertas.push(atraso >= 24 * 60 ? 'Atrasado más de 1 día' : `Atrasado ${formatearDuracion(atraso)}`)
  if (minutosEnCurso(v, ahora) > LIMITE_EN_CURSO) alertas.push('Más de 2 h')
  return alertas
}

/** Agrupa los viajes del día por columna con el orden de la spec (los cancelados quedan aparte). */
export function agruparTablero(viajes: readonly ViajeDetallado[]) {
  const programados = viajes.filter((v) => v.estado === 'programado').sort(compararCronologico)
  const enCurso = viajes
    .filter((v) => v.estado === 'en_curso')
    .sort((a, b) => (a.inicio_at ?? '').localeCompare(b.inicio_at ?? ''))
  const completados = viajes
    .filter((v) => v.estado === 'completado')
    .sort((a, b) => (b.fin_at ?? b.actualizado_at).localeCompare(a.fin_at ?? a.actualizado_at))
  const cancelados = viajes.filter((v) => v.estado === 'cancelado').sort(compararCronologico)
  return { programados, en_curso: enCurso, completados, cancelados } satisfies Record<ColumnaTablero | 'cancelados', ViajeDetallado[]>
}

/** Primer nombre y apellido abreviado: "Luis Herrera" → "Luis H." (tarjetas compactas). */
export function nombreCorto(nombre: string | undefined): string {
  if (!nombre) return 'Sin conductor'
  const [primero, segundo] = nombre.trim().split(/\s+/)
  return segundo ? `${primero} ${segundo.charAt(0)}.` : (primero ?? nombre)
}
