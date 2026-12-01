import { calcularLiquidacion, registroLiquidacion, type ResumenLiquidacion } from '@/lib/liquidacion'
import { puedeIniciarViaje, siguienteCodigo } from '@/lib/negocio'
import { estadoPagoViaje, montoCubiertoViaje, sugerirViajesParaPago } from '@/lib/pagos'
import { nombrePeriodo, parsearPeriodo, periodoDe } from '@/lib/periodo'
import { esCorreo, formatearRut, limpiarRut, validarRut } from '@/lib/rut'
import type { EstimacionRuta } from '@/lib/rutas'
import {
  calcularCobroViaje,
  elegirTarifa,
  generarComentario,
  horaDeInstante,
  instantesDesdeHoras,
  minutosEntreHoras,
} from '@/lib/tarifas'
import {
  formatearTelefono,
  validarBoleta,
  validarCompletarViaje,
  validarHora,
  validarKm,
  validarMontoPositivo,
  validarPasajeros,
  validarTelefono,
} from '@/lib/validaciones'
import type {
  BoletaCombustible,
  CambioViaje,
  CargaCombustible,
  ComprobanteTransferencia,
  Configuracion,
  Empresa,
  EntidadOutbox,
  EstadoVehiculo,
  Liquidacion,
  MedioPago,
  PagoRecibido,
  Tarifa,
  TarifaFijaPasajero,
  TarifaVariable,
  TipoCombustible,
  TipoFoto,
  Usuario,
  Vehiculo,
  Viaje,
} from '@/tipos/modelo'
import { db } from './db'
import { CONFIGURACION_DEFECTO, ponerViajeDemoEnCurso, sembrarDemo } from './semilla'

/** Error de regla de negocio con mensaje listo para mostrar al usuario. */
export class ErrorNegocio extends Error {}

const ahoraIso = () => new Date().toISOString()
const nuevoId = () => crypto.randomUUID()

async function encolar(entidad: EntidadOutbox, entidad_id: string, operacion: 'upsert' | 'delete' = 'upsert') {
  // Idempotente: una sola operación pendiente por entidad; la última gana
  await db.outbox.where({ entidad, entidad_id }).delete()
  await db.outbox.add({ entidad, entidad_id, operacion, creado_at: ahoraIso(), intentos: 0 })
}

function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new ErrorNegocio(mensaje)
}

function sinError(...mensajes: (string | null)[]) {
  const primero = mensajes.find(Boolean)
  if (primero) throw new ErrorNegocio(primero)
}

/* ============================== Fotos y configuración ============================== */

/** Bytes de un Blob (con respaldo para navegadores sin Blob.arrayBuffer). */
async function leerBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer()
  return new Response(blob).arrayBuffer()
}

export async function guardarFoto(blob: Blob, tipo: TipoFoto): Promise<string> {
  const id = nuevoId()
  const bytes = await leerBytes(blob)
  await db.transaction('rw', db.fotos, db.outbox, async () => {
    await db.fotos.add({ id, blob: bytes, mime: blob.type, tipo, creada_at: ahoraIso() })
    await encolar('fotos', id)
  })
  return id
}

/** Configuración guardada (o la por defecto si aún no existe). */
export async function obtenerConfiguracion(): Promise<Configuracion> {
  return (await db.configuracion.get('general')) ?? CONFIGURACION_DEFECTO
}

export async function guardarConfiguracion(cambios: Partial<Omit<Configuracion, 'id'>>): Promise<Configuracion> {
  if (cambios.comision_empresa_pct !== undefined)
    exigir(cambios.comision_empresa_pct >= 0 && cambios.comision_empresa_pct <= 100, 'La comisión debe estar entre 0 y 100 %')
  if (cambios.comision_conductor_pct_defecto !== undefined)
    exigir(
      cambios.comision_conductor_pct_defecto >= 0 && cambios.comision_conductor_pct_defecto <= 100,
      'La comisión debe estar entre 0 y 100 %',
    )
  return db.transaction('rw', db.configuracion, db.outbox, async () => {
    const nueva: Configuracion = { ...(await obtenerConfiguracion()), ...cambios, id: 'general' }
    await db.configuracion.put(nueva)
    await encolar('configuracion', 'general')
    return nueva
  })
}

/** Borra todos los datos locales y vuelve a cargar la semilla de demostración. */
export async function restablecerDatosDemo(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
  })
  await sembrarDemo(db)
  await ponerViajeDemoEnCurso(db)
}

/* ============================== Liquidación cerrada ============================== */

async function liquidacionCerrada(conductorId: string, fecha: string): Promise<boolean> {
  const l = await db.liquidaciones.get(`${conductorId}_${periodoDe(fecha)}`)
  return l?.estado === 'cerrada'
}

/** Bloquea cambios que alteran una liquidación ya cerrada. */
async function verificarPeriodoAbierto(conductorId: string, fecha: string) {
  if (await liquidacionCerrada(conductorId, fecha))
    throw new ErrorNegocio(`La liquidación de ${nombrePeriodo(periodoDe(fecha))} está cerrada. Reábrela para hacer cambios.`)
}

/* ============================== Viajes ============================== */

export interface DatosViajeDespacho {
  fecha: string
  hora_programada: string
  conductor_id: string
  vehiculo_id: string
  empresa_id: string
  /** undefined: se sugiere según empresa y pasajeros; null: sin tarifa (cobro manual) */
  tarifa_id?: string | null
  nombre_pasajero: string
  telefono_pasajero: string
  pasajeros: number
  origen: string
  destino: string
  notas_despacho?: string
  /** Ruta estimada para origen → destino; null la borra (direcciones sin estimar) */
  ruta_estimada?: EstimacionRuta | null
}

async function validarReferencias(d: { conductor_id?: string; vehiculo_id?: string; empresa_id?: string; tarifa_id?: string | null }) {
  if (d.conductor_id !== undefined) {
    const c = await db.usuarios.get(d.conductor_id)
    exigir(c?.rol === 'conductor', 'Elige un conductor válido')
    exigir(c.activo, 'El conductor está desactivado')
  }
  if (d.vehiculo_id !== undefined) {
    const v = await db.vehiculos.get(d.vehiculo_id)
    exigir(v, 'Elige un vehículo válido')
    exigir(v.estado === 'activo', 'El vehículo está inactivo')
  }
  if (d.empresa_id !== undefined) exigir(await db.empresas.get(d.empresa_id), 'Elige una empresa válida')
  if (d.tarifa_id) {
    const t = await db.tarifas.get(d.tarifa_id)
    exigir(t, 'La tarifa no existe')
    if (d.empresa_id !== undefined) exigir(t.empresa_id === d.empresa_id, 'La tarifa no corresponde a la empresa')
  }
}

