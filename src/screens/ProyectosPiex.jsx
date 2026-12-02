import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import * as px from "../lib/piexApi";
import { esGrupoMixto } from "../lib/gruposMixtos";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const ESTADO = { planeado: ["Planeado", "#6d7b75"], activo: ["Activo", "#236858"], cerrado: ["Cerrado", "#b7791f"] };
const FASE = { pendiente: ["Pendiente", "#6d7b75"], en_curso: ["En curso", "#b7791f"], hecha: ["Hecha", "#236858"] };
const SIGUIENTE = { pendiente: "en_curso", en_curso: "hecha", hecha: "pendiente" };
const fecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : "—"; };
const inp = "text-sm rounded-lg px-3 py-2 bg-white outline-none w-full";
const inpS = { border: `1px solid ${V.borde}` };
const Etiqueta = ({ t, c }) => <span className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: c }}>{t}</span>;
const Btn = ({ children, onClick, fuerte, peligro, disabled }) => (
  <button disabled={disabled} onClick={onClick} className="text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50"
    style={fuerte ? { background: V.verde, color: "#fff" } : peligro ? { border: "1px solid #f3c1bb", color: "#b42318" } : { border: `1px solid ${V.borde}`, color: V.tinta }}>{children}</button>
);

export function VistaProyectosPiex({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const cursos = useMemo(() => grados.filter((g) => !esGrupoMixto(g.id)), [grados]);
  const [materias, setMaterias] = useState([]);
  const [lista, setLista] = useState([]);
  const [filtro, setFiltro] = useState({ gradoId: "", estado: "" });
  const [abierto, setAbierto] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);

  useEffect(() => { api.fetchMisMaterias().then(setMaterias).catch(() => {}); }, []);
  const cargar = async () => {
    setCargando(true); setError("");
    try { setLista(await px.fetchProyectos(filtro)); }
    catch (e) { setError(/does not exist|relation/i.test(e.message || "") ? "Falta ejecutar el SQL 165 en Supabase." : e.message); }
    finally { setCargando(false); }
  };
  useEffect(() => { cargar(); /* eslint-disable-next-line */ }, [filtro.gradoId, filtro.estado]);
  const nombreCurso = (id) => grados.find((g) => g.id === id)?.nombre || id || "Sin curso";
  const nombreMateria = (id) => materias.find((m) => String(m.id) === String(id))?.nombre || "";

  if (abierto) return <DetalleProyecto proyecto={abierto} nombreCurso={nombreCurso} onVolver={() => { setAbierto(null); cargar(); }} onEditar={(p) => { setForm(p); }} />;

  const guardar = async () => {
    try { setError(""); const id = await px.guardarProyecto(form); setForm(null); await cargar(); if (!form.id) { const p = (await px.fetchProyectos({})).find((x) => x.id === id); if (p) setAbierto(p); } }
    catch (e) { setError(e.message); }
  };
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight" style={{ color: V.tinta }}>Proyectos PIEX</h2>
          <p className="text-sm" style={{ color: V.suave }}>Organiza cada proyecto con sus fases, equipos de estudiantes y valoración por criterios.</p>
        </div>
        <Btn fuerte onClick={() => setForm({ titulo: "", pregunta_guia: "", descripcion: "", grado_id: filtro.gradoId || gradoActivo || "", materia_id: materiaActiva || "", periodo: periodoActivo || "", fecha_inicio: "", fecha_fin: "", estado: "activo" })}>+ Nuevo proyecto</Btn>
      </div>
      <div className="bg-white rounded-xl p-3 mb-4 flex flex-wrap gap-2" style={CAJA}>
        <select className={`${inp} !w-auto`} style={inpS} value={filtro.gradoId} onChange={(e) => setFiltro({ ...filtro, gradoId: e.target.value })}><option value="">Todos los cursos</option>{cursos.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}</select>
        <select className={`${inp} !w-auto`} style={inpS} value={filtro.estado} onChange={(e) => setFiltro({ ...filtro, estado: e.target.value })}><option value="">Todos los estados</option>{Object.entries(ESTADO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
      </div>
      {error && <div className="mb-3 text-sm rounded-lg px-3 py-2" style={{ background: "#fdecea", color: "#b42318" }}>{error}</div>}
      {cargando ? <p className="text-sm" style={{ color: V.suave }}>Cargando…</p> : lista.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center" style={CAJA}><div className="text-4xl mb-2">🚀</div><div className="font-bold" style={{ color: V.tinta }}>Aún no tienes proyectos</div><p className="text-sm mt-1" style={{ color: V.suave }}>Crea el primero: define la pregunta guía, las fases y los equipos.</p></div>
      ) : (
        <div className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((p) => {
            const fs = p.piex_fases || []; const hechas = fs.filter((f) => f.estado === "hecha").length; const pct = fs.length ? Math.round((hechas / fs.length) * 100) : 0;
            return (
              <button key={p.id} onClick={() => setAbierto(p)} className="bg-white rounded-xl p-4 text-left hover:shadow-md transition" style={CAJA}>
                <div className="flex items-start justify-between gap-2"><div className="font-bold text-[15px] leading-tight" style={{ color: V.tinta }}>{p.titulo}</div><Etiqueta t={ESTADO[p.estado][0]} c={ESTADO[p.estado][1]} /></div>
                <div className="text-[11px] mt-1" style={{ color: V.suave }}>{[nombreCurso(p.grado_id), nombreMateria(p.materia_id), p.periodo ? `P${p.periodo}` : ""].filter(Boolean).join(" · ")}</div>
                {p.pregunta_guia && <p className="text-xs mt-2 italic line-clamp-2" style={{ color: V.suave }}>«{p.pregunta_guia}»</p>}
                <div className="mt-3 h-2 rounded-full overflow-hidden" style={{ background: V.menta }}><div className="h-full" style={{ width: `${pct}%`, background: "#236858" }} /></div>
                <div className="flex justify-between text-[11px] mt-1" style={{ color: V.suave }}><span>{hechas}/{fs.length} fases</span><span>{(p.piex_equipos || []).length} equipos · hasta {fecha(p.fecha_fin)}</span></div>
              </button>
            );
          })}
        </div>
      )}
      {form && <FormProyecto form={form} setForm={setForm} cursos={cursos} materias={materias} error={error} onGuardar={guardar} onCancelar={() => setForm(null)} onBorrar={form.id ? async () => { try { await px.borrarProyecto(form.id); setForm(null); setAbierto(null); await cargar(); } catch (e) { setError(e.message); } } : null} />}
    </div>
  );
}

