"use client";

import { useState, useRef } from "react";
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

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

const DIST_COLORS: Record<string, string> = {
  Norte: "bg-blue-100 text-blue-700",
  Antioquia: "bg-purple-100 text-purple-700",
  Pacifico: "bg-teal-100 text-teal-700",
  Centro: "bg-orange-100 text-orange-700",
  Llanos: "bg-pink-100 text-pink-700",
};

function SevBadge({ s }: { s: string }) {
  if (s === "error") return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-600 border border-red-100">
      <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />Error
    </span>
  );
  if (s === "advertencia") return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-100">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />Advertencia
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-600 border border-blue-100">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0" />Transformación
    </span>
  );
}

function NavIcon({ children, active, label, href }: { children: React.ReactNode; active?: boolean; label: string; href?: string }) {
  const cls = `flex flex-col items-center gap-1 px-3 py-2.5 rounded-xl cursor-pointer transition-all group ${active ? "bg-emerald-50 text-emerald-700" : "text-slate-400 hover:text-slate-700 hover:bg-slate-50"}`;
  if (href) return (
    <a href={href} className={cls}>
      {children}
      <span className="text-[10px] font-medium">{label}</span>
    </a>
  );
  return (
    <div className={cls}>
      {children}
      <span className="text-[10px] font-medium">{label}</span>
    </div>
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

  function quitarArchivo(dist: string) {
    setArchivos((prev) => { const n = { ...prev }; delete n[dist]; return n; });
    if (inputRefs.current[dist]) inputRefs.current[dist]!.value = "";
  }

  const archivosSubidos = Object.keys(archivos).length;
  const faltantes = DISTRIBUIDORES.length - archivosSubidos;
  const todosCargados = archivosSubidos === DISTRIBUIDORES.length;
  const progresoCarga = (archivosSubidos / DISTRIBUIDORES.length) * 100;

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
    if (!archivosSubidos) { setError("Sube al menos un archivo."); return; }
    setCargando(true);
    try {
      const res = await fetch("/api/consolidar", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error desconocido");
      setResultado(data);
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
    (a, r) => ({ leidas: a.leidas + r.filas_leidas, errores: a.errores + r.filas_error, advertencias: a.advertencias + r.filas_advertencia, consolidado: a.consolidado + r.filas_consolidado, unidades: a.unidades + r.unidades, valor: a.valor + r.valor }),
    { leidas: 0, errores: 0, advertencias: 0, consolidado: 0, unidades: 0, valor: 0 }
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">

      {/* ── Sidebar ── */}
      <aside className="w-20 bg-white border-r border-slate-100 flex flex-col items-center py-6 gap-1 shrink-0 sticky top-0 h-screen">
        {/* Logo */}
        <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center mb-6">
          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
          </svg>
        </div>

        <NavIcon active label="Importar">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
          </svg>
        </NavIcon>

        <NavIcon label="Historial" href="/historial">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </NavIcon>
      </aside>

      {/* ── Contenido principal ── */}
      <main className="flex-1 overflow-y-auto">

        {/* Header */}
        <div className="bg-white border-b border-slate-100 px-8 py-4 sticky top-0 z-10">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-base font-semibold text-slate-900">Nueva consolidación</h1>
              <p className="text-xs text-slate-400 mt-0.5">La Pradera · Distribuidores</p>
            </div>
            <div className="flex items-center gap-3">
              <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                <option value="2026-11">Noviembre 2026</option>
                <option value="2026-10">Octubre 2026</option>
                <option value="2026-12">Diciembre 2026</option>
              </select>
              <select value={umbral} onChange={(e) => setUmbral(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                <option value="0.20">Umbral 20%</option>
                <option value="0.30">Umbral 30%</option>
                <option value="0.40">Umbral 40%</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-8 py-6 space-y-6 max-w-5xl">

          {/* Banner de resultado */}
          {resultado && totales && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center shrink-0">
                  <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-800">
                    Consolidación de {periodo} completada — {fmt(totales.consolidado)} filas procesadas
                  </p>
                  <p className="text-xs text-emerald-600 mt-0.5">
                    {totales.errores} errores · {totales.advertencias} advertencias · ${fmt(Math.round(totales.valor))} en ventas
                  </p>
                </div>
              </div>
              <button onClick={() => setResultado(null)} className="text-xs text-emerald-600 hover:text-emerald-800 font-medium">
                Nueva consolidación
              </button>
            </div>
          )}

          {/* KPIs */}
          {resultado && totales && (
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: "Filas leídas", value: fmt(totales.leidas), sub: "total archivos", dot: "bg-slate-400" },
                { label: "Al consolidado", value: fmt(totales.consolidado), sub: "filas limpias", dot: "bg-emerald-500" },
                { label: "Errores", value: fmt(totales.errores), sub: "filas rechazadas", dot: "bg-red-500" },
                { label: "Valor consolidado", value: `$${fmt(Math.round(totales.valor))}`, sub: "COP", dot: "bg-blue-500" },
              ].map((k) => (
                <div key={k.label} className="bg-white rounded-2xl border border-slate-100 p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`w-2 h-2 rounded-full ${k.dot}`} />
                    <span className="text-xs font-medium text-slate-500">{k.label}</span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900">{k.value}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{k.sub}</p>
                </div>
              ))}
            </div>
          )}

          {/* Archivos */}
          {!resultado && (
            <div className="bg-white rounded-2xl border border-slate-100 p-6">
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm font-semibold text-slate-700">Archivos de distribuidores</p>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${todosCargados ? "bg-emerald-100 text-emerald-700" : archivosSubidos > 0 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500"}`}>
                  {archivosSubidos} de {DISTRIBUIDORES.length} cargados
                </span>
              </div>
              <div className="mb-4">
                <div className="h-1 bg-slate-100 rounded-full overflow-hidden mt-2 mb-1">
                  <div className={`h-full rounded-full transition-all duration-500 ${todosCargados ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${progresoCarga}%` }} />
                </div>
                <p className="text-xs text-slate-400">{faltantes > 0 ? `${faltantes} archivo${faltantes !== 1 ? "s" : ""} pendiente${faltantes !== 1 ? "s" : ""}` : "✓ Todos los archivos listos"}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {DISTRIBUIDORES.map((dist) => {
                  const archivo = archivos[dist];
                  const esCsv = dist === "Llanos";
                  return (
                    <div key={dist} className="flex flex-col gap-2">
                      {/* Zona drag & drop */}
                      <input ref={(el) => { inputRefs.current[dist] = el; }} type="file" accept=".xlsx,.xls,.csv" className="sr-only" id={`file-${dist}`} onChange={(e) => onArchivo(dist, e.target.files?.[0] ?? null)} />
                      <label htmlFor={`file-${dist}`}
                        className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all select-none min-h-[120px] justify-center
                          ${archivo ? "border-emerald-400 bg-emerald-50" : "border-dashed border-slate-200 hover:border-emerald-400 hover:bg-slate-50"}`}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) onArchivo(dist, f); }}
                      >
                        {/* Avatar + nombre distribuidor */}
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${DIST_COLORS[dist]}`}>
                          {initials(dist)}
                        </div>
                        <p className="text-xs font-semibold text-slate-700">{dist}</p>

                        {!archivo && (
                          <>
                            <svg className="w-6 h-6 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0l3 3m-3-3l-3 3M6.75 19.5a4.5 4.5 0 01-1.41-8.775 5.25 5.25 0 0110.233-2.33 3 3 0 013.758 3.848A3.752 3.752 0 0118 19.5H6.75z" />
                            </svg>
                            <p className="text-xs text-slate-400 text-center leading-tight">Arrastra o haz clic<br/>para subir</p>
                          </>
                        )}

                        {archivo && (
                          <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                          </svg>
                        )}
                      </label>

                      {/* Texto de formatos */}
                      {!archivo && (
                        <p className="text-center text-[11px] text-slate-400">{esCsv ? "CSV · Máx 25 MB" : "XLSX, XLS · Máx 25 MB"}</p>
                      )}

                      {/* Archivo cargado — fila estilo referente */}
                      {archivo && (
                        <div className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                          {/* Ícono Excel/CSV */}
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0 ${esCsv ? "bg-blue-500" : "bg-emerald-600"}`}>
                            {esCsv ? "CSV" : "XLS"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-700 truncate">
                              {archivo.name.length > 18 ? archivo.name.slice(0, 8) + "…" + archivo.name.slice(-8) : archivo.name}
                            </p>
                            <p className="text-[11px] text-slate-400">{fileSize(archivo.size)}</p>
                            {/* Barra de progreso */}
                            <div className="h-1 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
                              <div className="h-full bg-emerald-500 rounded-full w-full" />
                            </div>
                          </div>
                          <button type="button" onClick={() => quitarArchivo(dist)} className="text-slate-300 hover:text-red-400 transition-colors shrink-0">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{error}</div>
          )}

          {/* Botón ejecutar */}
          {!resultado && (
            <div className="flex items-center gap-4">
              <button onClick={consolidar} disabled={cargando || !archivosSubidos}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${!archivosSubidos ? "bg-slate-200 text-slate-400 cursor-not-allowed" : cargando ? "bg-emerald-500 text-white cursor-wait" : "bg-emerald-600 hover:bg-emerald-700 text-white active:scale-[0.98]"}`}>
                {cargando ? (
                  <><svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" /></svg>Procesando…</>
                ) : (
                  <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z" /></svg>
                  {todosCargados ? "Ejecutar consolidación" : `Ejecutar parcial (${archivosSubidos}/5)`}</>
                )}
              </button>
              {!archivosSubidos && <p className="text-xs text-slate-400">Sube al menos un archivo</p>}
              {archivosSubidos > 0 && !todosCargados && <p className="text-xs text-amber-600">Faltan {faltantes} distribuidor{faltantes !== 1 ? "es" : ""}</p>}
            </div>
          )}

          {/* Resultados */}
          {resultado && (
            <div id="resultados" className="space-y-4">

              {/* Resumen por distribuidor — estilo lista */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">Distribuidores</p>
                  <div className="flex gap-2">
                    <span className="text-xs text-slate-400 font-medium">Leídas</span>
                    <span className="text-xs text-red-500 font-medium w-16 text-center">Errores</span>
                    <span className="text-xs text-amber-500 font-medium w-20 text-center">Advertencias</span>
                    <span className="text-xs text-emerald-600 font-medium w-20 text-center">Consolidado</span>
                  </div>
                </div>
                {resultado.resumenes.map((r, i) => {
                  const pct = r.filas_leidas > 0 ? Math.round((r.filas_consolidado / r.filas_leidas) * 100) : 0;
                  return (
                    <div key={r.distribuidor} className={`px-6 py-4 flex items-center gap-4 ${i < resultado.resumenes.length - 1 ? "border-b border-slate-50" : ""}`}>
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${DIST_COLORS[r.distribuidor]}`}>
                        {initials(r.distribuidor)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-semibold text-slate-800">{r.distribuidor}</p>
                          <div className="flex items-center gap-6 text-sm">
                            <span className="text-slate-500 w-10 text-right">{fmt(r.filas_leidas)}</span>
                            <span className={`font-semibold w-16 text-center ${r.filas_error > 0 ? "text-red-600" : "text-slate-300"}`}>{r.filas_error}</span>
                            <span className={`font-semibold w-20 text-center ${r.filas_advertencia > 0 ? "text-amber-600" : "text-slate-300"}`}>{r.filas_advertencia}</span>
                            <span className="font-semibold text-emerald-700 w-20 text-center">{fmt(r.filas_consolidado)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs text-slate-400 w-8 text-right">{pct}%</span>
                          <span className="text-xs text-slate-400">${fmt(Math.round(r.valor))}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hallazgos + Consolidado */}
              <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between flex-wrap gap-3">
                  <Tabs defaultValue="hallazgos" className="w-full">
                    <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                      <TabsList className="bg-slate-100 rounded-xl p-1">
                        <TabsTrigger value="hallazgos" className="rounded-lg text-xs font-semibold">
                          Hallazgos <span className="ml-1 bg-white text-slate-600 text-xs px-1.5 py-0.5 rounded-md">{hallazgosFiltrados.length}</span>
                        </TabsTrigger>
                        <TabsTrigger value="consolidado" className="rounded-lg text-xs font-semibold">
                          Consolidado <span className="ml-1 bg-white text-slate-600 text-xs px-1.5 py-0.5 rounded-md">{consolidadoFiltrado.length}</span>
                        </TabsTrigger>
                      </TabsList>
                      <div className="flex gap-2">
                        <select value={filtroDistrib} onChange={(e) => setFiltroDistrib(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                          <option>Todos</option>
                          {DISTRIBUIDORES.map((d) => <option key={d}>{d}</option>)}
                        </select>
                        <select value={filtroSev} onChange={(e) => setFiltroSev(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">
                          <option>Todos</option>
                          <option value="error">Error</option>
                          <option value="advertencia">Advertencia</option>
                          <option value="transformacion">Transformación</option>
                        </select>
                      </div>
                    </div>

                    <TabsContent value="hallazgos">
                      <div className="max-h-96 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50 border-slate-100">
                              <TableHead className="text-xs text-slate-400">Distribuidor</TableHead>
                              <TableHead className="text-xs text-slate-400">Hoja</TableHead>
                              <TableHead className="text-right text-xs text-slate-400">Fila</TableHead>
                              <TableHead className="text-xs text-slate-400">Regla</TableHead>
                              <TableHead className="text-xs text-slate-400">Severidad</TableHead>
                              <TableHead className="text-xs text-slate-400">Detalle</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {hallazgosFiltrados.slice(0, 200).map((h, i) => (
                              <TableRow key={i} className="border-slate-50">
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${DIST_COLORS[h.distribuidor]}`}>{initials(h.distribuidor)}</div>
                                    <span className="text-xs font-medium text-slate-700">{h.distribuidor}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-xs text-slate-500">{h.hoja}</TableCell>
                                <TableCell className="text-right font-mono text-xs text-slate-500">{h.fila_excel}</TableCell>
                                <TableCell className="text-xs text-slate-600">{h.regla}</TableCell>
                                <TableCell><SevBadge s={h.severidad} /></TableCell>
                                <TableCell className="text-xs text-slate-500 max-w-xs truncate">{h.detalle}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </TabsContent>

                    <TabsContent value="consolidado">
                      <div className="max-h-96 overflow-y-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50 border-slate-100">
                              <TableHead className="text-xs text-slate-400">Distribuidor</TableHead>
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
                              <TableRow key={i} className={`border-slate-50 ${f.tiene_advertencia ? "bg-amber-50" : ""}`}>
                                <TableCell>
                                  <div className="flex items-center gap-2">
                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${DIST_COLORS[f.distribuidor]}`}>{initials(f.distribuidor)}</div>
                                    <span className="text-xs font-medium text-slate-700">{f.distribuidor}</span>
                                  </div>
                                </TableCell>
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
                    </TabsContent>
                  </Tabs>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