function validarDatosDespacho(d: Partial<DatosViajeDespacho>) {
  sinError(
    d.fecha !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(d.fecha) ? 'Revisa la fecha del viaje' : null,
    d.hora_programada !== undefined ? validarHora(d.hora_programada, 'hora del viaje') : null,
    d.pasajeros !== undefined ? validarPasajeros(d.pasajeros) : null,
    d.telefono_pasajero !== undefined ? validarTelefono(d.telefono_pasajero) : null,
    d.nombre_pasajero !== undefined && !d.nombre_pasajero.trim() ? 'Ingresa el nombre del pasajero' : null,
    d.origen !== undefined && !d.origen.trim() ? 'Ingresa el origen' : null,
    d.destino !== undefined && !d.destino.trim() ? 'Ingresa el destino' : null,
  )
}

async function tarifaSugerida(empresaId: string, pasajeros: number, fecha: string): Promise<string | null> {
  const tarifas = await db.tarifas.where('empresa_id').equals(empresaId).toArray()
  return elegirTarifa(tarifas, { empresa_id: empresaId, pasajeros, fecha })?.id ?? null
}

async function guardarViaje(viaje: Viaje): Promise<Viaje> {
  await db.viajes.put(viaje)
  await encolar('viajes', viaje.id)
  return viaje
}

async function nuevoCodigo(): Promise<string> {
  const codigos: string[] = []
  await db.viajes.each((v) => {
    codigos.push(v.codigo)
  })
  return siguienteCodigo(codigos)
}

/** Campos de ruta estimada de un viaje (null = sin estimación). */
function camposRuta(ruta: EstimacionRuta | null): Pick<Viaje, 'km_estimado' | 'minutos_estimados' | 'fuente_ruta'> {
  return { km_estimado: ruta?.km ?? null, minutos_estimados: ruta?.minutos ?? null, fuente_ruta: ruta?.fuente ?? null }
}

/** Estimación guardada en un viaje, o null. */
export function rutaDeViaje(v: Pick<Viaje, 'km_estimado' | 'minutos_estimados' | 'fuente_ruta'>): EstimacionRuta | null {
  return v.km_estimado != null && v.fuente_ruta
    ? { km: v.km_estimado, minutos: v.minutos_estimados ?? 0, fuente: v.fuente_ruta }
    : null
}

/** Despacho: crea un viaje programado (tarifa sugerida si no se indica). */
export async function crearViaje(datos: DatosViajeDespacho, despachadorId: string | null): Promise<Viaje> {
  validarDatosDespacho(datos)
  return db.transaction('rw', [db.viajes, db.usuarios, db.vehiculos, db.empresas, db.tarifas, db.outbox], async () => {
    await validarReferencias(datos)
    const ahora = ahoraIso()
    const viaje: Viaje = {
      id: nuevoId(),
      codigo: await nuevoCodigo(),
      estado: 'programado',
      origen_registro: 'despacho',
      despachador_id: despachadorId,
      conductor_id: datos.conductor_id,
      vehiculo_id: datos.vehiculo_id,
      empresa_id: datos.empresa_id,
      tarifa_id:
        datos.tarifa_id === undefined ? await tarifaSugerida(datos.empresa_id, datos.pasajeros, datos.fecha) : datos.tarifa_id,
      fecha: datos.fecha,
      hora_programada: datos.hora_programada,
      nombre_pasajero: datos.nombre_pasajero.trim(),
      telefono_pasajero: datos.telefono_pasajero.trim() ? formatearTelefono(datos.telefono_pasajero) : '',
      pasajeros: datos.pasajeros,
      origen: datos.origen.trim(),
      destino: datos.destino.trim(),
      notas_despacho: datos.notas_despacho?.trim() ?? '',
      inicio_at: null,
      fin_at: null,
      km: null,
      ...camposRuta(datos.ruta_estimada ?? null),
      peaje: 0,
      estacionamiento: 0,
      pago_movil: null,
      valor: null,
      monto_manual: false,
      valor_manual: false,
      medio_pago: 'pendiente',
      estado_pago: 'pendiente',
      comentario: generarComentario(datos.origen, datos.destino, datos.pasajeros),
      motivo_cancelacion: null,
      creado_at: ahora,
      actualizado_at: ahora,
    }
    return guardarViaje(viaje)
  })
}

/** Despacho: edita los datos de un viaje programado o en curso (para completados usar `completarViaje`). */
export async function editarViaje(id: string, cambios: Partial<DatosViajeDespacho>): Promise<Viaje> {
  validarDatosDespacho(cambios)
  return db.transaction('rw', [db.viajes, db.usuarios, db.vehiculos, db.empresas, db.tarifas, db.outbox], async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'programado' || viaje.estado === 'en_curso', 'Solo se pueden editar viajes programados o en curso')
    const empresa_id = cambios.empresa_id ?? viaje.empresa_id
    await validarReferencias({ ...cambios, empresa_id, tarifa_id: cambios.tarifa_id })
    let tarifa_id = cambios.tarifa_id === undefined ? viaje.tarifa_id : cambios.tarifa_id
    // Si cambió la empresa o los pasajeros sin indicar tarifa, se vuelve a sugerir
    if (cambios.tarifa_id === undefined && (cambios.empresa_id !== undefined || cambios.pasajeros !== undefined)) {
      tarifa_id = await tarifaSugerida(empresa_id, cambios.pasajeros ?? viaje.pasajeros, cambios.fecha ?? viaje.fecha)
    }
    const { ruta_estimada, ...resto } = cambios
    const cambioRuta =
      (resto.origen !== undefined && resto.origen.trim() !== viaje.origen) ||
      (resto.destino !== undefined && resto.destino.trim() !== viaje.destino)
    const actualizado: Viaje = {
      ...viaje,
      ...Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined)),
      // Si cambian las direcciones sin una nueva estimación, la anterior deja de servir
      ...(ruta_estimada !== undefined ? camposRuta(ruta_estimada) : cambioRuta ? camposRuta(null) : {}),
      tarifa_id,
      telefono_pasajero:
        cambios.telefono_pasajero !== undefined
          ? cambios.telefono_pasajero.trim()
            ? formatearTelefono(cambios.telefono_pasajero)
            : ''
          : viaje.telefono_pasajero,
      actualizado_at: ahoraIso(),
    }
    actualizado.comentario = generarComentario(actualizado.origen, actualizado.destino, actualizado.pasajeros)
    // Queda registro de lo que cambió despacho (para no confundir "siempre fue Carlos" con "se lo cambié")
    const cambiosHechos: CambioViaje[] = []
    const ahora = ahoraIso()
    if (actualizado.conductor_id !== viaje.conductor_id) {
      const [antes, despues] = await Promise.all([
        viaje.conductor_id ? db.usuarios.get(viaje.conductor_id) : undefined,
        actualizado.conductor_id ? db.usuarios.get(actualizado.conductor_id) : undefined,
      ])
      const nombreAntes = antes?.nombre ?? 'Sin conductor'
      cambiosHechos.push({ at: ahora, texto: `Conductor: ${nombreAntes} → ${despues?.nombre ?? 'Sin conductor'}`, conductor_anterior: nombreAntes })
    }
    if (actualizado.fecha !== viaje.fecha) cambiosHechos.push({ at: ahora, texto: `Fecha: ${viaje.fecha} → ${actualizado.fecha}` })
    if (actualizado.hora_programada !== viaje.hora_programada)
      cambiosHechos.push({ at: ahora, texto: `Hora: ${viaje.hora_programada ?? 'sin hora'} → ${actualizado.hora_programada ?? 'sin hora'}` })
    if (cambiosHechos.length) actualizado.historial = [...(viaje.historial ?? []), ...cambiosHechos]
    return guardarViaje(actualizado)
  })
}

