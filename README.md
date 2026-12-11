# Akash Store — Plataforma de catálogo y venta en línea

Catálogo web y panel de administración para **Akash Store Perú**, una tienda de cuarzos y productos holísticos que opera desde 2019 por Instagram y WhatsApp.

El negocio es real y el producto se le entrega a la propietaria al terminar el proyecto.

| | URL |
|---|---|
| Tienda (catálogo público) | https://akash-store-one.vercel.app |
| Panel de administración | https://akash-store-one.vercel.app/admin |
| API (Swagger) | https://akash-store-api.onrender.com/docs |

---

## El problema que resuelve

Hoy cada venta exige una conversación manual completa con la propietaria: informar el precio, ir a su casa a revisar si hay stock, mandar fotos, coordinar el pago y la entrega. En una venta documentada, la clienta esperó **1 hora y 52 minutos** la primera respuesta y se necesitaron más de setenta mensajes para vender S/ 45. El catálogo actual, un PDF de Canva, le pide al cliente "consultar stock" porque no puede informar disponibilidad.

La plataforma permite que la clienta vea precio y disponibilidad y compre sola, y que la propietaria administre productos y pedidos desde el celular.

---

## Qué hace la plataforma

**Para la clienta (tienda pública, sin cuenta):**

- Catálogo con filtros por categoría, intención (para qué sirve la piedra), rango de precio y "solo disponibles". La ficha muestra las variantes, fotos, propiedades y si hay stock, sin exponer las existencias exactas.
- Carrito que valida disponibilidad y precios.
- Pedido por WhatsApp: nombres, apellido paterno y materno, celular, distrito y dirección. El servidor calcula el costo de envío según el distrito y el total; el mensaje llega ya escrito a la tienda.
- Información de envíos: tarifas y distritos con cobertura.

**Para la propietaria (panel `/admin`, pensado para el celular):**

- Productos y variantes: alta, edición, publicación y fotos.
- Inventario solo por movimientos (compras con comprobante, ventas y ajustes con motivo): ninguna pantalla edita las existencias directamente y siempre queda historial.
- Pedidos con estados (pendiente → confirmado → enviado → entregado, o cancelado). Confirmar la venta descuenta el stock.
- Ventas del mes, dashboard de indicadores, ranking de productos más pedidos y clientas recurrentes.
- Zonas y tarifas de envío editables; la tienda las usa de inmediato.
- Recuperación de contraseña por correo.

**Decisión de producto:** no hay pago en línea. La venta se cierra por WhatsApp: el pago y la entrega se coordinan en el chat (decisión del Product Owner del 10 de noviembre). El envío es solo a domicilio, a los distritos con tarifa.

El contrato completo de la API está en [`docs/API.md`](docs/API.md) y la colección de Postman en [`docs/postman/`](docs/postman/).

---

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React (Vite) |
| Backend | FastAPI (Python) con SQLAlchemy |
| Base de datos | PostgreSQL en Supabase |
| Almacenamiento de imágenes y comprobantes | Supabase Storage |
| Autenticación | JWT emitido por el backend (dura 30 minutos) |
| Correo | Brevo, por su API HTTP |
| Despliegue frontend | Vercel |
| Despliegue backend | Render |
| Pruebas | pytest |
| Diseño | Figma |
| Gestión | Jira (proyecto `AKASH`) |

> Cualquier cambio de stack se acuerda en equipo y se refleja aquí y en el informe.

---

## Estructura

```
akash-store-web/
├── backend/            # API FastAPI
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py   # Lectura de variables de entorno
│   │   ├── models/     # Modelos de la base de datos (idénticos a las tablas de Supabase)
│   │   ├── routers/    # Endpoints por módulo (públicos y /admin)
│   │   ├── schemas/    # Validación con Pydantic
│   │   └── services/   # Lógica de negocio
│   ├── scripts/        # Carga de datos, cuenta de la propietaria y generador de Postman
│   ├── tests/          # pytest
│   └── requirements.txt
├── frontend/           # Aplicación React
│   ├── src/
│   │   ├── pages/      # Tienda (Catalogo, Pedido, Envios) y panel (admin/)
│   │   ├── components/
│   │   ├── context/
│   │   ├── services/   # Llamadas a la API
│   │   └── utils/
│   └── package.json
├── docs/
│   ├── API.md          # Contrato de la API para el frontend
│   ├── postman/        # Colección y entornos (Render y local)
│   └── sql/            # Cambios de esquema y cargas de datos, versionados
├── CONTRIBUTING.md     # Cómo trabajamos — léelo antes de tu primer commit
└── README.md
```

---

## Levantar el proyecto en local

**Requisitos:** Python 3.11 o superior, Node 20 o superior, Git.

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # completa los valores (ver más abajo)
uvicorn app.main:app --reload
```

API en `http://localhost:8000`. Documentación automática en `http://localhost:8000/docs`.

