import { useRef, useState } from 'react';
import EnlacePedidoMayor from '../../components/Carrito/EnlacePedidoMayor.jsx';
import SelectorCantidad from '../../components/Carrito/SelectorCantidad.jsx';
import { useCarrito } from '../../context/carritoContext.js';
import { agregarAlCarrito } from '../../services/carritoService.js';
import { MAX_POR_LINEA } from '../../utils/carrito.js';
import { soles } from '../../utils/formato.js';
import { AVISAME_VISIBLE } from '../../services/avisameService.js';
import AvisameAgotada from './AvisameAgotada.jsx';
import BotonWhatsApp from './BotonWhatsApp.jsx';

// ¿Qué se elige en este producto? El backend no lo indica, así que se deduce de la
// categoría. Si algún día la API trae un campo "tipo_variante", basta con usarlo aquí.
function queSeElige(categoria = '') {
  if (/incienso|aroma|roll ?on|spray|vela|sahumerio/i.test(categoria)) return { singular: 'aroma', articulo: 'el' };
  if (/anillo|pulsera|collar|arete|dije|cuarzo|piedra|joya/i.test(categoria)) return { singular: 'piedra', articulo: 'la' };
  return { singular: 'opción', articulo: 'una' };
}

const unidades = (n) => (n === 1 ? '1 unidad' : `${n} unidades`);