/** "Duplicar viaje" para recurrentes: copia los datos de despacho a una nueva fecha/hora. */
export async function duplicarViaje(
  id: string,
  cambios: Partial<DatosViajeDespacho> & { fecha: string },
  despachadorId: string | null,
): Promise<Viaje> {
  const original = await db.viajes.get(id)
  exigir(original, 'Viaje no encontrado')
  return crearViaje(
    {
      fecha: cambios.fecha,
      hora_programada: cambios.hora_programada ?? original.hora_programada ?? '08:00',
      conductor_id: cambios.conductor_id ?? original.conductor_id,
      vehiculo_id: cambios.vehiculo_id ?? original.vehiculo_id,
      empresa_id: cambios.empresa_id ?? original.empresa_id,
      tarifa_id: cambios.tarifa_id === undefined ? original.tarifa_id : cambios.tarifa_id,
      nombre_pasajero: cambios.nombre_pasajero ?? original.nombre_pasajero,
      telefono_pasajero: cambios.telefono_pasajero ?? original.telefono_pasajero,
      pasajeros: cambios.pasajeros ?? original.pasajeros,
      origen: cambios.origen ?? original.origen,
      destino: cambios.destino ?? original.destino,
      notas_despacho: cambios.notas_despacho ?? original.notas_despacho,
      ruta_estimada:
        cambios.ruta_estimada !== undefined
          ? cambios.ruta_estimada
          : cambios.origen === undefined && cambios.destino === undefined
            ? rutaDeViaje(original)
            : null,
    },
    despachadorId,
  )
}

export async function cancelarViaje(id: string, motivo: string): Promise<Viaje> {
  exigir(motivo.trim(), 'Indica el motivo de la cancelación')
  return db.transaction('rw', db.viajes, db.outbox, async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'programado' || viaje.estado === 'en_curso', 'Solo se pueden cancelar viajes programados o en curso')
    return guardarViaje({ ...viaje, estado: 'cancelado', motivo_cancelacion: motivo.trim(), actualizado_at: ahoraIso() })
  })
}

/** Deshacer cancelación: vuelve a programado (sin horas de inicio/término). */
export async function reactivarViaje(id: string): Promise<Viaje> {
  return db.transaction('rw', db.viajes, db.outbox, async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'cancelado', 'El viaje no está cancelado')
    return guardarViaje({
      ...viaje,
      estado: 'programado',
      motivo_cancelacion: null,
      inicio_at: null,
      fin_at: null,
      actualizado_at: ahoraIso(),
    })
  })
}

/** Conductor: programado → en curso (inicio_at = ahora). Un conductor solo puede tener un viaje en curso. */
export async function iniciarViaje(id: string, ahora: Date = new Date()): Promise<Viaje> {
  return db.transaction('rw', db.viajes, db.liquidaciones, db.outbox, async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'programado', 'Solo se pueden iniciar viajes programados')
    await verificarPeriodoAbierto(viaje.conductor_id, viaje.fecha)
    const delConductor = await db.viajes.where('[conductor_id+estado]').equals([viaje.conductor_id, 'en_curso']).toArray()
    exigir(puedeIniciarViaje(delConductor), 'Ya tienes un viaje en curso. Termínalo antes de iniciar otro.')
    return guardarViaje({ ...viaje, estado: 'en_curso', inicio_at: ahora.toISOString(), fin_at: null, actualizado_at: ahoraIso() })
  })
}

/**
 * Conductor: "Terminar viaje". Registra fin_at (el cronómetro se detiene) y deja el viaje en curso hasta
 * que se complete con `completarViaje`.
 */
export async function terminarViaje(id: string, ahora: Date = new Date()): Promise<Viaje> {
  return db.transaction('rw', db.viajes, db.outbox, async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'en_curso', 'El viaje no está en curso')
    return guardarViaje({ ...viaje, fin_at: ahora.toISOString(), actualizado_at: ahoraIso() })
  })
}

export interface DatosCompletarViaje {
  /** 'HH:mm' (precargada de inicio_at) */
  hora_inicio: string
  /** 'HH:mm' obligatoria; si es menor que el inicio, cruzó la medianoche */
  hora_termino: string
  km: number
  peaje: number
  estacionamiento: number
  pasajeros: number
  empresa_id: string
  tarifa_id: string | null
  medio_pago: MedioPago
  /** Vacío o null: se genera automáticamente */
  comentario?: string | null
  /** Pago Móvil a mano (obligatorio sin tarifa o con pasajero fuera de la lista) */
  pago_movil_manual?: number | null
  /** Valor a mano (queda marcado `valor_manual`) */
  valor_manual?: number | null
  fecha?: string
  vehiculo_id?: string
  nombre_pasajero?: string
  telefono_pasajero?: string
  origen?: string
  destino?: string
  /** Nueva estimación si cambiaron origen/destino (sin despacho o edición admin); undefined: se conserva */
  ruta_estimada?: EstimacionRuta | null
}

