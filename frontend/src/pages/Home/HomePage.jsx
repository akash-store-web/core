import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PLACEHOLDER, listarCatalogo, listarCategorias } from '../../services/catalogoService.js';
import { aCentimos, slug } from '../../utils/filtrosCatalogo.js';
import { soles } from '../../utils/formato.js';
import {
  CATEGORIAS_BASE,
  INTENCIONES,
  PIEDRAS,
  PIEDRAS_A_MOSTRAR,
  TEXTOS_CATEGORIA,
  numeroEnLetras,
} from './inicioDatos.js';
import './Inicio.css';

/*
  Página de Inicio (/), según el diseño «Inicio» de Claude Design.
  La cabecera y el pie son los de PublicLayout. Tipografías y colores: los del proyecto
  (Bebas Neue en títulos, Inter en textos, paleta marrón y mármol), no los del diseño.

  Datos reales: los precios «Desde» de cada categoría y la foto de portada salen del catálogo.
  Si el catálogo tarda o falla, la página se ve igual, sin precios y con la imagen genérica.
*/
function HomePage() {
  const [catalogo, setCatalogo] = useState({ fase: 'cargando', productos: [], categorias: [] });
  const [intencion, setIntencion] = useState(null); // filtro de «Elige por intención» (solo en esta página)

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([listarCatalogo({ signal }), listarCategorias({ signal }).catch(() => null)])
      .then(([productos, categorias]) => {
        if (!signal.aborted) setCatalogo({ fase: 'listo', productos, categorias: categorias ?? [] });
      })
      .catch((error) => {
        if (signal.aborted) return;
        console.error('Inicio:', error); // la página sigue funcionando sin precios
        setCatalogo({ fase: 'error', productos: [], categorias: [] });
      });
    return () => controller.abort();
  }, []);

  const categorias = useMemo(() => armarCategorias(catalogo), [catalogo]);
  const portada = useMemo(() => elegirPortada(catalogo.productos), [catalogo.productos]);

  const piedras = PIEDRAS.filter((p) => !intencion || p.intenciones.includes(intencion)).slice(0, PIEDRAS_A_MOSTRAR);

  return (
    <div className="Inicio">
      <title>Akash Store Perú | Cuarzos, joyería de plata e inciensos</title>

      {/* ===== Portada ===== */}
      <section className="Inicio__portada" aria-labelledby="inicio-titulo">
        <div className="Inicio__portadaTexto">
          <p className="Inicio__antetitulo">Akash Store Perú · Piedras naturales</p>
          <h1 id="inicio-titulo" className="Inicio__titulo">
            Cada piedra guarda <em>una intención</em>
          </h1>
          <p className="Inicio__entrada">
            Cuarzos, joyería de plata e inciensos elegidos a mano. Pulseras, colgantes y anillos de piedra
            natural para acompañar lo que buscas: calma, protección, abundancia o amor propio.
          </p>
          <div className="Inicio__acciones">
            <a href="#piedras" className="Inicio__boton">Conoce las piedras</a>
            <Link to="/catalogo" className="Inicio__boton Inicio__boton--secundario">Ver catálogo</Link>
          </div>
        </div>

        <figure className="Inicio__lamina">
          {portada ? (
            <Link to={`/catalogo/${portada.id}`} className="Inicio__marco" aria-label={`Ver ${portada.nombre}`}>
              {/* Es lo primero que se ve: se pide con prioridad alta (T-11) */}
              <img src={portada.foto_principal} alt="" width="600" height="600" fetchPriority="high" decoding="async" />
            </Link>
          ) : (
            <div
              className={`Inicio__marco ${catalogo.fase === 'cargando' ? 'Inicio__marco--cargando' : ''}`}
              aria-hidden="true"
            >
              {catalogo.fase !== 'cargando' && <img src={PLACEHOLDER} alt="" width="600" height="600" />}
            </div>
          )}
          {portada && <figcaption className="Inicio__pie">Lámina I — {portada.nombre}</figcaption>}
        </figure>
      </section>

      <hr className="Inicio__linea" />

      {/* ===== I · Lo que vendemos ===== */}
      <section className="Inicio__seccion" aria-labelledby="inicio-categorias">
        <div className="Inicio__encabezado Inicio__encabezado--doble">
          <div>
            <p className="Inicio__antetitulo">I · Lo que vendemos</p>
            <h2 id="inicio-categorias" className="Inicio__subtitulo">
              {numeroEnLetras(categorias.length)} {categorias.length === 1 ? 'familia' : 'familias'} de piezas
            </h2>
          </div>
          <p className="Inicio__parrafo">
            Todas nuestras piezas llevan piedra natural o acompañan su uso. Puedes elegir el producto y, dentro
            de él, la piedra que más te llame.
          </p>
        </div>

        <ul className="Inicio__categorias">
          {categorias.map((c, indice) => (
            <li key={c.slug}>
              {/* Abre el catálogo ya filtrado por esa categoría (HU007) */}
              <Link to={`/catalogo?categoria=${c.slug}`} className="Inicio__categoria">
                <span className="Inicio__numero" aria-hidden="true">{String(indice + 1).padStart(2, '0')}</span>
                <h3 className="Inicio__categoriaNombre">{c.nombre}</h3>
                {c.texto && <p className="Inicio__categoriaTexto">{c.texto}</p>}
                <span className="Inicio__precio">{c.precio ?? (catalogo.fase === 'cargando' ? ' ' : 'Ver piezas')}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ===== II · Para qué sirve cada piedra ===== */}
      <section id="piedras" className="Inicio__banda" aria-labelledby="inicio-piedras">
        <div className="Inicio__encabezado">
          <p className="Inicio__antetitulo">II · Para qué sirve cada piedra</p>
          <h2 id="inicio-piedras" className="Inicio__subtitulo">Elige por intención</h2>
          <p className="Inicio__parrafo">
            Te mostramos las tres piedras más vendidas; toca una intención para ver las favoritas para ella. Lo
            que contamos aquí son creencias tradicionales atribuidas a cada piedra, no promesas de salud.
          </p>
        </div>

        <div className="Inicio__intenciones" role="group" aria-label="Filtrar piedras por intención">
          {INTENCIONES.map((nombre) => (
            <button
              key={nombre}
              type="button"
              className="Inicio__intencion"
              aria-pressed={intencion === nombre}
              onClick={() => setIntencion((actual) => (actual === nombre ? null : nombre))}
            >
              {nombre}
            </button>
          ))}
        </div>

        <div className="Inicio__ranking" aria-live="polite">
          <div className="Inicio__rankingCabecera">
            <h3 className="Inicio__rankingTitulo">{intencion ? `Para ${intencion.toLowerCase()}` : 'Nuestras favoritas'}</h3>
            <span className="Inicio__antetitulo">Las más vendidas</span>
          </div>

          <ul className="Inicio__piedras">
            {piedras.map((p, indice) => (
              <li key={p.nombre} className="Inicio__piedra">
                <span className="Inicio__puesto">Nº {indice + 1}</span>
                <div className="Inicio__piedraCabecera">
                  <span className="Inicio__gema" aria-hidden="true">
                    <IconoGema />
                  </span>
                  <h4 className="Inicio__piedraNombre">{p.nombre}</h4>
                </div>
                <p className="Inicio__piedraTexto">{p.texto}</p>
                <ul className="Inicio__etiquetas" aria-label="Intenciones">
                  {p.intenciones.map((i) => (
                    <li key={i} className={`Inicio__etiqueta ${i === intencion ? 'Inicio__etiqueta--activa' : ''}`}>
                      {i}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>

        <div className="Inicio__mas">
          <p className="Inicio__masTexto">Muchas más en nuestro catálogo</p>
          {/* Con una intención elegida, el enlace abre el catálogo filtrado por ella (HU008) */}
          <Link
            to={intencion ? `/catalogo?intencion=${slug(intencion)}` : '/catalogo'}
            className="Inicio__enlace"
          >
            {intencion ? `Ver piezas para ${intencion.toLowerCase()}` : 'Ver todas las piedras'}
            <IconoFlecha />
          </Link>
        </div>
      </section>

      {/* ===== III · Antes de comprar ===== */}
      <section className="Inicio__seccion Inicio__avisos" aria-labelledby="inicio-avisos">
        <div>
          <p className="Inicio__antetitulo">III · Antes de comprar</p>
          <h2 id="inicio-avisos" className="Inicio__subtitulo">Ninguna piedra es igual a otra</h2>
        </div>
        <div className="Inicio__aviso">
          <h3 className="Inicio__avisoTitulo">Pieza natural</h3>
          <p className="Inicio__parrafo">
            Cada piedra tiene forma, veta y brillo propios. La pieza que recibas puede variar un poco en color o
            tamaño respecto a la foto: es parte de su encanto.
          </p>
        </div>
        <div className="Inicio__aviso">
          <h3 className="Inicio__avisoTitulo">Envíos a domicilio</h3>
          <p className="Inicio__parrafo">
            Haz tu pedido desde el carrito y lo coordinamos por WhatsApp. Revisa las tarifas por distrito en{' '}
            <Link to="/envios">Envíos</Link>.
          </p>
        </div>
      </section>

      {/* ===== Cierre ===== */}
      <section className="Inicio__cierre" aria-labelledby="inicio-cierre">
        <span className="Inicio__cierreIcono" aria-hidden="true">
          <IconoGema tamano={28} />
        </span>
        <h2 id="inicio-cierre" className="Inicio__cierreTitulo">¿Ya sabes qué intención te acompaña?</h2>
        <p className="Inicio__parrafo Inicio__parrafo--centrado">
          Explora el catálogo, filtra por intención, categoría o precio y elige la tuya.
        </p>
        <Link to="/catalogo" className="Inicio__boton Inicio__boton--grande">
          Consigue tu piedra
          <IconoFlecha />
        </Link>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */

// Categorías con su texto y el precio más bajo del catálogo («Desde S/ 15»).
function armarCategorias({ fase, productos, categorias }) {
  if (fase !== 'listo' || categorias.length === 0) {
    // Mientras carga (o si falla): las categorías del proyecto, sin precio
    return CATEGORIAS_BASE.map((nombre) => ({ nombre, slug: slug(nombre), texto: TEXTOS_CATEGORIA[slug(nombre)], precio: null }));
  }
  return categorias.map((c) => {
    const suyos = productos.filter((p) => p.categoria_id === c.id);
    const precios = suyos.map((p) => aCentimos(p.precio)).filter((v) => v != null && v > 0);
    const minimo = precios.length > 0 ? Math.min(...precios) : null;
    // «Desde» si hay más de un precio o si algún producto ya tiene precios por variante
    const varios = new Set(precios).size > 1 || suyos.some((p) => p.precio_desde);
    return {
      nombre: c.nombre,
      slug: slug(c.nombre),
      texto: TEXTOS_CATEGORIA[slug(c.nombre)],
      precio: minimo == null ? null : `${varios ? 'Desde ' : ''}${soles(minimo / 100)}`,
    };
  });
}

// Foto de portada: el primer producto disponible con foto real (no la genérica).
function elegirPortada(productos) {
  return (
    productos.find((p) => p.disponible && p.foto_principal && !p.foto_generica) ??
    productos.find((p) => p.foto_principal && !p.foto_generica) ??
    null
  );
}

function IconoGema({ tamano = 22 }) {
  return (
    <svg viewBox="0 0 24 24" width={tamano} height={tamano} aria-hidden="true">
      <path
        d="M6 3h12l4 6-10 13L2 9Z M11 3 8 9l4 13 4-13-3-6 M2 9h20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconoFlecha() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M5 12h14 M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default HomePage;
