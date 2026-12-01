import type { FuenteRuta } from '@/tipos/modelo'
import { normalizar } from './texto'

export type { FuenteRuta }

export interface EstimacionRuta {
  /** Kilómetros con 1 decimal */
  km: number
  /** Minutos estimados de manejo */
  minutos: number
  fuente: FuenteRuta
}

/** Partes de la dirección que no son comuna ("Región Metropolitana", "Chile", códigos postales). */
const NO_COMUNA = /^(chile|regi[oó]n metropolitana.*|rm|santiago de chile|\d{5,})$/i

/** Comuna de una dirección "Calle 123, Comuna[, Región, Chile]": la última parte que no sea región o país. */
export function comunaDeDireccion(direccion: string): string {
  const partes = direccion
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !NO_COMUNA.test(p))
  return partes.length > 1 ? (partes.at(-1) ?? '') : (partes[0] ?? '')
}

/* ---------- Estimación local (sin API) ---------- */

/** Centro aproximado de las comunas de la Región Metropolitana [lat, lng]. Solo para la estimación simulada. */
const COMUNAS: Record<string, readonly [number, number]> = {
  santiago: [-33.4489, -70.6693],
  providencia: [-33.4314, -70.6093],
  'las condes': [-33.408, -70.567],
  vitacura: [-33.39, -70.572],
  'lo barnechea': [-33.35, -70.518],
  nunoa: [-33.4569, -70.5979],
  'la reina': [-33.445, -70.535],
  penalolen: [-33.485, -70.542],
  macul: [-33.492, -70.599],
  'la florida': [-33.522, -70.598],
  'puente alto': [-33.611, -70.576],
  'san joaquin': [-33.496, -70.628],
  'san miguel': [-33.497, -70.651],
  'la cisterna': [-33.53, -70.664],
  'el bosque': [-33.562, -70.676],
  'la granja': [-33.539, -70.625],
  'la pintana': [-33.583, -70.634],
  'san ramon': [-33.537, -70.642],
  'lo espejo': [-33.521, -70.692],
  'pedro aguirre cerda': [-33.493, -70.678],
  'estacion central': [-33.46, -70.7],
  maipu: [-33.51, -70.757],
  cerrillos: [-33.497, -70.716],
  pudahuel: [-33.44, -70.76],
  'lo prado': [-33.444, -70.725],
  'quinta normal': [-33.428, -70.697],
  'cerro navia': [-33.425, -70.735],
  renca: [-33.404, -70.727],
  independencia: [-33.416, -70.665],
  recoleta: [-33.406, -70.64],
  conchali: [-33.384, -70.675],
  huechuraba: [-33.37, -70.635],
  quilicura: [-33.36, -70.73],
  'san bernardo': [-33.592, -70.7],
  'padre hurtado': [-33.57, -70.815],
  lampa: [-33.285, -70.875],
  colina: [-33.2, -70.675],
  'calera de tango': [-33.63, -70.77],
  pirque: [-33.637, -70.549],
  'san jose de maipo': [-33.642, -70.352],
  buin: [-33.732, -70.742],
  talagante: [-33.665, -70.928],
  penaflor: [-33.606, -70.876],
}
const AEROPUERTO: readonly [number, number] = [-33.393, -70.7858]

/** true si el nombre es una comuna de la Región Metropolitana ("Ñuñoa", "buin"). */
export function esComunaRM(nombre: string): boolean {
  return normalizar(nombre) in COMUNAS
}

/** Tipo de vía al inicio ("Av. Apoquindo"); en medio es parte del nombre ("Gran Avenida"). */
const TIPO_VIA = new Set(['av', 'avda', 'avenida', 'calle', 'pasaje', 'pje', 'psje', 'camino'])
const CONECTORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y'])

