import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../../components/AdminLayout.jsx';
import { actualizarZona, listarDistritos, listarZonas } from '../../../services/envioService.js';
import '../PanelAdmin/PanelAdmin.css';
import '../Dashboard/Dashboard.css';

const REGEX_COSTO = /^\d+(\.\d{1,2})?$/;

// Costo de envío: siempre se cobra (0.01 a 999.99, hasta 2 decimales). Devuelve { costo } o { error }.
function leerCosto(texto) {
  const limpio = texto.trim().replace(',', '.');
  if (!REGEX_COSTO.test(limpio)) return { error: 'Usa un monto válido, hasta 2 decimales' };
  const numero = Number(limpio);
  if (numero < 0.01 || numero > 999.99) return { error: 'El costo debe estar entre 0.01 y 999.99' };
  return { costo: numero.toFixed(2) };
}

// Una zona con su costo editable (se guarda al salir del campo o con Enter) y sus distritos.
function FilaZona({ zona, distritos, onGuardada }) {
  const [texto, setTexto] = useState(String(zona.costo));
  const [estado, setEstado] = useState({ tipo: '', texto: '' });

  async function guardar() {
    const { costo, error } = leerCosto(texto);
    if (error) {
      setEstado({ tipo: 'error', texto: error });
      return;
    }
    if (costo === Number(zona.costo).toFixed(2)) {
      setTexto(costo);
      return;
    }
    setEstado({ tipo: 'ok', texto: 'Guardando...' });
    try {
      const nueva = await actualizarZona(zona.id, { nombre: zona.nombre, costo, activa: zona.activa });
      setTexto(String(nueva.costo));
      onGuardada(nueva);
      setEstado({ tipo: 'ok', texto: 'Guardado: la tienda ya usa este costo' });
    } catch (e) {
      setEstado({ tipo: 'error', texto: e.message });
    }
  }

  return (
    <li className="TarifaBloque">
      <div className="TarifaFila">
        <label className="TarifaFila__nombre" htmlFor={`zona-costo-${zona.id}`}>
          {zona.nombre}
          {!zona.activa && <span className="Etiqueta Etiqueta--alerta"> Inactiva</span>}
        </label>
        <span aria-hidden="true">S/</span>
        <input
          id={`zona-costo-${zona.id}`}
          type="text"
          inputMode="decimal"
          className={estado.tipo === 'error' ? 'TarifaInvalida' : ''}
          value={texto}
          aria-invalid={estado.tipo === 'error' || undefined}
          onChange={(e) => {
            setTexto(e.target.value);
            setEstado({ tipo: '', texto: '' });
          }}
          onBlur={guardar}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      </div>
      {estado.texto && (
        <p className={estado.tipo === 'error' ? 'PanelError' : 'KpiDetalle'} role="status">{estado.texto}</p>
      )}
      <p className="KpiDetalle TarifaDistritos">
        {distritos.length === 0 ? 'Sin distritos asignados.' : distritos.map((d) => d.nombre).join(', ')}
      </p>
    </li>
  );
}

function TarifasEnvioAdmin() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    Promise.all([listarZonas(), listarDistritos()])
      .then(([zonas, distritos]) => activo && setDatos({ zonas, distritos }))
      .catch((e) => activo && setError(e.message || 'No se pudieron cargar las tarifas.'));
    return () => {
      activo = false;
    };
  }, []);

  function reemplazar(nueva) {
    setDatos((d) => ({ ...d, zonas: d.zonas.map((z) => (z.id === nueva.id ? { ...z, ...nueva } : z)) }));
  }

  const sinCobertura = datos ? datos.distritos.filter((d) => !d.con_cobertura).length : 0;

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Tarifas de envío</h1>
      </div>
      <p className="PanelEstado" style={{ textAlign: 'left', paddingTop: 0 }}>
        Costo de envío por zona. Siempre se cobra envío. Los cambios se aplican en la tienda de inmediato.
        Para mover distritos entre zonas usa <Link to="/adminPanel/envios">Zonas de envío</Link>.
      </p>

      {!datos && !error && <p className="PanelEstado">Cargando tarifas...</p>}
      {error && <p className="PanelError" role="alert">{error}</p>}

      {datos && (
        <>
          <p className="KpiDetalle" style={{ marginBottom: 12 }}>
            {datos.distritos.length - sinCobertura} de {datos.distritos.length} distritos con cobertura ·{' '}
            {sinCobertura} sin cobertura
          </p>
          {datos.zonas.length === 0 && (
            <p className="PanelEstado">Aún no hay zonas. Créalas en Zonas de envío.</p>
          )}
          <ul className="TarifaLista">
            {datos.zonas.map((z) => (
              <FilaZona
                key={z.id}
                zona={z}
                distritos={datos.distritos.filter((d) => d.zona_envio_id === z.id)}
                onGuardada={reemplazar}
              />
            ))}
          </ul>
        </>
      )}
    </AdminLayout>
  );
}

export default TarifasEnvioAdmin;
