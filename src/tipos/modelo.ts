/**
 * Modelo local de la demo (Dexie). Nombres en español snake_case, listos para mapear a Supabase.
 * Fechas de calendario como 'YYYY-MM-DD' (hora local), horas como 'HH:mm' e instantes como ISO 8601.
 * Montos en pesos chilenos enteros.
 */

export type Rol = 'admin' | 'despachador' | 'conductor'
export type TipoCombustible = '93' | '95' | '97' | 'diesel'
export type EstadoVehiculo = 'activo' | 'inactivo'
export type TipoEmpresa = 'contrato' | 'particular'
export type ModeloTarifa = 'variable' | 'fija_pasajero'
export type TipoComision = 'porcentaje' | 'monto'
export type EstadoViaje = 'programado' | 'en_curso' | 'completado' | 'cancelado'
export type OrigenRegistro = 'despacho' | 'conductor'
export type MedioPago = 'efectivo' | 'transferencia' | 'pendiente'
export type EstadoPago = 'pendiente' | 'pagado'
export type EstadoLiquidacion = 'borrador' | 'cerrada'
/** Estado derivado de los documentos de una carga (ver `estadoDocumentosCarga`). */
export type EstadoDocumentosCarga = 'completa' | 'falta_boleta' | 'falta_comprobante' | 'sin_documentos'

export interface Usuario {
  id: string
  nombre: string
  rut: string
  correo: string
  telefono: string | null
  rol: Rol
  activo: boolean
}

export interface Vehiculo {
  id: string
  /** Sin separadores ("KTRL21"); se muestra con `formatearPatente` */
  patente: string
  marca: string
  modelo: string
  anio: number | null
  estado: EstadoVehiculo
  conductor_habitual_id: string | null
}

export interface Empresa {
  id: string
  nombre: string
  rut: string | null
  contacto: string
  telefono: string
  tipo: TipoEmpresa
  activa: boolean
}

export interface TarifaPasajero {
  nombre_pasajero: string
  monto: number
}

interface TarifaBase {
  id: string
  empresa_id: string
  nombre: string
  activa: boolean
  /** 'YYYY-MM-DD' inclusivo */
  vigente_desde: string
  /** 'YYYY-MM-DD' inclusivo; null = sin término */
  vigente_hasta: string | null
  comision_conductor_tipo: TipoComision
  /**
   * 'porcentaje': puntos porcentuales (20 = 20 %); null = % por defecto de Configuración.
   * 'monto': pesos fijos por viaje.
   */
  comision_conductor_valor: number | null
}

export interface TarifaVariable extends TarifaBase {
  modelo: 'variable'
  bajada: number
  costo_km: number
  costo_minuto: number
  /** Variantes por cantidad de pasajeros (inclusivo); null = sin límite */
  pasajeros_min: number | null
  pasajeros_max: number | null
}

export interface TarifaFijaPasajero extends TarifaBase {
  modelo: 'fija_pasajero'
  costo_minuto_extra: number
  minutos_incluidos: number
  pasajeros: TarifaPasajero[]
}

export type Tarifa = TarifaVariable | TarifaFijaPasajero

/** Origen de la estimación de ruta: Google Maps (producción), OpenStreetMap (demo, gratis) o cálculo local por comuna (sin conexión). */
export type FuenteRuta = 'google' | 'osm' | 'simulada'

export interface Viaje {
  /** uuid generado en el cliente */
  id: string
  /** 'VJ-####' */
  codigo: string
  estado: EstadoViaje
  origen_registro: OrigenRegistro
  despachador_id: string | null
  conductor_id: string
  vehiculo_id: string
  empresa_id: string
  tarifa_id: string | null
  /** Día del servicio 'YYYY-MM-DD' (define el mes de la liquidación) */
  fecha: string
  /** 'HH:mm' o null (viajes sin despacho) */
  hora_programada: string | null
  nombre_pasajero: string
  /** Texto con formato "+56 9 1234 5678" (acepta extranjeros) */
  telefono_pasajero: string
  pasajeros: number
  origen: string
  destino: string
  notas_despacho: string
  inicio_at: string | null
  fin_at: string | null
  km: number | null
  /** Km de la ruta estimada (Google Maps o estimación local) al despachar o registrar; null sin estimación */
  km_estimado?: number | null
  /** Minutos de manejo estimados para la misma ruta */
  minutos_estimados?: number | null
  fuente_ruta?: FuenteRuta | null
  peaje: number
  estacionamiento: number
  /** Cobro del viaje ("Pago Móvil" de la planilla); null hasta completarlo */
  pago_movil: number | null
  /** Comisión del conductor ("Valor" de la planilla); null hasta completarlo */
  valor: number | null
  /** true: el Pago Móvil se ingresó a mano (particular, pasajero fuera de lista, sin tarifa) */
  monto_manual: boolean
  /** true: el Valor se sobrescribió a mano */
  valor_manual: boolean
  medio_pago: MedioPago
  estado_pago: EstadoPago
  /** Comentario de pago (autogenerado, editable) */
  comentario: string
  motivo_cancelacion: string | null
  /** Cambios hechos por despacho (conductor, fecha, hora), en orden */
  historial?: CambioViaje[]
  creado_at: string
  actualizado_at: string
}

