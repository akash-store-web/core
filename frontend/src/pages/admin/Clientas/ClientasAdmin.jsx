import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import { listarClientas } from '../../../services/clientasService.js';
import { soles } from '../../../utils/formato.js';
import '../PanelAdmin/PanelAdmin.css';
import '../Dashboard/Dashboard.css';

// "2026-11-20T15:00:00Z" → "20/11/2026" en hora de Lima
const fechaLima = (iso) =>
  new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' });

function ClientasAdmin() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    listarClientas()
      .then((r) => activo && setDatos(r))
      .catch((e) => activo && setError(e.message || 'No se pudieron cargar las clientas.'));
    return () => {
      activo = false;
    };
  }, []);

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Clientas</h1>
      </div>
      {datos && !datos.sin_clientas && (
        <p className="KpiDetalle" style={{ marginBottom: 12 }}>
          {datos.total_clientas} {datos.total_clientas === 1 ? 'clienta' : 'clientas'} · {datos.total_recurrentes}{' '}
          {datos.total_recurrentes === 1 ? 'recurrente' : 'recurrentes'}
        </p>
      )}

      {!datos && !error && <p className="PanelEstado">Cargando clientas...</p>}
      {error && <p className="PanelError" role="alert">{error}</p>}
      {datos?.sin_clientas && <p className="PanelEstado">{datos.mensaje}</p>}

      {datos && !datos.sin_clientas && (
        <ul className="ClientaLista">
          {datos.clientas.map((c) => (
            <li key={c.telefono} className="ClientaItem">
              <span className="ClientaNombre">
                {c.nombre}{' '}
                {c.recurrente && <span className="Etiqueta Etiqueta--recurrente">Recurrente</span>}
              </span>
              <span className="ClientaMonto">{soles(c.monto_acumulado)}</span>
              <span className="ClientaMeta">
                {c.pedidos === 1 ? '1 pedido' : `${c.pedidos} pedidos`} · {c.telefono} · último: {fechaLima(c.ultimo_pedido)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AdminLayout>
  );
}

export default ClientasAdmin;
