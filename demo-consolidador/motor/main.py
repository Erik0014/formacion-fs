"""
API FastAPI del motor consolidador.
Contrato definido en README.md.
"""
from __future__ import annotations
import shutil
import tempfile
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from motor.consolidador import consolidar
from motor.modelos import Hallazgo, FilaNormalizada, ResumenDistribuidor

app = FastAPI(title="Motor Consolidador La Pradera", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Schemas de respuesta ───────────────────────────────────────────────────────

class HallazgoOut(BaseModel):
    distribuidor: str
    archivo: str
    hoja: str
    fila_excel: int
    columna: str
    valor_original: str
    regla: str
    severidad: str
    detalle: str


class FilaOut(BaseModel):
    distribuidor: str
    archivo_origen: str
    hoja_origen: str
    fila_excel: int
    fecha: str | None
    sku: str | None
    ciudad: str | None
    punto_venta: str | None
    unidades: int | None
    valor: float | None
    tiene_error: bool
    tiene_advertencia: bool


class ResumenOut(BaseModel):
    distribuidor: str
    filas_leidas: int
    filas_error: int
    filas_advertencia: int
    filas_consolidado: int
    unidades: int
    valor: float


class ConsolidacionResponse(BaseModel):
    periodo: str
    resumenes: list[ResumenOut]
    hallazgos: list[HallazgoOut]
    consolidado: list[FilaOut]


# ── Endpoint principal ─────────────────────────────────────────────────────────

DISTRIBUIDORES_VALIDOS = {"Norte", "Antioquia", "Pacifico", "Centro", "Llanos"}


@app.post("/consolidar", response_model=ConsolidacionResponse)
async def consolidar_endpoint(
    periodo: Annotated[str, Form(description="Periodo en formato YYYY-MM, ej: 2026-11")],
    distribuidores: Annotated[list[str], Form(description="Nombre de cada distribuidor, en el mismo orden que los archivos")],
    archivos: Annotated[list[UploadFile], File(description="Archivos de ventas (xlsx o csv)")],
    umbral_precio: Annotated[float, Form(description="Tolerancia precio fuera de rango (0.30 = 30%)")] = 0.30,
):
    """
    Recibe N archivos de distribuidores y devuelve el resultado de la consolidación.

    - **periodo**: mes a consolidar ('2026-11')
    - **distribuidores**: lista de nombres en el mismo orden que los archivos subidos
    - **archivos**: archivos xlsx/csv de cada distribuidor
    - **umbral_precio**: fracción de desviación permitida sobre precio de lista (default 0.30)
    """
    if len(archivos) != len(distribuidores):
        raise HTTPException(422, "El número de archivos y de distribuidores debe coincidir.")

    for d in distribuidores:
        if d not in DISTRIBUIDORES_VALIDOS:
            raise HTTPException(422, f"Distribuidor '{d}' desconocido. Válidos: {sorted(DISTRIBUIDORES_VALIDOS)}")

    # Guardar uploads en carpeta temporal
    tmpdir = Path(tempfile.mkdtemp())
    try:
        pares: list[tuple[str, Path]] = []
        for nombre_dist, upload in zip(distribuidores, archivos):
            suffix = Path(upload.filename).suffix
            dest = tmpdir / f"{nombre_dist}{suffix}"
            with dest.open("wb") as f:
                shutil.copyfileobj(upload.file, f)
            pares.append((nombre_dist, dest))

        resultado = consolidar(pares, periodo, umbral_precio)
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)

    return ConsolidacionResponse(
        periodo=resultado.periodo,
        resumenes=[_res_out(r) for r in resultado.resumenes],
        hallazgos=[_hal_out(h) for h in resultado.hallazgos],
        consolidado=[_fila_out(f) for f in resultado.filas_limpias],
    )


# ── Health check ───────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok"}


# ── Helpers de mapeo ───────────────────────────────────────────────────────────

def _res_out(r: ResumenDistribuidor) -> ResumenOut:
    return ResumenOut(
        distribuidor=r.distribuidor,
        filas_leidas=r.filas_leidas,
        filas_error=r.filas_error,
        filas_advertencia=r.filas_advertencia,
        filas_consolidado=r.filas_consolidado,
        unidades=r.unidades,
        valor=r.valor,
    )


def _hal_out(h: Hallazgo) -> HallazgoOut:
    return HallazgoOut(
        distribuidor=h.distribuidor,
        archivo=h.archivo,
        hoja=h.hoja,
        fila_excel=h.fila_excel,
        columna=h.columna,
        valor_original=h.valor_original,
        regla=h.regla,
        severidad=h.severidad,
        detalle=h.detalle,
    )


def _fila_out(f: FilaNormalizada) -> FilaOut:
    return FilaOut(
        distribuidor=f.distribuidor,
        archivo_origen=f.archivo_origen,
        hoja_origen=f.hoja_origen,
        fila_excel=f.fila_excel,
        fecha=f.fecha,
        sku=f.sku,
        ciudad=f.ciudad,
        punto_venta=f.punto_venta,
        unidades=f.unidades,
        valor=f.valor,
        tiene_error=f.tiene_error,
        tiene_advertencia=f.tiene_advertencia,
    )