/** Aplica el cálculo y las validaciones de "Completar viaje" sobre un viaje (sin guardar). */
async function aplicarCompletar(base: Viaje, datos: DatosCompletarViaje): Promise<Viaje> {
  const [config, tarifa] = await Promise.all([
    obtenerConfiguracion(),
    datos.tarifa_id ? db.tarifas.get(datos.tarifa_id) : Promise.resolve(undefined),
  ])
  if (datos.tarifa_id) {
    exigir(tarifa, 'La tarifa no existe')
    exigir(tarifa.empresa_id === datos.empresa_id, 'La tarifa no corresponde a la empresa')
  }
  exigir(await db.empresas.get(datos.empresa_id), 'Elige una empresa válida')

  const fecha = datos.fecha ?? base.fecha
  const nombre_pasajero = (datos.nombre_pasajero ?? base.nombre_pasajero).trim()
  const origen = (datos.origen ?? base.origen).trim()
  const destino = (datos.destino ?? base.destino).trim()
  const telefono = datos.telefono_pasajero ?? base.telefono_pasajero
  const minutos = minutosEntreHoras(datos.hora_inicio, datos.hora_termino)
  const cobro = calcularCobroViaje({
    tarifa: tarifa ?? null,
    config,
    km: datos.km,
    minutos,
    peaje: datos.peaje,
    estacionamiento: datos.estacionamiento,
    nombre_pasajero,
    pago_movil_manual: datos.pago_movil_manual,
    valor_manual: datos.valor_manual,
  })
  const errores = validarCompletarViaje({
    hora_inicio: datos.hora_inicio,
    hora_termino: datos.hora_termino,
    km: datos.km,
    peaje: datos.peaje,
    estacionamiento: datos.estacionamiento,
    pasajeros: datos.pasajeros,
    medio_pago: datos.medio_pago,
    telefono_pasajero: telefono,
    requiere_monto_manual: cobro.desglose.requiere_manual,
    pago_movil_manual: datos.pago_movil_manual,
  })
  sinError(...Object.values(errores))
  exigir(nombre_pasajero, 'Ingresa el nombre del pasajero')
  exigir(origen && destino, 'Ingresa el origen y el destino')
  exigir(cobro.pago_movil !== null && cobro.valor !== null, 'Ingresa el cobro del viaje')

  const pagosAsociados = await db.pagos.where('viaje_ids').equals(base.id).toArray()
  const { inicio_at, fin_at } = instantesDesdeHoras(fecha, datos.hora_inicio, datos.hora_termino)
  const completado: Viaje = {
    ...base,
    estado: 'completado',
    fecha,
    vehiculo_id: datos.vehiculo_id ?? base.vehiculo_id,
    empresa_id: datos.empresa_id,
    tarifa_id: datos.tarifa_id,
    nombre_pasajero,
    telefono_pasajero: telefono.trim() ? formatearTelefono(telefono) : '',
    pasajeros: datos.pasajeros,
    origen,
    destino,
    inicio_at,
    fin_at,
    km: Math.round(datos.km * 10) / 10,
    ...(datos.ruta_estimada !== undefined ? camposRuta(datos.ruta_estimada) : {}),
    peaje: datos.peaje,
    estacionamiento: datos.estacionamiento,
    pago_movil: cobro.pago_movil,
    valor: cobro.valor,
    monto_manual: cobro.monto_manual,
    valor_manual: cobro.valor_manual,
    medio_pago: datos.medio_pago,
    comentario: datos.comentario?.trim() || generarComentario(origen, destino, datos.pasajeros),
    motivo_cancelacion: null,
    actualizado_at: ahoraIso(),
  }
  completado.estado_pago = estadoPagoViaje(completado, await montoCubierto(completado, pagosAsociados))
  return completado
}

/**
 * Completa un viaje (desde en curso o programado) o recalcula uno ya completado (edición del admin):
 * horas, km, peaje, estacionamiento, pasajeros, empresa/tarifa, medio de pago y cobro.
 */
export async function completarViaje(id: string, datos: DatosCompletarViaje): Promise<Viaje> {
  return db.transaction(
    'rw',
    [db.viajes, db.tarifas, db.empresas, db.configuracion, db.pagos, db.liquidaciones, db.outbox],
    async () => {
      const viaje = await db.viajes.get(id)
      exigir(viaje, 'Viaje no encontrado')
      exigir(viaje.estado !== 'cancelado', 'El viaje está cancelado')
      await verificarPeriodoAbierto(viaje.conductor_id, viaje.fecha)
      if (datos.fecha) await verificarPeriodoAbierto(viaje.conductor_id, datos.fecha)
      return guardarViaje(await aplicarCompletar(viaje, datos))
    },
  )
}

/** Conductor: el pasajero le pagó en efectivo un viaje que estaba por cobrar (queda pagado sin comprobante). */
export async function marcarPagadoEnEfectivo(id: string): Promise<Viaje> {
  return db.transaction('rw', [db.viajes, db.liquidaciones, db.outbox], async () => {
    const viaje = await db.viajes.get(id)
    exigir(viaje, 'Viaje no encontrado')
    exigir(viaje.estado === 'completado', 'Solo se puede marcar un viaje terminado')
    exigir(viaje.estado_pago === 'pendiente', 'Este viaje ya está pagado')
    await verificarPeriodoAbierto(viaje.conductor_id, viaje.fecha)
    return guardarViaje({ ...viaje, medio_pago: 'efectivo', estado_pago: 'pagado', actualizado_at: ahoraIso() })
  })
}

export interface DatosViajeSinDespacho extends DatosCompletarViaje {
  conductor_id: string
  vehiculo_id: string
  fecha: string
  nombre_pasajero: string
  telefono_pasajero: string
  origen: string
  destino: string
}

/** Conductor: registra un viaje que no pasó por despacho (queda completado de inmediato). */
export async function registrarViajeSinDespacho(datos: DatosViajeSinDespacho): Promise<Viaje> {
  return db.transaction(
    'rw',
    [db.viajes, db.usuarios, db.vehiculos, db.tarifas, db.empresas, db.configuracion, db.pagos, db.liquidaciones, db.outbox],
    async () => {
      await validarReferencias({ conductor_id: datos.conductor_id, vehiculo_id: datos.vehiculo_id })
      await verificarPeriodoAbierto(datos.conductor_id, datos.fecha)
      const ahora = ahoraIso()
      const base: Viaje = {
        id: nuevoId(),
        codigo: await nuevoCodigo(),
        estado: 'programado',
        origen_registro: 'conductor',
        despachador_id: null,
        conductor_id: datos.conductor_id,
        vehiculo_id: datos.vehiculo_id,
        empresa_id: datos.empresa_id,
        tarifa_id: datos.tarifa_id,
        fecha: datos.fecha,
        hora_programada: null,
        nombre_pasajero: datos.nombre_pasajero,
        telefono_pasajero: datos.telefono_pasajero,
        pasajeros: datos.pasajeros,
        origen: datos.origen,
        destino: datos.destino,
        notas_despacho: '',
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
        comentario: '',
        motivo_cancelacion: null,
        creado_at: ahora,
        actualizado_at: ahora,
      }
      return guardarViaje(await aplicarCompletar(base, datos))
    },
  )
}

/** Horas 'HH:mm' para precargar "Completar viaje" (inicio/fin registrados o la hora actual). */
export function horasPrecargadas(viaje: Pick<Viaje, 'inicio_at' | 'fin_at' | 'hora_programada'>, ahora: Date = new Date()) {
  return {
    hora_inicio: viaje.inicio_at ? horaDeInstante(viaje.inicio_at) : (viaje.hora_programada ?? horaDeInstante(ahora.toISOString())),
    hora_termino: viaje.fin_at ? horaDeInstante(viaje.fin_at) : horaDeInstante(ahora.toISOString()),
  }
}

/* ============================== Combustible ============================== */

export interface DatosComprobante {
  foto?: Blob | null
  monto: number
  fecha: string
  numero_operacion: string
}

