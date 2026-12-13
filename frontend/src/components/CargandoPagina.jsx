import './CargandoPagina.css';

// Se muestra mientras se descarga una sección que se carga aparte (T-11), por ejemplo el panel.
// Suele durar una fracción de segundo; el texto aparece con retraso para no parpadear.
function CargandoPagina() {
  return (
    <div className="CargandoPagina" role="status" aria-live="polite">
      <span className="CargandoPagina__punto" aria-hidden="true" />
      <span className="CargandoPagina__texto">Cargando…</span>
    </div>
  );
}

export default CargandoPagina;
