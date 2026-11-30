import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import DemoAviso from '../../../components/DemoAviso.jsx';
import { USAR_DATOS_DEMO, listarClientas } from '../../../services/clientasService.js';
import { fechaCorta, soles } from '../../../utils/formato.js';
import '../PanelAdmin/PanelAdmin.css';
import '../Dashboard/Dashboard.css';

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
      {USAR_DATOS_DEMO && <DemoAviso />}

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
              <span className="ClientaMonto">{soles(c.monto_total)}</span>
              <span className="ClientaMeta">
                {c.pedidos === 1 ? '1 pedido' : `${c.pedidos} pedidos`} · {c.telefono} · último: {fechaCorta(c.ultimo_pedido)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </AdminLayout>
  );
}

export default ClientasAdmin;
