// Plan de clase formal: eliges asignatura, grado, período, unidad y clase (o toda la unidad) y obtienes una hoja
// lista para imprimir o guardar como PDF (objetivo, estándares/DBA, momentos, ajustes DUA, recursos, evaluación, firmas).
// Solo lee tus propias planeaciones (RLS); no modifica nada.
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { nivelYCurso } from "../lib/gamification";
import { periodosDe } from "../lib/calificaciones";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const SEL = "text-sm rounded-lg px-3 py-2 border border-slate-300 bg-white outline-none";

// Los momentos se guardan como HTML del editor: se limpia antes de pintarlos (sin scripts ni eventos).
const limpio = (h) => String(h || "")
  .replace(/<\s*(script|style|iframe|object|embed)[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
  .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
  .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "");
const fechaCo = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };

function Seccion({ titulo, children }) {
  if (!children) return null;
  return (
    <div className="print-avoid-break" style={{ marginBottom: 10 }}>
      <div style={{ fontWeight: 700, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, borderBottom: "1px solid #236858", paddingBottom: 2, marginBottom: 4 }}>{titulo}</div>
      <div style={{ fontSize: 12, lineHeight: 1.45 }}>{children}</div>
    </div>
  );
}
const Html = ({ h }) => (h ? <div dangerouslySetInnerHTML={{ __html: limpio(h) }} /> : null);
const Texto = ({ t }) => (t ? <div style={{ whiteSpace: "pre-line" }}>{t}</div> : null);

