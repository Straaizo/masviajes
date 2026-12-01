import { useLiveQuery } from 'dexie-react-hooks'
import { calcularLiquidacion, resumenDeRegistro, type ResumenLiquidacion } from '@/lib/liquidacion'
import { estadoDocumentosCarga } from '@/lib/negocio'
import { compararCronologico } from '@/lib/pagos'
import { desplazarFechaIso, desplazarPeriodo, hoyIso, limitesPeriodo } from '@/lib/periodo'
import { normalizar } from '@/lib/texto'
import type {
  CargaCombustible,
  Configuracion,
  Empresa,
  EstadoDocumentosCarga,
  EstadoPago,
  EstadoViaje,
  Liquidacion,
  PagoRecibido,
  Rol,
  Tarifa,
  Usuario,
  Vehiculo,
  Viaje,
} from '@/tipos/modelo'
import { db } from './db'
import { CONFIGURACION_DEFECTO } from './semilla'

/*
 * Hooks de lectura en vivo (useLiveQuery). Convención: `undefined` mientras carga;
 * `null` cuando se pidió un registro puntual que no existe.
 */

/* ============================== Tipos enriquecidos ============================== */

export interface ViajeDetallado extends Viaje {
  conductor?: Usuario
  vehiculo?: Vehiculo
  empresa?: Empresa
  tarifa?: Tarifa
  /** Pagos recibidos que incluyen este viaje */
  pagos: PagoRecibido[]
}

export interface CargaDetallada extends CargaCombustible {
  conductor?: Usuario
  vehiculo?: Vehiculo
  estado_documentos: EstadoDocumentosCarga
}

export interface PagoDetallado extends PagoRecibido {
  empresa?: Empresa
  registrador?: Usuario
  viajes: Viaje[]
  /** Σ Pago Móvil de los viajes asociados */
  total_viajes: number
  /** monto − total_viajes (positivo: sobra sin asignar) */
  diferencia: number
}

export interface EmpresaConTarifas extends Empresa {
  tarifas: Tarifa[]
}

/* ============================== Utilidades internas ============================== */

const porId = <T extends { id: string }>(lista: readonly T[]) => new Map(lista.map((x) => [x.id, x]))

async function detallar(viajes: Viaje[]): Promise<ViajeDetallado[]> {
  const ids = viajes.map((v) => v.id)
  const [usuarios, vehiculos, empresas, tarifas, pagos] = await Promise.all([
    db.usuarios.toArray(),
    db.vehiculos.toArray(),
    db.empresas.toArray(),
    db.tarifas.toArray(),
    ids.length ? db.pagos.where('viaje_ids').anyOf(ids).distinct().toArray() : Promise.resolve([]),
  ])
  const [u, v, e, t] = [porId(usuarios), porId(vehiculos), porId(empresas), porId(tarifas)]
  const pagosPorViaje = new Map<string, PagoRecibido[]>()
  for (const p of pagos) for (const id of p.viaje_ids) pagosPorViaje.set(id, [...(pagosPorViaje.get(id) ?? []), p])
  return viajes.map((x) => ({
    ...x,
    conductor: u.get(x.conductor_id),
    vehiculo: v.get(x.vehiculo_id),
    empresa: e.get(x.empresa_id),
    tarifa: x.tarifa_id ? t.get(x.tarifa_id) : undefined,
    pagos: pagosPorViaje.get(x.id) ?? [],
  }))
}

async function detallarCargas(cargas: CargaCombustible[]): Promise<CargaDetallada[]> {
  const [u, v] = await Promise.all([db.usuarios.toArray().then(porId), db.vehiculos.toArray().then(porId)])
  return cargas.map((c) => ({
    ...c,
    conductor: u.get(c.conductor_id),
    vehiculo: v.get(c.vehiculo_id),
    estado_documentos: estadoDocumentosCarga(c),
  }))
}

