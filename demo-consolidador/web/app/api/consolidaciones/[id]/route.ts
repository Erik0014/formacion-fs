import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { consolidaciones, resumenes, hallazgos, filasConsolidado } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cid = parseInt(id);

  const [consolidacion] = await db
    .select()
    .from(consolidaciones)
    .where(eq(consolidaciones.id, cid));

  if (!consolidacion) {
    return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  }

  const [ress, halls, filas] = await Promise.all([
    db.select().from(resumenes).where(eq(resumenes.consolidacionId, cid)),
    db.select().from(hallazgos).where(eq(hallazgos.consolidacionId, cid)),
    db.select().from(filasConsolidado).where(eq(filasConsolidado.consolidacionId, cid)),
  ]);

  return NextResponse.json({ ...consolidacion, resumenes: ress, hallazgos: halls, consolidado: filas });
}
