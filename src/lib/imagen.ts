/** Tamaño máximo aceptado antes de comprimir. */
export const MAXIMO_BYTES_FOTO = 10 * 1024 * 1024

/**
 * Reduce la foto a máx. `ladoMaximo` px en su lado mayor y la recodifica como JPEG (calidad 0,8).
 * Si el navegador no soporta createImageBitmap/canvas devuelve el archivo original.
 * Lanza error si la imagen no se puede leer.
 */
export async function comprimirImagen(archivo: File, ladoMaximo = 1600, calidad = 0.8): Promise<File> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return archivo
  const bitmap = await createImageBitmap(archivo)
  try {
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height))
    const ancho = Math.round(bitmap.width * escala)
    const alto = Math.round(bitmap.height * escala)
    const canvas = document.createElement('canvas')
    canvas.width = ancho
    canvas.height = alto
    const contexto = canvas.getContext('2d')
    if (!contexto) return archivo
    contexto.drawImage(bitmap, 0, 0, ancho, alto)
    const blob = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, 'image/jpeg', calidad))
    if (!blob) return archivo
    const nombre = archivo.name.replace(/\.[^.]+$/, '') || 'foto'
    return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg', lastModified: archivo.lastModified })
  } finally {
    bitmap.close()
  }
}

/** 2_400_000 → "2,3 MB" ; 85_000 → "83 KB" */
export function formatearPeso(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
