import { ApiError } from './ApiError'
import { http } from './client'

export const IMAGE_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp'])
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/**
 * Valida una imagen antes de subirla (mismas reglas que el back).
 * Devuelve un mensaje de error o null.
 */
export function validateImageFile(file) {
  if (!file) return 'Selecciona una imagen'
  if (!IMAGE_TYPES.includes(file.type)) return 'La imagen debe ser JPG, PNG o WebP'
  if (file.size > MAX_IMAGE_BYTES) return 'La imagen no debe pesar más de 5 MB'
  return null
}

/**
 * POST /api/files (multipart `file`) -> { url, filename }.
 * `url` es relativa (`/api/public/files/...`) y se guarda tal cual en la entidad.
 */
export async function uploadImage(file, { signal, onProgress } = {}) {
  const invalid = validateImageFile(file)
  if (invalid) throw new ApiError({ message: invalid, status: 400 })
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post('/files', form, {
    signal,
    timeout: 60000,
    // Con este encabezado axios no convierte el FormData a JSON; el navegador agrega el boundary.
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: onProgress
      ? (event) => event.total && onProgress(Math.round((event.loaded / event.total) * 100))
      : undefined,
  })
  return data
}

/**
 * Convierte la url guardada por el back en una que el navegador pueda cargar.
 * Si la API vive en otro origen (VITE_API_URL absoluta), antepone ese origen.
 */
export function fileUrl(url) {
  if (!url) return null
  if (/^(https?:|blob:|data:)/.test(url)) return url
  const base = import.meta.env.VITE_API_URL
  if (base && /^https?:/.test(base)) return new URL(url, base).toString()
  return url
}
