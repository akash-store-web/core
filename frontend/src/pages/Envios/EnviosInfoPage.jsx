import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WHATSAPP_NUMBER } from '../../services/config.js';
import { obtenerTarifasPublicas } from '../../services/envioService.js';
import { soles } from '../../utils/formato.js';
import { armarMensajeSinCobertura, enlaceWhatsApp } from '../../utils/whatsapp.js';
import './EnviosInfo.css';

// Busca sin tildes ni mayúsculas: «jesus maria» encuentra «Jesús María».
const normalizar = (texto) =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Información de envíos para la clienta (HU036 Esc. 2): distritos con cobertura agrupados por costo.
// Las tarifas se piden cada vez que se abre la página, así un cambio de la propietaria se ve al instante (E7).
function EnviosInfoPage() {
  const [estado, setEstado] = useState({ fase: 'cargando', grupos: [] });
  const [intento, setIntento] = useState(0);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    obtenerTarifasPublicas({ signal: controller.signal })
      .then((grupos) => {
        if (!controller.signal.aborted) setEstado({ fase: 'lista', grupos });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('Tarifas:', error);
        setEstado({ fase: 'error', grupos: [] });
      });
    return () => controller.abort();
  }, [intento]);

  // El "cargando" del reintento se pone aquí, en el evento, no dentro del efecto.
  function reintentar() {
    setEstado({ fase: 'cargando', grupos: [] });
    setIntento((n) => n + 1);
  }

  const buscado = normalizar(busqueda);
  const grupos = estado.grupos
    .map((g) => ({ ...g, distritos: g.distritos.filter((d) => normalizar(d.nombre).includes(buscado)) }))
    .filter((g) => g.distritos.length > 0);
  const totalDistritos = estado.grupos.reduce((suma, g) => suma + g.distritos.length, 0);

  // E4: para quien no encuentra su distrito
  const enlaceCoordinar = WHATSAPP_NUMBER
    ? enlaceWhatsApp(WHATSAPP_NUMBER, armarMensajeSinCobertura({ distrito: busqueda.trim() || null }))
    : null;

  return (
    <section className="EnviosInfo" aria-labelledby="envios-titulo">
      <title>Costos de envío | Akash Store Perú</title>

      <header className="EnviosInfo__cabecera">
        <h1 id="envios-titulo" className="PublicTitulo">Costos de envío</h1>
        <p className="PublicBajada">
          Llevamos tu pedido a domicilio. El costo depende de tu distrito y se suma siempre al total:
          no hacemos envíos gratis ni recojo en tienda.
        </p>
      </header>

      {estado.fase === 'cargando' && (
        <div aria-busy="true">
          <p className="EnviosInfo__estado" role="status">Cargando los distritos…</p>
          <div className="EnviosInfo__grupos" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="EnviosInfo__grupo EnviosInfo__grupo--esqueleto" />
            ))}
          </div>
        </div>
      )}

      {estado.fase === 'error' && (
        <div className="EnviosInfo__aviso" role="alert">
          <p className="EnviosInfo__avisoTitulo">No pudimos cargar los costos de envío</p>
          <p>Puede ser un problema de conexión. Inténtalo de nuevo en unos segundos.</p>
          <button type="button" className="Catalogo__boton" onClick={reintentar}>Reintentar</button>
        </div>
      )}

      {estado.fase === 'lista' && totalDistritos === 0 && (
        <div className="EnviosInfo__aviso" role="status">
          <p className="EnviosInfo__avisoTitulo">Por ahora coordinamos cada envío por WhatsApp</p>
          {enlaceCoordinar && (
            <a className="Catalogo__boton" href={enlaceCoordinar} target="_blank" rel="noopener noreferrer">
              Escribir por WhatsApp
            </a>
          )}
        </div>
      )}

      {estado.fase === 'lista' && totalDistritos > 0 && (
        <>
          <div className="EnviosInfo__buscador">
            <label htmlFor="buscar-distrito">Busca tu distrito</label>
            <input
              id="buscar-distrito"
              type="search"
              autoComplete="address-level2"
              placeholder="Por ejemplo: Surco"
              maxLength={60}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>

          <p className="EnviosInfo__estado" aria-live="polite">
            {buscado
              ? grupos.length > 0
                ? `Encontramos tu distrito: ${grupos.map((g) => `${g.distritos.map((d) => d.nombre).join(', ')} (${soles(g.costo)})`).join(' · ')}`
                : `«${busqueda.trim()}» no está en la lista de envío directo.`
              : `${totalDistritos} distritos con envío directo.`}
          </p>

          {grupos.length > 0 && (
            <ul className="EnviosInfo__grupos">
              {grupos.map((g) => (
                <li key={g.costo} className="EnviosInfo__grupo">
                  <p className="EnviosInfo__costo">{soles(g.costo)}</p>
                  <ul className="EnviosInfo__distritos" aria-label={`Distritos con envío de ${soles(g.costo)}`}>
                    {g.distritos.map((d) => (
                      <li key={d.id}>{d.nombre}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}

          {/* E4: distrito que no está en la lista */}
          <div className="EnviosInfo__otro">
            <p>
              <strong>¿No está tu distrito?</strong> Aún no tenemos envío directo, pero podemos coordinarlo
              contigo por WhatsApp.
            </p>
            {enlaceCoordinar && (
              <a className="EnviosInfo__whatsapp" href={enlaceCoordinar} target="_blank" rel="noopener noreferrer">
                Coordinar por WhatsApp
              </a>
            )}
          </div>

          <p className="EnviosInfo__pie">
            <Link to="/catalogo">Ver el catálogo</Link>
          </p>
        </>
      )}
    </section>
  );
}

export default EnviosInfoPage;
