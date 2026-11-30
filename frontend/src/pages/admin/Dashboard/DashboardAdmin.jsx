import { useEffect, useState } from 'react';
import AdminLayout from '../../../components/AdminLayout.jsx';
import { obtenerDashboard } from '../../../services/dashboardService.js';
import { nombreMes } from '../../../services/ventasService.js';
import { soles } from '../../../utils/formato.js';
import '../PanelAdmin/PanelAdmin.css';
import './Dashboard.css';

const TEXTO_SEMAFORO = { verde: 'Bien', ambar: 'Atención', rojo: 'Urgente', gris: 'Sin comparar' };

/*
  Semáforo (HU038 E2). El backend no lo calcula y los umbrales del PO aún no están definidos:
  estos son PROVISIONALES. Cuando el PO los fije, basta con cambiar las constantes.
*/
const UMBRALES = {
  variacionAmbar: -10, // ventas/ticket: ≥ 0 % verde; entre -10 % y 0 % ámbar; menos de -10 % rojo
  pendientesVerde: 2, // ≤ 2 verde; ≤ 5 ámbar; más rojo
  pendientesAmbar: 5,
  stockAmbar: 3, // 0 verde; ≤ 3 variantes ámbar; más rojo
};

function semaforoVariacion(pct) {
  if (pct === null) return 'gris';
  if (pct >= 0) return 'verde';
  return pct >= UMBRALES.variacionAmbar ? 'ambar' : 'rojo';
}

function semaforoPendientes(n) {
  if (n <= UMBRALES.pendientesVerde) return 'verde';
  return n <= UMBRALES.pendientesAmbar ? 'ambar' : 'rojo';
}

function semaforoStock(n) {
  if (n === 0) return 'verde';
  return n <= UMBRALES.stockAmbar ? 'ambar' : 'rojo';
}

// Variación porcentual (null si no hay base de comparación)
function variacion(actual, anterior) {
  const base = Number(anterior);
  if (!base) return null;
  return ((Number(actual) - base) / base) * 100;
}

function textoVariacion(v, anteriorTexto) {
  if (v === null) return `Sin ventas en ${anteriorTexto} con qué comparar`;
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

  const anterior = datos?.ventas.mes_anterior;
  const mesAnterior = anterior ? nombreMes(anterior.anio, anterior.mes) : '';
  // variacion_pct viene del backend como texto ("32.26") o null; el ticket se compara aquí
  const pctVentas = datos && datos.ventas.variacion_pct !== null ? Number(datos.ventas.variacion_pct) : null;
  const pctTicket = datos ? variacion(datos.ticket_promedio.actual, datos.ticket_promedio.mes_anterior) : null;

  return (
    <AdminLayout>
      <div className="PanelCabecera">
        <h1 className="PanelTitulo">Dashboard</h1>
      </div>

      {!datos && !error && <p className="PanelEstado">Cargando indicadores...</p>}
      {error && <p className="PanelError" role="alert">{error}</p>}

      {datos && (
        <>
          {datos.sin_ventas && <p className="PanelEstado">{datos.mensaje}</p>}
          <ul className="KpiTarjetas">
            <Tarjeta
              titulo="Ventas del mes"
              valor={soles(datos.ventas.actual.total)}
              detalle={textoVariacion(pctVentas, mesAnterior)}
              color={semaforoVariacion(pctVentas)}
            />
            <Tarjeta
              titulo="Ticket promedio"
              valor={soles(datos.ticket_promedio.actual)}
              detalle={textoVariacion(pctTicket, mesAnterior)}
              color={semaforoVariacion(pctTicket)}
            />
            <Tarjeta
              titulo="Pedidos por confirmar"
              valor={datos.pedidos_pendientes}
              detalle="Esperan tu confirmación"
              color={semaforoPendientes(datos.pedidos_pendientes)}
            />
            <Tarjeta
              titulo="Stock bajo"
              valor={datos.stock_bajo.total}
              detalle={`Variantes con ${datos.stock_bajo.umbral} o menos`}
              color={semaforoStock(datos.stock_bajo.total)}
            />
          </ul>

          <section className="KpiGrafico" aria-labelledby="grafico-titulo">
            <h2 id="grafico-titulo" className="KpiGrafico__titulo">Ventas por semana (S/)</h2>
            <GraficoSemanas semanas={datos.ventas_por_semana} />
          </section>

          {datos.stock_bajo.variantes.length > 0 && (
            <section className="KpiGrafico KpiStock" aria-labelledby="stock-titulo">
              <h2 id="stock-titulo" className="KpiGrafico__titulo">Por reponer</h2>
              <ul className="RankingVariantes">
                {datos.stock_bajo.variantes.map((v) => (
                  <li key={v.variante_id}>
                    <span>{v.producto} · {v.variante}</span>
                    <strong>{v.existencias === 0 ? 'Agotada' : `${v.existencias} uds.`}</strong>
                  </li>
                ))}
              </ul>
              {datos.stock_bajo.total > datos.stock_bajo.variantes.length && (
                <p className="KpiDetalle">Se muestran {datos.stock_bajo.variantes.length} de {datos.stock_bajo.total}.</p>
              )}
            </section>
          )}
          <p className="KpiDetalle KpiNota">Colores provisionales: los umbrales finales los define el PO.</p>
        </>
      )}
    </AdminLayout>
  );
}

export default DashboardAdmin;
