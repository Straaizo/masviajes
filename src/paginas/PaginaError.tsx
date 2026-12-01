import { TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { BotonEnlace } from '@/componentes/ui'

export function PaginaError() {
  const error = useRouteError()
  const noEncontrada = isRouteErrorResponse(error) && error.status === 404
  const titulo = noEncontrada ? 'No encontramos esta página' : 'Algo salió mal'
  const descripcion = noEncontrada
    ? 'Puede que el enlace esté incompleto o que la página ya no exista.'
    : 'Ocurrió un error inesperado. Tus registros están guardados en este dispositivo; vuelve al inicio para seguir.'

  useEffect(() => {
    document.title = `${titulo} · +Viajes`
    if (!noEncontrada) console.error(error)
  }, [titulo, noEncontrada, error])

  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-start justify-center gap-4 px-6 py-12">
      <span aria-hidden="true" className="grid size-14 place-items-center rounded-full bg-peligro-suave text-peligro">
        <TriangleAlert size={28} strokeWidth={2} />
      </span>
      <h1 className="text-2xl font-bold">{titulo}</h1>
      <p className="text-texto-2">{descripcion}</p>
      {isRouteErrorResponse(error) && !noEncontrada && (
        <p className="cifras text-sm text-texto-2">
          Código {error.status}
          {error.statusText && ` · ${error.statusText}`}
        </p>
      )}
      <BotonEnlace a="/" className="mt-2">
        Volver al inicio
      </BotonEnlace>
    </main>
  )
}
