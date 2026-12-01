/*
 * SheetJS Community no escribe estilos de celda. Este módulo toma el .xlsx generado y le agrega
 * (editando styles.xml y las hojas dentro del zip) los estilos de la planilla del cliente:
 * encabezados azul claro, totales en negrita, bordes y la fila "Pendiente" destacada.
 */

export type EstiloCelda = 'encabezado' | 'titulo' | 'total' | 'borde' | 'destacado'

export interface EstilosHoja {
  /** Referencia "A1" → estilo */
  celdas: Record<string, EstiloCelda>
  /** Congela la fila de encabezados */
  congelarEncabezado?: boolean
}

type ModuloXlsx = typeof import('xlsx')

interface EntradaZip {
  content: Uint8Array | number[]
}

interface ContenedorZip {
  FullPaths: string[]
  FileIndex: EntradaZip[]
}

const AZUL_CLARO = 'FFDDEBF7'
const GRIS_CLARO = 'FFF2F4F7'
const TINTA = 'FF0F172A'
const BORDE = 'FFB4C6E7'

// Índices que se agregan a fonts / fills / borders (SheetJS escribe 1 fuente, 2 rellenos y 1 borde)
const FUENTE_NEGRITA = 1
const FUENTE_BLANCA = 2
const RELLENO_AZUL = 2
const RELLENO_GRIS = 3
const RELLENO_TINTA = 4
const BORDE_FINO = 1

const DEFINICION: Record<EstiloCelda, { fuente: number; relleno: number; borde: number; centrado?: boolean }> = {
  encabezado: { fuente: FUENTE_NEGRITA, relleno: RELLENO_AZUL, borde: BORDE_FINO, centrado: true },
  titulo: { fuente: FUENTE_NEGRITA, relleno: RELLENO_AZUL, borde: BORDE_FINO },
  total: { fuente: FUENTE_NEGRITA, relleno: RELLENO_GRIS, borde: BORDE_FINO },
  borde: { fuente: 0, relleno: 0, borde: BORDE_FINO },
  destacado: { fuente: FUENTE_BLANCA, relleno: RELLENO_TINTA, borde: BORDE_FINO },
}

const texto = (bytes: Uint8Array | number[]) => new TextDecoder().decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes))
const bytes = (t: string) => new TextEncoder().encode(t)

function buscar(zip: ContenedorZip, sufijo: string): EntradaZip | undefined {
  const i = zip.FullPaths.findIndex((p) => p.endsWith(sufijo))
  return i >= 0 ? zip.FileIndex[i] : undefined
}

function agregarEstilos(xml: string): { xml: string; xfs: string[] } {
  const fuentesExtra =
    '<font><b/><sz val="12"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>' +
    '<font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font>'
  const relleno = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/><bgColor indexed="64"/></patternFill></fill>`
  const borde = `<border><left style="thin"><color rgb="${BORDE}"/></left><right style="thin"><color rgb="${BORDE}"/></right><top style="thin"><color rgb="${BORDE}"/></top><bottom style="thin"><color rgb="${BORDE}"/></bottom><diagonal/></border>`

  let salida = xml
    .replace(/<fonts count="1">([\s\S]*?)<\/fonts>/, (_, f: string) => `<fonts count="3">${f}${fuentesExtra}</fonts>`)
    .replace(
      /<fills count="2">([\s\S]*?)<\/fills>/,
      (_, f: string) => `<fills count="5">${f}${relleno(AZUL_CLARO)}${relleno(GRIS_CLARO)}${relleno(TINTA)}</fills>`,
    )
    .replace(/<borders count="1">([\s\S]*?)<\/borders>/, (_, b: string) => `<borders count="2">${b}${borde}</borders>`)

  const xfs: string[] = []
  const bloque = /<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/.exec(salida)
  if (bloque?.[1]) for (const m of bloque[1].matchAll(/<xf [^>]*?\/>/g)) xfs.push(m[0])
  if (xfs.length === 0) xfs.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>')
  if (!bloque) {
    salida = salida.replace('</cellStyleXfs>', `</cellStyleXfs><cellXfs count="1">${xfs[0]}</cellXfs>`)
  }
  return { xml: salida, xfs }
}

/**
 * Aplica los estilos y devuelve el .xlsx resultante. Si algo falla devuelve el libro original sin estilos
 * (el contenido es lo importante).
 */
export function aplicarEstilos(XLSX: ModuloXlsx, original: Uint8Array, hojas: readonly (EstilosHoja | undefined)[]): Uint8Array {
  try {
    const zip = XLSX.CFB.read(original, { type: 'array' }) as ContenedorZip
    const entradaEstilos = buscar(zip, 'xl/styles.xml')
    if (!entradaEstilos) return original
    const { xml, xfs } = agregarEstilos(texto(entradaEstilos.content))
    const base = xfs.length
    const nuevos: string[] = []
    const memo = new Map<string, number>()

    function indiceEstilo(previo: number, estilo: EstiloCelda): number {
      const clave = `${previo}|${estilo}`
      const guardado = memo.get(clave)
      if (guardado !== undefined) return guardado
      const numFmt = /numFmtId="(\d+)"/.exec(xfs[previo] ?? '')?.[1] ?? '0'
      const d = DEFINICION[estilo]
      const alineacion = d.centrado ? '<alignment horizontal="center" vertical="center" wrapText="1"/>' : '<alignment vertical="center"/>'
      nuevos.push(
        `<xf numFmtId="${numFmt}" fontId="${d.fuente}" fillId="${d.relleno}" borderId="${d.borde}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${alineacion}</xf>`,
      )
      const indice = base + nuevos.length - 1
      memo.set(clave, indice)
      return indice
    }

    hojas.forEach((hoja, i) => {
      if (!hoja) return
      const entrada = buscar(zip, `xl/worksheets/sheet${i + 1}.xml`)
      if (!entrada) return
      let hojaXml = texto(entrada.content).replace(/<c r="([A-Z]+\d+)"( s="(\d+)")?/g, (completo, ref: string, _s, s?: string) => {
        const estilo = hoja.celdas[ref]
        if (!estilo) return completo
        return `<c r="${ref}" s="${indiceEstilo(Number(s ?? 0), estilo)}"`
      })
      if (hoja.congelarEncabezado)
        hojaXml = hojaXml.replace(
          /<sheetView workbookViewId="0"\/>/,
          '<sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView>',
        )
      entrada.content = bytes(hojaXml)
    })

    const conXfs = xml.replace(/<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/, (_, actuales: string) => {
      return `<cellXfs count="${base + nuevos.length}">${actuales}${nuevos.join('')}</cellXfs>`
    })
    entradaEstilos.content = bytes(conXfs)
    const salida = XLSX.CFB.write(zip, { type: 'array', fileType: 'zip', compression: true }) as ArrayBuffer | number[] | Uint8Array
    return salida instanceof Uint8Array ? salida : new Uint8Array(salida)
  } catch (error) {
    console.error('No se pudieron aplicar los estilos del Excel', error)
    return original
  }
}
