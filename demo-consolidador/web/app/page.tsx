"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const DISTRIBUIDORES = ["Norte", "Antioquia", "Pacifico", "Centro", "Llanos"];

type Resumen = {
  distribuidor: string;
  filas_leidas: number;
  filas_error: number;
  filas_advertencia: number;
  filas_consolidado: number;
  unidades: number;
  valor: number;
};

type Hallazgo = {
  distribuidor: string;
  archivo: string;
  hoja: string;
  fila_excel: number;
  columna: string;
  valor_original: string;
  regla: string;
  severidad: string;
  detalle: string;
};

type FilaConsolidado = {
  distribuidor: string;
  fecha: string;
  sku: string;
  ciudad: string;
  punto_venta: string;
  unidades: number;
  valor: number;
  tiene_advertencia: boolean;
  fila_excel?: number;
};

type Resultado = {
  id: number;
  periodo: string;
  resumenes: Resumen[];
  hallazgos: Hallazgo[];
  consolidado: FilaConsolidado[];
};

function fmt(n: number | null | undefined) {
  return (n ?? 0).toLocaleString("es-CO");
}

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SeveridadBadge({ s }: { s: string }) {
  if (s === "error") return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />Error
    </span>
  );
  if (s === "advertencia") return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />Advertencia
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />Transformación
    </span>
  );
}

function ExcelIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
      <rect width="48" height="48" rx="8" fill="#1D6F42" />
      <text x="8" y="34" fontSize="22" fontWeight="bold" fill="white" fontFamily="Arial">X</text>
    </svg>
  );
}

function CsvIcon() {
  return (
    <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
      <rect width="48" height="48" rx="8" fill="#0369a1" />
      <text x="4" y="34" fontSize="16" fontWeight="bold" fill="white" fontFamily="Arial">CSV</text>
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" />
    </svg>
  );
}

