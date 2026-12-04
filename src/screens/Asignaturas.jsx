// Asignaturas: carga académica del docente. Por asignatura y curso: clases programadas, desarrolladas y % de avance;
// y cuántos ejes y clases hay planeados por período. Aquí también se crea una asignatura nueva.
import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import * as pa from "../lib/planAcademicoApi";
import { descargarXLSX } from "../lib/exportPlan";
import { Aviso, V, CAJA, BTN, BTN2 } from "../components/FiltroPlan";

const colorPct = (p) => (p >= 80 ? "#236858" : p >= 50 ? V.ambar : V.rojo);

export function VistaAsignaturas({ onAbrir }) {
  const [materias, setMaterias] = useState(null), [ejes, setEjes] = useState([]), [clases, setClases] = useState([]), [reg, setReg] = useState([]);
  const [error, setError] = useState(""), [nombre, setNombre] = useState(""), [ocupado, setOcupado] = useState(false);

  const cargar = async () => {
    try {
      const m = await api.fetchMisMaterias(); setMaterias(m);
      const [e, c, r] = await Promise.all([pa.fetchEjes({}), pa.fetchClases({}), pa.fetchRegistro({})]);
      setEjes(e); setClases(c); setReg(r); setError("");
    } catch (e) { setError(e.message || "No se pudieron cargar las asignaturas."); setMaterias((x) => x || []); }
  };
  useEffect(() => { cargar(); }, []);

  const resumen = useMemo(() => (materias || []).map((m) => {
    const id = String(m.id);
    const ej = ejes.filter((e) => e.materia_id === id), cl = clases.filter((c) => c.materia_id === id);
    const periodos = Array.from(new Set([...ej.map((e) => e.periodo), ...cl.map((c) => c.periodo)])).sort();
    const rg = reg.filter((p) => String(p.pa_clases?.materia_id) === id);
    const cursos = Array.from(new Set(rg.map((p) => p.curso_id))).sort().map((curso) => {
      const x = rg.filter((p) => p.curso_id === curso), hechas = x.filter(pa.cuentaHecha).length;
      return { curso, total: x.length, hechas, pct: pa.pctAvance(hechas, x.length), asist: x.reduce((t, p) => t + (p.asistentes || 0), 0), aus: x.reduce((t, p) => t + (p.ausentes || 0), 0) };
    });
    return { m, ej: ej.length, cl: cl.length, periodos, cursos };
  }), [materias, ejes, clases, reg]);

  const [renombrando, setRenombrando] = useState(null), [nuevoNombre, setNuevoNombre] = useState("");
  const renombrar = async (m) => {
    const n = nuevoNombre.trim(); if (!n || n.length > 80) return;
    try { await api.renombrarMateria(m.id, n); setRenombrando(null); await cargar(); } catch (e) { setError(e.message || "No se pudo renombrar."); }
  };
  const eliminar = async (m) => {
    const t = window.prompt(`Eliminar la asignatura «${m.nombre}» borra también sus notas, actividades y datos asociados. Esta acción no se puede deshacer.\n\nPara confirmar escribe el nombre exacto de la asignatura:`);
    if (t === null) return;
    if (t.trim() !== m.nombre) { setError("El nombre no coincide: no se eliminó nada."); return; }
    try { await api.eliminarMateria(m.id); await cargar(); } catch (e) { setError(e.message || "No se pudo eliminar."); }
  };
  const crear = async () => {
    const n = nombre.trim(); if (!n || n.length > 80) return;
    setOcupado(true);
    try { await api.crearMateria(n); setNombre(""); await cargar(); } catch (e) { setError(e.message || "No se pudo crear."); }
    setOcupado(false);
  };
  const excel = () => descargarXLSX("Asignaturas", [{ nombre: "ASIGNATURAS", columnas: [{ t: "Asignatura", k: "a", w: 26 }, { t: "Grupo", k: "g", w: 9 }, { t: "Ejes planeados", k: "e", w: 12 }, { t: "Clases planeadas", k: "c", w: 12 }, { t: "Clases programadas", k: "p", w: 14 }, { t: "Clases desarrolladas", k: "h", w: 14 }, { t: "% avance", k: "pct", w: 10 }],
    filas: resumen.flatMap((r) => (r.cursos.length ? r.cursos : [{ curso: "", total: 0, hechas: 0, pct: 0 }]).map((c) => ({ a: r.m.nombre, g: c.curso, e: r.ej, c: r.cl, p: c.total, h: c.hechas, pct: c.pct }))) }]).catch((e) => setError(e.message || "No se pudo exportar."));

  if (!materias) return <div className="text-sm" style={{ color: V.suave }}>Cargando asignaturas…</div>;
  return (
    <div>
      <div className="flex gap-2 mb-3 flex-wrap items-center"><div className="text-xs" style={{ color: V.suave }}>Avance = clases desarrolladas ÷ clases programadas en cada curso.</div><button disabled={!materias.length} onClick={excel} className={BTN2 + " ml-auto"} style={{ borderColor: V.borde }}>📊 Excel</button></div>
      <Aviso>{error}</Aviso>
      <div className="grid gap-3 lg:grid-cols-2 mb-5">
        {resumen.map(({ m, ej, cl, periodos, cursos }) => (
          <div key={m.id} className="rounded-2xl bg-white p-4" style={CAJA}>
            {renombrando === m.id ? (
              <div className="flex gap-2 mb-1"><input autoFocus value={nuevoNombre} maxLength={80} onChange={(e) => setNuevoNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && renombrar(m)} className="flex-1 text-sm rounded-lg px-3 py-1.5 border border-slate-300 outline-none" />
                <button onClick={() => renombrar(m)} className="text-xs font-bold px-3 py-1.5 rounded-full text-white" style={{ background: V.verde }}>Guardar</button>
                <button onClick={() => setRenombrando(null)} className={BTN2 + " !text-xs"} style={{ borderColor: V.borde }}>Cancelar</button></div>
            ) : <div className="font-bold" style={{ color: V.tinta }}>📚 {m.nombre}</div>}
            <div className="text-xs mb-2" style={{ color: V.suave }}>{ej} eje(s) · {cl} clase(s) planeadas · períodos {periodos.length ? periodos.join(", ") : "—"}</div>
            {cursos.length === 0 ? <div className="text-xs mb-3" style={{ color: V.suave }}>Aún no hay clases programadas en cursos.</div> : (
              <div className="mb-3 space-y-1.5">
                {cursos.map((c) => (
                  <div key={c.curso} className="flex items-center gap-2 text-xs">
                    <span className="w-14 font-bold">Curso {c.curso}</span>
                    <div className="flex-1 h-1.5 rounded-full" style={{ background: V.menta }}><div className="h-1.5 rounded-full" style={{ width: `${c.pct}%`, background: colorPct(c.pct) }} /></div>
                    <span className="w-28 text-right" style={{ color: colorPct(c.pct) }}><b>{c.pct}%</b> · {c.hechas}/{c.total}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => onAbrir && onAbrir(String(m.id), "planeaciones")} className="text-xs font-bold px-3 py-1.5 rounded-full text-white" style={{ background: V.verde }}>Por períodos</button>
              <button onClick={() => onAbrir && onAbrir(String(m.id), "tablerosemanal")} className={BTN2 + " !text-xs"} style={{ borderColor: V.borde }}>Clases</button>
              <button onClick={() => onAbrir && onAbrir(String(m.id), "avanceclases")} className={BTN2 + " !text-xs"} style={{ borderColor: V.borde }}>Registro</button>
              <button onClick={() => { setRenombrando(m.id); setNuevoNombre(m.nombre); }} className={BTN2 + " !text-xs"} style={{ borderColor: V.borde }}>✏️ Renombrar</button>
              <button onClick={() => eliminar(m)} className={BTN2 + " !text-xs"} style={{ borderColor: "#f3c7bf", color: V.rojo }}>🗑 Eliminar</button>
            </div>
          </div>
        ))}
        {materias.length === 0 && <div className="text-sm" style={{ color: V.suave }}>Aún no tienes asignaturas. Crea la primera aquí abajo.</div>}
      </div>
      <div className="rounded-2xl bg-white p-4 max-w-xl" style={CAJA}>
        <div className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: V.verde }}>Nueva asignatura</div>
        <div className="flex gap-2 flex-wrap">
          <input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && crear()} placeholder="Ej.: Ética, Religión, Filosofía" className="flex-1 min-w-[180px] text-sm rounded-lg px-3 py-2 border border-slate-300 outline-none" />
          <button disabled={ocupado || !nombre.trim()} onClick={crear} className={BTN} style={{ background: V.verde }}>{ocupado ? "Creando…" : "Crear"}</button>
        </div>
      </div>
    </div>
  );
}
