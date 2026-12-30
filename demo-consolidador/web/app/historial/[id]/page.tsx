"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function fmt(n: number) { return n.toLocaleString("es-CO"); }

function SevBadge({ s }: { s: string }) {
  if (s === "error") return <Badge variant="destructive">Error</Badge>;
  if (s === "advertencia") return <Badge className="bg-yellow-500 text-white">Advertencia</Badge>;
  return <Badge variant="secondary">Transformación</Badge>;
}

export default function DetalleHistorial() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch(`/api/consolidaciones/${id}`)
      .then((r) => r.json())
      .then(setData);
  }, [id]);

  if (!data) return <main className="p-6 text-gray-400">Cargando…</main>;

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Consolidación #{data.id}</h1>
            <p className="text-gray-500 text-sm">Periodo: {data.periodo} · {new Date(data.creado_en).toLocaleString("es-CO")} · Umbral precio: {Math.round(data.umbral_precio * 100)}%</p>
          </div>
          <a href="/historial" className="text-sm text-blue-600 hover:underline">← Historial</a>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Filas leídas", value: fmt(data.total_filas), color: "text-gray-900" },
            { label: "Al consolidado", value: fmt(data.total_consolidado), color: "text-green-700" },
            { label: "Errores", value: fmt(data.total_errores), color: "text-red-600" },
            { label: "Valor", value: `$${fmt(Math.round(data.total_valor))}`, color: "text-blue-700" },
          ].map((k) => (
            <Card key={k.label}>
              <CardContent className="pt-4">
                <p className="text-xs text-gray-500">{k.label}</p>
                <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Resumen */}
        <Card>
          <CardHeader><CardTitle>Resumen por distribuidor</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Distribuidor</TableHead>
                  <TableHead className="text-right">Leídas</TableHead>
                  <TableHead className="text-right">Errores</TableHead>
                  <TableHead className="text-right">Advertencias</TableHead>
                  <TableHead className="text-right">Consolidado</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.resumenes?.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.distribuidor}</TableCell>
                    <TableCell className="text-right">{fmt(r.filas_leidas)}</TableCell>
                    <TableCell className="text-right text-red-600">{r.filas_error}</TableCell>
                    <TableCell className="text-right text-yellow-600">{r.filas_advertencia}</TableCell>
                    <TableCell className="text-right text-green-700">{fmt(r.filas_consolidado)}</TableCell>
                    <TableCell className="text-right">${fmt(Math.round(r.valor))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Hallazgos y Consolidado */}
        <Card>
          <CardContent className="pt-4">
            <Tabs defaultValue="hallazgos">
              <TabsList>
                <TabsTrigger value="hallazgos">Hallazgos ({data.hallazgos?.length})</TabsTrigger>
                <TabsTrigger value="consolidado">Consolidado ({data.consolidado?.length})</TabsTrigger>
              </TabsList>

              <TabsContent value="hallazgos">
                <div className="max-h-96 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Distribuidor</TableHead>
                        <TableHead>Hoja</TableHead>
                        <TableHead className="text-right">Fila</TableHead>
                        <TableHead>Columna</TableHead>
                        <TableHead>Regla</TableHead>
                        <TableHead>Severidad</TableHead>
                        <TableHead>Detalle</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.hallazgos?.slice(0, 200).map((h: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell>{h.distribuidor}</TableCell>
                          <TableCell className="text-xs">{h.hoja}</TableCell>
                          <TableCell className="text-right font-mono">{h.fila_excel}</TableCell>
                          <TableCell className="text-xs">{h.columna}</TableCell>
                          <TableCell className="text-xs">{h.regla}</TableCell>
                          <TableCell><SevBadge s={h.severidad} /></TableCell>
                          <TableCell className="text-xs max-w-xs truncate">{h.detalle}</TableCell>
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
                      <TableRow>
                        <TableHead>Dist.</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Ciudad</TableHead>
                        <TableHead>Punto de venta</TableHead>
                        <TableHead className="text-right">Unidades</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.consolidado?.slice(0, 200).map((f: any, i: number) => (
                        <TableRow key={i} className={f.tiene_advertencia ? "bg-yellow-50" : ""}>
                          <TableCell className="text-xs">{f.distribuidor}</TableCell>
                          <TableCell className="text-xs font-mono">{f.fecha}</TableCell>
                          <TableCell className="text-xs font-mono">{f.sku}</TableCell>
                          <TableCell className="text-xs">{f.ciudad}</TableCell>
                          <TableCell className="text-xs">{f.punto_venta}</TableCell>
                          <TableCell className="text-right text-xs">{fmt(f.unidades ?? 0)}</TableCell>
                          <TableCell className="text-right text-xs">${fmt(Math.round(f.valor ?? 0))}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
