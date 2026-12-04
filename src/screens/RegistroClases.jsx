// Registro de clases: después de dictar, marcas el estado, el tema desarrollado, asistentes y novedades.
// Calcula el % de avance y avisa de las clases programadas que quedaron sin registrar.
import React, { useEffect, useMemo, useState } from "react";
import * as pa from "../lib/planAcademicoApi";
import * as api from "../lib/api";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal, EncabezadoHoja } from "../components/ImpresionPortal";
import { fetchConfigAnio } from "../lib/configAnio";
import { supabase } from "../lib/supabaseClient";
import { Aviso, SEL, BTN, BTN2, V, CAJA, hoyISO, fechaCo, diaDe } from "../components/FiltroPlan";

function Fila({ p, nombreMateria, onGuardar, onEliminar, onError }) {
  const c = p.pa_clases || {};
  const [abierto, setAbierto] = useState(false), [d, setD] = useState(p), [ocupado, setOcupado] = useState(false);
  useEffect(() => setD(p), [p]);
  const info = pa.infoEstado(p.estado), vencida = p.estado === "pendiente" && p.fecha && p.fecha < hoyISO();
  const guardar = async (extra = {}) => {
    setOcupado(true);
    try { const x = { ...d, ...extra }; if (x.estado !== "pendiente" && !x.tema_desarrollado) x.tema_desarrollado = c.tema || ""; await onGuardar(p.id, x); setAbierto(false); } catch (e) { onError(e.message || "No se pudo guardar."); }
    setOcupado(false);
  };
  return (
    <div className="rounded-2xl bg-white p-3 mb-2" style={{ ...CAJA, borderColor: vencida ? "#f3c7bf" : V.borde }}>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="w-24 text-xs" style={{ color: V.suave }}>{p.fecha ? <><b style={{ color: V.tinta }}>{diaDe(p.fecha).slice(0, 3)} {fechaCo(p.fecha)}</b></> : "Sin fecha"}<br />{p.hora || ""}</div>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-sm truncate" style={{ color: V.tinta }}>{c.tema}</div>
          <div className="text-xs" style={{ color: V.suave }}>{nombreMateria(c.materia_id)} · Curso {p.curso_id} · P{c.periodo}{c.semana ? ` · S${c.semana}` : ""}</div>
        </div>
        <span className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: V.menta, color: info.color }}>{vencida ? "Sin registrar" : info.label}</span>
        {p.estado === "pendiente" && <button disabled={ocupado} onClick={() => guardar({ estado: "desarrollada" })} className={BTN2} style={{ borderColor: V.borde, color: "#236858" }}>✓ Desarrollada</button>}
        <button onClick={() => setAbierto((a) => !a)} className={BTN2} style={{ borderColor: V.borde }}>{abierto ? "Cerrar" : "✏️ Registrar / modificar"}</button>
        <button onClick={() => onEliminar(p)} className={BTN2} style={{ borderColor: "#f3c7bf", color: V.rojo }} title="Quitar esta clase del curso">🗑 Eliminar</button>
      </div>
      {abierto && (
        <div className="grid gap-3 md:grid-cols-4 mt-3">
          <label className="text-xs font-bold" style={{ color: V.verde }}>Estado<select className={SEL + " w-full mt-1"} value={d.estado} onChange={(e) => setD({ ...d, estado: e.target.value })}>{pa.ESTADOS_CLASE.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
          <label className="text-xs font-bold" style={{ color: V.verde }}>Fecha real<input type="date" className={SEL + " w-full mt-1"} value={d.fecha || ""} onChange={(e) => setD({ ...d, fecha: e.target.value })} /></label>
          <label className="text-xs font-bold" style={{ color: V.verde }}>Asistentes<input type="number" min={0} max={200} className={SEL + " w-full mt-1"} value={d.asistentes ?? ""} onChange={(e) => setD({ ...d, asistentes: e.target.value })} /></label>
          <label className="text-xs font-bold" style={{ color: V.verde }}>Ausentes<input type="number" min={0} max={200} className={SEL + " w-full mt-1"} value={d.ausentes ?? ""} onChange={(e) => setD({ ...d, ausentes: e.target.value })} /></label>
          <label className="text-xs font-bold md:col-span-4" style={{ color: V.verde }}>Tema desarrollado<input maxLength={240} className={SEL + " w-full mt-1"} placeholder={c.tema} value={d.tema_desarrollado || ""} onChange={(e) => setD({ ...d, tema_desarrollado: e.target.value })} /></label>
          <label className="text-xs font-bold md:col-span-2" style={{ color: V.verde }}>Observaciones / novedades<textarea rows={3} maxLength={4000} className={SEL + " w-full mt-1"} value={d.observaciones || ""} onChange={(e) => setD({ ...d, observaciones: e.target.value })} /></label>
          <label className="text-xs font-bold md:col-span-2" style={{ color: V.verde }}>Evidencia (enlace o ubicación)<textarea rows={3} maxLength={500} className={SEL + " w-full mt-1"} placeholder="Fotos del trabajo en grupo (carpeta Drive)" value={d.evidencia || ""} onChange={(e) => setD({ ...d, evidencia: e.target.value })} /></label>
          <div className="md:col-span-4"><button disabled={ocupado} onClick={() => guardar()} className={BTN} style={{ background: V.verde }}>{ocupado ? "Guardando…" : "Guardar registro"}</button></div>
        </div>
      )}
    </div>
  );
}

