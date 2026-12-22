"""
Pruebas del motor de reglas.
Al menos una prueba por tipo de regla, usando los archivos reales de datos/.
"""
from __future__ import annotations
import sys
from pathlib import Path
import pytest

# Asegurar que el motor se encuentra en el path
ROOT = Path(__file__).parent.parent.parent
sys.path.insert(0, str(ROOT))

from motor.catalogo import Catalogo
from motor.modelos import FilaNormalizada
from motor.rules.engine import MotorReglas
from motor.consolidador import consolidar
from motor.parsers.norte import ParserNorte
from motor.parsers.antioquia import ParserAntioquia
from motor.parsers.pacifico import ParserPacifico
from motor.parsers.centro import ParserCentro
from motor.parsers.llanos import ParserLlanos

DATOS = ROOT / "datos"
CATALOGO_PATH = DATOS / "catalogo_maestro.xlsx"
PERIODO = "2026-11"


@pytest.fixture(scope="session")
def catalogo():
    return Catalogo(CATALOGO_PATH)


@pytest.fixture(scope="session")
def motor(catalogo):
    return MotorReglas(catalogo, PERIODO)


def _fila(**kwargs) -> FilaNormalizada:
    defaults = dict(
        distribuidor="Test",
        archivo_origen="test.xlsx",
        hoja_origen="Hoja1",
        fila_excel=2,
        fecha="2026-11-01",
        sku="LP-1001",
        ciudad="Bogotá",
        punto_venta="Tienda Test",
        unidades=10,
        valor=221000.0,
    )
    defaults.update(kwargs)
    return FilaNormalizada(**defaults)


# ─────────────────────────────────────────────────────────────────────────────
# R1 - Campos obligatorios
# ─────────────────────────────────────────────────────────────────────────────

class TestR1CamposObligatorios:
    def test_fecha_vacia_genera_error(self, motor):
        f = _fila(fecha=None)
        _, halls = motor.procesar_lote([f])
        reglas = [h.regla for h in halls]
        assert "R1 - Campos obligatorios" in reglas

    def test_sku_vacio_genera_error(self, motor):
        f = _fila(sku=None)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R1 - Campos obligatorios" and h.columna == "sku" for h in halls)

    def test_unidades_vacias_genera_error(self, motor):
        f = _fila(unidades=None)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R1 - Campos obligatorios" and h.columna == "unidades" for h in halls)

    def test_valor_vacio_genera_error(self, motor):
        f = _fila(valor=None)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R1 - Campos obligatorios" and h.columna == "valor" for h in halls)

    def test_fila_completa_sin_error(self, motor):
        f = _fila()
        _, halls = motor.procesar_lote([f])
        r1 = [h for h in halls if h.regla == "R1 - Campos obligatorios"]
        assert len(r1) == 0


# ─────────────────────────────────────────────────────────────────────────────
# R2 - SKU en catálogo
# ─────────────────────────────────────────────────────────────────────────────

class TestR2SKUCatalogo:
    def test_sku_inexistente_genera_error(self, motor):
        f = _fila(sku="LP-9999")
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R2 - SKU en catálogo" and h.severidad == "error" for h in halls)

    def test_codigo_anterior_se_traduce(self, motor):
        # PRA-9056 → LP-1009
        f = _fila(sku="PRA-9056")
        filas, halls = motor.procesar_lote([f])
        assert any(h.regla == "R2 - SKU en catálogo" and h.severidad == "transformacion" for h in halls)
        assert filas[0].sku == "LP-1009"

    def test_sku_con_espacios_normaliza(self, motor):
        # 'lp - 1027' debe resolverse a LP-1027
        f = _fila(sku="lp - 1027")
        filas, halls = motor.procesar_lote([f])
        r2_errors = [h for h in halls if h.regla == "R2 - SKU en catálogo" and h.severidad == "error"]
        assert len(r2_errors) == 0
        assert filas[0].sku == "LP-1027"

    def test_sku_valido_no_genera_hallazgo_error(self, motor):
        f = _fila(sku="LP-1001")
        _, halls = motor.procesar_lote([f])
        r2_errors = [h for h in halls if h.regla == "R2 - SKU en catálogo" and h.severidad == "error"]
        assert len(r2_errors) == 0


# ─────────────────────────────────────────────────────────────────────────────
# R3 - Producto inactivo
# ─────────────────────────────────────────────────────────────────────────────

class TestR3ProductoInactivo:
    def test_producto_inactivo_genera_advertencia(self, motor):
        # LP-1008 está inactivo en el catálogo
        f = _fila(sku="LP-1008")
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R3 - Producto inactivo" and h.severidad == "advertencia" for h in halls)

    def test_producto_activo_no_genera_hallazgo(self, motor):
        f = _fila(sku="LP-1001")
        _, halls = motor.procesar_lote([f])
        r3 = [h for h in halls if h.regla == "R3 - Producto inactivo"]
        assert len(r3) == 0


