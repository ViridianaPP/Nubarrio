import { ArrowLeft, Barcode, ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  ImageUpload,
  Input,
  LoadingScreen,
  PageHeader,
  Scanner,
  Select,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useForm } from '../../../shared/hooks/useForm'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { rules } from '../../../shared/utils/validators'
import { StoreGate } from '../components/StoreGate'
import { TextArea } from '../components/TextArea'
import { ToggleField } from '../components/ToggleField'
import { useSeller } from '../hooks/sellerContext'
import { cacheProduct, getCachedProduct, loadCategories } from '../services/productCache'
import { BARCODE_PATTERN, validateBarcode } from '../services/productLookup'
import { createProduct, getProduct, updateProduct } from '../services/productService'

const NO_PARAMS = {}
const MONEY_REGEX = /^\d{1,10}(\.\d{1,2})?$/
const INTEGER_REGEX = /^\d{1,9}$/

const SCHEMA = {
  barcode: [(value) => (!value || BARCODE_PATTERN.test(value.trim()) ? null : validateBarcode(value.trim()))],
  name: [
    rules.required('El nombre del producto es obligatorio'),
    rules.maxLength(150, 'El nombre del producto no debe exceder 150 caracteres'),
  ],
  description: [rules.maxLength(500, 'La descripción no debe exceder 500 caracteres')],
  categoryId: [rules.required('La categoría es obligatoria')],
  price: [
    rules.required('El precio es obligatorio'),
    (value) => (MONEY_REGEX.test(String(value)) ? null : 'Escribe un precio válido, con máximo 2 decimales'),
    (value) => (Number(value) > 0 ? null : 'El precio debe ser mayor a 0'),
  ],
  minStock: [
    rules.required('El stock mínimo es obligatorio'),
    (value) => (INTEGER_REGEX.test(String(value)) ? null : 'Escribe un número entero de 0 en adelante'),
  ],
}

const CREATE_SCHEMA = {
  ...SCHEMA,
  stock: [
    rules.required('El stock inicial es obligatorio'),
    (value) => (INTEGER_REGEX.test(String(value)) ? null : 'Escribe un número entero de 0 en adelante'),
  ],
}

const loadProduct = async ({ id }, options) => {
  try {
    const product = await getProduct(id, options)
    await cacheProduct(product)
    return product
  } catch (error) {
    // Sin conexión se edita con la copia local (guardar sí necesitará internet).
    if (!error.offline) throw error
    const cached = await getCachedProduct(id)
    if (cached) return cached
    throw error
  }
}

export default function ProductFormPage() {
  const { productId } = useParams()
  useDocumentTitle(productId ? 'Editar producto' : 'Nuevo producto')
  return (
    <StoreGate>{productId ? <EditProduct productId={productId} /> : <ProductForm />}</StoreGate>
  )
}

function EditProduct({ productId }) {
  const params = { id: productId }
  const { data: product, error, reload } = useQuery(loadProduct, params)
  if (error && !product) {
    return error.status === 404 ? (
      <EmptyState
        title="Producto no encontrado"
        description="Es posible que se haya eliminado."
        action={
          <Link to="/vendedor/productos" className="font-bold text-brand-700 underline">
            Volver a productos
          </Link>
        }
      />
    ) : (
      <ErrorState error={error} onRetry={reload} />
    )
  }
  if (!product) return <LoadingScreen label="Cargando producto…" />
  return <ProductForm key={`${product.id}-${product.version}`} product={product} />
}

const toFormValues = (product, barcode) => ({
  barcode: product?.barcode ?? barcode ?? '',
  name: product?.name ?? '',
  description: product?.description ?? '',
  categoryId: product?.categoryId ? String(product.categoryId) : '',
  price: product?.price !== undefined ? String(product.price) : '',
  stock: '0',
  minStock: product ? String(product.minStock) : '5',
  imageUrl: product?.imageUrl ?? null,
  active: product?.active ?? true,
})

