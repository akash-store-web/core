import { useState } from 'react';
import {
  CODIGO_MAX,
  COURIERS_SUGERIDOS,
  COURIER_MAX,
  armarAvisoEnvio,
  enlaceAvisoClienta,
  tieneAviso,
} from '../../../utils/pedidosAdmin.js';

// HU039: «Avisar a la clienta» cómo va su envío (Enviado) o que ya se entregó (Entregado).
// E3: en pendiente, confirmado o cancelado no aparece.
// Solo frontend: courier y código viven en este formulario y en el mensaje; no se guardan.
function AvisoClienta({ pedido }) {
  const [courier, setCourier] = useState('');
  const [codigo, setCodigo] = useState('');

  if (!tieneAviso(pedido.estado)) return null;

  const enviado = pedido.estado === 'enviado';
  const mensaje = armarAvisoEnvio({ pedido, courier, codigo });
  const enlace = enlaceAvisoClienta({ pedido, courier, codigo });

  return (
    <section className="PedidoAdmin__tarjeta AvisoClienta" aria-labelledby="aviso-clienta-titulo">
      <h2 id="aviso-clienta-titulo" className="PedidoAdmin__subtitulo">
        {enviado ? 'Avisar que salió' : 'Avisar la entrega'}
      </h2>

      {enviado && (
        <>
          <p className="AvisoClienta__ayuda">
            Si va por courier (por ejemplo, a provincia), escribe el courier y el código de seguimiento.
            En Lima con motorizado puedes dejarlos vacíos.
          </p>
          <div className="AvisoClienta__campos">
            <div className="AvisoClienta__campo">
              <label htmlFor="aviso-courier">
                Courier <span className="AvisoClienta__opcional">(opcional)</span>
              </label>
              <input
                id="aviso-courier"
                type="text"
                list="aviso-couriers"
                autoComplete="off"
                maxLength={COURIER_MAX}
                placeholder="Por ejemplo: Shalom"
                value={courier}
                onChange={(e) => setCourier(e.target.value)}
              />
              <datalist id="aviso-couriers">
                {COURIERS_SUGERIDOS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="AvisoClienta__campo">
              <label htmlFor="aviso-codigo">
                Código de seguimiento <span className="AvisoClienta__opcional">(opcional)</span>
              </label>
              <input
                id="aviso-codigo"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={CODIGO_MAX}
                placeholder="Por ejemplo: 7Y4K-2291"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {/* Vista previa: la propietaria ve exactamente lo que se enviará */}
      <div className="AvisoClienta__previa">
        <p className="AvisoClienta__previaTitulo">Mensaje que se enviará</p>
        <p className="AvisoClienta__mensaje" aria-live="polite">{mensaje}</p>
      </div>

      {enlace ? (
        <a className="PedidoAdmin__whatsapp" href={enlace} target="_blank" rel="noopener noreferrer">
          Avisar a la clienta
        </a>
      ) : (
        <p className="PedidoAdmin__falta" role="status">
          El celular guardado en el pedido no es válido, así que no se puede abrir WhatsApp.
        </p>
      )}
      <p className="PedidoAdmin__nota">
        Se abre WhatsApp con el mensaje listo; revísalo y envíalo desde ahí. El courier y el código no se guardan.
      </p>
    </section>
  );
}

export default AvisoClienta;