# ─────────────────────────────────────────────────────────────────────────────
# R4 - Fecha en periodo
# ─────────────────────────────────────────────────────────────────────────────

class TestR4FechaPeriodo:
    def test_fecha_fuera_periodo_genera_error(self, motor):
        f = _fila(fecha="2026-10-15")  # octubre, no noviembre
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R4 - Fecha del periodo" and h.severidad == "error" for h in halls)

    def test_fecha_dentro_periodo_ok(self, motor):
        f = _fila(fecha="2026-11-15")
        _, halls = motor.procesar_lote([f])
        r4 = [h for h in halls if h.regla == "R4 - Fecha del periodo"]
        assert len(r4) == 0

    def test_fecha_diciembre_fuera_periodo(self, motor):
        f = _fila(fecha="2026-12-03")
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R4 - Fecha del periodo" for h in halls)


# ─────────────────────────────────────────────────────────────────────────────
# R5 - Unidades válidas
# ─────────────────────────────────────────────────────────────────────────────

class TestR5UnidadesValidas:
    def test_cero_unidades_genera_error(self, motor):
        f = _fila(unidades=0)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R5 - Unidades válidas" and h.severidad == "error" for h in halls)

    def test_unidades_positivas_ok(self, motor):
        f = _fila(unidades=5)
        _, halls = motor.procesar_lote([f])
        r5 = [h for h in halls if h.regla == "R5 - Unidades válidas"]
        assert len(r5) == 0


# ─────────────────────────────────────────────────────────────────────────────
# R6 - Devoluciones
# ─────────────────────────────────────────────────────────────────────────────

class TestR6Devoluciones:
    def test_unidades_negativas_son_advertencia(self, motor):
        f = _fila(unidades=-5, valor=-110500.0)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R6 - Devoluciones" and h.severidad == "advertencia" for h in halls)

    def test_devolucion_entra_al_consolidado(self, motor):
        f = _fila(unidades=-5, valor=-110500.0)
        filas, _ = motor.procesar_lote([f])
        # No debe marcarse como error, sí como advertencia
        assert not filas[0].tiene_error
        assert filas[0].tiene_advertencia


# ─────────────────────────────────────────────────────────────────────────────
# R7 - Duplicados
# ─────────────────────────────────────────────────────────────────────────────

class TestR7Duplicados:
    def test_segunda_fila_identica_es_error(self, motor):
        f1 = _fila(fecha="2026-11-01", sku="LP-1001", unidades=10, valor=221000.0, punto_venta="Tienda A")
        f2 = _fila(fecha="2026-11-01", sku="LP-1001", unidades=10, valor=221000.0, punto_venta="Tienda A")
        _, halls = motor.procesar_lote([f1, f2])
        assert any(h.regla == "R7 - Duplicados" and h.severidad == "error" for h in halls)

    def test_filas_distintas_no_son_duplicado(self, motor):
        f1 = _fila(fecha="2026-11-01", sku="LP-1001", unidades=10, valor=221000.0)
        f2 = _fila(fecha="2026-11-02", sku="LP-1001", unidades=10, valor=221000.0)
        _, halls = motor.procesar_lote([f1, f2])
        r7 = [h for h in halls if h.regla == "R7 - Duplicados"]
        assert len(r7) == 0

    def test_norte_tiene_duplicados_reales(self):
        """El archivo Norte tiene 3 filas duplicadas conocidas."""
        filas = ParserNorte().parsear(DATOS / "Norte_ventas_nov2026.xlsx")
        cat = Catalogo(CATALOGO_PATH)
        m = MotorReglas(cat, PERIODO)
        _, halls = m.procesar_lote(filas)
        dups = [h for h in halls if h.regla == "R7 - Duplicados"]
        assert len(dups) == 3


# ─────────────────────────────────────────────────────────────────────────────
# R8 - Precio fuera de rango
# ─────────────────────────────────────────────────────────────────────────────

