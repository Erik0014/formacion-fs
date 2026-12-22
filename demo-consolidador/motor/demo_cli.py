"""
Script de demo CLI — muestra el resumen por distribuidor en consola.
Úsalo para grabar el video del seguimiento del 23/12.

Uso:
    cd demo-consolidador/
    python3 motor/demo_cli.py
"""
from __future__ import annotations
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

from motor.consolidador import consolidar

DATOS = Path(__file__).parent.parent / "datos"
PERIODO = "2026-11"

ARCHIVOS = [
    ("Norte",     DATOS / "Norte_ventas_nov2026.xlsx"),
    ("Antioquia", DATOS / "Antioquia_ventas_nov2026.xlsx"),
    ("Pacifico",  DATOS / "Pacifico_ventas_nov2026.xlsx"),
    ("Centro",    DATOS / "Centro_ventas_nov2026.xlsx"),
    ("Llanos",    DATOS / "Llanos_ventas_nov2026.csv"),
]

SEP = "─" * 90


def main():
    print(f"\n{'=' * 90}")
    print(f"  CONSOLIDADOR DE VENTAS · La Pradera · Periodo: {PERIODO}")
    print(f"{'=' * 90}\n")

    print("Procesando archivos…")
    res = consolidar(ARCHIVOS, PERIODO)
    print(f"Listo. {len(res.filas_limpias)} filas en el consolidado | {len(res.hallazgos)} hallazgos\n")

    # ── Resumen por distribuidor ───────────────────────────────────────────────
    print(SEP)
    print(f"{'DISTRIBUIDOR':<14} {'LEÍDAS':>7} {'ERRORES':>8} {'ADVERTENCIAS':>13} {'CONSOLIDADO':>12} {'UNIDADES':>9} {'VALOR (COP)':>18}")
    print(SEP)

    total_leidas = total_errores = total_adv = total_consol = total_unid = 0
    total_valor = 0.0

    for r in res.resumenes:
        print(
            f"{r.distribuidor:<14} {r.filas_leidas:>7} {r.filas_error:>8} "
            f"{r.filas_advertencia:>13} {r.filas_consolidado:>12} "
            f"{r.unidades:>9,} {r.valor:>18,.0f}"
        )
        total_leidas  += r.filas_leidas
        total_errores += r.filas_error
        total_adv     += r.filas_advertencia
        total_consol  += r.filas_consolidado
        total_unid    += r.unidades
        total_valor   += r.valor

    print(SEP)
    print(
        f"{'TOTAL':<14} {total_leidas:>7} {total_errores:>8} "
        f"{total_adv:>13} {total_consol:>12} "
        f"{total_unid:>9,} {total_valor:>18,.0f}"
    )
    print(SEP)

    # ── Hallazgos por regla ────────────────────────────────────────────────────
    from collections import Counter
    print(f"\n{'─' * 60}")
    print("HALLAZGOS POR REGLA")
    print(f"{'─' * 60}")
    por_regla = Counter(h.regla for h in res.hallazgos)
    for regla, cnt in sorted(por_regla.items()):
        print(f"  {regla:<40} {cnt:>4}")

    # ── Muestra de hallazgos de error ─────────────────────────────────────────
    errores = [h for h in res.hallazgos if h.severidad == "error"]
    print(f"\n{'─' * 60}")
    print(f"PRIMEROS 10 ERRORES (de {len(errores)} total)")
    print(f"{'─' * 60}")
    for h in errores[:10]:
        print(f"  [{h.distribuidor}] fila {h.fila_excel} · {h.columna} · {h.regla}")
        print(f"    ↳ {h.detalle}")

    print(f"\n{'=' * 90}\n")


if __name__ == "__main__":
    main()
