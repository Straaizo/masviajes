const ZONA = 'America/Santiago'

const fmtDecimal = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const fmtFecha = new Intl.DateTimeFormat('es-CL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: ZONA,
})
const fmtHora = new Intl.DateTimeFormat('es-CL', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: ZONA,
})

/** Punto de miles fijo, sin depender de la versión de ICU del navegador. */
function conMiles(n: number): string {
  const signo = n < 0 ? '-' : ''
  return signo + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function formatearCLP(monto: number): string {
  return `$${conMiles(monto)}`
}

export function formatearKm(km: number): string {
  return `${fmtDecimal.format(km)} km`
}

export function formatearOdometro(km: number): string {
  return `${conMiles(km)} km`
}

export function formatearLitros(litros: number): string {
  return `${fmtDecimal.format(litros)} L`
}

export function formatearEntero(n: number): string {
  return conMiles(n)
}

/** "Viernes 27 de noviembre" */
export function formatearFecha(fecha: Date | string): string {
  const partes = fmtFecha.formatToParts(new Date(fecha))
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? ''
  const dia = valor('weekday')
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)} ${valor('day')} de ${valor('month')}`
}

/** "14:05" */
export function formatearHora(fecha: Date | string): string {
  return fmtHora.format(new Date(fecha))
}

/** "RTJK45" → "RTJK·45" ; "AB1234" → "AB·12·34" */
export function formatearPatente(patente: string): string {
  const limpia = patente.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (/^[A-Z]{4}\d{2}$/.test(limpia)) return `${limpia.slice(0, 4)}·${limpia.slice(4)}`
  if (/^[A-Z]{2}\d{4}$/.test(limpia)) return `${limpia.slice(0, 2)}·${limpia.slice(2, 4)}·${limpia.slice(4)}`
  return limpia
}

/** Segundos → "HH:MM:SS" */
export function formatearCronometro(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos))
  const hh = String(Math.floor(s / 3600)).padStart(2, '0')
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

/** Montos para ejes de gráficos: "$2,9 M", "$350 mil", "$900". */
export function formatearClpCompacto(monto: number): string {
  const abs = Math.abs(monto)
  if (abs >= 1_000_000) {
    const m = Math.round((monto / 1_000_000) * 10) / 10
    return `$${String(m).replace('.', ',')} M`
  }
  if (abs >= 1000) return `$${Math.round(monto / 1000)} mil`
  return `$${Math.round(monto)}`
}