class TestR8PrecioRango:
    def test_precio_muy_bajo_genera_advertencia(self, motor):
        # LP-1001 precio lista 22100; precio unitario 1000 está muy lejos
        f = _fila(sku="LP-1001", unidades=10, valor=10000.0)
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R8 - Precio fuera de rango" and h.severidad == "advertencia" for h in halls)

    def test_precio_dentro_rango_ok(self, motor):
        # LP-1001 precio lista 22100; 10 unidades a precio normal
        f = _fila(sku="LP-1001", unidades=10, valor=221000.0)
        _, halls = motor.procesar_lote([f])
        r8 = [h for h in halls if h.regla == "R8 - Precio fuera de rango"]
        assert len(r8) == 0

    def test_umbral_configurable(self, catalogo):
        """Con umbral 0.20 debería detectar más casos que con 0.30."""
        filas = ParserNorte().parsear(DATOS / "Norte_ventas_nov2026.xlsx")
        m30 = MotorReglas(catalogo, PERIODO, umbral_precio=0.30)
        m20 = MotorReglas(catalogo, PERIODO, umbral_precio=0.20)
        _, h30 = m30.procesar_lote(filas)
        _, h20 = m20.procesar_lote(filas)
        cnt30 = sum(1 for h in h30 if h.regla == "R8 - Precio fuera de rango")
        cnt20 = sum(1 for h in h20 if h.regla == "R8 - Precio fuera de rango")
        assert cnt20 >= cnt30  # umbral más estricto detecta igual o más


# ─────────────────────────────────────────────────────────────────────────────
# R9 - Ciudad oficial
# ─────────────────────────────────────────────────────────────────────────────

class TestR9CiudadOficial:
    def test_variante_se_normaliza(self, motor):
        f = _fila(ciudad="Villavo")
        filas, halls = motor.procesar_lote([f])
        assert filas[0].ciudad == "Villavicencio"
        assert any(h.regla == "R9 - Ciudad oficial" and h.severidad == "transformacion" for h in halls)

    def test_ciudad_oficial_sin_hallazgo(self, motor):
        f = _fila(ciudad="Bogotá")
        _, halls = motor.procesar_lote([f])
        r9 = [h for h in halls if h.regla == "R9 - Ciudad oficial"]
        assert len(r9) == 0

    def test_ciudad_desconocida_es_advertencia(self, motor):
        f = _fila(ciudad="Pendiente")
        _, halls = motor.procesar_lote([f])
        assert any(h.regla == "R9 - Ciudad oficial" and h.severidad == "advertencia" for h in halls)


# ─────────────────────────────────────────────────────────────────────────────
# Integración: parsers + reglas con archivos reales
# ─────────────────────────────────────────────────────────────────────────────

class TestIntegracion:
    def test_consolidacion_completa_sin_excepcion(self):
        archivos = [
            ("Norte",     DATOS / "Norte_ventas_nov2026.xlsx"),
            ("Antioquia", DATOS / "Antioquia_ventas_nov2026.xlsx"),
            ("Pacifico",  DATOS / "Pacifico_ventas_nov2026.xlsx"),
            ("Centro",    DATOS / "Centro_ventas_nov2026.xlsx"),
            ("Llanos",    DATOS / "Llanos_ventas_nov2026.csv"),
        ]
        res = consolidar(archivos, PERIODO)
        assert len(res.resumenes) == 5
        assert len(res.filas_limpias) > 0
        assert len(res.hallazgos) > 0

    def test_antioquia_tiene_devoluciones(self):
        filas = ParserAntioquia().parsear(DATOS / "Antioquia_ventas_nov2026.xlsx")
        cat = Catalogo(CATALOGO_PATH)
        m = MotorReglas(cat, PERIODO)
        _, halls = m.procesar_lote(filas)
        devs = [h for h in halls if h.regla == "R6 - Devoluciones"]
        assert len(devs) == 6

    def test_llanos_tiene_fechas_fuera_periodo(self):
        filas = ParserLlanos().parsear(DATOS / "Llanos_ventas_nov2026.csv")
        cat = Catalogo(CATALOGO_PATH)
        m = MotorReglas(cat, PERIODO)
        _, halls = m.procesar_lote(filas)
        fuera = [h for h in halls if h.regla == "R4 - Fecha del periodo"]
        assert len(fuera) == 2  # 02-dic y 03-dic

    def test_centro_traduce_codigos_anteriores(self):
        filas = ParserCentro().parsear(DATOS / "Centro_ventas_nov2026.xlsx")
        cat = Catalogo(CATALOGO_PATH)
        m = MotorReglas(cat, PERIODO)
        filas_proc, halls = m.procesar_lote(filas)
        traducciones = [h for h in halls if h.regla == "R2 - SKU en catálogo" and h.severidad == "transformacion"]
        assert len(traducciones) > 0

    def test_pacifico_normaliza_sku_con_espacios(self):
        filas = ParserPacifico().parsear(DATOS / "Pacifico_ventas_nov2026.xlsx")
        # Verificar que no haya SKU 'lp - 1027' sin resolver en las filas procesadas
        cat = Catalogo(CATALOGO_PATH)
        m = MotorReglas(cat, PERIODO)
        filas_proc, halls = m.procesar_lote(filas)
        skus_raros = [f.sku for f in filas_proc if f.sku and " " in f.sku]
        assert len(skus_raros) == 0
