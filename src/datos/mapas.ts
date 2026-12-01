import { coordenadasConocidas, esComunaRM, estimarRutaLocal, nombreCalza, type EstimacionRuta } from '@/lib/rutas'
import { normalizar } from '@/lib/texto'

/*
 * Direcciones y rutas. Proveedor según las claves disponibles:
 * - VITE_GOOGLE_MAPS_API_KEY (producción): Google Places Autocomplete (New) + Routes API (con tráfico).
 * - VITE_GEOAPIFY_API_KEY (demo recomendada): datos OpenStreetMap en servidores rápidos; plan gratis
 *   de 3.000 consultas al día sin tarjeta. Autocompletar + rutas.
 * - Sin clave: OpenStreetMap público → Photon (komoot) y OSRM. Gratis pero a veces lento.
 * Además, las sugerencias locales (frecuentes, comunas y lugares típicos) aparecen al instante.
 * Si la red falla (sin señal), se usa la estimación local por comuna.
 *
 * Seguridad (Google): la clave queda visible en el navegador. Restringirla por referente HTTP y solo a
 * Routes API y Places API (New); en producción mover estas llamadas al backend.
 */

const CLAVE = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || ''
export const usaGoogleMaps = CLAVE !== ''
const CLAVE_GEOAPIFY = (import.meta.env.VITE_GEOAPIFY_API_KEY as string | undefined)?.trim() || ''
/** Geoapify (datos OSM en servidores rápidos) cuando no hay Google */
export const usaGeoapify = !usaGoogleMaps && CLAVE_GEOAPIFY !== ''

const URL_RUTAS_GOOGLE = 'https://routes.googleapis.com/directions/v2:computeRoutes'
const URL_AUTOCOMPLETAR_GOOGLE = 'https://places.googleapis.com/v1/places:autocomplete'
const URL_PHOTON = 'https://photon.komoot.io/api/'
const URL_OSRM = 'https://router.project-osrm.org/route/v1/driving/'
const URL_GEOAPIFY_AUTOCOMPLETAR = 'https://api.geoapify.com/v1/geocode/autocomplete'
const URL_GEOAPIFY_RUTAS = 'https://api.geoapify.com/v1/routing'
/** Centro de Santiago y caja de la Región Metropolitana (minLon,minLat,maxLon,maxLat) para priorizar resultados. */
const CENTRO = { latitude: -33.45, longitude: -70.66 }
const CAJA_RM = '-71.8,-34.3,-69.7,-32.9'
const ESPERA_MAXIMA_MS = 8000

export class ErrorMapas extends Error {}

/** [lat, lng] */
type Coordenadas = readonly [number, number]

const cacheRutas = new Map<string, EstimacionRuta>()
/** Coordenadas de las direcciones sugeridas o buscadas (para no geocodificar dos veces). */
const cacheCoordenadas = new Map<string, Coordenadas>()
const claveRuta = (origen: string, destino: string) => `${normalizar(origen)}|${normalizar(destino)}`

const esAbortado = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/** fetch con tiempo máximo, respetando la señal del llamador. */
async function pedir(url: string, init: RequestInit = {}, signal?: AbortSignal): Promise<Response> {
  const tiempo = AbortSignal.timeout(ESPERA_MAXIMA_MS)
  return fetch(url, { ...init, signal: signal ? AbortSignal.any([signal, tiempo]) : tiempo })
}

/* ============================== Rutas ============================== */

/**
 * Km y minutos de manejo entre dos direcciones (Google u OpenStreetMap; sin red, estimación por comuna).
 * Usa caché para no repetir consultas. Lanza ErrorMapas si no se puede estimar de ninguna forma.
 */