async function detallarPagos(pagos: PagoRecibido[]): Promise<PagoDetallado[]> {
  const ids = [...new Set(pagos.flatMap((p) => p.viaje_ids))]
  const [u, e, viajes] = await Promise.all([
    db.usuarios.toArray().then(porId),
    db.empresas.toArray().then(porId),
    db.viajes.bulkGet(ids).then((l) => porId(l.filter((x): x is Viaje => Boolean(x)))),
  ])
  return pagos.map((p) => {
    const asociados = p.viaje_ids.map((id) => viajes.get(id)).filter((x): x is Viaje => Boolean(x))
    const total = asociados.reduce((s, x) => s + (x.pago_movil ?? 0), 0)
    return {
      ...p,
      empresa: p.empresa_id ? e.get(p.empresa_id) : undefined,
      registrador: u.get(p.registrado_por),
      viajes: asociados.sort(compararCronologico),
      total_viajes: total,
      diferencia: p.monto - total,
    }
  })
}

const descendente = (a: Viaje, b: Viaje) => compararCronologico(b, a)

async function leerConfiguracion(): Promise<Configuracion> {
  return (await db.configuracion.get('general')) ?? CONFIGURACION_DEFECTO
}

/* ============================== Catálogos ============================== */

export function useConfiguracion(): Configuracion | undefined {
  return useLiveQuery(leerConfiguracion, [])
}

export function useUsuario(id: string | undefined): Usuario | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.usuarios.get(id)) ?? null) : null), [id])
}

/** Usuarios ordenados por nombre; filtro opcional por rol y activos. */
export function useUsuarios(filtro: { rol?: Rol; soloActivos?: boolean } = {}): Usuario[] | undefined {
  const { rol, soloActivos = false } = filtro
  return useLiveQuery(async () => {
    const lista = rol ? await db.usuarios.where('rol').equals(rol).toArray() : await db.usuarios.toArray()
    return lista.filter((u) => !soloActivos || u.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [rol, soloActivos])
}

export function useConductores(soloActivos = true): Usuario[] | undefined {
  return useUsuarios({ rol: 'conductor', soloActivos })
}

export function useVehiculos(soloActivos = false): Vehiculo[] | undefined {
  return useLiveQuery(async () => {
    const lista = await db.vehiculos.orderBy('patente').toArray()
    return soloActivos ? lista.filter((v) => v.estado === 'activo') : lista
  }, [soloActivos])
}

export function useVehiculo(id: string | undefined): Vehiculo | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.vehiculos.get(id)) ?? null) : null), [id])
}

/** Vehículo del día: el del primer viaje no cancelado de `fecha`; si no hay, el habitual. null si ninguno. */
export function useVehiculoDelDia(conductorId: string | undefined, fecha: string = hoyIso()): Vehiculo | null | undefined {
  return useLiveQuery(async () => {
    if (!conductorId) return null
    const delDia = (await db.viajes.where('[conductor_id+fecha]').equals([conductorId, fecha]).toArray())
      .filter((v) => v.estado !== 'cancelado')
      .sort(compararCronologico)
    const id = delDia[0]?.vehiculo_id
    if (id) return (await db.vehiculos.get(id)) ?? null
    return (await db.vehiculos.where('conductor_habitual_id').equals(conductorId).first()) ?? null
  }, [conductorId, fecha])
}

export function useEmpresas(soloActivas = false): Empresa[] | undefined {
  return useLiveQuery(async () => {
    const lista = await db.empresas.toArray()
    return ordenarEmpresas(soloActivas ? lista.filter((e) => e.activa) : lista)
  }, [soloActivas])
}

/** Contratos por nombre y PARTICULAR al final. */
function ordenarEmpresas<T extends Empresa>(lista: T[]): T[] {
  return lista.sort((a, b) => (a.tipo === b.tipo ? a.nombre.localeCompare(b.nombre, 'es') : a.tipo === 'particular' ? 1 : -1))
}

export function useEmpresa(id: string | undefined): EmpresaConTarifas | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null
    const empresa = await db.empresas.get(id)
    if (!empresa) return null
    return { ...empresa, tarifas: await db.tarifas.where('empresa_id').equals(id).sortBy('nombre') }
  }, [id])
}

