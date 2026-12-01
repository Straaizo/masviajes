import { useEffect, useState } from 'react'

/** Fecha actual que se refresca cada `intervaloMs` (para cronómetros; el valor real sale de inicio_at). */
export function useAhora(intervaloMs = 1000, activo = true): Date {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    if (!activo) return
    // Refresco inmediato al (re)activarse, fuera del render del efecto
    const inicial = window.setTimeout(() => setAhora(new Date()), 0)
    const id = window.setInterval(() => setAhora(new Date()), intervaloMs)
    const alVolver = () => document.visibilityState === 'visible' && setAhora(new Date())
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.clearTimeout(inicial)
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [intervaloMs, activo])
  return ahora
}
