import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

// ── Consolidaciones ────────────────────────────────────────────────────────────
export const consolidaciones = sqliteTable("consolidaciones", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  periodo: text("periodo").notNull(),           // 'YYYY-MM'
  creadoEn: text("creado_en").notNull(),        // ISO timestamp
  umbralPrecio: real("umbral_precio").notNull().default(0.3),
  totalFilas: integer("total_filas").notNull().default(0),
  totalErrores: integer("total_errores").notNull().default(0),
  totalAdvertencias: integer("total_advertencias").notNull().default(0),
  totalConsolidado: integer("total_consolidado").notNull().default(0),
  totalUnidades: integer("total_unidades").notNull().default(0),
  totalValor: real("total_valor").notNull().default(0),
});

// ── Resumen por distribuidor ───────────────────────────────────────────────────
export const resumenes = sqliteTable("resumenes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  consolidacionId: integer("consolidacion_id").notNull().references(() => consolidaciones.id),
  distribuidor: text("distribuidor").notNull(),
  filasLeidas: integer("filas_leidas").notNull().default(0),
  filasError: integer("filas_error").notNull().default(0),
  filasAdvertencia: integer("filas_advertencia").notNull().default(0),
  filasConsolidado: integer("filas_consolidado").notNull().default(0),
  unidades: integer("unidades").notNull().default(0),
  valor: real("valor").notNull().default(0),
});

// ── Hallazgos ─────────────────────────────────────────────────────────────────
export const hallazgos = sqliteTable("hallazgos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  consolidacionId: integer("consolidacion_id").notNull().references(() => consolidaciones.id),
  distribuidor: text("distribuidor").notNull(),
  archivo: text("archivo").notNull(),
  hoja: text("hoja").notNull(),
  filaExcel: integer("fila_excel").notNull(),
  columna: text("columna").notNull(),
  valorOriginal: text("valor_original").notNull(),
  regla: text("regla").notNull(),
  severidad: text("severidad").notNull(),       // 'error' | 'advertencia' | 'transformacion'
  detalle: text("detalle").notNull(),
});

// ── Filas del consolidado ─────────────────────────────────────────────────────
export const filasConsolidado = sqliteTable("filas_consolidado", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  consolidacionId: integer("consolidacion_id").notNull().references(() => consolidaciones.id),
  distribuidor: text("distribuidor").notNull(),
  archivoOrigen: text("archivo_origen").notNull(),
  hojaOrigen: text("hoja_origen").notNull(),
  filaExcel: integer("fila_excel").notNull(),
  fecha: text("fecha"),
  sku: text("sku"),
  ciudad: text("ciudad"),
  puntoVenta: text("punto_venta"),
  unidades: integer("unidades"),
  valor: real("valor"),
  tieneAdvertencia: integer("tiene_advertencia").notNull().default(0),
});
