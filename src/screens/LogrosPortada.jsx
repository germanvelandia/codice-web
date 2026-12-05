// Portada del módulo · Currículo, logros y boletín descriptivo. No guarda nada: orienta y lleva a cada pantalla.
import React from "react";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };

const ENTRADAS = [
  { key: "curriculo", icono: "🎯", titulo: "Currículo", texto: "Estándares, DBA, competencias e indicadores de logro por asignatura, grado y período. Escríbelos, impórtalos desde Excel o tráelos de tu planeación." },
  { key: "valorarlogros", icono: "✅", titulo: "Valorar logros", texto: "Marca, estudiante por estudiante, si logró, está en proceso o requiere refuerzo en cada indicador. Puedes partir de la nota." },
  { key: "boletindescriptivo", icono: "📝", titulo: "Boletín descriptivo", texto: "Une la nota, los logros y tus observaciones en un texto editable. PDF por estudiante, por curso o con todas tus asignaturas." },
  { key: "piaraula", icono: "🧩", titulo: "PIAR en mi clase", texto: "Los ajustes razonables que debes aplicar en tu asignatura a cada estudiante con PIAR, y su seguimiento por período." },
];
const BLOQUES = [
  { t: "Para qué sirve", c: "Para que la nota se explique con lo que cada estudiante sí logra y lo que aún necesita, no solo con un número." },
  { t: "Usted registra", c: "Los indicadores del período, el nivel de logro de cada estudiante, sus fortalezas, aspectos por mejorar y recomendaciones." },
  { t: "Obtiene", c: "Un boletín descriptivo listo para imprimir y un seguimiento ordenado de los ajustes razonables del PIAR." },
];

export function VistaLogrosPortada({ onIrA }) {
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
      <div className="grid gap-3 sm:grid-cols-2">
        {ENTRADAS.map((e, i) => (
          <button key={e.key} onClick={() => onIrA && onIrA(e.key)} className="text-left rounded-2xl bg-white p-4 hover:-translate-y-0.5 transition min-w-0" style={CAJA}>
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
