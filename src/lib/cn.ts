import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// Registra los tamaños de texto propios para que no se confundan con colores (text-hero vs text-white)
const twMerge = extendTailwindMerge({
  extend: { theme: { text: ['hero', 'hero-lg'], shadow: ['tarjeta', 'destacada'] } },
})

export function cn(...clases: ClassValue[]): string {
  return twMerge(clsx(clases))
}
