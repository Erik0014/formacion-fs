"""
Parser: Norte_ventas_nov2026.xlsx
Hoja: Ventas
Header fila 1: Fecha | Cod Producto | Descripción | Ciudad | Punto de venta | Cantidad | Valor Total
Fechas: datetime de Excel (ya vienen como objeto Python)
"""
from __future__ import annotations
from pathlib import Path
import openpyxl
from motor.modelos import FilaNormalizada
from motor.parsers.base import ParserBase


class ParserNorte(ParserBase):
    nombre_distribuidor = "Norte"

    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        wb = openpyxl.load_workbook(archivo, data_only=True)
        ws = wb["Ventas"]
        filas: list[FilaNormalizada] = []

        for excel_row, row in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
            if not any(row):
                continue
            fecha_raw, sku_raw, _desc, ciudad_raw, punto_venta_raw, cant_raw, valor_raw = row
            # Ignorar filas de totales (ej: celda fecha = 'TOTAL')
            if isinstance(fecha_raw, str) and "total" in fecha_raw.lower():
                continue

            # Fecha: viene como datetime de Python
            fecha_str: str | None = None
            if hasattr(fecha_raw, "strftime"):
                fecha_str = fecha_raw.strftime("%Y-%m-%d")
            elif fecha_raw is not None:
                fecha_str = str(fecha_raw).strip() or None

            filas.append(FilaNormalizada(
                distribuidor=self.nombre_distribuidor,
                archivo_origen=archivo.name,
                hoja_origen="Ventas",
                fila_excel=excel_row,
                fecha=fecha_str,
                sku=str(sku_raw).strip() if sku_raw else None,
                ciudad=str(ciudad_raw).strip() if ciudad_raw else None,
                punto_venta=str(punto_venta_raw).strip() if punto_venta_raw else None,
                unidades=int(cant_raw) if isinstance(cant_raw, (int, float)) else None,
                valor=float(valor_raw) if isinstance(valor_raw, (int, float)) else None,
            ))

        return filas
