import React, { useState } from "react";
import { HistorialReunionesModal, GenerarActaMultipleModal } from "./Actas";

// Portafolio docente: puerta única a las evidencias de tu trabajo que CÓDICE ya guarda.
export function VistaPortafolioDocente({ grados, gradoActivo, onIrA }) {
  const [modal, setModal] = useState(null); // "historial" | "acta"
  const [gradoActa, setGradoActa] = useState(gradoActivo || grados[0]?.id || "");
  const Tarjeta = ({ icono, titulo, texto, boton, onClick, children }) => (
    <div className="bg-white rounded-xl p-4" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
      <span className="w-10 h-10 rounded-xl grid place-items-center text-xl mb-2" style={{ background: "#e8f1ed" }}>{icono}</span>
      <div className="font-bold text-[15px]" style={{ color: "#1d2925" }}>{titulo}</div>
      <p className="text-xs mt-1 mb-3" style={{ color: "#6d7b75" }}>{texto}</p>
      {children}
      <button onClick={onClick} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#17483d" }}>{boton}</button>
    </div>
  );
  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Portafolio docente</h2>
        <p className="text-sm" style={{ color: "#6d7b75" }}>Tus evidencias de desempeño: planeaciones, actas, encuestas e informes de impacto.</p>
      </div>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        <Tarjeta icono="🗺️" titulo="Planeaciones realizadas" texto="Unidades y clases planeadas por grado, con su bitácora." boton="Abrir planeaciones" onClick={() => onIrA?.("planeaciones")} />
        <Tarjeta icono="📚" titulo="Guías, módulos y recursos" texto="Material pedagógico que has creado para tus cursos." boton="Abrir biblioteca" onClick={() => onIrA?.("biblioteca")} />
        <Tarjeta icono="🗂️" titulo="Actas y reuniones" texto="Historial de reuniones con estudiantes y acudientes, listo para imprimir." boton="Ver historial" onClick={() => setModal("historial")} />
        <Tarjeta icono="👥" titulo="Acta múltiple por curso" texto="Genera una misma acta para varios estudiantes a la vez." boton="Generar acta" onClick={() => setModal("acta")}>
          <select value={gradoActa} onChange={(e) => setGradoActa(e.target.value)} className="text-xs rounded-lg px-2 py-1.5 border bg-white mb-2 mr-2" style={{ borderColor: "#dce5e0" }}>
            {grados.map((g) => <option key={g.id} value={g.id}>Curso {g.id}</option>)}
          </select>
        </Tarjeta>
        <Tarjeta icono="📊" titulo="Informe de impacto" texto="Evidencia del efecto de CÓDICE en tu clase." boton="Abrir informe" onClick={() => onIrA?.("herr_informe")} />
        <Tarjeta icono="📝" titulo="Encuesta de satisfacción" texto="Lo que opinan tus estudiantes: insumo para tu autoevaluación docente." boton="Abrir encuestas" onClick={() => onIrA?.("herr_encuestas")} />
      </div>
      {modal === "historial" && <HistorialReunionesModal onClose={() => setModal(null)} />}
      {modal === "acta" && <GenerarActaMultipleModal gradoId={gradoActa} grados={grados} onClose={() => setModal(null)} />}
    </div>
  );
}
