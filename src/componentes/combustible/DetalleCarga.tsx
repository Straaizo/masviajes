import { CircleCheck, ImageOff, TriangleAlert } from 'lucide-react'
import { ListaDesglose, type FilaDesglose } from '@/componentes/ui'
import type { CargaDetallada } from '@/datos/consultas'
import { useFotoLocal } from '@/hooks/useFotoLocal'
import { cn } from '@/lib/cn'
import { ETIQUETAS_COMBUSTIBLE } from '@/lib/etiquetas'
import { formatearCLP, formatearLitros, formatearPatente } from '@/lib/formato'
import { estadosCarga, fechaTabla, verificacionesCarga } from './estado'
import { InsigniaDocumento } from './EstadoDocumentos'


/** Foto local de un documento (o aviso si no hay). */
export function FotoDocumento({ fotoId, alt, className }: { fotoId: string | null; alt: string; className?: string }) {
  const { url, cargando } = useFotoLocal(fotoId)
  if (!fotoId)
    return (
      <div className={cn('flex flex-col items-center justify-center gap-2 rounded-input border-2 border-dashed border-borde-input p-4 text-center text-sm text-texto-2', className)}>
        <ImageOff aria-hidden="true" size={24} strokeWidth={2} />
        Sin foto
      </div>
    )
  if (cargando) return <div aria-label="Cargando foto" className={cn('rounded-input bg-segmento motion-safe:animate-pulse', className)} />
  return url ? (
    <a href={url} target="_blank" rel="noreferrer" className={cn('block overflow-hidden rounded-input border border-borde bg-fondo', className)}>
      <img src={url} alt={alt} className="h-full w-full object-contain" />
    </a>
  ) : (
    <div className={cn('grid place-items-center rounded-input bg-segmento text-sm text-texto-2', className)}>Foto no disponible</div>
  )
}

/** Los dos documentos lado a lado (foto + datos) y las verificaciones de la carga. */
export function DetalleCarga({ carga }: { carga: CargaDetallada }) {
  const estados = estadosCarga(carga)
  const c = carga.comprobante
  const b = carga.boleta
  const filasComprobante: FilaDesglose[] = c
    ? [
        { etiqueta: 'Monto', valor: formatearCLP(c.monto) },
        { etiqueta: 'Fecha', valor: fechaTabla(c.fecha) },
        { etiqueta: 'N.º de operación', valor: c.numero_operacion || '—' },
      ]
    : []
  const filasBoleta: FilaDesglose[] = b
    ? [
        { etiqueta: 'RUT emisor', valor: b.rut_emisor || '—' },
        { etiqueta: 'Neto', valor: formatearCLP(b.neto) },
        { etiqueta: 'IVA', valor: formatearCLP(b.iva) },
        { etiqueta: 'Total', valor: formatearCLP(b.total), destacado: true },
        { etiqueta: 'Litros', valor: formatearLitros(b.litros) },
        { etiqueta: 'Tipo', valor: ETIQUETAS_COMBUSTIBLE[b.tipo] },
        { etiqueta: 'Patente', valor: b.patente ? formatearPatente(b.patente) : '—' },
        { etiqueta: 'Fecha', valor: fechaTabla(b.fecha) },
      ]
    : []
  const verificaciones = verificacionesCarga(carga)

  return (
    <div className="flex flex-col gap-5">
      <ListaDesglose
        filas={[
          { etiqueta: 'Conductor', valor: carga.conductor?.nombre ?? '—' },
          { etiqueta: 'Vehículo', valor: carga.vehiculo ? formatearPatente(carga.vehiculo.patente) : '—' },
          { etiqueta: 'Estación', valor: carga.estacion || '—' },
          { etiqueta: 'Combustible', valor: `${ETIQUETAS_COMBUSTIBLE[carga.tipo_combustible]}${carga.litros ? ` · ${formatearLitros(carga.litros)}` : ''}` },
          { etiqueta: 'Monto total', valor: formatearCLP(carga.monto), destacado: true, concepto: 'combustible' },
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            { tipo: 'comprobante', titulo: 'Comprobante de pago (voucher o transferencia)', foto: c?.foto_local ?? null, filas: filasComprobante, estado: estados.comprobante },
            { tipo: 'boleta', titulo: 'Boleta', foto: b?.foto_local ?? null, filas: filasBoleta, estado: estados.boleta },
          ] as const
        ).map((d) => (
          <section key={d.tipo} aria-label={d.titulo} className="flex min-w-0 flex-col gap-3 rounded-tarjeta border border-borde p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{d.titulo}</h3>
              <InsigniaDocumento tipo={d.tipo} estado={d.estado} />
            </div>
            {d.filas.length > 0 ? (
              <>
                <FotoDocumento fotoId={d.foto} alt={`Foto de ${d.titulo.toLowerCase()}`} className="h-44" />
                <ListaDesglose filas={d.filas} />
              </>
            ) : (
              <p className="text-sm text-texto-2">El conductor aún no sube este documento.</p>
            )}
          </section>
        ))}
      </div>
      {verificaciones.length > 0 && (
        <ul aria-label="Verificaciones" className="flex flex-col gap-2">
          {verificaciones.map((v) => (
            <li key={v.texto} className={cn('flex items-center gap-2 text-sm font-medium', v.ok ? 'text-exito' : 'text-alerta')}>
              {v.ok ? (
                <CircleCheck aria-hidden="true" size={18} strokeWidth={2} />
              ) : (
                <TriangleAlert aria-hidden="true" size={18} strokeWidth={2} />
              )}
              {v.texto}
              <span className="sr-only">{v.ok ? ': correcto' : ': revisar'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
