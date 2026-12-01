import { calcularLiquidacion, registroLiquidacion } from '@/lib/liquidacion'
import { compararCronologico } from '@/lib/pagos'
import { desplazarFechaIso, desplazarPeriodo, fechaIso, limitesPeriodo, periodoDe } from '@/lib/periodo'
import { calcularDv, formatearRut } from '@/lib/rut'
import { estimarRutaLocal } from '@/lib/rutas'
import { calcularCobroViaje, elegirTarifa, generarComentario, instantesDesdeHoras } from '@/lib/tarifas'
import type {
  CargaCombustible,
  Configuracion,
  Empresa,
  FotoLocal,
  Liquidacion,
  MedioPago,
  PagoRecibido,
  Tarifa,
  TipoCombustible,
  Usuario,
  Vehiculo,
  Viaje,
} from '@/tipos/modelo'
import type { BaseViajes } from './db'

/*
 * Semilla de demostración 100 % ficticia (spec sección 8). Determinista para una fecha dada:
 * mes anterior completo, mes actual hasta hoy y viajes programados para hoy y mañana.
 * Ningún nombre, teléfono, patente, RUT ni tarifa corresponde a datos reales.
 */

export const CONFIGURACION_DEFECTO: Configuracion = {
  id: 'general',
  comision_empresa_pct: 10,
  comision_conductor_pct_defecto: 20,
  redondeo: 'entero',
  formato_excel: 'chile',
}

/** Ids fijos de la semilla (útiles en tests y capturas). */
export const IDS_DEMO = {
  admin: 'u-admin',
  despachador: 'u-despacho',
  conductor: 'u-conductor',
  conductor2: 'u-conductor2',
  vehiculoPrincipal: 'v-ktrl21',
  vehiculoApoyo: 'v-phxd58',
  vehiculoReserva: 'v-jwbt73',
  empresaMaipo: 'e-maipo',
  empresaCordillera: 'e-cordillera',
  empresaAromos: 'e-aromos',
  empresaNorte: 'e-planta-norte',
  empresaParticular: 'e-particular',
} as const

const rut = (cuerpo: string) => formatearRut(cuerpo + calcularDv(cuerpo))
const DESDE_2026 = '2026-01-01'

export const usuariosSemilla: Usuario[] = [
  { id: IDS_DEMO.admin, nombre: 'Andrea Morales', rut: rut('13456789'), correo: 'admin@demo.cl', telefono: '+56 9 1234 5601', rol: 'admin', activo: true },
  { id: IDS_DEMO.despachador, nombre: 'Rodrigo Vera', rut: rut('14567890'), correo: 'despacho@demo.cl', telefono: '+56 9 1234 5602', rol: 'despachador', activo: true },
  { id: IDS_DEMO.conductor, nombre: 'Luis Herrera', rut: rut('15678901'), correo: 'conductor@demo.cl', telefono: '+56 9 1234 5603', rol: 'conductor', activo: true },
  { id: IDS_DEMO.conductor2, nombre: 'Carlos Muñoz', rut: rut('16789012'), correo: 'conductor2@demo.cl', telefono: '+56 9 1234 5604', rol: 'conductor', activo: true },
]

export const vehiculosSemilla: Vehiculo[] = [
  { id: IDS_DEMO.vehiculoPrincipal, patente: 'KTRL21', marca: 'Hyundai', modelo: 'H-1 Van', anio: 2022, estado: 'activo', conductor_habitual_id: IDS_DEMO.conductor },
  { id: IDS_DEMO.vehiculoApoyo, patente: 'PHXD58', marca: 'Toyota', modelo: 'Corolla Cross', anio: 2023, estado: 'activo', conductor_habitual_id: IDS_DEMO.conductor2 },
  { id: IDS_DEMO.vehiculoReserva, patente: 'JWBT73', marca: 'Kia', modelo: 'Carnival', anio: 2021, estado: 'activo', conductor_habitual_id: null },
]

const COMBUSTIBLE_VEHICULO: Record<string, TipoCombustible> = {
  [IDS_DEMO.vehiculoPrincipal]: 'diesel',
  [IDS_DEMO.vehiculoApoyo]: '95',
  [IDS_DEMO.vehiculoReserva]: 'diesel',
}

export const empresasSemilla: Empresa[] = [
  { id: IDS_DEMO.empresaMaipo, nombre: 'Agroindustrial del Maipo', rut: rut('76123456'), contacto: 'Mesa de servicios', telefono: '+56 2 2345 6701', tipo: 'contrato', activa: true },
  { id: IDS_DEMO.empresaCordillera, nombre: 'Constructora Cordillera', rut: rut('77234567'), contacto: 'Administración de obra', telefono: '+56 2 2345 6702', tipo: 'contrato', activa: true },
  { id: IDS_DEMO.empresaAromos, nombre: 'Colegio Los Aromos', rut: rut('65345678'), contacto: 'Secretaría', telefono: '+56 2 2345 6703', tipo: 'contrato', activa: true },
  { id: IDS_DEMO.empresaNorte, nombre: 'Agroindustrial Planta Norte', rut: rut('76456789'), contacto: 'Jefatura de turno', telefono: '+56 2 2345 6704', tipo: 'contrato', activa: true },
  { id: IDS_DEMO.empresaParticular, nombre: 'PARTICULAR', rut: null, contacto: '', telefono: '', tipo: 'particular', activa: true },
]

