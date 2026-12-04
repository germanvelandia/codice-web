// Ficha y reporte individual del estudiante: datos, acudiente, notas por período, asistencia, observador y compromisos.
// Lista para imprimir (PDF) por estudiante o por curso completo, y para exportar a Excel.
import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { fetchFichaEstudiante, guardarObservacionesFicha } from "../lib/fichaEstudianteApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaFichaEstudiante, nota } from "../components/HojaFichaEstudiante";
import { Aviso, SEL, BTN, BTN2, V, CAJA } from "../components/FiltroPlan";

export function VistaFichaEstudiante({ grados = [], gradoActivo }) {
  const [gradoId, setGradoId] = useState(gradoActivo || grados[0]?.id || ""), [estudiantes, setEstudiantes] = useState([]), [q, setQ] = useState("");
  const [estId, setEstId] = useState(""), [ficha, setFicha] = useState(null), [cargando, setCargando] = useState(false);
  const [acuClave, setAcuClave] = useState(""), [obs, setObs] = useState(""), [institucion, setInstitucion] = useState(null), [docente, setDocente] = useState("");
  const [error, setError] = useState(""), [aviso, setAviso] = useState(""), [imprimir, setImprimir] = useState(null), [progreso, setProgreso] = useState("");

  useEffect(() => {
    api.fetchInstitucion().then(setInstitucion).catch(() => {});
    supabase.auth.getUser().then(async ({ data }) => { const id = data?.user?.id; if (!id) return; const { data: p } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(p?.nombre || ""); }).catch(() => {});
    try { const x = JSON.parse(sessionStorage.getItem("ficha_estudiante") || "null"); sessionStorage.removeItem("ficha_estudiante"); if (x?.id) { setGradoId(x.gradoId); setEstId(String(x.id)); } } catch (e) { /* sin sesión de navegador */ }
  }, []);
  useEffect(() => {
    if (!gradoId) return;
    api.fetchEstudiantesPorGrado(gradoId).then((d) => { setEstudiantes(d); setEstId((p) => (p && d.some((s) => String(s.id) === p) ? p : "")); }).catch((e) => setError(e.message));
  }, [gradoId]);

  useEffect(() => {
    if (!estId) { setFicha(null); return; }
    let vivo = true; setCargando(true); setError(""); setAviso("");
    fetchFichaEstudiante(Number(estId)).then((f) => { if (!vivo) return; setFicha(f); setObs(f.observaciones || ""); setAcuClave(f.acudientes[0]?.clave || ""); }).catch((e) => { if (vivo) { setFicha(null); setError(e.message || "No se pudo cargar la ficha."); } }).finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [estId]);

  const visibles = useMemo(() => estudiantes.filter((s) => s.nombre.toLowerCase().includes(q.toLowerCase())), [estudiantes, q]);
  const acudiente = ficha?.acudientes.find((a) => a.clave === acuClave) || ficha?.acudientes[0] || null;

  const guardarObs = async () => { try { await guardarObservacionesFicha(Number(estId), ficha.anio, obs); setAviso("Observaciones guardadas."); } catch (e) { setError(/ficha_observaciones|does not exist/i.test(e.message || "") ? "Falta ejecutar el SQL 174 en Supabase para guardar las observaciones." : e.message || "No se pudo guardar."); } };

  const imprimirCurso = async () => {
    if (!estudiantes.length) return;
    setError(""); const fichas = [];
    try {
      for (let i = 0; i < estudiantes.length; i += 3) {
        setProgreso(`Preparando fichas ${Math.min(i + 3, estudiantes.length)} de ${estudiantes.length}…`);
        fichas.push(...await Promise.all(estudiantes.slice(i, i + 3).map((s) => fetchFichaEstudiante(s.id))));
      }
      setImprimir(fichas.map((f) => ({ f, a: f.acudientes[0] || null, o: f.observaciones })));
    } catch (e) { setError(e.message || "No se pudieron preparar las fichas."); }
    setProgreso("");
  };

  const excel = async () => {
    if (!ficha) return;
    const e = ficha.estudiante, a = acudiente;
    const per = Array.from({ length: ficha.nPer }, (_, i) => ({ t: `P${i + 1}`, k: `p${i + 1}`, w: 8 }));
    try {
      await descargarXLSX(`Ficha_${e.nombre}`, [
        { nombre: "FICHA", columnas: [{ t: "Campo", k: "c", w: 28 }, { t: "Dato", k: "d", w: 60 }], filas: [["ID", e.id], ["Nombre", e.nombre], ["Documento", [e.tipo_documento, e.documento].filter(Boolean).join(" ")], ["Grupo", e.grado_id], ["Fecha de nacimiento", e.fecha_nacimiento || ""], ["PIAR", e.piar ? "Sí" : "No"], ["Ajustes razonables", e.ajustes_inclusion || ""], ["Acudiente", a?.nombre || ""], ["Parentesco", a?.parentesco || ""], ["Teléfono", a?.telefono || ""], ["Correo", a?.correo || ""], ["Observaciones del docente", obs]].map(([c, d]) => ({ c, d })) },
        { nombre: "NOTAS", columnas: [{ t: "Asignatura", k: "n", w: 26 }, ...per, { t: "Definitiva anual", k: "def", w: 14 }, { t: "Desempeño", k: "des", w: 14 }, { t: "Fallas", k: "f", w: 8 }], filas: [...ficha.materias.map((m) => ({ n: m.nombre, ...Object.fromEntries(per.map((p, i) => [p.k, nota(m.periodos[i + 1])])), def: nota(m.definitiva), des: m.desempeno, f: m.fallas })), { n: "Promedio general", ...Object.fromEntries(per.map((p, i) => [p.k, nota(ficha.promPer[i])])), def: nota(ficha.promedio), des: "", f: ficha.materias.reduce((t, m) => t + m.fallas, 0) }] },
        { nombre: "ASISTENCIA", columnas: ["Sesiones", "Presente", "Ausente", "Tarde", "Excusa", "% asistencia", "Estado"].map((t, i) => ({ t, k: "k" + i, w: 16 })), filas: [Object.fromEntries([ficha.asistencia.sesiones, ficha.asistencia.presente, ficha.asistencia.ausente, ficha.asistencia.tarde, ficha.asistencia.excusa, ficha.asistencia.pctAsistencia ?? "", ficha.asistencia.estado].map((v, i) => ["k" + i, v]))] },
        { nombre: "OBSERVADOR", columnas: [{ t: "Fecha", k: "fecha", w: 12 }, { t: "Tipo", k: "tipo", w: 20 }, { t: "Asignatura", k: "asignatura", w: 18 }, { t: "Descripción", k: "descripcion", w: 60 }, { t: "Acción", k: "accion", w: 26 }, { t: "Estado", k: "estado", w: 14 }], filas: ficha.seguimiento },
        { nombre: "COMPROMISOS", columnas: [{ t: "Fecha", k: "fecha", w: 12 }, { t: "Motivo", k: "motivo", w: 40 }, { t: "Compromiso acudiente", k: "acudiente", w: 44 }, { t: "Compromiso estudiante", k: "estudiante", w: 44 }, { t: "Seguimiento", k: "seguimiento", w: 14 }, { t: "Estado", k: "estado", w: 22 }], filas: ficha.compromisos },
      ]);
    } catch (er) { setError(er.message || "No se pudo exportar."); }
  };

  return (
    <div>
      <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={gradoId} onChange={(e) => { setGradoId(e.target.value); setEstId(""); }}>{grados.map((g) => <option key={g.id} value={g.id}>Curso {g.id}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Buscar<br /><input className={SEL} placeholder="Nombre…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <label className="text-xs font-semibold flex-1 min-w-[220px]" style={{ color: V.suave }}>Estudiante<br /><select className={SEL + " w-full"} value={estId} onChange={(e) => setEstId(e.target.value)}><option value="">Elegir estudiante…</option>{visibles.map((s) => <option key={s.id} value={String(s.id)}>{s.nombre}</option>)}</select></label>
        {ficha && ficha.acudientes.length > 1 && <label className="text-xs font-semibold" style={{ color: V.suave }}>Acudiente en el informe<br /><select className={SEL} value={acuClave} onChange={(e) => setAcuClave(e.target.value)}>{ficha.acudientes.map((a) => <option key={a.clave} value={a.clave}>{a.parentesco}: {a.nombre}</option>)}</select></label>}
        <div className="flex gap-2 flex-wrap ml-auto">
          <button disabled={!ficha} onClick={() => setImprimir([{ f: ficha, a: acudiente, o: obs }])} className={BTN} style={{ background: V.verde }}>🖨️ PDF</button>
          <button disabled={!ficha} onClick={excel} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel</button>
          <button disabled={!estudiantes.length || !!progreso} onClick={imprimirCurso} className={BTN2} style={{ borderColor: V.borde }}>🖨️ Todo el curso</button>
        </div>
      </div>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      {progreso && <div className="text-xs mb-3" style={{ color: V.suave }}>{progreso}</div>}
      {!estId && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>Elige un estudiante para ver su ficha y reporte individual.</div>}
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando ficha…</div>}
      {ficha && !cargando && (
        <>
          <div className="rounded-2xl bg-white p-6 max-w-[210mm] mx-auto mb-4" style={CAJA}><HojaFichaEstudiante institucion={institucion} docente={docente} ficha={ficha} acudiente={acudiente} observaciones={obs} primera /></div>
          <div className="rounded-2xl bg-white p-4 max-w-[210mm] mx-auto" style={CAJA}>
            <label className="block text-xs font-bold mb-1" style={{ color: V.verde }}>Observaciones del docente para el informe</label>
            <textarea rows={5} maxLength={4000} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Fortalezas, aspectos por mejorar y recomendaciones para el acudiente…" className={SEL + " w-full leading-snug"} />
            <button onClick={guardarObs} className={BTN + " mt-2"} style={{ background: V.verde }}>Guardar observaciones</button>
          </div>
        </>
      )}
      {imprimir && (
        <ImpresionPortal onFin={() => setImprimir(null)}>
          {imprimir.map(({ f, a, o }, i) => <HojaFichaEstudiante key={f.estudiante.id} institucion={institucion} docente={docente} ficha={f} acudiente={a} observaciones={o} primera={i === 0} />)}
          <div className="print-footer">{institucion?.nombre} · Ficha y reporte individual · Generado {new Date().toLocaleDateString("es-CO")}</div>
        </ImpresionPortal>
      )}
    </div>
  );
}
