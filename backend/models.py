from datetime import datetime
from typing import Annotated, List, Optional

from bson import ObjectId
from pydantic import BaseModel, ConfigDict, Field
from pydantic.json_schema import JsonSchemaValue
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
        ..., gt=0, description="Precio del Producto", examples=[10000.00]
    )
    entregado: bool = Field(
        default=False,
        description="El pedido no ha sido entregado",
    )


class PedidoCreate(PedidoTorta):
    pass


class PedidoUpdate(BaseModel):
    producto: Optional[str] = Field(None, min_length=1, max_length=150)
    cliente: Optional[str] = Field(None, min_length=1, max_length=100)
    precio: Optional[float] = Field(None, gt=0)
    entregado: Optional[bool] = None


class Pedido(PedidoTorta):
    id: PyObjectId = Field(
        alias="_id", description="Identificador unico ObjectId de MongoDB"
    )
    fecha_creacion: datetime = Field(
        default_factory=datetime.now, description="Fecha de registro"
    )
    imagenes: List[str] = Field(
        default_factory=list, description="URLs de las imagenes"
    )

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
