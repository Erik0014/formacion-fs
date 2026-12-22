"""
Tipos de datos compartidos entre parsers, reglas y la API.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Literal


Severidad = Literal["error", "advertencia", "transformacion"]


@dataclass
class FilaNormalizada:
    """Una fila ya convertida al formato estándar."""
    distribuidor: str
    archivo_origen: str
    hoja_origen: str
    fila_excel: int          # número de fila tal como se ve en Excel

    # Campos estándar
    fecha: str | None        # YYYY-MM-DD
    sku: str | None
    ciudad: str | None
    punto_venta: str | None
    unidades: int | None
    valor: float | None

    # Estado tras aplicar reglas
    tiene_error: bool = False
    tiene_advertencia: bool = False


@dataclass
class Hallazgo:
    distribuidor: str
    archivo: str
    hoja: str
    fila_excel: int
    columna: str
    valor_original: str
    regla: str
    severidad: Severidad
    detalle: str


@dataclass
class ResumenDistribuidor:
    distribuidor: str
    filas_leidas: int = 0
    filas_error: int = 0
    filas_advertencia: int = 0
    filas_consolidado: int = 0
    unidades: int = 0
    valor: float = 0.0


@dataclass
class ResultadoConsolidacion:
    periodo: str                              # ej. "2026-11"
    filas_limpias: list[FilaNormalizada] = field(default_factory=list)
    hallazgos: list[Hallazgo] = field(default_factory=list)
    resumenes: list[ResumenDistribuidor] = field(default_factory=list)
