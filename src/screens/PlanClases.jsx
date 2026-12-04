// Semanal: las clases de cada período, organizadas por semana. Cada clase sale de un eje del plan por períodos,
// se redacta en cuadros de texto (objetivo, momentos, evaluación, ajustes DUA) y luego se pone en uno o varios cursos.
import React, { useEffect, useMemo, useState } from "react";
import * as pa from "../lib/planAcademicoApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaPlanClase } from "../components/HojaPlanClase";
import { BarraFiltro, CuadroTexto, Aviso, useFiltroPlan, V, CAJA, SEL, BTN, BTN2, hoyISO, fechaCo, diaDe } from "../components/FiltroPlan";

function PonerEnCursos({ clase, cursos, puestas, onCambio, onError }) {
  const [sel, setSel] = useState({}), [ocupado, setOcupado] = useState(false);
  const alternar = (id) => setSel((s) => ({ ...s, [id]: s[id] ? undefined : { fecha: hoyISO(), hora: "" } }));
  const poner = async (id, k, v) => setSel((s) => ({ ...s, [id]: { ...s[id], [k]: v } }));
  const enviar = async () => {
    const items = Object.entries(sel).filter(([, v]) => v).map(([curso_id, v]) => ({ curso_id, ...v }));
    setOcupado(true);
    try { await pa.ponerEnCursos(clase.id, items); setSel({}); await onCambio(); } catch (e) { onError(e.message || "No se pudo programar."); }
    setOcupado(false);
  };
  const quitar = async (p) => { if (!window.confirm("¿Quitar esta clase del curso? Se pierde su registro.")) return; try { await pa.eliminarPuesta(p.id); await onCambio(); } catch (e) { onError(e.message); } };
  return (
    <div className="rounded-xl p-3 mt-4" style={{ background: V.menta }}>
      <div className="text-xs font-bold mb-2" style={{ color: V.verde }}>Poner esta clase en los cursos</div>
      {puestas.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {puestas.map((p) => (
            <span key={p.id} className="text-[11px] bg-white rounded-full px-2.5 py-1 border" style={{ borderColor: V.borde }}>
              <b>{p.curso_id}</b> {p.fecha ? `· ${diaDe(p.fecha).slice(0, 3)} ${fechaCo(p.fecha)}` : ""} {p.hora ? `· ${p.hora}` : ""} · <span style={{ color: pa.infoEstado(p.estado).color }}>{pa.infoEstado(p.estado).label}</span>
              <button onClick={() => quitar(p)} className="ml-1.5" style={{ color: V.rojo }} title="Quitar">✕</button>
            </span>
          ))}
        </div>
      )}
      <div className="space-y-1.5">
        {cursos.map((g) => (
          <div key={g.id} className="flex items-center gap-2 flex-wrap text-xs">
            <label className="flex items-center gap-1.5 w-24 font-semibold"><input type="checkbox" checked={!!sel[g.id]} onChange={() => alternar(g.id)} /> Curso {g.id}</label>
            {sel[g.id] && (<>
              <input type="date" className={SEL} value={sel[g.id].fecha} onChange={(e) => poner(g.id, "fecha", e.target.value)} />
              <input className={SEL + " w-36"} maxLength={40} placeholder="Hora (6:30–7:25)" value={sel[g.id].hora} onChange={(e) => poner(g.id, "hora", e.target.value)} />
            </>)}
          </div>
        ))}
        {cursos.length === 0 && <div className="text-xs" style={{ color: V.suave }}>No hay cursos para este grado.</div>}
      </div>
      <button disabled={ocupado || !Object.values(sel).some(Boolean)} onClick={enviar} className={BTN + " mt-3"} style={{ background: V.verde }}>{ocupado ? "Programando…" : "Programar en los cursos elegidos"}</button>
    </div>
  );
}

