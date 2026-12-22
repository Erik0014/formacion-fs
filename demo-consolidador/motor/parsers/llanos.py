"""
Parser: Llanos_ventas_nov2026.csv
Separador: ;   Encoding: latin-1
Header: FECHA;CODIGO;NOMBRE PRODUCTO;CIUDAD;ESTABLECIMIENTO;CANT;VLR VENTA
Fechas: 'DD-MM-YYYY'
Valor: formato colombiano '29.240,00' (punto=miles, coma=decimal)
"""
from __future__ import annotations
import csv
import re
from pathlib import Path
from motor.modelos import FilaNormalizada
from motor.parsers.base import ParserBase


def _parsear_fecha(raw: str) -> str | None:
    """'20-11-2026' → '2026-11-20'"""
    partes = raw.strip().split("-")
    if len(partes) == 3:
        d, m, a = partes
        return f"{a}-{m.zfill(2)}-{d.zfill(2)}"
    return raw.strip() or None


def _limpiar_valor(raw: str) -> float | None:
    """'29.240,00' → 29240.0   |  '' → None"""
    texto = raw.strip()
    if not texto:
        return None
    # Quitar puntos de miles, cambiar coma decimal a punto
    texto = re.sub(r"\.", "", texto)
    texto = texto.replace(",", ".")
    try:
        return float(texto)
    except ValueError:
        return None


class ParserLlanos(ParserBase):
    nombre_distribuidor = "Llanos"

    def parsear(self, archivo: Path) -> list[FilaNormalizada]:
        filas: list[FilaNormalizada] = []

        with open(archivo, encoding="latin-1", newline="") as f:
            reader = csv.reader(f, delimiter=";")
            next(reader)  # saltar header
            for excel_row, cols in enumerate(reader, start=2):
                if len(cols) < 7:
                    continue
                fecha_raw, codigo_raw, _nombre, ciudad_raw, estab_raw, cant_raw, valor_raw = cols[:7]

                # Unidades
                unidades: int | None = None
                try:
                    unidades = int(cant_raw.strip())
                except (ValueError, AttributeError):
                    pass

                filas.append(FilaNormalizada(
                    distribuidor=self.nombre_distribuidor,
                    archivo_origen=archivo.name,
                    hoja_origen="(csv)",
                    fila_excel=excel_row,
                    fecha=_parsear_fecha(fecha_raw),
                    sku=codigo_raw.strip() if codigo_raw else None,
                    ciudad=ciudad_raw.strip() if ciudad_raw else None,
                    punto_venta=estab_raw.strip() if estab_raw else None,
                    unidades=unidades,
                    valor=_limpiar_valor(valor_raw),
                ))

        return filas
