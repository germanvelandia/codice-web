import React, { Suspense, lazy, useState } from "react";

const AulaSorteo = lazy(() => import("./AulaSorteo"));
const AulaMesas = lazy(() => import("./AulaMesas"));
const AulaConcurso = lazy(() => import("./AulaConcurso"));
const AulaRubricas = lazy(() => import("./AulaRubricas"));
const AulaExamenes = lazy(() => import("./AulaExamenes"));
const AulaMensajes = lazy(() => import("./AulaMensajes"));

const PESTANAS = [
  ["sorteo", "🎯 Sorteo y tiempo"], ["mesas", "🏆 Puntos por mesa"], ["concurso", "🎡 Concurso"],
  ["rubricas", "📏 Rúbricas"], ["examenes", "📝 Exámenes"], ["mensajes", "💌 Familias"],
];

// «Aula en el pizarrón»: herramientas para proyectar y preparar clase. Los datos son del docente (SQL 181, RLS por usuario).
export function VistaAula({ grados = [], gradoActivo }) {
  const [tab, setTab] = useState("sorteo");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Herramientas del aula">
        {PESTANAS.map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-xl border-2 border-black px-4 py-2 font-extrabold ${tab === k ? "bg-black text-[#FFFD74]" : "bg-white hover:bg-[#FFFD74]"}`}>{t}</button>)}
      </div>
      <Suspense fallback={<p className="text-sm text-slate-400">Cargando…</p>}>
        {tab === "sorteo" && <AulaSorteo key={String(gradoActivo || "")} grados={grados} gradoActivo={gradoActivo} />}
        {tab === "mesas" && <AulaMesas />}
        {tab === "concurso" && <AulaConcurso />}
        {tab === "rubricas" && <AulaRubricas />}
        {tab === "examenes" && <AulaExamenes />}
        {tab === "mensajes" && <AulaMensajes />}
      </Suspense>
    </div>
  );
}
export default VistaAula;
