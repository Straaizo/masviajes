import { Dexie, type EntityTable } from 'dexie'
import type {
  CargaCombustible,
  Configuracion,
  Empresa,
  FotoLocal,
  Liquidacion,
  PagoRecibido,
  RegistroOutbox,
  Tarifa,
  Usuario,
  Vehiculo,
  Viaje,
} from '@/tipos/modelo'

/** Nombre de la base local de la demo (v2: agenda del mes completo; las anteriores no se migran). */
export const NOMBRE_BASE = 'mas-viajes-demo-v2'

export class BaseViajes extends Dexie {
  usuarios!: EntityTable<Usuario, 'id'>
  vehiculos!: EntityTable<Vehiculo, 'id'>
  empresas!: EntityTable<Empresa, 'id'>
  tarifas!: EntityTable<Tarifa, 'id'>
  viajes!: EntityTable<Viaje, 'id'>
  cargas!: EntityTable<CargaCombustible, 'id'>
  pagos!: EntityTable<PagoRecibido, 'id'>
  liquidaciones!: EntityTable<Liquidacion, 'id'>
  configuracion!: EntityTable<Configuracion, 'id'>
  fotos!: EntityTable<FotoLocal, 'id'>
  outbox!: EntityTable<RegistroOutbox, 'id'>

  constructor(nombre = NOMBRE_BASE) {
    super(nombre)
    this.version(1).stores({
      usuarios: 'id, correo, rut, rol',
      vehiculos: 'id, patente, estado, conductor_habitual_id',
      empresas: 'id, nombre, tipo',
      tarifas: 'id, empresa_id',
      viajes:
        'id, codigo, estado, conductor_id, vehiculo_id, empresa_id, fecha, estado_pago, [conductor_id+fecha], [conductor_id+estado]',
      cargas: 'id, conductor_id, vehiculo_id, fecha, [conductor_id+fecha]',
      pagos: 'id, empresa_id, fecha, registrado_por, *viaje_ids',
      liquidaciones: 'id, conductor_id, [anio+mes]',
      configuracion: 'id',
      fotos: 'id',
      outbox: '++id, entidad, entidad_id',
    })
  }
}

export const db = new BaseViajes()
