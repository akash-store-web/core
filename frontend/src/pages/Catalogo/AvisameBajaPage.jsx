import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { darDeBajaAviso } from '../../services/avisameService.js';
import './Avisame.css';

// Destino del enlace de baja del correo de «Avísame» (HU022 E7): /avisame/baja?token=...
//
// La baja NO se hace sola al abrir la página: se pide confirmar con un botón. Muchos
// servicios de correo abren los enlaces por su cuenta para revisar si son seguros; si la
// baja fuera automática, la clienta quedaría dada de baja sin haber hecho clic.
function AvisameBajaPage() {
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  // fase: 'confirmar' | 'enviando' | 'listo' | 'invalido' | 'error'
  const [estado, setEstado] = useState({ fase: 'confirmar' });

  async function confirmar() {
    setEstado({ fase: 'enviando' });
    const respuesta = await darDeBajaAviso(token);
    setEstado(respuesta.tipo === 'ok' ? { fase: 'listo', ...respuesta } : { fase: respuesta.tipo });
  }

  // Sin token en el enlace no hay nada que confirmar (se deriva, no se guarda en estado).
  const fase = token ? estado.fase : 'invalido';
  const queProducto = estado.producto
    ? `«${estado.producto}${estado.variante && estado.variante !== 'Única' ? ` · ${estado.variante}` : ''}»`
    : 'este producto';

  return (
    <section className="AvisameBaja" aria-labelledby="baja-titulo">
      <title>Darte de baja del aviso | Akash Store Perú</title>

      {fase === 'listo' ? (
        <>
          <h1 id="baja-titulo" className="PublicTitulo">Listo</h1>
          <p role="status">
            Tu correo se eliminó del aviso de {queProducto}. No te escribiremos más por él.
          </p>
          <p className="AvisameBaja__pista">
            Si cambias de opinión, puedes volver a pedir el aviso desde la ficha del producto.
          </p>
          <Link to="/catalogo" className="Catalogo__boton">Ver el catálogo</Link>
        </>
      ) : fase === 'invalido' ? (
        <>
          <h1 id="baja-titulo" className="PublicTitulo">Enlace no válido</h1>
          <p role="status">
            Este enlace ya se usó o no es correcto. Si ya te diste de baja, no tienes que hacer nada más.
          </p>
          <Link to="/catalogo" className="Catalogo__boton">Ver el catálogo</Link>
        </>
      ) : (
        <>
          <h1 id="baja-titulo" className="PublicTitulo">Darte de baja del aviso</h1>
          <p>¿Confirmas que ya no quieres que te avisemos cuando vuelva este producto?</p>
          <button
            type="button"
            className="Avisame__boton AvisameBaja__boton"
            onClick={confirmar}
            disabled={fase === 'enviando'}
            aria-busy={fase === 'enviando' || undefined}
          >
            {fase === 'enviando' ? 'Procesando…' : 'Sí, darme de baja'}
          </button>
          {fase === 'error' && (
            <p className="Avisame__resultado Avisame__resultado--error" role="alert">
              No pudimos darte de baja por un problema de conexión. Inténtalo de nuevo en unos segundos.
            </p>
          )}
          <p className="AvisameBaja__pista">
            <Link to="/catalogo">No, volver al catálogo</Link>
          </p>
        </>
      )}
    </section>
  );
}

export default AvisameBajaPage;
