import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import * as api3d from "../lib/mundo3dApi";
import { descargarXLSX } from "../lib/exportPlan";

const MISION = ["Sin empezar", "Reunir cristales", "Construir el farol", "Hablar con el Cronista", "Enfrentar al Eco", "Volver con el Cronista", "Sello recuperado"];
const hace = (t) => { if (!t) return "—"; const m = Math.round((Date.now() - Date.parse(t)) / 60000); return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`; };

// Avance del curso en Mundo 2.0 (solo lectura). Los datos salen de la función cronicas_resumen_docente, que exige sesión de profesor.
export default function CronicasDocente() {
  const [grados, setGrados] = useState(null), [grado, setGrado] = useState(""), [filas, setFilas] = useState(null), [error, setError] = useState(""), [ver, setVer] = useState(null);
  useEffect(() => { let v = true; api3d.fetchGradosDocente().then((g) => { if (v) { setGrados(g); setGrado((a) => a || g[0] || ""); } }).catch((e) => { if (v) { setGrados([]); setError(e.message || "No se pudieron cargar los cursos."); } }); return () => { v = false; }; }, []);
  const cargar = useCallback(async () => {
    if (!grado) return; setError(""); setFilas(null);
    const { data, error: er } = await supabase.rpc("cronicas_resumen_docente", { p_grado: grado });
    if (er) { setError(/does not exist|schema cache|PGRST202|42883/i.test(er.message || "") ? "Falta correr el SQL 180 en Supabase." : er.message || "No se pudo cargar."); setFilas([]); } else setFilas(data || []);
  }, [grado]);
  useEffect(() => { cargar(); setVer(null); }, [cargar]);
  const pct = (f) => (f.cog_total ? Math.round((f.cog_ok / f.cog_total) * 100) : null);
  const excel = () => descargarXLSX(`Cronicas_${grado}`, [{
    nombre: "Avance", columnas: [{ t: "Estudiante", k: "n", w: 34 }, { t: "Nivel", k: "nv", w: 7 }, { t: "Misión", k: "m", w: 26 }, { t: "Sello", k: "s", w: 8 }, { t: "Cognitivo acertadas", k: "co", w: 16 }, { t: "Cognitivo total", k: "ct", w: 14 }, { t: "Actitudinal", k: "a", w: 12 }, { t: "Procedimental", k: "p", w: 14 }, { t: "Autoevaluación", k: "au", w: 14 }, { t: "Criaturas", k: "cr", w: 10 }, { t: "Reflexión", k: "d", w: 90 }],
    filas: (filas || []).map((f) => ({ n: f.nombre, nv: f.nivel ?? "", m: f.nivel ? MISION[f.mision] || "" : "No ha jugado", s: f.sello ? "Sí" : "No", co: f.cog_ok, ct: f.cog_total, a: f.actitudinal, p: f.procedimental, au: f.autoeval ? "Sí" : "No", cr: f.criaturas, d: f.diario || "" })),
  }]).catch((e) => setError(e.message));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-extrabold">📊 Avance en Mundo 2.0</h2>
        <select value={grado} onChange={(e) => setGrado(e.target.value)} aria-label="Curso" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold">{(grados || []).map((g) => <option key={g} value={g}>Curso {g}</option>)}</select>
        <button onClick={cargar} className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-sm font-bold">↻ Actualizar</button>
        <button onClick={excel} disabled={!filas?.length} className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-sm font-bold disabled:opacity-50">⬇ Excel</button>
      </div>
      {error && <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2.5">{error}</div>}
      {filas === null && !error && <p className="text-sm text-slate-500">Cargando…</p>}
      {filas && !filas.length && !error && <p className="text-sm text-slate-500">No hay estudiantes en este curso.</p>}
      {!!filas?.length && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr>{["Estudiante", "Nivel", "Misión", "Sello", "🧠 Cognitivo", "💛 Actitud.", "🛠️ Proced.", "🪞 Autoeval.", "Última vez", ""].map((h) => <th key={h} className="px-3 py-2 font-bold whitespace-nowrap">{h}</th>)}</tr></thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.estudiante_id} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-bold whitespace-nowrap">{f.nombre}</td>
                  <td className="px-3 py-2">{f.nivel ?? "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{f.nivel ? MISION[f.mision] || "—" : <span className="text-slate-400">No ha jugado</span>}</td>
                  <td className="px-3 py-2">{f.sello ? "🔱" : "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{f.cog_total ? `${f.cog_ok}/${f.cog_total} (${pct(f)}%)` : "—"}</td>
                  <td className="px-3 py-2">{f.actitudinal || "—"}</td><td className="px-3 py-2">{f.procedimental || "—"}</td><td className="px-3 py-2">{f.autoeval ? "✔" : "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-slate-500">{hace(f.actualizado)}</td>
                  <td className="px-3 py-2">{f.diario ? <button onClick={() => setVer(f)} className="text-violet-600 font-bold text-xs">Ver reflexión</button> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {ver && (
        <div className="rounded-2xl border-2 border-violet-300 bg-violet-50 p-3">
          <div className="flex items-center gap-2"><b className="flex-1 text-sm">Reflexión de {ver.nombre}</b><button onClick={() => setVer(null)} className="rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-xs font-bold">Cerrar</button></div>
          <p className="text-sm whitespace-pre-wrap mt-2">{ver.diario}</p>
        </div>
      )}
      <p className="text-xs text-slate-500">Los porcentajes son evidencias de aprendizaje dentro del juego; no son notas. Puedes llevarlas a la planilla con el criterio que definas.</p>
    </div>
  );
}
