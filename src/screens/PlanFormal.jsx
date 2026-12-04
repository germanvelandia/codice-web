// Plan formal: el plan de clase listo para imprimir o guardar como PDF, y para exportar a Excel.
// Eliges la clase (y, si ya la programaste, el curso y la fecha); el formato se llena solo.
import React, { useEffect, useMemo, useState } from "react";
import * as pa from "../lib/planAcademicoApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaPlanClase, filasPlanClase } from "../components/HojaPlanClase";
import { BarraFiltro, Aviso, useFiltroPlan, V, CAJA, SEL, BTN, BTN2, fechaCo } from "../components/FiltroPlan";

export function VistaPlanFormal({ grados, gradoActivo, periodoActivo, materiaActiva, onIrA }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const { materiaId, nivel, periodo } = f;
  const [ejes, setEjes] = useState([]), [clases, setClases] = useState([]), [puestas, setPuestas] = useState([]);
  const [claseId, setClaseId] = useState(""), [puestaId, setPuestaId] = useState(""), [error, setError] = useState(""), [imprimir, setImprimir] = useState(null);

  useEffect(() => {
    if (!materiaId || !nivel) return;
    (async () => {
      try {
        const [e, c] = await Promise.all([pa.fetchEjes({ materiaId, grado: nivel, periodo }), pa.fetchClases({ materiaId, grado: nivel, periodo })]);
        setEjes(e); setClases(c); setPuestas(await pa.fetchPuestas(c.map((x) => x.id))); setClaseId(c[0]?.id || ""); setPuestaId(""); setError("");
      } catch (er) { setError(er.message || "No se pudo cargar."); }
    })();
  }, [materiaId, nivel, periodo]);
  useEffect(() => { setPuestaId(""); }, [claseId]);

  const ejePor = useMemo(() => Object.fromEntries(ejes.map((e) => [e.id, e])), [ejes]);
  const clase = clases.find((c) => c.id === claseId);
  const psClase = puestas.filter((p) => p.clase_id === claseId);
  const puesta = psClase.find((p) => p.id === puestaId) || null;
  const datos = (c, p) => ({ institucion: f.institucion, docente: f.docente, asignatura: f.materiaNombre(c.materia_id), anio: f.anio, clase: c, eje: ejePor[c.eje_id], puesta: p });

  const editarClase = () => {
    try { sessionStorage.setItem("pa_abrir_clase", JSON.stringify({ claseId: clase.id, materiaId, nivel, periodo })); } catch (e) { /* sin sesión de navegador */ }
    onIrA && onIrA("tablerosemanal");
  };
  const eliminarClase = async () => {
    if (!window.confirm(`¿Eliminar la clase «${clase.tema}» y su programación en los cursos?`)) return;
    try {
      await pa.eliminarClase(clase.id);
      const c = clases.filter((x) => x.id !== clase.id); setClases(c); setPuestas((p) => p.filter((x) => x.clase_id !== clase.id)); setClaseId(c[0]?.id || "");
    } catch (e) { setError(e.message || "No se pudo eliminar."); }
  };
  const todasLasHojas = () => clases.flatMap((c) => { const ps = puestas.filter((p) => p.clase_id === c.id); return (ps.length ? ps : [null]).map((p) => ({ c, p })); });
  const excel = async (lista) => {
    try {
      const filas = []; lista.forEach(({ c, p }, i) => { if (i) filas.push({ campo: "", valor: "" }); filasPlanClase({ clase: c, eje: ejePor[c.eje_id], puesta: p, docente: f.docente, asignatura: f.materiaNombre(c.materia_id) }).forEach(([campo, valor]) => filas.push({ campo, valor })); });
      await descargarXLSX(`Plan_de_clase_${f.materiaNombre(materiaId)}_${nivel}_P${periodo}`, [{ nombre: "PLAN_CLASE", columnas: [{ t: "Campo", k: "campo", w: 30 }, { t: "Contenido", k: "valor", w: 110 }], filas }]);
    } catch (e) { setError(e.message || "No se pudo exportar."); }
  };

  return (
    <div>
      <BarraFiltro f={f} />
      <Aviso>{f.error || error}</Aviso>
      {clases.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>No hay clases en este período. Créalas en <button className="underline font-bold" onClick={() => onIrA && onIrA("tablerosemanal")}>Semanal</button>.</div>
      ) : (
        <>
          <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
            <label className="text-xs font-semibold flex-1 min-w-[220px]" style={{ color: V.suave }}>Clase a generar<br />
              <select className={SEL + " w-full"} value={claseId} onChange={(e) => setClaseId(e.target.value)}>
                {clases.map((c) => <option key={c.id} value={c.id}>{c.semana ? `S${c.semana} · ` : ""}{c.tema}</option>)}
              </select></label>
            <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso y fecha<br />
              <select className={SEL} value={puestaId} onChange={(e) => setPuestaId(e.target.value)}>
                <option value="">Sin curso (plan general)</option>
                {psClase.map((p) => <option key={p.id} value={p.id}>{p.curso_id}{p.fecha ? ` · ${fechaCo(p.fecha)}` : ""}</option>)}
              </select></label>
            <button disabled={!clase} onClick={editarClase} className={BTN2} style={{ borderColor: V.borde }}>✏️ Editar esta clase</button>
            <button disabled={!clase} onClick={eliminarClase} className={BTN2} style={{ borderColor: "#f3c7bf", color: V.rojo }}>🗑 Eliminar esta clase</button>
            <button disabled={!clase} onClick={() => setImprimir([{ c: clase, p: puesta }])} className={BTN} style={{ background: V.verde }}>🖨️ PDF</button>
            <button disabled={!clase} onClick={() => excel([{ c: clase, p: puesta }])} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel</button>
            <button onClick={() => setImprimir(todasLasHojas())} className={BTN2} style={{ borderColor: V.borde }}>🖨️ Todas del período</button>
            <button onClick={() => excel(todasLasHojas())} className={BTN2} style={{ borderColor: V.borde }}>📊 Todas (Excel)</button>
          </div>
          {clase && <div className="rounded-2xl bg-white p-6 max-w-[210mm] mx-auto" style={CAJA}><HojaPlanClase {...datos(clase, puesta)} primera /></div>}
        </>
      )}
      {imprimir && (
        <ImpresionPortal onFin={() => setImprimir(null)}>
          {imprimir.map(({ c, p }, i) => <HojaPlanClase key={c.id + (p?.id || "")} {...datos(c, p)} primera={i === 0} />)}
          <div className="print-footer">{f.institucion?.nombre} · {f.materiaNombre(materiaId)} · Grado {nivel} · Período {periodo} · Generado {new Date().toLocaleDateString("es-CO")}</div>
        </ImpresionPortal>
      )}
    </div>
  );
}