const PASAJEROS_PLANTA = [
  { nombre_pasajero: 'Ana Castro', monto: 19000 },
  { nombre_pasajero: 'Bruno Díaz', monto: 22000 },
  { nombre_pasajero: 'Carla Ibáñez', monto: 24500 },
  { nombre_pasajero: 'Diego Navarro', monto: 27000 },
  { nombre_pasajero: 'Elena Rivas', monto: 31000 },
]

const comisionDefecto = { comision_conductor_tipo: 'porcentaje', comision_conductor_valor: null } as const

export const tarifasSemilla: Tarifa[] = [
  { id: 't-maipo-oficina', empresa_id: IDS_DEMO.empresaMaipo, nombre: 'Oficina central', modelo: 'variable', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, bajada: 2100, costo_km: 720, costo_minuto: 150, pasajeros_min: null, pasajeros_max: null },
  { id: 't-maipo-planta', empresa_id: IDS_DEMO.empresaMaipo, nombre: 'Planta San Bernardo', modelo: 'variable', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, bajada: 1900, costo_km: 680, costo_minuto: 120, pasajeros_min: null, pasajeros_max: null },
  { id: 't-cordillera', empresa_id: IDS_DEMO.empresaCordillera, nombre: 'Tarifa general', modelo: 'variable', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, bajada: 2300, costo_km: 860, costo_minuto: 240, pasajeros_min: null, pasajeros_max: null },
  { id: 't-aromos-1a4', empresa_id: IDS_DEMO.empresaAromos, nombre: '1 a 4 pasajeros', modelo: 'variable', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, bajada: 2000, costo_km: 690, costo_minuto: 110, pasajeros_min: 1, pasajeros_max: 4 },
  { id: 't-aromos-5a7', empresa_id: IDS_DEMO.empresaAromos, nombre: '5 a 7 pasajeros', modelo: 'variable', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, bajada: 2600, costo_km: 880, costo_minuto: 180, pasajeros_min: 5, pasajeros_max: 7 },
  { id: 't-planta-norte', empresa_id: IDS_DEMO.empresaNorte, nombre: 'Turno planta', modelo: 'fija_pasajero', activa: true, vigente_desde: DESDE_2026, vigente_hasta: null, ...comisionDefecto, minutos_incluidos: 45, costo_minuto_extra: 230, pasajeros: PASAJEROS_PLANTA },
]

/* ---------- Lugares y pasajeros ficticios ---------- */

const AEROPUERTO = 'Aeropuerto de Santiago, Pudahuel'
const OFICINA_MAIPO = 'Av. Los Conquistadores 1700, Providencia'
const PLANTA_SB = 'Camino Padre Hurtado 9800, San Bernardo'
const OBRA_CORDILLERA = 'Av. Las Condes 12500, Lo Barnechea'
const OFICINA_CORDILLERA = 'Av. Apoquindo 4500, Las Condes'
const COLEGIO = 'Av. Larraín 7800, La Reina'
const PLANTA_NORTE = 'Ruta 5 Norte km 22, Lampa'
const DOMICILIOS = [
  'Av. Pajaritos 2500, Maipú',
  'Los Leones 1200, Ñuñoa',
  'Av. Vicuña Mackenna 6500, La Florida',
  'Gran Avenida 5400, San Miguel',
  'Av. Independencia 1500, Independencia',
  'Av. Kennedy 9000, Vitacura',
  'Av. Grecia 3200, Peñalolén',
  'Av. Libertador Bernardo O’Higgins 3400, Estación Central',
  'Av. Concha y Toro 1800, Puente Alto',
  'Av. Departamental 1000, San Joaquín',
  'Av. Ossa 650, La Reina',
  'Av. Pedro de Valdivia 900, Providencia',
]
const NOMBRES = [
  'María González', 'Juan Pérez', 'Camila Soto', 'Felipe Rojas', 'Valentina Díaz', 'Matías Contreras',
  'Javiera Silva', 'Sebastián Torres', 'Francisca Morales', 'Tomás Fuentes', 'Constanza Reyes', 'Ignacio Vargas',
]
const telefonoDemo = (i: number) => `+56 9 1234 56${String(10 + (i % 90)).padStart(2, '0')}`

