import { ImageOff, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Boton, Insignia, Modal } from '@/componentes/ui'
import { diasHasta, fechaMedia, textoVencimiento } from '@/lib/periodo'
import { useFotoLocal } from '@/hooks/useFotoLocal'

/**
 * Icono + "25 %" en tono neutro (spec 3.11: subir no es "malo"). El contexto ("Comparado con la
 * semana anterior") va una sola vez sobre la grilla; aquí solo queda para lectores de pantalla.
 */
export function Variacion({ valor, comparado }: { valor: number | null; comparado: string }) {
  if (valor === null) return <span className="whitespace-nowrap">Sin datos previos</span>
  const Icono = valor > 0 ? TrendingUp : valor < 0 ? TrendingDown : Minus
  const texto = valor > 0 ? `Subió ${valor} %` : valor < 0 ? `Bajó ${-valor} %` : 'Sin cambio'
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <Icono aria-hidden="true" size={16} strokeWidth={2} />
      <span className="sr-only">
        {texto} respecto a {comparado}
      </span>
      <span aria-hidden="true" className="tabular-nums">
        {`${Math.abs(valor)}\u00a0%`}
      </span>
    </span>
  )
}

/** Insignia de vencimiento de documento según días de aviso. */
export function InsigniaVencimiento({
  fecha,
  ahora,
  diasAviso,
  prefijo,
}: {
  fecha?: string
  ahora: Date
  diasAviso: number
  /** Contexto antes de la fecha cuando no hay alerta ("Licencia hasta") */
  prefijo?: string
}) {
  if (!fecha) return <span className="text-sm text-texto-2">Sin dato</span>
  const dias = diasHasta(fecha, ahora)
  if (dias === null) return <span className="text-sm text-texto-2">Sin dato</span>
  if (dias < 0) return <Insignia tono="peligro">{textoVencimiento(dias)}</Insignia>
  if (dias <= diasAviso) return <Insignia tono="alerta">{textoVencimiento(dias)}</Insignia>
  return (
    <span className="text-sm text-texto-2 tabular-nums">
      {prefijo && `${prefijo} `}
      {fechaMedia(`${fecha.slice(0, 10)}T12:00:00`)}
    </span>
  )
}

/** Botón "Ver boleta" / "Ver foto" que abre la foto local en un Modal. */
export function BotonVerFoto({ fotoId, etiqueta, titulo, sinFoto }: { fotoId: string | null | undefined; etiqueta: string; titulo: string; sinFoto?: ReactNode }) {
  const [abierto, setAbierto] = useState(false)
  const { url, cargando } = useFotoLocal(abierto ? fotoId : null)
  return (
    <>
      <Boton variante="secundario" tamano="normal" onClick={() => setAbierto(true)}>
        {etiqueta}
      </Boton>
      <Modal abierto={abierto} alCerrar={() => setAbierto(false)} titulo={titulo}>
        {cargando ? (
          <div className="h-64 rounded-input bg-segmento motion-safe:animate-pulse" aria-label="Cargando foto" />
        ) : url ? (
          <img src={url} alt={titulo} className="max-h-[60dvh] w-full rounded-input object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-texto-2">
            <ImageOff aria-hidden="true" size={24} strokeWidth={2} />
            {sinFoto ?? 'La foto no está disponible en este equipo.'}
          </div>
        )}
      </Modal>
    </>
  )
}

/** Título de sección H2 con acción opcional a la derecha. */
export function TituloSeccion({ children, accion, id }: { children: ReactNode; accion?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex min-h-tactil items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-bold">
        {children}
      </h2>
      {accion}
    </div>
  )
}