function FormProyecto({ form, setForm, cursos, materias, error, onGuardar, onCancelar, onBorrar }) {
  const [confirmar, setConfirmar] = useState(false);
  const c = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(15,30,25,.45)" }} onClick={onCancelar}>
      <div className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-lg mb-3" style={{ color: V.tinta }}>{form.id ? "Editar proyecto" : "Nuevo proyecto"}</h3>
        <div className="grid gap-2.5">
          <input className={inp} style={inpS} placeholder="Título del proyecto *" maxLength={160} value={form.titulo} onChange={c("titulo")} />
          <input className={inp} style={inpS} placeholder="Pregunta guía" maxLength={500} value={form.pregunta_guia || ""} onChange={c("pregunta_guia")} />
          <textarea className={inp} style={inpS} rows={3} placeholder="Descripción, producto final esperado…" maxLength={4000} value={form.descripcion || ""} onChange={c("descripcion")} />
          <div className="grid grid-cols-2 gap-2">
            <select className={inp} style={inpS} value={form.grado_id || ""} onChange={c("grado_id")}><option value="">Curso…</option>{cursos.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}</select>
            <select className={inp} style={inpS} value={form.materia_id || ""} onChange={c("materia_id")}><option value="">Materia…</option>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
            <select className={inp} style={inpS} value={form.periodo || ""} onChange={c("periodo")}><option value="">Periodo…</option>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periodo {p}</option>)}</select>
            <select className={inp} style={inpS} value={form.estado} onChange={c("estado")}>{Object.entries(ESTADO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
            <label className="text-[11px]" style={{ color: V.suave }}>Inicio<input type="date" className={inp} style={inpS} value={form.fecha_inicio || ""} onChange={c("fecha_inicio")} /></label>
            <label className="text-[11px]" style={{ color: V.suave }}>Fin<input type="date" className={inp} style={inpS} value={form.fecha_fin || ""} onChange={c("fecha_fin")} /></label>
          </div>
        </div>
        {error && <div className="mt-2 text-xs" style={{ color: "#b42318" }}>{error}</div>}
        <div className="flex items-center gap-2 mt-4">
          {onBorrar && (confirmar ? <Btn peligro onClick={onBorrar}>Confirmar: borrar todo</Btn> : <Btn peligro onClick={() => setConfirmar(true)}>Borrar</Btn>)}
          <span className="ml-auto" /><Btn onClick={onCancelar}>Cancelar</Btn><Btn fuerte disabled={!form.titulo.trim()} onClick={onGuardar}>Guardar</Btn>
        </div>
      </div>
    </div>
  );
}

