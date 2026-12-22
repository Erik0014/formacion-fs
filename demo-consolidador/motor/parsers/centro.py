"""
Parser: Centro_ventas_nov2026.xlsx
Hoja: Detalle
Header fila 1: Mes | Referencia | Nombre | Ciudad | Establecimiento | Unidades | Valor venta
Fecha: solo el mes 'nov-2026' → se toma como primer día del mes para validación
"""
from __future__ import annotations
from pathlib import Path
import openpyxl
from motor.modelos import FilaNormalizada
from motor.parsers.base import ParserBase

_MES_MAP = {
    "ene": "01", "feb": "02", "mar": "03", "abr": "04",
    "may": "05", "jun": "06", "jul": "07", "ago": "08",
    "sep": "09", "oct": "10", "nov": "11", "dic": "12",
}


def _parsear_mes(raw) -> str | None:
    """'nov-2026' → '2026-11-01' (primer día del mes)."""
    if not raw:
        return None
    texto = str(raw).strip().lower()
    partes = texto.split("-")
    if len(partes) == 2:
        mes_abrev, anio = partes[0], partes[1]
        mes_num = _MES_MAP.get(mes_abrev[:3])
        if mes_num and anio.isdigit():
            return f"{anio}-{mes_num}-01"
    return None


class ParserCentro(ParserBase):
    nombre_distribuidor = "Centro"

    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        wb = openpyxl.load_workbook(archivo, data_only=True)
        ws = wb["Detalle"]
        filas: list[FilaNormalizada] = []

        for excel_row, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not any(row):
                continue
            mes_raw, ref_raw, _nombre, ciudad_raw, estab_raw, unid_raw, valor_raw = row

            filas.append(FilaNormalizada(
                distribuidor=self.nombre_distribuidor,
                archivo_origen=archivo.name,
                hoja_origen="Detalle",
                fila_excel=excel_row,
                fecha=_parsear_mes(mes_raw),
                sku=str(ref_raw).strip() if ref_raw else None,
                ciudad=str(ciudad_raw).strip() if ciudad_raw else None,
                punto_venta=str(estab_raw).strip() if estab_raw else None,
                unidades=int(unid_raw) if isinstance(unid_raw, (int, float)) else None,
                valor=float(valor_raw) if isinstance(valor_raw, (int, float)) else None,
            ))

        return filas
