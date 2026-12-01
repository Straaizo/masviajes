import { Download } from 'lucide-react'
import { useState } from 'react'
import { Boton, notificar } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import { descargarExcel, type HojaExcel } from '@/lib/excel'

export interface BotonExportarProps {
  /** Nombre del archivo, con o sin ".xlsx" */
  nombreArchivo: string
  /** Se llama al presionar (los datos se arman recién al exportar) */
  hojas: () => HojaExcel[]
  deshabilitado?: boolean
  /** Bajo md se muestra solo el icono (spec 1.7). Default true */
  compactoEnMovil?: boolean
  className?: string
}

/** "Exportar Excel": genera el .xlsx con SheetJS (carga diferida) y notifica el resultado. */
export function BotonExportar({ nombreArchivo, hojas, deshabilitado, compactoEnMovil = true, className }: BotonExportarProps) {
  const [generando, setGenerando] = useState(false)

  async function exportar() {
    setGenerando(true)
    try {
      await descargarExcel(nombreArchivo, hojas())
      notificar({ texto: 'Archivo descargado' })
    } catch (error) {
      console.error('No se pudo generar el Excel', error)
      notificar({ texto: 'No pudimos generar el archivo. Intenta de nuevo.' })
    } finally {
      setGenerando(false)
    }
  }

  return (
    <Boton
      variante="secundario"
      tamano="normal"
      aria-label={compactoEnMovil ? 'Exportar Excel' : undefined}
      icono={<Download aria-hidden="true" size={18} strokeWidth={2} />}
      cargando={generando}
      disabled={deshabilitado}
      onClick={exportar}
      className={cn(compactoEnMovil && 'max-md:w-tactil max-md:px-0 max-md:[&>span]:sr-only', className)}
    >
      <span>{generando ? 'Generando archivo…' : 'Exportar Excel'}</span>
    </Boton>
  )
}