function DetalleProyecto({ proyecto, nombreCurso, onVolver, onEditar }) {
  const [tab, setTab] = useState("fases");
  const [d, setD] = useState({ fases: [], equipos: [], criterios: [] });
  const [estudiantes, setEstudiantes] = useState([]);
  const [error, setError] = useState("");
  const [nf, setNf] = useState({ nombre: "", fecha_limite: "" });
  const [ne, setNe] = useState("");
  const [nc, setNc] = useState({ nombre: "", peso: 1 });
  const cargar = () => px.fetchDetalle(proyecto.id).then(setD).catch((e) => setError(e.message));
  useEffect(() => { cargar(); if (proyecto.grado_id) api.fetchEstudiantesPorGrado(proyecto.grado_id).then(setEstudiantes).catch(() => {}); /* eslint-disable-next-line */ }, [proyecto.id]);
  const run = (fn) => async (...a) => { try { setError(""); await fn(...a); await cargar(); } catch (e) { setError(e.message); } };
  const asignados = new Set(d.equipos.flatMap((e) => (e.piex_equipo_miembros || []).map((m) => String(m.estudiante_id))));
  const libres = estudiantes.filter((s) => !asignados.has(String(s.id)));
  const pesoTotal = d.criterios.reduce((t, c) => t + Number(c.peso), 0);
  const tabs = [["fases", "Fases"], ["equipos", `Equipos (${d.equipos.length})`], ["valoracion", "Valoración"]];

  return (
    <div>
      <button onClick={onVolver} className="text-sm mb-2" style={{ color: V.suave }}>← Todos los proyectos</button>
      <div className="bg-white rounded-xl p-4 mb-4" style={CAJA}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h2 className="text-[20px] font-bold" style={{ color: V.tinta }}>{proyecto.titulo}</h2>
            <div className="text-xs" style={{ color: V.suave }}>{nombreCurso(proyecto.grado_id)} · {fecha(proyecto.fecha_inicio)} → {fecha(proyecto.fecha_fin)}</div></div>
          <Btn onClick={() => onEditar(proyecto)}>Editar proyecto</Btn>
        </div>
        {proyecto.pregunta_guia && <p className="text-sm italic mt-2" style={{ color: V.tinta }}>«{proyecto.pregunta_guia}»</p>}
        {proyecto.descripcion && <p className="text-xs mt-1" style={{ color: V.suave }}>{proyecto.descripcion}</p>}
      </div>
      <div className="flex gap-1 mb-3">{tabs.map(([k, t]) => <button key={k} onClick={() => setTab(k)} className="text-sm font-semibold px-4 py-2 rounded-lg" style={tab === k ? { background: V.verde, color: "#fff" } : { background: "#fff", border: `1px solid ${V.borde}`, color: V.tinta }}>{t}</button>)}</div>
      {error && <div className="mb-3 text-sm rounded-lg px-3 py-2" style={{ background: "#fdecea", color: "#b42318" }}>{error}</div>}

      {tab === "fases" && (
        <div className="bg-white rounded-xl p-4" style={CAJA}>
          <div className="grid gap-2 mb-3">
            {d.fases.length === 0 && <p className="text-sm" style={{ color: V.suave }}>Agrega las fases: por ejemplo Indagación, Diseño, Producción, Socialización.</p>}
            {d.fases.map((f, i) => (
              <div key={f.id} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ border: `1px solid ${V.borde}` }}>
                <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-bold text-white" style={{ background: V.verde }}>{i + 1}</span>
                <div className="flex-1 min-w-0"><div className="text-sm font-semibold" style={{ color: V.tinta }}>{f.nombre}</div><div className="text-[11px]" style={{ color: V.suave }}>Límite: {fecha(f.fecha_limite)}</div></div>
                <button onClick={run(() => px.estadoFase(f.id, SIGUIENTE[f.estado]))} title="Cambiar estado"><Etiqueta t={FASE[f.estado][0]} c={FASE[f.estado][1]} /></button>
                <button className="text-xs" style={{ color: "#b42318" }} onClick={run(() => px.borrarFase(f.id))}>✕</button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input className={`${inp} flex-1 min-w-[160px]`} style={inpS} placeholder="Nombre de la fase" maxLength={120} value={nf.nombre} onChange={(e) => setNf({ ...nf, nombre: e.target.value })} />
            <input type="date" className={`${inp} !w-auto`} style={inpS} value={nf.fecha_limite} onChange={(e) => setNf({ ...nf, fecha_limite: e.target.value })} />
            <Btn fuerte disabled={!nf.nombre.trim()} onClick={run(async () => { await px.agregarFase(proyecto.id, nf, d.fases.length + 1); setNf({ nombre: "", fecha_limite: "" }); })}>Agregar fase</Btn>
          </div>
        </div>
      )}

      {tab === "equipos" && (
        <div>
          <div className="flex gap-2 mb-3"><input className={`${inp} max-w-xs`} style={inpS} placeholder="Nombre del equipo nuevo" maxLength={120} value={ne} onChange={(e) => setNe(e.target.value)} /><Btn fuerte disabled={!ne.trim()} onClick={run(async () => { await px.crearEquipo(proyecto.id, ne); setNe(""); })}>Crear equipo</Btn>
            <span className="text-xs self-center" style={{ color: V.suave }}>{libres.length} estudiantes sin equipo</span></div>
          <div className="grid gap-3 grid-cols-1 lg:grid-cols-2">
            {d.equipos.map((eq) => <TarjetaEquipo key={eq.id} eq={eq} libres={libres} run={run} />)}
          </div>
        </div>
      )}

      {tab === "valoracion" && (
        <div className="bg-white rounded-xl p-4 overflow-x-auto" style={CAJA}>
          <div className="flex flex-wrap gap-2 mb-3">
            <input className={`${inp} flex-1 min-w-[160px]`} style={inpS} placeholder="Criterio (ej. Trabajo en equipo)" maxLength={120} value={nc.nombre} onChange={(e) => setNc({ ...nc, nombre: e.target.value })} />
            <input type="number" min="1" max="100" className={`${inp} !w-20`} style={inpS} title="Peso" value={nc.peso} onChange={(e) => setNc({ ...nc, peso: e.target.value })} />
            <Btn fuerte disabled={!nc.nombre.trim()} onClick={run(async () => { await px.agregarCriterio(proyecto.id, nc.nombre, nc.peso); setNc({ nombre: "", peso: 1 }); })}>Agregar criterio</Btn>
          </div>
          {d.criterios.length === 0 || d.equipos.length === 0 ? <p className="text-sm" style={{ color: V.suave }}>Agrega criterios y equipos para valorar (1 a 5 por criterio; el peso decide cuánto cuenta cada uno).</p> : (
            <table className="w-full text-sm">
              <thead><tr><th className="text-left p-2" style={{ color: V.suave }}>Equipo</th>{d.criterios.map((c) => <th key={c.id} className="p-2 text-center text-xs" style={{ color: V.suave }}>{c.nombre}<div className="font-normal">peso {c.peso} ({Math.round((c.peso / pesoTotal) * 100)}%) <button onClick={run(() => px.borrarCriterio(c.id))} style={{ color: "#b42318" }}>✕</button></div></th>)}<th className="p-2 text-center" style={{ color: V.tinta }}>Nota</th></tr></thead>
              <tbody>{d.equipos.map((eq) => {
                const v = Object.fromEntries((eq.piex_valoraciones || []).map((x) => [x.criterio_id, x.puntaje])); const n = px.notaEquipo(eq, d.criterios);
                return (<tr key={eq.id} style={{ borderTop: `1px solid ${V.borde}` }}><td className="p-2 font-semibold" style={{ color: V.tinta }}>{eq.nombre}</td>
                  {d.criterios.map((c) => <td key={c.id} className="p-2 text-center"><select className="text-sm rounded-md px-1 py-1" style={inpS} value={v[c.id] ?? ""} onChange={(e) => e.target.value && run(() => px.valorar(eq.id, c.id, e.target.value))()}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></td>)}
                  <td className="p-2 text-center font-bold" style={{ color: n == null ? V.suave : n >= 3 ? "#236858" : "#b42318" }}>{n == null ? "—" : n.toFixed(1)}</td></tr>);
              })}</tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

function TarjetaEquipo({ eq, libres, run }) {
  const [e, setE] = useState({ nombre: eq.nombre, producto: eq.producto || "", enlace: eq.enlace || "" });
  const [add, setAdd] = useState("");
  const sucio = e.nombre !== eq.nombre || e.producto !== (eq.producto || "") || e.enlace !== (eq.enlace || "");
  return (
    <div className="bg-white rounded-xl p-4" style={CAJA}>
      <div className="flex gap-2 mb-2"><input className={`${inp} font-bold`} style={inpS} value={e.nombre} maxLength={120} onChange={(x) => setE({ ...e, nombre: x.target.value })} /><Btn peligro onClick={run(() => px.borrarEquipo(eq.id))}>✕</Btn></div>
      <div className="flex flex-wrap gap-1 mb-2">{(eq.piex_equipo_miembros || []).map((m) => <span key={m.estudiante_id} className="text-xs px-2 py-1 rounded-full" style={{ background: V.menta, color: V.tinta }}>{m.estudiante_nombre} <button onClick={run(() => px.quitarMiembro(eq.id, m.estudiante_id))} style={{ color: "#b42318" }}>✕</button></span>)}</div>
      <select className={`${inp} mb-2`} style={inpS} value={add} onChange={(x) => { const s = libres.find((l) => String(l.id) === x.target.value); setAdd(""); if (s) run(() => px.ponerMiembro(eq.id, s))(); }}><option value="">+ Agregar estudiante…</option>{libres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
      <input className={`${inp} mb-2`} style={inpS} placeholder="Producto del equipo" maxLength={1000} value={e.producto} onChange={(x) => setE({ ...e, producto: x.target.value })} />
      <input className={inp} style={inpS} placeholder="Enlace al producto (https://…)" value={e.enlace} onChange={(x) => setE({ ...e, enlace: x.target.value })} />
      {sucio && <div className="mt-2"><Btn fuerte onClick={run(() => px.actualizarEquipo(eq.id, e))}>Guardar cambios</Btn></div>}
    </div>
  );
}