export async function calcularRuta(origen: string, destino: string, signal?: AbortSignal): Promise<EstimacionRuta> {
  const clave = claveRuta(origen, destino)
  const guardada = cacheRutas.get(clave)
  if (guardada) return guardada

  let estimacion: EstimacionRuta | null = null
  try {
    estimacion = usaGoogleMaps ? await rutaGoogle(origen, destino, signal) : await rutaOsm(origen, destino, signal)
  } catch (e) {
    if (esAbortado(e) && signal?.aborted) throw e
    if (e instanceof ErrorMapas && usaGoogleMaps) throw e
    console.warn('No se pudo calcular la ruta en línea; se usa la estimación por comuna', e)
  }
  estimacion ??= estimarRutaLocal(origen, destino)
  if (!estimacion) throw new ErrorMapas('No encontramos esa dirección. Elige una de las sugerencias o agrega la comuna.')
  cacheRutas.set(clave, estimacion)
  return estimacion
}

interface RespuestaRutasGoogle {
  routes?: { distanceMeters?: number; duration?: string }[]
}

async function rutaGoogle(origen: string, destino: string, signal?: AbortSignal): Promise<EstimacionRuta> {
  const respuesta = await pedir(
    URL_RUTAS_GOOGLE,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': CLAVE,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
      },
      body: JSON.stringify({
        origin: { address: origen },
        destination: { address: destino },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
        languageCode: 'es-419',
        regionCode: 'CL',
        units: 'METRIC',
      }),
    },
    signal,
  )
  if (!respuesta.ok) {
    console.error('Routes API respondió', respuesta.status)
    throw new ErrorMapas('No pudimos calcular la ruta. Revisa las direcciones.')
  }
  const ruta = ((await respuesta.json()) as RespuestaRutasGoogle).routes?.[0]
  if (!ruta?.distanceMeters) throw new ErrorMapas('Google Maps no encontró una ruta entre esas direcciones.')
  const segundos = Number.parseInt(ruta.duration ?? '0', 10) || 0
  return { km: Math.round(ruta.distanceMeters / 100) / 10, minutos: Math.max(1, Math.round(segundos / 60)), fuente: 'google' }
}

interface RespuestaOsrm {
  code?: string
  routes?: { distance?: number; duration?: number }[]
}

/** OpenStreetMap: coordenadas de cada dirección (caché o Photon) y distancia por calles con OSRM. */
async function rutaOsm(origen: string, destino: string, signal?: AbortSignal): Promise<EstimacionRuta | null> {
  const [a, b] = await Promise.all([coordenadasDe(origen, signal), coordenadasDe(destino, signal)])
  if (!a || !b) return null
  if (usaGeoapify) return rutaGeoapify(a, b, signal)
  const respuesta = await pedir(`${URL_OSRM}${a[1]},${a[0]};${b[1]},${b[0]}?overview=false`, {}, signal)
  if (!respuesta.ok) throw new Error(`OSRM respondió ${respuesta.status}`)
  const ruta = ((await respuesta.json()) as RespuestaOsrm).routes?.[0]
  if (!ruta?.distance) return null
  return {
    km: Math.round(ruta.distance / 100) / 10,
    minutos: Math.max(1, Math.round((ruta.duration ?? 0) / 60)),
    fuente: 'osm',
  }
}

/**
 * Coordenadas de una dirección escrita: caché (sugerencia elegida) o la mejor coincidencia de Photon.
 * - "Calle 123, Comuna": un resultado de esa comuna (de preferencia el que calza con el nombre).
 * - Sin comuna: solo un resultado cuyo nombre calce con lo escrito ("Buin" → la comuna de Buin).
 * Sin coincidencia segura devuelve null: mejor pedir que elija una sugerencia que calcular una ruta
 * a un lugar equivocado.
 */
async function coordenadasDe(direccion: string, signal?: AbortSignal): Promise<Coordenadas | null> {
  const clave = normalizar(direccion)
  const guardadas = cacheCoordenadas.get(clave) ?? coordenadasConocidas(direccion)
  if (guardadas) return guardadas
  const conComuna = direccion.includes(',')
  const candidatas = await buscarCandidatas(direccion, 8, signal)
  const elegida = conComuna
    ? (candidatas.find((c) => c.comunaCoincide && c.calza) ?? candidatas.find((c) => c.comunaCoincide))
    : candidatas.find((c) => c.calza)
  if (!elegida?.coordenadas) return null
  cacheCoordenadas.set(clave, elegida.coordenadas)
  return elegida.coordenadas
}

