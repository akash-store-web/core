import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import DemoAviso from '../../../components/DemoAviso.jsx';
import { USAR_DATOS_DEMO, actualizarTarifa, listarTarifas } from '../../../services/tarifasEnvioService.js';
import '../PanelAdmin/PanelAdmin.css';
import '../Dashboard/Dashboard.css';

const REGEX_COSTO = /^\d+(\.\d{1,2})?$/;

// Una fila editable; guarda al salir del campo o con Enter (HU036 E7: costo > 0, 2 decimales)
function FilaTarifa({ tarifa, onGuardada }) {
  const [texto, setTexto] = useState(tarifa.costo);
  const [estado, setEstado] = useState({ tipo: '', texto: '' });

  async function guardar() {
    const limpio = texto.trim().replace(',', '.');
    if (limpio === tarifa.costo) return;
    if (!REGEX_COSTO.test(limpio) || Number(limpio) <= 0) {
      setEstado({ tipo: 'error', texto: 'Costo mayor a 0, hasta 2 decimales' });
      return;
    }
    setEstado({ tipo: 'ok', texto: 'Guardando...' });
    try {
      const nueva = await actualizarTarifa(tarifa.distrito_id, Number(limpio).toFixed(2));
      setTexto(nueva.costo);
      onGuardada(nueva);
      setEstado({ tipo: 'ok', texto: 'Guardado' });
    } catch (e) {
      setEstado({ tipo: 'error', texto: e.message });
    }
  }

  return (
    <li className="TarifaFila">
      <label className="TarifaFila__nombre" htmlFor={`tarifa-${tarifa.distrito_id}`}>{tarifa.distrito}</label>
      <span aria-hidden="true">S/</span>
      <input
        id={`tarifa-${tarifa.distrito_id}`}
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
      <span className={`TarifaFila__estado ${estado.tipo === 'error' ? 'PanelError' : ''}`} role="status">{estado.texto}</span>
    </li>
  );
}

function TarifasEnvioAdmin() {
  const [tarifas, setTarifas] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    listarTarifas()
      .then((r) => activo && setTarifas(r))
      .catch((e) => activo && setError(e.message || 'No se pudieron cargar las tarifas.'));
    return () => {
      activo = false;
    };
  }, []);

  function reemplazar(nueva) {
    setTarifas((lista) => lista.map((t) => (t.distrito_id === nueva.distrito_id ? nueva : t)));
  }

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Tarifas de envío</h1>
      </div>
      {USAR_DATOS_DEMO && <DemoAviso />}
      <p className="PanelEstado" style={{ textAlign: 'left', paddingTop: 0 }}>
        Costo de envío por distrito. Siempre se cobra envío. Los cambios se aplican en la tienda de inmediato.
      </p>

      {!tarifas && !error && <p className="PanelEstado">Cargando tarifas...</p>}
      {error && <p className="PanelError" role="alert">{error}</p>}

      {tarifas && (
        <ul className="TarifaLista">
          {tarifas.map((t) => (
            <FilaTarifa key={t.distrito_id} tarifa={t} onGuardada={reemplazar} />
          ))}
        </ul>
      )}
    </AdminLayout>
  );
}

export default TarifasEnvioAdmin;
