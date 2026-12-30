"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

type Consolidacion = {
  id: number;
  periodo: string;
  creado_en: string;
  total_filas: number;
  total_errores: number;
  total_consolidado: number;
  total_valor: number;
  umbral_precio: number;
};

function fmt(n: number | null | undefined) {
  return (n ?? 0).toLocaleString("es-CO");
}

export default function Historial() {
  const [lista, setLista] = useState<Consolidacion[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    fetch("/api/historial")
      .then((r) => r.json())
      .then((data) => { setLista(data); setCargando(false); });
  }, []);

  return (
    <main className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Historial de consolidaciones</h1>
            <p className="text-gray-500 text-sm mt-1">La Pradera · Distribuidores</p>
          </div>
          <a href="/" className="text-sm text-blue-600 hover:underline">← Nueva consolidación</a>
        </div>

        <Card>
          <CardHeader><CardTitle>Consolidaciones anteriores</CardTitle></CardHeader>
          <CardContent>
            {cargando ? (
              <p className="text-gray-400 text-sm">Cargando…</p>
            ) : lista.length === 0 ? (
              <p className="text-gray-400 text-sm">Aún no hay consolidaciones guardadas.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Periodo</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead className="text-right">Filas leídas</TableHead>
                    <TableHead className="text-right">Errores</TableHead>
                    <TableHead className="text-right">Consolidado</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Umbral</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lista.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-gray-400">{c.id}</TableCell>
                      <TableCell className="font-medium">{c.periodo}</TableCell>
                      <TableCell className="text-xs text-gray-500">
                        {new Date(c.creado_en).toLocaleString("es-CO")}
                      </TableCell>
                      <TableCell className="text-right">{fmt(c.total_filas)}</TableCell>
                      <TableCell className="text-right text-red-600">{c.total_errores}</TableCell>
                      <TableCell className="text-right text-green-700">{fmt(c.total_consolidado)}</TableCell>
                      <TableCell className="text-right">${fmt(Math.round(c.total_valor))}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{Math.round(c.umbral_precio * 100)}%</Badge>
                      </TableCell>
                      <TableCell>
                        <a
                          href={`/historial/${c.id}`}
                          className="text-xs text-blue-600 hover:underline"
                        >
                          Ver →
                        </a>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
