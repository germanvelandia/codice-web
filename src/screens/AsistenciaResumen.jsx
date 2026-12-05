// Resumen de asistencia: por estudiante, por sesión (asistentes por clase) y por asignatura. Alerta por límite de fallas. PDF y Excel.
import React, { useEffect, useMemo, useState } from "react";
import { fetchConfigAnio, CONFIG_BASE } from "../lib/configAnio";
import { rangoDe } from "../lib/asistenciaAlertas";
import { fetchResumenEstudiantes, fetchResumenSesiones, fetchResumenAsignaturas } from "../lib/asistenciaResumenApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaAsistencia } from "../components/HojaAsistencia";
import { fechaCo, diaDe, useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

const COLOR = { rojo: V.rojo, amarillo: V.ambar, verde: V.verde, sin_datos: V.suave };
const p1 = (v) => (v == null ? "—" : `${v}%`);

export function VistaAsistenciaResumen({ grados = [], gradoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, materiaActiva });
  const [config, setConfig] = useState(CONFIG_BASE), [cursoId, setCursoId] = useState(""), [rango, setRango] = useState("anio"), [vista, setVista] = useState("estudiante");
  const [filas, setFilas] = useState(null), [cargando, setCargando] = useState(false), [error, setError] = useState(""), [imprimir, setImprimir] = useState(false);

  useEffect(() => { fetchConfigAnio().then((c) => setConfig({ ...CONFIG_BASE, ...c })).catch(() => {}); }, []);
  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  const r = useMemo(() => rangoDe(config, rango), [config, rango]);

  useEffect(() => {
    if (!cursoId || (vista !== "asignatura" && !f.materiaId)) { setFilas(null); return; }
    let vivo = true; setCargando(true); setError("");
    const base = { cursoId, config, desde: r.desde, hasta: r.hasta };
    const p = vista === "estudiante" ? fetchResumenEstudiantes({ ...base, materiaId: f.materiaId })
      : vista === "sesion" ? fetchResumenSesiones({ ...base, materiaId: f.materiaId })
      : fetchResumenAsignaturas({ ...base, materias: f.materias });
    p.then((d) => vivo && setFilas(d)).catch((e) => vivo && (setFilas(null), setError(e.message || "No se pudo calcular la asistencia."))).finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [cursoId, vista, f.materiaId, f.materias, r.desde, r.hasta, config]);

  const columnas = useMemo(() => {
    if (vista === "estudiante") return [{ t: "Estudiante", izq: true, get: (x) => x.nombre }, { t: "Sesiones", get: (x) => x.sesiones }, { t: "Presente", get: (x) => x.P }, { t: "Tarde", get: (x) => x.R }, { t: "Ausente", get: (x) => x.FI }, { t: "Excusa", get: (x) => x.FJ }, { t: "Fallas", get: (x) => x.fallas }, { t: "% asistencia", get: (x) => p1(x.pctAsistencia) }, { t: `Estado (límite ${config.limite_fallas_pct}%)`, get: (x) => x.estado, color: (x) => COLOR[x.nivel] }];
    if (vista === "sesion") return [{ t: "Fecha", izq: true, get: (x) => `${diaDe(x.fecha)} ${fechaCo(x.fecha)}` }, { t: "Presente", get: (x) => x.P }, { t: "Tarde", get: (x) => x.R }, { t: "Ausente", get: (x) => x.FI }, { t: "Excusa", get: (x) => x.FJ }, { t: "Asistentes", get: (x) => `${x.asistentes}/${x.total}` }, { t: "% asistentes", get: (x) => p1(x.pctAsistentes) }];
    return [{ t: "Asignatura", izq: true, get: (x) => x.nombre }, { t: "Sesiones", get: (x) => x.sesiones }, { t: "Fallas (total)", get: (x) => x.fallas }, { t: "% asistencia", get: (x) => p1(x.pctAsistencia) }, { t: "Estudiantes en alerta", get: (x) => x.enAlerta }, { t: "Superan el límite", get: (x) => x.superan, color: (x) => (x.superan ? V.rojo : undefined) }];
  }, [vista, config]);

  const tituloVista = { estudiante: "RESUMEN DE ASISTENCIA POR ESTUDIANTE", sesion: "ASISTENTES POR CLASE", asignatura: "FALLAS POR ASIGNATURA" }[vista];
  const cursoTxt = (() => { const g = grados.find((x) => String(x.id) === String(cursoId)); return g?.nombre || g?.id || cursoId; })();
  const asignatura = vista === "asignatura" ? "Todas" : f.materiaNombre(f.materiaId);
  const enRojo = vista === "estudiante" && filas ? filas.filter((x) => x.nivel === "rojo").length : 0, enAmarillo = vista === "estudiante" && filas ? filas.filter((x) => x.nivel === "amarillo").length : 0;
  const exportar = () => descargarXLSX(`Asistencia_${vista}_${asignatura}_${cursoTxt}`, [{ nombre: "Asistencia", columnas: [{ t: "Nº", k: "n", w: 5 }, ...columnas.map((c, i) => ({ t: c.t, k: "c" + i, w: c.izq ? 34 : 14 }))], filas: filas.map((x, i) => ({ n: i + 1, ...Object.fromEntries(columnas.map((c, j) => ["c" + j, c.get(x)])) })) }]);

  return (
    <div>
      <BarraFiltro f={f} sinPeriodo>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Rango<br /><select className={SEL} value={rango} onChange={(e) => setRango(e.target.value)}><option value="anio">Año completo</option>{(config.periodos || []).map((p, i) => <option key={i} value={String(i + 1)}>{p.nombre || `Período ${i + 1}`}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Ver<br /><select className={SEL} value={vista} onChange={(e) => setVista(e.target.value)}><option value="estudiante">Por estudiante</option><option value="sesion">Asistentes por clase</option><option value="asignatura">Fallas por asignatura</option></select></label>
        <button className={BTN2} disabled={!filas?.length} onClick={exportar}>⬇️ Excel</button>
        <button className={BTN} style={{ background: V.verde }} disabled={!filas?.length} onClick={() => setImprimir(true)}>🖨️ PDF</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Calculando asistencia…</div>}
      {vista === "estudiante" && filas && !cargando && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          {[["Superan el límite", enRojo, V.rojo], ["En alerta", enAmarillo, V.ambar], ["Estudiantes", filas.length, V.tinta]].map(([t, v, c]) => <div key={t} className="rounded-2xl bg-white p-3 text-center" style={CAJA}><div className="text-2xl font-bold" style={{ color: c }}>{v}</div><div className="text-[11px] font-semibold" style={{ color: V.suave }}>{t}</div></div>)}
        </div>
      )}
      {filas && !cargando && (
        <div className="rounded-2xl bg-white p-3 overflow-x-auto" style={CAJA}>
          <table className="w-full text-sm">
            <thead><tr className="text-xs" style={{ color: V.suave }}><th className="text-left py-1 pr-2">Nº</th>{columnas.map((c, i) => <th key={i} className={`px-2 ${c.izq ? "text-left sticky left-0 bg-white" : "text-center"}`}>{c.t}</th>)}</tr></thead>
            <tbody>
              {filas.map((x, i) => <tr key={i} className="border-t" style={{ borderColor: V.borde }}><td className="py-1.5 pr-2" style={{ color: V.suave }}>{i + 1}</td>{columnas.map((c, j) => <td key={j} className={`px-2 ${c.izq ? "font-semibold sticky left-0 bg-white" : "text-center"}`} style={{ color: c.color ? c.color(x) : V.tinta }}>{c.get(x)}</td>)}</tr>)}
              {filas.length === 0 && <tr><td colSpan={columnas.length + 1} className="py-4 text-xs" style={{ color: V.suave }}>No hay registros de asistencia en este rango.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[11px] mt-2" style={{ color: V.suave }}>Códigos: Presente (P), Tarde (T = R en la planilla), Ausente (A = FI), Excusa (E = FJ). Las excusas no cuentan como falla; cada {config.retardos_por_falla} retardos equivalen a 1 falla. El límite se configura en «Configuración del año».</p>
      {imprimir && filas && (
        <ImpresionPortal onFin={() => setImprimir(false)}>
          <HojaAsistencia institucion={f.institucion} docente={f.docente} titulo={tituloVista} subtitulo={`${r.etiqueta} · Año lectivo ${f.anio}`} linea={<><b>Asignatura:</b> {asignatura} &nbsp; <b>Curso:</b> {cursoTxt} &nbsp; <b>Docente:</b> {f.docente} &nbsp; <b>Periodo:</b> {fechaCo(r.desde)} a {fechaCo(r.hasta)}</>} columnas={columnas} filas={filas} pie={vista === "estudiante" ? `Superan el límite (${config.limite_fallas_pct}%): ${enRojo} · En alerta: ${enAmarillo}` : null} />
        </ImpresionPortal>
      )}
    </div>
  );
}
