"""Genera la colección y los entornos de Postman en docs/postman/ y valida que cubran TODAS las rutas.

Uso (desde backend/):  python -m scripts.generar_postman
Si agregas una ruta a la API y no la agregas aquí, el script falla y dice cuál falta.
No se conecta a ninguna base: solo lee las rutas de la app.
"""
import json
import os
import re
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"
os.environ.setdefault("JWT_SECRET", "x" * 40)
from app.main import app  # noqa: E402

SALIDA = Path(__file__).resolve().parents[2] / "docs" / "postman"
ESCRIBE = "⚠️ Escribe en la base del entorno elegido."


def test(*lineas):
    return [{"listen": "test", "script": {"type": "text/javascript", "exec": list(lineas)}}]


def codigo(n):
    return test(f'pm.test("Responde {n}", () => pm.response.to.have.status({n}));')


def req(nombre, metodo, ruta, cuerpo=None, descripcion="", eventos=None, publico=False, formdata=None, query=None):
    url_raw = "{{baseUrl}}" + ruta
    url = {"raw": url_raw, "host": ["{{baseUrl}}"], "path": [p for p in ruta.split("?")[0].strip("/").split("/")]}
    if query:
        url["query"] = query
        url["raw"] += "?" + "&".join(f"{q['key']}={q['value']}" for q in query)
    r = {"method": metodo, "header": [], "url": url, "description": descripcion}
    if cuerpo is not None:
        r["header"].append({"key": "Content-Type", "value": "application/json"})
        r["body"] = {"mode": "raw", "raw": json.dumps(cuerpo, ensure_ascii=False, indent=2),
                     "options": {"raw": {"language": "json"}}}
    if formdata is not None:
        r["body"] = {"mode": "formdata", "formdata": formdata}
    if publico:
        r["auth"] = {"type": "noauth"}
    item = {"name": nombre, "request": r}
    if eventos:
        item["event"] = eventos
    return item


def carpeta(nombre, descripcion, items, publico=False):
    c = {"name": nombre, "description": descripcion, "item": items}
    if publico:
        c["auth"] = {"type": "noauth"}
    return c


guardar_token = test(
    'pm.test("Login correcto", () => pm.response.to.have.status(200));',
    'const datos = pm.response.json();',
    'pm.collectionVariables.set("token", datos.access_token);',
    'console.log("Token guardado en la variable {{token}} (dura 30 minutos)");',
)

guardar = lambda var, campo="id", status=201: test(  # noqa: E731
    f'pm.test("Responde {status}", () => pm.response.to.have.status({status}));',
    f'if (pm.response.code === {status}) pm.collectionVariables.set("{var}", pm.response.json().{campo});',
)