export interface CambioViaje {
  /** Instante ISO */
  at: string
  /** "Conductor: Luis Herrera → Carlos Muñoz" */
  texto: string
  /** Nombre del conductor antes de este cambio (solo si cambió el conductor) */
  conductor_anterior?: string
}

export interface ComprobanteTransferencia {
  /** id en la tabla `fotos` (null = sin foto) */
  foto_local: string | null
  monto: number
  /** 'YYYY-MM-DD' */
  fecha: string
  numero_operacion: string
}

export interface BoletaCombustible {
  foto_local: string | null
  rut_emisor: string
  neto: number
  iva: number
  total: number
  litros: number
  tipo: TipoCombustible
  patente: string
  /** 'YYYY-MM-DD' */
  fecha: string
}

export interface CargaCombustible {
  id: string
  vehiculo_id: string
  conductor_id: string
  /** 'YYYY-MM-DD' */
  fecha: string
  /** Total pagado */
  monto: number
  litros: number | null
  tipo_combustible: TipoCombustible
  estacion: string
  comprobante: ComprobanteTransferencia | null
  boleta: BoletaCombustible | null
  creado_at: string
  actualizado_at: string
}

export interface PagoRecibido {
  id: string
  empresa_id: string | null
  /** Viajes que cubre (índice multiEntry en Dexie) */
  viaje_ids: string[]
  monto: number
  /** 'YYYY-MM-DD' */
  fecha: string
  /** Banco o persona que transfiere */
  origen: string
  numero_operacion: string
  comprobante_local: string | null
  registrado_por: string
  creado_at: string
}

/** Carga incluida en una liquidación (se congela al cerrar). */
export interface CargaLiquidada {
  carga_id: string
  fecha: string
  monto: number
}

export interface Liquidacion {
  /** `${conductor_id}_${aaaa-mm}` */
  id: string
  conductor_id: string
  anio: number
  /** 1–12 */
  mes: number
  total_servicios: number
  comision_empresa: number
  pago_conductor: number
  combustible_total: number
  total_descuentos: number
  pendiente: number
  /** % usado para la comisión de la empresa */
  comision_empresa_pct: number
  viaje_ids: string[]
  cargas: CargaLiquidada[]
  estado: EstadoLiquidacion
  cerrada_at: string | null
  actualizado_at: string
}

export interface Configuracion {
  /** Siempre 'general' (registro único) */
  id: 'general'
  comision_empresa_pct: number
  comision_conductor_pct_defecto: number
  redondeo: 'entero'
  formato_excel: 'chile'
}

export type TipoFoto = 'comprobante_transferencia' | 'boleta' | 'comprobante_pago'

export interface FotoLocal {
  id: string
  /** Bytes de la imagen. Se guardan como ArrayBuffer: Safari en iPhone no siempre deja guardar Blob en IndexedDB */
  blob: Blob | ArrayBuffer
  /** Tipo de imagen ("image/jpeg") cuando `blob` es ArrayBuffer */
  mime?: string
  tipo: TipoFoto
  creada_at: string
}

export type EntidadOutbox =
  | 'usuarios'
  | 'vehiculos'
  | 'empresas'
  | 'tarifas'
  | 'viajes'
  | 'cargas'
  | 'pagos'
  | 'liquidaciones'
  | 'configuracion'
  | 'fotos'

export interface RegistroOutbox {
  id?: number
  entidad: EntidadOutbox
  entidad_id: string
  operacion: 'upsert' | 'delete'
  creado_at: string
  intentos: number
}
