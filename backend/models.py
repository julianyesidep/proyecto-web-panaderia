from datetime import datetime
from multiprocessing.sharedctypes import Value
from typing import Annotated, Optional

from bson import ObjectId

# se importa httpurl y field_validator para exigir imagenes con https
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, field_validator
from pydantic_core import core_schema


class _ObjectIdPydanticAnnotation:
    @classmethod
    def __get_pydantic_core_schema__(cls, source_type, handler):
        def validate(v):
            if isinstance(v, ObjectId):
                return str(v)
            if isinstance(v, str) and ObjectId.is_valid(v):
                return v
            raise ValueError("Id invalido de MongoDB (ObjectId)")

        return core_schema.json_or_python_schema(
            json_schema=core_schema.str_schema(),
            python_schema=core_schema.no_info_plain_validator_function(validate),
            serialization=core_schema.to_string_ser_schema(),
        )


PyObjectId = Annotated[str, _ObjectIdPydanticAnnotation]


class PedidoTorta(BaseModel):
    producto: str = Field(
        ...,
        min_length=1,
        max_length=150,
        description="Ingrese nombre del Producto",
        examples=["Example: Mantecada"],
    )
    cliente: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Ingrese nombre del Cliente",
        examples=["Example: Juan Perez"],
    )
    precio: float = Field(
        ..., ge=0, description="Precio del Producto", examples=[10000.00]
    )
    entregado: bool = Field(
        default=False,
        description="El pedido no ha sido entregado",
    )
    # Se crea un nuevo campo para exigir la imagen del producto
    imagen_url: str = Field(
        ...,
        min_length=10,
        description="Url de la imagen del Producto",
        examples=["https://ejemplo.com/mantecada.jpg"],
    )

    # Se crea la siguiente funcion para validar si la imagen tiene le formato Https
    @field_validator("imagen_url")
    @classmethod
    def validar_imagen_https(cls, valor: str) -> str:
        url = valor.strip()
        if not url.startswith("https://") or url.startswith("data:image"):
            raise ValueError("La URL de la imagen no es valida")
        return url


class PedidoCreate(PedidoTorta):
    pass


class PedidoUpdate(BaseModel):
    producto: Optional[str] = Field(None, min_length=1, max_length=150)
    cliente: Optional[str] = Field(None, min_length=1, max_length=100)
    precio: Optional[float] = Field(None, ge=0)
    entregado: Optional[bool] = None
    imagen_url: Optional[str] = Field(None, min_length=10)

    @field_validator("imagen_url")
    @classmethod
    def validar_imagen_https(cls, valor: str) -> str:
        if valor is None:
            return None
        url = valor.strip()
        if not url.startswith("https://") or url.startswith("data:image"):
            raise ValueError("La URL de la imagen no es valida")
        return url


class Pedido(PedidoTorta):
    id: PyObjectId = Field(
        alias="_id", description="Identificador unico ObjectId de MongoDB"
    )
    fecha_creacion: datetime = Field(
        default_factory=datetime.now, description="Fecha de registro"
    )
    imagen_url: str = Field(..., description="URL de la imagen del producto")

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
        json_schema_extra={
            "examples": [
                {
                    "_id": "1234567890abcdef09876543",
                    "producto": "Mantecada",
                    "cliente": "Pepito Perez",
                    "precio": 10000.00,
                    "entregado": False,
                    "fecha_creacion": "2026-11-05T18:30:00",
                }
            ]
        },
    )


# Creacion de modelo para la segunda coleccion
class OperacionBase(BaseModel):
    pedido_id: PyObjectId = Field(
        ...,
        description="ID del Pedido",
    )
    direccion: str = Field(
        ...,
        min_length=1,
        max_length=150,
        description="Direccion de entrega del Pedido",
        examples=["Calle 30 #4-60 Barrio Las Flores"],
    )
    repartidor: str = Field(
        ...,
        min_length=1,
        max_length=75,
        description="Nombre del Repartidor",
        examples=["Juan Perez"],
    )


class OperacionCreate(OperacionBase):
    pass


class Operacion(OperacionBase):
    id: PyObjectId = Field(
        alias="_id",
        description="Identificador unico ObjectId del movimiento en MongoDB",
    )
    fecha_creacion: datetime = Field(
        default_factory=datetime.now, description="Fecha de registro"
    )

    model_config = ConfigDict(
        populate_by_name=True,
        arbitrary_types_allowed=True,
    )