/* ============================== Direcciones ============================== */

export interface SugerenciaDireccion {
  /** Texto que se guarda en el viaje: "Calle 123, Comuna" */
  direccion: string
  /** Línea principal para mostrar: calle y número o nombre del lugar */
  titulo: string
  /** Línea secundaria: comuna (y calle, si es un lugar) */
  detalle: string
}

/**
 * Sugerencias para una dirección en Chile: Google Places (con clave) u OpenStreetMap/Photon (demo).
 * `sesion` agrupa las consultas de una misma búsqueda (Google la cobra como una sola).
 * Ante cualquier error devuelve [] (quedan las direcciones frecuentes).
 */
export async function buscarDirecciones(texto: string, sesion: string, signal?: AbortSignal): Promise<SugerenciaDireccion[]> {
  if (texto.trim().length < 3) return []
  try {
    return usaGoogleMaps ? await sugerenciasGoogle(texto, sesion, signal) : await buscarCandidatas(texto, 6, signal)
  } catch (e) {
    if (esAbortado(e) && signal?.aborted) throw e
    return []
  }
}

/** Origen de las sugerencias, para la atribución bajo la lista. */
export const ATRIBUCION_DIRECCIONES = usaGoogleMaps
  ? 'Sugerencias de Google'
  : usaGeoapify
    ? 'Powered by Geoapify · © OpenStreetMap'
    : 'Datos © OpenStreetMap'

interface RespuestaAutocompletarGoogle {
  suggestions?: {
    placePrediction?: {
      text?: { text?: string }
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } }
    }
  }[]
}

async function sugerenciasGoogle(texto: string, sesion: string, signal?: AbortSignal): Promise<SugerenciaDireccion[]> {
  const respuesta = await pedir(
    URL_AUTOCOMPLETAR_GOOGLE,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': CLAVE },
      body: JSON.stringify({
        input: texto,
        sessionToken: sesion,
        languageCode: 'es',
        includedRegionCodes: ['cl'],
        locationBias: { circle: { center: CENTRO, radius: 50000 } },
      }),
    },
    signal,
  )
  if (!respuesta.ok) {
    console.error('Places API respondió', respuesta.status)
    return []
  }
  const datos = (await respuesta.json()) as RespuestaAutocompletarGoogle
  return (datos.suggestions ?? []).flatMap((s) => {
    const p = s.placePrediction
    const principal = p?.structuredFormat?.mainText?.text ?? p?.text?.text
    if (!principal) return []
    const secundario = p?.structuredFormat?.secondaryText?.text ?? ''
    // "Las Condes, Región Metropolitana, Chile" → se guarda "Principal, Las Condes"
    const comuna = secundario.split(',')[0]?.trim()
    return [{ direccion: comuna ? `${principal}, ${comuna}` : principal, titulo: principal, detalle: secundario.replace(/, Chile$/, '') }]
  })
}

interface SugerenciaConCoordenadas extends SugerenciaDireccion {
  coordenadas: Coordenadas | null
  /** La comuna del resultado coincide con la escrita tras la coma (si se escribió) */
  comunaCoincide: boolean
  /** El nombre del resultado calza con lo escrito */
  calza: boolean
}

/** Resultado de un geocodificador ya normalizado (Photon o Geoapify). */
interface LugarCrudo {
  /** Nombre del lugar o de la calle */
  nombre: string
  calle: string
  numero: string | null
  comuna: string
  /** La comuna o ciudad en sí ("Buin") */
  esZona: boolean
  esCalle: boolean
  coordenadas: Coordenadas | null
}

/** Resultados pedidos al geocodificador antes de ordenar y recortar. */
const CANDIDATOS = 15

/** Número de calle escrito por el usuario ("Apoquindo 4500" → "4500"), para conservarlo si OSM no lo trae. */
function numeroEscrito(texto: string): string | null {
  return /\b(\d{1,5})\b/.exec(texto)?.[1] ?? null
}

