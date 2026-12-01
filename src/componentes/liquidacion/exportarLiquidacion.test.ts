import * as XLSX from 'xlsx'
import type { ViajeDetallado } from '@/datos/consultas'
import { calcularLiquidacion } from '@/lib/liquidacion'
import type { Viaje } from '@/tipos/modelo'
import { construirLibroFacturacion, construirLibroLiquidacion, nombreArchivoLiquidacion, serieFecha } from './exportarLiquidacion'
import { COLUMNAS_PLANILLA } from './planilla'

function viaje(id: string, fecha: string, pago_movil: number, valor: number): ViajeDetallado {
  const base: Viaje = {
    id,
    codigo: `VJ-${id}`,
    estado: 'completado',
    origen_registro: 'despacho',
    despachador_id: null,
    conductor_id: 'c1',
    vehiculo_id: 'v1',
    empresa_id: 'e1',
    tarifa_id: null,
    fecha,
    hora_programada: '05:40',
    nombre_pasajero: 'Pasajero Demo',
    telefono_pasajero: '+56 9 1234 5601',
    pasajeros: 1,
    origen: 'Ñuñoa',
    destino: 'Aeropuerto, Pudahuel',
    notas_despacho: '',
    inicio_at: null,
    fin_at: null,
    km: 18.4,
    peaje: 1850,
    estacionamiento: 0,
    pago_movil,
    valor,
    monto_manual: false,
    valor_manual: false,
    medio_pago: 'transferencia',
    estado_pago: 'pendiente',
    comentario: 'Traslado Ñuñoa a Pudahuel',
    motivo_cancelacion: null,
    creado_at: '2026-10-02T08:00:00.000Z',
    actualizado_at: '2026-10-02T08:00:00.000Z',
  }
  return {
    ...base,
    pagos: [],
    vehiculo: { id: 'v1', patente: 'KTRL21', marca: 'Hyundai', modelo: 'H-1', anio: 2022, estado: 'activo', conductor_habitual_id: null },
    empresa: { id: 'e1', nombre: 'Agroindustrial del Maipo', rut: null, contacto: '', telefono: '', tipo: 'contrato', activa: true },
  }
}

const viajes = [viaje('1', '2026-10-02', 22858, 4572), viaje('2', '2026-10-05', 31420, 6284)]
const cargas = [
  { id: 'g1', fecha: '2026-10-02', monto: 100000 },
  { id: 'g2', fecha: '2026-10-29', monto: 60000 },
]
const resumen = calcularLiquidacion(viajes, cargas, 10)

describe('exportarLiquidacion', () => {
  it('genera la hoja Viajes con las 16 columnas en orden, totales y el bloque de liquidación', async () => {
    const bytes = await construirLibroLiquidacion({ conductor: 'Luis Herrera', periodo: '2026-10', viajes, resumen })
    const libro = XLSX.read(bytes, { type: 'array', cellStyles: true, cellDates: false })
    expect(libro.SheetNames).toEqual(['Viajes'])
    const ws = libro.Sheets.Viajes!
    const filas = XLSX.utils.sheet_to_json<(string | number | null)[]>(ws, { header: 1, defval: null })

    expect(filas[0]).toEqual([
      'Patente', 'Fecha', 'Nombre Cliente', 'Fono Cliente', 'Origen', 'Destino', 'Hora Inicio', 'Hora Término',
      'Tag/Peaje', 'KM', 'Pago Móvil', 'Valor', 'Empresa/Particular', 'Medio de Pago', 'Comentario de Pago', 'Estacionamiento',
    ])
    expect(filas[0]).toEqual(COLUMNAS_PLANILLA.map((c) => c.titulo))
    expect(filas[1]?.[0]).toBe('KTRL·21')
    expect(filas[1]?.[2]).toBe('Pasajero Demo')
    expect(ws.B2).toMatchObject({ v: serieFecha('2026-10-02'), w: '02-10-2026' })
    expect(ws.K2).toMatchObject({ t: 'n', v: 22858, z: '"$"#,##0' })
    expect(ws.B2?.z).toBe('dd-mm-yyyy')
    expect(ws.G2?.w).toBe('05:40')

    // Fila de totales
    expect(ws.A4?.v).toBe('Totales')
    expect(ws.K4?.v).toBe(22858 + 31420)
    expect(ws.L4?.v).toBe(4572 + 6284)

    // Bloque de liquidación (etiquetas en J, montos en K)
    const bloque = filas.slice(5).map((f) => [String(f[9] ?? '').trim(), f[10]])
    expect(bloque).toEqual([
      ['Liquidación octubre 2026 · Luis Herrera', ''],
      ['Total Servicios', 54278],
      ['Descuentos', ''],
      ['10 % comisión', 5428],
      ['Pago Conductor', 10856],
      ['Combustible 02/10', 100000],
      ['Combustible 29/10', 60000],
      ['Total Descuentos', 5428 + 10856 + 160000],
      ['Pendiente', 54278 - (5428 + 10856 + 160000)],
    ])
    expect(resumen.pendiente).toBe(54278 - 176284)
  })

  it('aplica el encabezado azul claro de la planilla', async () => {
    const bytes = await construirLibroLiquidacion({ conductor: 'Luis Herrera', periodo: '2026-10', viajes, resumen })
    const zip = XLSX.CFB.read(bytes, { type: 'array' }) as { FullPaths: string[]; FileIndex: { content: Uint8Array }[] }
    const estilos = new TextDecoder().decode(zip.FileIndex[zip.FullPaths.findIndex((p) => p.endsWith('xl/styles.xml'))]!.content)
    expect(estilos).toContain('FFDDEBF7')
  })

  it('nombra el archivo liquidacion-<conductor>-<aaaa-mm>.xlsx', () => {
    expect(nombreArchivoLiquidacion('Carlos Muñoz', '2026-10')).toBe('liquidacion-carlos-munoz-2026-10.xlsx')
  })

  it('exporta la facturación por empresa con resumen y viajes', async () => {
    const bytes = await construirLibroFacturacion({
      periodo: '2026-10',
      empresa: 'Agroindustrial del Maipo',
      viajes,
      resumen: [{ empresa: 'Agroindustrial del Maipo', cantidad: 2, total: 54278, pagado: 0, pendiente: 54278 }],
    })
    const libro = XLSX.read(bytes, { type: 'array' })
    expect(libro.SheetNames).toEqual(['Resumen', 'Viajes'])
    expect(libro.Sheets.Resumen!.C2?.v).toBe(54278)
    expect(libro.Sheets.Viajes!.K4?.v).toBe(54278)
  })
})