export function VistaRegistroClases({ grados = [] }) {
  const [filas, setFilas] = useState(null), [materias, setMaterias] = useState([]), [institucion, setInstitucion] = useState(null), [docente, setDocente] = useState(""), [anio, setAnio] = useState(new Date().getFullYear());
  const [curso, setCurso] = useState(""), [materia, setMateria] = useState(""), [periodo, setPeriodo] = useState(""), [estado, setEstado] = useState("");
  const [error, setError] = useState(""), [imprimir, setImprimir] = useState(false);

  const cargar = async () => { try { setFilas(await pa.fetchRegistro({})); setError(""); } catch (e) { setError(e.message || "No se pudo cargar el registro."); setFilas([]); } };
  useEffect(() => {
    cargar();
    Promise.all([api.fetchMisMaterias(), api.fetchInstitucion(), fetchConfigAnio()]).then(([m, i, c]) => { setMaterias(m); setInstitucion(i); if (c?.anio) setAnio(c.anio); }).catch(() => {});
    supabase.auth.getUser().then(async ({ data }) => { const id = data?.user?.id; if (!id) return; const { data: pr } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(pr?.nombre || ""); }).catch(() => {});
  }, []);
  const nombreMateria = (id) => materias.find((m) => String(m.id) === String(id))?.nombre || "";

  const quitar = async (p) => { if (!window.confirm("¿Eliminar esta clase programada en el curso? Se pierde su registro (la clase planeada se conserva).")) return; try { await pa.eliminarPuesta(p.id); await cargar(); } catch (e) { setError(e.message || "No se pudo eliminar."); } };
  const guardar = async (id, d) => { await pa.actualizarPuesta(id, { estado: d.estado, fecha: d.fecha, tema_desarrollado: d.tema_desarrollado, observaciones: d.observaciones, evidencia: d.evidencia, asistentes: d.asistentes, ausentes: d.ausentes }); await cargar(); };

  const lista = useMemo(() => (filas || []).filter((p) => (!curso || p.curso_id === curso) && (!materia || String(p.pa_clases?.materia_id) === materia) && (!periodo || String(p.pa_clases?.periodo) === periodo) && (!estado || p.estado === estado))
    .sort((a, b) => String(a.fecha || "9999").localeCompare(String(b.fecha || "9999"))), [filas, curso, materia, periodo, estado]);
  const total = lista.length, hechas = lista.filter(pa.cuentaHecha).length, sinRegistrar = lista.filter((p) => p.estado === "pendiente" && p.fecha && p.fecha < hoyISO()).length;
  const pct = pa.pctAvance(hechas, total);

  const cols = [{ t: "N°", k: "n", w: 5 }, { t: "Fecha", k: "fecha", w: 12 }, { t: "Asignatura", k: "asig", w: 22 }, { t: "Grupo", k: "curso_id", w: 8 }, { t: "Período", k: "per", w: 8 }, { t: "Estado", k: "est", w: 22 }, { t: "Tema desarrollado", k: "tema_desarrollado", w: 36 }, { t: "Tema planeado", k: "tema", w: 36 }, { t: "Asistentes", k: "asistentes", w: 10 }, { t: "Ausentes", k: "ausentes", w: 10 }, { t: "Observaciones / novedades", k: "observaciones", w: 40 }, { t: "Evidencia", k: "evidencia", w: 34 }];
  const aFilas = lista.map((p, i) => ({ ...p, n: i + 1, fecha: fechaCo(p.fecha), asig: nombreMateria(p.pa_clases?.materia_id), per: p.pa_clases ? `P${p.pa_clases.periodo}` : "", est: pa.infoEstado(p.estado).label, tema: p.pa_clases?.tema || "" }));
  const excel = () => descargarXLSX("Registro_de_clases", [{ nombre: "REGISTRO_CLASES", columnas: cols, filas: aFilas }]).catch((e) => setError(e.message || "No se pudo exportar."));

  const cursosOpc = Array.from(new Set([...(grados || []).map((g) => String(g.id)), ...(filas || []).map((p) => p.curso_id)])).sort();
  const periodosOpc = Array.from(new Set((filas || []).map((p) => p.pa_clases?.periodo).filter(Boolean))).sort();
  if (!filas) return <div className="text-sm" style={{ color: V.suave }}>Cargando registro…</div>;
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-4 mb-4">
        {[["Clases programadas", total, V.tinta], ["Desarrolladas", hechas, "#236858"], ["% de avance", `${pct}%`, pct >= 80 ? "#236858" : pct >= 50 ? V.ambar : V.rojo], ["Sin registrar (fecha vencida)", sinRegistrar, sinRegistrar ? V.rojo : "#236858"]].map(([t, v, c]) => (
          <div key={t} className="rounded-2xl bg-white p-3" style={CAJA}><div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: V.suave }}>{t}</div><div className="text-2xl font-bold" style={{ color: c }}>{v}</div></div>
        ))}
      </div>
      <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
        <select className={SEL} value={materia} onChange={(e) => setMateria(e.target.value)}><option value="">Todas las asignaturas</option>{materias.map((m) => <option key={m.id} value={String(m.id)}>{m.nombre}</option>)}</select>
        <select className={SEL} value={curso} onChange={(e) => setCurso(e.target.value)}><option value="">Todos los cursos</option>{cursosOpc.map((c) => <option key={c} value={c}>Curso {c}</option>)}</select>
        <select className={SEL} value={periodo} onChange={(e) => setPeriodo(e.target.value)}><option value="">Todos los períodos</option>{periodosOpc.map((p) => <option key={p} value={String(p)}>Período {p}</option>)}</select>
        <select className={SEL} value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos los estados</option>{pa.ESTADOS_CLASE.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        <div className="flex gap-2 ml-auto"><button disabled={!total} onClick={() => setImprimir(true)} className={BTN2} style={{ borderColor: V.borde }}>🖨️ PDF</button><button disabled={!total} onClick={excel} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel</button></div>
      </div>
      <Aviso>{error}</Aviso>
      {total === 0 && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>No hay clases programadas con este filtro. Programa tus clases en «Semanal» (botón «Poner esta clase en los cursos»).</div>}
      {lista.map((p) => <Fila key={p.id} p={p} nombreMateria={nombreMateria} onGuardar={guardar} onEliminar={quitar} onError={setError} />)}

      {imprimir && (
        <ImpresionPortal onFin={() => setImprimir(false)}>
          <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" }}>
            <EncabezadoHoja institucion={institucion} titulo={`REGISTRO DE CLASES · AÑO LECTIVO ${anio}`} subtitulo={`${materia ? nombreMateria(materia) : "Todas las asignaturas"} · ${curso ? "Curso " + curso : "Todos los cursos"} · Avance ${pct}% (${hechas} de ${total})`} />
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5 }}>
              <thead><tr style={{ background: "#e8f1ed" }}>{["N°", "Fecha", "Asignatura", "Grupo", "Estado", "Tema desarrollado", "Asist.", "Ause.", "Observaciones"].map((t) => <th key={t} style={{ border: "1px solid #b9cbc3", padding: "3px 5px", textAlign: "left" }}>{t}</th>)}</tr></thead>
              <tbody>{aFilas.map((r) => <tr key={r.id}>{[r.n, r.fecha, r.asig, r.curso_id, r.est, r.tema_desarrollado || r.tema, r.asistentes ?? "", r.ausentes ?? "", r.observaciones || ""].map((v, i) => <td key={i} style={{ border: "1px solid #b9cbc3", padding: "3px 5px", verticalAlign: "top" }}>{v}</td>)}</tr>)}</tbody>
            </table>
            <div style={{ display: "flex", gap: 40, marginTop: 36, fontSize: 11 }}><div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>{docente || "Docente"}</div><div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>Coordinación académica</div></div>
            <div className="print-footer">{institucion?.nombre} · Registro de clases · Generado {new Date().toLocaleDateString("es-CO")}</div>
          </div>
        </ImpresionPortal>
      )}
    </div>
  );
}
