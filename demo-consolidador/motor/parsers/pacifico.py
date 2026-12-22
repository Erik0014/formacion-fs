"""
Parser: Pacifico_ventas_nov2026.xlsx
2 hojas: Cali y Palmira
Header fila 1 (en cada hoja): date | sku | store | city | qty | amount
Fechas: string 'MM/DD/YYYY' (formato americano)
"""
from __future__ import annotations
from pathlib import Path
import openpyxl
from motor.modelos import FilaNormalizada
from motor.parsers.base import ParserBase


def _parsear_fecha_mdY(raw) -> str | None:
    """'11/22/2026' → '2026-11-22'"""
    if not raw:
        return None
    partes = str(raw).strip().split("/")
    if len(partes) == 3:
        m, d, a = partes
        return f"{a}-{m.zfill(2)}-{d.zfill(2)}"
    return str(raw).strip() or None


class ParserPacifico(ParserBase):
    nombre_distribuidor = "Pacifico"
    _HOJAS = ["Cali", "Palmira"]

    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        wb = openpyxl.load_workbook(archivo, data_only=True)
        filas: list[FilaNormalizada] = []

        for hoja in self._HOJAS:
            if hoja not in wb.sheetnames:
                continue
            ws = wb[hoja]
            for excel_row, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
                if not any(row):
                    continue
                fecha_raw, sku_raw, store_raw, city_raw, qty_raw, amount_raw = row

                filas.append(FilaNormalizada(
                    distribuidor=self.nombre_distribuidor,
                    archivo_origen=archivo.name,
                    hoja_origen=hoja,
                    fila_excel=excel_row,
                    fecha=_parsear_fecha_mdY(fecha_raw),
                    sku=str(sku_raw).strip() if sku_raw else None,
                    ciudad=str(city_raw).strip() if city_raw else None,
                    punto_venta=str(store_raw).strip() if store_raw else None,
                    unidades=int(qty_raw) if isinstance(qty_raw, (int, float)) else None,
                    valor=float(amount_raw) if isinstance(amount_raw, (int, float)) else None,
                ))

        return filas
