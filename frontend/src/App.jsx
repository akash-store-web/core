import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/Home/HomePage.jsx';
import CatalogoPage from './pages/Catalogo/CatalogoPage.jsx';
import FichaProductoPage from './pages/Catalogo/FichaProductoPage.jsx';
import PedidoPage from './pages/Pedido/PedidoPage.jsx';
import EnviosInfoPage from './pages/Envios/EnviosInfoPage.jsx';
import { AVISAME_VISIBLE } from './services/avisameService.js';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicLayout from './components/PublicLayout.jsx';
import CargandoPagina from './components/CargandoPagina.jsx';
import ErrorCarga from './components/ErrorCarga.jsx';

/*
  T-11: carga diferida por rutas.
  La tienda (catálogo, ficha, pedido, envíos) se descarga al entrar, porque es lo que usa la clienta.
  El panel y el login se descargan recién cuando alguien entra a esas rutas: así la clienta
  no baja el código del panel (cerca de un tercio de la aplicación) que nunca va a usar.
*/
const AvisameBajaPage = lazy(() => import('./pages/Catalogo/AvisameBajaPage.jsx'));
const Login = lazy(() => import('./pages/admin/Login/Login.jsx'));
const RecuperarContrasena = lazy(() => import('./pages/admin/RecuperarContrasena/RecuperarContrasena.jsx'));
const RestablecerContrasena = lazy(() => import('./pages/admin/RestablecerContrasena/RestablecerContrasena.jsx'));
const PanelAdmin = lazy(() => import('./pages/admin/PanelAdmin/PanelAdmin.jsx'));
const ProductoForm = lazy(() => import('./pages/admin/ProductoForm/ProductoForm.jsx'));
const EnviosAdmin = lazy(() => import('./pages/admin/Envios/EnviosAdmin.jsx'));
const VentasAdmin = lazy(() => import('./pages/admin/Ventas/VentasAdmin.jsx'));
const ComprasAdmin = lazy(() => import('./pages/admin/Compras/ComprasAdmin.jsx'));
const CompraForm = lazy(() => import('./pages/admin/Compras/CompraForm.jsx'));
const PedidosAdmin = lazy(() => import('./pages/admin/Pedidos/PedidosAdmin.jsx'));
const PedidoDetalleAdmin = lazy(() => import('./pages/admin/Pedidos/PedidoDetalleAdmin.jsx'));
const DashboardAdmin = lazy(() => import('./pages/admin/Dashboard/DashboardAdmin.jsx'));
const RankingAdmin = lazy(() => import('./pages/admin/Ranking/RankingAdmin.jsx'));
const ClientasAdmin = lazy(() => import('./pages/admin/Clientas/ClientasAdmin.jsx'));

// Ruta del panel: protegida por sesión.
const privada = (pagina) => <ProtectedRoute>{pagina}</ProtectedRoute>;

function App() {
  return (
    // ErrorCarga: si un archivo del panel no se puede descargar (sin internet o tras un despliegue
    // nuevo), se ofrece recargar en vez de dejar la pantalla en blanco.
    <ErrorCarga>
      <Suspense fallback={<CargandoPagina />}>
        <Routes>
          {/* Páginas públicas: comparten cabecera y pie (PublicLayout + <Outlet />) */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/catalogo" element={<CatalogoPage />} />
            <Route path="/catalogo/:id" element={<FichaProductoPage />} />
            <Route path="/pedido" element={<PedidoPage />} />
            <Route path="/envios" element={<EnviosInfoPage />} />
            {AVISAME_VISIBLE && <Route path="/avisame/baja" element={<AvisameBajaPage />} />}
          </Route>

          <Route path="/admin" element={<Login />} />
          <Route path="/recuperar" element={<RecuperarContrasena />} />
          <Route path="/restablecer" element={<RestablecerContrasena />} />

          <Route path="/adminPanel" element={privada(<PanelAdmin />)} />
          <Route path="/adminPanel/productos/nuevo" element={privada(<ProductoForm />)} />
          <Route path="/adminPanel/productos/:id/editar" element={privada(<ProductoForm />)} />
          <Route path="/adminPanel/compras" element={privada(<ComprasAdmin />)} />
          <Route path="/adminPanel/compras/nueva" element={privada(<CompraForm />)} />
          <Route path="/adminPanel/pedidos" element={privada(<PedidosAdmin />)} />
          <Route path="/adminPanel/pedidos/:id" element={privada(<PedidoDetalleAdmin />)} />
          <Route path="/adminPanel/envios" element={privada(<EnviosAdmin />)} />
          <Route path="/adminPanel/ventas" element={privada(<VentasAdmin />)} />
          {/* Sprint 4: dashboard, ranking y clientas (HU038, HU020, HU021) */}
          <Route path="/adminPanel/dashboard" element={privada(<DashboardAdmin />)} />
          <Route path="/adminPanel/ranking" element={privada(<RankingAdmin />)} />
          <Route path="/adminPanel/clientas" element={privada(<ClientasAdmin />)} />
        </Routes>
      </Suspense>
    </ErrorCarga>
  );
}

export default App;