function EditorClase({ inicial, ejes, cursos, puestas, onGuardar, onCancelar, onEliminar, onCambio, onError }) {
  const [d, setD] = useState(inicial), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const guardar = async () => { setOcupado(true); setError(""); try { const g = await onGuardar(d); if (g) setD((x) => ({ ...x, id: g.id })); } catch (e) { setError(e.message || "No se pudo guardar."); } setOcupado(false); };
  const rellenar = () => setD((x) => { const n = { ...x }; Object.entries(pa.SUGERIDOS_CLASE).forEach(([k, v]) => { if (!n[k]) n[k] = v.replace("{tema}", x.tema || "el tema"); }); return n; });
  return (
    <div className="rounded-2xl bg-white p-4 mb-4" style={{ ...CAJA, borderColor: V.verde }}>
      <Aviso>{error}</Aviso>
      <div className="grid gap-3 md:grid-cols-4 mb-3">
        <label className="block md:col-span-2"><span className="block text-xs font-bold mb-1" style={{ color: V.verde }}>Eje al que pertenece</span>
          <select className={SEL + " w-full"} value={d.eje_id || ""} onChange={(e) => set("eje_id", e.target.value || null)}><option value="">Sin eje</option>{ejes.map((e) => <option key={e.id} value={e.id}>{e.eje}</option>)}</select></label>
        <label className="block"><span className="block text-xs font-bold mb-1" style={{ color: V.verde }}>Semana</span><input type="number" min={1} max={60} className={SEL + " w-full"} value={d.semana ?? ""} onChange={(e) => set("semana", e.target.value)} /></label>
        <label className="block"><span className="block text-xs font-bold mb-1" style={{ color: V.verde }}>Duración (min)</span><input type="number" min={5} max={600} className={SEL + " w-full"} value={d.duracion_min ?? ""} onChange={(e) => set("duracion_min", e.target.value)} /></label>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {pa.CAMPOS_CLASE.map((c) => (
          <CuadroTexto key={c.k} campo={{ ...c, ancho: c.k === "tema" || c.k === "objetivo" || c.k === "desarrollo" }} valor={d[c.k]} onCambio={(v) => set(c.k, v)} max={c.k === "tema" ? 240 : c.filas >= 4 ? 8000 : 4000}
            sugerido={pa.SUGERIDOS_CLASE[c.k] ? pa.SUGERIDOS_CLASE[c.k].replace("{tema}", d.tema || "el tema") : null} />
        ))}
      </div>
      <div className="flex gap-2 flex-wrap mt-4 items-center">
        <button disabled={ocupado} onClick={guardar} className={BTN} style={{ background: V.verde }}>{ocupado ? "Guardando…" : d.id ? "Guardar cambios" : "Guardar clase"}</button>
        <button onClick={rellenar} className={BTN2} style={{ borderColor: V.borde }}>✨ Completar vacíos con sugerencias</button>
        <label className="text-xs flex items-center gap-1.5" style={{ color: V.suave }}><input type="checkbox" checked={d.estado_plan === "lista"} onChange={(e) => set("estado_plan", e.target.checked ? "lista" : "borrador")} /> Plan terminado</label>
        <button onClick={onCancelar} className={BTN2} style={{ borderColor: V.borde }}>Cerrar</button>
        {d.id && <button onClick={() => onEliminar(d)} className="text-sm font-semibold px-3 py-2 rounded-full ml-auto" style={{ color: V.rojo }}>Eliminar clase</button>}
      </div>
      {d.id ? <PonerEnCursos clase={d} cursos={cursos} puestas={puestas} onCambio={onCambio} onError={onError} />
            : <div className="text-xs mt-3" style={{ color: V.suave }}>Guarda la clase para poder ponerla en los cursos.</div>}
    </div>
  );
}

