import type { ViajeDetallado } from '@/datos/consultas'
import { construirLibro, type ColumnaExcel, type HojaExcel, type ValorCelda } from '@/lib/excel'
import type { ResumenLiquidacion } from '@/lib/liquidacion'
import { nombrePeriodo } from '@/lib/periodo'
import { normalizar } from '@/lib/texto'
import { aplicarEstilos, type EstiloCelda, type EstilosHoja } from './estilosExcel'
import { COLUMNAS_PLANILLA, filaPlanilla, lineasLiquidacion, totalesPlanilla, type FilaPlanilla } from './planilla'

/* Excel de liquidación (spec §5) y de facturación por empresa, con el formato de la planilla del cliente. */

const FORMATO_CLP = '"$"#,##0'
/** Columnas donde va el bloque de liquidación: etiquetas bajo "KM" (J) y montos bajo "Pago Móvil" (K) */
const COL_ETIQUETA = 9
const COL_MONTO = 10
const COL_PAGO_MOVIL = 10
const COL_VALOR = 11

type ModuloXlsx = Awaited<ReturnType<typeof construirLibro>>['XLSX']
type Hoja = ReturnType<ModuloXlsx['utils']['aoa_to_sheet']>

/** 'YYYY-MM-DD' → número de serie de Excel (sin zona horaria). */
export function serieFecha(fecha: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha)
  if (!m) return null
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000 + 25_569
}

/** 'HH:mm' → fracción del día. */
export function serieHora(hora: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora)
  return m ? (Number(m[1]) * 60 + Number(m[2])) / 1440 : null
}

