"""
Motor de reglas: aplica las 9 reglas del brief sobre cada FilaNormalizada.
Devuelve la fila (posiblemente con campos transformados) y los hallazgos generados.
"""
from __future__ import annotations
from copy import deepcopy
from motor.modelos import FilaNormalizada, Hallazgo
from motor.catalogo import Catalogo


def _hallazgo(fila: FilaNormalizada, columna: str, valor_original, regla: str,
              severidad, detalle: str) -> Hallazgo:
    return Hallazgo(
        distribuidor=fila.distribuidor,
        archivo=fila.archivo_origen,
        hoja=fila.hoja_origen,
        fila_excel=fila.fila_excel,
        columna=columna,
        valor_original=str(valor_original),
        regla=regla,
        severidad=severidad,
        detalle=detalle,
    )


class MotorReglas:
    def __init__(self, catalogo: Catalogo, periodo: str, umbral_precio: float = 0.30):
        """
        periodo: 'YYYY-MM'  (ej. '2026-11')
        umbral_precio: fracción, 0.30 = 30%
        """
        self.cat = catalogo
        self.periodo = periodo          # 'YYYY-MM'
        self.umbral_precio = umbral_precio
        self._vistos: dict[str, set[tuple]] = {}  # para detectar duplicados por distribuidor

    def procesar_lote(
        self,
        filas: list[FilaNormalizada],
    ) -> tuple[list[FilaNormalizada], list[Hallazgo]]:
        """Procesa todas las filas de un distribuidor y devuelve (filas_resultado, hallazgos)."""
        hallazgos: list[Hallazgo] = []
        resultado: list[FilaNormalizada] = []

        # Resetear vistos para este distribuidor
        distrib = filas[0].distribuidor if filas else "?"
        self._vistos[distrib] = set()

        for fila in filas:
            fila = deepcopy(fila)
            fila_hallazgos: list[Hallazgo] = []

            fila_hallazgos += self._r1_campos_obligatorios(fila)
            fila_hallazgos += self._r2_sku_en_catalogo(fila)
            fila_hallazgos += self._r3_producto_inactivo(fila)
            fila_hallazgos += self._r4_fecha_periodo(fila)
            fila_hallazgos += self._r5_unidades_validas(fila)
            fila_hallazgos += self._r6_devoluciones(fila)
            fila_hallazgos += self._r7_duplicados(fila, distrib)
            fila_hallazgos += self._r8_precio_rango(fila)
            fila_hallazgos += self._r9_ciudad_oficial(fila)

            for h in fila_hallazgos:
                if h.severidad == "error":
                    fila.tiene_error = True
                elif h.severidad == "advertencia":
                    fila.tiene_advertencia = True

            hallazgos.extend(fila_hallazgos)
            resultado.append(fila)

        return resultado, hallazgos

    # ── Regla 1: Campos obligatorios ─────────────────────────────────────────

    def _r1_campos_obligatorios(self, fila: FilaNormalizada) -> list[Hallazgo]:
        halls = []
        for campo, valor in [
            ("fecha", fila.fecha),
            ("sku", fila.sku),
            ("unidades", fila.unidades),
            ("valor", fila.valor),
        ]:
            if valor is None or str(valor).strip() == "":
                halls.append(_hallazgo(
                    fila, campo, valor,
                    "R1 - Campos obligatorios", "error",
                    f"El campo '{campo}' es obligatorio y está vacío.",
                ))
        return halls

    # ── Regla 2: SKU en catálogo ─────────────────────────────────────────────

    def _r2_sku_en_catalogo(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if not fila.sku:
            return []  # ya reportado en R1
        sku_resuelto, fue_traducido = self.cat.resolver_sku(fila.sku)
        if sku_resuelto is None:
            return [_hallazgo(
                fila, "sku", fila.sku,
                "R2 - SKU en catálogo", "error",
                f"El SKU '{fila.sku}' no existe en el catálogo.",
            )]
        if fue_traducido:
            original = fila.sku
            fila.sku = sku_resuelto
            return [_hallazgo(
                fila, "sku", original,
                "R2 - SKU en catálogo", "transformacion",
                f"Código anterior '{original}' traducido a SKU actual '{sku_resuelto}'.",
            )]
        # Normalizar mayúsculas/espacios aunque no fuera traducción
        import re
        normalizado = re.sub(r"\s*-\s*", "-", fila.sku).upper()
        fila.sku = normalizado
        return []

    # ── Regla 3: Producto inactivo ────────────────────────────────────────────

    def _r3_producto_inactivo(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if not fila.sku:
            return []
        sku_resuelto, _ = self.cat.resolver_sku(fila.sku)
        if sku_resuelto and not self.cat.es_activo(sku_resuelto):
            return [_hallazgo(
                fila, "sku", fila.sku,
                "R3 - Producto inactivo", "advertencia",
                f"El producto '{sku_resuelto}' está marcado como inactivo en el catálogo.",
            )]
        return []

    # ── Regla 4: Fecha en periodo ─────────────────────────────────────────────

    def _r4_fecha_periodo(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if not fila.fecha:
            return []  # ya reportado en R1
        # periodo: 'YYYY-MM'
        # Centro solo tiene mes → fecha = 'YYYY-MM-01', la aceptamos si YYYY-MM coincide
        if not fila.fecha.startswith(self.periodo):
            return [_hallazgo(
                fila, "fecha", fila.fecha,
                "R4 - Fecha del periodo", "error",
                f"La fecha '{fila.fecha}' está fuera del periodo '{self.periodo}'.",
            )]
        return []

    # ── Regla 5: Unidades válidas ─────────────────────────────────────────────

    def _r5_unidades_validas(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if fila.unidades is None:
            return []  # R1 ya lo reportó
        if fila.unidades == 0:
            return [_hallazgo(
                fila, "unidades", fila.unidades,
                "R5 - Unidades válidas", "error",
                "Las unidades son cero. Debe ser un número entero distinto de cero.",
            )]
        if not isinstance(fila.unidades, int):
            return [_hallazgo(
                fila, "unidades", fila.unidades,
                "R5 - Unidades válidas", "error",
                f"Las unidades '{fila.unidades}' no son un número entero.",
            )]
        return []

    # ── Regla 6: Devoluciones ─────────────────────────────────────────────────

    def _r6_devoluciones(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if fila.unidades is not None and fila.unidades < 0:
            return [_hallazgo(
                fila, "unidades", fila.unidades,
                "R6 - Devoluciones", "advertencia",
                f"Unidades negativas ({fila.unidades}): registrada como devolución. Entra al consolidado restando.",
            )]
        return []

    # ── Regla 7: Duplicados ───────────────────────────────────────────────────

    def _r7_duplicados(self, fila: FilaNormalizada, distrib: str) -> list[Hallazgo]:
        clave = (fila.fecha, fila.punto_venta, fila.sku, fila.unidades, fila.valor)
        if clave in self._vistos[distrib]:
            fila.tiene_error = True
            return [_hallazgo(
                fila, "fila", str(clave),
                "R7 - Duplicados", "error",
                "Fila duplicada: misma fecha, punto de venta, SKU, unidades y valor ya existen en el archivo.",
            )]
        self._vistos[distrib].add(clave)
        return []

    # ── Regla 8: Precio fuera de rango ───────────────────────────────────────

    def _r8_precio_rango(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if fila.unidades is None or fila.valor is None or not fila.sku:
            return []
        if fila.unidades == 0:
            return []
        precio_lista = self.cat.precio_lista(fila.sku)
        if precio_lista is None:
            return []
        precio_unitario = abs(fila.valor) / abs(fila.unidades)
        desviacion = abs(precio_unitario - precio_lista) / precio_lista
        if desviacion > self.umbral_precio:
            return [_hallazgo(
                fila, "valor", fila.valor,
                "R8 - Precio fuera de rango", "advertencia",
                (
                    f"Precio unitario {precio_unitario:,.0f} se aleja {desviacion:.0%} "
                    f"del precio de lista {precio_lista:,.0f} "
                    f"(umbral: {self.umbral_precio:.0%})."
                ),
            )]
        return []

    # ── Regla 9: Ciudad oficial ───────────────────────────────────────────────

    def _r9_ciudad_oficial(self, fila: FilaNormalizada) -> list[Hallazgo]:
        if not fila.ciudad:
            return []
        ciudad_oficial, reconocida = self.cat.resolver_ciudad(fila.ciudad)
        original = fila.ciudad
        fila.ciudad = ciudad_oficial  # siempre actualizar (aunque no se reconozca)

        if not reconocida:
            return [_hallazgo(
                fila, "ciudad", original,
                "R9 - Ciudad oficial", "advertencia",
                f"La ciudad '{original}' no se reconoce en el catálogo. Se deja como viene.",
            )]
        if ciudad_oficial != original:
            return [_hallazgo(
                fila, "ciudad", original,
                "R9 - Ciudad oficial", "transformacion",
                f"Ciudad '{original}' normalizada a nombre oficial '{ciudad_oficial}'.",
            )]
        return []