/** Empresas con sus tarifas (todas, o solo activas: empresas activas con tarifas activas). */
export function useEmpresasConTarifas(soloActivas = false): EmpresaConTarifas[] | undefined {
  return useLiveQuery(async () => {
    const [empresas, tarifas] = await Promise.all([db.empresas.toArray(), db.tarifas.toArray()])
    return ordenarEmpresas(
      empresas
        .filter((e) => !soloActivas || e.activa)
        .map((e) => ({
          ...e,
          tarifas: tarifas
            .filter((t) => t.empresa_id === e.id && (!soloActivas || t.activa))
            .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
        })),
    )
  }, [soloActivas])
}

export function useTarifas(empresaId?: string): Tarifa[] | undefined {
  return useLiveQuery(
    () => (empresaId ? db.tarifas.where('empresa_id').equals(empresaId).sortBy('nombre') : db.tarifas.toArray()),
    [empresaId],
  )
}

export function useTarifa(id: string | null | undefined): Tarifa | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.tarifas.get(id)) ?? null) : null), [id])
}

/* ============================== Viajes ============================== */

export interface FiltrosViajes {
  /** Mes 'aaaa-mm' */
  periodo?: string
  /** Día exacto 'YYYY-MM-DD' */
  fecha?: string
  /** Rango inclusivo 'YYYY-MM-DD' */
  desde?: string
  hasta?: string
  conductorId?: string
  vehiculoId?: string
  empresaId?: string
  estado?: EstadoViaje | readonly EstadoViaje[]
  estadoPago?: EstadoPago
  /** Busca en código, pasajero, teléfono, origen, destino, comentario y empresa (sin tildes) */
  busqueda?: string
  /** 'desc' (defecto): más recientes primero */
  orden?: 'asc' | 'desc'
}

/** Filtra viajes ya leídos (útil también para pantallas que filtran en memoria). */
export function filtrarViajes<T extends Viaje & { empresa?: Empresa }>(viajes: readonly T[], f: FiltrosViajes): T[] {
  const estados = f.estado === undefined ? null : typeof f.estado === 'string' ? [f.estado] : f.estado
  const rango = f.periodo ? limitesPeriodo(f.periodo) : null
  const texto = f.busqueda ? normalizar(f.busqueda) : ''
  return viajes.filter(
    (v) =>
      (!f.fecha || v.fecha === f.fecha) &&
      (!rango || (v.fecha >= rango.desde && v.fecha <= rango.hasta)) &&
      (!f.desde || v.fecha >= f.desde) &&
      (!f.hasta || v.fecha <= f.hasta) &&
      (!f.conductorId || v.conductor_id === f.conductorId) &&
      (!f.vehiculoId || v.vehiculo_id === f.vehiculoId) &&
      (!f.empresaId || v.empresa_id === f.empresaId) &&
      (!estados || estados.includes(v.estado)) &&
      (!f.estadoPago || v.estado_pago === f.estadoPago) &&
      (!texto ||
        normalizar(
          [v.codigo, v.nombre_pasajero, v.telefono_pasajero, v.origen, v.destino, v.comentario, v.empresa?.nombre ?? ''].join(' '),
        ).includes(texto)),
  )
}

/** Viajes con filtros (mes, día, rango, conductor, vehículo, empresa, estado, estado de pago, búsqueda). */
export function useViajes(filtros: FiltrosViajes = {}): ViajeDetallado[] | undefined {
  const clave = JSON.stringify(filtros)
  return useLiveQuery(async () => {
    const f = JSON.parse(clave) as FiltrosViajes
    let base: Viaje[]
    if (f.conductorId && f.fecha) base = await db.viajes.where('[conductor_id+fecha]').equals([f.conductorId, f.fecha]).toArray()
    else if (f.fecha) base = await db.viajes.where('fecha').equals(f.fecha).toArray()
    else if (f.periodo) {
      const { desde, hasta } = limitesPeriodo(f.periodo)
      base = await db.viajes.where('fecha').between(desde, hasta, true, true).toArray()
    } else if (f.conductorId) base = await db.viajes.where('conductor_id').equals(f.conductorId).toArray()
    else base = await db.viajes.toArray()
    const detallados = filtrarViajes(await detallar(base), f)
    return detallados.sort(f.orden === 'asc' ? compararCronologico : descendente)
  }, [clave])
}

