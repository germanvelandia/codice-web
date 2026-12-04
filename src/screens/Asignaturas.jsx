// Asignaturas del docente: unidades, clases planeadas y dictadas por asignatura, y crear una nueva.
// Solo lee las tablas del propio docente (RLS) y usa crearMateria (que ya existe) para agregar.
import React, { useEffect, useState } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const colorPct = (p) => (p >= 80 ? "#236858" : p >= 50 ? "#b7791f" : "#b42318");
const trozos = (a, n = 150) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };

async function resumen(materias) {
  const ids = materias.map((m) => m.id);
  if (!ids.length) return {};
  const { data: us } = await supabase.from("planeaciones").select("id, materia_id, periodo, grado_id, materias_extra").eq("tipo", "unidad").in("materia_id", ids);
  const unidades = us || [];
  const uIds = unidades.map((u) => u.id);
  let clases = [];
  for (const parte of trozos(uIds)) {
    const { data } = await supabase.from("planeaciones").select("id, unidad_id").eq("tipo", "clase").in("unidad_id", parte);
    clases = clases.concat(data || []);
  }
  let dictados = [];
  for (const parte of trozos(clases.map((c) => c.id))) {
    const { data } = await supabase.from("planeacion_dictados").select("clase_id, estado").in("clase_id", parte);
    dictados = dictados.concat(data || []);
  }
  const matDeUnidad = {}; unidades.forEach((u) => { matDeUnidad[u.id] = u.materia_id; });
  const matDeClase = {}; clases.forEach((c) => { matDeClase[c.id] = matDeUnidad[c.unidad_id]; });
  const r = {};
  ids.forEach((id) => { r[id] = { unidades: 0, periodos: new Set(), grados: new Set(), clases: 0, dictadas: new Set() }; });
  unidades.forEach((u) => { const x = r[u.materia_id]; if (!x) return; x.unidades++; x.periodos.add(String(u.periodo)); if (u.grado_id) x.grados.add(String(u.grado_id)); });
  clases.forEach((c) => { const x = r[matDeClase[c.id]]; if (x) x.clases++; });
  dictados.forEach((d) => { if (d.estado === "dictada" || d.estado === "alterada") { const x = r[matDeClase[d.clase_id]]; if (x) x.dictadas.add(d.clase_id); } });
  return r;
}

export function VistaAsignaturas({ onAbrir }) {
  const [materias, setMaterias] = useState(null), [datos, setDatos] = useState({});
  const [error, setError] = useState(""), [nombre, setNombre] = useState(""), [ocupado, setOcupado] = useState(false);

  const cargar = async () => {
    try {
      const m = await api.fetchMisMaterias();
      setMaterias(m); setError("");
      setDatos(await resumen(m));
    } catch (e) { setError(e.message || "No se pudieron cargar las asignaturas."); setMaterias((x) => x || []); }
  };
  useEffect(() => { cargar(); }, []);

  const crear = async () => {
    const n = nombre.trim();
    if (!n || n.length > 80) return;
    setOcupado(true);
    try { await api.crearMateria(n); setNombre(""); await cargar(); } catch (e) { setError(e.message || "No se pudo crear."); }
    setOcupado(false);
  };

  if (!materias) return <div className="text-sm" style={{ color: V.suave }}>Cargando asignaturas…</div>;
  return (
    <div>
      {error && <div className="text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-2.5 mb-3">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-5">
        {materias.map((m) => {
          const d = datos[m.id] || { unidades: 0, periodos: new Set(), grados: new Set(), clases: 0, dictadas: new Set() };
          const pct = d.clases ? Math.round((d.dictadas.size / d.clases) * 100) : 0;
          return (
            <div key={m.id} className="rounded-2xl bg-white p-4" style={CAJA}>
              <div className="font-bold mb-0.5" style={{ color: V.tinta }}>📚 {m.nombre}</div>
              <div className="text-xs mb-2" style={{ color: V.suave }}>
                {d.unidades} unidad(es) · períodos {d.periodos.size ? Array.from(d.periodos).sort().join(", ") : "—"} · grados {d.grados.size ? Array.from(d.grados).sort().join(", ") : "—"}
              </div>
              <div className="flex items-center gap-2 text-xs mb-1"><span style={{ color: V.suave }}>Clases dictadas</span><b style={{ color: colorPct(pct) }}>{d.dictadas.size} de {d.clases} · {pct}%</b></div>
              <div className="h-1.5 rounded-full mb-3" style={{ background: V.menta }}><div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: colorPct(pct) }} /></div>
              <div className="flex gap-2 flex-wrap">
                <button onClick={() => onAbrir && onAbrir(m.id, "planeaciones")} className="text-xs font-bold px-3 py-1.5 rounded-full text-white" style={{ background: V.verde }}>Planear</button>
                <button onClick={() => onAbrir && onAbrir(m.id, "planformal")} className="text-xs font-semibold px-3 py-1.5 rounded-full border" style={{ borderColor: V.borde, color: V.tinta }}>Plan formal</button>
                <button onClick={() => onAbrir && onAbrir(m.id, "avanceclases")} className="text-xs font-semibold px-3 py-1.5 rounded-full border" style={{ borderColor: V.borde, color: V.tinta }}>Registro</button>
              </div>
            </div>
          );
        })}
        {materias.length === 0 && <div className="text-sm" style={{ color: V.suave }}>Aún no tienes asignaturas. Crea la primera aquí abajo.</div>}
      </div>
      <div className="rounded-2xl bg-white p-4 max-w-xl" style={CAJA}>
        <div className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: V.verde }}>Nueva asignatura</div>
        <div className="flex gap-2 flex-wrap">
          <input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && crear()} placeholder="Ej.: Ética, Religión, Filosofía" className="flex-1 min-w-[180px] text-sm rounded-lg px-3 py-2 border border-slate-300 outline-none" />
          <button disabled={ocupado || !nombre.trim()} onClick={crear} className="text-sm font-bold px-4 py-2 rounded-full text-white disabled:opacity-40" style={{ background: V.verde }}>{ocupado ? "Creando…" : "Crear"}</button>
        </div>
      </div>
    </div>
  );
}
