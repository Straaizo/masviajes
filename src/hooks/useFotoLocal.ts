import { useEffect, useState } from 'react'
import { obtenerFoto } from '@/datos/consultas'

/** URL temporal de una foto guardada en Dexie (se libera al desmontar). */
export function useFotoLocal(id: string | null | undefined): { url: string | null; cargando: boolean } {
  const [estado, setEstado] = useState<{ id: string | null; url: string | null }>({ id: null, url: null })
  useEffect(() => {
    if (!id) return
    let vigente = true
    let url: string | null = null
    obtenerFoto(id)
      .then((blob) => {
        if (!vigente) return
        url = blob ? URL.createObjectURL(blob) : null
        setEstado({ id, url })
      })
      .catch((error: unknown) => {
        console.error('No se pudo leer la foto local', error)
        if (vigente) setEstado({ id, url: null })
      })
    return () => {
      vigente = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  if (!id) return { url: null, cargando: false }
  return { url: estado.id === id ? estado.url : null, cargando: estado.id !== id }
}