function HojaClase({ ctx, clase, extra, primera }) {
  const { institucion, docente, materiaNombre, nivel, periodo, unidad, dba, competencias, tareas } = ctx;
  const fechas = (extra.dictados || []).map((d) => fechaCo(d.fecha)).filter(Boolean).join(", ");
  const est = [...dba, ...competencias].map((e) => `${e.codigo ? e.codigo + " — " : ""}${e.descripcion}`).join("\n");
  return (
    <div style={{ pageBreakBefore: primera ? "auto" : "always", fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" }}>
      <div className="print-avoid-break" style={{ textAlign: "center", marginBottom: 12, borderBottom: "2px solid #236858", paddingBottom: 8 }}>
        {institucion?.logo_url && <img src={institucion.logo_url} alt="Logo" style={{ maxHeight: 54, margin: "0 auto 6px", display: "block" }} />}
        <div style={{ fontSize: 16, fontWeight: 700 }}>{institucion?.nombre}</div>
        <div style={{ fontSize: 13, fontStyle: "italic", marginTop: 4 }}>Plan de clase</div>
      </div>
      <table style={{ width: "100%", fontSize: 11.5, marginBottom: 10, borderCollapse: "collapse" }}>
        <tbody>
          <tr><td style={{ fontWeight: 700, width: 90 }}>Docente:</td><td>{docente}</td><td style={{ fontWeight: 700, width: 80 }}>Asignatura:</td><td>{materiaNombre}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Grado:</td><td>{nivel}</td><td style={{ fontWeight: 700 }}>Período:</td><td>{periodo}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Unidad:</td><td colSpan={3}>{unidad.titulo}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Clase:</td><td>{clase.titulo}</td><td style={{ fontWeight: 700 }}>Duración:</td><td>{clase.duracion_minutos ? `${clase.duracion_minutos} min` : "—"}</td></tr>
          <tr><td style={{ fontWeight: 700 }}>Fecha(s):</td><td colSpan={3}>{fechas || "Por programar"}</td></tr>
        </tbody>
      </table>
      <Seccion titulo="Propósito / objetivo">{unidad.objetivo ? <Texto t={unidad.objetivo} /> : null}</Seccion>
      <Seccion titulo="DBA y competencias">{est ? <Texto t={est} /> : (unidad.dba ? <Texto t={unidad.dba} /> : null)}</Seccion>
      <Seccion titulo="Indicador de desempeño">{clase.indicador_desempeno ? <Texto t={clase.indicador_desempeno} /> : null}</Seccion>
      <Seccion titulo="Momento de inicio (apertura)">{clase.momento_inicio ? <Html h={clase.momento_inicio} /> : null}</Seccion>
      <Seccion titulo="Momento de desarrollo">{clase.momento_desarrollo ? <Html h={clase.momento_desarrollo} /> : null}</Seccion>
      <Seccion titulo="Momento de cierre">{clase.momento_cierre ? <Html h={clase.momento_cierre} /> : null}</Seccion>
      <Seccion titulo="Ajustes razonables · DUA / PIAR">{clase.ajustes_curriculares ? <Html h={clase.ajustes_curriculares} /> : null}</Seccion>
      <Seccion titulo="Recursos">{(extra.recursos || []).length ? <ul style={{ margin: 0, paddingLeft: 16 }}>{extra.recursos.map((r) => <li key={r.id}>{r.titulo || r.url}</li>)}</ul> : null}</Seccion>
      <Seccion titulo="Evaluación">
        {(unidad.orientaciones_evaluacion || tareas.length) ? (
          <>
            <Texto t={unidad.orientaciones_evaluacion} />
            {tareas.length > 0 && <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>{tareas.map((t) => <li key={t.id}>{t.titulo}{t.fecha_entrega ? ` — entrega ${fechaCo(t.fecha_entrega)}` : ""}</li>)}</ul>}
          </>
        ) : null}
      </Seccion>
      <Seccion titulo="Observaciones del registro">{(extra.dictados || []).some((d) => d.observacion) ? <ul style={{ margin: 0, paddingLeft: 16 }}>{extra.dictados.filter((d) => d.observacion).map((d) => <li key={d.id}>{fechaCo(d.fecha)}: {d.observacion}</li>)}</ul> : null}</Seccion>
      <div style={{ display: "flex", gap: 40, marginTop: 38, fontSize: 11 }}>
        <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>Docente</div>
        <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>Coordinación académica</div>
      </div>
      <div className="print-footer">{institucion?.nombre} · {materiaNombre} · Grado {nivel} · Período {periodo} · Generado {new Date().toLocaleDateString("es-CO")}</div>
    </div>
  );
}

export function VistaPlanFormal({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const niveles = useMemo(() => Array.from(new Set(grados.map((g) => nivelYCurso(g.id).nivel))), [grados]);
  const [materias, setMaterias] = useState([]), [materiaId, setMateriaId] = useState(materiaActiva || "");
  const [nivel, setNivel] = useState(gradoActivo ? nivelYCurso(gradoActivo).nivel : niveles[0] || "");
  const [periodo, setPeriodo] = useState(periodoActivo || "1"), [nPer, setNPer] = useState(4);
  const [unidades, setUnidades] = useState([]), [unidadId, setUnidadId] = useState("");
  const [datosUnidad, setDatosUnidad] = useState(null), [claseSel, setClaseSel] = useState("todas");
  const [ctxBase, setCtxBase] = useState({ institucion: null, docente: "" });
  const [error, setError] = useState(""), [imprimiendo, setImprimiendo] = useState(false), [cargando, setCargando] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [ms, inst, u] = await Promise.all([api.fetchMisMaterias(), api.fetchInstitucion(), supabase.auth.getUser()]);
        setMaterias(ms); setMateriaId((p) => (p && ms.some((m) => m.id === p) ? p : ms[0]?.id || ""));
        let nombre = "";
        const uid = u?.data?.user?.id;
        if (uid) { const { data } = await supabase.from("profesores").select("nombre").eq("id", uid).maybeSingle(); nombre = data?.nombre || ""; }
        setCtxBase({ institucion: inst, docente: nombre });
      } catch (e) { setError(e.message || "No se pudo cargar."); }
    })();
  }, []);
  useEffect(() => { if (!nivel && niveles[0]) setNivel(niveles[0]); }, [niveles]);
  useEffect(() => {
    if (!materiaId) return;
    api.fetchNotasConfig(materiaId).then((c) => { setNPer(periodosDe(c).length); if (c?.periodo_actual && !periodoActivo) setPeriodo(String(c.periodo_actual)); }).catch(() => {});
  }, [materiaId]);
  useEffect(() => {
    if (!materiaId || !nivel) return;
    api.fetchUnidades(materiaId, nivel, String(periodo)).then((u) => { setUnidades(u); setUnidadId(u[0]?.id || ""); }).catch((e) => setError(e.message));
  }, [materiaId, nivel, periodo]);

  const unidad = unidades.find((u) => u.id === unidadId);
  useEffect(() => {
    setDatosUnidad(null); setClaseSel("todas");
    if (!unidad) return;
    setCargando(true);
    (async () => {
      try {
        const [clases, tareas, est] = await Promise.all([api.fetchClases(unidad.id), api.fetchTareas(unidad.id), api.fetchEstandaresDePlaneacion(unidad.id)]);
        const extras = {};
        await Promise.all(clases.map(async (c) => {
          const [dictados, recursos] = await Promise.all([api.fetchDictados(c.id).catch(() => []), api.fetchRecursos(c.id).catch(() => [])]);
          extras[c.id] = { dictados, recursos };
        }));
        setDatosUnidad({ clases, tareas, extras, dba: est.filter((e) => e?.tipo === "dba"), competencias: est.filter((e) => e?.tipo === "competencia") });
      } catch (e) { setError(e.message || "No se pudo cargar la unidad."); }
      setCargando(false);
    })();
  }, [unidadId, unidades]);

  const materiaNombre = materias.find((m) => m.id === materiaId)?.nombre || "";
  const clasesMostrar = datosUnidad ? (claseSel === "todas" ? datosUnidad.clases : datosUnidad.clases.filter((c) => c.id === claseSel)) : [];
  const ctx = unidad && datosUnidad ? { ...ctxBase, materiaNombre, nivel, periodo, unidad, dba: datosUnidad.dba, competencias: datosUnidad.competencias, tareas: datosUnidad.tareas } : null;
  const hojas = ctx ? clasesMostrar.map((c, i) => <HojaClase key={c.id} ctx={ctx} clase={c} extra={datosUnidad.extras[c.id] || {}} primera={i === 0} />) : [];

  useEffect(() => {
    if (!imprimiendo) return;
    const id = setTimeout(() => window.print(), 200);
    const fin = () => setImprimiendo(false);
    window.addEventListener("afterprint", fin);
    return () => { clearTimeout(id); window.removeEventListener("afterprint", fin); };
  }, [imprimiendo]);

  return (
    <div>
      {error && <div className="text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-xl p-2.5 mb-3">{error}</div>}
      <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Asignatura<br /><select className={SEL} value={materiaId} onChange={(e) => setMateriaId(e.target.value)}>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Grado<br /><select className={SEL} value={nivel} onChange={(e) => setNivel(e.target.value)}>{niveles.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Período<br /><select className={SEL} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>{Array.from({ length: nPer }, (_, i) => String(i + 1)).map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
        <label className="text-xs font-semibold min-w-[200px]" style={{ color: V.suave }}>Unidad<br /><select className={SEL + " w-full"} value={unidadId} onChange={(e) => setUnidadId(e.target.value)}>{unidades.length === 0 && <option value="">Sin unidades</option>}{unidades.map((u) => <option key={u.id} value={u.id}>{u.titulo}</option>)}</select></label>
        <label className="text-xs font-semibold min-w-[200px]" style={{ color: V.suave }}>Clase<br /><select className={SEL + " w-full"} value={claseSel} onChange={(e) => setClaseSel(e.target.value)}><option value="todas">Todas las clases de la unidad</option>{(datosUnidad?.clases || []).map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}</select></label>
        <button disabled={!hojas.length} onClick={() => setImprimiendo(true)} className="text-sm font-bold px-4 py-2 rounded-full text-white disabled:opacity-40" style={{ background: V.verde }}>🖨️ Imprimir / guardar PDF</button>
      </div>

      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando…</div>}
      {!cargando && unidad && datosUnidad && datosUnidad.clases.length === 0 && <div className="text-sm" style={{ color: V.suave }}>Esta unidad aún no tiene clases. Agrégalas en «Por períodos».</div>}
      {!cargando && !unidad && <div className="text-sm" style={{ color: V.suave }}>No hay unidades para esta asignatura, grado y período. Créalas en «Por períodos».</div>}
      {hojas.length > 0 && <div className="rounded-2xl bg-white p-6 max-w-[210mm] mx-auto" style={CAJA}>{hojas}</div>}
      {imprimiendo && hojas.length > 0 && createPortal(<div className="print-only" style={{ maxWidth: "180mm", margin: "0 auto" }}>{hojas}</div>, document.body)}
    </div>
  );
}
