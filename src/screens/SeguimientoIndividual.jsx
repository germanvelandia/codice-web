import React, { useEffect, useState } from "react";
import * as api from "../lib/api";
import { initials } from "../lib/gamification";
import { ObservadorModal } from "./Observador";
import { TutoriasModal } from "./Tutorias";
import { ActasModal } from "./Actas";

// Seguimiento individual: un solo lugar para abrir la ficha de un estudiante.
// Reúne lo que ya existía (observador, tutorías/compromisos, actas) sin duplicar datos.
export function VistaSeguimientoIndividual({ grados, gradoActivo, onIrA }) {
  const [gradoId, setGradoId] = useState(gradoActivo || grados[0]?.id || "");
  const [estudiantes, setEstudiantes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [query, setQuery] = useState("");
  const [elegido, setElegido] = useState(null);
  const [modal, setModal] = useState(null); // "observador" | "tutorias" | "actas"

  useEffect(() => {
    if (!gradoId) return;
    let vivo = true;
    setCargando(true); setElegido(null);
    api.fetchEstudiantesPorGrado(gradoId).then((d) => { if (vivo) { setEstudiantes(d); setCargando(false); } }).catch(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [gradoId]);

  const visibles = estudiantes.filter((s) => s.nombre.toLowerCase().includes(query.toLowerCase()));
  const pr = elegido ? ((Array.isArray(elegido.progreso) ? elegido.progreso[0] : elegido.progreso) || {}) : {};
  const caja = { border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
  const Accion = ({ icono, titulo, texto, onClick }) => (
    <button onClick={onClick} className="text-left bg-white rounded-xl p-4 hover:shadow-md transition" style={{ border: "1px solid #e1e8e4" }}>
      <span className="w-10 h-10 rounded-xl grid place-items-center text-xl mb-2" style={{ background: "#e8f1ed" }}>{icono}</span>
      <div className="font-bold text-sm" style={{ color: "#1d2925" }}>{titulo}</div>
      <div className="text-xs mt-0.5" style={{ color: "#6d7b75" }}>{texto}</div>
    </button>
  );

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Seguimiento individual</h2>
        <p className="text-sm" style={{ color: "#6d7b75" }}>Elige un estudiante para ver su observador, sus compromisos de mejoramiento y sus actas.</p>
      </div>
      <div className="flex flex-wrap gap-2 mb-4 p-3 rounded-2xl bg-white" style={caja}>
        <select value={gradoId} onChange={(e) => setGradoId(e.target.value)} className="text-sm rounded-lg px-3 py-2 border bg-white" style={{ borderColor: "#dce5e0" }}>
          {grados.map((g) => <option key={g.id} value={g.id}>Curso {g.id}</option>)}
        </select>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar estudiante…" className="flex-1 min-w-[180px] text-sm rounded-lg px-3 py-2 border outline-none" style={{ borderColor: "#dce5e0" }} />
        <button onClick={() => onIrA?.("riesgo")} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>🚨 Ver estudiantes en riesgo</button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="bg-white rounded-2xl overflow-hidden" style={caja}>
          <div className="px-3 py-2 text-xs font-semibold" style={{ background: "#f7faf8", color: "#607069" }}>{visibles.length} estudiante{visibles.length === 1 ? "" : "s"}</div>
          <div className="max-h-[520px] overflow-y-auto">
            {cargando ? <div className="p-4 text-sm text-slate-400">Cargando…</div> : visibles.length === 0 ? <div className="p-4 text-sm text-slate-400">No hay estudiantes.</div> : visibles.map((s) => (
              <button key={s.id} onClick={() => setElegido(s)} className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm"
                style={{ borderTop: "1px solid #e1e8e4", background: elegido?.id === s.id ? "#e8f1ed" : "#fff" }}>
                {s.foto_url ? <img src={s.foto_url} alt="" className="w-8 h-8 rounded-full object-cover" />
                  : <span className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-bold shrink-0" style={{ background: "#e8f1ed", color: "#17483d" }}>{initials(s.nombre)}</span>}
                <span className="font-semibold truncate" style={{ color: "#1d2925" }}>{s.nombre}</span>
                {(s.piar || s.dua) && <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "#e8f1ed", color: "#17483d" }}>PIAR/DUA</span>}
              </button>
            ))}
          </div>
        </div>

        <div>
          {!elegido ? (
            <div className="rounded-2xl p-8 text-center text-sm bg-white" style={{ ...caja, color: "#6d7b75" }}>Elige un estudiante de la lista.</div>
          ) : (
            <div>
              <div className="bg-white rounded-2xl p-4 mb-4 flex items-center gap-3 flex-wrap" style={caja}>
                {elegido.foto_url ? <img src={elegido.foto_url} alt="" className="w-14 h-14 rounded-full object-cover" />
                  : <span className="w-14 h-14 rounded-full grid place-items-center font-bold" style={{ background: "#e8f1ed", color: "#17483d" }}>{initials(elegido.nombre)}</span>}
                <div className="min-w-0">
                  <div className="text-lg font-bold" style={{ color: "#1d2925" }}>{elegido.nombre}</div>
                  <div className="text-xs" style={{ color: "#6d7b75" }}>Curso {gradoId} · {elegido.reino_actual || elegido.reino_original || "Sin grupo"}</div>
                </div>
                <div className="ml-auto flex gap-4 text-center">
                  {[["XP", pr.xp ?? 0], ["Vida", pr.vida ?? 100], ["Monedas", pr.monedas ?? 0]].map(([t, v]) => (
                    <div key={t}><div className="text-lg font-bold" style={{ color: "#1d2925" }}>{v}</div><div className="text-[11px]" style={{ color: "#6d7b75" }}>{t}</div></div>
                  ))}
                </div>
              </div>
              <div className="mb-4">
                <Accion icono="🧑‍🎓" titulo="Ficha y reporte individual (imprimir)" texto="Datos, notas por período, asistencia, observador y compromisos en una hoja lista para PDF." onClick={() => { try { sessionStorage.setItem("ficha_estudiante", JSON.stringify({ id: elegido.id, gradoId })); } catch (e) { /* sin sesión de navegador */ } onIrA?.("ficha"); }} />
              </div>
              <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
                <Accion icono="📓" titulo="Observador" texto="Historial, fortalezas y dificultades del estudiante." onClick={() => setModal("observador")} />
                <Accion icono="🤝" titulo="Tutorías y compromisos" texto="Compromisos de mejoramiento y seguimiento a procesos particulares." onClick={() => setModal("tutorias")} />
                <Accion icono="📝" titulo="Actas y reuniones" texto="Actas con el estudiante o su acudiente." onClick={() => setModal("actas")} />
              </div>
              <div className="flex gap-2 flex-wrap mt-4">
                <button onClick={() => onIrA?.("calificaciones")} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>📖 Ir a las planillas</button>
                <button onClick={() => onIrA?.("inclusion")} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>🧩 Inclusión (PIAR/DUA)</button>
                <button onClick={() => onIrA?.("anotaciones")} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>🗒️ Anotaciones</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {modal === "observador" && elegido && <ObservadorModal estudiante={elegido} onClose={() => setModal(null)} />}
      {modal === "tutorias" && elegido && <TutoriasModal estudiante={elegido} onClose={() => setModal(null)} />}
      {modal === "actas" && elegido && <ActasModal estudiante={elegido} onClose={() => setModal(null)} />}
    </div>
  );
}