export interface DatosBoleta {
  foto?: Blob | null
  rut_emisor: string
  neto: number
  iva: number
  total: number
  litros: number
  tipo: TipoCombustible
  patente: string
  fecha: string
}

export interface DatosCarga {
  conductor_id: string
  vehiculo_id: string
  fecha: string
  /** Total pagado */
  monto: number
  litros?: number | null
  tipo_combustible: TipoCombustible
  estacion: string
  comprobante?: DatosComprobante | null
  boleta?: DatosBoleta | null
}

function validarComprobante(c: DatosComprobante) {
  sinError(validarMontoPositivo(c.monto, 'el monto del comprobante'), c.fecha ? null : 'Ingresa la fecha del comprobante')
}

function validarDatosBoleta(b: DatosBoleta) {
  sinError(
    b.rut_emisor.trim() && !validarRut(b.rut_emisor) ? 'Revisa el RUT del emisor de la boleta' : null,
    validarBoleta(b).error,
    validarKm(b.litros, false) ? 'Revisa los litros de la boleta' : null,
    b.fecha ? null : 'Ingresa la fecha de la boleta',
  )
}

async function construirComprobante(c: DatosComprobante): Promise<ComprobanteTransferencia> {
  return {
    foto_local: c.foto ? await guardarFoto(c.foto, 'comprobante_transferencia') : null,
    monto: Math.round(c.monto),
    fecha: c.fecha,
    numero_operacion: c.numero_operacion.trim(),
  }
}

async function construirBoleta(b: DatosBoleta): Promise<BoletaCombustible> {
  return {
    foto_local: b.foto ? await guardarFoto(b.foto, 'boleta') : null,
    rut_emisor: b.rut_emisor.trim() ? formatearRut(b.rut_emisor) : '',
    neto: b.neto,
    iva: b.iva,
    total: b.total,
    litros: b.litros,
    tipo: b.tipo,
    patente: b.patente.toUpperCase().replace(/[^A-Z0-9]/g, ''),
    fecha: b.fecha,
  }
}

/**
 * Registra una carga con sus 2 documentos (comprobante de transferencia y boleta, con fotos).
 * Se exige al menos uno; el otro se puede agregar después con `actualizarDocumentosCarga`.
 */
export async function registrarCarga(datos: DatosCarga): Promise<CargaCombustible> {
  sinError(
    validarMontoPositivo(datos.monto, 'el monto de la carga'),
    datos.litros != null && validarKm(datos.litros, false) ? 'Revisa los litros' : null,
    datos.fecha ? null : 'Ingresa la fecha de la carga',
  )
  exigir(datos.comprobante || datos.boleta, 'Agrega el comprobante de transferencia o la boleta')
  if (datos.comprobante) validarComprobante(datos.comprobante)
  if (datos.boleta) validarDatosBoleta(datos.boleta)
  await validarReferencias({ conductor_id: datos.conductor_id, vehiculo_id: datos.vehiculo_id })
  await verificarPeriodoAbierto(datos.conductor_id, datos.fecha)

  const comprobante = datos.comprobante ? await construirComprobante(datos.comprobante) : null
  const boleta = datos.boleta ? await construirBoleta(datos.boleta) : null
  const ahora = ahoraIso()
  const carga: CargaCombustible = {
    id: nuevoId(),
    vehiculo_id: datos.vehiculo_id,
    conductor_id: datos.conductor_id,
    fecha: datos.fecha,
    monto: Math.round(datos.monto),
    litros: datos.litros ?? boleta?.litros ?? null,
    tipo_combustible: datos.tipo_combustible,
    estacion: datos.estacion.trim(),
    comprobante,
    boleta,
    creado_at: ahora,
    actualizado_at: ahora,
  }
  await db.transaction('rw', db.cargas, db.outbox, async () => {
    await db.cargas.add(carga)
    await encolar('cargas', carga.id)
  })
  return carga
}

/** Agrega o reemplaza documentos de una carga (undefined = sin cambio; null = quitar). */
export async function actualizarDocumentosCarga(
  id: string,
  docs: { comprobante?: DatosComprobante | null; boleta?: DatosBoleta | null },
): Promise<CargaCombustible> {
  const carga = await db.cargas.get(id)
  exigir(carga, 'Carga no encontrada')
  await verificarPeriodoAbierto(carga.conductor_id, carga.fecha)
  if (docs.comprobante) validarComprobante(docs.comprobante)
  if (docs.boleta) validarDatosBoleta(docs.boleta)
  const comprobante =
    docs.comprobante === undefined ? carga.comprobante : docs.comprobante ? await construirComprobante(docs.comprobante) : null
  const boleta = docs.boleta === undefined ? carga.boleta : docs.boleta ? await construirBoleta(docs.boleta) : null
  exigir(comprobante || boleta, 'La carga debe tener al menos un documento')
  const actualizada: CargaCombustible = {
    ...carga,
    comprobante,
    boleta,
    litros: carga.litros ?? boleta?.litros ?? null,
    actualizado_at: ahoraIso(),
  }
  await db.transaction('rw', db.cargas, db.outbox, async () => {
    await db.cargas.put(actualizada)
    await encolar('cargas', id)
  })
  return actualizada
}

export async function eliminarCarga(id: string): Promise<void> {
  const carga = await db.cargas.get(id)
  if (!carga) return
  await verificarPeriodoAbierto(carga.conductor_id, carga.fecha)
  await db.transaction('rw', db.cargas, db.outbox, async () => {
    await db.cargas.delete(id)
    await encolar('cargas', id, 'delete')
  })
}

/** Deshacer una eliminación: restaura la carga con su mismo id y documentos. */
export async function restaurarCarga(carga: CargaCombustible): Promise<void> {
  await db.transaction('rw', db.cargas, db.outbox, async () => {
    await db.cargas.put(carga)
    await encolar('cargas', carga.id)
  })
}

/* ============================== Pagos recibidos ============================== */

export interface DatosPago {
  empresa_id?: string | null
  monto: number
  fecha: string
  origen: string
  numero_operacion: string
  comprobante?: Blob | null
  /** Viajes que cubre (opcional; también se pueden asociar después) */
  viaje_ids?: string[]
}

/** Recalcula estado_pago de los viajes indicados según sus pagos asociados y medio de pago. */
async function recalcularEstadoPago(viajeIds: readonly string[]) {
  for (const id of new Set(viajeIds)) {
    const viaje = await db.viajes.get(id)
    if (!viaje) continue
    const pagos = await db.pagos.where('viaje_ids').equals(id).toArray()
    const estado_pago = estadoPagoViaje(viaje, await montoCubierto(viaje, pagos))
    // Pagado por transferencia recibida: el medio deja de ser "Pendiente"; al quitar todos los pagos vuelve.
    let medio_pago = viaje.medio_pago
    if (estado_pago === 'pagado' && medio_pago === 'pendiente') medio_pago = 'transferencia'
    else if (pagos.length === 0 && viaje.estado_pago === 'pagado' && medio_pago === 'transferencia') medio_pago = 'pendiente'
    if (estado_pago !== viaje.estado_pago || medio_pago !== viaje.medio_pago) {
      await db.viajes.put({ ...viaje, estado_pago, medio_pago, actualizado_at: ahoraIso() })
      await encolar('viajes', id)
    }
  }
}

