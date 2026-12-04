// Portada del módulo 6 · Informes y seguimiento. No guarda nada: orienta y lleva a cada pantalla.
import React from "react";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const ENTRADAS = [
  { key: "informecoord", icono: "📑", titulo: "Informe para coordinación", texto: "Por período, asignatura y grupo: resumen, estudiantes en riesgo y detalle, en PDF y Excel." },
  { key: "seguimiento", icono: "👁️", titulo: "Observador", texto: "Situaciones del observador, actas y remisiones de cada estudiante." },
  { key: "compromisos", icono: "🤝", titulo: "Compromisos", texto: "Compromisos firmados con acudientes, fechas de seguimiento y formato imprimible." },
  { key: "ficha", icono: "🧑‍🎓", titulo: "Reporte individual", texto: "Ficha del estudiante con notas, asistencia, seguimiento y compromisos, lista para imprimir." },
];
const BLOQUES = [
  { t: "Para qué sirve", c: "Reúne lo que le piden coordinación, orientación y los acudientes." },
  { t: "Usted registra", c: "Situaciones del observador, compromisos firmados con acudientes y sus fechas de seguimiento." },
  { t: "Obtiene", c: "Informe por período, asignatura y grupo; lista de estudiantes en riesgo y reporte individual imprimible." },
];

export function VistaInformesPortada({ onIrA }) {
  return (
    <div>
      <div className="grid gap-3 md:grid-cols-3 mb-5">
        {BLOQUES.map((b) => (
          <div key={b.t} className="rounded-2xl bg-white p-4" style={CAJA}>
            <div className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: V.verde }}>{b.t}</div>
            <p className="text-sm leading-snug" style={{ color: V.tinta }}>{b.c}</p>
          </div>
        ))}
      </div>
      <div className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: V.suave }}>Ruta de trabajo</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ENTRADAS.map((e, i) => (
          <button key={e.key} onClick={() => onIrA && onIrA(e.key)} className="text-left rounded-2xl bg-white p-4 hover:-translate-y-0.5 transition" style={CAJA}>
            <div className="flex items-center gap-2 mb-1.5"><span className="w-9 h-9 rounded-xl grid place-items-center text-xl" style={{ background: V.menta }}>{e.icono}</span><span className="text-[11px] font-bold" style={{ color: V.suave }}>{i + 1}</span><span className="font-bold" style={{ color: V.tinta }}>{e.titulo}</span></div>
            <p className="text-xs leading-snug" style={{ color: V.suave }}>{e.texto}</p><div className="text-xs font-bold mt-2" style={{ color: V.verde }}>Abrir →</div>
          </button>
        ))}
      </div>
    </div>
  );
}
