"""Interfaz base para todos los parsers de distribuidores."""
from __future__ import annotations
from abc import ABC, abstractmethod
from pathlib import Path
from motor.modelos import FilaNormalizada


class ParserBase(ABC):
    nombre_distribuidor: str = ""

    @abstractmethod
    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        """Lee el archivo y devuelve filas en formato estándar (sin validar aún)."""
        ...