/** Monto del Pago Móvil del viaje que cubren sus pagos asociados (reparto cronológico de cada pago). */
async function montoCubierto(viaje: Viaje, pagos: readonly PagoRecibido[]): Promise<number> {
  if (pagos.length === 0) return 0
  const ids = [...new Set(pagos.flatMap((p) => p.viaje_ids))].filter((id) => id !== viaje.id)
  const otros = await db.viajes.bulkGet(ids)
  const porId = new Map<string, Viaje>([[viaje.id, viaje]])
  for (const v of otros) if (v) porId.set(v.id, v)
  return montoCubiertoViaje(viaje.id, pagos, porId)
}

async function validarViajesCobrables(viajeIds: readonly string[]) {
  const viajes = await db.viajes.bulkGet([...viajeIds])
  viajes.forEach((v) => {
    exigir(v, 'Uno de los viajes no existe')
    exigir(v.estado === 'completado', `El viaje ${v.codigo} aún no está completado`)
  })
}

export async function registrarPago(datos: DatosPago, registradoPor: string): Promise<PagoRecibido> {
  sinError(validarMontoPositivo(datos.monto, 'el monto del pago'), datos.fecha ? null : 'Ingresa la fecha del pago')
  if (datos.empresa_id) exigir(await db.empresas.get(datos.empresa_id), 'La empresa no existe')
  const viaje_ids = [...new Set(datos.viaje_ids ?? [])]
  await validarViajesCobrables(viaje_ids)
  const comprobante_local = datos.comprobante ? await guardarFoto(datos.comprobante, 'comprobante_pago') : null
  const pago: PagoRecibido = {
    id: nuevoId(),
    empresa_id: datos.empresa_id ?? null,
    viaje_ids,
    monto: Math.round(datos.monto),
    fecha: datos.fecha,
    origen: datos.origen.trim(),
    numero_operacion: datos.numero_operacion.trim(),
    comprobante_local,
    registrado_por: registradoPor,
    creado_at: ahoraIso(),
  }
  await db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    await db.pagos.add(pago)
    await encolar('pagos', pago.id)
    await recalcularEstadoPago(viaje_ids)
  })
  return pago
}

/** Agrega viajes a un pago (los marca pagados). */
export async function asociarPagoAViajes(pagoId: string, viajeIds: readonly string[]): Promise<PagoRecibido> {
  await validarViajesCobrables(viajeIds)
  return db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    const pago = await db.pagos.get(pagoId)
    exigir(pago, 'Pago no encontrado')
    const actualizado: PagoRecibido = { ...pago, viaje_ids: [...new Set([...pago.viaje_ids, ...viajeIds])] }
    await db.pagos.put(actualizado)
    await encolar('pagos', pagoId)
    await recalcularEstadoPago(viajeIds)
    return actualizado
  })
}

/** Viajes completados y pendientes de pago de la empresa (candidatos para asociar). */
export async function viajesPendientesDeEmpresa(empresaId: string): Promise<Viaje[]> {
  return db.viajes
    .where('empresa_id')
    .equals(empresaId)
    .filter((v) => v.estado === 'completado' && v.estado_pago === 'pendiente')
    .toArray()
}

/**
 * Asocia el pago a una empresa. Sin `viajeIds`, asigna automáticamente los viajes pendientes más antiguos
 * de la empresa hasta cubrir el monto (ver `sugerirViajesParaPago`; la pantalla debería mostrar la
 * sugerencia para revisión y luego llamar con la lista confirmada).
 */
export async function asociarPagoAEmpresa(
  pagoId: string,
  empresaId: string,
  viajeIds?: readonly string[],
): Promise<PagoRecibido> {
  exigir(await db.empresas.get(empresaId), 'La empresa no existe')
  const pago = await db.pagos.get(pagoId)
  exigir(pago, 'Pago no encontrado')
  const ids =
    viajeIds ??
    sugerirViajesParaPago(
      pago.monto -
        (await db.viajes.bulkGet(pago.viaje_ids)).reduce((s, v) => s + (v?.pago_movil ?? 0), 0),
      await viajesPendientesDeEmpresa(empresaId),
    ).viaje_ids
  await validarViajesCobrables(ids)
  return db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    const actualizado: PagoRecibido = { ...pago, empresa_id: empresaId, viaje_ids: [...new Set([...pago.viaje_ids, ...ids])] }
    await db.pagos.put(actualizado)
    await encolar('pagos', pagoId)
    await recalcularEstadoPago(ids)
    return actualizado
  })
}

/** Quita un viaje del pago (vuelve a pendiente si ningún otro pago lo cubre y no fue en efectivo). */
export async function desasociarViajeDePago(pagoId: string, viajeId: string): Promise<void> {
  await db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    const pago = await db.pagos.get(pagoId)
    exigir(pago, 'Pago no encontrado')
    await db.pagos.put({ ...pago, viaje_ids: pago.viaje_ids.filter((id) => id !== viajeId) })
    await encolar('pagos', pagoId)
    await recalcularEstadoPago([viajeId])
  })
}

/** Deshace todas las asociaciones del pago (el pago queda registrado sin viajes). */
export async function deshacerAsociacionPago(pagoId: string): Promise<void> {
  await db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    const pago = await db.pagos.get(pagoId)
    exigir(pago, 'Pago no encontrado')
    await db.pagos.put({ ...pago, viaje_ids: [] })
    await encolar('pagos', pagoId)
    await recalcularEstadoPago(pago.viaje_ids)
  })
}

export async function eliminarPago(pagoId: string): Promise<void> {
  await db.transaction('rw', db.pagos, db.viajes, db.outbox, async () => {
    const pago = await db.pagos.get(pagoId)
    if (!pago) return
    await db.pagos.delete(pagoId)
    await encolar('pagos', pagoId, 'delete')
    await recalcularEstadoPago(pago.viaje_ids)
  })
}

/* ============================== Empresas y tarifas ============================== */

export type DatosEmpresa = Omit<Empresa, 'id'>

function validarEmpresa(d: Partial<DatosEmpresa>) {
  sinError(
    d.nombre !== undefined && !d.nombre.trim() ? 'Ingresa el nombre de la empresa' : null,
    d.rut ? (validarRut(d.rut) ? null : 'Revisa el RUT de la empresa') : null,
    d.telefono ? validarTelefono(d.telefono) : null,
  )
}