/** Generador pseudoaleatorio determinista (Park–Miller). */
function aleatorio(semilla: number) {
  let s = semilla
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

type Rnd = () => number
const entre = (rnd: Rnd, min: number, max: number) => min + rnd() * (max - min)
const entero = (rnd: Rnd, min: number, max: number) => Math.floor(entre(rnd, min, max + 1))
const elegir = <T,>(rnd: Rnd, lista: readonly T[]): T => lista[Math.floor(rnd() * lista.length)]!
const hhmm = (minutos: number) => {
  const m = ((Math.round(minutos) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

interface Plan {
  empresa_id: string
  tarifa_id: string | null
  nombre_pasajero: string
  telefono_pasajero: string
  pasajeros: number
  origen: string
  destino: string
  km: number
  minutos: number
  peaje: number
  estacionamiento: number
  pago_manual: number | null
  medio_pago: MedioPago
  /** Hora de inicio en minutos desde las 00:00 */
  inicio: number
}

/** Un viaje plausible según la mezcla de empresas del cliente. */
function planificar(rnd: Rnd): Plan {
  const r = rnd()
  const domicilio = elegir(rnd, DOMICILIOS)
  const nombre = elegir(rnd, NOMBRES)
  const tel = telefonoDemo(Math.floor(rnd() * 90))
  const ida = rnd() < 0.5
  const ruta = (a: string, b: string) => (ida ? { origen: a, destino: b } : { origen: b, destino: a })
  const peajeAuto = () => Math.round(entre(rnd, 1800, 4600) / 10) * 10
  const base = { telefono_pasajero: tel, estacionamiento: 0, pago_manual: null, medio_pago: 'transferencia' as MedioPago }
  const horaDia = () => entero(rnd, 7 * 60, 20 * 60)

  if (r < 0.28) {
    const planta = rnd() < 0.3
    const aeropuerto = !planta && rnd() < 0.35
    const km = planta ? entre(rnd, 30, 50) : aeropuerto ? entre(rnd, 26, 40) : entre(rnd, 15, 30)
    return {
      ...base,
      empresa_id: IDS_DEMO.empresaMaipo,
      tarifa_id: planta ? 't-maipo-planta' : 't-maipo-oficina',
      nombre_pasajero: nombre,
      pasajeros: entero(rnd, 1, 2),
      ...ruta(aeropuerto ? AEROPUERTO : domicilio, planta ? PLANTA_SB : OFICINA_MAIPO),
      km,
      minutos: Math.round(km * entre(rnd, 1.4, 1.9) + 8),
      peaje: planta || aeropuerto ? peajeAuto() : 0,
      estacionamiento: aeropuerto && rnd() < 0.4 ? entero(rnd, 2, 4) * 1000 : 0,
      inicio: aeropuerto && rnd() < 0.4 ? entero(rnd, 4 * 60 + 30, 6 * 60 + 30) : horaDia(),
    }
  }
  if (r < 0.42) {
    const aeropuerto = rnd() < 0.4
    const km = aeropuerto ? entre(rnd, 32, 44) : entre(rnd, 18, 32)
    return {
      ...base,
      empresa_id: IDS_DEMO.empresaCordillera,
      tarifa_id: 't-cordillera',
      nombre_pasajero: nombre,
      pasajeros: entero(rnd, 1, 3),
      ...ruta(aeropuerto ? AEROPUERTO : OFICINA_CORDILLERA, OBRA_CORDILLERA),
      km,
      minutos: Math.round(km * entre(rnd, 1.5, 2) + 10),
      peaje: peajeAuto(),
      estacionamiento: 0,
      inicio: horaDia(),
    }
  }
  if (r < 0.56) {
    const pasajeros = rnd() < 0.4 ? entero(rnd, 5, 7) : entero(rnd, 1, 4)
    const km = entre(rnd, 12, 28)
    return {
      ...base,
      empresa_id: IDS_DEMO.empresaAromos,
      tarifa_id: pasajeros >= 5 ? 't-aromos-5a7' : 't-aromos-1a4',
      nombre_pasajero: `Apoderado ${nombre}`,
      pasajeros,
      ...ruta(domicilio, COLEGIO),
      km,
      minutos: Math.round(km * entre(rnd, 1.6, 2.1) + 6),
      peaje: 0,
      estacionamiento: 0,
      inicio: rnd() < 0.5 ? entero(rnd, 6 * 60 + 45, 7 * 60 + 40) : entero(rnd, 13 * 60, 17 * 60),
    }
  }
  if (r < 0.72) {
    const listado = rnd() < 0.9
    const pasajero = elegir(rnd, PASAJEROS_PLANTA)
    const km = entre(rnd, 32, 46)
    // Turnos de madrugada o de noche (algunos cruzan la medianoche)
    const nocturno = rnd() < 0.35
    return {
      ...base,
      empresa_id: IDS_DEMO.empresaNorte,
      tarifa_id: 't-planta-norte',
      nombre_pasajero: listado ? pasajero.nombre_pasajero : nombre,
      pasajeros: 1,
      ...ruta(domicilio, PLANTA_NORTE),
      km,
      minutos: Math.round(entre(rnd, 40, 75)),
      peaje: peajeAuto(),
      pago_manual: listado ? null : elegir(rnd, [30000, 35000]),
      inicio: nocturno ? entero(rnd, 23 * 60 + 5, 23 * 60 + 40) : entero(rnd, 4 * 60 + 40, 6 * 60 + 15),
    }
  }
  const aeropuerto = rnd() < 0.55
  const km = aeropuerto ? entre(rnd, 20, 36) : entre(rnd, 6, 18)
  return {
    ...base,
    empresa_id: IDS_DEMO.empresaParticular,
    tarifa_id: null,
    nombre_pasajero: nombre,
    pasajeros: entero(rnd, 1, 4),
    ...ruta(aeropuerto ? AEROPUERTO : domicilio, aeropuerto ? domicilio : elegir(rnd, DOMICILIOS)),
    km,
    minutos: Math.round(km * entre(rnd, 1.4, 1.9) + 6),
    peaje: aeropuerto ? peajeAuto() : 0,
    estacionamiento: 0,
    pago_manual: aeropuerto ? elegir(rnd, [35000, 40000, 45000]) : elegir(rnd, [18000, 20000, 25000, 30000]),
    medio_pago: rnd() < 0.55 ? 'efectivo' : 'transferencia',
    inicio: aeropuerto && rnd() < 0.35 ? entero(rnd, 4 * 60, 6 * 60) : horaDia(),
  }
}

/* ---------- Fotos de demostración (SVG livianos) ---------- */

export const FOTOS_DEMO = {
  comprobante: 'foto-demo-comprobante',
  boleta: 'foto-demo-boleta',
  pago: 'foto-demo-pago',
} as const

function svgDemo(titulo: string, color: string): ArrayBuffer {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="480" viewBox="0 0 360 480"><rect width="360" height="480" fill="#fff"/><rect x="0" y="0" width="360" height="72" fill="${color}"/><text x="24" y="46" font-family="sans-serif" font-size="22" fill="#fff">${titulo}</text><g fill="#E2E5EA"><rect x="24" y="110" width="312" height="14"/><rect x="24" y="140" width="220" height="14"/><rect x="24" y="170" width="260" height="14"/><rect x="24" y="230" width="312" height="2"/><rect x="24" y="260" width="180" height="14"/><rect x="24" y="290" width="240" height="14"/></g><text x="24" y="420" font-family="sans-serif" font-size="14" fill="#5B6472">Documento de demostración</text></svg>`
  return new TextEncoder().encode(svg).buffer as ArrayBuffer
}

function fotosDemo(ahora: string): FotoLocal[] {
  return [
    { id: FOTOS_DEMO.comprobante, blob: svgDemo('Comprobante de transferencia', '#4B5FD6'), mime: 'image/svg+xml', tipo: 'comprobante_transferencia', creada_at: ahora },
    { id: FOTOS_DEMO.boleta, blob: svgDemo('Boleta electrónica', '#C2410C'), mime: 'image/svg+xml', tipo: 'boleta', creada_at: ahora },
    { id: FOTOS_DEMO.pago, blob: svgDemo('Transferencia recibida', '#0F766E'), mime: 'image/svg+xml', tipo: 'comprobante_pago', creada_at: ahora },
  ]
}

/* ---------- Generación ---------- */

export interface DatosDemo {
  usuarios: Usuario[]
  vehiculos: Vehiculo[]
  empresas: Empresa[]
  tarifas: Tarifa[]
  viajes: Viaje[]
  cargas: CargaCombustible[]
  pagos: PagoRecibido[]
  liquidaciones: Liquidacion[]
  configuracion: Configuracion
}

const instante = (fecha: string, minutos: number) => instantesDesdeHoras(fecha, hhmm(minutos), hhmm(minutos)).inicio_at

/** Genera todos los datos de la demo relativos a `hoy` (sin fotos ni acceso a la base). */
export function generarDatosDemo(hoy: Date = new Date()): DatosDemo {
  const rnd = aleatorio(20261127)
  const config = CONFIGURACION_DEFECTO
  const hoyIso = fechaIso(hoy)
  const ayer = desplazarFechaIso(hoyIso, -1)
  const manana = desplazarFechaIso(hoyIso, 1)
  const periodoActual = periodoDe(hoyIso)
  const periodoAnterior = desplazarPeriodo(periodoActual, -1)
  const inicioHistorial = `${periodoAnterior}-01`
  const minutosAhora = hoy.getHours() * 60 + hoy.getMinutes()
  const tarifaPorId = new Map(tarifasSemilla.map((t) => [t.id, t]))

  const viajes: Viaje[] = []
  let n = 0

  function crear(conductorId: string, fecha: string, plan: Plan, completado: boolean, agendado = false): Viaje {
    n += 1
    const vehiculo_id = conductorId === IDS_DEMO.conductor ? IDS_DEMO.vehiculoPrincipal : IDS_DEMO.vehiculoApoyo
    const despacho = agendado || !completado || rnd() < 0.75
    const tarifa = plan.empresa_id === IDS_DEMO.empresaAromos
      ? elegirTarifa(tarifasSemilla, { empresa_id: plan.empresa_id, pasajeros: plan.pasajeros, fecha })
      : plan.tarifa_id
        ? (tarifaPorId.get(plan.tarifa_id) ?? null)
        : null
    const horaInicio = hhmm(plan.inicio)
    const creado = instante(desplazarFechaIso(fecha, -1), 18 * 60)
    const viaje: Viaje = {
      id: `vj-demo-${String(n).padStart(4, '0')}`,
      codigo: '',
      estado: 'programado',
      origen_registro: despacho ? 'despacho' : 'conductor',
      despachador_id: despacho ? IDS_DEMO.despachador : null,
      conductor_id: conductorId,
      vehiculo_id,
      empresa_id: plan.empresa_id,
      tarifa_id: tarifa?.id ?? null,
      fecha,
      hora_programada: despacho ? horaInicio : null,
      nombre_pasajero: plan.nombre_pasajero,
      telefono_pasajero: plan.telefono_pasajero,
      pasajeros: plan.pasajeros,
      origen: plan.origen,
      destino: plan.destino,
      notas_despacho: despacho && rnd() < 0.15 ? 'Llamar al llegar' : '',
      inicio_at: null,
      fin_at: null,
      km: null,
      peaje: 0,
      estacionamiento: 0,
      pago_movil: null,
      valor: null,
      monto_manual: false,
      valor_manual: false,
      medio_pago: 'pendiente',
      estado_pago: 'pendiente',
      comentario: generarComentario(plan.origen, plan.destino, plan.pasajeros),
      motivo_cancelacion: null,
      creado_at: creado,
      actualizado_at: creado,
    }
    if (!completado) {
      // Programados: ruta estimada como la dejaría el despacho (estimación local, sin API)
      const ruta = estimarRutaLocal(plan.origen, plan.destino)
      return ruta ? { ...viaje, km_estimado: ruta.km, minutos_estimados: ruta.minutos, fuente_ruta: ruta.fuente } : viaje
    }
    const km = Math.round(plan.km * 10) / 10
    const horaFin = hhmm(plan.inicio + plan.minutos)
    const cobro = calcularCobroViaje({
      tarifa,
      config,
      km,
      minutos: plan.minutos,
      peaje: plan.peaje,
      estacionamiento: plan.estacionamiento,
      nombre_pasajero: plan.nombre_pasajero,
      pago_movil_manual: plan.pago_manual,
    })
    const { inicio_at, fin_at } = instantesDesdeHoras(fecha, horaInicio, horaFin)
    return {
      ...viaje,
      estado: 'completado',
      inicio_at,
      fin_at,
      km,
      peaje: plan.peaje,
      estacionamiento: plan.estacionamiento,
      pago_movil: cobro.pago_movil,
      valor: cobro.valor,
      monto_manual: cobro.monto_manual,
      medio_pago: plan.medio_pago,
      estado_pago: plan.medio_pago === 'efectivo' ? 'pagado' : 'pendiente',
      actualizado_at: fin_at,
    }
  }

  // Historial: desde el 1 del mes anterior hasta ayer
  for (let fecha = inicioHistorial; fecha <= ayer; fecha = desplazarFechaIso(fecha, 1)) {
    const domingo = new Date(`${fecha}T12:00:00`).getDay() === 0
    const principal = domingo ? entero(rnd, 0, 2) : entero(rnd, 2, 4)
    const apoyo = domingo ? 0 : entero(rnd, 0, 2)
    for (let i = 0; i < principal; i++) viajes.push(crear(IDS_DEMO.conductor, fecha, planificar(rnd), true))
    for (let i = 0; i < apoyo; i++) viajes.push(crear(IDS_DEMO.conductor2, fecha, planificar(rnd), true))
  }

  // Hoy: los que ya terminaron quedan completados; siempre quedan al menos 2 programados
  const agendaHoy = [6 * 60 + 15, 9 * 60, 13 * 60 + 30, 17 * 60 + 45, 21 * 60]
  const terminados = agendaHoy.filter((m) => m + 60 < minutosAhora).length
  agendaHoy.forEach((inicio, i) => {
    const plan = { ...planificar(rnd), inicio }
    viajes.push(crear(IDS_DEMO.conductor, hoyIso, plan, i < Math.min(terminados, agendaHoy.length - 2), true))
  })
  // Si es temprano y la agenda aún no tiene 2 viajes terminados, se agregan servicios de madrugada ya completados
  const tempranos = terminados === 0 ? [minutosAhora - 150, minutosAhora - 80] : terminados === 1 ? [4 * 60 + 35] : []
  const rndTemprano = aleatorio(20261128)
  tempranos
    .filter((inicio) => inicio >= 0)
    .forEach((inicio, i) => {
      const km = Math.round(entre(rndTemprano, 16, 26) * 10) / 10
      const plan: Plan = {
        empresa_id: IDS_DEMO.empresaMaipo,
        tarifa_id: 't-maipo-oficina',
        nombre_pasajero: NOMBRES[(i * 5 + 2) % NOMBRES.length]!,
        telefono_pasajero: telefonoDemo(60 + i),
        pasajeros: 1,
        origen: DOMICILIOS[(i * 3 + 1) % DOMICILIOS.length]!,
        destino: OFICINA_MAIPO,
        km,
        minutos: Math.round(km * 1.5 + 8),
        peaje: 0,
        estacionamiento: 0,
        pago_manual: null,
        medio_pago: 'transferencia',
        inicio,
      }
      viajes.push(crear(IDS_DEMO.conductor, hoyIso, plan, true, true))
    })
  for (const inicio of [10 * 60, 15 * 60 + 30]) viajes.push(crear(IDS_DEMO.conductor2, hoyIso, { ...planificar(rnd), inicio }, false))
  // Mañana: agenda del despacho
  for (const inicio of [5 * 60 + 30, 8 * 60 + 15, 12 * 60, 18 * 60 + 30])
    viajes.push(crear(IDS_DEMO.conductor, manana, { ...planificar(rnd), inicio }, false))
  for (const inicio of [9 * 60 + 30, 16 * 60]) viajes.push(crear(IDS_DEMO.conductor2, manana, { ...planificar(rnd), inicio }, false))
  // Resto del mes (al menos 2 semanas): agenda programada del despacho para simular el mes completo.
  // Usa su propio generador para no alterar los datos de los días anteriores.
  const rndAgenda = aleatorio(20261201)
  const finAgenda = [limitesPeriodo(periodoActual).hasta, desplazarFechaIso(hoyIso, 14)].sort().at(-1)!
  const HORARIOS = [5 * 60 + 45, 7 * 60 + 30, 9 * 60, 11 * 60 + 15, 13 * 60 + 30, 15 * 60 + 45, 18 * 60, 20 * 60 + 30]
  for (let f = desplazarFechaIso(manana, 1); f <= finAgenda; f = desplazarFechaIso(f, 1)) {
    const domingo = new Date(`${f}T12:00:00`).getDay() === 0
    const horas = [...HORARIOS].sort(() => rndAgenda() - 0.5)
    const principal = domingo ? entero(rndAgenda, 0, 1) : entero(rndAgenda, 2, 4)
    const apoyo = domingo ? 0 : entero(rndAgenda, 1, 2)
    horas.slice(0, principal).sort((x, y) => x - y).forEach((inicio) => viajes.push(crear(IDS_DEMO.conductor, f, { ...planificar(rndAgenda), inicio }, false)))
    horas.slice(principal, principal + apoyo).sort((x, y) => x - y).forEach((inicio) => viajes.push(crear(IDS_DEMO.conductor2, f, { ...planificar(rndAgenda), inicio }, false)))
  }

  viajes.sort(compararCronologico)
  viajes.forEach((v, i) => {
    v.codigo = `VJ-${String(1001 + i).padStart(4, '0')}`
  })

  /* ----- Pagos recibidos ----- */
  const pagos: PagoRecibido[] = []
  let operacion = 40_120_000
  const pagar = (empresa_id: string | null, lista: Viaje[], fecha: string, origen: string) => {
    if (lista.length === 0) return
    operacion += entero(rnd, 1000, 9000)
    pagos.push({
      id: `pg-demo-${String(pagos.length + 1).padStart(3, '0')}`,
      empresa_id,
      viaje_ids: lista.map((v) => v.id),
      monto: lista.reduce((s, v) => s + (v.pago_movil ?? 0), 0),
      fecha,
      origen,
      numero_operacion: String(operacion),
      comprobante_local: FOTOS_DEMO.pago,
      registrado_por: IDS_DEMO.admin,
      creado_at: instante(fecha, 11 * 60),
    })
    for (const v of lista) v.estado_pago = 'pagado'
  }
  const completadosPorCobrar = (empresa: string, desde: string, hasta: string) =>
    viajes.filter(
      (v) => v.estado === 'completado' && v.empresa_id === empresa && v.estado_pago === 'pendiente' && v.fecha >= desde && v.fecha <= hasta,
    )
  const finAnterior = `${periodoAnterior}-31`
  const pagoMesAnterior = desplazarFechaIso(`${periodoActual}-01`, 6)
  const bancos: Record<string, string> = {
    [IDS_DEMO.empresaMaipo]: 'Transferencia BancoEstado · Agroindustrial del Maipo',
    [IDS_DEMO.empresaAromos]: 'Transferencia Banco de Chile · Colegio Los Aromos',
    [IDS_DEMO.empresaNorte]: 'Transferencia Santander · Planta Norte',
    [IDS_DEMO.empresaCordillera]: 'Transferencia BCI · Constructora Cordillera',
  }
  // Mes anterior: todas las empresas pagan (Cordillera deja 3 viajes pendientes)
  for (const empresa of [IDS_DEMO.empresaMaipo, IDS_DEMO.empresaAromos, IDS_DEMO.empresaNorte, IDS_DEMO.empresaCordillera]) {
    const lista = completadosPorCobrar(empresa, inicioHistorial, finAnterior)
    const cubiertos = empresa === IDS_DEMO.empresaCordillera ? lista.slice(0, Math.max(0, lista.length - 3)) : lista
    // Los primeros días del mes el pago aún no llega en la fecha habitual: se registra ayer para que la demo no quede vacía
    pagar(empresa, cubiertos, pagoMesAnterior <= hoyIso ? pagoMesAnterior : ayer, bancos[empresa] ?? 'Transferencia')
  }
  // Mes actual: Maipo pagó la primera quincena
  const quincena = `${periodoActual}-15`
  const pagoQuincena = desplazarFechaIso(quincena, 5)
  if (pagoQuincena < hoyIso)
    pagar(IDS_DEMO.empresaMaipo, completadosPorCobrar(IDS_DEMO.empresaMaipo, `${periodoActual}-01`, quincena), pagoQuincena, bancos[IDS_DEMO.empresaMaipo]!)
  // Particulares por transferencia: cada pasajero paga su viaje (salvo los últimos 5 días)
  const limiteParticular = desplazarFechaIso(hoyIso, -5)
  for (const v of viajes) {
    if (v.empresa_id === IDS_DEMO.empresaParticular && v.estado === 'completado' && v.estado_pago === 'pendiente' && v.fecha < limiteParticular)
      pagar(null, [v], v.fecha, v.nombre_pasajero)
  }

  /* ----- Cargas de combustible ----- */
  const cargas: CargaCombustible[] = []
  const estaciones = ['Copec Av. Pajaritos', 'Shell Américo Vespucio', 'Aramco Los Leones', 'Copec Ruta 68 km 12', 'Shell Av. Kennedy']
  const precios: Record<TipoCombustible, number> = { diesel: 1040, '93': 1290, '95': 1335, '97': 1390 }
  const rutEstacion = rut('96789123')
  const montosPrincipal = [90000, 70000, 80000, 60000, 75000, 85000, 65000, 70000, 80000, 60000, 70000]
  function cargar(conductorId: string, vehiculoId: string, fecha: string, monto: number, docs: 'ambos' | 'sin_boleta' | 'sin_comprobante') {
    const tipo = COMBUSTIBLE_VEHICULO[vehiculoId] ?? 'diesel'
    const litros = Math.round((monto / precios[tipo]) * 10) / 10
    const neto = Math.round(monto / 1.19)
    const patente = vehiculosSemilla.find((v) => v.id === vehiculoId)?.patente ?? ''
    operacion += entero(rnd, 1000, 9000)
    const creado = instante(fecha, entero(rnd, 8 * 60, 20 * 60))
    cargas.push({
      id: `cg-demo-${String(cargas.length + 1).padStart(3, '0')}`,
      vehiculo_id: vehiculoId,
      conductor_id: conductorId,
      fecha,
      monto,
      litros,
      tipo_combustible: tipo,
      estacion: elegir(rnd, estaciones),
      comprobante:
        docs === 'sin_comprobante'
          ? null
          : { foto_local: FOTOS_DEMO.comprobante, monto, fecha, numero_operacion: String(operacion) },
      boleta:
        docs === 'sin_boleta'
          ? null
          : { foto_local: FOTOS_DEMO.boleta, rut_emisor: rutEstacion, neto, iva: monto - neto, total: monto, litros, tipo, patente, fecha },
      creado_at: creado,
      actualizado_at: creado,
    })
  }
  // Conductor principal: cada ~3 días (11 en el mes anterior); las 2 últimas del mes actual con un documento faltante
  const fechasPrincipal: string[] = []
  for (let f = desplazarFechaIso(inicioHistorial, 1); f <= hoyIso; f = desplazarFechaIso(f, entero(rnd, 2, 3))) fechasPrincipal.push(f)
  const delAnterior = fechasPrincipal.filter((f) => f.startsWith(periodoAnterior)).slice(0, 11)
  const delActual = fechasPrincipal.filter((f) => f.startsWith(periodoActual))
  // El día 1 del mes aún no hay cargas: la demo igual muestra una del mes (con documento faltante)
  if (delActual.length === 0) delActual.push(hoyIso)
  delAnterior.forEach((f, i) => cargar(IDS_DEMO.conductor, IDS_DEMO.vehiculoPrincipal, f, montosPrincipal[i % montosPrincipal.length]!, 'ambos'))
  delActual.forEach((f, i) => {
    const docs = i === delActual.length - 1 ? 'sin_boleta' : i === delActual.length - 2 ? 'sin_comprobante' : 'ambos'
    cargar(IDS_DEMO.conductor, IDS_DEMO.vehiculoPrincipal, f, montosPrincipal[(i + 3) % montosPrincipal.length]!, docs)
  })
  // Conductor de apoyo: semanal
  for (let f = desplazarFechaIso(inicioHistorial, 3); f <= ayer; f = desplazarFechaIso(f, 7)) {
    cargar(IDS_DEMO.conductor2, IDS_DEMO.vehiculoApoyo, f, elegir(rnd, [35000, 40000, 45000, 50000]), f > desplazarFechaIso(hoyIso, -7) ? 'sin_boleta' : 'ambos')
  }
  cargas.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.creado_at.localeCompare(b.creado_at))

  /* ----- Liquidación del mes anterior del conductor principal: cerrada ----- */
  const resumen = calcularLiquidacion(
    viajes.filter((v) => v.conductor_id === IDS_DEMO.conductor && v.fecha.startsWith(periodoAnterior)),
    cargas.filter((c) => c.conductor_id === IDS_DEMO.conductor && c.fecha.startsWith(periodoAnterior)),
    config.comision_empresa_pct,
  )
  const cierre = instante(desplazarFechaIso(`${periodoActual}-01`, Math.min(2, Math.max(0, hoy.getDate() - 1))), 19 * 60)
  const liquidaciones = [registroLiquidacion(IDS_DEMO.conductor, periodoAnterior, resumen, 'cerrada', cierre)]

  return {
    usuarios: usuariosSemilla,
    vehiculos: vehiculosSemilla,
    empresas: empresasSemilla,
    tarifas: tarifasSemilla,
    viajes,
    cargas,
    pagos,
    liquidaciones,
    configuracion: config,
  }
}

/** Carga la semilla en la base (se asume vacía). */
export async function sembrarDemo(db: BaseViajes, hoy: Date = new Date()): Promise<void> {
  const datos = generarDatosDemo(hoy)
  const ahora = hoy.toISOString()
  await db.transaction(
    'rw',
    [db.usuarios, db.vehiculos, db.empresas, db.tarifas, db.viajes, db.cargas, db.pagos, db.liquidaciones, db.configuracion],
    async () => {
      await db.usuarios.bulkAdd(datos.usuarios)
      await db.vehiculos.bulkAdd(datos.vehiculos)
      await db.empresas.bulkAdd(datos.empresas)
      await db.tarifas.bulkAdd(datos.tarifas)
      await db.viajes.bulkAdd(datos.viajes)
      await db.cargas.bulkAdd(datos.cargas)
      await db.pagos.bulkAdd(datos.pagos)
      await db.liquidaciones.bulkAdd(datos.liquidaciones)
      await db.configuracion.put(datos.configuracion)
    },
  )
  // Las imágenes van aparte: Safari en iPhone (y algunos modos incógnito) a veces no deja guardar archivos
  // en la base local. Si fallan, la demo sigue funcionando sin ellas en vez de quedar sin usuarios.
  try {
    await db.fotos.bulkPut(fotosDemo(ahora))
  } catch (error) {
    console.warn('No se pudieron guardar las imágenes de demostración', error)
  }
}

/** Modo local: siembra la primera vez (base sin usuarios). Devuelve true si sembró. */
export async function sembrarSiVacia(db: BaseViajes, hoy: Date = new Date()): Promise<boolean> {
  if ((await db.usuarios.count()) > 0) return false
  await sembrarDemo(db, hoy)
  return true
}

/**
 * Solo para la presentación (no en tests): deja en curso, iniciado hace 18 minutos, el primer viaje
 * programado de hoy del conductor principal con tarifa variable (así "Completar" muestra el desglose).
 * Si ninguno la tiene, el primero pasa a la tarifa "Oficina central".
 */
export async function ponerViajeDemoEnCurso(db: BaseViajes, hoy: Date = new Date()): Promise<void> {
  const fecha = fechaIso(hoy)
  const delDia = await db.viajes.where('[conductor_id+fecha]').equals([IDS_DEMO.conductor, fecha]).toArray()
  if (delDia.some((v) => v.estado === 'en_curso')) return
  const programados = delDia
    .filter((v) => v.estado === 'programado')
    .sort((x, y) => (x.hora_programada ?? '').localeCompare(y.hora_programada ?? ''))
  if (programados.length === 0) return
  const variables = new Set((await db.tarifas.toArray()).filter((t) => t.modelo === 'variable').map((t) => t.id))
  const elegido = programados.find((v) => v.tarifa_id !== null && variables.has(v.tarifa_id))
  const cambios: Partial<Viaje> = {
    estado: 'en_curso',
    inicio_at: new Date(hoy.getTime() - 18 * 60_000).toISOString(),
    actualizado_at: hoy.toISOString(),
  }
  if (!elegido) Object.assign(cambios, { empresa_id: IDS_DEMO.empresaMaipo, tarifa_id: 't-maipo-oficina' })
  await db.viajes.update((elegido ?? programados[0]!).id, cambios)
}
