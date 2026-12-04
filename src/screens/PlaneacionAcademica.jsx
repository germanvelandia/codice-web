// Portada del módulo 1 · Planeación académica (estilo "Aula 360"): para qué sirve, qué registras, qué obtienes,
// y las 6 entradas. No guarda nada: solo orienta y lleva a cada pantalla.
import React from "react";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };

const ENTRADAS = [
  { key: "planeaciones", icono: "📝", titulo: "Por períodos", texto: "Unidades de cada período con estándares, DBA, desempeños y las clases de cada unidad." },
  { key: "tablerosemanal", icono: "🗓️", titulo: "Semanal", texto: "Tu semana de clases en un tablero: qué enseñas cada día." },
  { key: "planformal", icono: "🖨️", titulo: "Plan formal", texto: "Plan de clase listo para imprimir o guardar en PDF, con objetivo, momentos y ajustes DUA." },
  { key: "avanceclases", icono: "📈", titulo: "Registro de clases", texto: "Marca si cada clase se dictó, se aplazó o se canceló y mira el % de avance por curso." },
  { key: "asignaturas", icono: "📚", titulo: "Asignaturas", texto: "Tus asignaturas con unidades, clases planeadas y dictadas. Crea una nueva." },
  { key: "horario", icono: "⏰", titulo: "Horario", texto: "Horario semanal, fin del año escolar y alertas de clases sin registrar." },
];

const BLOQUES = [
  { t: "Para qué sirve", c: "Organiza lo que vas a enseñar en el año, por período y por semana, y deja constancia de lo que pasó en cada clase." },
  { t: "Tú registras", c: "Ejes, estándares, DBA y desempeños por período; cada clase con tema, objetivo, momentos y ajustes DUA; luego su estado." },
  { t: "Obtienes", c: "Plan de clase formal para imprimir, % de avance por curso, horario y alertas de clases sin registrar." },
];

export function VistaPlaneacionAcademica({ onIrA }) {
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
