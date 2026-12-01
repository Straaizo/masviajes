import { Construction } from 'lucide-react'
import { useEffect } from 'react'
import { BotonEnlace } from '@/componentes/ui'

/**
 * Pantalla provisoria (también se usa como 404 en rutas.tsx).
 * `fase` se mantiene por compatibilidad con las rutas existentes, pero no se muestra al cliente.
 */
export function EnConstruccion({ titulo }: { titulo: string; fase?: number }) {
  useEffect(() => {
    document.title = `${titulo} · +Viajes`
  }, [titulo])

  return (
    <section className="mx-auto flex min-h-[60dvh] max-w-[480px] flex-col items-start justify-center gap-4 py-12 max-sm:px-6">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-peligro-suave text-peligro">
        <Construction size={28} strokeWidth={2} />
      </span>
      <h1 className="text-2xl font-bold">{titulo}</h1>
      <p className="text-texto-2">
        Esta pantalla aún no está disponible. Vuelve al inicio para seguir registrando tus viajes.
      </p>
      <BotonEnlace a="/" className="mt-2">
        Volver al inicio
      </BotonEnlace>
    </section>
  )
}
