# API de Akash Store — guía para el frontend

Backend FastAPI. Esta guía resume el contrato; la referencia interactiva siempre actualizada está en **`/docs`** (Swagger).

| Entorno | URL base | Swagger |
|---|---|---|
| Producción (Render) | `https://akash-store-api.onrender.com` | [/docs](https://akash-store-api.onrender.com/docs) |
| Local | `http://localhost:8000` | [/docs](http://localhost:8000/docs) |

**Postman.** En `docs/postman/` están la colección (`AkashStore.postman_collection.json`) y dos entornos (Render y Local). En Postman: **Import** → arrastra los tres archivos → elige el entorno → completa `email` y `password` en la columna *Current value* (así no se exportan) → ejecuta **0. Estado** y luego **1. Auth / Login**: el token se guarda solo y las carpetas del panel lo usan. Las peticiones marcadas con ⚠️ escriben en la base del entorno elegido (en Render, la real).

En el frontend la URL base viene de `VITE_API_URL`. Render gratuito "duerme" tras 15 min sin uso: la primera petición puede tardar ~50 s; muestren un estado de carga y no lo traten como error.

---

## Cambios para el frontend (Sprint 3, catálogo)

Backend de AKASH-180, 168, 175, 164, 172, 190 y el 409 de HU034 E8. Todo es **aditivo** (campos y rutas nuevas) salvo donde se indica ⚠️.

| # | Historia · subtarea | Pantalla | Cambio en la API | Qué hacer en el frontend |
|---|---|---|---|---|
| 1 | HU008 · AKASH-181 | Panel: formulario de la piedra | `GET /admin/intenciones` (selector, activas e inactivas) y `PUT /admin/variantes/{vid}/intenciones` con `{"intencion_ids": [1, 4]}` (reemplaza; 0 a 5). `VarianteOut` trae `intenciones: [{id, nombre}]`. | Selector múltiple con máximo 5 por piedra; marcar lo que trae `intenciones`; mostrar `detail` del `422`. Las inactivas no se ofrecen. |
| 2 | HU008 · AKASH-182 | Catálogo: filtro por intención | `GET /catalogo?intencion_id=4` (combinable con todo). `GET /catalogo/intenciones` → `[{id, nombre, productos}]`. | Pintar el filtro con `/catalogo/intenciones`. Si una búsqueda da `[]`, sugerir las intenciones con `productos > 0` (E7). |
| 3 | HU005 · AKASH-169 | Ficha | Cada `variantes[]` trae `intenciones: ["Calma y paz interior", "Protección"]` (texto plano; `[]` si no tiene). | Mostrar las intenciones de la piedra elegida; si la lista está vacía, no mostrar la sección. |
| 4 | HU007 · AKASH-176 | Catálogo: filtro por precio | `precio_min` / `precio_max` (0 a 9999.99, opcionales). `422` si son inválidos o si mín > máx ("El precio mínimo no puede ser mayor que el máximo"). ⚠️ `categoria_id` inexistente ya **no** devuelve `[]`: se ignora y sale el catálogo completo. | Validar en el formulario (no negativos, mín ≤ máx) y mostrar `detail` del `422`. |
| 5 | HU004 · AKASH-165 / 166 | Panel: fotos · Ficha | `PATCH /admin/productos/{id}/imagenes/{iid}/escala` con `{"es_referencia_escala": true}` (la anterior se desmarca sola; `false` la quita). Responde la lista de imágenes. | Botón "Foto de escala" en cada foto; en la ficha, destacar la imagen con `es_referencia_escala: true` (ya venía). |
| 6 | HU006 · AKASH-173 | Ficha · Carrito | Ficha: `aviso_pieza_natural` (texto o `null`). Carrito: `aviso_pieza_natural: {"texto", "productos": [...]}` o `null`, una sola vez. | Mostrar el texto **como texto plano** (no HTML). En el resumen, un solo aviso con la lista de productos. |
| 7 | HU009 · AKASH-188 | Carrito | ⚠️ `cantidad` por línea ahora **1 a 10** (`422` desde 11). Si la misma variante suma más de 10 en varias líneas → `estado: "limite"`, `cantidad_maxima = min(10, disponible)`. | Tope 10 en el selector de cantidad; tratar `limite` como `stock_insuficiente` (ofrecer `cantidad_maxima`) y mostrar `mensaje` (invita a WhatsApp). |
| 8 | HU009 · AKASH-189 | Carrito | Cada ítem acepta `precio_visto` (el precio guardado al agregarlo). Si cambió: `precio_cambio: true`, `precio_anterior: "45.00"` y `mensaje`; **no bloquea**. | Enviar `precio_visto`; si `precio_cambio`, mostrar `mensaje` y actualizar el precio guardado con `precio_unitario`. Calcular siempre con `precio_unitario`. |
| 9 | HU034 E8 | Panel: ajuste de stock | El `409` dice el stock actual: "Las existencias no pueden quedar en negativo: hay 3 unidades". | Nada: ya se muestra `detail`. |

**Base de datos:** requiere las tablas `intencion` y `variante_intencion` (`docs/sql/2026-11_sprint3_intenciones.sql`), ya ejecutado y verificado en Supabase el 12/11/2026. Nueva variable opcional en Render: `AVISO_PIEZA_NATURAL` (si no se define, se usa el texto por defecto).

---

## Cambios para el frontend (T-07 y escenarios de error del Sprint 2, nov-2026)

Lo que Jeremies (y Litzy en el carrito) deben ajustar. Nada de esto rompe una llamada que hoy funciona, salvo donde se indica ⚠️.

| # | Pantalla | Cambio en la API | Qué hacer en el frontend |
|---|---|---|---|
| 1 | Login | `429` tras 5 intentos fallidos en 15 min por correo (`detail` en español con los minutos que faltan; header `Retry-After` en segundos). Contraseña vacía → `422`. | Mostrar `detail` tal cual; no reintentar solo. Ojo: hoy `http.js` trata cualquier 401 como sesión vencida, pero el login usa su propio `fetch`. |
| 2 | Restablecer / cambiar contraseña | La nueva exige mínimo 8 caracteres, **al menos una letra y un número** (`422`). | Validar lo mismo en el formulario y mostrar el mensaje. |
| 3 | Compras | ⚠️ `409` con **`detail` objeto**: `{"mensaje": "...", "avisos": ["Línea 1 (...): ..."]}` si hay costo 0.00 o mayor al precio de venta. | Mostrar los avisos y, si la propietaria confirma, reenviar el mismo cuerpo con `"confirmar_avisos": true`. `mensajeDeError` debe aceptar `detail` objeto. |
| 4 | Compras | Nuevo `tipo_comprobante: "sin_comprobante"`: no se envía `numero_comprobante`; el backend asigna `SC-0001`… La **factura exige RUC** (`422`). | Ocultar el número cuando sea "sin comprobante" (AKASH-152) y marcar el RUC obligatorio en factura. |
| 5 | Compras | `422` si una variante está desactivada. | Listar solo variantes con `activa: true` en el selector. |
| 6 | Envíos | ⚠️ `PUT /admin/zonas-envio/{id}/distritos` ya **no mueve en silencio** distritos de otra zona: `409` con `detail = {"mensaje", "distritos": [{"id","nombre","zona_envio_id","zona_actual"}]}`. | Preguntar "¿Mover estos distritos?" y reenviar con `"confirmar_traslado": true`. |
| 7 | Envíos | Al desactivar una zona (`activa: false`), la respuesta trae `distritos_sin_cobertura: n`. Nombre de zona único (`409`) y de 3 a 60 caracteres; costo ≤ 999.99. | Mostrar "n distritos quedan sin envío". |
| 8 | Variantes | `DELETE` de una variante con historial (movimientos, compras o pedidos) **ya no da 409**: responde `200` con `{"desactivada": true, "variante": {...}, "detail": "..."}`. Sin historial, `204` como antes. `VarianteOut` trae `activa`. `PUT` acepta `activa` opcional (reactivar). | Mostrar el aviso de `detail`; pintar las inactivas como "Retirada" con botón Reactivar (`PUT` con `"activa": true`). |
| 9 | Variantes | Nombre único dentro del producto (`409`) y máximo 30 activas (`422`). | Mostrar `detail`. |
| 10 | Producto | `actualizado_en` en la respuesta de `GET/PUT /admin/productos/{id}`. El `PUT` lo acepta **opcional**: si se envía y otra persona guardó antes → `409`. | Guardar el `actualizado_en` del GET y enviarlo en el PUT; ante `409`, ofrecer recargar. Si no se envía, todo sigue igual. |
| 11 | Producto | Nombre único dentro de la categoría (`409`, el `detail` trae el nombre y el id del existente). Precio ≤ 9,999.99; descripción ≤ 1000. | Mostrar `detail`; poner `max` en los campos. |
| 12 | Fotos | `409` al borrar la única foto de un producto publicado si `PUBLICAR_EXIGE_FOTO=true`. | Mostrar `detail`. |
| 13 | Carrito | Una variante desactivada llega como `estado: "no_disponible"` con `mensaje` "Esta variante ya no está disponible; quítala del pedido". | Nada nuevo: ya se maneja `no_disponible`. |

---

## Convenciones

**Autenticación.** Las rutas `/admin/*` y `PUT /auth/contrasena` exigen el header:

```
Authorization: Bearer <access_token>
```

El token dura **30 minutos**. Si cualquier ruta responde `401`, borren el token y redirijan al login (HU023: "la sesión se cierra por inactividad"). El catálogo, `/envio/*` y el resto de `/auth/*` son públicos.

**Montos.** Precios y costos llegan como **texto con 2 decimales**: `"25.00"`. No se usan números para no perder centavos. Para mostrarlos:

```js
const soles = (monto) => `S/ ${Number(monto).toFixed(2)}`;
```

Al enviar montos, manden texto (`"25.00"`) o número (`25`); máximo 2 decimales.

**Errores.** Siempre vienen en `detail`:

| Código | Significado | Forma de `detail` |
|---|---|---|
| 400 | Petición no válida (p. ej. enlace vencido) | texto |
| 401 | Sin token, token vencido o credenciales inválidas | texto |
| 404 | No existe (o, en el catálogo, no está publicado) | texto |
| 409 | Choca con una regla del negocio | texto, listo para mostrar; **objeto** `{"mensaje", ...}` cuando hay que confirmar (avisos de compra, traslado de distritos) |
| 413 / 415 | Foto muy grande / formato no permitido | texto |
| 422 | Validación de campos | **lista** (ver abajo) o texto |
| 429 | Demasiados intentos de login (bloqueo de 15 min) | texto con los minutos restantes |
| 502 | Falló un servicio externo (Storage) | texto |

Un `422` de validación trae una lista; `loc[1]` es el campo con el problema:

```json
{"detail": [{"type": "missing", "loc": ["body", "precio_base"], "msg": "Field required"}]}
```

```js
const mensaje = (detail) => Array.isArray(detail) ? detail.map(e => `${e.loc.at(-1)}: ${e.msg}`).join("\n") : detail;
```

**Fotos que aún no existen.** `foto_principal` **nunca viene vacía**: si el producto no tiene fotos reales, el backend envía la URL de la imagen genérica (800×800, en Supabase Storage) y `foto_generica: true`. Úsenla directo en el `<img>`. Usos de la bandera:
- En el panel, mostrar un aviso "Falta subir fotos" cuando `foto_generica` sea `true`.
- `imagenes` (lista de fotos reales) sí puede venir vacía: en la galería de la ficha, si está vacía, muestren solo `foto_principal`.
- Como respaldo si una URL falla al cargar, el repo trae la misma imagen en `frontend/public/placeholder-producto.webp`:
  `<img src={p.foto_principal} onError={(e) => (e.currentTarget.src = "/placeholder-producto.webp")} />`

---

## Autenticación (`/auth`)

### `POST /auth/login`
```json
// petición
{"email": "duena@ejemplo.com", "password": "clave-segura"}
// 200
{"access_token": "eyJhbGciOi...", "token_type": "bearer"}
// 401 — mismo mensaje si falla el correo o la contraseña
{"detail": "Credenciales inválidas"}
// 422 — correo con formato inválido o contraseña vacía (no consulta la base)
// 429 — 5 intentos fallidos en 15 min con ese correo (aunque luego llegue la contraseña correcta)
{"detail": "Demasiados intentos fallidos; vuelve a intentarlo en 15 minutos o recupera tu contraseña"}
```
El bloqueo es por correo y dura 15 minutos desde el quinto fallo; un login correcto (antes del bloqueo) reinicia el contador. Trae el header `Retry-After` (segundos).
**Limitación conocida:** el contador vive en la memoria del servidor; si Render reinicia o redespliega, se pierde (se vuelve a empezar de cero).

### `POST /auth/recuperar` — "Olvidé mi contraseña" (HU024)
```json
// petición
{"email": "duena@ejemplo.com"}
// 202 — SIEMPRE la misma respuesta, exista o no el correo
{"detail": "Si el correo está registrado, te enviaremos un enlace para restablecer tu contraseña"}
```
El correo (Brevo) lleva un enlace a **`{FRONTEND_URL}/restablecer?token=...`**: el frontend necesita esa ruta.
Máximo **3 solicitudes por correo por hora**: desde la cuarta responde lo mismo (`202`) pero no envía correo (en memoria, igual que el bloqueo del login).

### `POST /auth/restablecer` — pantalla `/restablecer?token=...`
```json
// petición: el token sale de la URL
{"token": "eyJhbGciOi...", "nueva_contrasena": "nueva-clave-segura1"}
// 200
{"detail": "Contraseña actualizada; ya puedes iniciar sesión"}
// 400 — vencido (30 min), ya usado o inválido
{"detail": "El enlace no es válido o ya venció; solicita uno nuevo"}
```
Contraseña: mínimo 8 caracteres, **al menos una letra y un número**, máx. 72 bytes (si no, `422`).

### `PUT /auth/contrasena` 🔒 — cambiarla con la sesión iniciada
```json
{"actual": "clave-segura", "nueva": "nueva-clave-segura1"}   // misma política que /restablecer
// 200 {"detail": "Contraseña actualizada"}
// 400 "La contraseña actual no es correcta" | "La nueva contraseña debe ser distinta de la actual"
```

---

## Panel: productos 🔒 (HU014, HU016)

### `GET /admin/categorias`
Para el desplegable del formulario. `[{"id": 1, "nombre": "Boxes y kits", "orden": 1}, ...]` (7 categorías).

### `GET /admin/productos?q=&categoria_id=`
Listado del panel; `q` busca por nombre sin distinguir mayúsculas.
```json
[{"id": 1, "nombre": "Anillo de plata 925 con piedra", "categoria_id": 4, "categoria": "Anillos",
  "precio_base": "40.00", "publicado": true, "num_variantes": 2, "existencias_total": 4,
  "agotado": false, "foto_principal": "https://<ref>.supabase.co/storage/v1/object/public/productos/1/abc.jpg",
  "foto_generica": false}]
```

### `POST /admin/productos` → `201`
```json
{
  "categoria_id": 4,                       // obligatorio
  "nombre": "Anillo de plata 925 con piedra", // obligatorio, máx. 120
  "descripcion": "Anillo de plata 925 con piedra natural facetada.", // obligatorio, máx. 1000
  "precio_base": "40.00",                  // obligatorio, de 0.01 a 9999.99
  "material": "Plata 925",                 // opcional, máx. 80
  "medidas": "Piedra de 8 × 10 mm",        // opcional, máx. 80
  "peso_g": "12.50",                       // opcional, > 0
  "es_pieza_natural": true                 // opcional (false)
}
```
Responde el producto (`publicado: false`, `imagenes: []`, `actualizado_en`). `409` si ya hay un producto con ese nombre en la categoría (sin distinguir mayúsculas ni espacios extremos): `{"detail": "Ya existe un producto con ese nombre en la categoría: «Pulsera de cuarzo» (id 3)"}`. **Todo producto nace con una variante "Única"** que guarda su stock (HU027), y nace con **existencias 0**: el stock entra por compras (HU033) o ajustes (HU034).

### `GET /admin/productos/{id}` · `PUT /admin/productos/{id}`
`PUT` recibe los mismos campos que el `POST`. Ninguno de los dos cambia `publicado` ni las existencias (HU034).

**Edición simultánea (HU032 E10).** La respuesta trae `actualizado_en` (se renueva con cada cambio del producto, sus variantes, sus fotos o su publicación). El `PUT` acepta `actualizado_en` **opcional**:
```json
{"categoria_id": 4, "nombre": "...", "descripcion": "...", "precio_base": "42.00", "actualizado_en": "2026-11-01T15:30:00.123456Z"}
// 409 si otra persona guardó después de ese momento:
{"detail": "Otra persona modificó este producto mientras lo editabas; recarga para ver los cambios y vuelve a guardar"}
```
Si no se envía, no se valida (compatibilidad). `409` también si el nombre nuevo ya lo usa otro producto de la categoría.

### `PATCH /admin/productos/{id}/publicado` — interruptor Activo/Inactivo (HU016)
```json
{"publicado": true}
// 200: el producto actualizado
// 409: {"detail": "No se puede publicar: falta al menos una foto"}  (solo si PUBLICAR_EXIGE_FOTO=true)
// 409: {"detail": "No se puede publicar: falta al menos una variante activa"}
// 404 si el producto no existe · 422 si publicado no es true/false
```
Publicar dos veces seguidas no cambia nada (ni `actualizado_en`).
Despublicar siempre se permite y no borra nada. No existe borrado de productos.
La imagen genérica **no cuenta** como foto: con `PUBLICAR_EXIGE_FOTO=true` hace falta al menos una foto real.

---

## Panel: variantes 🔒 (HU027, HU015)

### `GET /admin/productos/{id}/variantes`
```json
[{"id": 1, "producto_id": 1, "nombre": "Amatista", "precio": "45.00", "precio_efectivo": "45.00",
  "existencias": 3, "agotado": false, "propiedades": "Se le atribuye calma.", "activa": true,
  "intenciones": [{"id": 4, "nombre": "Calma y paz interior"}, {"id": 1, "nombre": "Protección"}]},
 {"id": 2, "producto_id": 1, "nombre": "Turmalina negra", "precio": null, "precio_efectivo": "40.00",
  "existencias": 2, "agotado": false, "propiedades": null, "activa": false, "intenciones": []}]
```
`precio: null` = hereda el `precio_base`; muestren siempre `precio_efectivo`.
`intenciones` (HU008): las asignadas a la piedra, **solo activas**, por nombre. Se cambian con la ruta de abajo.
`activa: false` = variante **retirada**: tenía historial y se "eliminó". No se vende (el carrito la da como `no_disponible`), no se compra (`422` en compras) y no cuenta en `num_variantes` ni en `existencias_total` del listado; su historial se conserva.

### `POST /admin/productos/{id}/variantes` → `201` · `PUT /admin/productos/{id}/variantes/{vid}`
```json
// POST (nueva variante): nace con existencias 0
{"nombre": "Turmalina negra", "precio": null, "propiedades": null}
// PUT (editar, HU032): sin existencias; "activa" es opcional (true = reactivar, false = retirar; si no llega, no cambia)
{"nombre": "Turmalina negra", "precio": "42.00", "propiedades": "Se le atribuye protección.", "activa": true}
```
**Editar no cambia las existencias (HU032):** si el `PUT` trae `existencias`, se ignora. En la pantalla de edición muéstrenlas solo como lectura.
`nombre` obligatorio (máx. 80) y **único dentro del producto** (`409`; si la repetida está retirada, el mensaje sugiere reactivarla); `precio` de 0.01 a 9999.99 o `null`. Máximo **30 variantes activas** por producto (`422` al crear o reactivar la 31.ª). `409` si se intenta retirar la última activa.
**Tabla editable (AKASH-46):** la primera piedra se registra **renombrando la variante "Única"** con `PUT`; las demás con `POST`.

### `DELETE /admin/productos/{id}/variantes/{vid}` → `204` o `200`
- **Sin historial** → `204`: se borra.
- **Con movimientos de stock, compras o pedidos** → no se borra, **se desactiva** (HU027 E9, HU032 E8):
```json
// 200
{"desactivada": true,
 "variante": {"id": 2, "producto_id": 1, "nombre": "Turmalina negra", "precio": null, "precio_efectivo": "40.00",
              "existencias": 2, "agotado": false, "propiedades": null, "activa": false},
 "detail": "La variante tiene historial (stock, compras o pedidos): se desactivó en lugar de borrarse"}
```
- `409` si es la última variante **activa** del producto.

### Intenciones de la piedra (HU008)
Van por **variante**: cada piedra tiene de 0 a 5 intenciones (lista confirmada por la propietaria; la carga Diego en la base).

`GET /admin/intenciones` → selector del formulario, activas e inactivas, por nombre:
```json
[{"id": 2, "nombre": "Abundancia y prosperidad", "activa": true}, {"id": 1, "nombre": "Protección", "activa": true}]
```
`PUT /admin/variantes/{vid}/intenciones` → **reemplaza** el conjunto y responde lo asignado:
```json
// petición
{"intencion_ids": [1, 4, 4]}
// 200 (las repetidas se guardan una vez)
[{"id": 4, "nombre": "Calma y paz interior"}, {"id": 1, "nombre": "Protección"}]
```
- `[]` quita todas. Si la piedra tenía una intención ya desactivada, al guardar se quita.
- `422` "Máximo 5 intenciones por piedra" si llegan más de 5 **distintas** (E6).
- `422` "La intención 99 no existe" / "La intención «Buena suerte» (id 11) está desactivada" (E4). No se guarda nada.
- `404` si la variante no existe.

---

## Panel: stock por movimientos 🔒 (HU034)

**El stock ya no se edita a mano.** Productos y variantes nacen con existencias **0**; si `POST` o `PUT` traen `existencias`, se ignora. El stock cambia solo por movimientos:

| `tipo` | Origen |
|---|---|
| `inventario_inicial` | Stock que existía antes de HU034 (una sola vez, por script) |
| `compra` | Registro de una compra con comprobante (HU033) |
| `venta` | Pedido confirmado (HU010/HU018) |
| `ajuste` | Roto, perdido o mal contado; **motivo obligatorio** |

> Se retiró `PATCH /admin/variantes/{vid}/stock` (los botones +/− de HU015). En el panel se reemplaza por el formulario de ajuste (AKASH-124).

### `POST /admin/variantes/{vid}/ajustes` → `201`
```json
{"cantidad": -1, "motivo": "Se rompió al empacar"}   // cantidad entera con signo (− sale, + entra), ≠ 0 y hasta ±10000; motivo de 3 a 200 caracteres
// 201: el movimiento registrado
{"id": 8, "variante_id": 2, "variante": "Turmalina negra", "fecha": "2026-10-16T15:20:00Z", "tipo": "ajuste",
 "cantidad": -1, "saldo": 1, "motivo": "Se rompió al empacar", "compra_id": null, "pedido_numero": null,
 "usuario": "duena@ejemplo.com"}
// 409 {"detail": "Las existencias no pueden quedar en negativo: hay 3 unidades"} (HU034 E8: el stock actual)
// 422 sin motivo, cantidad 0, decimal o fuera de ±10000
```
Los movimientos **no se editan ni se borran**: `PUT`/`PATCH`/`DELETE` sobre `/ajustes` o `/movimientos` responden `405`. Para corregir un error se registra otro ajuste.

### `GET /admin/variantes/{vid}/movimientos` · `GET /admin/productos/{id}/movimientos`
Historial del más reciente al más antiguo, con el **saldo** después de cada movimiento. El del producto incluye todas sus variantes (cada fila trae `variante`). En una venta, `pedido_numero` dice qué pedido la originó; en una compra, `compra_id`.

---

## Panel: compras de mercadería 🔒 (HU033)

El stock **entra** por aquí: cada compra suma las existencias de sus variantes y deja un movimiento `compra` (HU034), todo en una sola transacción.

### `POST /admin/compras` → `201`
```json
{"proveedor": "Minerales del Sur",          // obligatorio, 2 a 120 caracteres
 "proveedor_ruc": "20512345678",            // 11 dígitos; OBLIGATORIO en factura, opcional en boleta
 "tipo_comprobante": "factura",             // "boleta" | "factura" | "sin_comprobante"
 "numero_comprobante": "F001-000123",       // obligatorio en boleta/factura; se guarda en mayúsculas
 "fecha": "2026-10-14",                     // fecha del comprobante; no puede ser futura
 "items": [{"variante_id": 1, "cantidad": 10, "costo_unitario": "12.50"},   // cantidad 1–10000; costo 0.00–9999.99
           {"variante_id": 2, "cantidad": 4,  "costo_unitario": "15.00"}],  // cada variante una sola vez
 "confirmar_avisos": false}                 // opcional: true = guardar aunque haya avisos
// 201: la compra con total ("185.00"), unidades (14), usuario e items con subtotal
// 409 {"detail": "Ese comprobante de ese proveedor ya está registrado; no se volvió a sumar el stock"}
// 409 con avisos (no se guarda nada) — ver abajo
// 422 campos inválidos, factura sin RUC, variante inexistente o desactivada (no se guarda nada)
```
**Sin comprobante (HU033 E6, AKASH-152).** Con `"tipo_comprobante": "sin_comprobante"` no se envía `numero_comprobante` (si llega, se ignora): el sistema asigna el siguiente correlativo interno **`SC-0001`, `SC-0002`…** (global, no por proveedor) dentro de la misma transacción.

**Avisos que piden confirmación (HU033 E9 y E10).** Si una línea tiene costo `0.00` o un costo mayor al precio de venta de la variante (`precio_efectivo`), la compra **no se guarda** y responde:
```json
// 409
{"detail": {"mensaje": "Revisa estos datos antes de guardar; si son correctos, vuelve a enviar con confirmar_avisos: true",
            "avisos": ["Línea 1 (Roll-on de cuarzo · Amatista): el costo unitario es 0.00; confirma si fue un obsequio o una muestra",
                       "Línea 2 (Roll-on de cuarzo · Citrino): el costo unitario 25.00 es mayor al precio de venta 20.00; confirma que no sea un error de digitación"]}}
```
Mostrar los avisos y, si la propietaria confirma, reenviar el mismo cuerpo con `"confirmar_avisos": true`.
El duplicado se detecta por proveedor + tipo + número, sin distinguir mayúsculas. El archivo del comprobante (foto o PDF) se adjunta aparte:

### `POST /admin/compras/{id}/comprobante` (AKASH-115)
`multipart/form-data` con el archivo en el campo **`archivo`**: JPG, PNG, WEBP o **PDF**, máx. 5 MB. Se guarda en un **bucket privado**; si la compra ya tenía comprobante, lo reemplaza. Responde la compra con `tiene_comprobante: true`.
```js
const datos = new FormData();
datos.append("archivo", archivo);
await fetch(`${API}/admin/compras/${id}/comprobante`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: datos });
```
Errores: `413` > 5 MB · `415` formato no permitido · `404` compra inexistente · `502` falló Storage.

### `GET /admin/compras/{id}/comprobante`
El bucket es privado, así que no hay URL fija: devuelve un **enlace temporal** para abrir el archivo.
```json
{"url": "https://<ref>.supabase.co/storage/v1/object/sign/comprobantes/compras/1/abc.pdf?token=...", "expira_en_segundos": 300}
```
Pídanlo al momento de abrirlo (no lo guarden): vence a los 5 minutos. `404` si la compra no tiene comprobante.

### `GET /admin/compras?proveedor=&desde=&hasta=` · `GET /admin/compras/{id}`
Listado del comprobante más reciente al más antiguo (`proveedor` busca por nombre; `desde` y `hasta` en formato `AAAA-MM-DD`) y detalle con sus líneas.

### `GET /admin/productos/{id}/compras` — trazabilidad (HU033 escenario 4)
Con qué compras ingresó el stock del producto:
```json
[{"compra_id": 2, "fecha": "2026-10-14", "proveedor": "Minerales del Sur", "tipo_comprobante": "factura",
  "numero_comprobante": "F001-000200", "variante_id": 2, "variante": "Citrino", "cantidad": 6, "costo_unitario": "14.00"}]
```

---

## Panel: fotos 🔒 (HU014, AKASH-42)

### `POST /admin/productos/{id}/imagenes` → `201`
`multipart/form-data` con **un archivo por petición** en el campo `foto`. JPG, PNG o WEBP, máx. 5 MB, máx. 5 por producto; la primera queda como principal.
```js
const datos = new FormData();
datos.append("foto", archivo);               // <input type="file" accept="image/jpeg,image/png,image/webp">
await fetch(`${API}/admin/productos/${id}/imagenes`, {
  method: "POST", headers: { Authorization: `Bearer ${token}` }, body: datos, // sin Content-Type: lo pone el navegador
});
// 201 {"id": 1, "url": "https://...jpg", "orden": 0, "es_principal": true, "es_referencia_escala": false}
```
Errores: `409` ya tiene 5 · `413` > 5 MB · `415` no es JPG/PNG/WEBP.

### `PATCH /admin/productos/{id}/imagenes/{iid}/principal` → lista de imágenes del producto
### `PATCH /admin/productos/{id}/imagenes/{iid}/escala` → lista de imágenes del producto (HU004)
`{"es_referencia_escala": true}` marca la foto que muestra el tamaño real (con una mano o una moneda).
**Máximo una por producto**: al marcar una nueva, la anterior se desmarca sola (E3). `false` la desmarca.
`404` si la imagen no pertenece a ese producto (E4). Si se elimina la foto de escala, el producto queda sin ninguna (E5).
### `DELETE /admin/productos/{id}/imagenes/{iid}` → `204` (si era la principal, pasa a serlo la siguiente)
`409` si es la **única foto** de un producto **publicado** y `PUBLICAR_EXIGE_FOTO=true` (sube otra antes o despublícalo). Con la regla apagada, o con el producto despublicado, se permite.

---

## Panel: envíos 🔒 (HU026)

| Ruta | Cuerpo | Nota |
|---|---|---|
| `GET /admin/zonas-envio` | — | `[{"id":1,"nombre":"Lima — motorizado","costo":"10.00","activa":true,"num_distritos":1,"distritos_sin_cobertura":null}]` |
| `POST /admin/zonas-envio` → 201 | `{"nombre":"Lima — motorizado","costo":"10.00","activa":true}` | nombre de 3 a 60 caracteres y **único** (`409`); `costo` de **0.01 a 999.99** (siempre se cobra envío: `0` o negativo → `422`; no existe envío gratis) |
| `PUT /admin/zonas-envio/{id}` | igual | `activa:false` deja de atender la zona sin borrarla; la respuesta trae `distritos_sin_cobertura` (cuántos distritos se quedan sin envío) |
| `PUT /admin/zonas-envio/{id}/distritos` | `{"distrito_ids":[1,2,3], "confirmar_traslado": false}` | pasa esos distritos a la zona; si alguno ya está en **otra** zona → `409` (ver abajo) |
| `GET /admin/distritos?zona_envio_id=&sin_zona=true` | — | `[{"id":1,"nombre":"Miraflores","zona_envio_id":1,"con_cobertura":true}]` |
| `POST /admin/distritos` → 201 | `{"nombre":"Miraflores","zona_envio_id":1}` | `409` si el nombre ya existe |
| `PUT /admin/distritos/{id}` | igual | `zona_envio_id:null` = sin cobertura |

Ya están cargados los 43 distritos de Lima y 7 del Callao, todos **sin zona** hasta definir costos.

**Distrito que ya está en otra zona (HU026 E8).** Un distrito pertenece a una sola zona; moverlo cambia su costo de envío, así que se pide confirmación. No se mueve nada hasta confirmar:
```json
// 409
{"detail": {"mensaje": "Estos distritos ya pertenecen a otra zona; para moverlos a esta, vuelve a enviar con confirmar_traslado: true",
            "distritos": [{"id": 7, "nombre": "Bellavista", "zona_envio_id": 1, "zona_actual": "Lima — motorizado"}]}}
```
Reenviar con `"confirmar_traslado": true` para moverlos. Los distritos sin zona o que ya son de esta zona no piden confirmación. `404` si la zona o algún distrito no existe.

---

## Panel: pedidos 🔒 (HU017)

**Estados del pedido** (decisión del PO del 10/11/2026: la venta se cierra por WhatsApp; el mismo texto viaja en `estado`):

| `estado` | Significado | Etiqueta sugerida |
|---|---|---|
| `pendiente` | La clienta lo envió por WhatsApp; **no** descuenta ni aparta stock | Pendiente |
| `confirmado` | La propietaria cobró y confirmó la venta; se descontó el stock (HU018) | Confirmado |
| `cancelado` | La clienta no concretó; si estaba confirmado, se devuelve el stock (HU018) | Cancelado |
| `enviado` | Despachado (HU018) | Enviado |
| `entregado` | Recibido por la clienta (HU018) | Entregado |

### `GET /admin/pedidos?estado=&q=` — bandeja
Del más reciente al más antiguo. `q` busca por número, nombre o teléfono; `estado` filtra (`422` si no es uno de la tabla).
```json
[{"id": 1, "numero": "P-0001", "fecha": "2026-11-12T15:20:00Z", "clienta": "Ana Prueba", "telefono": "911111111",
  "total": "140.00", "metodo_pago": "whatsapp", "estado": "pendiente", "num_items": 3}]
```

### `GET /admin/pedidos/{id}` — detalle
```json
{"id": 1, "numero": "P-0001", "fecha": "2026-11-12T15:20:00Z", "estado": "pendiente",
 "clienta": {"nombre": "Ana Prueba", "telefono": "911111111", "correo": null,
             "direccion": "Calle Ficticia 123", "referencia": null},
 "distrito": "Miraflores", "modalidad_entrega": "delivery",
 "items": [{"variante_id": 1, "producto_id": 1, "producto": "Anillo de plata 925 con piedra", "variante": "Amatista",
            "cantidad": 2, "precio_unitario": "45.00", "subtotal": "90.00"}],
 "subtotal": "130.00", "costo_envio": "10.00", "total": "140.00", "metodo_pago": "whatsapp",
 "historial": [{"estado": "pendiente", "fecha": "...", "usuario": null}]}
```
- `precio_unitario` es el **precio histórico** (el del momento del pedido), aunque el producto cambie de precio después.
- En `historial`, `usuario` es el email de quien hizo el cambio desde el panel; `null` = la clienta o el sistema.
- `correo`, `direccion` y `referencia` pueden venir en `null` (el pedido por WhatsApp no los exige).
- ⚠️ Ya no existen `tiene_comprobante`, `reserva_vence` ni `comprobante_url` (se descartó el pago en la web).
- Los datos de la clienta son personales: no los copien en capturas ni en documentos.

### `PATCH /admin/pedidos/{id}/estado` — Confirmar venta / Cancelar / Enviado / Entregado (HU018)
```json
{"estado": "confirmado"}
```
Responde `200` con el **detalle del pedido actualizado** (mismo formato que `GET /admin/pedidos/{id}`); el historial suma el nuevo estado con fecha y el email de quien lo cambió.

| Estado actual | Puede pasar a | Qué pasa con el stock |
|---|---|---|
| `pendiente` | `confirmado` | **Descuenta** el stock: un movimiento `venta` por línea (ligado al pedido) |
| `pendiente` | `cancelado` | Nada |
| `confirmado` | `enviado` | Nada |
| `confirmado` | `cancelado` | **Devuelve** el stock: un movimiento `ajuste` por línea con motivo "Cancelación del pedido P-0001" |
| `enviado` | `entregado` | Nada |
| `cancelado`, `entregado` | — (finales) | — |

Todo ocurre en una sola transacción: si algo falla, el pedido y el stock quedan como estaban.

**Errores**
- `401` sin token · `404` pedido inexistente · `422` si `estado` no es `confirmado`, `cancelado`, `enviado` o `entregado`.
- `409` con `detail` **texto** si la transición no está permitida (botón repetido o doble clic incluidos):
  `"El pedido P-0001 ya está confirmado"` · `"No se puede pasar de entregado a cancelado (pedido P-0001)"`.
- `409` con `detail` **objeto** si al confirmar no alcanza el stock (E4). No se cambia nada:
```json
{"detail": {"mensaje": "No hay stock suficiente para confirmar el pedido P-0001",
            "items": [{"variante_id": 1, "producto": "Anillo de plata 925 con piedra", "variante": "Amatista",
                       "solicitada": 5, "disponible": 3}]}}
```

**Qué hace el frontend**: mostrar solo los botones válidos según la tabla; tras `200`, reemplazar el detalle con la respuesta; con `409`, mostrar `detail` (si es objeto, `detail.mensaje` y la lista de `detail.items`) y volver a cargar el pedido. Después de confirmar, una variante que llegó a 0 ya se ve agotada en el catálogo.

---

## Panel: ventas del mes 🔒 (HU019)

### `GET /admin/ventas/mes?anio=2026&mes=10`
`anio` y `mes` son opcionales, pero van **juntos**; sin ellos, el mes actual en hora de Lima.
- Una venta cuenta en el mes en que se **confirmó** (no en el que se creó el pedido), en hora de Lima.
- Solo suman los pedidos cuyo estado actual es `confirmado`, `enviado` o `entregado`; un confirmado que luego se canceló ya no suma.
- `total_productos` (suma de subtotales) y `total_envio` van por separado; `total` = ambos. Incluye el mes anterior para comparar.
```json
{"anio": 2026, "mes": 10, "pedidos": 3, "total_productos": "175.00", "total_envio": "35.00", "total": "210.00",
 "sin_ventas": false, "mensaje": null,
 "mes_anterior": {"anio": 2026, "mes": 9, "pedidos": 1, "total_productos": "100.00", "total_envio": "10.00",
                  "total": "110.00"}}
```
Sin ventas: `200` con montos `"0.00"`, `"sin_ventas": true` y `"mensaje": "No hubo ventas confirmadas en noviembre de 2026"`.

**Errores** (`422`, `detail` en texto): mes fuera de 1..12 · solo `anio` o solo `mes` ("Indica el año y el mes juntos") · `"No se puede consultar un mes futuro"` · `"No hay registros antes de septiembre de 2026"` (mes anterior al primer pedido registrado; si aún no hay pedidos, solo vale el mes actual) · `401` sin token.

### `GET /admin/ventas/ranking-productos?desde=2026-10-01&hasta=2026-10-31` 🔒 (HU020)
Ranking de productos más vendidos del periodo, con el detalle por variante. `desde` y `hasta` son **obligatorias** (`AAAA-MM-DD`, ambas incluidas, hora de Lima).
- Mismo criterio que las ventas del mes: una venta cuenta el día en que se **confirmó**, y solo si el pedido sigue `confirmado`, `enviado` o `entregado` (pendientes y cancelados no cuentan).
- Orden: unidades de mayor a menor; en empate, mayor `monto`; si aún empatan, menor `producto_id`. Las variantes van igual (más unidades primero).
- `monto` = unidades × precio histórico del pedido (sin envío). Sin paginación: se devuelven todos los productos vendidos.
```json
{"desde": "2026-10-01", "hasta": "2026-10-31", "sin_ventas": false, "mensaje": null,
 "productos": [
  {"posicion": 1, "producto_id": 1, "nombre": "Anillo de plata 925 con piedra", "unidades": 5, "monto": "215.00",
   "variantes": [{"variante_id": 1, "nombre": "Amatista", "unidades": 3, "monto": "135.00"},
                 {"variante_id": 2, "nombre": "Turmalina negra", "unidades": 2, "monto": "80.00"}]}]}
```
Sin ventas en el periodo: `200` con `"productos": []`, `"sin_ventas": true` y `"mensaje": "No hubo ventas confirmadas entre 2026-08-01 y 2026-08-31"`.

**Errores** (`422`, `detail` en texto): `"Indica la fecha de inicio y la de fin"` · `"La fecha de inicio no puede ser posterior a la de fin"` · `"No se pueden consultar fechas futuras: la fecha de fin máxima es 2026-11-30"` · `"El periodo no puede superar 12 meses: con fin 2026-10-31, el inicio mínimo es 2025-11-01"` (12 meses = hasta 1 año calendario, extremos incluidos) · fecha con formato inválido (`detail` lista de FastAPI) · `401` sin token. El frontend puede mostrar `detail` tal cual.

---

## Panel: clientas recurrentes 🔒 (HU021)

### `GET /admin/clientas`
Clientas agrupadas por **teléfono normalizado** (cada pedido crea su propio registro de cliente, así que el teléfono es el identificador).
- Normalización: solo dígitos; si quedan más de 9 y empiezan con `51`, se quita el prefijo (`+51 900-000-001` → `900000001`). Mayúsculas, espacios o correo distintos no importan (E3).
- Solo cuentan pedidos `confirmado`, `enviado` o `entregado`; los `pendiente` y `cancelado` no suman (E4).
- `monto_acumulado` = suma de los `total` (productos + envío) de esos pedidos. `recurrente` = **2 o más** pedidos.
- `nombre` y `ultimo_pedido` son los del pedido más reciente. Orden: más pedidos, luego mayor monto.
```json
{"sin_clientas": false, "mensaje": null, "total_clientas": 2, "total_recurrentes": 1,
 "clientas": [
  {"telefono": "900000001", "nombre": "Ana Pérez", "pedidos": 2, "monto_acumulado": "100.00", "recurrente": true,
   "ultimo_pedido": "2026-11-20T15:00:00Z"},
  {"telefono": "900000002", "nombre": "Rosa Díaz", "pedidos": 1, "monto_acumulado": "30.00", "recurrente": false,
   "ultimo_pedido": "2026-11-18T15:00:00Z"}]}
```
Sin pedidos confirmados (E5): `200` con `"sin_clientas": true`, `"mensaje": "Aún no hay pedidos confirmados"` y `clientas: []`; el frontend muestra el mensaje. `401` sin token (E6).

---

## Panel: dashboard de indicadores 🔒 (HU038)

### `GET /admin/dashboard`
Sin parámetros: siempre el **mes en curso en hora de Lima**. Reutiliza el cálculo de ventas de HU019 (una venta cuenta en el mes en que se confirmó; solo `confirmado`, `enviado` o `entregado`).
- `ventas.actual` / `ventas.mes_anterior`: mismo formato que `GET /admin/ventas/mes`. `variacion_pct` = (total actual − total anterior) / total anterior × 100; `null` si el mes anterior no tuvo ventas.
- `ticket_promedio`: total (productos + envío) / pedidos del mes; `"0.00"` sin ventas.
- `pedidos_pendientes`: pedidos en estado `pendiente` hoy (de cualquier mes).
- `stock_bajo`: variantes **activas** con `existencias <= umbral` (incluye las agotadas), de menos a más existencias. El umbral es la constante `UMBRAL_STOCK_BAJO = 3` de `services/dashboard.py`; la lista se corta en `limite` (20) y `total` cuenta todas.
- `ventas_por_semana`: una entrada por semana del mes (semana 1 = días 1–7, 2 = 8–14, …; la última puede ser más corta; siempre vienen todas, con `0` si no hubo ventas) para el gráfico de tendencia.
- Sin ventas en el mes: `sin_ventas: true` y `mensaje` ("No hubo ventas confirmadas en noviembre de 2026"); los montos van en `"0.00"`.
- **El semáforo (verde/ámbar/rojo) no lo calcula el backend**: los umbrales del PO aún no están definidos; el frontend los aplica sobre estos números.
```json
{"anio": 2026, "mes": 11,
 "ventas": {"actual": {"anio": 2026, "mes": 11, "pedidos": 3, "total_productos": "175.00", "total_envio": "30.00",
                       "total": "205.00"},
            "mes_anterior": {"anio": 2026, "mes": 10, "pedidos": 2, "total_productos": "130.00",
                             "total_envio": "25.00", "total": "155.00"},
            "variacion_pct": "32.26"},
 "ticket_promedio": {"actual": "68.33", "mes_anterior": "77.50"},
 "pedidos_pendientes": 2,
 "stock_bajo": {"umbral": 3, "total": 1, "limite": 20,
                "variantes": [{"variante_id": 3, "producto_id": 1, "producto": "Anillo de plata 925 con piedra",
                               "variante": "Cuarzo", "existencias": 2}]},
 "ventas_por_semana": [{"semana": 1, "desde": "2026-11-01", "hasta": "2026-11-07", "pedidos": 1, "total": "100.00"},
                       {"semana": 5, "desde": "2026-11-29", "hasta": "2026-11-30", "pedidos": 1, "total": "50.00"}],
 "sin_ventas": false, "mensaje": null}
```
**Errores**: `401` sin token o con token inválido.

---

## Público: enviar el pedido por WhatsApp (HU010, HU035)

### `POST /pedidos` — registrar el pedido
Sin login. Registra el pedido en estado `pendiente` con número correlativo (`P-0001`, `P-0002`…) y devuelve todo lo necesario para armar el mensaje de WhatsApp y la pantalla de confirmación. **No descuenta stock**: eso pasa cuando la propietaria confirma la venta en el panel (HU018).

> ⚠️ **Cambio de HU035 (AKASH-209, 22/11/2026):** el nombre llega en **tres campos obligatorios** (`nombres`, `apellido_paterno`, `apellido_materno`), la **dirección es obligatoria** y **solo hay delivery** (el recojo se descartó, AKASH-211). Un cuerpo con solo `nombre` o con `modalidad_entrega: "recojo"` responde `422`. La web **no pide ni guarda el DNI**.

```json
{"nombres": "Ana María", "apellido_paterno": "Quispe", "apellido_materno": "Mamani",
 "celular": "911111111", "distrito_id": 1, "modalidad_entrega": "delivery",
 "direccion": "Av. Ficticia 123, dpto. 4", "referencia": "Frente al parque",
 "items": [{"variante_id": 1, "cantidad": 2}, {"variante_id": 2, "cantidad": 1}]}
```

| Campo | Regla |
|---|---|
| `nombres`, `apellido_paterno`, `apellido_materno` | Obligatorios, **2 a 40** caracteres cada uno. Solo letras (con tildes, ñ, ü) y, entre palabras, un espacio, guion o apóstrofo: «María José», «De la Cruz», «D'Angelo», «Pérez-Rojas». Números o símbolos → `422`. Se recortan los espacios sobrantes. Juntos (con un espacio entre cada uno) no pueden pasar de **120** |
| `celular` | Obligatorio, 9 dígitos que empiezan con 9 (sin `+51` ni espacios) |
| `distrito_id` | Obligatorio, de `GET /envio/distritos`; debe tener cobertura |
| `modalidad_entrega` | Opcional; solo `delivery` (es el valor por defecto). Siempre se cobra el costo de la zona |
| `direccion` | **Obligatoria**, 5 a 150 caracteres |
| `referencia` | Opcional, máx. 200 |
| `items` | 1 a 50 líneas; `cantidad` entera de 1 a 10 por producto (las líneas repetidas se suman). Si mandan precios, se ignoran |

El nombre se guarda unido en `cliente.nombre` («Ana María Quispe Mamani», sin cambio de esquema) y así sale en la respuesta (`nombre`), en la bandeja y en el detalle del panel. Si el formulario manda además `nombre` ya unido, se ignora.

**`201` pedido nuevo** · **`200` con `"repetido": true`** si el mismo celular manda el mismo carrito dentro de 2 minutos (doble clic, E9): devuelve el pedido ya registrado, no crea otro.
```json
{"numero": "P-0001", "estado": "pendiente", "fecha": "2026-11-12T15:20:00Z", "nombre": "Ana María Quispe Mamani",
 "celular": "911111111", "distrito": "Miraflores", "modalidad_entrega": "delivery",
 "direccion": "Av. Ficticia 123, dpto. 4", "referencia": "Frente al parque",
 "items": [{"variante_id": 1, "producto": "Anillo de plata 925 con piedra", "variante": "Amatista",
            "cantidad": 2, "precio_unitario": "45.00", "subtotal": "90.00"}],
 "subtotal": "130.00", "costo_envio": "10.00", "total": "140.00", "repetido": false}
```

**Errores**
- `422`: falta un dato o es inválido (en `detail[].loc` viene el campo: `nombres`, `apellido_paterno`, `apellido_materno`, `direccion`…); distrito inexistente o **sin cobertura** (`detail` en texto: "El distrito no tiene cobertura de envío; escríbenos por WhatsApp para coordinar"); más de 10 unidades de un producto.
- `409` con **`detail` objeto** si algo se agotó, se despublicó o no alcanza (E6). No se registra el pedido:
```json
{"detail": {"mensaje": "Algunos productos ya no están disponibles; quítalos o ajusta la cantidad antes de enviar",
            "items": [{"variante_id": 2, "producto": "Anillo de plata 925 con piedra", "variante": "Turmalina negra",
                       "estado": "agotado", "cantidad_maxima": 0, "mensaje": "Agotado; quítalo del pedido"}]}}
```

**Qué hace el frontend** (AKASH-196 Jeremies, AKASH-197 Litzy)
1. Validar en el formulario lo mismo que la tabla (y deshabilitar el botón mientras se envía).
2. Con `201`/`200`: armar el mensaje con `numero`, `items`, `total` y los datos; abrir `https://wa.me/<VITE_WHATSAPP_NUMBER>?text=<mensaje codificado>` (sirve en celular y en WhatsApp Web); vaciar el carrito; mostrar el número y un botón para volver a abrir WhatsApp (E8).
3. Con `409`: marcar en el carrito las líneas de `detail.items` y pedir quitarlas o ajustarlas.

---

## Público: catálogo (sin login)

Solo aparecen productos **publicados**. Nunca se exponen las existencias exactas.

### `GET /catalogo?categoria_id=&q=&solo_disponibles=&intencion_id=&precio_min=&precio_max=&limite=&desde=` — tarjetas
`solo_disponibles=true` oculta los productos agotados: es el interruptor «Ver solo disponibles» (HU029).

- **`categoria_id`** inexistente se **ignora** (HU007 E7): sale el catálogo completo, sin error.
- **`intencion_id`** (HU008): productos con al menos una piedra activa con esa intención. Intención inexistente o
  desactivada → `[]` (no es error). Los productos sin intenciones solo salen en el catálogo general (E8).
- **`precio_min` / `precio_max`** (HU007): de 0 a 9999.99 con 2 decimales, opcionales (uno solo deja el otro
  abierto; límites incluidos). Entra el producto si **al menos una** piedra activa tiene su precio en el rango
  (E8: piedras de 40 y 45 con máximo 42 → aparece). Negativo, > 9999.99, texto o 3 decimales → `422`;
  mínimo > máximo → `422` `"El precio mínimo no puede ser mayor que el máximo"`.
- **Combinados**, la intención, el rango de precio y `solo_disponibles` se cumplen en la **misma piedra**
  (p. ej. Protección + máx. 42 exige una piedra de Protección que cueste ≤ 42; con `solo_disponibles`, que además
  tenga stock). Ojo: el `precio` de la tarjeta sigue siendo el menor entre las piedras **disponibles**; sin
  `solo_disponibles`, un producto puede entrar por una piedra agotada en rango y mostrar un precio fuera de él.

- **Orden**: primero los disponibles y al final los agotados (HU029); dentro de cada grupo, por el orden de la
  categoría y luego por nombre.
- **Paginación opcional** (HU001): `limite` (1–100, por defecto 100) y `desde` (posición inicial, ≥ 0, por defecto 0).
  La respuesta sigue siendo una **lista**; si `desde` pasa del final, devuelve `[]`. Fuera de rango → `422`.
  Los parámetros desconocidos se ignoran.
- Un producto publicado **sin variantes** o con algún precio ≤ 0 no aparece (ni en la lista ni en la ficha: `404`);
  el servidor deja un aviso en el log con su id para corregirlo desde el panel.
```json
[{"id": 1, "nombre": "Anillo de plata 925 con piedra", "categoria_id": 4, "categoria": "Anillos",
  "precio": "40.00", "precio_desde": true, "disponible": true, "es_pieza_natural": true,
  "foto_principal": "https://...jpg", "foto_generica": false}]
```
- `precio_desde: true` → mostrar **"Desde S/ 40.00"** (HU002). `precio` es el menor entre las variantes **disponibles**;
  si todas están agotadas, el menor entre todas.
- `disponible: false` → etiqueta **"Agotado"** y botón de compra deshabilitado (HU003); el producto se sigue mostrando.
  El pedido pendiente (HU010) no aparta stock: la disponibilidad son las existencias.

### `GET /catalogo/categorias`
Solo las categorías con algún producto publicado, en orden: `[{"id": 4, "nombre": "Anillos"}]`.

### `GET /catalogo/intenciones` (HU008)
Intenciones **activas**, por nombre, con cuántos productos salen al filtrar por cada una (sin otros filtros):
`[{"id": 2, "nombre": "Abundancia y prosperidad", "productos": 3}, {"id": 6, "nombre": "Comunicación", "productos": 0}]`.
Sirve para pintar el filtro y para sugerir intenciones con `productos > 0` cuando una búsqueda no da resultados (E7).

### `GET /catalogo/{id}` — ficha
La tarjeta más:
```json
{"descripcion": "...", "material": "Plata 925", "medidas": "Piedra de 8 × 10 mm", "peso_g": null,
 "tiene_variantes": true,
 "aviso_pieza_natural": "Cada pieza es natural y única: la que recibas puede variar en forma, tamaño y tono respecto de la fotografía.",
 "variantes": [{"id": 1, "nombre": "Amatista", "precio": "45.00", "disponible": true, "ultima_unidad": true,
                "propiedades": "Se le atribuye calma.", "intenciones": ["Calma y paz interior", "Protección"]},
               {"id": 2, "nombre": "Turmalina negra", "precio": "40.00", "disponible": false, "ultima_unidad": false,
                "propiedades": null, "intenciones": []}],
 "imagenes": [{"url": "https://...jpg", "es_principal": true, "es_referencia_escala": false}]}
```
- `intenciones` (HU005): de cada piedra, solo las activas, por nombre, texto plano. `[]` si no tiene (no mostrar la
  sección). Si la propietaria desactiva una intención, deja de salir (E5).
- `aviso_pieza_natural` (HU006): texto del aviso si `es_pieza_natural`; `null` si no. Mostrarlo como **texto plano**.
  Lo define la variable `AVISO_PIEZA_NATURAL` del servidor (máx. 300; si falta o es inválida, el texto por defecto).
- `es_referencia_escala: true` (HU004): la foto que muestra el tamaño real; como mucho una por producto.
- `tiene_variantes: false` → **no mostrar** el selector (producto con variante "Única").
- Variante con `disponible: false` → opción deshabilitada; las demás siguen activas (HU027).
- `ultima_unidad: true` → mostrar **"¡Última unidad!"** (HU003 Esc. 4). Nunca se expone la cantidad exacta.
- Al elegir variante, mostrar su `precio` y sus `propiedades`.
- `es_pieza_natural: true` → mostrar `aviso_pieza_natural` (HU006).
- `404` si no existe o está despublicado.

---

## Público: avísame cuando vuelva (sin login, HU022)

Para una variante agotada. Cuando una **compra** (HU033) la deja de 0 a más de 0, el sistema envía UN correo por Brevo a cada suscrita pendiente, con el nombre del producto y la variante, el enlace a la ficha (`{FRONTEND_URL}/catalogo/{producto_id}`) y el enlace de baja (`{FRONTEND_URL}/avisame/baja?token=...`). El envío ocurre después de confirmar la compra y en segundo plano: si Brevo falla solo se registra en el log, la compra no se toca. Los ajustes de stock no avisan.

### `POST /avisame` → `201`
```json
{ "variante_id": 3, "correo": "clienta@ejemplo.com" }
```
```json
{ "producto": "Roll-on de cuarzo", "variante": "Amatista" }
```
| Código | Cuándo |
|---|---|
| 201 | Suscrita (Escenario 1). El correo se guarda en minúsculas. |
| 400 | La variante tiene existencias (E5). |
| 404 | La variante no existe o su producto no está publicado. |
| 409 | Ya estaba suscrita a esa variante, sin importar mayúsculas (E4); no duplica. |
| 422 | Correo vacío, sin formato válido o de más de 254 caracteres (E3). |
| 429 | Ese correo ya hizo 5 suscripciones hoy (día de Lima, UTC-5). |

**E6 (un solo aviso):** al avisar, la suscripción queda `notificado = true` y no recibe más correos. Si la clienta vuelve a suscribirse, la misma fila se reactiva (`notificado = false`, `creado_en` nuevo) y responde 201 en lugar de 409; esa reactivación cuenta para el límite diario. Los enlaces de baja emitidos antes de reactivarla dejan de servir.

### `POST /avisame/baja` → `200`
```json
{ "token": "<el de ?token= del enlace del correo>" }
```
```json
{ "producto": "Roll-on de cuarzo", "variante": "Amatista" }
```
`404` si el token es inválido, manipulado, vencido (90 días) o ya usado (E7). El token es un JWT firmado con `JWT_SECRET` que identifica la suscripción; la baja **elimina** la fila, por eso no se puede reutilizar. Limitación: al darse de baja, esa suscripción deja de contar para el límite diario.

## Público: carrito (sin login, HU009)

El carrito vive en el navegador (por ejemplo, en `localStorage`). Antes de mostrar el resumen del pedido y antes del checkout, valídenlo contra el stock real:

### `POST /carrito/validar`
```json
// petición: variante_id de la ficha (GET /catalogo/{id} → variantes[].id); precio_visto es opcional
{"items": [{"variante_id": 1, "cantidad": 2, "precio_visto": "42.00"}, {"variante_id": 2, "cantidad": 5}]}
// 200 — siempre 200; el resultado está en "valido" y en el estado de cada ítem
{"valido": false, "total": "170.00",
 "items": [
  {"variante_id": 1, "producto_id": 1, "producto": "Anillo de plata 925 con piedra", "variante": "Amatista",
   "es_pieza_natural": true, "cantidad": 2, "estado": "ok", "cantidad_maxima": 3,
   "precio_unitario": "45.00", "subtotal": "90.00", "mensaje": "El precio cambió de S/ 42.00 a S/ 45.00",
   "precio_anterior": "42.00", "precio_cambio": true},
  {"variante_id": 2, "producto_id": 1, "producto": "Anillo de plata 925 con piedra", "variante": "Turmalina negra",
   "es_pieza_natural": true, "cantidad": 5, "estado": "stock_insuficiente", "cantidad_maxima": 2,
   "precio_unitario": "40.00", "subtotal": "80.00", "mensaje": "Solo quedan 2; ajusta la cantidad",
   "precio_anterior": null, "precio_cambio": false}],
 "aviso_pieza_natural": {"texto": "Cada pieza es natural y única: ...", "productos": ["Anillo de plata 925 con piedra"]}}
```

| `estado` | Qué hacer en la pantalla |
|---|---|
| `ok` | Nada |
| `stock_insuficiente` | Mostrar `mensaje` y ofrecer bajar la cantidad a `cantidad_maxima` |
| `agotado` | Mostrar `mensaje` ("Agotado; quítalo del pedido") |
| `no_disponible` | El producto se despublicó, ya no existe o la variante se retiró (`activa: false`): quitarlo del carrito |
| `limite` | La misma variante suma más de 10 unidades (HU009 E6): mostrar `mensaje` ("Máximo 10 unidades por producto; para más, escríbenos por WhatsApp") y ofrecer `cantidad_maxima` (= mín(10, disponible)) |

- Solo con `valido: true` se habilita el botón para continuar al checkout.
- `subtotal` se calcula con lo que sí se puede comprar; `total` no incluye el envío (ver `/envio/costo`).
- `aviso_pieza_natural` (HU006): si algún producto es pieza natural, el aviso **una sola vez** con los productos
  (sin repetir); `null` si ninguno. `es_pieza_natural` sigue viniendo por ítem.
- Usen siempre `precio_unitario` de esta respuesta: si la propietaria cambió un precio, aquí ya viene el vigente.
- **Precio cambiado (HU009 E9)**: envíen en cada ítem `precio_visto` (el precio que la clienta vio al agregarlo,
  0 a 9999.99). Si difiere del vigente: `precio_cambio: true`, `precio_anterior` y `mensaje`
  "El precio cambió de S/ 45.00 a S/ 50.00". **No bloquea**: el estado sigue `ok` si hay stock (si además hay un
  problema de stock, `mensaje` es el del stock). Sin `precio_visto`: `precio_cambio: false`, `precio_anterior: null`.
  El precio guardado en el navegador nunca se usa para calcular (E10).
- Si la misma variante llega dos veces, se suman las cantidades. ⚠️ `cantidad` va de **1 a 10** por línea (`422` desde 11).

---

## Público: envío para el checkout (sin login)

### `GET /envio/distritos`
```json
[{"id": 1, "nombre": "Miraflores", "con_cobertura": true, "costo_envio": "10.00"},
 {"id": 2, "nombre": "Ancón", "con_cobertura": false, "costo_envio": null}]
```

### `GET /envio/costo?distrito_id=1`
```json
{"distrito_id": 1, "distrito": "Miraflores", "con_cobertura": true, "costo_envio": "10.00"}
```
Opcional `?subtotal=17.00` (0 a 999999.99, 2 decimales): añade `"total": "25.00"` = subtotal + costo, calculado por el servidor (`null` sin `subtotal` o sin cobertura).
Una zona inactiva, sin distritos o con costo 0 (dato antiguo) **no da cobertura** (no hay envío gratis).
`con_cobertura: false` → avisar que no hay envío a ese distrito y sugerir coordinar por WhatsApp (`POST /pedidos` responde `422` con ese texto). El envío a provincia está pendiente de decisión (AKASH-73).

### `GET /envio/tarifas`
Información de envíos (HU036 E2): solo distritos **con cobertura** (zona activa), agrupados por costo de menor a mayor y por nombre.
```json
[{"costo": "8.00", "distritos": [{"id": 1, "nombre": "La Molina"}]},
 {"costo": "10.00", "distritos": [{"id": 4, "nombre": "Ate"}, {"id": 3, "nombre": "Surco"}]}]
```
