import { Car } from 'lucide-react'
import { ChipPatente, EstadoVacio, Tarjeta } from '@/componentes/ui'
import { cn } from '@/lib/cn'
import type { Vehiculo } from '@/tipos/modelo'

export interface TarjetaVehiculoDiaProps {
  /** undefined = cargando · null = sin vehículo */
  vehiculo: Vehiculo | null | undefined
  /** "Vehículo de hoy" (Hoy) o "Vehículo habitual" (Perfil) */
  titulo?: string
  className?: string
}

/** Tarjeta tinta compacta con el vehículo (patente y modelo). */
export function TarjetaVehiculoDia({ vehiculo, titulo = 'Vehículo de hoy', className }: TarjetaVehiculoDiaProps) {
  if (vehiculo === undefined) {
    return <div aria-hidden="true" className={cn('h-[88px] rounded-tarjeta bg-segmento motion-safe:animate-pulse', className)} />
  }
  if (vehiculo === null) {
    return (
      <Tarjeta className={className}>
        <EstadoVacio
          compacta
          icono={Car}
          titulo="Sin vehículo asignado hoy"
          descripcion="Pídele uno a despacho. Igual puedes registrar viajes."
        />
      </Tarjeta>
    )
  }
  return (
    <Tarjeta variante="tinta" className={cn('flex items-center justify-between gap-3 px-5 py-4', className)}>
      <div className="min-w-0">
        <p className="text-sm text-sobre-oscuro">{titulo}</p>
        <p className="truncate font-titulo text-lg font-bold">
          {vehiculo.marca} {vehiculo.modelo}
          {vehiculo.anio && <span className="cifras font-normal text-sobre-oscuro"> {vehiculo.anio}</span>}
        </p>
      </div>
      <ChipPatente patente={vehiculo.patente} className="shrink-0 text-base" />
    </Tarjeta>
  )
}
