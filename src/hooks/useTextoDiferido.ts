import { useEffect, useRef, useState } from 'react'

/**
 * Campo de búsqueda atado a la URL sin perder letras: lo escrito vive en estado local y se envía
 * a la URL tras `ms` sin teclear. Si la URL cambia desde fuera ("Limpiar filtros"), el campo se actualiza.
 */
export function useTextoDiferido(valorUrl: string, alConfirmar: (texto: string) => void, ms = 300): [string, (texto: string) => void] {
  const [texto, setTexto] = useState(valorUrl)
  const enviado = useRef(valorUrl)
  const confirmar = useRef(alConfirmar)
  useEffect(() => {
    confirmar.current = alConfirmar
  })

  // Cambio externo de la URL: se refleja en el campo
  useEffect(() => {
    if (valorUrl !== enviado.current) {
      enviado.current = valorUrl
      setTexto(valorUrl)
    }
  }, [valorUrl])

  useEffect(() => {
    if (texto === enviado.current) return
    const espera = setTimeout(() => {
      enviado.current = texto
      confirmar.current(texto)
    }, ms)
    return () => clearTimeout(espera)
  }, [texto, ms])

  return [texto, setTexto]
}