export default function Home() {
  const [archivos, setArchivos] = useState<Record<string, File>>({});
  const [periodo, setPeriodo] = useState("2026-11");
  const [umbral, setUmbral] = useState("0.30");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [filtroDistrib, setFiltroDistrib] = useState("Todos");
  const [filtroSev, setFiltroSev] = useState("Todos");
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  function onArchivo(dist: string, f: File | null) {
    if (!f) return;
    setArchivos((prev) => ({ ...prev, [dist]: f }));
  }

  const archivosSubidos = Object.keys(archivos).length;
  const faltantes = DISTRIBUIDORES.length - archivosSubidos;
  const progresoCarga = (archivosSubidos / DISTRIBUIDORES.length) * 100;
  const listo = archivosSubidos > 0;
  const todosCargados = archivosSubidos === DISTRIBUIDORES.length;

  function quitarArchivo(dist: string) {
    setArchivos((prev) => {
      const nuevo = { ...prev };
      delete nuevo[dist];
      return nuevo;
    });
    // Reset input
    if (inputRefs.current[dist]) {
      inputRefs.current[dist]!.value = "";
    }
  }

  async function consolidar() {
    setError("");
    const form = new FormData();
    form.append("periodo", periodo);
    form.append("umbral_precio", umbral);
    for (const dist of DISTRIBUIDORES) {
      if (archivos[dist]) {
        form.append("distribuidores", dist);
        form.append("archivos", archivos[dist]);
      }
    }
    setCargando(true);
    try {
      const res = await fetch("/api/consolidar", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error desconocido");
      setResultado(data);
      // Scroll a resultados
      setTimeout(() => document.getElementById("resultados")?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  const hallazgosFiltrados = resultado?.hallazgos.filter((h) => {
    if (filtroDistrib !== "Todos" && h.distribuidor !== filtroDistrib) return false;
    if (filtroSev !== "Todos" && h.severidad !== filtroSev) return false;
    return true;
  }) ?? [];

  const consolidadoFiltrado = resultado?.consolidado.filter((f) =>
    filtroDistrib === "Todos" ? true : f.distribuidor === filtroDistrib
  ) ?? [];

  const totales = resultado?.resumenes.reduce(
    (a, r) => ({
      leidas: a.leidas + r.filas_leidas,
      errores: a.errores + r.filas_error,
      advertencias: a.advertencias + r.filas_advertencia,
      consolidado: a.consolidado + r.filas_consolidado,
      unidades: a.unidades + r.unidades,
      valor: a.valor + r.valor,
    }),
    { leidas: 0, errores: 0, advertencias: 0, consolidado: 0, unidades: 0, valor: 0 }
  );

  return (
    <main className="min-h-screen bg-[#F8FAFC]">

      {/* ── Header ── */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 leading-none">Consolidador de Ventas</p>
              <p className="text-xs text-slate-400 mt-0.5">La Pradera · Distribuidores</p>
            </div>
          </div>
          <a href="/historial" className="text-xs font-medium text-emerald-700 hover:text-emerald-800 flex items-center gap-1 transition-colors">
            Historial
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </a>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">

        {/* ── Configuración ── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Configuración</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Periodo a consolidar</label>
              <input
                type="month"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">Umbral de precio</label>
              <select
                value={umbral}
                onChange={(e) => setUmbral(e.target.value)}
                className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition"
              >
                <option value="0.20">20% — Estricto</option>
                <option value="0.30">30% — Estándar</option>
                <option value="0.40">40% — Flexible</option>
              </select>
              <p className="text-xs text-slate-400 mt-1.5">Desviación máxima permitida respecto al precio de lista del catálogo.</p>
            </div>
          </div>
        </section>

        {/* ── Archivos ── */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-start justify-between mb-2">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Archivos de distribuidores</p>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
              archivosSubidos === DISTRIBUIDORES.length
                ? "bg-emerald-100 text-emerald-700"
                : archivosSubidos > 0
                ? "bg-amber-100 text-amber-700"
                : "bg-slate-100 text-slate-500"
            }`}>
              {archivosSubidos} de {DISTRIBUIDORES.length} cargados
            </span>
          </div>

          {/* Barra de progreso */}
          <div className="mb-1">
            <div className={`h-1.5 mb-1 rounded-full overflow-hidden bg-slate-100`}>
              <div
                className={`h-full rounded-full transition-all duration-500 ${todosCargados ? "bg-emerald-500" : "bg-amber-400"}`}
                style={{ width: `${progresoCarga}%` }}
              />
            </div>
            <p className="text-xs text-slate-400">
              {faltantes > 0
                ? `${faltantes} archivo${faltantes !== 1 ? "s" : ""} pendiente${faltantes !== 1 ? "s" : ""} de cargar`
                : "✓ Todos los archivos están listos"}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mt-4">
            {DISTRIBUIDORES.map((dist) => {
              const archivo = archivos[dist];
              const esCsv = dist === "Llanos";
              return (
                <div key={dist} className="relative">
                  <input
                    ref={(el) => { inputRefs.current[dist] = el; }}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="sr-only"
                    id={`file-${dist}`}
                    onChange={(e) => onArchivo(dist, e.target.files?.[0] ?? null)}
                  />
                  <label
                    htmlFor={`file-${dist}`}
                    className={`flex flex-col items-center gap-2.5 p-4 rounded-xl border-2 cursor-pointer transition-all select-none
                      ${archivo
                        ? "border-emerald-400 bg-emerald-50"
                        : "border-dashed border-slate-200 hover:border-emerald-300 hover:bg-slate-50"
                      }`}
                  >
                    {archivo ? (
                      <>
                        <div className="relative">
                          {esCsv ? <CsvIcon /> : <ExcelIcon />}
                          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center">
                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                            </svg>
                          </div>
                        </div>
                        <div className="text-center w-full">
                          <p className="text-xs font-semibold text-slate-700">{dist}</p>
                          {/* Nombre: truncar al medio para mostrar el final (mes/año) */}
                          <p className="text-xs text-slate-500 w-full px-1 break-all line-clamp-2 leading-tight">
                            {archivo.name.length > 24
                              ? archivo.name.slice(0, 10) + "…" + archivo.name.slice(-14)
                              : archivo.name}
                          </p>
                          <p className="text-xs text-slate-400">{fileSize(archivo.size)}</p>
                          <p className="text-xs font-medium text-emerald-600 mt-0.5">✓ Cargado</p>
                          {/* Botón quitar */}
                          <button
                            type="button"
                            onClick={(e) => { e.preventDefault(); quitarArchivo(dist); }}
                            className="text-xs text-red-400 hover:text-red-600 mt-1 underline"
                          >
                            Quitar
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                          <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                          </svg>
                        </div>
                        <div className="text-center">
                          <p className="text-xs font-semibold text-slate-700">{dist}</p>
                          <p className="text-xs text-slate-400">{esCsv ? "CSV" : "XLSX / XLS"}</p>
                          <p className="text-xs text-slate-400 mt-0.5">Subir archivo</p>
                        </div>
                      </>
                    )}
                  </label>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Error ── */}
        {error && (
          <Alert variant="destructive" className="rounded-xl">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* ── Botón ── */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <button
            onClick={consolidar}
            disabled={cargando || !listo}
            className={`flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold transition-all shadow-sm
              ${!listo
                ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                : cargando
                ? "bg-emerald-500 text-white cursor-wait"
                : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]"
              }`}
          >
            {cargando ? (
              <>
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                </svg>
                Procesando archivos…
              </>
            ) : todosCargados ? (
              <>
                <PlayIcon />
                Ejecutar consolidación
              </>
            ) : listo ? (
              <>
                <PlayIcon />
                Ejecutar consolidación parcial ({archivosSubidos}/{DISTRIBUIDORES.length})
              </>
            ) : (
              <>
                <PlayIcon />
                Ejecutar consolidación
              </>
            )}
          </button>
          {!listo && !cargando && (
            <p className="text-xs text-slate-400">Sube al menos un archivo para continuar</p>
          )}
          {listo && !todosCargados && !cargando && (
            <p className="text-xs text-amber-600">Faltan {faltantes} distribuidor{faltantes !== 1 ? "es" : ""} — se consolidará parcialmente</p>
          )}
        </div>

        {/* ── Resultados ── */}
        {resultado && totales && (
          <div id="resultados" className="space-y-5">

            {/* KPIs */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Filas leídas", value: fmt(totales.leidas), sub: "total archivos", color: "text-slate-900", border: "border-slate-200", bg: "bg-white" },
                { label: "Al consolidado", value: fmt(totales.consolidado), sub: "filas limpias", color: "text-emerald-700", border: "border-emerald-200", bg: "bg-emerald-50" },
                { label: "Errores", value: fmt(totales.errores), sub: "filas rechazadas", color: "text-red-600", border: "border-red-200", bg: "bg-red-50" },
                { label: "Valor consolidado", value: `$${fmt(Math.round(totales.valor))}`, sub: "COP", color: "text-blue-700", border: "border-blue-200", bg: "bg-blue-50" },
              ].map((k) => (
                <div key={k.label} className={`rounded-2xl border p-4 ${k.bg} ${k.border}`}>
                  <p className="text-xs text-slate-500 font-medium">{k.label}</p>
                  <p className={`text-2xl font-bold mt-1 ${k.color}`}>{k.value}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{k.sub}</p>
                </div>
              ))}
            </div>

            {/* Resumen por distribuidor */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">Resumen por distribuidor</p>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-100">
                      <TableHead className="text-xs text-slate-400 font-semibold">Distribuidor</TableHead>
                      <TableHead className="text-right text-xs text-slate-400 font-semibold">Leídas</TableHead>
                      <TableHead className="text-right text-xs text-slate-400 font-semibold">Errores</TableHead>
                      <TableHead className="text-right text-xs text-slate-400 font-semibold">Advertencias</TableHead>
                      <TableHead className="text-right text-xs text-slate-400 font-semibold">Consolidado</TableHead>
                      <TableHead className="text-right text-xs text-slate-400 font-semibold">Valor</TableHead>
                      <TableHead className="text-xs text-slate-400 font-semibold">Calidad</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resultado.resumenes.map((r) => {
                      const pct = r.filas_leidas > 0 ? Math.round((r.filas_consolidado / r.filas_leidas) * 100) : 0;
                      return (
                        <TableRow key={r.distribuidor} className="border-slate-100">
                          <TableCell className="font-semibold text-sm text-slate-800">{r.distribuidor}</TableCell>
                          <TableCell className="text-right text-sm text-slate-600">{fmt(r.filas_leidas)}</TableCell>
                          <TableCell className="text-right text-sm font-semibold text-red-600">{r.filas_error}</TableCell>
                          <TableCell className="text-right text-sm font-semibold text-amber-600">{r.filas_advertencia}</TableCell>
                          <TableCell className="text-right text-sm font-semibold text-emerald-700">{fmt(r.filas_consolidado)}</TableCell>
                          <TableCell className="text-right text-sm text-slate-600">${fmt(Math.round(r.valor))}</TableCell>
                          <TableCell className="min-w-[120px]">
                            <div className="flex items-center gap-2">
                              <Progress value={pct} className="h-1.5 flex-1" />
                              <span className="text-xs font-medium text-slate-500 w-9 text-right">{pct}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </section>

            {/* Hallazgos + Consolidado */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5">
              {/* Filtros */}
              <div className="flex flex-wrap gap-3 mb-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Distribuidor</label>
                  <select
                    value={filtroDistrib}
                    onChange={(e) => setFiltroDistrib(e.target.value)}
                    className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option>Todos</option>
                    {DISTRIBUIDORES.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Severidad</label>
                  <select
                    value={filtroSev}
                    onChange={(e) => setFiltroSev(e.target.value)}
                    className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option>Todos</option>
                    <option value="error">Error</option>
                    <option value="advertencia">Advertencia</option>
                    <option value="transformacion">Transformación</option>
                  </select>
                </div>
              </div>

              <Tabs defaultValue="hallazgos">
                <TabsList className="bg-slate-100 rounded-xl p-1">
                  <TabsTrigger value="hallazgos" className="rounded-lg text-xs font-semibold">
                    Hallazgos
                    <span className="ml-1.5 bg-white text-slate-600 text-xs px-1.5 py-0.5 rounded-md shadow-sm">{hallazgosFiltrados.length}</span>
                  </TabsTrigger>
                  <TabsTrigger value="consolidado" className="rounded-lg text-xs font-semibold">
                    Consolidado
                    <span className="ml-1.5 bg-white text-slate-600 text-xs px-1.5 py-0.5 rounded-md shadow-sm">{consolidadoFiltrado.length}</span>
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="hallazgos">
                  <div className="max-h-96 overflow-y-auto mt-3 rounded-xl border border-slate-100">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 border-slate-100">
                          <TableHead className="text-xs text-slate-400">Distribuidor</TableHead>
                          <TableHead className="text-xs text-slate-400">Hoja</TableHead>
                          <TableHead className="text-right text-xs text-slate-400">Fila</TableHead>
                          <TableHead className="text-xs text-slate-400">Columna</TableHead>
                          <TableHead className="text-xs text-slate-400">Regla</TableHead>
                          <TableHead className="text-xs text-slate-400">Severidad</TableHead>
                          <TableHead className="text-xs text-slate-400">Detalle</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {hallazgosFiltrados.slice(0, 200).map((h, i) => (
                          <TableRow key={i} className="border-slate-100">
                            <TableCell className="text-xs font-semibold text-slate-700">{h.distribuidor}</TableCell>
                            <TableCell className="text-xs text-slate-500">{h.hoja}</TableCell>
                            <TableCell className="text-right font-mono text-xs text-slate-500">{h.fila_excel}</TableCell>
                            <TableCell className="text-xs text-slate-500">{h.columna}</TableCell>
                            <TableCell className="text-xs text-slate-600">{h.regla}</TableCell>
                            <TableCell><SeveridadBadge s={h.severidad} /></TableCell>
                            <TableCell className="text-xs text-slate-500 max-w-xs truncate">{h.detalle}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {hallazgosFiltrados.length > 200 && (
                    <p className="text-xs text-slate-400 mt-2">Mostrando 200 de {hallazgosFiltrados.length}</p>
                  )}
                </TabsContent>

                <TabsContent value="consolidado">
                  <div className="max-h-96 overflow-y-auto mt-3 rounded-xl border border-slate-100">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50 border-slate-100">
                          <TableHead className="text-xs text-slate-400">Dist.</TableHead>
                          <TableHead className="text-xs text-slate-400">Fecha</TableHead>
                          <TableHead className="text-xs text-slate-400">SKU</TableHead>
                          <TableHead className="text-xs text-slate-400">Ciudad</TableHead>
                          <TableHead className="text-xs text-slate-400">Punto de venta</TableHead>
                          <TableHead className="text-right text-xs text-slate-400">Unidades</TableHead>
                          <TableHead className="text-right text-xs text-slate-400">Valor</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {consolidadoFiltrado.slice(0, 200).map((f, i) => (
                          <TableRow key={i} className={`border-slate-100 ${f.tiene_advertencia ? "bg-amber-50" : ""}`}>
                            <TableCell className="text-xs font-semibold text-slate-700">{f.distribuidor}</TableCell>
                            <TableCell className="text-xs font-mono text-slate-500">{f.fecha}</TableCell>
                            <TableCell className="text-xs font-mono text-slate-700">{f.sku}</TableCell>
                            <TableCell className="text-xs text-slate-600">{f.ciudad}</TableCell>
                            <TableCell className="text-xs text-slate-500">{f.punto_venta}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">{fmt(f.unidades ?? 0)}</TableCell>
                            <TableCell className="text-right text-xs text-slate-700">${fmt(Math.round(f.valor ?? 0))}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {consolidadoFiltrado.length > 200 && (
                    <p className="text-xs text-slate-400 mt-2">Mostrando 200 de {consolidadoFiltrado.length}</p>
                  )}
                </TabsContent>
              </Tabs>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
