/** Minúsculas, sin tildes y sin espacios extremos (para búsquedas y comparar nombres). */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** "Luis Herrera Soto" → "LH" */
export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('')
}

/** "1 hora 12 minutos" (para aria-label del cronómetro). */
export function duracionHablada(segundos: number): string {
  const horas = Math.floor(segundos / 3600)
  const minutos = Math.floor((segundos % 3600) / 60)
  const partes: string[] = []
  if (horas > 0) partes.push(`${horas} ${horas === 1 ? 'hora' : 'horas'}`)
  partes.push(`${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`)
  return partes.join(' ')
}

/** Nombre de empresa para tarjetas: "PARTICULAR" → "Particular"; los demás nombres quedan igual. */
export function empresaCorta(nombre: string | null | undefined): string {
  if (!nombre) return 'Sin empresa'
  const limpio = nombre.trim()
  return limpio === limpio.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(limpio)
    ? limpio.charAt(0) + limpio.slice(1).toLowerCase()
    : limpio
}