function normalizarEmpresa<T extends Partial<DatosEmpresa>>(d: T): T {
  return {
    ...d,
    ...(d.nombre !== undefined && { nombre: d.nombre.trim() }),
    ...(d.rut !== undefined && { rut: d.rut ? formatearRut(d.rut) : null }),
    ...(d.telefono !== undefined && { telefono: d.telefono.trim() ? formatearTelefono(d.telefono) : '' }),
    ...(d.contacto !== undefined && { contacto: d.contacto.trim() }),
  }
}

export async function crearEmpresa(datos: DatosEmpresa): Promise<Empresa> {
  validarEmpresa(datos)
  const empresa: Empresa = { ...normalizarEmpresa(datos), id: nuevoId() }
  await db.transaction('rw', db.empresas, db.outbox, async () => {
    await db.empresas.add(empresa)
    await encolar('empresas', empresa.id)
  })
  return empresa
}

export async function editarEmpresa(id: string, cambios: Partial<DatosEmpresa>): Promise<Empresa> {
  validarEmpresa(cambios)
  return db.transaction('rw', db.empresas, db.outbox, async () => {
    const empresa = await db.empresas.get(id)
    exigir(empresa, 'Empresa no encontrada')
    const actualizada: Empresa = { ...empresa, ...normalizarEmpresa(cambios), id }
    await db.empresas.put(actualizada)
    await encolar('empresas', id)
    return actualizada
  })
}

export async function cambiarEstadoEmpresa(id: string, activa: boolean): Promise<Empresa> {
  return editarEmpresa(id, { activa })
}

/** Datos de una tarifa sin id (unión discriminada por `modelo`). */
export type DatosTarifa = Omit<TarifaVariable, 'id'> | Omit<TarifaFijaPasajero, 'id'>

function validarTarifa(d: DatosTarifa) {
  const noNegativo = (n: number, etiqueta: string) => (Number.isFinite(n) && n >= 0 ? null : `Revisa ${etiqueta}`)
  sinError(
    d.nombre.trim() ? null : 'Ingresa el nombre de la tarifa',
    d.vigente_desde ? null : 'Ingresa desde cuándo rige la tarifa',
    d.vigente_hasta && d.vigente_hasta < d.vigente_desde ? 'La vigencia termina antes de empezar' : null,
    d.comision_conductor_valor !== null ? noNegativo(d.comision_conductor_valor, 'la comisión del conductor') : null,
    d.comision_conductor_tipo === 'porcentaje' && (d.comision_conductor_valor ?? 0) > 100
      ? 'La comisión no puede superar el 100 %'
      : null,
  )
  if (d.modelo === 'variable') {
    sinError(
      noNegativo(d.bajada, 'la bajada'),
      noNegativo(d.costo_km, 'el costo por km'),
      noNegativo(d.costo_minuto, 'el costo por minuto'),
      d.pasajeros_min !== null && d.pasajeros_max !== null && d.pasajeros_min > d.pasajeros_max
        ? 'El mínimo de pasajeros supera al máximo'
        : null,
    )
  } else {
    sinError(
      noNegativo(d.costo_minuto_extra, 'el costo por minuto extra'),
      noNegativo(d.minutos_incluidos, 'los minutos incluidos'),
      d.pasajeros.some((p) => !p.nombre_pasajero.trim()) ? 'Cada pasajero de la lista debe tener nombre' : null,
      d.pasajeros.some((p) => !(p.monto > 0)) ? 'Cada pasajero de la lista debe tener un monto mayor que cero' : null,
    )
  }
}

export async function crearTarifa(datos: DatosTarifa): Promise<Tarifa> {
  validarTarifa(datos)
  exigir(await db.empresas.get(datos.empresa_id), 'La empresa no existe')
  const tarifa = { ...datos, nombre: datos.nombre.trim(), id: nuevoId() } as Tarifa
  await db.transaction('rw', db.tarifas, db.outbox, async () => {
    await db.tarifas.add(tarifa)
    await encolar('tarifas', tarifa.id)
  })
  return tarifa
}

/** Reemplaza la tarifa completa (conserva el id). */
export async function editarTarifa(id: string, datos: DatosTarifa): Promise<Tarifa> {
  validarTarifa(datos)
  return db.transaction('rw', db.tarifas, db.outbox, async () => {
    exigir(await db.tarifas.get(id), 'Tarifa no encontrada')
    const tarifa = { ...datos, nombre: datos.nombre.trim(), id } as Tarifa
    await db.tarifas.put(tarifa)
    await encolar('tarifas', id)
    return tarifa
  })
}

export async function cambiarEstadoTarifa(id: string, activa: boolean): Promise<void> {
  await db.transaction('rw', db.tarifas, db.outbox, async () => {
    exigir(await db.tarifas.get(id), 'Tarifa no encontrada')
    await db.tarifas.update(id, { activa })
    await encolar('tarifas', id)
  })
}

/** Elimina una tarifa sin viajes; si tiene viajes hay que desactivarla. */
export async function eliminarTarifa(id: string): Promise<void> {
  const usada = await db.viajes.filter((v) => v.tarifa_id === id).count()
  exigir(usada === 0, 'La tarifa tiene viajes asociados. Desactívala en vez de eliminarla.')
  await db.transaction('rw', db.tarifas, db.outbox, async () => {
    await db.tarifas.delete(id)
    await encolar('tarifas', id, 'delete')
  })
}

/* ============================== Vehículos ============================== */

export type DatosVehiculo = Omit<Vehiculo, 'id'>

const limpiarPatente = (p: string) => p.toUpperCase().replace(/[^A-Z0-9]/g, '')

async function validarVehiculo(d: Partial<DatosVehiculo>, id?: string) {
  if (d.patente !== undefined) {
    const patente = limpiarPatente(d.patente)
    exigir(/^[A-Z0-9]{5,8}$/.test(patente), 'Revisa la patente')
    const otro = await db.vehiculos.where('patente').equals(patente).first()
    exigir(!otro || otro.id === id, 'Ya existe un vehículo con esa patente')
  }
  if (d.conductor_habitual_id) {
    const c = await db.usuarios.get(d.conductor_habitual_id)
    exigir(c?.rol === 'conductor', 'El conductor habitual debe ser un conductor')
  }
}

export async function crearVehiculo(datos: DatosVehiculo): Promise<Vehiculo> {
  await validarVehiculo(datos)
  exigir(datos.marca.trim() && datos.modelo.trim(), 'Ingresa marca y modelo')
  const vehiculo: Vehiculo = { ...datos, patente: limpiarPatente(datos.patente), id: nuevoId() }
  await db.transaction('rw', db.vehiculos, db.outbox, async () => {
    await db.vehiculos.add(vehiculo)
    await encolar('vehiculos', vehiculo.id)
  })
  return vehiculo
}