Scripts del backend (desde `backend/`, con el `.env` apuntando a Supabase). Los de carga simulan por defecto y solo escriben con `--aplicar`:

| Script | Para qué |
|---|---|
| `python -m scripts.crear_propietaria` | Crea la cuenta del panel (pide email y contraseña) |
| `python -m scripts.restablecer_contrasena` | Plan de emergencia si la propietaria pierde el acceso |
| `python -m scripts.seed_distritos` | Carga los 43 distritos de Lima y 7 del Callao, sin zona |
| `python -m scripts.seed_productos` | Carga productos de ejemplo, despublicados y sin fotos |
| `python -m scripts.inventario_inicial` | HU034: respalda con un movimiento el stock que existía antes (una sola vez) |
| `python -m scripts.generar_postman` | Regenera `docs/postman/` y falla si alguna ruta de la API no está en la colección |

Ningún script crea ni modifica tablas: el esquema se administra en Supabase.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Aplicación en `http://localhost:5173`.

---

## Pruebas

```bash
cd backend
pytest
```

Más de quinientas pruebas automáticas, una por escenario de aceptación de las historias. Usan SQLite en memoria y nunca tocan Supabase, Storage ni Brevo, así que se pueden correr sin credenciales. La suite completa tarda unos minutos.

Antes de abrir un pull request: `pytest` en verde y, si cambiaste rutas, `python -m scripts.generar_postman` (falla si una ruta no está en la colección). En el frontend: `npm run build` y `npx eslint .`.

---

## Variables de entorno

**Nunca** subas un archivo `.env` al repositorio. Solo se versiona `.env.example`, con los nombres de las variables y sin valores.

Las credenciales reales están en el gestor de contraseñas compartido del equipo. Si no tienes acceso, pídeselo al Product Owner.

### backend/.env

```
DATABASE_URL=              # Supabase → Connect → Session pooler (Render no llega a la conexión directa IPv6)
SUPABASE_URL=              # https://<ref>.supabase.co
SUPABASE_SECRET_KEY=       # llave secreta (sb_secret_...); solo la usa el backend para Storage
SUPABASE_BUCKET=productos  # bucket público de fotos de producto
SUPABASE_BUCKET_COMPROBANTES=comprobantes   # bucket PRIVADO de comprobantes de compra (AKASH-115)
JWT_SECRET=                # cadena aleatoria larga: python -c "import secrets; print(secrets.token_urlsafe(48))"
JWT_EXPIRE_MINUTES=30
CORS_ORIGINS=http://localhost:5173          # en Render: también la URL de Vercel, separadas por coma
PUBLICAR_EXIGE_FOTO=false  # true = no se puede publicar un producto sin al menos una foto (HU016)
FRONTEND_URL=http://localhost:5173          # base de los enlaces que van en los correos (recuperación de contraseña)
FOTO_GENERICA_URL=         # opcional: por defecto, placeholders/producto.webp del bucket (productos sin foto)
AVISO_PIEZA_NATURAL=       # opcional: texto del aviso "pieza natural" de la ficha; vacío = texto por defecto
BREVO_API_KEY=             # API de Brevo para los correos; vacía = no se envía y el enlace va al log
CORREO_REMITENTE=          # remitente verificado en Brevo (Senders)
CORREO_REMITENTE_NOMBRE=Akash Store
```

Render gratuito bloquea los puertos SMTP: por eso el correo se envía por la API HTTP de Brevo.

### frontend/.env

```
VITE_API_URL=http://localhost:8000
VITE_WHATSAPP_NUMBER=      # número de la tienda, sin + ni espacios (51 + 9 dígitos)
```

En Vercel se configuran las mismas variables del frontend (con `VITE_API_URL` apuntando a la API de Render). Las variables `VITE_` se incrustan al compilar: tras cambiarlas hay que volver a desplegar.

---

## Base de datos y cambios de esquema

El esquema vive en Supabase y **no** lo crea el backend (nunca se usa `create_all` contra la base real). Los modelos de SQLAlchemy deben ser idénticos a las tablas.

Todo cambio de esquema o carga de datos va como un script SQL versionado en [`docs/sql/`](docs/sql/) (con fecha y sprint en el nombre), que ejecuta una persona del equipo en el editor SQL de Supabase. Regla de oro:

> **El SQL se ejecuta y se verifica en Supabase ANTES de fusionar el código que lo usa.** Si no, producción responde 500 hasta que se ejecute (nos pasó con las tablas de compras y movimientos).

Todas las tablas tienen seguridad a nivel de fila (RLS) activa y sin políticas: solo el backend entra, con el rol de `DATABASE_URL`; los roles `anon` y `authenticated` de Supabase no tienen acceso.

---

## Despliegue y operación

