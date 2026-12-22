"""
Orquestador principal: recibe archivos + distribuidor + periodo, devuelve ResultadoConsolidacion.
"""
from __future__ import annotations
from pathlib import Path
from motor.catalogo import get_catalogo
from motor.modelos import FilaNormalizada, ResultadoConsolidacion, ResumenDistribuidor
from motor.parsers import PARSERS
from motor.rules.engine import MotorReglas


def consolidar(
    archivos: list[tuple[str, Path]],   # [(nombre_distribuidor, path), ...]
    periodo: str,                        # 'YYYY-MM'
    umbral_precio: float = 0.30,
) -> ResultadoConsolidacion:
    """
    Procesa los archivos indicados y devuelve un ResultadoConsolidacion.
    No guarda nada en disco.
    """
    catalogo = get_catalogo()
    motor = MotorReglas(catalogo, periodo, umbral_precio)
    resultado = ResultadoConsolidacion(periodo=periodo)

    for nombre_dist, path in archivos:
        parser = PARSERS.get(nombre_dist)
        if parser is None:
            raise ValueError(f"No hay parser para el distribuidor '{nombre_dist}'")

        filas_raw = parser.parsear(path)
        filas_proc, hallazgos = motor.procesar_lote(filas_raw)

        resultado.hallazgos.extend(hallazgos)

        # Separar filas limpias (van al consolidado) de las erróneas
        resumen = ResumenDistribuidor(distribuidor=nombre_dist)
        resumen.filas_leidas = len(filas_proc)

        for fila in filas_proc:
            if fila.tiene_error:
                resumen.filas_error += 1
            else:
                resultado.filas_limpias.append(fila)
                resumen.filas_consolidado += 1
                if fila.unidades:
                    resumen.unidades += fila.unidades
                if fila.valor:
                    resumen.valor += fila.valor
            if fila.tiene_advertencia:
                resumen.filas_advertencia += 1

        resultado.resumenes.append(resumen)

    return resultado
