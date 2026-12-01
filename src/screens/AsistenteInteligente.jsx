import React from "react";

// Asistente inteligente: dónde están hoy las ayudas con IA de CÓDICE.
// Las ayudas actuales preparan el texto (prompt) y reciben la respuesta pegada; no envían
// datos de estudiantes a ningún servicio externo desde la app.
export function VistaAsistenteInteligente({ onIrA }) {
  const Item = ({ icono, titulo, texto, destino, nota }) => (
    <div className="bg-white rounded-xl p-4" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
      <span className="w-10 h-10 rounded-xl grid place-items-center text-xl mb-2" style={{ background: "#e8f1ed" }}>{icono}</span>
      <div className="font-bold text-[15px]" style={{ color: "#1d2925" }}>{titulo}</div>
      <p className="text-xs mt-1 mb-2" style={{ color: "#6d7b75" }}>{texto}</p>
      {nota && <p className="text-[11px] mb-2" style={{ color: "#315b49" }}>{nota}</p>}
      <button onClick={() => onIrA?.(destino)} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#17483d" }}>Abrir</button>
    </div>
  );
  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Asistente inteligente</h2>
        <p className="text-sm" style={{ color: "#6d7b75" }}>Apoyos con IA para planear, crear material y preparar informes.</p>
      </div>
      <div className="rounded-lg px-3.5 py-2.5 mb-4 text-xs" style={{ background: "#edf5f0", border: "1px solid #d5e7dc", color: "#315b49" }}>
        🔒 Hoy las ayudas con IA preparan el texto para que lo uses en tu asistente de confianza y luego pegues la respuesta en CÓDICE. No se envían datos de estudiantes a ningún servicio externo desde la app.
      </div>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        <Item icono="✨" titulo="Generar planeaciones" texto="Importa un plan generado con IA a tus unidades." destino="planeaciones" nota="Dentro de Planeaciones: menú «⋯ Más» → «Importar plan (IA)»." />
        <Item icono="📘" titulo="Guías y actividades" texto="Diseña guías de estudio y actividades con apoyo de IA." destino="guiasestudio" />
        <Item icono="🎯" titulo="Rúbricas" texto="Crea rúbricas con niveles de desempeño." destino="rubricas" />
        <Item icono="📊" titulo="Análisis de resultados" texto="Estadísticas y mapa de resultados por curso." destino="reportes" />
        <Item icono="♻️" titulo="Propuestas de nivelación" texto="Planes de recuperación según el desempeño." destino="recuperaciones" />
      </div>
    </div>
  );
}
