# Demo: Consolidador de Ventas de Distribuidores

Herramienta para consolidar reportes mensuales de ventas de distribuidores aplicando reglas de validación configurables.

## Requisitos

- Python 3.12+
- Node.js 18+

## Cómo correr

### 1. Motor (Python)

```bash
cd demo-consolidador/motor
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Web (Next.js)

```bash
cd demo-consolidador/web
npm install
npm run dev
```

Abre http://localhost:3000 en el navegador.

### Correr los tests

```bash
cd demo-consolidador
python -m pytest motor/tests/test_reglas.py -v
```

### Demo rápida en terminal (sin interfaz)

```bash
cd demo-consolidador
python motor/demo_cli.py
```

## Contrato entre web/ y motor/

### POST /consolidar

La web envía un `multipart/form-data` con:

| Campo | Tipo | Descripción |
|---|---|---|
| `periodo` | string | Mes a consolidar en formato `YYYY-MM` (ej: `2026-11`) |
| `distribuidores` | string[] | Nombre de cada distribuidor, en el mismo orden que los archivos |
| `archivos` | File[] | Archivos de ventas (xlsx o csv) |
| `umbral_precio` | float | Tolerancia de precio (default `0.30` = 30%) |

El motor responde con JSON:

```json
{
  "periodo": "2026-11",
  "resumenes": [
    {
      "distribuidor": "Norte",
      "filas_leidas": 217,
      "filas_error": 5,
      "filas_advertencia": 3,
      "filas_consolidado": 212,
      "unidades": 5245,
      "valor": 90679360
    }
  ],
  "hallazgos": [
    {
      "distribuidor": "Norte",
      "archivo": "Norte_ventas_nov2026.xlsx",
      "hoja": "Ventas",
      "fila_excel": 23,
      "columna": "fila",
      "valor_original": "...",
      "regla": "R7 - Duplicados",
      "severidad": "error",
      "detalle": "Fila duplicada..."
    }
  ],
  "consolidado": [
    {
      "distribuidor": "Norte",
      "fecha": "2026-11-17",
      "sku": "LP-1032",
      "ciudad": "Cartagena",
      "punto_venta": "Tienda Las Palmas",
      "unidades": 14,
      "valor": 394080,
      "tiene_error": false,
      "tiene_advertencia": false
    }
  ]
}
```

### GET /health

Verifica que el motor está corriendo. Responde `{"status": "ok"}`.

## Estructura del proyecto

```
demo-consolidador/
├── datos/                  ← Archivos de ejemplo (6 archivos)
├── motor/                  ← Motor Python
│   ├── catalogo.py         ← Carga catálogo maestro
│   ├── modelos.py          ← Tipos de datos
│   ├── consolidador.py     ← Orquestador principal
│   ├── main.py             ← API FastAPI
│   ├── demo_cli.py         ← Demo en terminal
│   ├── requirements.txt
│   ├── parsers/            ← Un parser por distribuidor
│   │   ├── norte.py
│   │   ├── antioquia.py
│   │   ├── pacifico.py
│   │   ├── centro.py
│   │   └── llanos.py
│   ├── rules/
│   │   └── engine.py       ← Las 9 reglas de validación
│   └── tests/
│       └── test_reglas.py  ← 32 tests (uno por tipo de regla)
└── web/                    ← Interfaz Next.js
    ├── app/
    │   ├── page.tsx         ← Página principal
    │   ├── historial/       ← Historial de consolidaciones
    │   └── api/             ← API routes (llaman al motor)
    └── lib/
        └── db/              ← Drizzle ORM + SQLite
```

## Las 9 reglas de validación

| # | Regla | Severidad |
|---|---|---|
| R1 | Campos obligatorios (fecha, sku, unidades, valor) | Error |
| R2 | SKU en catálogo (traduce código anterior si aplica) | Error / Transformación |
| R3 | Producto inactivo | Advertencia |
| R4 | Fecha dentro del periodo consolidado | Error |
| R5 | Unidades enteras y distintas de cero | Error |
| R6 | Devoluciones (unidades negativas) | Advertencia |
| R7 | Duplicados dentro del mismo archivo | Error |
| R8 | Precio fuera de rango vs catálogo (default 30%) | Advertencia |
| R9 | Ciudad oficial (normaliza variantes conocidas) | Transformación / Advertencia |
