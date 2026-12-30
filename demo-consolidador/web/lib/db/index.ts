import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

const DB_PATH = path.join(process.cwd(), "consolidador.db");

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

// Crear tablas si no existen
export function initDb() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS consolidaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      periodo TEXT NOT NULL,
      creado_en TEXT NOT NULL,
      umbral_precio REAL NOT NULL DEFAULT 0.3,
      total_filas INTEGER NOT NULL DEFAULT 0,
      total_errores INTEGER NOT NULL DEFAULT 0,
      total_advertencias INTEGER NOT NULL DEFAULT 0,
      total_consolidado INTEGER NOT NULL DEFAULT 0,
      total_unidades INTEGER NOT NULL DEFAULT 0,
      total_valor REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS resumenes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consolidacion_id INTEGER NOT NULL REFERENCES consolidaciones(id),
      distribuidor TEXT NOT NULL,
      filas_leidas INTEGER NOT NULL DEFAULT 0,
      filas_error INTEGER NOT NULL DEFAULT 0,
      filas_advertencia INTEGER NOT NULL DEFAULT 0,
      filas_consolidado INTEGER NOT NULL DEFAULT 0,
      unidades INTEGER NOT NULL DEFAULT 0,
      valor REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS hallazgos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consolidacion_id INTEGER NOT NULL REFERENCES consolidaciones(id),
      distribuidor TEXT NOT NULL,
      archivo TEXT NOT NULL,
      hoja TEXT NOT NULL,
      fila_excel INTEGER NOT NULL,
      columna TEXT NOT NULL,
      valor_original TEXT NOT NULL,
      regla TEXT NOT NULL,
      severidad TEXT NOT NULL,
      detalle TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS filas_consolidado (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      consolidacion_id INTEGER NOT NULL REFERENCES consolidaciones(id),
      distribuidor TEXT NOT NULL,
      archivo_origen TEXT NOT NULL,
      hoja_origen TEXT NOT NULL,
      fila_excel INTEGER NOT NULL,
      fecha TEXT,
      sku TEXT,
      ciudad TEXT,
      punto_venta TEXT,
      unidades INTEGER,
      valor REAL,
      tiene_advertencia INTEGER NOT NULL DEFAULT 0
    );
  `);
}

initDb();