| Pieza | Dónde | Cómo se despliega |
|---|---|---|
| Frontend | Vercel (proyecto `akash-store`) | Cada fusión a `main` despliega producción; cada pull request genera una vista previa |
| Backend | Render (servicio web) | Cada fusión a `main` vuelve a desplegar; el comando de inicio es `uvicorn app.main:app` |
| Base de datos y fotos | Supabase (plan Pro) | Con scripts SQL manuales (ver arriba); buckets `productos` (público) y `comprobantes` (privado) |
| Correo | Brevo | Remitente verificado; solo la API key va en Render |

**Después de cada despliegue del backend**, comprueba que está sano: `https://akash-store-api.onrender.com/docs` abre, y una ruta pública (por ejemplo `/envio/tarifas`) responde 200. Las rutas de `/admin` sin token deben responder 401, nunca 500.

**Render gratuito "duerme"** tras 15 minutos sin uso: la primera petición puede tardar cerca de un minuto. No es una falla.

**Respaldos.** Supabase Pro hace un respaldo diario con retención de 7 días. Están pendientes: probar una restauración fuera de producción y respaldar el bucket de fotos, que Supabase no incluye en el respaldo de la base.

**Datos de prueba.** No dejes pedidos, productos ni compras de prueba en producción. Si hace falta probar con la base real, usa un nombre identificable y bórralo al terminar: revisa antes todas las dependencias (detalle, historial, movimientos de stock) y borra en una sola transacción.

**Cuenta de la propietaria.** Se crea con `python -m scripts.crear_propietaria`. Si pierde el acceso, `python -m scripts.restablecer_contrasena`.

---

## Cómo trabajamos

Está detallado en [`CONTRIBUTING.md`](CONTRIBUTING.md). En resumen:

1. Una rama por historia: `feature/HUxxx-descripcion`, siempre desde `main` actualizado.
2. Pruebas y `docs/API.md` actualizados en la misma rama.
3. Pull request **contra `main`**, revisado por otro integrante, y se borra la rama al fusionar. Los PRs apilados sobre otras ramas no llegan a `main`.
4. Una historia está terminada cuando su código está en `main`, probado y con los escenarios de aceptación verificados (Definición de Terminado).

---

## Equipo

| Integrante | Rol | Foco técnico |
|---|---|---|
| Correa Reyes, Raúl Benjamín | Developer | Backend y base de datos |
| Cruces Contreras, Fiorella | Scrum Master | QA |
| Quiroz Luna, Jeremies Ronaldo | Developer | Frontend |
| Cervantes Galvan, Litzy Shannon | Developer | Full stack, UX/UI e integración |
| López Maya, Diego Arturo | Product Owner · Integrador | Apoyo en base de datos y migraciones |

---

## Calendario

| Sprint | Del | Al | Entrega en ISIL+ |
|---|---|---|---|
| 1 | 22 set | 12 oct | Avance 2 — lunes 12 de octubre, 23:59 |
| 2 | 13 oct | 2 nov | Avance 3 — lunes 2 de noviembre, 23:59 |
| 3 | 3 nov | 23 nov | Avance 4 — lunes 23 de noviembre, 23:59 |
| 4 | 24 nov | 14 dic | Proyecto Final — lunes 14 de diciembre, 23:59 |

Sprints de tres semanas. La Sprint Review con la propietaria se hace dos o tres días antes de cada cierre, y su feedback entra al backlog antes de la exposición.

**Sprint 1:** entorno desplegado, registro de productos con variantes y catálogo público visible con el catálogo real cargado.
**Sprint 2:** ficha de producto completa, carrito, y el inventario por movimientos con compras.
**Sprint 3:** pedido por WhatsApp, gestión de pedidos (estados y confirmación de venta), ventas del mes y filtros del catálogo. Con esto el MVP quedó completo.
**Sprint 4:** envío con tarifa por distrito, nombre completo y dirección en el pedido, dashboard, ranking de productos, clientas recurrentes, seguridad (RLS), pruebas de aceptación con la propietaria, documentación y entrega.

---

## Enlaces

- **Backlog en Jira:** proyecto `AKASH`
- **Diseño en Figma:** [completar]
- **Catálogo público desplegado:** https://akash-store-one.vercel.app
- **Panel de administración:** https://akash-store-one.vercel.app/admin
- **API y documentación interactiva:** https://akash-store-api.onrender.com/docs

---

## Reglas que no se negocian

1. **Ninguna credencial entra al repositorio.** Ni contraseñas, ni cadenas de conexión, ni llaves de API, ni "temporalmente". Borrar un secreto del historial de Git es un dolor de cabeza; evitarlo cuesta cero.
2. **Nadie sube directo a `main`.** Todo entra por pull request con revisión de otro integrante.
3. **Ningún dato personal de clientas reales** en el repositorio, en capturas ni en datos de prueba.

---

## Contexto académico

Proyecto Tecnológico, ISIL, periodo 2026-2, NRC 3710. Dieciséis semanas, cinco sprints, marco Scrum.

El producto funcionando es el entregable principal; la documentación lo acompaña pero no lo sustituye.