/** "Luis Herrera" → "luis-herrera" */
export function slug(texto: string): string {
  return normalizar(texto)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function nombreArchivoLiquidacion(conductor: string, periodo: string): string {
  return `liquidacion-${slug(conductor) || 'conductor'}-${periodo}.xlsx`
}

export function nombreArchivoFacturacion(empresa: string | null, periodo: string): string {
  return empresa ? `facturacion-${slug(empresa) || 'empresa'}-${periodo}.xlsx` : `facturacion-${periodo}.xlsx`
}

function celdasPlanilla(f: FilaPlanilla): ValorCelda[] {
  return [
    f.patente,
    serieFecha(f.fecha),
    f.cliente,
    f.fono,
    f.origen,
    f.destino,
    serieHora(f.horaInicio),
    serieHora(f.horaTermino),
    f.peaje,
    f.km,
    f.pagoMovil,
    f.valor,
    f.empresa,
    f.medioPago,
    f.comentario,
    f.estacionamiento,
  ]
}

/** Arma una hoja con estilos: encabezado azul claro y bordes en los datos. */
class ConstructorHoja {
  readonly celdas: Record<string, EstiloCelda> = {}
  private readonly XLSX: ModuloXlsx
  readonly ws: Hoja
  private readonly columnas: number
  constructor(XLSX: ModuloXlsx, ws: Hoja, columnas: number) {
    this.XLSX = XLSX
    this.ws = ws
    this.columnas = columnas
  }

  ref(r: number, c: number) {
    return this.XLSX.utils.encode_cell({ r, c })
  }

  estilo(r: number, c: number, e: EstiloCelda) {
    const ref = this.ref(r, c)
    if (!this.ws[ref]) this.ws[ref] = { t: 's', v: '' }
    this.celdas[ref] = e
  }

  escribir(r: number, c: number, valor: string | number, estilo?: EstiloCelda) {
    const ref = this.ref(r, c)
    this.ws[ref] = typeof valor === 'number' ? { t: 'n', v: valor, z: FORMATO_CLP } : { t: 's', v: valor }
    if (estilo) this.celdas[ref] = estilo
    const rango = this.XLSX.utils.decode_range(this.ws['!ref'] ?? 'A1')
    rango.e.r = Math.max(rango.e.r, r)
    rango.e.c = Math.max(rango.e.c, c)
    this.ws['!ref'] = this.XLSX.utils.encode_range(rango)
  }

  estilizarTabla(filasDatos: number) {
    for (let c = 0; c < this.columnas; c++) {
      this.estilo(0, c, 'encabezado')
      for (let r = 1; r <= filasDatos; r++) if (this.ws[this.ref(r, c)]) this.celdas[this.ref(r, c)] = 'borde'
    }
    this.ws['!autofilter'] = { ref: `A1:${this.ref(Math.max(filasDatos, 1), this.columnas - 1)}` }
    this.ws['!rows'] = [{ hpt: 30 }]
  }

  fila(r: number, desde: number, hasta: number, estilo: EstiloCelda) {
    for (let c = desde; c <= hasta; c++) this.estilo(r, c, estilo)
  }

  get estilos(): EstilosHoja {
    return { celdas: this.celdas, congelarEncabezado: true }
  }
}

async function libroBase(hojas: HojaExcel[]) {
  const { XLSX, libro } = await construirLibro(hojas)
  return { XLSX, libro }
}

function escribirLibro(XLSX: ModuloXlsx, libro: Parameters<ModuloXlsx['write']>[0], estilos: (EstilosHoja | undefined)[]) {
  const bruto = XLSX.write(libro, { type: 'array', bookType: 'xlsx', compression: true }) as ArrayBuffer
  return aplicarEstilos(XLSX, new Uint8Array(bruto), estilos)
}

/** Hoja "Viajes" con las 16 columnas y la fila de totales. Devuelve la fila siguiente libre. */
function completarHojaViajes(h: ConstructorHoja, filas: readonly FilaPlanilla[]): number {
  h.estilizarTabla(filas.length)
  const filaTotales = filas.length + 1
  const totales = totalesPlanilla(filas)
  h.escribir(filaTotales, 0, 'Totales', 'total')
  h.fila(filaTotales, 1, COLUMNAS_PLANILLA.length - 1, 'total')
  h.escribir(filaTotales, COL_PAGO_MOVIL, totales.pagoMovil, 'total')
  h.escribir(filaTotales, COL_VALOR, totales.valor, 'total')
  return filaTotales + 2
}

export interface DatosLibroLiquidacion {
  conductor: string
  /** 'aaaa-mm' */
  periodo: string
  viajes: readonly ViajeDetallado[]
  resumen: ResumenLiquidacion
}

/** Libro de liquidación: hoja "Viajes" + totales + bloque de liquidación debajo (como la planilla). */
export async function construirLibroLiquidacion(d: DatosLibroLiquidacion): Promise<Uint8Array> {
  const filas = d.viajes.map(filaPlanilla)
  const { XLSX, libro } = await libroBase([
    { nombre: 'Viajes', columnas: COLUMNAS_PLANILLA, filas: filas.map(celdasPlanilla) },
  ])
  const ws = libro.Sheets.Viajes as Hoja
  const h = new ConstructorHoja(XLSX, ws, COLUMNAS_PLANILLA.length)
  let r = completarHojaViajes(h, filas)

  h.escribir(r, COL_ETIQUETA, `Liquidación ${nombrePeriodo(d.periodo).toLowerCase()} · ${d.conductor}`, 'titulo')
  h.estilo(r, COL_MONTO, 'titulo')
  ws['!merges'] = [...(ws['!merges'] ?? []), { s: { r, c: COL_ETIQUETA }, e: { r, c: COL_MONTO } }]
  r++
  for (const linea of lineasLiquidacion(d.resumen)) {
    const estilo: EstiloCelda =
      linea.tipo === 'pendiente' ? 'destacado' : linea.tipo === 'total' || linea.tipo === 'total_descuentos' ? 'total' : 'borde'
    const sangria = linea.tipo === 'descuento' || linea.tipo === 'combustible' ? '   ' : ''
    h.escribir(r, COL_ETIQUETA, sangria + linea.etiqueta, estilo)
    if (linea.monto === null) h.estilo(r, COL_MONTO, estilo)
    else h.escribir(r, COL_MONTO, linea.monto, estilo)
    r++
  }
  return escribirLibro(XLSX, libro, [h.estilos])
}

export interface FilaResumenFacturacion {
  empresa: string
  cantidad: number
  total: number
  pagado: number
  pendiente: number
}

export interface DatosLibroFacturacion {
  periodo: string
  /** null = todas las empresas */
  empresa: string | null
  viajes: readonly ViajeDetallado[]
  resumen: readonly FilaResumenFacturacion[]
}

const COLUMNAS_RESUMEN: readonly ColumnaExcel[] = [
  { titulo: 'Empresa', tipo: 'texto', ancho: 30 },
  { titulo: 'Viajes', tipo: 'entero', ancho: 10 },
  { titulo: 'Total', tipo: 'clp', ancho: 15 },
  { titulo: 'Pagado', tipo: 'clp', ancho: 15 },
  { titulo: 'Pendiente', tipo: 'clp', ancho: 15 },
]

/** Libro de facturación: hoja "Resumen" por empresa + hoja "Viajes" con las columnas de la planilla. */
export async function construirLibroFacturacion(d: DatosLibroFacturacion): Promise<Uint8Array> {
  const filas = d.viajes.map(filaPlanilla)
  const { XLSX, libro } = await libroBase([
    {
      nombre: 'Resumen',
      columnas: COLUMNAS_RESUMEN,
      filas: d.resumen.map((f) => [f.empresa, f.cantidad, f.total, f.pagado, f.pendiente]),
    },
    { nombre: 'Viajes', columnas: COLUMNAS_PLANILLA, filas: filas.map(celdasPlanilla) },
  ])
  const resumen = new ConstructorHoja(XLSX, libro.Sheets.Resumen as Hoja, COLUMNAS_RESUMEN.length)
  resumen.estilizarTabla(d.resumen.length)
  if (d.resumen.length > 1) {
    const r = d.resumen.length + 1
    const suma = (k: 'total' | 'pagado' | 'pendiente') => d.resumen.reduce((s, f) => s + f[k], 0)
    resumen.escribir(r, 0, 'Totales', 'total')
    resumen.escribir(r, 1, d.resumen.reduce((s, f) => s + f.cantidad, 0), 'total')
    const celda = resumen.ws[resumen.ref(r, 1)]
    if (celda) celda.z = '#,##0'
    resumen.escribir(r, 2, suma('total'), 'total')
    resumen.escribir(r, 3, suma('pagado'), 'total')
    resumen.escribir(r, 4, suma('pendiente'), 'total')
  }
  const viajes = new ConstructorHoja(XLSX, libro.Sheets.Viajes as Hoja, COLUMNAS_PLANILLA.length)
  completarHojaViajes(viajes, filas)
  return escribirLibro(XLSX, libro, [resumen.estilos, viajes.estilos])
}

export interface HojaSimple {
  nombre: string
  columnas: readonly ColumnaExcel[]
  filas: readonly ValorCelda[][]
  /** Fila final de totales: índice de columna → valor */
  totales?: Record<number, number>
}

/** Libro genérico con el mismo estilo (encabezado azul claro, bordes, totales). */
export async function construirLibroSimple(hojas: readonly HojaSimple[]): Promise<Uint8Array> {
  const { XLSX, libro } = await libroBase(hojas.map((x) => ({ nombre: x.nombre, columnas: x.columnas, filas: x.filas })))
  const estilos = hojas.map((x) => {
    const h = new ConstructorHoja(XLSX, libro.Sheets[x.nombre.slice(0, 31)] as Hoja, x.columnas.length)
    h.estilizarTabla(x.filas.length)
    if (x.totales) {
      const r = x.filas.length + 1
      h.escribir(r, 0, 'Totales', 'total')
      h.fila(r, 1, x.columnas.length - 1, 'total')
      for (const [c, v] of Object.entries(x.totales)) h.escribir(r, Number(c), v, 'total')
    }
    return h.estilos
  })
  return escribirLibro(XLSX, libro, estilos)
}

/** Descarga los bytes como archivo .xlsx. */
export function descargarXlsx(nombreArchivo: string, contenido: Uint8Array): void {
  const blob = new Blob([contenido as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function exportarLiquidacion(d: DatosLibroLiquidacion): Promise<string> {
  const nombre = nombreArchivoLiquidacion(d.conductor, d.periodo)
  descargarXlsx(nombre, await construirLibroLiquidacion(d))
  return nombre
}

export async function exportarFacturacion(d: DatosLibroFacturacion): Promise<string> {
  const nombre = nombreArchivoFacturacion(d.empresa, d.periodo)
  descargarXlsx(nombre, await construirLibroFacturacion(d))
  return nombre
}