items = [
    carpeta("0. Estado", "Ejecútalo primero: Render gratuito se duerme y la primera respuesta puede tardar ~50 s.", [
        req("Health", "GET", "/health", descripcion="Debe responder {\"status\": \"ok\"}.", eventos=codigo(200), publico=True),
    ], publico=True),
    carpeta("1. Auth", "Primero ejecuta **Login**: guarda el token y todas las rutas del panel lo usan solas.", [
        req("Login", "POST", "/auth/login", {"email": "{{email}}", "password": "{{password}}"},
            "Usa las variables `email` y `password` del entorno. Guarda `access_token` en `{{token}}`.",
            guardar_token, publico=True),
        req("Login con credenciales inválidas (401)", "POST", "/auth/login",
            {"email": "{{email}}", "password": "incorrecta"},
            "Debe responder 401 sin decir qué campo falló. ⚠️ Tras 5 intentos fallidos en 15 min, el correo queda "
            "bloqueado 15 min (429), también con la contraseña correcta.",
            codigo(401), publico=True),
        req("Login con contraseña vacía (422)", "POST", "/auth/login", {"email": "{{email}}", "password": ""},
            "422 sin consultar la base ni contar como intento fallido.", codigo(422), publico=True),
        req("Recuperar contraseña", "POST", "/auth/recuperar", {"email": "{{email}}"},
            "Siempre 202, exista o no el correo. Máximo 3 enlaces por correo por hora: desde la cuarta solicitud "
            "responde igual pero no envía nada. ⚠️ Si el correo existe, Brevo envía un correo real.",
            codigo(202), publico=True),
        req("Restablecer contraseña", "POST", "/auth/restablecer",
            {"token": "<pega aquí el token del enlace del correo>", "nueva_contrasena": "nueva-clave-segura1"},
            "El token sale del enlace `.../restablecer?token=...`. Vence en 30 min y sirve una vez. "
            "La nueva: mínimo 8 caracteres, con al menos una letra y un número (422 si no). " + ESCRIBE,
            publico=True),
        req("Cambiar contraseña (con sesión)", "PUT", "/auth/contrasena",
            {"actual": "{{password}}", "nueva": "nueva-clave-segura1"},
            "⚠️ Cambia la contraseña real de la cuenta del entorno. Después actualiza `password` en el entorno."),
    ]),
    carpeta("2. Catálogo (público)", "Sin login. Solo productos publicados; nunca muestra existencias exactas.", [
        req("Catálogo", "GET", "/catalogo", descripcion="Tarjetas del catálogo. `foto_principal` nunca es null.",
            eventos=test('pm.test("Responde 200", () => pm.response.to.have.status(200));',
                         'const lista = pm.response.json();',
                         'pm.test("Toda tarjeta trae foto_principal", () => lista.forEach(p => pm.expect(p.foto_principal).to.be.a("string")));',
                         'if (lista.length) pm.collectionVariables.set("producto_id", lista[0].id);'),
            publico=True),
        req("Catálogo filtrado", "GET", "/catalogo", publico=True, eventos=codigo(200),
            query=[{"key": "categoria_id", "value": "2", "description": "2 = Pulseras"},
                   {"key": "q", "value": "cuarzo", "description": "búsqueda por nombre"},
                   {"key": "solo_disponibles", "value": "true", "description": "oculta los agotados (HU029)"}]),
        req("Catálogo por intención y precio", "GET", "/catalogo", publico=True, eventos=codigo(200),
            descripcion="HU008 y HU007: entra el producto si UNA misma piedra activa tiene la intención y su precio "
                        "en el rango. Intención inexistente o desactivada → []. min > max → 422.",
            query=[{"key": "intencion_id", "value": "1", "description": "ver /catalogo/intenciones"},
                   {"key": "precio_min", "value": "20", "description": "0 a 9999.99 (opcional)"},
                   {"key": "precio_max", "value": "50", "description": "0 a 9999.99 (opcional)"}]),
        req("Precio mínimo mayor que el máximo (422)", "GET", "/catalogo", publico=True, eventos=codigo(422),
            query=[{"key": "precio_min", "value": "50"}, {"key": "precio_max", "value": "20"}]),
        req("Categorías del catálogo", "GET", "/catalogo/categorias", publico=True, eventos=codigo(200)),
        req("Intenciones del catálogo", "GET", "/catalogo/intenciones", publico=True, eventos=codigo(200),
            descripcion="HU008: intenciones activas con `productos` (cuántos salen al filtrar por cada una)."),
        req("Ficha de producto", "GET", "/catalogo/{{producto_id}}",
            descripcion="`tiene_variantes:false` = no mostrar selector. Cada variante trae `intenciones` (HU005); "
                        "`aviso_pieza_natural` es texto o null (HU006). 404 si está despublicado.",
            publico=True, eventos=codigo(200)),
    ], publico=True),
    carpeta("3. Carrito y envío (público)", "Para el carrito y el checkout, sin login.", [
        req("Validar carrito", "POST", "/carrito/validar",
            {"items": [{"variante_id": "{{variante_id}}", "cantidad": 2, "precio_visto": "45.00"},
                       {"variante_id": 1, "cantidad": 1}]},
            "Revisa cada ítem contra el stock real. Siempre 200; `valido: true` = se puede pasar al checkout. "
            "Estados por ítem: ok, stock_insuficiente, agotado, no_disponible, limite (más de 10 de la misma "
            "variante). `cantidad` 1 a 10. `precio_visto` opcional: si difiere, `precio_cambio: true` (HU009 E9). "
            "`aviso_pieza_natural` una sola vez (HU006).",
            test('pm.test("Responde 200", () => pm.response.to.have.status(200));',
                 'pm.test("Trae valido y total", () => { const d = pm.response.json(); pm.expect(d).to.have.property("valido"); pm.expect(d.total).to.be.a("string"); });'),
            publico=True),
        req("Registrar pedido (WhatsApp)", "POST", "/pedidos",
            {"nombres": "Prueba", "apellido_paterno": "Postman", "apellido_materno": "Qa",
             "celular": "900000000", "distrito_id": "{{distrito_id}}",
             "modalidad_entrega": "delivery", "direccion": "Dirección de prueba",
             "items": [{"variante_id": "{{variante_id}}", "cantidad": 1}]},
            "HU010. Registra el pedido «pendiente» (P-0001…) sin descontar stock. 201 = nuevo; 200 con "
            "`repetido: true` = doble envío. 409 si algo se agotó (`detail.items`); 422 por datos inválidos "
            "o distrito sin cobertura. " + ESCRIBE + " Avisa a Raúl para borrar el pedido de prueba.",
            test('pm.test("Responde 201 o 200", () => pm.expect(pm.response.code).to.be.oneOf([200, 201]));',
                 'pm.test("Trae número P-", () => pm.expect(pm.response.json().numero).to.match(/^P-\\d{4,}$/));'),
            publico=True),
        req("Distritos con costo", "GET", "/envio/distritos", publico=True, eventos=codigo(200)),
        req("Costo de envío de un distrito", "GET", "/envio/costo", publico=True, eventos=codigo(200),
            query=[{"key": "distrito_id", "value": "{{distrito_id}}"}]),
        req("Tarifas de envío por costo (HU036)", "GET", "/envio/tarifas", publico=True, eventos=codigo(200)),
    ], publico=True),
    carpeta("3b. Avísame (público, HU022)", "Sin login. Suscripción al aviso de reingreso y baja con el token del correo.", [
        req("Suscribirse al aviso", "POST", "/avisame", {"variante_id": "{{variante_id}}", "correo": "clienta@ejemplo.com"},
            "201 `{producto, variante}`. 409 ya registrada · 400 la variante tiene existencias · 404 no existe o no "
            "está publicada · 422 correo inválido · 429 más de 5 suscripciones del correo hoy (día de Lima). "
            "Con una variante con existencias responde 400; usa una agotada. " + ESCRIBE,
            test('pm.test("Responde 201, 400 o 409", () => pm.expect([201, 400, 409]).to.include(pm.response.code));'),
            publico=True),
        req("Correo inválido (422)", "POST", "/avisame", {"variante_id": 1, "correo": "sin-arroba"},
            "E3: el correo no tiene formato válido.", codigo(422), publico=True),
        req("Darse de baja (token inválido, 404)", "POST", "/avisame/baja", {"token": "token-invalido"},
            "E7: el token real llega en el enlace del correo (`?token=`). Inválido, manipulado, vencido o ya usado: 404.",
            codigo(404), publico=True),
    ], publico=True),
    carpeta("4. Panel: productos 🔒", "Requiere haber ejecutado **1. Auth / Login**.", [
        req("Categorías (desplegable)", "GET", "/admin/categorias", eventos=codigo(200)),
        req("Listado del panel", "GET", "/admin/productos", eventos=codigo(200),
            query=[{"key": "q", "value": "", "description": "búsqueda por nombre (opcional)"},
                   {"key": "categoria_id", "value": "", "description": "opcional"}]),
        req("Crear producto", "POST", "/admin/productos", {
            "categoria_id": 4, "nombre": "Anillo de prueba QA", "descripcion": "Producto creado desde Postman para pruebas.",
            "precio_base": "40.00", "material": "Plata 925", "medidas": "Piedra de 8 × 10 mm",
            "es_pieza_natural": True},
            "Nace despublicado y con la variante \"Única\". Guarda el id en `{{producto_id}}`. "
            "409 si el nombre ya existe en la categoría. " + ESCRIBE
            + " No hay borrado de productos: despublícalo al terminar.",
            guardar("producto_id")),
        req("Crear producto sin obligatorios (422)", "POST", "/admin/productos", {"nombre": "Incompleto"},
            "Debe responder 422 listando categoria_id, descripcion y precio_base.", codigo(422)),
        req("Obtener producto", "GET", "/admin/productos/{{producto_id}}", eventos=codigo(200)),
        req("Editar producto", "PUT", "/admin/productos/{{producto_id}}", {
            "categoria_id": 4, "nombre": "Anillo de prueba QA", "descripcion": "Descripción editada desde Postman.",
            "precio_base": "42.00", "material": "Plata 925", "medidas": "Piedra de 8 × 10 mm", "es_pieza_natural": True},
            "No cambia `publicado`. Opcional: `actualizado_en` con el valor que devolvió el GET; si otra persona "
            "guardó después, 409. 409 también si el nombre ya existe en la categoría. " + ESCRIBE, codigo(200)),
        req("Publicar", "PATCH", "/admin/productos/{{producto_id}}/publicado", {"publicado": True},
            "409 si falta una variante activa, o foto real cuando PUBLICAR_EXIGE_FOTO=true. " + ESCRIBE),
        req("Despublicar", "PATCH", "/admin/productos/{{producto_id}}/publicado", {"publicado": False},
            "Siempre se permite. " + ESCRIBE, codigo(200)),
    ]),
    carpeta("5. Panel: variantes 🔒", "Usa `{{producto_id}}` y `{{variante_id}}`.", [
        req("Variantes del producto", "GET", "/admin/productos/{{producto_id}}/variantes",
            eventos=test('pm.test("Responde 200", () => pm.response.to.have.status(200));',
                         'const v = pm.response.json();',
                         'if (v.length) pm.collectionVariables.set("variante_id", v[0].id);')),
        req("Crear variante", "POST", "/admin/productos/{{producto_id}}/variantes",
            {"nombre": "Turmalina negra", "precio": None, "propiedades": "Se le atribuye protección."},
            "`precio: null` hereda el precio_base. 409 si el nombre ya existe en el producto; 422 si ya tiene "
            "30 variantes activas. " + ESCRIBE, guardar("variante_id")),
        req("Editar variante (precio propio)", "PUT", "/admin/productos/{{producto_id}}/variantes/{{variante_id}}",
            {"nombre": "Amatista", "precio": "45.00", "propiedades": "Se le atribuye calma."},
            "Para la primera piedra, renombra la variante \"Única\". No cambia existencias (HU032). " + ESCRIBE, codigo(200)),
        req("Reactivar variante", "PUT", "/admin/productos/{{producto_id}}/variantes/{{variante_id}}",
            {"nombre": "Amatista", "precio": "45.00", "propiedades": "Se le atribuye calma.", "activa": True},
            "`activa` es opcional: true reactiva una variante desactivada, false la retira. Si no llega, no cambia. "
            + ESCRIBE, codigo(200)),
        req("Ajuste de stock con motivo", "POST", "/admin/variantes/{{variante_id}}/ajustes",
            {"cantidad": -1, "motivo": "Se rompió al empacar (prueba QA)"},
            "HU034: cantidad con signo (distinta de 0, hasta ±10,000) y motivo de 3 a 200 caracteres. "
            "409 si quedaría negativo (el detail dice el stock actual). " + ESCRIBE, codigo(201)),
        req("Intenciones (selector)", "GET", "/admin/intenciones", eventos=codigo(200),
            descripcion="HU008: activas e inactivas, por nombre."),
        req("Asignar intenciones a la piedra", "PUT", "/admin/variantes/{{variante_id}}/intenciones",
            {"intencion_ids": [1, 4]},
            "HU008: reemplaza el conjunto (0 a 5; repetidas cuentan una vez). 422 si son más de 5 o alguna no "
            "existe o está desactivada. " + ESCRIBE, codigo(200)),
        req("Historial de la variante", "GET", "/admin/variantes/{{variante_id}}/movimientos", eventos=codigo(200)),
        req("Historial del producto", "GET", "/admin/productos/{{producto_id}}/movimientos", eventos=codigo(200)),
        req("Eliminar variante", "DELETE", "/admin/productos/{{producto_id}}/variantes/{{variante_id}}",
            descripcion="204 si no tenía historial. Con movimientos, compras o pedidos no se borra: se desactiva y "
                        "responde 200 con `desactivada: true`. 409 si es la última variante activa. " + ESCRIBE),
    ]),
    carpeta("6. Panel: fotos 🔒", "JPG, PNG o WEBP; máx. 5 MB y 5 fotos por producto.", [
        req("Subir foto", "POST", "/admin/productos/{{producto_id}}/imagenes",
            descripcion="En Body → form-data, elige el archivo en el campo `foto` (tipo File). La primera queda como principal. "
                        + ESCRIBE + " (y en Supabase Storage)",
            formdata=[{"key": "foto", "type": "file", "src": []}], eventos=guardar("imagen_id")),
        req("Marcar como principal", "PATCH", "/admin/productos/{{producto_id}}/imagenes/{{imagen_id}}/principal",
            descripcion=ESCRIBE, eventos=codigo(200)),
        req("Marcar foto de escala", "PATCH", "/admin/productos/{{producto_id}}/imagenes/{{imagen_id}}/escala",
            {"es_referencia_escala": True},
            "HU004: máximo una por producto; la nueva desmarca la anterior. `false` la desmarca. 404 si la imagen "
            "no es de ese producto. " + ESCRIBE, codigo(200)),
        req("Eliminar foto", "DELETE", "/admin/productos/{{producto_id}}/imagenes/{{imagen_id}}",
            descripcion="204. Si era la principal, pasa a serlo la siguiente. 409 si es la única foto de un producto "
                        "publicado y PUBLICAR_EXIGE_FOTO=true. " + ESCRIBE, eventos=codigo(204)),
    ]),
    carpeta("7. Panel: envíos 🔒", "Zonas con costo y distritos asignados (HU026).", [
        req("Zonas de envío", "GET", "/admin/zonas-envio", eventos=codigo(200)),
        req("Crear zona", "POST", "/admin/zonas-envio", {"nombre": "Zona de prueba QA", "costo": "10.00", "activa": True},
            "Nombre único de 3 a 60 caracteres (409 si se repite); costo de 0.00 a 999.99. " + ESCRIBE,
            guardar("zona_id")),
        req("Editar zona", "PUT", "/admin/zonas-envio/{{zona_id}}", {"nombre": "Zona de prueba QA", "costo": "12.00", "activa": False},
            "`activa: false` deja de atenderla sin borrarla; la respuesta trae `distritos_sin_cobertura`. " + ESCRIBE,
            codigo(200)),
        req("Asignar distritos a la zona", "PUT", "/admin/zonas-envio/{{zona_id}}/distritos", {"distrito_ids": ["{{distrito_id}}"]},
            "409 con la lista de distritos y su zona actual si alguno ya está en otra zona. " + ESCRIBE),
        req("Asignar distritos confirmando el traslado", "PUT", "/admin/zonas-envio/{{zona_id}}/distritos",
            {"distrito_ids": ["{{distrito_id}}"], "confirmar_traslado": True},
            "Mueve a esta zona los distritos aunque estén en otra (cambia su costo de envío). " + ESCRIBE, codigo(200)),
        req("Distritos", "GET", "/admin/distritos", eventos=codigo(200),
            query=[{"key": "sin_zona", "value": "true", "description": "solo los que no tienen cobertura"}]),
        req("Crear distrito", "POST", "/admin/distritos", {"nombre": "Distrito de prueba QA", "zona_envio_id": None},
            "409 si el nombre ya existe. " + ESCRIBE, guardar("distrito_id")),
        req("Editar distrito (quitar cobertura)", "PUT", "/admin/distritos/{{distrito_id}}",
            {"nombre": "Distrito de prueba QA", "zona_envio_id": None}, ESCRIBE, codigo(200)),
    ]),
    carpeta("8. Panel: compras 🔒", "Compras de mercadería con comprobante (HU033): suman stock en una transacción.", [
        req("Registrar compra", "POST", "/admin/compras", {
            "proveedor": "Proveedor de prueba QA", "proveedor_ruc": "20512345678", "tipo_comprobante": "factura",
            "numero_comprobante": "F001-QA001", "fecha": "2026-10-14",
            "items": [{"variante_id": "{{variante_id}}", "cantidad": 2, "costo_unitario": "12.50"}]},
            "Suma el stock de cada variante. 409 si el comprobante ya existe. La factura exige RUC (422). "
            "Si hay un costo 0.00 o mayor al precio de venta: 409 con `detail.avisos`, salvo `confirmar_avisos: true`. "
            + ESCRIBE, guardar("compra_id")),
        req("Registrar compra sin comprobante", "POST", "/admin/compras", {
            "proveedor": "Proveedor de prueba QA", "tipo_comprobante": "sin_comprobante", "fecha": "2026-10-14",
            "items": [{"variante_id": "{{variante_id}}", "cantidad": 1, "costo_unitario": "0.00"}],
            "confirmar_avisos": True},
            "AKASH-152: sin `numero_comprobante`; el sistema asigna SC-0001, SC-0002… El costo 0.00 pide "
            "`confirmar_avisos: true`. " + ESCRIBE, codigo(201)),
        req("Listado de compras", "GET", "/admin/compras", eventos=codigo(200),
            query=[{"key": "proveedor", "value": "", "description": "opcional"},
                   {"key": "desde", "value": "", "description": "AAAA-MM-DD (opcional)"},
                   {"key": "hasta", "value": "", "description": "AAAA-MM-DD (opcional)"}]),
        req("Detalle de la compra", "GET", "/admin/compras/{{compra_id}}", eventos=codigo(200)),
        req("Adjuntar comprobante", "POST", "/admin/compras/{{compra_id}}/comprobante",
            descripcion="AKASH-115. En Body → form-data, campo `archivo` (tipo File): JPG, PNG, WEBP o PDF, máx. 5 MB. "
                        "Va al bucket privado. " + ESCRIBE,
            formdata=[{"key": "archivo", "type": "file", "src": []}], eventos=codigo(200)),
        req("Ver comprobante (enlace temporal)", "GET", "/admin/compras/{{compra_id}}/comprobante",
            descripcion="Devuelve un enlace firmado que vence en 5 minutos.", eventos=codigo(200)),
        req("Compras del producto", "GET", "/admin/productos/{{producto_id}}/compras",
            descripcion="HU033 escenario 4: con qué compras ingresó su stock.", eventos=codigo(200)),
    ]),
    carpeta("9. Panel: pedidos 🔒", "Bandeja y detalle (HU017), cambio de estado (HU018) y ventas del mes (HU019).", [
        req("Bandeja de pedidos", "GET", "/admin/pedidos",
            descripcion="Del más reciente al más antiguo. Estados: pendiente, confirmado, cancelado, "
                        "enviado, entregado.",
            eventos=test('pm.test("Responde 200", () => pm.response.to.have.status(200));',
                         'const p = pm.response.json();',
                         'if (p.length) pm.collectionVariables.set("pedido_id", p[0].id);'),
            query=[{"key": "estado", "value": "", "description": "opcional, p. ej. pendiente"},
                   {"key": "q", "value": "", "description": "número, nombre o teléfono (opcional)"}]),
        req("Detalle del pedido", "GET", "/admin/pedidos/{{pedido_id}}",
            descripcion="Clienta, ítems con precio histórico, totales e historial de estados.",
            eventos=codigo(200)),
        req("Cambiar estado del pedido", "PATCH", "/admin/pedidos/{{pedido_id}}/estado", {"estado": "confirmado"},
            "HU018. pendiente → confirmado | cancelado; confirmado → enviado | cancelado; enviado → entregado. "
            "Confirmar DESCUENTA stock (venta por línea); cancelar un confirmado lo devuelve (ajuste). 409 si la "
            "transición no vale o no alcanza el stock (detail objeto con items). " + ESCRIBE,
            codigo(200)),
        req("Ventas del mes", "GET", "/admin/ventas/mes",
            descripcion="HU019. Ventas confirmadas del mes en hora de Lima, con el envío aparte y el mes anterior. "
                        "Sin parámetros: el mes actual. 422 si el mes es futuro o anterior al primer pedido.",
            eventos=codigo(200),
            query=[{"key": "anio", "value": "", "description": "opcional, junto con mes (p. ej. 2026)"},
                   {"key": "mes", "value": "", "description": "opcional, 1 a 12"}]),
        req("Clientas recurrentes", "GET", "/admin/clientas",
            descripcion="HU021. Clientas agrupadas por teléfono normalizado, con pedidos, monto acumulado y marca de "
                        "recurrente (2 o más pedidos confirmados, enviados o entregados).",
            eventos=codigo(200)),
        req("Ranking de productos", "GET", "/admin/ventas/ranking-productos",
            descripcion="HU020. Productos más vendidos del periodo (por unidades; empate por monto) con detalle por "
                        "variante. Cuentan confirmados, enviados y entregados, por fecha de confirmación (Lima). "
                        "422 si faltan fechas, inicio > fin, más de 12 meses o fechas futuras.",
            eventos=codigo(200),
            query=[{"key": "desde", "value": "2026-10-01", "description": "AAAA-MM-DD, obligatoria"},
                   {"key": "hasta", "value": "2026-10-31", "description": "AAAA-MM-DD, obligatoria"}]),
        req("Dashboard de indicadores", "GET", "/admin/dashboard",
            descripcion="HU038. Mes en curso (Lima): ventas vs mes anterior, ticket promedio, pedidos pendientes, "
                        "variantes con stock bajo y ventas por semana. Sin ventas: sin_ventas true y mensaje.",
            eventos=codigo(200)),
    ]),
]