function palabras(texto: string): string[] {
  const todas = normalizar(texto)
    .replace(/[.,/#()-]/g, ' ')
    .split(' ')
    .filter((p) => p.length > 1 && !CONECTORES.has(p) && !/^\d+$/.test(p))
  while (todas.length > 1 && TIPO_VIA.has(todas[0]!)) todas.shift()
  return todas
}

/**
 * true si el nombre de un resultado del mapa calza con lo escrito: cada palabra escrita aparece en el
 * nombre (o es el inicio de una, desde 4 letras). "raul gajardo 888" calza con "Raúl Gajardo Gajardo";
 * "Buin" no calza con "Gran Torre Costanera".
 */
export function nombreCalza(escrito: string, nombre: string): boolean {
  const buscadas = palabras(escrito)
  const delNombre = palabras(nombre)
  return (
    buscadas.length > 0 &&
    buscadas.every((b) => delNombre.some((n) => n === b || (b.length >= 4 && n.startsWith(b))))
  )
}

/** Factor calle/línea recta típico en Santiago. */
const FACTOR_CALLES = 1.32
/** Viaje dentro de la misma comuna sin más datos. */
const KM_MISMA_COMUNA = 4

function coordenadas(direccion: string): readonly [number, number] | null {
  const texto = normalizar(direccion)
  if (texto.includes('aeropuerto')) return AEROPUERTO
  const comuna = normalizar(comunaDeDireccion(direccion))
  if (COMUNAS[comuna]) return COMUNAS[comuna]
  // La comuna puede venir en otra parte de la dirección ("Av. X 123 Maipú")
  const encontrada = Object.keys(COMUNAS)
    .sort((a, b) => b.length - a.length)
    .find((c) => texto.includes(c))
  return encontrada ? (COMUNAS[encontrada] ?? null) : null
}

function distanciaKm([lat1, lng1]: readonly [number, number], [lat2, lng2]: readonly [number, number]): number {
  const rad = (g: number) => (g * Math.PI) / 180
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** Minutos de manejo: ciudad (~26 km/h) los primeros 15 km y autopista (~50 km/h) el resto, más 4 min fijos. */
export function minutosEstimados(km: number): number {
  const ciudad = Math.min(km, 15)
  const autopista = Math.max(0, km - 15)
  return Math.round(4 + (ciudad / 26) * 60 + (autopista / 50) * 60)
}

/**
 * Estimación aproximada sin conexión ni API: distancia en línea recta entre comunas × factor de calles.
 * Devuelve null si no reconoce la comuna de alguna dirección.
 */
export function estimarRutaLocal(origen: string, destino: string): EstimacionRuta | null {
  const a = coordenadas(origen)
  const b = coordenadas(destino)
  if (!a || !b) return null
  const recta = distanciaKm(a, b)
  const km = Math.round(Math.max(KM_MISMA_COMUNA, recta * FACTOR_CALLES) * 10) / 10
  return { km, minutos: minutosEstimados(km), fuente: 'simulada' }
}

/** true si los km registrados difieren del estimado (más de 0,1 km). */
export function kmCorregidos(km: number | null, kmEstimado: number | null | undefined): boolean {
  return km !== null && kmEstimado != null && Math.abs(km - kmEstimado) > 0.1 + 1e-9
}

export const NOMBRE_FUENTE: Record<FuenteRuta, string> = {
  google: 'Google Maps',
  osm: 'OpenStreetMap',
  simulada: 'estimación por comuna',
}

/* ---------- Sugerencias instantáneas (sin red) ---------- */

/** Comunas de la RM con su nombre escrito correctamente. */
const NOMBRES_COMUNAS = [
  'Santiago', 'Providencia', 'Las Condes', 'Vitacura', 'Lo Barnechea', 'Ñuñoa', 'La Reina', 'Peñalolén', 'Macul',
  'La Florida', 'Puente Alto', 'San Joaquín', 'San Miguel', 'La Cisterna', 'El Bosque', 'La Granja', 'La Pintana',
  'San Ramón', 'Lo Espejo', 'Pedro Aguirre Cerda', 'Estación Central', 'Maipú', 'Cerrillos', 'Pudahuel', 'Lo Prado',
  'Quinta Normal', 'Cerro Navia', 'Renca', 'Independencia', 'Recoleta', 'Conchalí', 'Huechuraba', 'Quilicura',
  'San Bernardo', 'Padre Hurtado', 'Lampa', 'Colina', 'Calera de Tango', 'Pirque', 'San José de Maipo', 'Buin',
  'Talagante', 'Peñaflor',
]

/** Lugares de traslado frecuentes (públicos), con su comuna y ubicación aproximada [lat, lng]. */
const LUGARES_TIPICOS: readonly { nombre: string; comuna: string; coordenadas: readonly [number, number] }[] = [
  { nombre: 'Aeropuerto de Santiago', comuna: 'Pudahuel', coordenadas: [-33.3965, -70.794] },
  { nombre: 'Terminal de Buses Alameda', comuna: 'Estación Central', coordenadas: [-33.4537, -70.684] },
  { nombre: 'Terminal de Buses Sur', comuna: 'Estación Central', coordenadas: [-33.454, -70.687] },
  { nombre: 'Terminal San Borja', comuna: 'Estación Central', coordenadas: [-33.453, -70.679] },
  { nombre: 'Estación Central (EFE)', comuna: 'Estación Central', coordenadas: [-33.4516, -70.6797] },
  { nombre: 'Costanera Center', comuna: 'Providencia', coordenadas: [-33.4175, -70.6065] },
  { nombre: 'Plaza de Armas', comuna: 'Santiago', coordenadas: [-33.4378, -70.6504] },
]

/** Coordenadas conocidas sin consultar el mapa: un lugar típico ("Costanera Center, Providencia") o una comuna sola ("Buin"). */
export function coordenadasConocidas(direccion: string): readonly [number, number] | null {
  const buscada = normalizar(direccion)
  const lugar = LUGARES_TIPICOS.find((l) => normalizar(`${l.nombre}, ${l.comuna}`) === buscada)
  if (lugar) return lugar.coordenadas
  if (buscada.includes('aeropuerto') && (buscada.includes('pudahuel') || buscada.includes('amb') || buscada.includes('santiago'))) return LUGARES_TIPICOS[0]!.coordenadas
  return COMUNAS[buscada] ?? null
}

export interface SugerenciaLocal {
  direccion: string
  titulo: string
  detalle: string
}

/** Lugares típicos y comunas que calzan con lo escrito, al instante y sin conexión. */
export function sugerenciasLocales(texto: string, maximo = 3): SugerenciaLocal[] {
  const buscado = normalizar(texto)
  if (buscado.length < 2) return []
  const calza = (nombre: string) => normalizar(nombre).includes(buscado) || nombreCalza(texto, nombre)
  const lugares = LUGARES_TIPICOS.filter((l) => calza(l.nombre)).map((l) => ({
    direccion: `${l.nombre}, ${l.comuna}`,
    titulo: l.nombre,
    detalle: l.comuna,
  }))
  const comunas = NOMBRES_COMUNAS.filter((c) => normalizar(c).startsWith(buscado)).map((c) => ({
    direccion: c,
    titulo: c,
    detalle: 'Centro de la comuna',
  }))
  return [...lugares, ...comunas].slice(0, maximo)
}
