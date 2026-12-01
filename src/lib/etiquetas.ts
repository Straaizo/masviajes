import type {
  EstadoDocumentosCarga,
  EstadoLiquidacion,
  EstadoPago,
  EstadoViaje,
  MedioPago,
  ModeloTarifa,
  Rol,
  TipoCombustible,
  TipoEmpresa,
} from '@/tipos/modelo'

/** Textos para mostrar de cada valor del dominio. */

export const ETIQUETAS_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  despachador: 'Despachador',
  conductor: 'Conductor',
}

export const ETIQUETAS_ESTADO_VIAJE: Record<EstadoViaje, string> = {
  programado: 'Programado',
  en_curso: 'En curso',
  completado: 'Completado',
  cancelado: 'Cancelado',
}

export const ETIQUETAS_ESTADO_PAGO: Record<EstadoPago, string> = {
  pendiente: 'Pendiente de pago',
  pagado: 'Pagado',
}

export const ETIQUETAS_MEDIO_PAGO: Record<MedioPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  pendiente: 'Pendiente',
}

export const ETIQUETAS_COMBUSTIBLE: Record<TipoCombustible, string> = {
  '93': 'Gasolina 93',
  '95': 'Gasolina 95',
  '97': 'Gasolina 97',
  diesel: 'Diésel',
}

export const ETIQUETAS_DOCUMENTOS_CARGA: Record<EstadoDocumentosCarga, string> = {
  completa: 'Completa',
  falta_boleta: 'Falta boleta',
  falta_comprobante: 'Falta comprobante',
  sin_documentos: 'Sin documentos',
}

export const ETIQUETAS_MODELO_TARIFA: Record<ModeloTarifa, string> = {
  variable: 'Variable (tarifa base + km + minutos)',
  fija_pasajero: 'Fija por pasajero',
}

export const ETIQUETAS_TIPO_EMPRESA: Record<TipoEmpresa, string> = {
  contrato: 'Contrato',
  particular: 'Particular',
}

export const ETIQUETAS_ESTADO_LIQUIDACION: Record<EstadoLiquidacion, string> = {
  borrador: 'Borrador',
  cerrada: 'Cerrada',
}
