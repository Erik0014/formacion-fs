import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { consolidaciones, resumenes } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const lista = await db
    .select()
    .from(consolidaciones)
    .orderBy(desc(consolidaciones.id));

  const resultado = await Promise.all(
    lista.map(async (c) => {
      const ress = await db
        .select()
        .from(resumenes)
        .where(eq(resumenes.consolidacionId, c.id));
      return { ...c, resumenes: ress };
    })
  );

  return NextResponse.json(resultado);
}
