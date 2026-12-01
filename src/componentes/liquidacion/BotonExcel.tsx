import { Download } from 'lucide-react'
import { useState } from 'react'
import { Boton, notificar, type VarianteBoton } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { descargarXlsx } from './exportarLiquidacion'

export interface BotonExcelProps {
  nombreArchivo: string
  /** Genera el libro recién al presionar */
  generar: () => Promise<Uint8Array>
  deshabilitado?: boolean
  variante?: Extract<VarianteBoton, 'primario' | 'secundario'>
  /** Bajo md solo el icono (default false) */
  compactoEnMovil?: boolean
  anchoCompleto?: boolean
  /** Texto visible (default "Exportar Excel"); el nombre accesible sigue siendo "Exportar Excel" */
  etiqueta?: string
  className?: string
}

/** "Exportar Excel" con el formato de la planilla (encabezados azul claro, montos "$"#,##0). */
export function BotonExcel({
  nombreArchivo,
  generar,
  deshabilitado,
  variante = 'secundario',
  compactoEnMovil = false,
  anchoCompleto,
  etiqueta = 'Exportar Excel',
  className,
}: BotonExcelProps) {
  const [generando, setGenerando] = useState(false)

  async function exportar() {
    setGenerando(true)
    try {
      descargarXlsx(nombreArchivo, await generar())
      notificar({ texto: 'Excel descargado' })
    } catch (error) {
      console.error('No se pudo generar el Excel', error)
      notificar({ texto: 'No pudimos generar el archivo. Intenta de nuevo.' })
    } finally {
      setGenerando(false)
    }
  }

  return (
    <Boton
      variante={variante}
      tamano="normal"
      aria-label={compactoEnMovil || etiqueta !== 'Exportar Excel' ? 'Exportar Excel' : undefined}
      icono={<Download aria-hidden="true" size={18} strokeWidth={2} />}
      cargando={generando}
      disabled={deshabilitado}
      anchoCompleto={anchoCompleto}
      onClick={() => void exportar()}
      className={cn(compactoEnMovil && 'max-md:w-tactil max-md:px-0 max-md:[&>span]:sr-only', className)}
    >
      <span>{generando ? 'Generando archivo…' : etiqueta}</span>
    </Boton>
  )
}
