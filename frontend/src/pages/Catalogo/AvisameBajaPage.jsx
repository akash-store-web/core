import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DemoAviso from '../../components/DemoAviso.jsx';
import { USAR_DATOS_DEMO, darDeBajaAviso } from '../../services/avisameService.js';
import './Avisame.css';

// Destino del enlace de baja del correo de «Avísame» (HU022 E7): /avisame/baja?token=...
function AvisameBajaPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [estado, setEstado] = useState({ fase: 'inicio', texto: '' });

  async function confirmar() {
    setEstado({ fase: 'enviando', texto: '' });
    try {
      await darDeBajaAviso(token);
      setEstado({ fase: 'listo', texto: '' });
    } catch (e) {
      setEstado({ fase: 'error', texto: e.message || 'No pudimos darte de baja. Inténtalo de nuevo.' });
    }
  }

  return (
    <section className="AvisameBaja">
      <h1>Darte de baja del aviso</h1>
      {USAR_DATOS_DEMO && <DemoAviso />}
      {estado.fase === 'listo' ? (
        <>
          <p role="status">Listo: tu correo se eliminó de este aviso y no te escribiremos más por esta variante.</p>
          <p><Link to="/catalogo">Volver al catálogo</Link></p>
        </>
      ) : (
        <>
          <p>¿Confirmas que ya no quieres que te avisemos cuando vuelva este producto?</p>
          <button type="button" className="Avisame__boton" onClick={confirmar} disabled={estado.fase === 'enviando'}>
            {estado.fase === 'enviando' ? 'Procesando...' : 'Sí, darme de baja'}
          </button>
          {estado.fase === 'error' && <p className="Avisame__error" role="alert">{estado.texto}</p>}
        </>
      )}
    </section>
  );
}

export default AvisameBajaPage;
