import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import DemoAviso from '../../../components/DemoAviso.jsx';
import { USAR_DATOS_DEMO, obtenerDashboard } from '../../../services/dashboardService.js';
import { nombreMes } from '../../../services/ventasService.js';
import { soles } from '../../../utils/formato.js';
import '../PanelAdmin/PanelAdmin.css';
import './Dashboard.css';

const TEXTO_SEMAFORO = { verde: 'Bien', ambar: 'Atención', rojo: 'Urgente' };

// Variación porcentual respecto al periodo anterior (null si no hay base de comparación)
function variacion(actual, anterior) {
  const base = Number(anterior);
  if (!base) return null;
  return ((Number(actual) - base) / base) * 100;
}

function textoVariacion(v, anteriorTexto) {
  if (v === null) return 'Sin mes anterior con qué comparar';
  const signo = v > 0 ? '▲' : v < 0 ? '▼' : '=';
  return `${signo} ${Math.abs(v).toFixed(0)}% vs ${anteriorTexto}`;
}

function Tarjeta({ titulo, valor, detalle, color }) {
  return (
    <li className={`KpiTarjeta KpiTarjeta--${color}`}>
      <span className="KpiSemaforo">
        <span className="KpiSemaforo__punto" aria-hidden="true" />
        {TEXTO_SEMAFORO[color]}
      </span>
      <span className="VentasEtiqueta">{titulo}</span>
      <strong>{valor}</strong>
      <span className="KpiDetalle">{detalle}</span>
    </li>
  );
}

// Gráfico de barras en SVG propio: ventas por semana del mes en curso.
function GraficoSemanas({ semanas }) {
  const ancho = 320;
  const alto = 170;
  const margen = { arriba: 22, abajo: 28, lado: 12 };
  const maximo = Math.max(...semanas.map((s) => Number(s.total)), 1);
  const util = alto - margen.arriba - margen.abajo;
  const paso = (ancho - margen.lado * 2) / semanas.length;
  const barra = Math.min(48, paso * 0.6);

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="GraficoSemanas" role="img" aria-label="Ventas por semana del mes en curso">
      <line x1={margen.lado} x2={ancho - margen.lado} y1={alto - margen.abajo} y2={alto - margen.abajo} stroke="currentColor" opacity="0.3" />
      {semanas.map((s, i) => {
        const h = (Number(s.total) / maximo) * util;
        const x = margen.lado + paso * i + (paso - barra) / 2;
        const y = alto - margen.abajo - h;
        return (
          <g key={s.semana}>
            <rect x={x} y={y} width={barra} height={h} rx="3" fill="currentColor" />
            <text x={x + barra / 2} y={y - 6} textAnchor="middle" fontSize="11" fill="currentColor">
              {Number(s.total).toFixed(0)}
            </text>
            <text x={x + barra / 2} y={alto - 10} textAnchor="middle" fontSize="11" fill="currentColor">
              Sem {s.semana}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function DashboardAdmin() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;
    obtenerDashboard()
      .then((r) => activo && setDatos(r))
      .catch((e) => activo && setError(e.message || 'No se pudo cargar el dashboard.'));
    return () => {
      activo = false;
    };
  }, []);

  const sinVentas = datos && Number(datos.ventas_mes) === 0;
  const mesAnterior = datos ? nombreMes(datos.mes.mes === 1 ? datos.mes.anio - 1 : datos.mes.anio, datos.mes.mes === 1 ? 12 : datos.mes.mes - 1) : '';

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Dashboard</h1>
      </div>
      {USAR_DATOS_DEMO && <DemoAviso />}

      {!datos && !error && <p className="PanelEstado">Cargando indicadores...</p>}
      {error && <p className="PanelError" role="alert">{error}</p>}

      {datos && (
        <>
          {sinVentas && <p className="PanelEstado">Aún no hay ventas confirmadas este mes.</p>}
          <ul className="KpiTarjetas">
            <Tarjeta
              titulo="Ventas del mes"
              valor={soles(datos.ventas_mes)}
              detalle={textoVariacion(variacion(datos.ventas_mes, datos.ventas_mes_anterior), mesAnterior)}
              color={datos.semaforo.ventas}
            />
            <Tarjeta
              titulo="Ticket promedio"
              valor={soles(datos.ticket_promedio)}
              detalle={textoVariacion(variacion(datos.ticket_promedio, datos.ticket_promedio_anterior), mesAnterior)}
              color={datos.semaforo.ticket}
            />
            <Tarjeta
              titulo="Pedidos por confirmar"
              valor={datos.pedidos_pendientes}
              detalle="Esperan tu confirmación"
              color={datos.semaforo.pendientes}
            />
            <Tarjeta
              titulo="Stock bajo"
              valor={datos.productos_stock_bajo}
              detalle="Productos por reponer"
              color={datos.semaforo.stock}
            />
          </ul>

          <section className="KpiGrafico" aria-labelledby="grafico-titulo">
            <h2 id="grafico-titulo" className="KpiGrafico__titulo">Ventas por semana (S/)</h2>
            <GraficoSemanas semanas={datos.ventas_por_semana} />
          </section>
        </>
      )}
    </AdminLayout>
  );
}

export default DashboardAdmin;