export function useViaje(id: string | undefined): ViajeDetallado | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null
    const viaje = await db.viajes.get(id)
    if (!viaje) return null
    return (await detallar([viaje]))[0] ?? null
  }, [id])
}

/** Viajes de un día (todos o de un conductor), en orden cronológico. Incluye cancelados. */
export function useViajesDelDia(fecha: string, conductorId?: string): ViajeDetallado[] | undefined {
  return useViajes({ fecha, conductorId, orden: 'asc' })
}

/** Viajes de hoy del conductor (pantalla "Hoy"). */
export function useViajesHoyConductor(conductorId: string | undefined): ViajeDetallado[] | undefined {
  const hoy = hoyIso()
  return useLiveQuery(async () => {
    if (!conductorId) return []
    const lista = await db.viajes.where('[conductor_id+fecha]').equals([conductorId, hoy]).toArray()
    return (await detallar(lista)).sort(compararCronologico)
  }, [conductorId, hoy])
}

/** Viaje en curso del conductor (máximo uno). null si no hay. */
export function useViajeEnCurso(conductorId: string | undefined): ViajeDetallado | null | undefined {
  return useLiveQuery(async () => {
    if (!conductorId) return null
    const viaje = await db.viajes.where('[conductor_id+estado]').equals([conductorId, 'en_curso']).first()
    return viaje ? ((await detallar([viaje]))[0] ?? null) : null
  }, [conductorId])
}

/** Próximo viaje programado del conductor desde hoy (el más cercano). null si no hay. */
export function useProximoViaje(conductorId: string | undefined): ViajeDetallado | null | undefined {
  const hoy = hoyIso()
  return useLiveQuery(async () => {
    if (!conductorId) return null
    const lista = (await db.viajes.where('[conductor_id+estado]').equals([conductorId, 'programado']).toArray())
      .filter((v) => v.fecha >= hoy)
      .sort(compararCronologico)
    return lista[0] ? ((await detallar([lista[0]]))[0] ?? null) : null
  }, [conductorId, hoy])
}

/** Programados y en curso desde `desde` (hoy por defecto) durante `dias` días, en orden cronológico. */
export function useViajesProximos(
  opciones: { conductorId?: string; desde?: string; dias?: number } = {},
): ViajeDetallado[] | undefined {
  const { conductorId, desde = hoyIso(), dias = 7 } = opciones
  const hasta = desplazarFechaIso(desde, dias - 1)
  return useViajes({ conductorId, desde, hasta, estado: ['programado', 'en_curso'], orden: 'asc' })
}

/** Viajes completados pendientes de pago (para asociar pagos), del más antiguo al más reciente. */
export function useViajesPendientesPago(
  filtro: { empresaId?: string; conductorId?: string } = {},
): ViajeDetallado[] | undefined {
  return useViajes({ ...filtro, estado: 'completado', estadoPago: 'pendiente', orden: 'asc' })
}

export interface PasajeroFrecuente {
  nombre: string
  telefono: string
  empresa_id: string
  veces: number
  ultima_fecha: string
}

/** Pasajeros frecuentes (autocompletar del formulario de despacho), más usados primero. */
export function usePasajerosFrecuentes(empresaId?: string): PasajeroFrecuente[] | undefined {
  return useLiveQuery(async () => {
    const viajes = empresaId ? await db.viajes.where('empresa_id').equals(empresaId).toArray() : await db.viajes.toArray()
    const mapa = new Map<string, PasajeroFrecuente>()
    for (const v of viajes) {
      if (!v.nombre_pasajero.trim()) continue
      const clave = normalizar(v.nombre_pasajero)
      const previo = mapa.get(clave)
      if (!previo) {
        mapa.set(clave, { nombre: v.nombre_pasajero, telefono: v.telefono_pasajero, empresa_id: v.empresa_id, veces: 1, ultima_fecha: v.fecha })
      } else {
        previo.veces += 1
        if (v.fecha >= previo.ultima_fecha) {
          previo.ultima_fecha = v.fecha
          if (v.telefono_pasajero) previo.telefono = v.telefono_pasajero
          previo.empresa_id = v.empresa_id
        }
      }
    }
    return [...mapa.values()].sort((a, b) => b.veces - a.veces || a.nombre.localeCompare(b.nombre, 'es'))
  }, [empresaId])
}

