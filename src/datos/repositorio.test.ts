import { calcularLiquidacion } from '@/lib/liquidacion'
import { desplazarFechaIso, desplazarPeriodo, hoyIso, periodoDe } from '@/lib/periodo'
import { minutosEntreInstantes } from '@/lib/tarifas'
import { db } from './db'
import {
  actualizarDocumentosCarga,
  asociarPagoAEmpresa,
  asociarPagoAViajes,
  calcularLiquidacionConductor,
  cambiarEstadoTarifa,
  cancelarViaje,
  cerrarLiquidacion,
  completarViaje,
  crearEmpresa,
  crearTarifa,
  crearUsuario,
  crearVehiculo,
  crearViaje,
  desasociarViajeDePago,
  deshacerAsociacionPago,
  duplicarViaje,
  editarTarifa,
  editarViaje,
  eliminarPago,
  eliminarTarifa,
  ErrorNegocio,
  generarLiquidacion,
  guardarConfiguracion,
  horasPrecargadas,
  iniciarViaje,
  reabrirLiquidacion,
  reactivarViaje,
  registrarCarga,
  registrarPago,
  registrarViajeSinDespacho,
  restablecerDatosDemo,
  terminarViaje,
  type DatosCompletarViaje,
  type DatosViajeDespacho,
} from './repositorio'
import { IDS_DEMO, sembrarSiVacia } from './semilla'

const hoy = hoyIso()
const manana = desplazarFechaIso(hoy, 1)
const periodo = periodoDe(hoy)

const despacho = (cambios: Partial<DatosViajeDespacho> = {}): DatosViajeDespacho => ({
  fecha: manana,
  hora_programada: '08:30',
  conductor_id: IDS_DEMO.conductor2,
  vehiculo_id: IDS_DEMO.vehiculoApoyo,
  empresa_id: IDS_DEMO.empresaMaipo,
  nombre_pasajero: 'Pasajero Prueba',
  telefono_pasajero: '912345699',
  pasajeros: 1,
  origen: 'Los Leones 1200, Ñuñoa',
  destino: 'Aeropuerto AMB, Pudahuel',
  ...cambios,
})

const completar = (cambios: Partial<DatosCompletarViaje> = {}): DatosCompletarViaje => ({
  hora_inicio: '08:30',
  hora_termino: '09:11',
  km: 23.4,
  peaje: 2350,
  estacionamiento: 1500,
  pasajeros: 1,
  empresa_id: IDS_DEMO.empresaMaipo,
  tarifa_id: 't-maipo-oficina',
  medio_pago: 'transferencia',
  ...cambios,
})

async function nuevoViaje(cambios: Partial<DatosViajeDespacho> = {}) {
  return crearViaje(despacho(cambios), IDS_DEMO.despachador)
}

