// Portada del módulo 3 · Evaluación y calificaciones (estilo "Aula 360"). No guarda nada: orienta y lleva a cada pantalla.
import React from "react";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };

const ENTRADAS = [
  { key: "evcategorias", icono: "⚖️", titulo: "Categorías y %", texto: "Programa tus categorías (Saber, Hacer, Ser…), su porcentaje por asignatura, la escala y la nota para aprobar." },
  { key: "calificaciones", icono: "📖", titulo: "Registro de notas", texto: "Las notas de cada estudiante por asignatura y período, nivelaciones y observaciones (tu planilla)." },
  { key: "evresultados", icono: "🏁", titulo: "Resultados", texto: "Promedio por categoría, definitiva ponderada, desempeño (Decreto 1290) y estado, con PDF y Excel." },
];
const BLOQUES = [
  { t: "Para qué sirve", c: "Usted programa sus categorías (Saber, Hacer, Ser…), cuántas notas tiene cada una y su % por asignatura." },
  { t: "Usted registra", c: "Las notas de cada estudiante por asignatura y período, nivelaciones y observaciones." },
  { t: "Obtiene", c: "Promedio por categoría, definitiva ponderada, desempeño (Decreto 1290) y estado aprobado o no aprobado." },
];

export function VistaEvaluacionPortada({ onIrA }) {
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
      <div className="grid gap-3 sm:grid-cols-3">
        {ENTRADAS.map((e, i) => (
          <button key={e.key} onClick={() => onIrA && onIrA(e.key)} className="text-left rounded-2xl bg-white p-4 hover:-translate-y-0.5 transition" style={CAJA}>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-9 h-9 rounded-xl grid place-items-center text-xl" style={{ background: V.menta }}>{e.icono}</span>
              <span className="text-[11px] font-bold" style={{ color: V.suave }}>{i + 1}</span>
              <span className="font-bold" style={{ color: V.tinta }}>{e.titulo}</span>
            </div>
            <p className="text-xs leading-snug" style={{ color: V.suave }}>{e.texto}</p>
            <div className="text-xs font-bold mt-2" style={{ color: V.verde }}>Abrir →</div>
          </button>
        ))}
      </div>
    </div>
  );
}