/** Direcciones usadas antes (origen o destino), de la más usada a la menos: autocompletar sin conexión. */
export function useDireccionesFrecuentes(): string[] | undefined {
  return useLiveQuery(async () => {
    const conteo = new Map<string, { direccion: string; veces: number }>()
    await db.viajes.each((v) => {
      for (const direccion of [v.origen, v.destino]) {
        const limpia = direccion.trim()
        if (!limpia) continue
        const clave = normalizar(limpia)
        const previa = conteo.get(clave)
        if (previa) previa.veces += 1
        else conteo.set(clave, { direccion: limpia, veces: 1 })
      }
    })
    return [...conteo.values()].sort((a, b) => b.veces - a.veces || a.direccion.localeCompare(b.direccion, 'es')).map((x) => x.direccion)
  }, [])
}

/* ============================== Combustible ============================== */

export interface FiltrosCargas {
  conductorId?: string
  vehiculoId?: string
  /** Mes 'aaaa-mm' */
  periodo?: string
  estadoDocumentos?: EstadoDocumentosCarga
}

/** Cargas (más recientes primero) con su estado de documentos. */
export function useCargas(filtros: FiltrosCargas = {}): CargaDetallada[] | undefined {
  const { conductorId, vehiculoId, periodo, estadoDocumentos } = filtros
  return useLiveQuery(async () => {
    const rango = periodo ? limitesPeriodo(periodo) : null
    const base = rango
      ? await db.cargas.where('fecha').between(rango.desde, rango.hasta, true, true).toArray()
      : await db.cargas.toArray()
    const lista = base.filter(
      (c) => (!conductorId || c.conductor_id === conductorId) && (!vehiculoId || c.vehiculo_id === vehiculoId),
    )
    const detalladas = await detallarCargas(lista)
    return detalladas
      .filter((c) => !estadoDocumentos || c.estado_documentos === estadoDocumentos)
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_at.localeCompare(a.creado_at))
  }, [conductorId, vehiculoId, periodo, estadoDocumentos])
}

export function useCarga(id: string | undefined): CargaDetallada | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null
    const carga = await db.cargas.get(id)
    return carga ? ((await detallarCargas([carga]))[0] ?? null) : null
  }, [id])
}

/* ============================== Pagos recibidos ============================== */

export interface FiltrosPagos {
  empresaId?: string
  /** Usuario que registró (p. ej. el conductor en su pantalla de pagos) */
  registradoPor?: string
  periodo?: string
}

export function usePagos(filtros: FiltrosPagos = {}): PagoDetallado[] | undefined {
  const { empresaId, registradoPor, periodo } = filtros
  return useLiveQuery(async () => {
    const rango = periodo ? limitesPeriodo(periodo) : null
    const lista = (await db.pagos.toArray()).filter(
      (p) =>
        (!empresaId || p.empresa_id === empresaId) &&
        (!registradoPor || p.registrado_por === registradoPor) &&
        (!rango || (p.fecha >= rango.desde && p.fecha <= rango.hasta)),
    )
    const detallados = await detallarPagos(lista)
    return detallados.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado_at.localeCompare(a.creado_at))
  }, [empresaId, registradoPor, periodo])
}

export function usePago(id: string | undefined): PagoDetallado | null | undefined {
  return useLiveQuery(async () => {
    if (!id) return null
    const pago = await db.pagos.get(id)
    return pago ? ((await detallarPagos([pago]))[0] ?? null) : null
  }, [id])
}

/* ============================== Liquidaciones ============================== */