// Precio, disponibilidad, selector de variante, cantidad, propiedades y botón de compra (HU028 + HU009).
function CompraProducto({ ficha }) {
  const { abrir: abrirCarrito } = useCarrito();
  const [elegidaId, setElegidaId] = useState(null);
  const [cantidad, setCantidad] = useState(1); // HU009: cuántas unidades agregar

  const [agotadasAhora, setAgotadasAhora] = useState([]); // se agotaron mientras se miraba la ficha (E7)
  const [preciosNuevos, setPreciosNuevos] = useState({}); // precio vigente informado por el servidor
  const [faltaElegir, setFaltaElegir] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo: 'exito' | 'error', texto, whatsapp? }
  const [enviando, setEnviando] = useState(false);
  const grupoRef = useRef(null);

  // Las variantes con lo último que se sabe de ellas
  const variantes = ficha.variantes.map((v) => ({
    ...v,
    precio: preciosNuevos[v.id] ?? v.precio,
    disponible: v.disponible && !agotadasAhora.includes(v.id),
  }));

  // E5: sin variantes reales (solo «Única») no hay selector
  const conSelector = ficha.tiene_variantes && variantes.length > 0;
  const elegida = conSelector
    ? variantes.find((v) => v.id === elegidaId) ?? null
    : variantes[0] ?? null;

  // E9: si ninguna variante tiene existencias, el producto está agotado
  const agotado = !variantes.some((v) => v.disponible);
  const preciosDistintos = new Set(variantes.map((v) => Number(v.precio))).size > 1;
  const tipo = queSeElige(ficha.categoria);

  function elegir(id) {
    setElegidaId(id);
    setFaltaElegir(false);
    setAviso(null);
  }

  async function agregar() {
    setAviso(null);

    // Escenario 1: la selección es obligatoria
    if (!elegida) {
      setFaltaElegir(true);
      grupoRef.current?.querySelector('input:not(:disabled)')?.focus();
      return;
    }

    setEnviando(true);
    try {
      const resultado = await agregarAlCarrito({ ficha, variante: elegida, cantidad });

      if (resultado.ok) {
        const { item, precioAnterior } = resultado;
        if (precioAnterior) {
          setPreciosNuevos((previos) => ({ ...previos, [elegida.id]: item.precio }));
        }
        setAviso({
          tipo: 'exito',
          texto:
            `Agregado al carrito: ${item.producto}${item.variante ? ` — ${item.variante}` : ''}` +
            ` (${unidades(item.cantidad)} en tu carrito).` +
            (precioAnterior ? ` El precio se actualizó a ${soles(item.precio)}.` : ''),
        });
        setCantidad(1);
        abrirCarrito(); // HU009 Esc. 1: se ve el pedido con el total actualizado
        return;
      }

      // E7: el servidor dice que ya no hay stock → se marca como agotada y no se agrega
      if (resultado.estado === 'agotado' || resultado.estado === 'no_disponible') {
        setAgotadasAhora((previas) => [...previas, elegida.id]);
        setElegidaId(null);
        const quedanOtras = variantes.some((v) => v.disponible && v.id !== elegida.id);
        setAviso({
          tipo: 'error',
          texto: conSelector
            ? `Lo sentimos, ${elegida.nombre} se acaba de agotar y no se agregó al carrito.` +
              (quedanOtras ? ` Elige otra ${tipo.singular}.` : '')
            : 'Lo sentimos, este producto se acaba de agotar y no se agregó al carrito.',
        });
        return;
      }

      // HU009 Esc. 3: no se agrega y se indica cuántas unidades hay
      if (resultado.estado === 'stock_insuficiente') {
        const { cantidadMaxima, enCarrito } = resultado;
        const disponibles = `Solo ${cantidadMaxima === 1 ? 'hay 1 unidad disponible' : `hay ${cantidadMaxima} unidades disponibles`}`;
        setAviso({
          tipo: 'error',
          texto: enCarrito > 0
            ? `${disponibles} y ya ${enCarrito === 1 ? 'tienes 1' : `tienes ${enCarrito}`} en tu carrito.`
            : `${disponibles}. Elige una cantidad menor.`,
        });
        return;
      }

      // HU009 E6: máximo 10 por producto; para más, WhatsApp
      if (resultado.estado === 'limite') {
        const { enCarrito } = resultado;
        setAviso({
          tipo: 'error',
          texto:
            `Puedes llevar hasta ${MAX_POR_LINEA} unidades por producto` +
            (enCarrito > 0 ? ` y ya tienes ${enCarrito} en tu carrito.` : '.'),
          whatsapp: true,
        });
        return;
      }

      if (resultado.estado === 'lineas') {
        setAviso({
          tipo: 'error',
          texto: 'Tu carrito ya tiene 50 productos distintos. Envía ese pedido y luego arma uno nuevo.',
        });
      }
    } catch (error) {
      console.error('Agregar al carrito:', error);
      setAviso({
        tipo: 'error',
        texto: 'No pudimos confirmar la disponibilidad. Revisa tu conexión e inténtalo de nuevo.',
      });
    } finally {
      setEnviando(false);
    }
  }

  // Precio: el de la variante elegida; si aún no se elige, el del producto
  const precioMostrado = elegida ? elegida.precio : ficha.precio;
  const mostrarDesde = !elegida && ficha.precio_desde;

  let textoBoton = 'Agregar al carrito';
  if (agotado) textoBoton = 'Agotado';
  else if (enviando) textoBoton = 'Confirmando disponibilidad…';

  return (
    <div className="Compra">
      <p className="Ficha__precio">
        {mostrarDesde && <span className="Ficha__desde">Desde </span>}
        {soles(precioMostrado)}
      </p>

      <p className={`Ficha__estado ${agotado ? 'Ficha__estado--agotado' : ''}`}>
        {agotado ? 'Agotado' : 'Disponible'}
      </p>

      {conSelector && (
        <fieldset
          ref={grupoRef}
          className={`Selector ${faltaElegir ? 'campo-invalido' : ''}`}
          aria-invalid={faltaElegir || undefined}
          aria-describedby={faltaElegir ? 'selector-error' : undefined}
        >
          <legend className="Selector__titulo">
            Elige {tipo.articulo} {tipo.singular}
            {elegida && <span className="Selector__elegida">: {elegida.nombre}</span>}
          </legend>

          <div className="Selector__opciones">
            {variantes.map((v) => (
              <label
                key={v.id}
                className={[
                  'Selector__opcion',
                  v.id === elegidaId ? 'Selector__opcion--elegida' : '',
                  v.disponible ? '' : 'Selector__opcion--agotada',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name={`variante-${ficha.id}`}
                  value={v.id}
                  checked={v.id === elegidaId}
                  disabled={!v.disponible} /* Escenario 2: la agotada no se puede elegir */
                  onChange={() => elegir(v.id)}
                />
                <span className="Selector__nombre">{v.nombre}</span>
                {preciosDistintos && v.disponible && (
                  <span className="Selector__precio">{soles(v.precio)}</span>
                )}
                {!v.disponible && <span className="Selector__agotada">Agotado</span>}
              </label>
            ))}
          </div>

          {faltaElegir && (
            <p id="selector-error" className="CampoError" role="alert">
              Elige {tipo.articulo} {tipo.singular} antes de
              agregar al carrito.
            </p>
          )}
        </fieldset>
      )}

      {/* Intenciones de la piedra elegida (HU005): sin intenciones, la sección no aparece */}
      {(elegida?.intenciones ?? []).length > 0 && (
        <section className="Intenciones" aria-labelledby="intenciones-titulo">
          <h2 id="intenciones-titulo" className="Intenciones__titulo">
            {conSelector ? `Intenciones · ${elegida.nombre}` : 'Intenciones'}
          </h2>
          <ul className="Intenciones__lista">
            {elegida.intenciones.map((intencion) => (
              <li key={intencion} className="Intenciones__item">{intencion}</li>
            ))}
          </ul>
        </section>
      )}

      {/* Escenario 3: propiedades de la variante elegida (se anuncian al cambiar) */}
      <div className="Compra__propiedades" aria-live="polite">
        {elegida?.propiedades ? (
          <section className="Propiedades" aria-labelledby="propiedades-titulo">
            <h2 id="propiedades-titulo" className="Propiedades__titulo">
              {conSelector ? `Propiedades atribuidas · ${elegida.nombre}` : 'Propiedades atribuidas'}
            </h2>
            <p>{elegida.propiedades}</p>
          </section>
        ) : (
          conSelector && !elegida && !agotado && variantes.some((v) => v.propiedades || (v.intenciones ?? []).length > 0) && (
            <p className="Compra__pista">
              Elige {tipo.articulo} {tipo.singular} para ver sus
              propiedades.
            </p>
          )
        )}
      </div>

      {/* HU009: cantidad a agregar (E5: inválida → se rechaza y queda la anterior; E6: máximo 10) */}
      {!agotado && (
        <SelectorCantidad
          id={`cantidad-${ficha.id}`}
          valor={cantidad}
          onCambiar={(nueva) => {
            setCantidad(nueva);
            setAviso(null);
          }}
          onError={({ tipo, error }) =>
            setAviso({
              tipo: 'error',
              texto: tipo === 'limite' ? error : `${error} Se mantiene la cantidad anterior (${cantidad}).`,
              whatsapp: tipo === 'limite',
            })
          }
          ocupado={enviando}
        />
      )}

      <button
        type="button"
        className="Compra__boton"
        onClick={agregar}
        disabled={agotado || enviando} /* E9: todo agotado → botón deshabilitado */
        aria-busy={enviando || undefined}
      >
        {textoBoton}
      </button>

      <BotonWhatsApp
        producto={ficha.nombre}
        idProducto={ficha.id}
        variante={conSelector && elegida ? elegida.nombre : null}
        sinElegir={conSelector && !elegida}
        agotado={agotado}
      />

      {/* HU022: «Avísame» solo si hay variantes agotadas (E5) */}
      {AVISAME_VISIBLE && <AvisameAgotada variantes={variantes} conSelector={conSelector} tipo={tipo} />}

      {aviso && (
        <p
          className={`Compra__aviso Compra__aviso--${aviso.tipo}`}
          role={aviso.tipo === 'error' ? 'alert' : 'status'}
        >
          {aviso.texto}
          {aviso.whatsapp && (
            <>
              {' '}
              <EnlacePedidoMayor producto={ficha.nombre} variante={conSelector ? elegida?.nombre : null} />
            </>
          )}
        </p>
      )}
    </div>
  );
}

export default CompraProducto;
