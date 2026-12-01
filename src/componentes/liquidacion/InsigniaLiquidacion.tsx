import { Lock } from 'lucide-react'
import { Insignia } from '@/componentes/ui'
import type { EstadoLiquidacion } from '@/tipos/modelo'

/** "Borrador" (neutro, PencilLine) o "Cerrada" (éxito, Lock). */
export function InsigniaLiquidacion({ estado }: { estado: EstadoLiquidacion }) {
  return estado === 'cerrada' ? (
    <Insignia tono="exito" icono={<Lock aria-hidden="true" size={16} strokeWidth={2} />}>
      Cerrada
    </Insignia>
  ) : (
    <Insignia tono="neutro">
      Abierta
    </Insignia>
  )
}