export interface LiquidacionEnVivo {
  conductor_id: string
  conductor?: Usuario
  /** 'aaaa-mm' */
  periodo: string
  estado: Liquidacion['estado']
  /** Registro guardado (null si nunca se generó) */
  registro: Liquidacion | null
  /** Congelado si está cerrada; calculado en vivo si está en borrador */
  resumen: ResumenLiquidacion
  /** Viajes completados del mes (si está cerrada, los congelados) */
  viajes: ViajeDetallado[]
  cargas: CargaDetallada[]
  /** Programados o en curso del mes: conviene completarlos antes de cerrar */
  viajes_sin_completar: number
}

async function leerLiquidacion(conductorId: string, periodo: string, config: Configuracion): Promise<LiquidacionEnVivo> {
  const { desde, hasta } = limitesPeriodo(periodo)
  const [conductor, registro, viajesMes, cargasMes] = await Promise.all([
    db.usuarios.get(conductorId),
    db.liquidaciones.get(`${conductorId}_${periodo}`),
    db.viajes.where('[conductor_id+fecha]').between([conductorId, desde], [conductorId, hasta], true, true).toArray(),
    db.cargas.where('[conductor_id+fecha]').between([conductorId, desde], [conductorId, hasta], true, true).toArray(),
  ])
  const cerrada = registro?.estado === 'cerrada'
  const resumen = cerrada ? resumenDeRegistro(registro) : calcularLiquidacion(viajesMes, cargasMes, config.comision_empresa_pct)
  const viajes = cerrada
    ? (await db.viajes.bulkGet(registro.viaje_ids)).filter((v): v is Viaje => Boolean(v))
    : viajesMes.filter((v) => v.estado === 'completado')
  const cargas = cerrada
    ? (await db.cargas.bulkGet(registro.cargas.map((c) => c.carga_id))).filter((c): c is CargaCombustible => Boolean(c))
    : cargasMes
  return {
    conductor_id: conductorId,
    conductor,
    periodo,
    estado: registro?.estado ?? 'borrador',
    registro: registro ?? null,
    resumen,
    viajes: (await detallar(viajes)).sort(compararCronologico),
    cargas: (await detallarCargas(cargas)).sort((a, b) => a.fecha.localeCompare(b.fecha)),
    viajes_sin_completar: viajesMes.filter((v) => v.estado === 'programado' || v.estado === 'en_curso').length,
  }
}

/** Liquidación del conductor en el mes: en vivo (borrador) o congelada (cerrada). */
export function useLiquidacion(conductorId: string | undefined, periodo: string | undefined): LiquidacionEnVivo | null | undefined {
  return useLiveQuery(async () => {
    if (!conductorId || !periodo) return null
    return leerLiquidacion(conductorId, periodo, await leerConfiguracion())
  }, [conductorId, periodo])
}

/** true si la liquidación del conductor del mes de `fecha` ('YYYY-MM-DD' o 'aaaa-mm') está cerrada. */
export function usePeriodoCerrado(conductorId: string | undefined, fecha: string | undefined): boolean | undefined {
  return useLiveQuery(async () => {
    if (!conductorId || !fecha) return false
    const registro = await db.liquidaciones.get(`${conductorId}_${fecha.slice(0, 7)}`)
    return registro?.estado === 'cerrada'
  }, [conductorId, fecha])
}

/** Liquidaciones del mes para todos los conductores (activos o con registro). */
export function useLiquidaciones(periodo: string): LiquidacionEnVivo[] | undefined {
  return useLiveQuery(async () => {
    const [conductores, config] = await Promise.all([db.usuarios.where('rol').equals('conductor').toArray(), leerConfiguracion()])
    const filas = await Promise.all(conductores.map((c) => leerLiquidacion(c.id, periodo, config)))
    return filas
      .filter((f) => f.conductor?.activo || f.registro || f.resumen.cantidad_viajes > 0)
      .sort((a, b) => (a.conductor?.nombre ?? '').localeCompare(b.conductor?.nombre ?? '', 'es'))
  }, [periodo])
}