export async function editarVehiculo(id: string, cambios: Partial<DatosVehiculo>): Promise<Vehiculo> {
  await validarVehiculo(cambios, id)
  return db.transaction('rw', db.vehiculos, db.outbox, async () => {
    const vehiculo = await db.vehiculos.get(id)
    exigir(vehiculo, 'Vehículo no encontrado')
    const actualizado: Vehiculo = {
      ...vehiculo,
      ...cambios,
      ...(cambios.patente !== undefined && { patente: limpiarPatente(cambios.patente) }),
      id,
    }
    await db.vehiculos.put(actualizado)
    await encolar('vehiculos', id)
    return actualizado
  })
}

export async function cambiarEstadoVehiculo(id: string, estado: EstadoVehiculo): Promise<Vehiculo> {
  return editarVehiculo(id, { estado })
}

export async function asignarConductorHabitual(vehiculoId: string, conductorId: string | null): Promise<Vehiculo> {
  return editarVehiculo(vehiculoId, { conductor_habitual_id: conductorId })
}

/* ============================== Usuarios ============================== */

export type DatosUsuario = Omit<Usuario, 'id'>

async function validarUsuario(d: Partial<DatosUsuario>, id?: string) {
  sinError(
    d.nombre !== undefined && !d.nombre.trim() ? 'Ingresa el nombre' : null,
    d.rut !== undefined && !validarRut(d.rut) ? 'Revisa el RUT' : null,
    d.correo !== undefined && !esCorreo(d.correo) ? 'Revisa el correo' : null,
    d.telefono ? validarTelefono(d.telefono) : null,
  )
  if (d.correo !== undefined) {
    const otro = await db.usuarios.where('correo').equalsIgnoreCase(d.correo.trim()).first()
    exigir(!otro || otro.id === id, 'Ya existe un usuario con ese correo')
  }
  if (d.rut !== undefined) {
    const buscado = limpiarRut(d.rut)
    const otro = (await db.usuarios.toArray()).find((u) => limpiarRut(u.rut) === buscado)
    exigir(!otro || otro.id === id, 'Ya existe un usuario con ese RUT')
  }
}

function normalizarUsuario<T extends Partial<DatosUsuario>>(d: T): T {
  return {
    ...d,
    ...(d.nombre !== undefined && { nombre: d.nombre.trim() }),
    ...(d.rut !== undefined && { rut: formatearRut(d.rut) }),
    ...(d.correo !== undefined && { correo: d.correo.trim().toLowerCase() }),
    ...(d.telefono !== undefined && { telefono: d.telefono?.trim() ? formatearTelefono(d.telefono) : null }),
  }
}

export async function crearUsuario(datos: DatosUsuario): Promise<Usuario> {
  await validarUsuario(datos)
  const usuario: Usuario = { ...normalizarUsuario(datos), id: nuevoId() }
  await db.transaction('rw', db.usuarios, db.outbox, async () => {
    await db.usuarios.add(usuario)
    await encolar('usuarios', usuario.id)
  })
  return usuario
}

export async function editarUsuario(id: string, cambios: Partial<DatosUsuario>): Promise<Usuario> {
  await validarUsuario(cambios, id)
  return db.transaction('rw', db.usuarios, db.outbox, async () => {
    const usuario = await db.usuarios.get(id)
    exigir(usuario, 'Usuario no encontrado')
    const actualizado: Usuario = { ...usuario, ...normalizarUsuario(cambios), id }
    await db.usuarios.put(actualizado)
    await encolar('usuarios', id)
    return actualizado
  })
}

export async function cambiarEstadoUsuario(id: string, activo: boolean): Promise<Usuario> {
  return editarUsuario(id, { activo })
}

/* ============================== Liquidaciones ============================== */

/** Cálculo en vivo de la liquidación del conductor en el mes 'aaaa-mm' (no guarda). */
export async function calcularLiquidacionConductor(conductorId: string, periodo: string): Promise<ResumenLiquidacion> {
  const p = parsearPeriodo(periodo)
  exigir(p, 'Periodo inválido')
  const desde = `${periodo}-01`
  const hasta = `${periodo}-31`
  const [viajes, cargas, config] = await Promise.all([
    db.viajes.where('[conductor_id+fecha]').between([conductorId, desde], [conductorId, hasta], true, true).toArray(),
    db.cargas.where('[conductor_id+fecha]').between([conductorId, desde], [conductorId, hasta], true, true).toArray(),
    obtenerConfiguracion(),
  ])
  return calcularLiquidacion(viajes, cargas, config.comision_empresa_pct)
}

async function guardarLiquidacion(l: Liquidacion): Promise<Liquidacion> {
  await db.liquidaciones.put(l)
  await encolar('liquidaciones', l.id)
  return l
}

/** Crea o actualiza la liquidación en borrador con los valores actuales. */
export async function generarLiquidacion(conductorId: string, periodo: string): Promise<Liquidacion> {
  return db.transaction('rw', [db.liquidaciones, db.viajes, db.cargas, db.configuracion, db.outbox], async () => {
    const actual = await db.liquidaciones.get(`${conductorId}_${periodo}`)
    exigir(actual?.estado !== 'cerrada', 'La liquidación está cerrada. Reábrela para recalcularla.')
    const resumen = await calcularLiquidacionConductor(conductorId, periodo)
    return guardarLiquidacion(registroLiquidacion(conductorId, periodo, resumen, 'borrador', ahoraIso()))
  })
}

/** Cierra (congela) la liquidación: guarda los valores actuales y bloquea cambios en viajes y cargas del mes. */
export async function cerrarLiquidacion(conductorId: string, periodo: string): Promise<Liquidacion> {
  return db.transaction('rw', [db.liquidaciones, db.viajes, db.cargas, db.configuracion, db.outbox], async () => {
    const actual = await db.liquidaciones.get(`${conductorId}_${periodo}`)
    exigir(actual?.estado !== 'cerrada', 'La liquidación ya está cerrada')
    const enCurso = await db.viajes
      .where('[conductor_id+estado]')
      .equals([conductorId, 'en_curso'])
      .filter((v) => periodoDe(v.fecha) === periodo)
      .count()
    exigir(
      enCurso === 0,
      `No se puede cerrar: hay ${enCurso === 1 ? '1 viaje en curso' : `${enCurso} viajes en curso`} en ${nombrePeriodo(periodo)}. Pide al conductor que lo complete primero.`,
    )
    const resumen = await calcularLiquidacionConductor(conductorId, periodo)
    return guardarLiquidacion(registroLiquidacion(conductorId, periodo, resumen, 'cerrada', ahoraIso()))
  })
}

/** Reabre una liquidación cerrada (vuelve a borrador y se recalcula en vivo). */
export async function reabrirLiquidacion(conductorId: string, periodo: string): Promise<Liquidacion> {
  return db.transaction('rw', db.liquidaciones, db.outbox, async () => {
    const actual = await db.liquidaciones.get(`${conductorId}_${periodo}`)
    exigir(actual?.estado === 'cerrada', 'La liquidación no está cerrada')
    return guardarLiquidacion({ ...actual, estado: 'borrador', cerrada_at: null, actualizado_at: ahoraIso() })
  })
}
