from datetime import datetime
from pathlib import Path
from typing import List
from uuid import uuid4

from bson import ObjectId
from database import coleccion_pedidos_pasteleria, verificar_conexion
from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from models import Pedido, PedidoUpdate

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
    pedidos = await coleccion_pedidos_pasteleria.find().to_list(length=100)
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

    nuevo_pedido = {
        "producto": producto,
        "cliente": cliente,
        "precio": precio,
        "entregado": entregado,
        "imagen_url": url_limpia,
        "fecha_creacion": datetime.now(),
    }
    resultado = await coleccion_pedidos_pasteleria.insert_one(nuevo_pedido)
    return await coleccion_pedidos_pasteleria.find_one({"_id": resultado.inserted_id})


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

    pedido = await coleccion_pedidos_pasteleria.find_one({"_id": ObjectId(id)})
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

    resultado = await coleccion_pedidos_pasteleria.update_one(
        {"_id": ObjectId(pedido_id)}, {"$set": datos_a_actualizar}
    )

    if resultado.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No es posible actualizar. El pedido con ID '{pedido_id}' no existe.",
        )

    return await coleccion_pedidos_pasteleria.find_one({"_id": ObjectId(pedido_id)})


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

    resultado_eliminacion = await coleccion_pedidos_pasteleria.delete_one(
        {"_id": ObjectId(id)}
    )

    if resultado_eliminacion.deleted_count == 1:
        return {"mensaje": f"Pedido con ID '{id}' eliminado exitosamente de MongoDB."}

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"No es posible eliminar. El pedido con ID '{id}' no existe en la base de datos.",
    )