import { useState } from 'react';
import DemoAviso from '../../components/DemoAviso.jsx';
import { USAR_DATOS_DEMO, suscribirAviso } from '../../services/avisameService.js';
import { validateEmail } from '../../utils/validators.js';
import './Avisame.css';

// «Avísame» (HU022): solo se ofrece para variantes agotadas (E5: con existencias no aparece).
function AvisameAgotada({ variantes }) {
  const agotadas = variantes.filter((v) => !v.disponible);
  const [varianteId, setVarianteId] = useState('');
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState('');
  const [listo, setListo] = useState('');
  const [enviando, setEnviando] = useState(false);

  if (agotadas.length === 0) return null;
  const idActual = varianteId || String(agotadas[0].id);

  async function enviar(e) {
    e.preventDefault();
    if (enviando) return;
    const limpio = correo.trim();
    setListo('');
    if (!limpio || limpio.length > 254 || !validateEmail(limpio)) {
      setError('Escribe un correo válido (máximo 254 caracteres).');
      return;
    }
    setError('');
    setEnviando(true);
    try {
      await suscribirAviso(Number(idActual), limpio);
      const nombre = agotadas.find((v) => String(v.id) === idActual)?.nombre;
      setListo(`Listo, te avisaremos a ${limpio} cuando vuelva «${nombre}».`);
      setCorreo('');
    } catch (err) {
      setError(err.message || 'No pudimos registrar tu correo. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="Avisame" aria-labelledby="avisame-titulo">
      <h2 id="avisame-titulo" className="Avisame__titulo">¿Te avisamos cuando vuelva?</h2>
      {USAR_DATOS_DEMO && <DemoAviso />}
      <form onSubmit={enviar} noValidate>
        {agotadas.length > 1 && (
          <label className="Avisame__campo">
            Variante agotada
            <select value={idActual} onChange={(e) => setVarianteId(e.target.value)}>
              {agotadas.map((v) => (
                <option key={v.id} value={v.id}>{v.nombre}</option>
              ))}
            </select>
          </label>
        )}
        {agotadas.length === 1 && <p className="Avisame__texto">«{agotadas[0].nombre}» está agotada.</p>}
        <label className="Avisame__campo">
          Tu correo
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            placeholder="tucorreo@ejemplo.com"
            value={correo}
            aria-invalid={error ? true : undefined}
            onChange={(e) => {
              setCorreo(e.target.value);
              setError('');
            }}
          />
        </label>
        <button type="submit" className="Avisame__boton" disabled={enviando}>
          {enviando ? 'Registrando...' : 'Avísame'}
        </button>
        {error && <p className="Avisame__error" role="alert">{error}</p>}
        {listo && <p className="Avisame__ok" role="status">{listo}</p>}
      </form>
    </section>
  );
}

export default AvisameAgotada;
