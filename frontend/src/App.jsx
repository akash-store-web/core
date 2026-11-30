import { Routes, Route } from 'react-router-dom';
import Login from './pages/admin/Login/Login.jsx';
import RecuperarContrasena from "./pages/admin/RecuperarContrasena/RecuperarContrasena.jsx";
import RestablecerContrasena from "./pages/admin/RestablecerContrasena/RestablecerContrasena.jsx";
import PanelAdmin from './pages/admin/PanelAdmin/PanelAdmin.jsx';
import ProductoForm from './pages/admin/ProductoForm/ProductoForm.jsx';
import EnviosAdmin from './pages/admin/Envios/EnviosAdmin.jsx';
import VentasAdmin from './pages/admin/Ventas/VentasAdmin.jsx';
import ComprasAdmin from './pages/admin/Compras/ComprasAdmin.jsx';
import CompraForm from './pages/admin/Compras/CompraForm.jsx';
import PedidosAdmin from './pages/admin/Pedidos/PedidosAdmin.jsx';
import PedidoDetalleAdmin from './pages/admin/Pedidos/PedidoDetalleAdmin.jsx';
import HomePage from './pages/Home/HomePage.jsx';
import CatalogoPage from './pages/Catalogo/CatalogoPage.jsx';
import FichaProductoPage from './pages/Catalogo/FichaProductoPage.jsx';
import PedidoPage from './pages/Pedido/PedidoPage.jsx';
import EnviosInfoPage from './pages/Envios/EnviosInfoPage.jsx';
import AvisameBajaPage from './pages/Catalogo/AvisameBajaPage.jsx';
import DashboardAdmin from './pages/admin/Dashboard/DashboardAdmin.jsx';
import RankingAdmin from './pages/admin/Ranking/RankingAdmin.jsx';
import ClientasAdmin from './pages/admin/Clientas/ClientasAdmin.jsx';
import TarifasEnvioAdmin from './pages/admin/TarifasEnvio/TarifasEnvioAdmin.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import PublicLayout from './components/PublicLayout.jsx';
import './App.css';

function App() {
  return (
    <Routes>
      {/* Páginas públicas: comparten cabecera y pie (PublicLayout + <Outlet />) */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalogo" element={<CatalogoPage />} />
        <Route path="/catalogo/:id" element={<FichaProductoPage />} />
        <Route path="/pedido" element={<PedidoPage />} />
        <Route path="/envios" element={<EnviosInfoPage />} />
        <Route path="/avisame/baja" element={<AvisameBajaPage />} />
      </Route>

      <Route path="/admin" element={<Login />} />
      <Route path="/recuperar" element={<RecuperarContrasena />} />
      <Route path="/restablecer" element={<RestablecerContrasena />} />
      <Route
        path="/adminPanel"
        element={
          <ProtectedRoute>
            <PanelAdmin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/productos/nuevo"
        element={
          <ProtectedRoute>
            <ProductoForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/productos/:id/editar"
        element={
          <ProtectedRoute>
            <ProductoForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/compras"
        element={
          <ProtectedRoute>
            <ComprasAdmin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/compras/nueva"
        element={
          <ProtectedRoute>
            <CompraForm />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/pedidos"
        element={
          <ProtectedRoute>
            <PedidosAdmin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/pedidos/:id"
        element={
          <ProtectedRoute>
            <PedidoDetalleAdmin />
          </ProtectedRoute>
        }
      />
      <Route
        path="/adminPanel/envios"
        element={
          <ProtectedRoute>
            <EnviosAdmin />
          </ProtectedRoute>
        }
      />
      {/* DEMO Sprint 4: pantallas con datos de ejemplo (ver USAR_DATOS_DEMO en cada servicio) */}
      <Route path="/adminPanel/dashboard" element={<ProtectedRoute><DashboardAdmin /></ProtectedRoute>} />
      <Route path="/adminPanel/ranking" element={<ProtectedRoute><RankingAdmin /></ProtectedRoute>} />
      <Route path="/adminPanel/clientas" element={<ProtectedRoute><ClientasAdmin /></ProtectedRoute>} />
      <Route path="/adminPanel/tarifas-envio" element={<ProtectedRoute><TarifasEnvioAdmin /></ProtectedRoute>} />
    <Route
        path="/adminPanel/ventas"
        element={
          <ProtectedRoute>
            <VentasAdmin />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;