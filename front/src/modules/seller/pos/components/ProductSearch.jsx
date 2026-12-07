import { ScanBarcode, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { IconButton } from '../../../../shared/components'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency } from '../../../../shared/utils/format'
import { ProductThumb } from '../../components/ProductThumb'
import { findByCode, searchProducts } from '../utils/search'
import { StockHint } from './StockHint'

/**
 * Buscador con autocompletado sobre la copia local. Enter agrega el código exacto (sirve con
 * lectores de código de barras tipo teclado), la opción resaltada o el único resultado.
 * Las flechas mueven la selección y Esc limpia.
 */
export function ProductSearch({ inputRef, products, stockOf, onAdd, onNotFound, onScan }) {
  const listId = useId()
  const [term, setTerm] = useState('')
  const [active, setActive] = useState(0)
  const results = searchProducts(products, term)
  const open = term.trim().length > 0

  const choose = (product) => {
    onAdd(product)
    setTerm('')
    setActive(0)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' && results.length) {
      event.preventDefault()
      setActive((index) => (index + 1) % results.length)
    } else if (event.key === 'ArrowUp' && results.length) {
      event.preventDefault()
      setActive((index) => (index - 1 + results.length) % results.length)
    } else if (event.key === 'Escape') {
      setTerm('')
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const value = term.trim()
      if (!value) return
      const exact = findByCode(products, value)
      if (exact) choose(exact)
      else if (results[active]) choose(results[active])
      else {
        onNotFound(value)
        setTerm('')
      }
    }
  }

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        Buscar producto por nombre o código
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-stone-400" aria-hidden="true" />
          <input
            ref={inputRef}
            id={`${listId}-input`}
            type="search"
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && results[active] ? `${listId}-${results[active].id}` : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Nombre o código del producto"
            value={term}
            onChange={(event) => {
              setTerm(event.target.value)
              setActive(0)
            }}
            onKeyDown={handleKeyDown}
            className="block min-h-14 w-full rounded-2xl border border-stone-300 bg-white pr-4 pl-12 text-lg text-stone-900 shadow-xs placeholder:text-stone-400 hover:border-stone-400 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/20 focus:outline-none"
          />
        </div>
        <IconButton
          icon={ScanBarcode}
          label="Escanear productos"
          variant="primary"
          onClick={onScan}
          className="size-14 rounded-2xl [&_svg]:size-6"
        />
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className="absolute inset-x-0 top-full z-20 mt-2 max-h-[22rem] overflow-y-auto rounded-2xl bg-white p-1.5 shadow-pop ring-1 ring-stone-900/10"
        >
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-stone-600">
              Sin resultados para «{term.trim()}». Presiona Enter si es un código.
            </li>
          ) : (
            results.map((product, index) => (
              <li
                key={product.id}
                id={`${listId}-${product.id}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(product)}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2',
                  index === active ? 'bg-brand-50' : 'hover:bg-cream',
                )}
              >
                <ProductThumb product={product} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-stone-900">{product.name}</span>
                  <span className="flex flex-wrap gap-x-2 text-xs text-stone-500">
                    {product.barcode && <span className="font-mono">{product.barcode}</span>}
                    <StockHint stock={stockOf(product)} />
                  </span>
                </span>
                <span className="font-black text-stone-900 tabular-nums">{formatCurrency(product.price)}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
