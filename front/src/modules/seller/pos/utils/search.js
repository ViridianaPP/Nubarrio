const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/**
 * Busca en la lista local por nombre (todas las palabras) o código. Los que empiezan con el
 * término o coinciden exacto con el código van primero.
 */
export function searchProducts(products, term, limit = 8) {
  const query = normalize(term)
  if (!query) return []
  const words = query.split(/\s+/)
  return products
    .map((product) => {
      const name = normalize(product.name)
      const code = normalize(product.barcode)
      const byCode = code && code.includes(query)
      const byName = words.every((word) => name.includes(word))
      if (!byCode && !byName) return null
      const score = (code === query ? 0 : 10) + (name.startsWith(query) ? 0 : 1) + (byName ? 0 : 2)
      return { product, score }
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score || a.product.name.localeCompare(b.product.name, 'es-MX'))
    .slice(0, limit)
    .map(({ product }) => product)
}

/** Producto con ese código exacto (sin distinguir mayúsculas). */
export function findByCode(products, code) {
  const value = normalize(code)
  return value ? products.find((product) => normalize(product.barcode) === value) ?? null : null
}
