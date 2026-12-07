import { createBrowserRouter } from 'react-router'
import { LoadingScreen } from '../shared/components'
import { ROLES } from '../shared/utils/roles'
import { GuestOnly } from './guards/GuestOnly'
import { RequireAuth } from './guards/RequireAuth'
import { RequireRole } from './guards/RequireRole'
import { AppShell } from './layouts/AppShell'
import { AuthLayout } from './layouts/AuthLayout'
import ForbiddenPage from './pages/ForbiddenPage'
import NotFoundPage from './pages/NotFoundPage'
import { RootRedirect } from './pages/RootRedirect'
import RouteErrorPage from './pages/RouteErrorPage'

/** Carga diferida de páginas: cada módulo se descarga cuando se visita. */
const page = (importer) => async () => ({ Component: (await importer()).default })

export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <LoadingScreen />,
    children: [
      { index: true, element: <RootRedirect /> },
      {
        element: <GuestOnly />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', lazy: page(() => import('../modules/auth/pages/LoginPage')) },
              { path: 'registro', lazy: page(() => import('../modules/auth/pages/RegisterPage')) },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              {
                path: 'admin',
                element: <RequireRole roles={[ROLES.SUPERADMIN]} />,
                children: [
                  { index: true, lazy: page(() => import('../modules/home/pages/AdminHomePage')) },
                  { path: 'usuarios', lazy: page(() => import('../modules/users/pages/UsersPage')) },
                  { path: 'tiendas', lazy: page(() => import('../modules/admin-stores/pages/StoresPage')) },
                  { path: 'categorias', lazy: page(() => import('../modules/categories/pages/CategoriesPage')) },
                  { path: 'pedidos', lazy: page(() => import('../modules/admin-orders/pages/OrdersPage')) },
                ],
              },
              {
                path: 'vendedor',
                element: <RequireRole roles={[ROLES.SELLER]} />,
                children: [
                  {
                    lazy: page(() => import('../modules/seller/layouts/SellerLayout')),
                    children: [
                      { index: true, lazy: page(() => import('../modules/seller/pages/SellerHomePage')) },
                      { path: 'tienda', lazy: page(() => import('../modules/seller/pages/StorePage')) },
                      { path: 'productos', lazy: page(() => import('../modules/seller/pages/ProductsPage')) },
                      { path: 'productos/nuevo', lazy: page(() => import('../modules/seller/pages/ProductFormPage')) },
                      { path: 'productos/:productId', lazy: page(() => import('../modules/seller/pages/ProductDetailPage')) },
                      {
                        path: 'productos/:productId/editar',
                        lazy: page(() => import('../modules/seller/pages/ProductFormPage')),
                      },
                      { path: 'inventario', lazy: page(() => import('../modules/seller/pages/InventoryPage')) },
                      { path: 'pedidos', lazy: page(() => import('../modules/seller/orders/pages/OrdersPage')) },
                      {
                        path: 'pedidos/:orderId',
                        lazy: page(() => import('../modules/seller/orders/pages/OrderDetailPage')),
                      },
                      { path: 'entregar', lazy: page(() => import('../modules/seller/orders/pages/DeliverPage')) },
                      { path: 'vender', lazy: page(() => import('../modules/seller/pos/pages/PosPage')) },
                      { path: 'ventas', lazy: page(() => import('../modules/seller/pos/pages/SalesPage')) },
                    ],
                  },
                ],
              },
              {
                path: 'cliente',
                element: <RequireRole roles={[ROLES.CUSTOMER]} />,
                children: [
                  {
                    lazy: page(() => import('../modules/customer/layouts/CustomerLayout')),
                    children: [
                      { index: true, lazy: page(() => import('../modules/customer/pages/StoresPage')) },
                      { path: 'tiendas/:storeId', lazy: page(() => import('../modules/customer/pages/StoreCatalogPage')) },
                      { path: 'carrito', lazy: page(() => import('../modules/customer/pages/CartPage')) },
                      { path: 'checkout/:storeId', lazy: page(() => import('../modules/customer/pages/CheckoutPage')) },
                      { path: 'pedidos', lazy: page(() => import('../modules/customer/pages/OrdersPage')) },
                      { path: 'pedidos/:orderId', lazy: page(() => import('../modules/customer/pages/OrderDetailPage')) },
                      { path: 'pedidos/:orderId/pagar', lazy: page(() => import('../modules/customer/pages/PaymentPage')) },
                      { path: 'pedidos/:orderId/qr', lazy: page(() => import('../modules/customer/pages/OrderQrPage')) },
                    ],
                  },
                ],
              },
              { path: 'perfil', lazy: page(() => import('../modules/profile/pages/ProfilePage')) },
              { path: 'notificaciones', lazy: page(() => import('../modules/notifications/pages/NotificationsPage')) },
              {
                path: 'notificaciones/abrir',
                lazy: page(() => import('../modules/notifications/pages/OpenNotificationPage')),
              },
            ],
          },
        ],
      },
      { path: 'sin-permiso', element: <ForbiddenPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })
