import { Camera, CircleCheck, CircleDashed, TriangleAlert } from 'lucide-react'
import { Insignia } from '@/componentes/ui'
import type { CargaCombustible } from '@/tipos/modelo'
import { estadosCarga, NOMBRE_DOC, textoEstadoDoc, type EstadoDoc, type TipoDoc } from './estado'

export function InsigniaDocumento({ tipo, estado, className }: { tipo: TipoDoc; estado: EstadoDoc; className?: string }) {
  const Icono = estado === 'completo' ? CircleCheck : estado === 'sin_foto' ? Camera : estado === 'falta' ? CircleDashed : TriangleAlert
  const texto = textoEstadoDoc(tipo, estado)
  return (
    <Insignia tono={estado === 'completo' ? 'exito' : 'alerta'} icono={<Icono aria-hidden="true" size={16} strokeWidth={2} />} className={className}>
      {estado === 'sin_foto' ? `${NOMBRE_DOC[tipo]}: ${texto.toLowerCase()}` : texto}
    </Insignia>
  )
}

/** Dos insignias en fila: (✓ Comprobante) (! Falta boleta); si ambos están completos, una sola "Documentos completos". */
export function EstadoDocumentos({ carga, className }: { carga: Pick<CargaCombustible, 'comprobante' | 'boleta' | 'monto'>; className?: string }) {
  const e = estadosCarga(carga)
  if (e.comprobante === 'completo' && e.boleta === 'completo')
    return (
      <span className={className ?? 'flex flex-wrap gap-1.5'}>
        <Insignia tono="exito" icono={<CircleCheck aria-hidden="true" size={16} strokeWidth={2} />}>
          Documentos completos
        </Insignia>
      </span>
    )
  return (
    <span className={className ?? 'flex flex-wrap gap-1.5'}>
      <InsigniaDocumento tipo="comprobante" estado={e.comprobante} />
      <InsigniaDocumento tipo="boleta" estado={e.boleta} />
    </span>
  )
}
