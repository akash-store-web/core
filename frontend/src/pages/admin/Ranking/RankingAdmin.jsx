import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import { obtenerRanking } from '../../../services/rankingService.js';
import { soles } from '../../../utils/formato.js';
import '../PanelAdmin/PanelAdmin.css';
import '../Dashboard/Dashboard.css';

// El backend cuenta los días en hora de Lima: hoy y los atajos se calculan igual (no con la hora del navegador).
const hoyLima = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });

// Periodo que termina hoy (Lima) y empieza hace `dias` días (atajos del selector)
function ultimosDias(dias) {
  const hasta = hoyLima();
  const inicio = new Date(`${hasta}T00:00:00Z`);
  inicio.setUTCDate(inicio.getUTCDate() - (dias - 1));
  return { desde: inicio.toISOString().slice(0, 10), hasta };
}

function RankingAdmin() {
  const [periodo, setPeriodo] = useState(() => ultimosDias(30));
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState(null);

  useEffect(() => {
    let activo = true;
    // Solo se consulta con fechas completas; los errores de rango los informa el servicio (E3, E4)
    obtenerRanking(periodo.desde, periodo.hasta)
      .then((r) => {
        if (!activo) return;
        setDatos(r);
        setError('');
        setAbierto(null);
      })
      .catch((e) => {
        if (!activo) return;
        setDatos(null);
        setError(e.message || 'No se pudo generar el ranking.');
      })
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
  }, [periodo]);

  function cambiar(campo, valor) {
    setCargando(true);
    setPeriodo((p) => ({ ...p, [campo]: valor }));
  }

  function atajo(dias) {
    setCargando(true);
    setPeriodo(ultimosDias(dias));
  }

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Productos más pedidos</h1>
      </div>

      <div className="RankingFiltros">
        <label>
          Desde
          <input type="date" className="PanelSelect" value={periodo.desde} max={periodo.hasta || undefined} onChange={(e) => cambiar('desde', e.target.value)} />
        </label>
        <label>
          Hasta
          <input type="date" className="PanelSelect" value={periodo.hasta} max={hoyLima()} onChange={(e) => cambiar('hasta', e.target.value)} />
        </label>
        <div className="RankingAtajos">
          <button type="button" className="PanelBotonSecundario" onClick={() => atajo(7)}>7 días</button>
          <button type="button" className="PanelBotonSecundario" onClick={() => atajo(30)}>30 días</button>
          <button type="button" className="PanelBotonSecundario" onClick={() => atajo(90)}>3 meses</button>
        </div>
      </div>

      {cargando && <p className="PanelEstado">Generando ranking...</p>}
      {!cargando && error && <p className="PanelError" role="alert">{error}</p>}
      {!cargando && datos?.sin_ventas && <p className="PanelEstado">{datos.mensaje}</p>}

      {!cargando && datos && !datos.sin_ventas && (
        <ol className="RankingLista">
          {datos.productos.map((p, i) => {
            const expandido = abierto === p.producto_id;
            return (
              <li key={p.producto_id} className="RankingItem">
                <button
                  type="button"
                  className="RankingItem__boton"
                  aria-expanded={expandido}
                  aria-controls={`variantes-${p.producto_id}`}
                  onClick={() => setAbierto(expandido ? null : p.producto_id)}
                >
                  <span className="RankingPuesto">{i + 1}</span>
                  <span>{p.nombre}</span>
                  <span className="RankingUnidades">
                    {p.unidades} uds.
                    <span className="RankingMonto">{soles(p.monto)}</span>
                  </span>
                  <svg className="RankingFlecha" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                {expandido && (
                  <ul id={`variantes-${p.producto_id}`} className="RankingVariantes">
                    {p.variantes.map((v) => (
                      <li key={v.variante_id}>
                        <span>{v.nombre}</span>
                        <strong>{v.unidades} uds.</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </AdminLayout>
  );
}

export default RankingAdmin;
