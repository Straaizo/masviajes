/** Exportación genérica a Excel con SheetJS (formato chileno: "$"#,##0, dd-mm-yyyy, HH:mm). */

export type TipoColumnaExcel = 'texto' | 'clp' | 'km' | 'litros' | 'entero' | 'fecha' | 'hora' | 'fechaHora'

export interface ColumnaExcel {
  titulo: string
  tipo: TipoColumnaExcel
  /** Ancho en caracteres */
  ancho?: number
}

export type ValorCelda = string | number | Date | null

export interface HojaExcel {
  nombre: string
  columnas: readonly ColumnaExcel[]
  filas: readonly ValorCelda[][]
}

const FORMATOS: Record<Exclude<TipoColumnaExcel, 'texto'>, string> = {
  clp: '"$"#,##0',
  km: '#,##0.0',
  litros: '#,##0.0',
  entero: '#,##0',
  fecha: 'dd-mm-yyyy',
  hora: 'hh:mm',
  fechaHora: 'dd-mm-yyyy hh:mm',
}

const ANCHOS: Record<TipoColumnaExcel, number> = {
  texto: 22,
  clp: 14,
  km: 11,
  litros: 10,
  entero: 10,
  fecha: 12,
  hora: 8,
  fechaHora: 17,
}

/** Construye el libro (import dinámico de SheetJS para no inflar el bundle inicial). */
export async function construirLibro(hojas: readonly HojaExcel[]) {
  const XLSX = await import('xlsx')
  const libro = XLSX.utils.book_new()
  for (const hoja of hojas) {
    const datos: ValorCelda[][] = [hoja.columnas.map((c) => c.titulo), ...hoja.filas]
    const ws = XLSX.utils.aoa_to_sheet(datos, { cellDates: true })
    hoja.columnas.forEach((col, ic) => {
      if (col.tipo === 'texto') return
      for (let ir = 1; ir < datos.length; ir++) {
        const celda = ws[XLSX.utils.encode_cell({ r: ir, c: ic })]
        if (celda && (celda.t === 'n' || celda.t === 'd')) celda.z = FORMATOS[col.tipo]
      }
    })
    ws['!cols'] = hoja.columnas.map((c) => ({ wch: c.ancho ?? ANCHOS[c.tipo] }))
    if (datos.length > 1) ws['!autofilter'] = { ref: ws['!ref'] ?? 'A1' }
    XLSX.utils.book_append_sheet(libro, ws, hoja.nombre.slice(0, 31))
  }
  return { XLSX, libro }
}

/** Genera y descarga el archivo .xlsx. */
export async function descargarExcel(nombreArchivo: string, hojas: readonly HojaExcel[]): Promise<void> {
  const { XLSX, libro } = await construirLibro(hojas)
  XLSX.writeFile(libro, nombreArchivo.endsWith('.xlsx') ? nombreArchivo : `${nombreArchivo}.xlsx`, { compression: true })
}
