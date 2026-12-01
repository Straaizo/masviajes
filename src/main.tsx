import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { rutas } from '@/app/rutas'
import { db } from '@/datos/db'
import { ponerViajeDemoEnCurso, sembrarSiVacia } from '@/datos/semilla'
import '@fontsource-variable/geist'
import '@/estilos/index.css'

const clienteQuery = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
})

const raiz = document.getElementById('root')
if (!raiz) throw new Error('No se encontró #root')

try {
  // Modo local: carga datos de demostración la primera vez
  if (await sembrarSiVacia(db)) await ponerViajeDemoEnCurso(db)
} catch (error) {
  console.error('No se pudo preparar la base local', error)
}

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={clienteQuery}>
      <RouterProvider router={rutas} />
    </QueryClientProvider>
  </StrictMode>,
)
