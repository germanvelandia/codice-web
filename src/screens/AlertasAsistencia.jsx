import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import { fetchConfigAnio, CONFIG_BASE } from "../lib/configAnio";
import { fetchAlertasAsistencia, rangoDe } from "../lib/asistenciaAlertas";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const NIVEL = { rojo: { t: "Supera el límite", c: "#b42318" }, amarillo: { t: "Cerca del límite", c: "#b7791f" } };

export function VistaAlertasAsistencia({ onIrA }) {
  const [config, setConfig] = useState({ ...CONFIG_BASE });
  const [materias, setMaterias] = useState([]);
  const [periodo, setPeriodo] = useState(""); // "" = periodo actual · "anio" · "1".."6"
  const [materiaId, setMateriaId] = useState("");
  const [curso, setCurso] = useState("");
  const [texto, setTexto] = useState("");
  const [filas, setFilas] = useState([]);
  const [rango, setRango] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => { Promise.all([fetchConfigAnio(), api.fetchMisMaterias()]).then(([c, m]) => { setConfig(c); setMaterias(m); }).catch((e) => setError(e.message)); }, []);

  const cargar = async () => {
    if (!materias.length) { setCargando(false); return; }
    setCargando(true); setError("");
    const r = rangoDe(config, periodo); setRango(r);
    try { setFilas(await fetchAlertasAsistencia({ materiaIds: materiaId ? [materiaId] : materias.map((m) => m.id), config, desde: r.desde, hasta: r.hasta })); }
    catch (e) { setError(/asistencia_resumen|function/i.test(e.message || "") ? "Falta ejecutar el SQL 169 en Supabase." : e.message); }
    finally { setCargando(false); }
  };
  useEffect(() => { cargar(); /* eslint-disable-next-line */ }, [materias.length, periodo, materiaId, config.anio, config.periodos?.length]);

  const nombreMateria = (id) => materias.find((m) => String(m.id) === String(id))?.nombre || "—";
  const cursos = useMemo(() => [...new Set(filas.map((f) => f.grado_id))].sort(), [filas]);
  const visibles = filas.filter((f) => (!curso || f.grado_id === curso) && (!texto || f.nombre.toLowerCase().includes(texto.toLowerCase())));
  const rojos = visibles.filter((f) => f.alerta.nivel === "rojo").length;
  const sel = "text-sm rounded-lg px-3 py-2 bg-white outline-none";
  const selS = { border: `1px solid ${V.borde}` };

  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: V.tinta }}>Alertas de asistencia</h2>
        <p className="text-sm" style={{ color: V.suave }}>Estudiantes que superan o se acercan al límite de fallas injustificadas ({config.limite_fallas_pct} %; cada {config.retardos_por_falla} retardos cuentan como 1 falta; las faltas justificadas no cuentan). Puedes cambiar las reglas en Configuración del año.</p>
      </div>
      <div className="bg-white rounded-xl p-3 mb-4 flex flex-wrap gap-2 items-center" style={CAJA}>
        <select className={sel} style={selS} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="">Periodo actual</option>{(config.periodos || []).map((p, i) => <option key={i} value={i + 1}>{p.nombre || `Periodo ${i + 1}`}</option>)}<option value="anio">Año completo</option></select>
        <select className={sel} style={selS} value={materiaId} onChange={(e) => setMateriaId(e.target.value)}><option value="">Todas mis materias</option>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
        <select className={sel} style={selS} value={curso} onChange={(e) => setCurso(e.target.value)}><option value="">Todos los cursos</option>{cursos.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        <input className={`${sel} flex-1 min-w-[150px]`} style={selS} placeholder="Buscar estudiante…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        {rango && <span className="text-[11px]" style={{ color: V.suave }}>{rango.etiqueta}: {rango.desde} → {rango.hasta}</span>}
      </div>
      {error && <div className="mb-3 text-sm rounded-lg px-3 py-2" style={{ background: "#fdecea", color: "#b42318" }}>{error}</div>}
      {cargando ? <p className="text-sm" style={{ color: V.suave }}>Calculando…</p> : visibles.length === 0 && !error ? (
        <div className="bg-white rounded-xl p-8 text-center" style={CAJA}><div className="text-4xl mb-2">✅</div><div className="font-bold" style={{ color: V.tinta }}>Nadie está cerca del límite</div>
          <p className="text-sm mt-1" style={{ color: V.suave }}>Con las asistencias registradas en este periodo, ningún estudiante pasa el {Math.round(config.limite_fallas_pct * 0.7)} % de fallas.</p></div>
      ) : visibles.length > 0 && (
        <>
          <div className="flex gap-2 mb-3 text-xs font-bold"><span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b42318" }}>{rojos} superan el límite</span><span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b7791f" }}>{visibles.length - rojos} cerca del límite</span></div>
          <div className="bg-white rounded-xl overflow-x-auto" style={CAJA}>
            <table className="w-full text-sm">
              <thead><tr className="text-[11px] uppercase tracking-wide" style={{ color: V.suave }}><th className="text-left p-3">Estudiante</th><th className="p-2">Curso</th><th className="text-left p-2">Materia</th><th className="p-2" title="Presente">P</th><th className="p-2" title="Retardo">R</th><th className="p-2" title="Falta injustificada">FI</th><th className="p-2" title="Falta justificada">FJ</th><th className="p-2">% fallas</th><th className="p-3 text-left">Estado</th></tr></thead>
              <tbody>{visibles.map((f) => { const n = NIVEL[f.alerta.nivel]; return (
                <tr key={`${f.estudiante_id}|${f.materia_id}`} style={{ borderTop: `1px solid ${V.borde}` }}>
                  <td className="p-3 font-semibold" style={{ color: V.tinta }}>{f.nombre}</td><td className="p-2 text-center">{f.grado_id}</td><td className="p-2">{nombreMateria(f.materia_id)}</td>
                  <td className="p-2 text-center">{f.P}</td><td className="p-2 text-center">{f.R}</td><td className="p-2 text-center font-semibold" style={{ color: f.FI ? "#b42318" : undefined }}>{f.FI}</td><td className="p-2 text-center">{f.FJ}</td>
                  <td className="p-2 text-center font-bold" style={{ color: n.c }}>{f.alerta.pctFallas}%</td>
                  <td className="p-3"><span className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: n.c }}>{n.t}</span></td></tr>); })}</tbody>
            </table>
          </div>
          <div className="mt-3"><button onClick={() => onIrA?.("seguimiento")} className="text-xs font-semibold px-3 py-1.5 rounded-lg" style={{ border: `1px solid ${V.borde}` }}>Registrar seguimiento o compromiso →</button></div>
        </>
      )}
    </div>
  );
}
