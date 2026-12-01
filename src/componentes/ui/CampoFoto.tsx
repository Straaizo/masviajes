import { Camera, LoaderCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { CONSULTA_TACTIL, useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/cn'
import { comprimirImagen, formatearPeso, MAXIMO_BYTES_FOTO } from '@/lib/imagen'
import { Boton } from './Boton'
import { clasesEtiqueta } from './estilos'
import { MensajeCampo, TextoEtiqueta } from './MensajeCampo'

export interface CampoFotoProps {
  /** "Foto de la boleta" */
  etiqueta: string
  /** File local o URL ya subida */
  valor: File | string | null
  alCambiar: (archivo: File | null) => void
  opcional?: boolean
  error?: string
  /** "Que se lean el total y la fecha" */
  ayuda?: string
  /** 'bloque' (zona completa) o 'boton' (icono 44×44 para usar como adorno de CampoTexto) */
  variante?: 'bloque' | 'boton'
  /** Comprimir a 1600 px / JPEG 0,8 antes de entregar el archivo (default true) */
  comprimir?: boolean
  deshabilitado?: boolean
  /** Avisa cuando empieza (true) y termina (false) la compresión: úsalo para deshabilitar el envío */
  alProcesar?: (procesando: boolean) => void
  className?: string
}

const ERROR_LECTURA = 'No pudimos leer la imagen. Intenta de nuevo.'
const ERROR_PESO = 'La foto pesa más de 10 MB.'

/** Vista previa: crea la URL temporal del File y la revoca al cambiar o desmontar. */
function Miniatura({ valor, alt, className }: { valor: File | string; alt: string; className?: string }) {
  const img = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!img.current) return
    if (typeof valor === 'string') {
      img.current.src = valor
      return
    }
    const url = URL.createObjectURL(valor)
    img.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [valor])
  return <img ref={img} alt={alt} className={cn('object-cover', className)} />
}

export function CampoFoto({
  etiqueta,
  valor,
  alCambiar,
  opcional,
  error,
  ayuda,
  variante = 'bloque',
  comprimir = true,
  deshabilitado,
  alProcesar,
  className,
}: CampoFotoProps) {
  const id = useId()
  const entrada = useRef<HTMLInputElement>(null)
  const tactil = useMediaQuery(CONSULTA_TACTIL)
  const [errorInterno, setErrorInterno] = useState<string>()
  const [procesando, setProcesando] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const errorVisible = error ?? errorInterno
  const etiquetaMin = etiqueta.charAt(0).toLowerCase() + etiqueta.slice(1)

  async function procesar(archivo: File | undefined) {
    if (!archivo) return
    if (!archivo.type.startsWith('image/')) return setErrorInterno(ERROR_LECTURA)
    if (archivo.size > MAXIMO_BYTES_FOTO) return setErrorInterno(ERROR_PESO)
    setErrorInterno(undefined)
    if (!comprimir) return alCambiar(archivo)
    setProcesando(true)
    alProcesar?.(true)
    try {
      alCambiar(await comprimirImagen(archivo))
    } catch {
      setErrorInterno(ERROR_LECTURA)
    } finally {
      setProcesando(false)
      alProcesar?.(false)
    }
  }

  function abrirSelector() {
    entrada.current?.click()
  }

  function alSoltar(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setArrastrando(false)
    void procesar(e.dataTransfer.files[0])
  }

  const input = (
    <input
      ref={entrada}
      type="file"
      accept="image/*"
      capture={tactil ? 'environment' : undefined}
      tabIndex={-1}
      aria-hidden="true"
      className="sr-only"
      disabled={deshabilitado}
      onChange={(e) => {
        void procesar(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  if (variante === 'boton') {
    return (
      <>
        {input}
        <Boton
          soloIcono
          variante="fantasma"
          aria-label={valor ? `Cambiar ${etiquetaMin}` : etiqueta}
          disabled={deshabilitado}
          cargando={procesando}
          onClick={abrirSelector}
          className={className}
          icono={
            valor ? (
              <Miniatura valor={valor} alt="" className="size-8 rounded-lg" />
            ) : (
              <Camera aria-hidden="true" size={20} strokeWidth={2} />
            )
          }
        />
        <span role="alert" className="sr-only">
          {errorInterno ?? ''}
        </span>
      </>
    )
  }

  const textoAccion = tactil ? 'Tomar foto' : 'Subir foto o arrastrar aquí'
  const describedBy = errorVisible || ayuda ? `${id}-desc` : undefined

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={`${id}-et`} className={clasesEtiqueta}>
        <TextoEtiqueta etiqueta={etiqueta} opcional={opcional} />
      </span>
      {input}
      {valor ? (
        <div
          className={cn(
            'flex items-center gap-3 rounded-input border bg-superficie p-2',
            errorVisible ? 'border-2 border-peligro' : 'border-borde-input',
          )}
        >
          <Miniatura
            valor={valor}
            alt={`Vista previa de ${etiquetaMin}`}
            className="size-16 shrink-0 rounded-input bg-segmento"
          />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-semibold">{typeof valor === 'string' ? 'Foto guardada' : valor.name}</p>
            {typeof valor !== 'string' && <p className="cifras text-texto-2">{formatearPeso(valor.size)}</p>}
          </div>
          <div className="flex shrink-0 gap-1">
            <Boton
              variante="fantasma"
              tamano="normal"
              aria-label={`Cambiar ${etiquetaMin}`}
              aria-describedby={describedBy}
              disabled={deshabilitado}
              cargando={procesando}
              onClick={abrirSelector}
            >
              Cambiar
            </Boton>
            <Boton
              variante="fantasma"
              tamano="normal"
              className="text-peligro hover:bg-peligro-suave"
              aria-label={`Quitar ${etiquetaMin}`}
              disabled={deshabilitado || procesando}
              onClick={() => {
                setErrorInterno(undefined)
                alCambiar(null)
              }}
            >
              Quitar
            </Boton>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setArrastrando(true)
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={alSoltar}
        >
          <button
            type="button"
            aria-labelledby={`${id}-et ${id}-accion`}
            aria-describedby={describedBy}
            aria-busy={procesando || undefined}
            disabled={deshabilitado || procesando}
            onClick={abrirSelector}
            className={cn(
              'flex min-h-24 w-full flex-col items-center justify-center gap-1.5 rounded-input border-2 border-dashed px-4 text-sm font-semibold transition-colors',
              'hover:bg-fondo disabled:cursor-not-allowed disabled:opacity-50',
              errorVisible ? 'border-peligro text-peligro' : 'border-borde-input text-primario',
              arrastrando && 'border-primario bg-primario-suave',
            )}
          >
            {procesando ? (
              <LoaderCircle aria-hidden="true" size={24} strokeWidth={2} className="motion-safe:animate-spin" />
            ) : (
              <Camera aria-hidden="true" size={24} strokeWidth={2} />
            )}
            <span id={`${id}-accion`}>{procesando ? 'Procesando foto…' : textoAccion}</span>
          </button>
        </div>
      )}
      <MensajeCampo id={`${id}-desc`} error={errorVisible} ayuda={ayuda} />
    </div>
  )
}
