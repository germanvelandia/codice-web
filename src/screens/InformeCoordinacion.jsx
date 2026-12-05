// Informe para coordinación: por período, asignatura y grupo. Resumen, estudiantes en riesgo y detalle. PDF y Excel.
import React, { useEffect, useState } from "react";
import { fetchConfigAnio, CONFIG_BASE } from "../lib/configAnio";
import { fetchInformeCoordinacion, CONV_RIESGO } from "../lib/informesApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaInformeCoordinacion } from "../components/HojaInformes";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

const n1 = (v) => (v == null ? "—" : Number(v).toFixed(1));

export function VistaInformeCoordinacion({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [config, setConfig] = useState(CONFIG_BASE), [cursoId, setCursoId] = useState(""), [datos, setDatos] = useState(null), [cargando, setCargando] = useState(false), [error, setError] = useState(""), [imprimir, setImprimir] = useState(false), [solo, setSolo] = useState(false);
  useEffect(() => { fetchConfigAnio().then((c) => setConfig({ ...CONFIG_BASE, ...c })).catch(() => {}); }, []);
  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  useEffect(() => {
    if (!f.materiaId || !cursoId) { setDatos(null); return; }
    let vivo = true; setCargando(true); setError("");
    fetchInformeCoordinacion({ materiaId: f.materiaId, cursoId, periodo: f.periodo, config })
      .then((d) => vivo && setDatos(d)).catch((e) => vivo && (setDatos(null), setError(e.message || "No se pudo preparar el informe.")))
      .finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [f.materiaId, cursoId, f.periodo, config]);

  const cursoTxt = (() => { const g = grados.find((x) => String(x.id) === String(cursoId)); return g?.nombre || g?.id || cursoId; })();
  const asignatura = f.materiaNombre(f.materiaId);
  const exportar = () => {
    const base = (x) => ({ nombre: x.nombre, def: n1(x.def), des: x.banda.label, est: x.aprobado == null ? "—" : x.aprobado ? "Aprueba" : "No aprueba", asis: x.pctAsistencia == null ? "" : x.pctAsistencia, fallas: x.fallas, acad: x.acad, conv: x.conv, motivo: x.motivos.join("; ") });
    const cols = [{ t: "Estudiante", k: "nombre", w: 36 }, { t: "Definitiva", k: "def", w: 10 }, { t: "Desempeño", k: "des", w: 12 }, { t: "Estado", k: "est", w: 12 }, { t: "% asistencia", k: "asis", w: 12 }, { t: "Fallas", k: "fallas", w: 8 }, { t: "Anot. académicas", k: "acad", w: 16 }, { t: "Anot. convivenciales", k: "conv", w: 18 }, { t: "Motivo de riesgo", k: "motivo", w: 44 }];
    descargarXLSX(`Informe_coordinacion_${asignatura}_${cursoTxt}_P${f.periodo}`, [{ nombre: "Detalle", columnas: cols, filas: datos.filas.map(base) }, { nombre: "En riesgo", columnas: cols, filas: datos.filas.filter((x) => x.riesgo).map(base) }]);
  };
  const r = datos?.resumen, lista = datos ? datos.filas.filter((x) => !solo || x.riesgo) : [];

  return (
    <div>
      <BarraFiltro f={f}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Grupo<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <button className={BTN2} disabled={!datos} onClick={exportar}>⬇️ Excel</button>
        <button className={BTN} style={{ background: V.verde }} disabled={!datos} onClick={() => setImprimir(true)}>🖨️ PDF</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Preparando el informe…</div>}
      {datos && !cargando && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-4">
            {[["Estudiantes", r.total, V.tinta], ["Promedio", n1(r.promedio), V.tinta], ["Aprueban", r.aprueban, V.verde], ["No aprueban", r.noAprueban, V.rojo], ["Asistencia prom.", r.asistenciaProm == null ? "—" : r.asistenciaProm + "%", V.tinta], ["En riesgo", r.enRiesgo, V.rojo]].map(([t, v, c]) => (
              <div key={t} className="rounded-2xl bg-white p-3 text-center" style={CAJA}><div className="text-2xl font-bold" style={{ color: c }}>{v}</div><div className="text-[11px] font-semibold" style={{ color: V.suave }}>{t}</div></div>
            ))}
          </div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold flex items-center gap-2" style={{ color: V.suave }}><input type="checkbox" checked={solo} onChange={(e) => setSolo(e.target.checked)} /> Mostrar solo estudiantes en riesgo</label>
            <span className="text-[11px]" style={{ color: V.suave }}>Riesgo: desempeño Bajo, supera el límite de fallas ({config.limite_fallas_pct}%), asistencia en alerta o {CONV_RIESGO}+ anotaciones convivenciales.</span>
          </div>
          <div className="rounded-2xl bg-white p-3 overflow-x-auto" style={CAJA}>
            <table className="w-full text-sm">
              <thead><tr className="text-xs" style={{ color: V.suave }}><th className="text-left py-1 pr-2">Nº</th><th className="text-left sticky left-0 bg-white">Estudiante</th>{["Def.", "Desempeño", "% asist.", "Fallas", "Acad.", "Conv."].map((t) => <th key={t} className="px-2">{t}</th>)}<th className="text-left">Motivo</th></tr></thead>
              <tbody>
                {lista.map((x, i) => (
                  <tr key={x.id} className="border-t" style={{ borderColor: V.borde, background: x.riesgo ? "#fff7f5" : "transparent" }}>
                    <td className="py-1.5 pr-2" style={{ color: V.suave }}>{i + 1}</td><td className="font-semibold pr-2 sticky left-0" style={{ color: V.tinta, background: x.riesgo ? "#fff7f5" : "#fff" }}>{x.nombre}</td>
                    <td className="text-center font-bold">{n1(x.def)}</td><td className="text-center" style={{ color: x.banda.color, fontWeight: 700 }}>{x.banda.label}</td>
                    <td className="text-center">{x.pctAsistencia == null ? "—" : x.pctAsistencia + "%"}</td><td className="text-center">{x.fallas}</td><td className="text-center">{x.acad}</td><td className="text-center">{x.conv}</td>
                    <td className="text-xs" style={{ color: V.rojo }}>{x.motivos.join("; ")}</td>
                  </tr>
                ))}
                {lista.length === 0 && <tr><td colSpan={9} className="py-4 text-xs" style={{ color: V.suave }}>{solo ? "Ningún estudiante en riesgo en este período." : "Este grupo no tiene estudiantes activos."}</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
      {imprimir && datos && <ImpresionPortal onFin={() => setImprimir(false)}><HojaInformeCoordinacion institucion={f.institucion} docente={f.docente} asignatura={asignatura} curso={cursoTxt} periodo={f.periodo} anio={f.anio} datos={datos} /></ImpresionPortal>}
    </div>
  );
}
