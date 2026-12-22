"""
Carga el catálogo maestro una sola vez y expone helpers para validar SKU y ciudades.
"""
from __future__ import annotations
import re
import unicodedata
from pathlib import Path
import openpyxl

CATALOGO_PATH = Path(__file__).parent.parent / "datos" / "catalogo_maestro.xlsx"


def _normalizar(texto: str) -> str:
    """Quita tildes, pasa a minúsculas y colapsa espacios."""
    if not texto:
        return ""
    nfkd = unicodedata.normalize("NFKD", str(texto))
    sin_tildes = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"\s+", " ", sin_tildes).strip().lower()


class Catalogo:
    def __init__(self, path: Path = CATALOGO_PATH):
        wb = openpyxl.load_workbook(path, data_only=True)

        # --- Productos ---
        ws_prod = wb["Productos"]
        self._productos: dict[str, dict] = {}          # SKU actual → datos
        self._codigo_anterior: dict[str, str] = {}     # código PRA → SKU actual
        self._sku_norm: dict[str, str] = {}            # sku normalizado → SKU actual

        for row in ws_prod.iter_rows(min_row=2, values_only=True):
            sku, cod_ant, nombre, categoria, precio, activo = row
            if not sku:
                continue
            sku = str(sku).strip()
            self._productos[sku] = {
                "sku": sku,
                "nombre": nombre,
                "categoria": categoria,
                "precio_lista": precio,
                "activo": str(activo).strip().lower() == "sí",
            }
            self._sku_norm[_normalizar(sku)] = sku
            if cod_ant:
                self._codigo_anterior[str(cod_ant).strip()] = sku

        # --- Ciudades ---
        ws_ciud = wb["Ciudades"]
        self._ciudad_oficial: dict[str, str] = {}  # norm variante → nombre oficial

        for row in ws_ciud.iter_rows(min_row=2, values_only=True):
            oficial, _dpto, variantes = row
            if not oficial:
                continue
            norm_oficial = _normalizar(oficial)
            self._ciudad_oficial[norm_oficial] = str(oficial).strip()
            if variantes:
                for v in str(variantes).split(";"):
                    v = v.strip()
                    if v:
                        self._ciudad_oficial[_normalizar(v)] = str(oficial).strip()

    # ── Productos ──────────────────────────────────────────────────────────────

    def resolver_sku(self, raw: str) -> tuple[str | None, bool]:
        """
        Devuelve (sku_actual, fue_traducido).
        Tolera mayúsculas, espacios y guiones extra (ej: 'lp - 1027').
        Si no existe, devuelve (None, False).
        """
        if not raw:
            return None, False
        raw = str(raw).strip()
        # Normalizar espacios en el código: 'lp - 1027' → 'LP-1027'
        normalizado = re.sub(r"\s*-\s*", "-", raw).upper()
        if normalizado in self._productos:
            return normalizado, False
        # Buscar por código anterior
        if raw in self._codigo_anterior:
            return self._codigo_anterior[raw], True
        if normalizado in self._codigo_anterior:
            return self._codigo_anterior[normalizado], True
        return None, False

    def get_producto(self, sku: str) -> dict | None:
        return self._productos.get(sku)

    def es_activo(self, sku: str) -> bool:
        prod = self._productos.get(sku)
        return bool(prod and prod["activo"])

    def precio_lista(self, sku: str) -> float | None:
        prod = self._productos.get(sku)
        return prod["precio_lista"] if prod else None

    # ── Ciudades ───────────────────────────────────────────────────────────────

    def resolver_ciudad(self, raw: str) -> tuple[str | None, bool]:
        """
        Devuelve (ciudad_oficial, fue_reconocida).
        Tolera tildes, mayúsculas y espacios de sobra.
        """
        if not raw:
            return None, False
        norm = _normalizar(str(raw))
        oficial = self._ciudad_oficial.get(norm)
        if oficial:
            return oficial, True
        return str(raw).strip(), False


# Singleton para no recargar el archivo en cada request
_catalogo: Catalogo | None = None


def get_catalogo() -> Catalogo:
    global _catalogo
    if _catalogo is None:
        _catalogo = Catalogo()
    return _catalogo
