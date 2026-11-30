import { useEffect, useState } from 'react';
import { obtenerTarifasPublicas } from '../../services/envioService.js';
import { soles } from '../../utils/formato.js';
import '../Catalogo/Avisame.css';

// Información de envíos para la clienta (HU036 E2): distritos con cobertura agrupados por costo.
function EnviosInfoPage() {
  const [estado, setEstado] = useState({ fase: 'cargando', grupos: [] });

  useEffect(() => {
    const controller = new AbortController();
    obtenerTarifasPublicas({ signal: controller.signal })
      .then((grupos) => setEstado({ fase: 'lista', grupos }))
      .catch((e) => {
        if (!controller.signal.aborted) {
          console.error('Tarifas:', e);
          setEstado({ fase: 'error', grupos: [] });
        }
      });
    return () => controller.abort();
  }, []);

  return (
    <section className="AvisameBaja" style={{ textAlign: 'left' }}>
      <h1>Costos de envío</h1>
      <p>Enviamos a domicilio; el costo depende de tu distrito. ¿No aparece el tuyo? Coordina con nosotras por WhatsApp.</p>
      {estado.fase === 'cargando' && <p>Cargando tarifas...</p>}
      {estado.fase === 'error' && <p role="alert">No pudimos cargar las tarifas. Inténtalo de nuevo en unos minutos.</p>}
      {estado.fase === 'lista' && estado.grupos.length === 0 && <p>Por ahora no hay distritos con cobertura. Escríbenos por WhatsApp.</p>}
      {estado.grupos.map((g) => (
        <div key={g.costo} style={{ margin: '16px 0' }}>
          <h2 style={{ fontSize: 18 }}>{soles(g.costo)}</h2>
          <p>{g.distritos.map((d) => d.nombre).join(', ')}</p>
        </div>
      ))}
    </section>
  );
}

export default EnviosInfoPage;