# "{{distrito_id}}" dentro de una lista JSON debe ir sin comillas para que sea número
for c in items:
    for it in c["item"]:
        body = it["request"].get("body", {})
        if body.get("mode") == "raw":
            body["raw"] = body["raw"].replace('"{{distrito_id}}"', "{{distrito_id}}").replace('"{{variante_id}}"', "{{variante_id}}")

coleccion = {
    "info": {
        "name": "Akash Store API",
        "description": "Colección de pruebas del backend de Akash Store. Guía completa: `docs/API.md`.\n\n"
                       "1. Importa la colección y un entorno (Render o Local).\n"
                       "2. En el entorno, completa `email` y `password` (valor actual, NO el inicial: así no se exporta).\n"
                       "3. Ejecuta **1. Auth / Login**: el token se guarda solo.\n\n"
                       "⚠️ El entorno Render usa la base real de Supabase: las peticiones marcadas escriben datos reales. "
                       "Usa nombres con 'QA' y despublica lo que crees.",
        "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    "auth": {"type": "bearer", "bearer": [{"key": "token", "value": "{{token}}", "type": "string"}]},
    "variable": [{"key": k, "value": v} for k, v in
                 [("token", ""), ("producto_id", "1"), ("variante_id", "1"), ("imagen_id", "1"), ("zona_id", "1"), ("distrito_id", "1"), ("pedido_id", "1"), ("compra_id", "1")]],
    "item": items,
}


def entorno(nombre, base):
    return {
        "name": f"Akash Store - {nombre}",
        "values": [
            {"key": "baseUrl", "value": base, "type": "default", "enabled": True},
            {"key": "email", "value": "", "type": "default", "enabled": True},
            {"key": "password", "value": "", "type": "secret", "enabled": True},
        ],
        "_postman_variable_scope": "environment",
    }


# --- Validación: todas las rutas de la API están en la colección ---
esperadas = {(m.upper(), re.sub(r"\{[^}]+\}", "{}", ruta)) for ruta, ops in app.openapi()["paths"].items() for m in ops}
cubiertas = set()
for c in items:
    for it in c["item"]:
        r = it["request"]
        ruta = "/" + "/".join(r["url"]["path"])
        cubiertas.add((r["method"], re.sub(r"\{\{[^}]+\}\}", "{}", ruta)))
faltan = esperadas - cubiertas
sobran = cubiertas - esperadas
assert not faltan, f"Faltan en la colección: {sorted(faltan)}"
assert not sobran, f"Rutas que no existen en la API: {sorted(sobran)}"

os.makedirs(SALIDA, exist_ok=True)
for nombre, data in [("AkashStore.postman_collection.json", coleccion),
                     ("AkashStore-Render.postman_environment.json", entorno("Render", "https://akash-store-api.onrender.com")),
                     ("AkashStore-Local.postman_environment.json", entorno("Local", "http://localhost:8000"))]:
    with open(os.path.join(SALIDA, nombre), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
total = sum(len(c["item"]) for c in items)
print(f"OK: {total} peticiones, {len(esperadas)} rutas de la API cubiertas")
