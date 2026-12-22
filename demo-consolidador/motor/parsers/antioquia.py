"""
Parser: Antioquia_ventas_nov2026.xlsx
Hoja: Hoja1
Filas 1-3: encabezado del reporte (ignorar)
Fila 4: header real: SKU | Producto | Municipio | Cliente | Unid. | Venta ($) | Fecha venta
Valor: string con formato '$ 1.232.980' → limpiar
Fecha: string 'DD/MM/YYYY' (columna 7, última)
"""
from __future__ import annotations
import re
from pathlib import Path
import openpyxl
from motor.modelos import FilaNormalizada
from motor.parsers.base import ParserBase


def _limpiar_valor(raw) -> float | None:
    """'$ 1.232.980' o '$ 42.650' → float."""
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw)
    texto = re.sub(r"[^\d,]", "", str(raw))   # quita $, espacios y puntos de miles
    texto = texto.replace(",", ".")            # coma decimal → punto
    try:
        return float(texto)
    except ValueError:
        return None


def _parsear_fecha_dmY(raw) -> str | None:
    """'27/11/2026' → '2026-11-27'"""
    if not raw:
        return None
    partes = str(raw).strip().split("/")
    if len(partes) == 3:
        d, m, a = partes
        return f"{a}-{m.zfill(2)}-{d.zfill(2)}"
    return str(raw).strip() or None


class ParserAntioquia(ParserBase):
    nombre_distribuidor = "Antioquia"

    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        wb = openpyxl.load_workbook(archivo, data_only=True)
        ws = wb["Hoja1"]
        filas: list[FilaNormalizada] = []

        # Header en fila 4; datos desde fila 5
        for excel_row, row in enumerate(ws.iter_rows(min_row=5, values_only=True), start=5):
            if not any(row):
                continue
            sku_raw, _prod, ciudad_raw, cliente_raw, cant_raw, valor_raw, fecha_raw = row

            filas.append(FilaNormalizada(
                distribuidor=self.nombre_distribuidor,
                archivo_origen=archivo.name,
                hoja_origen="Hoja1",
                fila_excel=excel_row,
                fecha=_parsear_fecha_dmY(fecha_raw),
                sku=str(sku_raw).strip() if sku_raw else None,
                ciudad=str(ciudad_raw).strip() if ciudad_raw else None,
                punto_venta=str(cliente_raw).strip() if cliente_raw else None,
                unidades=int(cant_raw) if isinstance(cant_raw, (int, float)) else None,
                valor=_limpiar_valor(valor_raw),
            ))

        return filas
