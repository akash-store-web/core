import { useId, useRef, useState } from 'react';
import { CORREO_MAXIMO, suscribirAviso, validarCorreo } from '../../services/avisameService.js';
import './Avisame.css';

// «Avísame» (HU022): la clienta deja su correo en una variante AGOTADA para que le avisen
// cuando vuelva. E5: si no hay variantes agotadas, el bloque no aparece.
//
// Las agotadas están deshabilitadas en el selector de compra (HU028), así que aquí se
// vuelven a ofrecer para elegir a cuál suscribirse (Escenario 1: «esa variante específica»).
function AvisameAgotada({ variantes, conSelector, tipo }) {
  const agotadas = variantes.filter((v) => !v.disponible);
  const [elegidaId, setElegidaId] = useState(null);
  const [correo, setCorreo] = useState('');
  const [errores, setErrores] = useState({ variante: null, correo: null });
  const [resultado, setResultado] = useState(null); // { tipo, texto }
  const [enviando, setEnviando] = useState(false);
  const [registradas, setRegistradas] = useState([]); // «id|correo» ya suscritos en esta visita
  const correoRef = useRef(null);
  const gruposRef = useRef(null);
  const ids = useId();

  if (agotadas.length === 0) return null;

  // Con una sola agotada (o un producto sin variantes) no hay nada que elegir.
  const variante = agotadas.length === 1 ? agotadas[0] : agotadas.find((v) => v.id === elegidaId) ?? null;
  const nombreVariante = (v) => (conSelector ? `«${v.nombre}»` : 'este producto');

  function elegir(id) {
    setElegidaId(id);
    setErrores((e) => ({ ...e, variante: null }));
    setResultado(null);
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (enviando) return;

    const errorCorreo = validarCorreo(correo); // E3: vacío, sin formato o más de 254
    const errorVariante = variante ? null : `Elige ${tipo.articulo} ${tipo.singular} que te interesa.`;
    setErrores({ variante: errorVariante, correo: errorCorreo });
    setResultado(null);
    if (errorVariante) {
      gruposRef.current?.querySelector('input')?.focus();
      return;
    }
    if (errorCorreo) {
      correoRef.current?.focus();
      return;
    }

    // E4 sin gastar una llamada: esta misma piedra con este mismo correo, en esta visita.
    const clave = `${variante.id}|${correo.trim().toLowerCase()}`;
    if (registradas.includes(clave)) {
      setResultado({ tipo: 'repetida', texto: textoRepetida(variante) });
      return;
    }

    setEnviando(true);
    const respuesta = await suscribirAviso({ varianteId: variante.id, correo });
    setEnviando(false);

    if (respuesta.tipo === 'ok' || respuesta.tipo === 'repetida') {
      setRegistradas((previas) => [...previas, clave]);
      setElegidaId(null);
    }
    setResultado({ tipo: respuesta.tipo, texto: textoDe(respuesta, variante) });
  }

  function textoRepetida(v) {
    return `Ya estás registrada para ${nombreVariante(v)} con este correo. Te avisaremos una sola vez cuando vuelva.`;
  }

  function textoDe(respuesta, v) {
    switch (respuesta.tipo) {
      case 'ok':
        return `Listo. Te escribiremos a ${correo.trim()} una sola vez cuando vuelva ${nombreVariante(v)}. En ese correo podrás darte de baja.`;
      case 'repetida':
        return textoRepetida(v);
      case 'disponible':
        return `¡Buena noticia! ${conSelector ? `«${v.nombre}»` : 'Este producto'} acaba de volver. Actualiza la página para elegirlo.`;
      case 'limite':
        return 'Ya pediste 5 avisos hoy con este correo. Inténtalo de nuevo mañana.';
      default:
        return respuesta.texto;
    }
  }

  const exito = resultado?.tipo === 'ok' || resultado?.tipo === 'repetida';
  const idCorreo = `${ids}-correo`;

  return (
    <section className="Avisame" aria-labelledby={`${ids}-titulo`}>
      <h2 id={`${ids}-titulo`} className="Avisame__titulo">¿Te avisamos cuando vuelva?</h2>
      <p className="Avisame__texto">
        {agotadas.length === 1
          ? `${conSelector ? `«${agotadas[0].nombre}» está agotada` : 'Este producto está agotado'}. Déjanos tu correo y te escribimos cuando vuelva a haber.`
          : `Hay ${agotadas.length} opciones agotadas. Elige la que te interesa y te escribimos cuando vuelva.`}
      </p>

      <form onSubmit={enviar} noValidate>
        {agotadas.length > 1 && (
          <fieldset className="Avisame__grupo" ref={gruposRef} aria-describedby={errores.variante ? `${ids}-variante-error` : undefined}>
            <legend className="Avisame__leyenda">
              ¿Qué {tipo.singular} te interesa?
            </legend>
            <div className="Avisame__opciones">
              {agotadas.map((v) => {
                const yaRegistrada = registradas.some((r) => r.startsWith(`${v.id}|`));
                return (
                  <label key={v.id} className="Avisame__opcion">
                    <input
                      type="radio"
                      name={`${ids}-variante`}
                      checked={elegidaId === v.id}
                      onChange={() => elegir(v.id)}
                    />
                    <span>
                      {v.nombre}
                      {yaRegistrada && <span className="Avisame__marca"> ✓<span className="sr-only"> (ya te avisaremos)</span></span>}
                    </span>
                  </label>
                );
              })}
            </div>
            {errores.variante && (
              <p id={`${ids}-variante-error`} className="CampoError" role="alert">{errores.variante}</p>
            )}
          </fieldset>
        )}

        <label className="Avisame__etiqueta" htmlFor={idCorreo}>Tu correo</label>
        <div className="Avisame__fila">
          <input
            ref={correoRef}
            id={idCorreo}
            className={`Avisame__correo ${errores.correo ? 'campo-invalido' : ''}`}
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            maxLength={CORREO_MAXIMO}
            placeholder="nombre@correo.com"
            value={correo}
            aria-invalid={Boolean(errores.correo)}
            aria-describedby={errores.correo ? `${idCorreo}-error` : `${idCorreo}-nota`}
            onChange={(e) => {
              setCorreo(e.target.value);
              setErrores((previos) => ({ ...previos, correo: null }));
            }}
          />
          <button type="submit" className="Avisame__boton" disabled={enviando} aria-busy={enviando || undefined}>
            {enviando ? 'Registrando…' : 'Avísame'}
          </button>
        </div>
        {errores.correo ? (
          <p id={`${idCorreo}-error`} className="CampoError" role="alert">{errores.correo}</p>
        ) : (
          <p id={`${idCorreo}-nota`} className="Avisame__nota">Solo usaremos tu correo para este aviso.</p>
        )}
      </form>

      {resultado && (
        <div
          className={`Avisame__resultado Avisame__resultado--${exito ? 'exito' : 'error'}`}
          role={exito ? 'status' : 'alert'}
        >
          <p>{resultado.texto}</p>
          {resultado.tipo === 'disponible' && (
            <button type="button" className="Avisame__enlace" onClick={() => window.location.reload()}>
              Actualizar la página
            </button>
          )}
        </div>
      )}
    </section>
  );
}

export default AvisameAgotada;