export function VistaPlanClases({ grados, gradoActivo, periodoActivo, materiaActiva, onIrA }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const { materiaId, nivel, periodo } = f;
  const [ejes, setEjes] = useState([]), [clases, setClases] = useState([]), [puestas, setPuestas] = useState([]);
  const [editando, setEditando] = useState(null), [aviso, setAviso] = useState(""), [error, setError] = useState("");
  const [imprimir, setImprimir] = useState(null), [soloEje, setSoloEje] = useState("");

  const cargar = async () => {
    if (!materiaId || !nivel) return;
    try {
      const [e, c] = await Promise.all([pa.fetchEjes({ materiaId, grado: nivel, periodo }), pa.fetchClases({ materiaId, grado: nivel, periodo })]);
      setEjes(e); setClases(c); setPuestas(await pa.fetchPuestas(c.map((x) => x.id))); setError("");
    } catch (er) { setError(er.message || "No se pudo cargar."); }
  };
  // Si vienes de «Plan formal» con «Editar esta clase», se abre esa clase.
  const [abrirId, setAbrirId] = useState(null);
  useEffect(() => {
    try {
      const x = JSON.parse(sessionStorage.getItem("pa_abrir_clase") || "null"); sessionStorage.removeItem("pa_abrir_clase");
      if (x && x.claseId) { setAbrirId(x.claseId); f.setMateriaId(String(x.materiaId)); f.setNivel(String(x.nivel)); f.setPeriodo(String(x.periodo)); }
    } catch (e) { /* sin sesión de navegador: se ignora */ }
  }, []);
  useEffect(() => { setEditando(null); setSoloEje(""); cargar(); }, [materiaId, nivel, periodo]);
  useEffect(() => { if (abrirId) { const c = clases.find((x) => x.id === abrirId); if (c) { setEditando({ ...c }); setAbrirId(null); } } }, [clases, abrirId]);

  const ejePor = useMemo(() => Object.fromEntries(ejes.map((e) => [e.id, e])), [ejes]);
  const puestasDe = (id) => puestas.filter((p) => p.clase_id === id);
  const visibles = clases.filter((c) => !soloEje || (soloEje === "_" ? !c.eje_id : c.eje_id === soloEje));
  const semanas = useMemo(() => { const m = new Map(); visibles.forEach((c) => { const k = c.semana ?? 0; m.set(k, [...(m.get(k) || []), c]); }); return Array.from(m.entries()).sort((a, b) => (a[0] || 99) - (b[0] || 99)); }, [visibles]);

  const nueva = () => setEditando({ periodo, materia_id: materiaId, grado: nivel, anio: f.anio, semana: Math.max(1, ...clases.map((c) => c.semana || 1)), eje_id: soloEje && soloEje !== "_" ? soloEje : null, estado_plan: "borrador" });
  const guardar = async (d) => {
    const g = await pa.guardarClase({ ...d, orden: d.id ? d.orden : clases.length });
    setAviso("Clase guardada."); await cargar();
    if (!d.id) setEditando((x) => ({ ...x, ...g })); return g;
  };
  const eliminar = async (d) => { if (!window.confirm("¿Eliminar esta clase y su programación en los cursos?")) return; try { await pa.eliminarClase(d.id); setEditando(null); setAviso("Clase eliminada."); await cargar(); } catch (e) { setError(e.message); } };
  const duplicar = async (c) => { try { await pa.guardarClase({ ...c, id: undefined, tema: `${c.tema} (copia)`.slice(0, 240), orden: clases.length }); setAviso("Clase duplicada."); await cargar(); } catch (e) { setError(e.message); } };

  const hojas = (lista) => lista.flatMap((c) => { const ps = puestasDe(c.id); return (ps.length ? ps : [null]).map((p) => ({ c, p })); });
  const cols = [
    { t: "Semana", k: "semana", w: 8 }, { t: "Período", k: "per", w: 8 }, { t: "Asignatura", k: "asig", w: 20 }, { t: "Grado", k: "grado", w: 7 }, { t: "Eje", k: "eje", w: 30 }, { t: "Tema", k: "tema", w: 32 },
    { t: "Objetivo de aprendizaje", k: "objetivo", w: 40 }, { t: "Inicio / exploración", k: "inicio", w: 40 }, { t: "Desarrollo / estructuración", k: "desarrollo", w: 44 }, { t: "Cierre / transferencia", k: "cierre", w: 40 },
    { t: "Evaluación / evidencia", k: "evaluacion", w: 34 }, { t: "Recursos", k: "recursos", w: 28 }, { t: "Tarea", k: "tarea", w: 28 }, { t: "Ajustes razonables (DUA / PIAR)", k: "ajustes", w: 36 }, { t: "Plan", k: "plan", w: 10 }, { t: "Cursos programados", k: "cursos", w: 40 },
  ];
  const excel = async () => {
    try {
      await descargarXLSX(`Plan_semanal_${f.materiaNombre(materiaId)}_${nivel}_P${periodo}`, [{ nombre: "PLAN_SEMANAL", columnas: cols, filas: clases.map((c) => ({
        ...c, per: `P${c.periodo}`, asig: f.materiaNombre(c.materia_id), eje: ejePor[c.eje_id]?.eje || "", plan: c.estado_plan === "lista" ? "Terminado" : "Borrador",
        cursos: puestasDe(c.id).map((p) => `${p.curso_id}${p.fecha ? " " + fechaCo(p.fecha) : ""} (${pa.infoEstado(p.estado).label})`).join("; "),
      })) }]);
    } catch (e) { setError(e.message || "No se pudo exportar."); }
  };

  return (
    <div>
      <BarraFiltro f={f}>
        <select className={SEL} value={soloEje} onChange={(e) => setSoloEje(e.target.value)} title="Filtrar por eje"><option value="">Todos los ejes</option>{ejes.map((e) => <option key={e.id} value={e.id}>{e.eje}</option>)}<option value="_">Sin eje</option></select>
        <button onClick={nueva} className={BTN} style={{ background: V.verde }}>+ Nueva clase</button>
        <button disabled={!clases.length} onClick={() => setImprimir(hojas(visibles))} className={BTN2} style={{ borderColor: V.borde }}>🖨️ PDF (planes formales)</button>
        <button disabled={!clases.length} onClick={excel} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel</button>
      </BarraFiltro>
      <Aviso>{f.error || error}</Aviso>
      <Aviso tipo="ok">{aviso}</Aviso>

      {ejes.length === 0 && <div className="text-xs rounded-xl p-3 mb-3 bg-amber-50 border border-amber-200 text-amber-800">Aún no hay ejes en este período. Puedes crear clases sueltas, pero lo ideal es empezar en <button className="underline font-bold" onClick={() => onIrA && onIrA("planeaciones")}>Por períodos</button>.</div>}
      {editando && !editando.id && <EditorClase inicial={editando} ejes={ejes} cursos={f.cursosDelNivel} puestas={[]} onGuardar={guardar} onCancelar={() => setEditando(null)} onCambio={cargar} onError={setError} />}

      {clases.length === 0 && !editando && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>Aún no hay clases en este período. Crea la primera con «+ Nueva clase».</div>}

      {semanas.map(([sem, lista]) => (
        <div key={sem} className="mb-4">
          <div className="text-[11px] font-bold uppercase tracking-wide mb-1.5" style={{ color: V.suave }}>{sem ? `Semana ${sem}` : "Sin semana"}</div>
          {lista.map((c) => {
            const ps = puestasDe(c.id);
            if (editando?.id === c.id) return <EditorClase key={c.id} inicial={editando} ejes={ejes} cursos={f.cursosDelNivel} puestas={ps} onGuardar={guardar} onCancelar={() => setEditando(null)} onEliminar={eliminar} onCambio={cargar} onError={setError} />;
            return (
              <div key={c.id} className="rounded-2xl bg-white p-3 mb-2 flex items-start gap-3 flex-wrap" style={CAJA}>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm" style={{ color: V.tinta }}>{c.tema}</div>
                  <div className="text-xs" style={{ color: V.suave }}>{ejePor[c.eje_id]?.eje || "Sin eje"} · {c.estado_plan === "lista" ? "Plan terminado" : "Borrador"}</div>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {ps.length === 0 && <span className="text-[11px]" style={{ color: V.ambar }}>Sin programar en cursos</span>}
                    {ps.map((p) => <span key={p.id} className="text-[11px] rounded-full px-2 py-0.5 border" style={{ borderColor: V.borde }}><b>{p.curso_id}</b>{p.fecha ? ` · ${fechaCo(p.fecha)}` : ""} · <span style={{ color: pa.infoEstado(p.estado).color }}>{pa.infoEstado(p.estado).label}</span></span>)}
                  </div>
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  <button onClick={() => setEditando({ ...c })} className={BTN2} style={{ borderColor: V.borde }}>✏️ Editar</button>
                  <button onClick={() => setImprimir(hojas([c]))} className={BTN2} style={{ borderColor: V.borde }} title="Plan de clase formal">🖨️</button>
                  <button onClick={() => duplicar(c)} className={BTN2} style={{ borderColor: V.borde }} title="Duplicar">⧉</button>
                  <button onClick={() => eliminar(c)} className={BTN2} style={{ borderColor: "#f3c7bf", color: V.rojo }} title="Eliminar clase">🗑 Eliminar</button>
                </div>
              </div>
            );
          })}
        </div>
      ))}

      {imprimir && (
        <ImpresionPortal onFin={() => setImprimir(null)}>
          {imprimir.map(({ c, p }, i) => <HojaPlanClase key={c.id + (p?.id || "")} institucion={f.institucion} docente={f.docente} asignatura={f.materiaNombre(c.materia_id)} anio={f.anio} clase={c} eje={ejePor[c.eje_id]} puesta={p} primera={i === 0} />)}
          <div className="print-footer">{f.institucion?.nombre} · {f.materiaNombre(materiaId)} · Grado {nivel} · Período {periodo} · Generado {new Date().toLocaleDateString("es-CO")}</div>
        </ImpresionPortal>
      )}
    </div>
  );
}