function ProductForm({ product }) {
  const isEdit = Boolean(product)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { canWrite } = useSeller()
  const online = useOnlineStatus()
  const [scanning, setScanning] = useState(false)
  const [uploading, setUploading] = useState(false)
  const { data: categories, error: categoriesError } = useQuery(loadCategories, NO_PARAMS)
  const { values, errors, submitting, setField, setErrors, handleChange, handleSubmit } = useForm(
    toFormValues(product, searchParams.get('codigo')),
    isEdit ? SCHEMA : CREATE_SCHEMA,
  )

  const categoryOptions = (categories ?? []).map((category) => ({ value: String(category.id), label: category.name }))
  // Si la categoría del producto ya no está activa, se muestra para no perderla.
  if (product && !categoryOptions.some((option) => option.value === String(product.categoryId))) {
    categoryOptions.push({ value: String(product.categoryId), label: `${product.categoryName} (inactiva)` })
  }

  const onSubmit = handleSubmit(
    async (formValues) => {
      const { data, message } = isEdit ? await updateProduct(product.id, formValues) : await createProduct(formValues)
      await cacheProduct(data)
      notifySuccess(message)
      navigate(`/vendedor/productos/${data.id}`, { replace: true })
    },
    (error) => {
      // Código repetido en la tienda: se muestra en el campo.
      if (error?.status === 409 && /código/i.test(error.message)) {
        setErrors((current) => ({ ...current, barcode: error.message }))
        return
      }
      notifyError(error)
    },
  )

  const decimal = (name, pattern) => (event) => {
    const next = event.target.value.replace(',', '.')
    if (next === '' || pattern.test(next)) setField(name, next)
  }

  const backTo = isEdit ? `/vendedor/productos/${product.id}` : '/vendedor/productos'

  return (
    <>
      <Link
        to={backTo}
        className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="size-4.5" aria-hidden="true" />
        {isEdit ? 'Volver al producto' : 'Volver a productos'}
      </Link>
      <PageHeader
        eyebrow="Productos"
        title={isEdit ? `Editar ${product.name}` : 'Nuevo producto'}
        description={
          isEdit
            ? 'El stock no se cambia aquí: registra una entrada, salida o ajuste desde el detalle del producto.'
            : 'Puedes escanear el código de barras para no escribirlo.'
        }
      />

      {!canWrite && (
        <Alert tone="error" className="mb-4">
          Tu tienda está suspendida: no puedes modificar productos.
        </Alert>
      )}
      {categoriesError && !categories && (
        <Alert tone="warning" className="mb-4">
          No pudimos cargar las categorías. {categoriesError.offline ? 'Revisa tu conexión.' : categoriesError.message}
        </Alert>
      )}

      <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-2">
            <Input
              label="Código de barras (opcional)"
              name="barcode"
              icon={Barcode}
              className="flex-1"
              autoComplete="off"
              spellCheck={false}
              placeholder="Ej. 7501055300075"
              value={values.barcode}
              onChange={(event) => setField('barcode', event.target.value.trim())}
              error={errors.barcode}
              maxLength={64}
            />
            <IconButton
              icon={ScanBarcode}
              label="Escanear código de barras"
              variant="secondary"
              className="mt-[1.625rem]"
              onClick={() => setScanning(true)}
            />
          </div>
          <Input
            label="Nombre"
            name="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            maxLength={150}
            placeholder="Ej. Refresco de cola 600 ml"
            required
          />
          <TextArea
            label="Descripción (opcional)"
            name="description"
            value={values.description}
            onChange={handleChange}
            error={errors.description}
            maxLength={500}
          />
          <Select
            label="Categoría"
            name="categoryId"
            placeholder={categories ? 'Elige una categoría' : 'Cargando categorías…'}
            options={categoryOptions}
            value={values.categoryId}
            onChange={handleChange}
            error={errors.categoryId}
            required
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Precio"
              name="price"
              inputMode="decimal"
              placeholder="0.00"
              value={values.price}
              onChange={decimal('price', /^\d{0,10}(\.\d{0,2})?$/)}
              error={errors.price}
              hint="En pesos (MXN)."
              required
            />
            {!isEdit && (
              <Input
                label="Stock inicial"
                name="stock"
                inputMode="numeric"
                value={values.stock}
                onChange={decimal('stock', /^\d{0,9}$/)}
                error={errors.stock}
                hint="Piezas que tienes hoy."
                required
              />
            )}
            <Input
              label="Stock mínimo"
              name="minStock"
              inputMode="numeric"
              value={values.minStock}
              onChange={decimal('minStock', /^\d{0,9}$/)}
              error={errors.minStock}
              hint="Te avisamos al llegar aquí."
              required
            />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <ImageUpload
              label="Foto del producto (opcional)"
              value={values.imageUrl}
              onChange={(url) => setField('imageUrl', url)}
              onUploadingChange={setUploading}
            />
          </Card>
          {isEdit && (
            <ToggleField
              name="active"
              label="Producto activo"
              description="Los inactivos no se venden ni aparecen a los clientes."
              checked={values.active}
              onChange={(checked) => setField('active', checked)}
            />
          )}
          {!online && (
            <Alert tone="warning" title="Sin conexión">
              Para guardar el producto necesitas internet.
            </Alert>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row lg:flex-col-reverse">
            <Button variant="secondary" onClick={() => navigate(backTo)} disabled={submitting} block>
              Cancelar
            </Button>
            <Button type="submit" size="lg" loading={submitting} disabled={uploading || !canWrite} block>
              {isEdit ? 'Guardar cambios' : 'Crear producto'}
            </Button>
          </div>
        </div>
      </form>

      <Scanner
        open={scanning}
        onClose={() => setScanning(false)}
        onDetect={(code) => {
          setField('barcode', code)
          setScanning(false)
        }}
        title="Escanear código del producto"
        validateManual={validateBarcode}
      />
    </>
  )
}