describe('repositorio local', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    await sembrarSiVacia(db)
  })

  describe('viajes', () => {
    it('guarda la ruta estimada; al cambiar direcciones sin estimar la borra; duplicar la copia', async () => {
      const ruta = { km: 21.3, minutos: 34, fuente: 'google' as const }
      const viaje = await nuevoViaje({ ruta_estimada: ruta })
      expect(viaje).toMatchObject({ km: null, km_estimado: 21.3, minutos_estimados: 34, fuente_ruta: 'google' })

      const copia = await duplicarViaje(viaje.id, { fecha: manana }, IDS_DEMO.despachador)
      expect(copia).toMatchObject({ km_estimado: 21.3, fuente_ruta: 'google' })

      const soloNotas = await editarViaje(viaje.id, { notas_despacho: 'Portón 2' })
      expect(soloNotas.km_estimado).toBe(21.3)
      const otraRuta = await editarViaje(viaje.id, { destino: 'Av. Kennedy 9000, Vitacura' })
      expect(otraRuta).toMatchObject({ km_estimado: null, minutos_estimados: null, fuente_ruta: null })
      const nueva = await editarViaje(viaje.id, { ruta_estimada: { km: 9.8, minutos: 22, fuente: 'simulada' } })
      expect(nueva).toMatchObject({ km_estimado: 9.8, fuente_ruta: 'simulada' })

      // Completar con otros km conserva el estimado (queda como corrección)
      const completo = await completarViaje(viaje.id, completar({ km: 11.5, fecha: manana }))
      expect(completo).toMatchObject({ km: 11.5, km_estimado: 9.8 })
    })

    it('despacho crea un viaje programado con código, tarifa sugerida, teléfono formateado y comentario', async () => {
      const antes = await db.viajes.count()
      const viaje = await nuevoViaje({ empresa_id: IDS_DEMO.empresaAromos, pasajeros: 6 })
      expect(await db.viajes.count()).toBe(antes + 1)
      expect(viaje).toMatchObject({
        estado: 'programado',
        origen_registro: 'despacho',
        despachador_id: IDS_DEMO.despachador,
        tarifa_id: 't-aromos-5a7',
        telefono_pasajero: '+56 9 1234 5699',
        comentario: 'Traslado Ñuñoa a Pudahuel (6 pasajeros)',
        estado_pago: 'pendiente',
      })
      expect(viaje.codigo).toMatch(/^VJ-\d{4}$/)
      const codigos = (await db.viajes.toArray()).map((v) => Number(v.codigo.slice(3)))
      expect(Number(viaje.codigo.slice(3))).toBe(Math.max(...codigos))
      expect(await db.outbox.where({ entidad: 'viajes', entidad_id: viaje.id }).count()).toBe(1)
    })

    it('valida datos y referencias del despacho', async () => {
      await expect(nuevoViaje({ nombre_pasajero: ' ' })).rejects.toBeInstanceOf(ErrorNegocio)
      await expect(nuevoViaje({ telefono_pasajero: '123' })).rejects.toThrow(/teléfono/)
      await expect(nuevoViaje({ conductor_id: IDS_DEMO.despachador })).rejects.toThrow(/conductor/)
      await expect(nuevoViaje({ tarifa_id: 't-cordillera' })).rejects.toThrow(/no corresponde/)
    })

    it('editar vuelve a sugerir la tarifa al cambiar pasajeros; no edita completados', async () => {
      const viaje = await nuevoViaje({ empresa_id: IDS_DEMO.empresaAromos, pasajeros: 2 })
      expect(viaje.tarifa_id).toBe('t-aromos-1a4')
      const editado = await editarViaje(viaje.id, { pasajeros: 5, hora_programada: '09:00' })
      expect(editado).toMatchObject({ tarifa_id: 't-aromos-5a7', hora_programada: '09:00', pasajeros: 5 })
      await iniciarViaje(viaje.id)
      await completarViaje(viaje.id, completar({ empresa_id: IDS_DEMO.empresaAromos, tarifa_id: 't-aromos-5a7', pasajeros: 5 }))
      await expect(editarViaje(viaje.id, { pasajeros: 1 })).rejects.toBeInstanceOf(ErrorNegocio)
    })

    it('duplicar copia los datos a otra fecha', async () => {
      const viaje = await nuevoViaje({ notas_despacho: 'Recurrente' })
      const copia = await duplicarViaje(viaje.id, { fecha: desplazarFechaIso(manana, 7) }, IDS_DEMO.despachador)
      expect(copia.id).not.toBe(viaje.id)
      expect(copia).toMatchObject({ fecha: desplazarFechaIso(manana, 7), nombre_pasajero: viaje.nombre_pasajero, notas_despacho: 'Recurrente', estado: 'programado' })
    })

    it('un conductor solo puede tener un viaje en curso', async () => {
      const a = await nuevoViaje()
      const b = await nuevoViaje({ hora_programada: '12:00' })
      const iniciado = await iniciarViaje(a.id)
      expect(iniciado.estado).toBe('en_curso')
      expect(iniciado.inicio_at).not.toBeNull()
      await expect(iniciarViaje(b.id)).rejects.toThrow(/viaje en curso/)
      await expect(iniciarViaje(a.id)).rejects.toBeInstanceOf(ErrorNegocio)
    })

    it('terminar registra fin_at y completar calcula Pago Móvil y Valor', async () => {
      const viaje = await nuevoViaje()
      await iniciarViaje(viaje.id, new Date(2026, 10, 28, 8, 30))
      const terminado = await terminarViaje(viaje.id, new Date(2026, 10, 28, 9, 11))
      expect(terminado.estado).toBe('en_curso')
      expect(horasPrecargadas(terminado)).toEqual({ hora_inicio: '08:30', hora_termino: '09:11' })

      const completado = await completarViaje(viaje.id, completar())
      // Oficina central: 2100 + 23,4 × 720 + 41 × 150 + 2350 + 1500 = 28948
      expect(completado).toMatchObject({
        estado: 'completado',
        km: 23.4,
        pago_movil: 28948,
        valor: 5790,
        monto_manual: false,
        valor_manual: false,
        estado_pago: 'pendiente',
        comentario: 'Traslado Ñuñoa a Pudahuel',
      })
      expect(minutosEntreInstantes(completado.inicio_at!, completado.fin_at!)).toBe(41)
    })

    it('completar cruzando medianoche, en efectivo y con comentario editado', async () => {
      const viaje = await nuevoViaje()
      const completado = await completarViaje(
        viaje.id,
        completar({ hora_inicio: '23:40', hora_termino: '00:25', medio_pago: 'efectivo', comentario: 'Traslado nocturno' }),
      )
      expect(minutosEntreInstantes(completado.inicio_at!, completado.fin_at!)).toBe(45)
      expect(completado.estado_pago).toBe('pagado')
      expect(completado.comentario).toBe('Traslado nocturno')
    })

    it('particular exige monto manual; fija por pasajero fuera de lista también', async () => {
      const viaje = await nuevoViaje({ empresa_id: IDS_DEMO.empresaParticular })
      expect(viaje.tarifa_id).toBeNull()
      const particular = completar({ empresa_id: IDS_DEMO.empresaParticular, tarifa_id: null })
      await expect(completarViaje(viaje.id, particular)).rejects.toThrow(/cobro/)
      const ok = await completarViaje(viaje.id, { ...particular, pago_movil_manual: 25000 })
      expect(ok).toMatchObject({ pago_movil: 25000, valor: 5000, monto_manual: true })

      const planta = await nuevoViaje({ empresa_id: IDS_DEMO.empresaNorte, nombre_pasajero: 'Visita Externa' })
      const datos = completar({ empresa_id: IDS_DEMO.empresaNorte, tarifa_id: 't-planta-norte', hora_termino: '09:30' })
      await expect(completarViaje(planta.id, datos)).rejects.toThrow(/cobro/)
      const listado = await completarViaje(planta.id, { ...datos, nombre_pasajero: 'Ana Castro' })
      // 19000 + (60 − 45) × 230 + 2350 + 1500
      expect(listado.pago_movil).toBe(26300)
    })

    it('valor manual queda marcado; validaciones del formulario', async () => {
      const viaje = await nuevoViaje()
      const r = await completarViaje(viaje.id, completar({ valor_manual: 6000 }))
      expect(r).toMatchObject({ valor: 6000, valor_manual: true })
      await expect(completarViaje(viaje.id, completar({ hora_termino: '' }))).rejects.toThrow(/hora de término/)
      await expect(completarViaje(viaje.id, completar({ km: 1.25 }))).rejects.toThrow(/decimal/)
      await expect(completarViaje(viaje.id, completar({ peaje: 2.5 }))).rejects.toThrow(/sin decimales/)
      await expect(completarViaje(viaje.id, completar({ tarifa_id: 't-cordillera' }))).rejects.toThrow(/no corresponde/)
    })

    it('registrar viaje sin despacho lo deja completado', async () => {
      const viaje = await registrarViajeSinDespacho({
        ...completar({ empresa_id: IDS_DEMO.empresaParticular, tarifa_id: null, pago_movil_manual: 20000, medio_pago: 'efectivo' }),
        conductor_id: IDS_DEMO.conductor,
        vehiculo_id: IDS_DEMO.vehiculoPrincipal,
        fecha: hoy,
        nombre_pasajero: 'Cliente Calle',
        telefono_pasajero: '',
        origen: 'Plaza Ñuñoa, Ñuñoa',
        destino: 'Av. Providencia 1200, Providencia',
        pasajeros: 3,
      })
      expect(viaje).toMatchObject({
        estado: 'completado',
        origen_registro: 'conductor',
        despachador_id: null,
        hora_programada: null,
        pago_movil: 20000,
        estado_pago: 'pagado',
        comentario: 'Traslado Ñuñoa a Providencia (3 pasajeros)',
      })
    })

    it('cancelar exige motivo; reactivar vuelve a programado', async () => {
      const viaje = await nuevoViaje()
      await expect(cancelarViaje(viaje.id, ' ')).rejects.toThrow(/motivo/)
      const cancelado = await cancelarViaje(viaje.id, 'Pasajero no se presentó')
      expect(cancelado).toMatchObject({ estado: 'cancelado', motivo_cancelacion: 'Pasajero no se presentó' })
      await expect(iniciarViaje(viaje.id)).rejects.toBeInstanceOf(ErrorNegocio)
      await expect(completarViaje(viaje.id, completar())).rejects.toThrow(/cancelado/)
      expect((await reactivarViaje(viaje.id)).estado).toBe('programado')
    })
  })

  describe('combustible', () => {
    const base = {
      conductor_id: IDS_DEMO.conductor2,
      vehiculo_id: IDS_DEMO.vehiculoApoyo,
      fecha: hoy,
      monto: 80000,
      tipo_combustible: '95' as const,
      estacion: 'Copec Demo',
    }
    const comprobante = { foto: new Blob(['c'], { type: 'image/jpeg' }), monto: 80000, fecha: hoy, numero_operacion: '123456' }
    const boleta = {
      foto: new Blob(['b'], { type: 'image/jpeg' }),
      rut_emisor: '96.789.123-1',
      neto: 67227,
      iva: 12773,
      total: 80000,
      litros: 59.9,
      tipo: '95' as const,
      patente: 'phxd·58',
      fecha: hoy,
    }

    it('registra con 2 documentos y fotos', async () => {
      const fotos = await db.fotos.count()
      const carga = await registrarCarga({ ...base, comprobante, boleta })
      expect(await db.fotos.count()).toBe(fotos + 2)
      expect(carga.comprobante?.foto_local).toBeTruthy()
      expect(carga.boleta).toMatchObject({ patente: 'PHXD58', litros: 59.9 })
      expect(carga.litros).toBe(59.9)
    })

    it('exige al menos un documento y valida la boleta (neto + IVA = total)', async () => {
      await expect(registrarCarga(base)).rejects.toThrow(/comprobante/)
      await expect(registrarCarga({ ...base, boleta: { ...boleta, total: 80100 } })).rejects.toThrow(/no coincide/)
      await expect(registrarCarga({ ...base, boleta: { ...boleta, rut_emisor: '11.111.111-2' } })).rejects.toThrow(/RUT/)
      await expect(registrarCarga({ ...base, monto: 0, comprobante })).rejects.toBeInstanceOf(ErrorNegocio)
    })

    it('permite registrar sin boleta y agregarla después', async () => {
      const carga = await registrarCarga({ ...base, comprobante })
      expect(carga.boleta).toBeNull()
      const completa = await actualizarDocumentosCarga(carga.id, { boleta })
      expect(completa.boleta?.total).toBe(80000)
      await expect(actualizarDocumentosCarga(carga.id, { comprobante: null, boleta: null })).rejects.toBeInstanceOf(ErrorNegocio)
    })

    it('no permite cargas en un mes con liquidación cerrada', async () => {
      const anterior = `${desplazarPeriodo(periodo, -1)}-15`
      await expect(
        registrarCarga({ ...base, conductor_id: IDS_DEMO.conductor, vehiculo_id: IDS_DEMO.vehiculoPrincipal, fecha: anterior, comprobante }),
      ).rejects.toThrow(/cerrada/)
    })
  })

  describe('pagos recibidos', () => {
    async function viajeCompletado(cambios: Partial<DatosCompletarViaje> = {}) {
      const v = await nuevoViaje({ empresa_id: IDS_DEMO.empresaCordillera })
      return completarViaje(v.id, completar({ empresa_id: IDS_DEMO.empresaCordillera, tarifa_id: 't-cordillera', ...cambios }))
    }

    it('registrar pago con viajes los marca pagados; desasociar los devuelve a pendiente', async () => {
      const a = await viajeCompletado()
      const b = await viajeCompletado()
      const pago = await registrarPago(
        { empresa_id: IDS_DEMO.empresaCordillera, monto: a.pago_movil! + b.pago_movil!, fecha: hoy, origen: 'Banco', numero_operacion: '1', viaje_ids: [a.id, b.id], comprobante: new Blob(['p']) },
        IDS_DEMO.admin,
      )
      expect(pago.comprobante_local).toBeTruthy()
      expect((await db.viajes.get(a.id))?.estado_pago).toBe('pagado')
      await desasociarViajeDePago(pago.id, a.id)
      expect((await db.viajes.get(a.id))?.estado_pago).toBe('pendiente')
      expect((await db.viajes.get(b.id))?.estado_pago).toBe('pagado')
      await deshacerAsociacionPago(pago.id)
      expect((await db.viajes.get(b.id))?.estado_pago).toBe('pendiente')
      expect((await db.pagos.get(pago.id))?.viaje_ids).toEqual([])
    })

    it('no asocia viajes sin completar', async () => {
      const programado = await nuevoViaje()
      await expect(
        registrarPago({ monto: 1000, fecha: hoy, origen: 'X', numero_operacion: '', viaje_ids: [programado.id] }, IDS_DEMO.admin),
      ).rejects.toThrow(/completado/)
    })

    it('asociar a empresa asigna automáticamente los pendientes más antiguos hasta cubrir el monto', async () => {
      const pendientes = (await db.viajes.where('empresa_id').equals(IDS_DEMO.empresaCordillera).toArray())
        .filter((v) => v.estado === 'completado' && v.estado_pago === 'pendiente')
        .sort((x, y) => x.fecha.localeCompare(y.fecha))
      expect(pendientes.length).toBeGreaterThan(1)
      const [primero, segundo] = pendientes
      const monto = primero!.pago_movil! + segundo!.pago_movil!
      const pago = await registrarPago({ monto, fecha: hoy, origen: 'Banco', numero_operacion: '9' }, IDS_DEMO.admin)
      const asociado = await asociarPagoAEmpresa(pago.id, IDS_DEMO.empresaCordillera)
      expect(asociado.empresa_id).toBe(IDS_DEMO.empresaCordillera)
      expect(asociado.viaje_ids.length).toBeGreaterThanOrEqual(1)
      const total = (await db.viajes.bulkGet(asociado.viaje_ids)).reduce((s, v) => s + (v?.pago_movil ?? 0), 0)
      expect(total).toBeLessThanOrEqual(monto)
      expect(asociado.viaje_ids).toContain(primero!.id)
      for (const id of asociado.viaje_ids) expect((await db.viajes.get(id))?.estado_pago).toBe('pagado')
    })

    it('asociar viajes adicionales y eliminar el pago', async () => {
      const a = await viajeCompletado()
      const pago = await registrarPago({ monto: a.pago_movil!, fecha: hoy, origen: 'X', numero_operacion: '' }, IDS_DEMO.conductor2)
      await asociarPagoAViajes(pago.id, [a.id])
      expect((await db.viajes.get(a.id))?.estado_pago).toBe('pagado')
      await eliminarPago(pago.id)
      expect((await db.viajes.get(a.id))?.estado_pago).toBe('pendiente')
    })

    it('un pago parcial no deja el viaje pagado; otro pago que completa sí', async () => {
      const a = await viajeCompletado()
      const b = await viajeCompletado()
      const parcial = await registrarPago(
        { monto: a.pago_movil! + 1000, fecha: hoy, origen: 'X', numero_operacion: '', viaje_ids: [a.id, b.id] },
        IDS_DEMO.admin,
      )
      expect((await db.viajes.get(a.id))?.estado_pago).toBe('pagado')
      expect((await db.viajes.get(b.id))?.estado_pago).toBe('pendiente')
      await registrarPago({ monto: b.pago_movil! - 1000, fecha: hoy, origen: 'X', numero_operacion: '', viaje_ids: [b.id] }, IDS_DEMO.admin)
      expect((await db.viajes.get(b.id))?.estado_pago).toBe('pagado')
      await eliminarPago(parcial.id)
      expect((await db.viajes.get(b.id))?.estado_pago).toBe('pendiente')
    })

    it('al pagar un viaje con medio "Pendiente" queda como transferencia y vuelve al desasociar', async () => {
      const a = await viajeCompletado({ medio_pago: 'pendiente' })
      const pago = await registrarPago(
        { monto: a.pago_movil!, fecha: hoy, origen: 'X', numero_operacion: '', viaje_ids: [a.id] },
        IDS_DEMO.admin,
      )
      expect(await db.viajes.get(a.id)).toMatchObject({ estado_pago: 'pagado', medio_pago: 'transferencia' })
      await desasociarViajeDePago(pago.id, a.id)
      expect(await db.viajes.get(a.id)).toMatchObject({ estado_pago: 'pendiente', medio_pago: 'pendiente' })
    })
  })

  describe('liquidaciones', () => {
    it('generar, cerrar (bloquea cambios) y reabrir', async () => {
      const viaje = await nuevoViaje({ fecha: hoy })
      const borrador = await generarLiquidacion(IDS_DEMO.conductor2, periodo)
      expect(borrador.estado).toBe('borrador')
      const enVivo = await calcularLiquidacionConductor(IDS_DEMO.conductor2, periodo)
      expect(borrador.total_servicios).toBe(enVivo.total_servicios)
      expect(borrador.pendiente).toBe(enVivo.total_servicios - enVivo.total_descuentos)

      const cerrada = await cerrarLiquidacion(IDS_DEMO.conductor2, periodo)
      expect(cerrada.estado).toBe('cerrada')
      expect(cerrada.cerrada_at).not.toBeNull()
      await expect(completarViaje(viaje.id, completar())).rejects.toThrow(/cerrada/)
      await expect(generarLiquidacion(IDS_DEMO.conductor2, periodo)).rejects.toBeInstanceOf(ErrorNegocio)
      await expect(cerrarLiquidacion(IDS_DEMO.conductor2, periodo)).rejects.toBeInstanceOf(ErrorNegocio)

      const reabierta = await reabrirLiquidacion(IDS_DEMO.conductor2, periodo)
      expect(reabierta.estado).toBe('borrador')
      const completado = await completarViaje(viaje.id, completar())
      const recalculada = await calcularLiquidacionConductor(IDS_DEMO.conductor2, periodo)
      expect(recalculada.total_servicios).toBe(enVivo.total_servicios + completado.pago_movil!)
    })

    it('no cierra el mes con viajes en curso y no inicia viajes de un mes cerrado', async () => {
      const enCurso = await nuevoViaje({ fecha: hoy })
      const programado = await nuevoViaje({ fecha: hoy, hora_programada: '18:00' })
      await iniciarViaje(enCurso.id)
      await expect(cerrarLiquidacion(IDS_DEMO.conductor2, periodo)).rejects.toThrow(/en curso/)
      await completarViaje(enCurso.id, completar())
      await cerrarLiquidacion(IDS_DEMO.conductor2, periodo)
      await expect(iniciarViaje(programado.id)).rejects.toThrow(/cerrada/)
    })

    it('la liquidación sembrada del mes anterior está cerrada y cuadra con el motor', async () => {
      const anterior = desplazarPeriodo(periodo, -1)
      const registro = await db.liquidaciones.get(`${IDS_DEMO.conductor}_${anterior}`)
      expect(registro?.estado).toBe('cerrada')
      const viajes = await db.viajes.bulkGet(registro!.viaje_ids)
      const cargas = await db.cargas.bulkGet(registro!.cargas.map((c) => c.carga_id))
      const r = calcularLiquidacion(
        viajes.filter((v) => v !== undefined),
        cargas.filter((c) => c !== undefined),
        10,
      )
      expect(r.pendiente).toBe(registro!.pendiente)
      expect(r.total_descuentos).toBe(registro!.comision_empresa + registro!.pago_conductor + registro!.combustible_total)
    })
  })

  describe('catálogos y configuración', () => {
    it('empresas y tarifas: crear, editar, desactivar y eliminar', async () => {
      const empresa = await crearEmpresa({ nombre: ' Minera Demo ', rut: '761234560', contacto: 'Ana', telefono: '223456789', tipo: 'contrato', activa: true })
      expect(empresa).toMatchObject({ nombre: 'Minera Demo', rut: '76.123.456-0', telefono: '+56 2 2345 6789' })
      await expect(crearEmpresa({ nombre: '', rut: null, contacto: '', telefono: '', tipo: 'contrato', activa: true })).rejects.toBeInstanceOf(ErrorNegocio)

      const tarifa = await crearTarifa({
        empresa_id: empresa.id,
        nombre: 'Turno',
        modelo: 'fija_pasajero',
        activa: true,
        vigente_desde: '2026-01-01',
        vigente_hasta: null,
        comision_conductor_tipo: 'monto',
        comision_conductor_valor: 5000,
        minutos_incluidos: 45,
        costo_minuto_extra: 230,
        pasajeros: [{ nombre_pasajero: 'Persona Uno', monto: 20000 }],
      })
      if (tarifa.modelo !== 'fija_pasajero') throw new Error('Se esperaba tarifa fija por pasajero')
      await expect(
        editarTarifa(tarifa.id, { ...tarifa, pasajeros: [{ nombre_pasajero: 'Sin monto', monto: 0 }] }),
      ).rejects.toThrow(/monto/)
      await cambiarEstadoTarifa(tarifa.id, false)
      expect((await db.tarifas.get(tarifa.id))?.activa).toBe(false)
      await eliminarTarifa(tarifa.id)
      expect(await db.tarifas.get(tarifa.id)).toBeUndefined()
      await expect(eliminarTarifa('t-maipo-oficina')).rejects.toThrow(/Desactívala/)
    })

    it('vehículos y usuarios validan duplicados', async () => {
      await expect(
        crearVehiculo({ patente: 'ktrl·21', marca: 'X', modelo: 'Y', anio: 2020, estado: 'activo', conductor_habitual_id: null }),
      ).rejects.toThrow(/patente/)
      const v = await crearVehiculo({ patente: 'abcd12', marca: 'Hyundai', modelo: 'Staria', anio: 2024, estado: 'activo', conductor_habitual_id: null })
      expect(v.patente).toBe('ABCD12')

      await expect(
        crearUsuario({ nombre: 'Otro', rut: '11.111.111-1', correo: 'ADMIN@demo.cl', telefono: null, rol: 'conductor', activo: true }),
      ).rejects.toThrow(/correo/)
      await expect(
        crearUsuario({ nombre: 'Otro', rut: '11.111.111-2', correo: 'otro@demo.cl', telefono: null, rol: 'conductor', activo: true }),
      ).rejects.toThrow(/RUT/)
      const u = await crearUsuario({ nombre: 'Nueva Conductora', rut: '111111111', correo: 'Nueva@Demo.cl', telefono: '912345600', rol: 'conductor', activo: true })
      expect(u).toMatchObject({ rut: '11.111.111-1', correo: 'nueva@demo.cl', telefono: '+56 9 1234 5600' })
    })

    it('la configuración cambia el % por defecto del Valor; restablecer vuelve a la semilla', async () => {
      await guardarConfiguracion({ comision_conductor_pct_defecto: 25 })
      const viaje = await nuevoViaje()
      const r = await completarViaje(viaje.id, completar())
      expect(r.valor).toBe(Math.round(r.pago_movil! * 0.25))
      await expect(guardarConfiguracion({ comision_empresa_pct: 150 })).rejects.toBeInstanceOf(ErrorNegocio)

      await restablecerDatosDemo()
      expect(await db.viajes.get(viaje.id)).toBeUndefined()
      expect((await db.configuracion.get('general'))?.comision_conductor_pct_defecto).toBe(20)
      expect(await db.usuarios.count()).toBe(4)
    })
  })
})
