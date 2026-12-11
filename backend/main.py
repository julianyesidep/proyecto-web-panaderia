from datetime import datetime
from pathlib import Path
from typing import List
from uuid import uuid4

from bson import ObjectId
from database import coleccion_catalogo, coleccion_operaciones, verificar_conexion
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from models import Operacion, OperacionCreate, Pedido, PedidoCreate, PedidoUpdate
from pydantic import ValidationError

UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
}
MAX_IMAGE_SIZE = 10 * 1024 * 1024

app = FastAPI(
    title="API PARA GESTION DE PEDIDOS DE UNA PASTELERIA",
    description="API RESTful asincrona con FastAPI y MongoDB (FARM Stack).",
    version="1.0.0",
)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://proyecto-web-panaderia.vercel.app",
        "*",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup_db_client():
    await verificar_conexion()


@app.get("/", tags=["Raíz"])
async def root():
    return {
        "mensaje": "Bienvenido al servicio de gestion de pedidos para una pastelería",
        "documentation": "/docs",
    }


@app.get(
    "/pedidos",
    response_model=List[Pedido],
    status_code=status.HTTP_200_OK,
    tags=["Pedidos"],
    summary="Obtener todos los pedidos registrados",
)
async def get_todos_los_pedidos():
    pedidos = await coleccion_catalogo.find().to_list(length=100)
    return pedidos


@app.post(
    "/pedidos",
    response_model=Pedido,
    status_code=status.HTTP_201_CREATED,
    tags=["Pedidos"],
    summary="Crear un nuevo pedido en MongoDB",
)
async def create_pedido(
    producto: str = Form(...),
    cliente: str = Form(...),
    precio: float = Form(...),
    entregado: bool = Form(False),
    imagen_url: str | None = Form(None),
    imagenes: UploadFile | None = File(None),
):
    url_limpia = imagen_url.strip() if imagen_url and imagen_url.strip() else None
    if imagenes and imagenes.filename:
        extension = IMAGE_TYPES.get(imagenes.content_type or "")
        if not extension:
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="El archivo debe ser una imagen JPEG, PNG, GIF o WEBP.",
            )

        contenido = await imagenes.read(MAX_IMAGE_SIZE + 1)
        if len(contenido) > MAX_IMAGE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="La imagen no puede superar los 10 MB.",
            )

        nombre_archivo = f"{uuid4().hex}{extension}"
        (UPLOAD_DIR / nombre_archivo).write_bytes(contenido)
        url_limpia = f"/uploads/{nombre_archivo}"

    try:
        pedido_validado = PedidoCreate(
            producto=producto,
            cliente=cliente,
            precio=precio,
            entregado=entregado,
            imagen_url=url_limpia or "",
        )
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=exc.errors(),
        )

    nuevo_pedido = {
        "producto": producto,
        "cliente": cliente,
        "precio": precio,
        "entregado": entregado,
        "imagen_url": pedido_validado.imagen_url,
        "fecha_creacion": datetime.now(),
    }
    resultado = await coleccion_catalogo.insert_one(nuevo_pedido)
    return await coleccion_catalogo.find_one({"_id": resultado.inserted_id})


@app.get(
    "/pedidos/{id}",
    response_model=Pedido,
    status_code=status.HTTP_200_OK,
    tags=["Pedidos"],
    summary="Buscar pedido por ObjectId",
)
async def get_pedido_por_id(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectId valido de MongoDB.",
        )

    pedido = await coleccion_catalogo.find_one({"_id": ObjectId(id)})
    if pedido:
        return pedido

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"El pedido con ID '{id}' no fue encontrado en la base de datos.",
    )


@app.put(
    "/pedidos/{pedido_id}",
    response_model=Pedido,
    status_code=status.HTTP_200_OK,
    tags=["Pedidos"],
    summary="Actualizar estado o campos de un pedido",
)
async def update_pedido(pedido_id: str, pedido_update: PedidoUpdate):
    if not ObjectId.is_valid(pedido_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{pedido_id}' no es un ObjectId valido.",
        )

    datos_a_actualizar = pedido_update.model_dump(exclude_unset=True)

    if not datos_a_actualizar:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No se enviaron campos para actualizar.",
        )

    resultado = await coleccion_catalogo.update_one(
        {"_id": ObjectId(pedido_id)}, {"$set": datos_a_actualizar}
    )

    if resultado.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No es posible actualizar. El pedido con ID '{pedido_id}' no existe.",
        )

    return await coleccion_catalogo.find_one({"_id": ObjectId(pedido_id)})


@app.delete(
    "/pedidos/{id}",
    status_code=status.HTTP_200_OK,
    tags=["Pedidos"],
    summary="Eliminar pedido de MongoDB",
)
async def delete_pedido(id: str):
    if not ObjectId.is_valid(id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El formato del ID '{id}' no es un ObjectID valido.",
        )

    resultado_eliminacion = await coleccion_catalogo.delete_one({"_id": ObjectId(id)})

    if resultado_eliminacion.deleted_count == 1:
        return {"mensaje": f"Pedido con ID '{id}' eliminado exitosamente de MongoDB."}

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible eliminar. El pedido con ID '{id}' no existe en la base de datos.",
    )


# Ruta POST para crear una nueva operacion,
# verificando que existan
# registron en el catalogo
@app.post(
    "/operaciones",
    response_model=Operacion,
    status_code=status.HTTP_201_CREATED,
    tags=["Operaciones"],
    summary="Crear operacion asociada a un pedido existente",
)
async def create_operacion(operacion: OperacionCreate):
    producto_existente = await coleccion_catalogo.find_one(
        {"_id": ObjectId(operacion.pedido_id)}
    )

    if not producto_existente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No existe un pedido con ID '{operacion.pedido_id}' en la coleccion de catalogo",
        )

    nueva_operacion = {
        "pedido_id": operacion.pedido_id,
        "direccion": operacion.direccion,
        "repartidor": operacion.repartidor,
    }

    resultado = await coleccion_operaciones.insert_one(nueva_operacion)
    return await coleccion_operaciones.find_one({"_id": resultado.inserted_id})


# Ruta GET para obtener todos los movimientos
@app.get(
    "/operaciones",
    response_model=List[Operacion],
    status_code=status.HTTP_200_OK,
    tags=["Operaciones"],
    summary="Obtener todas las operaciones registradas",
)
async def get_operaciones():
    return await coleccion_operaciones.find().to_list(length=100)


# ENDPOINT DE ANALISIS
@app.get(
    "/estadisticas",
    status_code=status.HTTP_200_OK,
    tags=["Estadisiticas"],
    summary="Obtener indicadores clave del negocio desde MongoDB",
)
async def get_estadisticas():
    total_catalogo = await coleccion_catalogo.count_documents({})
    total_entregados = await coleccion_catalogo.count_documents({"entregado": True})
    total_pendientes = total_catalogo - total_entregados
    total_operaciones = await coleccion_operaciones.count_documents({})

    pipeline_precios = [{"$group": {"_id": None, "suma_precios": {"$sum": "$precio"}}}]

    resultado_precios = await coleccion_catalogo.aggregate(pipeline_precios).to_list(
        length=1
    )

    valor_total_catalogo = (
        resultado_precios[0]["suma_precios"] if resultado_precios else 0.0
    )

    return {
        "total_pedidos": total_catalogo,
        "pedidos_entregados": total_entregados,
        "pedidos_pendientes": total_pendientes,
        "total_operaciones": total_operaciones,
        "valor_total_pedidos": valor_total_catalogo,
    }