/* ============================== Resumen y facturación (admin) ============================== */

/** Días desde los que un viaje pendiente de pago se considera antiguo. */
export const DIAS_PAGO_ANTIGUO = 30

export interface ResumenMes {
  periodo: string
  cantidad_viajes: number
  total_servicios: number
  comision_empresa: number
  pago_conductores: number
  combustible: number
  /** total − comisión − pago conductores − combustible */
  saldo: number
  /** Σ Pago Móvil de completados pagados */
  cobrado: number
  /** Σ Pago Móvil de completados pendientes de pago */
  por_cobrar: number
  por_dia: { fecha: string; total: number; viajes: number }[]
  por_empresa: { empresa_id: string; nombre: string; total: number; viajes: number }[]
  alertas: {
    /** Programados o en curso de días anteriores a hoy (cualquier mes) */
    viajes_sin_completar: ViajeDetallado[]
    /** Cargas del mes sin boleta o sin comprobante */
    cargas_incompletas: CargaDetallada[]
    /** Viajes del mes con cobro ingresado a mano */
    viajes_cobro_manual: ViajeDetallado[]
    /** Completados pendientes de pago hace más de DIAS_PAGO_ANTIGUO días (cualquier mes) */
    pagos_pendientes_antiguos: ViajeDetallado[]
  }
}

/** KPIs, series y alertas del "Resumen del mes". */
export function useResumenMes(periodo: string): ResumenMes | undefined {
  const hoy = hoyIso()
  return useLiveQuery(async () => {
    const { desde, hasta } = limitesPeriodo(periodo)
    const limiteAntiguo = desplazarFechaIso(hoy, -DIAS_PAGO_ANTIGUO)
    const [config, delMes, atrasados, antiguos, cargasMes] = await Promise.all([
      leerConfiguracion(),
      db.viajes.where('fecha').between(desde, hasta, true, true).toArray(),
      db.viajes.where('fecha').below(hoy).filter((v) => v.estado === 'programado' || v.estado === 'en_curso').toArray(),
      db.viajes.where('fecha').below(limiteAntiguo).filter((v) => v.estado === 'completado' && v.estado_pago === 'pendiente').toArray(),
      db.cargas.where('fecha').between(desde, hasta, true, true).toArray(),
    ])
    const viajes = await detallar(delMes)
    const completados = viajes.filter((v) => v.estado === 'completado')
    const suma = (l: readonly Viaje[], f: (v: Viaje) => number) => l.reduce((s, v) => s + f(v), 0)
    const total = suma(completados, (v) => v.pago_movil ?? 0)
    const comision = Math.round((total * config.comision_empresa_pct) / 100)
    const pagoConductores = suma(completados, (v) => v.valor ?? 0)
    const combustible = cargasMes.reduce((s, c) => s + c.monto, 0)
    const cobrado = suma(
      completados.filter((v) => v.estado_pago === 'pagado'),
      (v) => v.pago_movil ?? 0,
    )

    const dias = new Map<string, { fecha: string; total: number; viajes: number }>()
    for (let f = desde; f <= hasta; f = desplazarFechaIso(f, 1)) dias.set(f, { fecha: f, total: 0, viajes: 0 })
    const empresas = new Map<string, { empresa_id: string; nombre: string; total: number; viajes: number }>()
    for (const v of completados) {
      const d = dias.get(v.fecha)
      if (d) {
        d.total += v.pago_movil ?? 0
        d.viajes += 1
      }
      const e = empresas.get(v.empresa_id) ?? { empresa_id: v.empresa_id, nombre: v.empresa?.nombre ?? '', total: 0, viajes: 0 }
      e.total += v.pago_movil ?? 0
      e.viajes += 1
      empresas.set(v.empresa_id, e)
    }

    const cargas = await detallarCargas(cargasMes)
    return {
      periodo,
      cantidad_viajes: completados.length,
      total_servicios: total,
      comision_empresa: comision,
      pago_conductores: pagoConductores,
      combustible,
      saldo: total - comision - pagoConductores - combustible,
      cobrado,
      por_cobrar: total - cobrado,
      por_dia: [...dias.values()],
      por_empresa: [...empresas.values()].sort((a, b) => b.total - a.total),
      alertas: {
        viajes_sin_completar: (await detallar(atrasados)).sort(compararCronologico),
        cargas_incompletas: cargas.filter((c) => c.estado_documentos !== 'completa').sort((a, b) => a.fecha.localeCompare(b.fecha)),
        // Los particulares siempre se cobran a mano: solo alertan los de empresa
        viajes_cobro_manual: completados.filter((v) => v.monto_manual && v.empresa?.tipo !== 'particular').sort(compararCronologico),
        pagos_pendientes_antiguos: (await detallar(antiguos)).sort(compararCronologico),
      },
    }
  }, [periodo, hoy])
}