/** OSM rara vez tiene números de casa: se busca solo el nombre ("apoquindo 4500" → "apoquindo"). */
function sinNumeros(texto: string): string {
  return texto.replace(/\b\d{1,5}\b/g, ' ').replace(/\s+/g, ' ').trim()
}

/** De todos los campos de zona, la primera comuna de la RM; si no hay, la ciudad (fuera de la RM). */
function elegirComuna(...campos: (string | undefined)[]): string {
  return campos.find((c) => c && esComunaRM(c)) ?? campos.find((c) => !!c) ?? ''
}

/** Candidatas de dirección (Geoapify si hay clave; si no, Photon), ordenadas por calce y comuna. */
async function buscarCandidatas(texto: string, limite: number, signal?: AbortSignal): Promise<SugerenciaConCoordenadas[]> {
  // "Los Leones 1200, Ñuñoa" → se busca "Los Leones" y "Ñuñoa" ordena los resultados
  const [parteCalle = '', ...resto] = texto.split(',')
  const comunaBuscada = normalizar(resto.join(' '))
  const consulta = sinNumeros(parteCalle) || sinNumeros(texto)
  if (consulta.length < 3) return []
  const crudos = usaGeoapify ? await lugaresGeoapify(consulta, signal) : await lugaresPhoton(consulta, signal)
  const numero = numeroEscrito(parteCalle)
  const vistas = new Set<string>()
  const candidatas = crudos.flatMap((l) => {
    let direccion: string
    let titulo: string
    let detalle: string
    let calza: boolean
    let comunaCoincide = false
    let orden: number
    if (l.esZona) {
      direccion = l.nombre
      titulo = l.nombre
      detalle = 'Centro de la comuna'
      calza = nombreCalza(consulta, l.nombre)
      orden = calza ? -1 : 6
    } else {
      const nro = l.numero ?? (l.esCalle ? numero : null)
      const calleConNumero = [l.calle, nro].filter(Boolean).join(' ')
      // Calle: "Avenida Apoquindo 4500, Las Condes". Lugar: "Aeropuerto …, Pudahuel" con la calle como detalle
      titulo = l.esCalle ? calleConNumero : l.nombre
      direccion = l.comuna ? `${titulo}, ${l.comuna}` : titulo
      detalle = [l.esCalle ? null : calleConNumero, l.comuna].filter(Boolean).join(' · ')
      comunaCoincide = !!comunaBuscada && !!l.comuna && normalizar(l.comuna).startsWith(comunaBuscada)
      calza = nombreCalza(consulta, l.esCalle ? l.calle : l.nombre)
      // Orden: nombre que calza, luego comuna escrita, luego calles antes que lugares
      orden = (calza ? 0 : 4) + (comunaBuscada && !comunaCoincide ? 2 : 0) + (l.esCalle ? 0 : 1)
    }
    if (!titulo) return []
    const clave = normalizar(direccion)
    if (vistas.has(clave)) return []
    vistas.add(clave)
    if (l.coordenadas) cacheCoordenadas.set(clave, l.coordenadas)
    return [{ direccion, titulo, detalle, coordenadas: l.coordenadas, comunaCoincide, calza, orden }]
  })
  return candidatas
    .sort((a, b) => a.orden - b.orden)
    .slice(0, limite)
    .map(({ orden: _orden, ...s }) => s)
}

/* ---------- Photon (público, sin clave) ---------- */

interface PropiedadesPhoton {
  name?: string
  street?: string
  housenumber?: string
  district?: string
  city?: string
  locality?: string
  type?: string
}

interface RespuestaPhoton {
  features?: { properties?: PropiedadesPhoton; geometry?: { coordinates?: [number, number] } }[]
}

/** Tipos de Photon que son la comuna o ciudad en sí ("Buin"), no una calle o un lugar dentro de ella. */
const ZONAS_PHOTON = new Set(['city', 'district', 'locality', 'county'])

