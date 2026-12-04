// Portada del módulo 4 · Control de asistencia. No guarda nada: orienta y lleva a cada pantalla.
import React from "react";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const ENTRADAS = [
  { key: "asistencia", icono: "📋", titulo: "Asistencia", texto: "Registra cada sesión: fecha, asignatura y grupo, con P (presente), A (ausente), T (tarde) o E (excusa)." },
  { key: "asisresumen", icono: "📊", titulo: "Resumen por estudiante", texto: "% de asistencia, fallas por asignatura, asistentes por clase y alerta al superar el límite, con PDF y Excel." },
  { key: "alertasasistencia", icono: "🚨", titulo: "Alertas", texto: "Estudiantes que superan o se acercan al límite de fallas de todo el año." },
];
const BLOQUES = [
  { t: "Para qué sirve", c: "Lleva el historial de asistencia de cada sesión de clase y vigila las ausencias." },
  { t: "Usted registra", c: "La fecha, asignatura y grupo de cada sesión, y P (presente), A (ausente), T (tarde) o E (excusa)." },
  { t: "Obtiene", c: "% de asistencia, fallas por asignatura, asistentes por clase y alerta al superar el límite de fallas." },
];

export function VistaAsistenciaPortada({ onIrA }) {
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
