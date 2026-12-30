import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  consolidaciones,
  resumenes,
  hallazgos,
  filasConsolidado,
} from "@/lib/db/schema";

const MOTOR_URL = process.env.MOTOR_URL ?? "http://localhost:8000";

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const periodo = formData.get("periodo") as string;
  const umbralPrecio = parseFloat((formData.get("umbral_precio") as string) ?? "0.3");

  if (!periodo) {
    return NextResponse.json({ error: "Falta el campo 'periodo'" }, { status: 400 });
  }

  // Reenviar al motor Python
  const motorForm = new FormData();
  motorForm.append("periodo", periodo);
  motorForm.append("umbral_precio", String(umbralPrecio));

  const distribuidores = formData.getAll("distribuidores") as string[];
  const archivos = formData.getAll("archivos") as File[];

  if (distribuidores.length !== archivos.length) {
    return NextResponse.json(
      { error: "El número de distribuidores y archivos debe coincidir" },
      { status: 400 }
    );
  }

  for (const d of distribuidores) motorForm.append("distribuidores", d);
  for (const a of archivos) motorForm.append("archivos", a);

  let motorRes: Response;
  try {
    motorRes = await fetch(`${MOTOR_URL}/consolidar`, {
      method: "POST",
      body: motorForm,
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo conectar con el motor Python. ¿Está corriendo en el puerto 8000?" },
      { status: 502 }
    );
  }

  if (!motorRes.ok) {
    const err = await motorRes.text();
    return NextResponse.json({ error: `Motor respondió con error: ${err}` }, { status: 502 });
  }

  const resultado = await motorRes.json();

  // Guardar en SQLite
  const totales = resultado.resumenes.reduce(
    (acc: any, r: any) => ({
      filas: acc.filas + r.filas_leidas,
      errores: acc.errores + r.filas_error,
      advertencias: acc.advertencias + r.filas_advertencia,
      consolidado: acc.consolidado + r.filas_consolidado,
      unidades: acc.unidades + r.unidades,
      valor: acc.valor + r.valor,
    }),
    { filas: 0, errores: 0, advertencias: 0, consolidado: 0, unidades: 0, valor: 0 }
  );

  const [consolidacion] = await db
    .insert(consolidaciones)
    .values({
      periodo,
      creadoEn: new Date().toISOString(),
      umbralPrecio,
      totalFilas: totales.filas,
      totalErrores: totales.errores,
      totalAdvertencias: totales.advertencias,
      totalConsolidado: totales.consolidado,
      totalUnidades: totales.unidades,
      totalValor: totales.valor,
    })
    .returning();

  // Resumenes
  for (const r of resultado.resumenes) {
    await db.insert(resumenes).values({
      consolidacionId: consolidacion.id,
      distribuidor: r.distribuidor,
      filasLeidas: r.filas_leidas,
      filasError: r.filas_error,
      filasAdvertencia: r.filas_advertencia,
      filasConsolidado: r.filas_consolidado,
      unidades: r.unidades,
      valor: r.valor,
    });
  }

  // Hallazgos
  for (const h of resultado.hallazgos) {
    await db.insert(hallazgos).values({
      consolidacionId: consolidacion.id,
      distribuidor: h.distribuidor,
      archivo: h.archivo,
      hoja: h.hoja,
      filaExcel: h.fila_excel,
      columna: h.columna,
      valorOriginal: h.valor_original,
      regla: h.regla,
      severidad: h.severidad,
      detalle: h.detalle,
    });
  }

  // Filas consolidado
  for (const f of resultado.consolidado) {
    await db.insert(filasConsolidado).values({
      consolidacionId: consolidacion.id,
      distribuidor: f.distribuidor,
      archivoOrigen: f.archivo_origen,
      hojaOrigen: f.hoja_origen,
      filaExcel: f.fila_excel,
      fecha: f.fecha,
      sku: f.sku,
      ciudad: f.ciudad,
      puntoVenta: f.punto_venta,
      unidades: f.unidades,
      valor: f.valor,
      tieneAdvertencia: f.tiene_advertencia ? 1 : 0,
    });
  }

  return NextResponse.json({ id: consolidacion.id, ...resultado });
}
