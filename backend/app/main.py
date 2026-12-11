from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.routers.admin_clientas import router as admin_clientas_router
from app.routers.admin_compras import router as admin_compras_router
from app.routers.admin_dashboard import router as admin_dashboard_router
from app.routers.admin_envios import router as admin_envios_router
from app.routers.admin_imagenes import router as admin_imagenes_router
from app.routers.admin_intenciones import router as admin_intenciones_router
from app.routers.admin_movimientos import router as admin_movimientos_router
from app.routers.admin_pedidos import router as admin_pedidos_router
from app.routers.admin_productos import router as admin_productos_router
from app.routers.admin_variantes import router as admin_variantes_router
from app.routers.admin_ventas import router as admin_ventas_router
from app.routers.admin_ranking import router as admin_ranking_router
from app.routers.avisame import router as avisame_router
from app.routers.auth import router as auth_router
from app.routers.carrito import router as carrito_router
from app.routers.catalogo import router as catalogo_router
from app.routers.envio import router as envio_router
from app.routers.pedidos import router as pedidos_router

app = FastAPI(title="Akash Store API")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS,
                   allow_methods=["*"], allow_headers=["*"])
app.include_router(auth_router)
app.include_router(admin_productos_router)
app.include_router(admin_variantes_router)
app.include_router(admin_movimientos_router)
app.include_router(admin_compras_router)
app.include_router(admin_imagenes_router)
app.include_router(admin_intenciones_router)
app.include_router(admin_envios_router)
app.include_router(admin_pedidos_router)
app.include_router(admin_ventas_router)
app.include_router(admin_clientas_router)
app.include_router(admin_ranking_router)
app.include_router(admin_dashboard_router)
app.include_router(envio_router)
app.include_router(catalogo_router)
app.include_router(carrito_router)
app.include_router(pedidos_router)
app.include_router(avisame_router)

@app.get("/health")
def health():
    return {"status": "ok"}