export interface TotalMes {
  periodo: string
  /** Σ Pago Móvil de los completados del mes */
  total: number
  viajes: number
  combustible: number
}

/** Totales de los `meses` meses que terminan en `hasta` (gráfico "Ingresos por mes" del resumen). */
export function useTotalesPorMes(hasta: string, meses = 6): TotalMes[] | undefined {
  return useLiveQuery(async () => {
    const periodos = Array.from({ length: meses }, (_, i) => desplazarPeriodo(hasta, i - meses + 1))
    const desde = limitesPeriodo(periodos[0]!).desde
    const fin = limitesPeriodo(hasta).hasta
    const [viajes, cargas] = await Promise.all([
      db.viajes.where('fecha').between(desde, fin, true, true).filter((v) => v.estado === 'completado').toArray(),
      db.cargas.where('fecha').between(desde, fin, true, true).toArray(),
    ])
    const filas = new Map(periodos.map((p) => [p, { periodo: p, total: 0, viajes: 0, combustible: 0 }]))
    for (const v of viajes) {
      const f = filas.get(v.fecha.slice(0, 7))
      if (f) {
        f.total += v.pago_movil ?? 0
        f.viajes += 1
      }
    }
    for (const c of cargas) {
      const f = filas.get(c.fecha.slice(0, 7))
      if (f) f.combustible += c.monto
    }
    return [...filas.values()]
  }, [hasta, meses])
}

export interface FilaFacturacion {
  empresa: Empresa
  viajes: ViajeDetallado[]
  cantidad: number
  total: number
  pagado: number
  pendiente: number
}

/** Facturación por empresa del mes (solo viajes completados; empresas sin viajes se omiten). */
export function useFacturacion(periodo: string): FilaFacturacion[] | undefined {
  return useLiveQuery(async () => {
    const { desde, hasta } = limitesPeriodo(periodo)
    const [empresas, delMes] = await Promise.all([
      db.empresas.toArray(),
      db.viajes.where('fecha').between(desde, hasta, true, true).filter((v) => v.estado === 'completado').toArray(),
    ])
    const viajes = (await detallar(delMes)).sort(compararCronologico)
    return ordenarEmpresas(empresas)
      .map((empresa) => {
        const propios = viajes.filter((v) => v.empresa_id === empresa.id)
        const total = propios.reduce((s, v) => s + (v.pago_movil ?? 0), 0)
        const pagado = propios.filter((v) => v.estado_pago === 'pagado').reduce((s, v) => s + (v.pago_movil ?? 0), 0)
        return { empresa, viajes: propios, cantidad: propios.length, total, pagado, pendiente: total - pagado }
      })
      .filter((f) => f.cantidad > 0)
  }, [periodo])
}

/* ============================== Sistema ============================== */

export function usePendientesSincronizar(): number {
  return useLiveQuery(() => db.outbox.count(), []) ?? 0
}

/** Blob de una foto guardada localmente (ver hooks/useFotoLocal para obtener una URL). */
export async function obtenerFoto(id: string): Promise<Blob | undefined> {
  const foto = await db.fotos.get(id)
  if (!foto) return undefined
  return foto.blob instanceof Blob ? foto.blob : new Blob([foto.blob], { type: foto.mime ?? 'image/jpeg' })
}