async function lugaresPhoton(consulta: string, signal?: AbortSignal): Promise<LugarCrudo[]> {
  const params = new URLSearchParams({
    q: consulta,
    limit: String(CANDIDATOS),
    lat: String(CENTRO.latitude),
    lon: String(CENTRO.longitude),
    bbox: CAJA_RM,
  })
  const respuesta = await pedir(`${URL_PHOTON}?${params}`, {}, signal)
  if (!respuesta.ok) throw new Error(`Photon respondió ${respuesta.status}`)
  const datos = (await respuesta.json()) as RespuestaPhoton
  return (datos.features ?? []).flatMap((f) => {
    const p = f.properties ?? {}
    if (!p.name && !p.street) return []
    const [lng, lat] = f.geometry?.coordinates ?? []
    const esCalle = p.type === 'street' || !p.name
    const lugar: LugarCrudo = {
      nombre: p.name ?? '',
      calle: esCalle ? (p.name ?? p.street ?? '') : (p.street ?? ''),
      numero: p.housenumber ?? null,
      // En el Gran Santiago OSM pone "Santiago" en city y la comuna en district; fuera, district suele ser un barrio
      comuna: elegirComuna(p.district, p.city, p.locality),
      esZona: ZONAS_PHOTON.has(p.type ?? '') && !!p.name,
      esCalle,
      coordenadas: lat !== undefined && lng !== undefined ? [lat, lng] : null,
    }
    return [lugar]
  })
}

/* ---------- Geoapify (rápido, clave gratis sin tarjeta) ---------- */

interface ResultadoGeoapify {
  name?: string
  street?: string
  housenumber?: string
  suburb?: string
  district?: string
  city?: string
  county?: string
  lat?: number
  lon?: number
  result_type?: string
}

const ZONAS_GEOAPIFY = new Set(['city', 'county', 'district', 'suburb', 'state'])

async function lugaresGeoapify(consulta: string, signal?: AbortSignal): Promise<LugarCrudo[]> {
  const params = new URLSearchParams({
    text: consulta,
    filter: `rect:${CAJA_RM}`,
    bias: `proximity:${CENTRO.longitude},${CENTRO.latitude}`,
    lang: 'es',
    limit: '10',
    format: 'json',
    apiKey: CLAVE_GEOAPIFY,
  })
  const respuesta = await pedir(`${URL_GEOAPIFY_AUTOCOMPLETAR}?${params}`, {}, signal)
  if (!respuesta.ok) throw new Error(`Geoapify respondió ${respuesta.status}`)
  const datos = (await respuesta.json()) as { results?: ResultadoGeoapify[] }
  return (datos.results ?? []).flatMap((r) => {
    if (!r.name && !r.street) return []
    const esZona = ZONAS_GEOAPIFY.has(r.result_type ?? '')
    const esCalle = r.result_type === 'street' || r.result_type === 'building' || !r.name
    const lugar: LugarCrudo = {
      nombre: esZona ? (r.city ?? r.county ?? r.name ?? '') : (r.name ?? r.street ?? ''),
      calle: r.street ?? r.name ?? '',
      numero: r.housenumber ?? null,
      comuna: elegirComuna(r.district, r.suburb, r.city, r.county),
      esZona,
      esCalle,
      coordenadas: r.lat !== undefined && r.lon !== undefined ? [r.lat, r.lon] : null,
    }
    return [lugar]
  })
}

async function rutaGeoapify(a: Coordenadas, b: Coordenadas, signal?: AbortSignal): Promise<EstimacionRuta | null> {
  const params = new URLSearchParams({
    waypoints: `${a[0]},${a[1]}|${b[0]},${b[1]}`,
    mode: 'drive',
    format: 'json',
    apiKey: CLAVE_GEOAPIFY,
  })
  const respuesta = await pedir(`${URL_GEOAPIFY_RUTAS}?${params}`, {}, signal)
  if (!respuesta.ok) throw new Error(`Geoapify respondió ${respuesta.status}`)
  const ruta = ((await respuesta.json()) as { results?: { distance?: number; time?: number }[] }).results?.[0]
  if (!ruta?.distance) return null
  return { km: Math.round(ruta.distance / 100) / 10, minutos: Math.max(1, Math.round((ruta.time ?? 0) / 60)), fuente: 'osm' }
}
