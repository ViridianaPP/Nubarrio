/**
 * Genera los íconos PNG de la PWA a partir de los SVG de pwa-assets/.
 * Uso: npm run icons
 */
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = (name) => resolve(root, 'pwa-assets', name)
const output = (name) => resolve(root, 'public', 'icons', name)

const ICONS = [
  { from: 'logo.svg', to: 'pwa-64x64.png', size: 64 },
  { from: 'logo.svg', to: 'pwa-192x192.png', size: 192 },
  { from: 'logo.svg', to: 'pwa-512x512.png', size: 512 },
  { from: 'logo-maskable.svg', to: 'maskable-icon-512x512.png', size: 512 },
  { from: 'logo-maskable.svg', to: 'apple-touch-icon-180x180.png', size: 180 },
]

await mkdir(resolve(root, 'public', 'icons'), { recursive: true })

for (const icon of ICONS) {
  await sharp(source(icon.from), { density: 72 * (icon.size / 64) * 2 })
    .resize(icon.size, icon.size)
    .png({ compressionLevel: 9 })
    .toFile(output(icon.to))
  console.log(`✓ public/icons/${icon.to}`)
}
