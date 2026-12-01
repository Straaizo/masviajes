import { X } from 'lucide-react'
import { useId, useRef, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Boton } from './Boton'
import { useDialogo } from './useDialogo'

export interface ModalProps {
  abierto: boolean
  alCerrar: () => void
  titulo: string
  descripcion?: string
  children?: ReactNode
  /** Pie con botones. En confirmaciones pon primero el botón seguro ("Cancelar"): recibe el foco inicial */
  acciones?: ReactNode
  /** 'confirmacion' = 400 px, 'formulario' = 480 px (default) */
  tamano?: 'confirmacion' | 'formulario'
  /** Cerrar al hacer clic en el fondo. Default true; false si hay datos sin guardar */
  cerrarConFondo?: boolean
  className?: string
}

type Forma = 'adaptable' | 'hoja'

const DISTANCIA_CIERRE = 80

function focoPorDefecto(tamano: ModalProps['tamano']) {
  return (dialogo: HTMLDialogElement) =>
    dialogo.querySelector<HTMLElement>('[data-autofocus]') ??
    (tamano === 'confirmacion'
      ? dialogo.querySelector<HTMLElement>('[data-pie] button:not([disabled]), [data-pie] a')
      : dialogo.querySelector<HTMLElement>(
          '[data-cuerpo] input:not([type=hidden]):not([disabled]), [data-cuerpo] textarea, [data-cuerpo] select, [data-cuerpo] [role=combobox]',
        ))
}

function DialogoBase({
  forma,
  abierto,
  alCerrar,
  titulo,
  descripcion,
  children,
  acciones,
  tamano = 'formulario',
  cerrarConFondo = true,
  className,
}: ModalProps & { forma: Forma }) {
  const id = useId()
  const { ref, propsDialogo } = useDialogo({ abierto, alCerrar, focoInicial: focoPorDefecto(tamano) })
  const arrastre = useRef<{ inicio: number; delta: number } | null>(null)

  function alPresionarAsa(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    arrastre.current = { inicio: e.clientY, delta: 0 }
  }
  function alMoverAsa(e: PointerEvent<HTMLDivElement>) {
    if (!arrastre.current || !ref.current) return
    const delta = Math.max(0, e.clientY - arrastre.current.inicio)
    arrastre.current.delta = delta
    ref.current.style.transform = `translateY(${delta}px)`
  }
  function alSoltarAsa() {
    const delta = arrastre.current?.delta ?? 0
    arrastre.current = null
    if (ref.current) ref.current.style.transform = ''
    if (delta > DISTANCIA_CIERRE) alCerrar()
  }

  const hoja = 'inset-x-0 top-auto bottom-0 w-full max-w-none rounded-t-hoja max-h-[90dvh]'
  const centrado = cn(
    'sm:inset-0 sm:m-auto sm:h-fit sm:w-[calc(100%-32px)] sm:rounded-tarjeta sm:max-h-[85dvh]',
    tamano === 'confirmacion' ? 'sm:max-w-[400px]' : 'sm:max-w-[480px]',
  )

  return (
    <dialog
      {...propsDialogo}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={descripcion ? `${id}-desc` : undefined}
      onClick={(e) => {
        if (cerrarConFondo && e.target === e.currentTarget) alCerrar()
      }}
      className={cn(
        'fixed m-0 flex-col overflow-hidden bg-superficie p-0 text-texto shadow-xl open:flex',
        hoja,
        forma === 'adaptable' ? centrado : 'sm:mx-auto sm:max-w-[640px]',
        className,
      )}
    >
      {abierto && (
        <>
          <div
            aria-hidden="true"
            onPointerDown={alPresionarAsa}
            onPointerMove={alMoverAsa}
            onPointerUp={alSoltarAsa}
            onPointerCancel={alSoltarAsa}
            className={cn('flex shrink-0 touch-none justify-center pb-1 pt-3', forma === 'adaptable' && 'sm:hidden')}
          >
            <span className="h-1 w-9 rounded-full bg-borde-input" />
          </div>
          <header className={cn('flex shrink-0 items-start gap-3 px-5 pt-2', forma === 'adaptable' && 'sm:px-6 sm:pt-6')}>
            <div className="min-w-0 flex-1 pt-2">
              <h2 id={`${id}-titulo`} className="text-lg font-bold">
                {titulo}
              </h2>
              {descripcion && (
                <p id={`${id}-desc`} className="mt-1 text-sm text-texto-2">
                  {descripcion}
                </p>
              )}
            </div>
            <Boton
              soloIcono
              variante="fantasma"
              aria-label="Cerrar"
              className="-mr-2 text-texto-2"
              icono={<X aria-hidden="true" size={20} strokeWidth={2} />}
              onClick={alCerrar}
            />
          </header>
          <div data-cuerpo className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-4', forma === 'adaptable' && 'sm:px-6')}>
            {children}
          </div>
          {acciones && (
            <footer
              data-pie
              className={cn(
                'flex shrink-0 flex-col-reverse gap-3 border-t border-borde px-5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3',
                'min-[400px]:grid min-[400px]:auto-cols-fr min-[400px]:grid-flow-col',
                forma === 'adaptable' && 'sm:flex sm:flex-row sm:justify-end sm:border-t-0 sm:px-6 sm:pb-6',
              )}
            >
              {acciones}
            </footer>
          )}
        </>
      )}
    </dialog>
  )
}

/** Diálogo modal: hoja inferior bajo sm, centrado desde sm. Esc, foco atrapado y foco restaurado al cerrar. */
export function Modal(props: ModalProps) {
  return <DialogoBase forma="adaptable" {...props} />
}

/** Mismas props que Modal, pero siempre como hoja inferior (filtros, selector de opciones en móvil). */
export function HojaInferior(props: ModalProps) {
  return <DialogoBase forma="hoja" {...props} />
}
