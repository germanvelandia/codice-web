// Resultados: promedio por categoría, definitiva ponderada, desempeño (Decreto 1290) y estado. Por período o todo el año; PDF y Excel.
import React, { useEffect, useMemo, useState } from "react";
import { fetchResultados, resumenCurso } from "../lib/evaluacionApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaResultados, n1 } from "../components/HojaResultados";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

export function VistaEvaluacionResultados({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [cursoId, setCursoId] = useState(""), [modo, setModo] = useState("periodo"), [datos, setDatos] = useState(null), [cargando, setCargando] = useState(false), [error, setError] = useState(""), [imprimir, setImprimir] = useState(false);

  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  useEffect(() => {
    if (!f.materiaId || !cursoId) { setDatos(null); return; }
    let vivo = true; setCargando(true); setError("");
    fetchResultados(f.materiaId, cursoId, modo === "periodo" ? f.periodo : null)
      .then((d) => vivo && setDatos(d)).catch((e) => vivo && (setDatos(null), setError(e.message || "No se pudieron calcular los resultados.")))
      .finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [f.materiaId, cursoId, modo, f.periodo]);

  const p = f.periodo;
  const vista = useMemo(() => {
    if (!datos) return null;
    const cfg = datos.config, anual = modo === "anio";
    const dato = (s) => (anual ? null : s.porPeriodo[p]);
    const columnas = anual
      ? [...datos.periodos.map((x) => ({ t: `P${x}`, get: (s) => n1(s.porPeriodo[x]?.def) })), { t: "Definitiva anual", fuerte: true, get: (s) => n1(s.anual) }, { t: "Desempeño", get: (s) => s.bandaAnual.label, color: (s) => s.bandaAnual.color }, { t: "Estado", get: (s) => (s.aprobadoAnual === null ? "—" : s.aprobadoAnual ? "Aprueba" : "No aprueba"), color: (s) => (s.aprobadoAnual === false ? V.rojo : undefined) }]
      : [...datos.categorias.map((c) => ({ t: `${c.nombre} (${c.porcentaje}%)`, get: (s) => n1(dato(s)?.cats[c.id]) })), { t: "Definitiva", fuerte: true, get: (s) => n1(dato(s)?.def) }, { t: "Desempeño", get: (s) => dato(s).banda.label, color: (s) => dato(s).banda.color }, { t: "Estado", get: (s) => (dato(s).aprobado === null ? "—" : dato(s).aprobado ? "Aprueba" : "No aprueba"), color: (s) => (dato(s).aprobado === false ? V.rojo : undefined) }];
    const resumen = anual ? resumenCurso(datos.estudiantes, (s) => s.anual, (s) => s.bandaAnual, (s) => s.aprobadoAnual) : resumenCurso(datos.estudiantes, (s) => dato(s).def, (s) => dato(s).banda, (s) => dato(s).aprobado);
    return { cfg, columnas, resumen };
  }, [datos, modo, p]);

  const cursoTxt = (() => { const g = grados.find((x) => String(x.id) === String(cursoId)); return g?.nombre || g?.id || cursoId; })();
  const asignatura = f.materiaNombre(f.materiaId);
  const titulo = modo === "anio" ? "RESULTADOS DEL AÑO" : `RESULTADOS DEL PERÍODO ${p}`;
  const exportarExcel = () => {
    if (!vista) return;
    const cols = [{ t: "Nº", k: "n", w: 5 }, { t: "Estudiante", k: "nombre", w: 36 }, ...vista.columnas.map((c, i) => ({ t: c.t, k: "c" + i, w: 16 }))];
    const filas = datos.estudiantes.map((s, i) => ({ n: i + 1, nombre: s.nombre, ...Object.fromEntries(vista.columnas.map((c, j) => ["c" + j, c.get(s)])) }));
    descargarXLSX(`Resultados_${asignatura}_${cursoTxt}_${modo === "anio" ? "anio" : "P" + p}`, [{ nombre: "Resultados", columnas: cols, filas }]);
  };

  return (
    <div>
      <BarraFiltro f={f} sinPeriodo={modo === "anio"}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Ver<br /><select className={SEL} value={modo} onChange={(e) => setModo(e.target.value)}><option value="periodo">Un período</option><option value="anio">Todo el año</option></select></label>
        <button className={BTN2} disabled={!vista} onClick={exportarExcel}>⬇️ Excel</button>
        <button className={BTN} style={{ background: V.verde }} disabled={!vista} onClick={() => setImprimir(true)}>🖨️ PDF</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Calculando resultados…</div>}
      {vista && !cargando && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-4">
            {[["Superior", vista.resumen.conteo.superior, "#22C55E"], ["Alto", vista.resumen.conteo.alto, "#3B82F6"], ["Básico", vista.resumen.conteo.basico, "#F59E0B"], ["Bajo", vista.resumen.conteo.bajo, "#EF4444"], ["Aprueban", vista.resumen.aprobados, V.verde], ["Promedio", n1(vista.resumen.promedio) || "—", V.tinta]].map(([t, v, c]) => (
              <div key={t} className="rounded-2xl bg-white p-3 text-center" style={CAJA}><div className="text-2xl font-bold" style={{ color: c }}>{v}</div><div className="text-[11px] font-semibold" style={{ color: V.suave }}>{t}</div></div>
            ))}
          </div>
          <div className="rounded-2xl bg-white p-3 overflow-x-auto" style={CAJA}>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs" style={{ color: V.suave }}><th className="py-1 pr-2">Nº</th><th className="pr-3 sticky left-0 bg-white">Estudiante</th>{vista.columnas.map((c, i) => <th key={i} className="px-2 text-center">{c.t}</th>)}</tr></thead>
              <tbody>
                {datos.estudiantes.map((s, i) => (
                  <tr key={s.id} className="border-t" style={{ borderColor: V.borde }}>
                    <td className="py-1.5 pr-2" style={{ color: V.suave }}>{i + 1}</td><td className="pr-3 font-semibold sticky left-0 bg-white" style={{ color: V.tinta }}>{s.nombre}</td>
                    {vista.columnas.map((c, j) => <td key={j} className="px-2 text-center" style={{ fontWeight: c.fuerte ? 700 : 400, color: c.color ? c.color(s) : V.tinta }}>{c.get(s)}</td>)}
                  </tr>
                ))}
                {datos.estudiantes.length === 0 && <tr><td colSpan={vista.columnas.length + 2} className="py-4 text-xs" style={{ color: V.suave }}>Este curso no tiene estudiantes activos.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] mt-2" style={{ color: V.suave }}>Calculado con las mismas reglas de la planilla (incluye notas automáticas y bono si los configuraste). Una categoría sin notas no cuenta hasta que tenga la primera.</p>
        </>
      )}
      {imprimir && vista && (
        <ImpresionPortal onFin={() => setImprimir(false)}>
          <HojaResultados institucion={f.institucion} docente={f.docente} titulo={titulo} subtitulo={`Año lectivo ${f.anio}`} asignatura={asignatura} curso={cursoTxt} columnas={vista.columnas} estudiantes={datos.estudiantes} resumen={vista.resumen} aprueba={vista.cfg.nota_minima} />
        </ImpresionPortal>
      )}
    </div>
  );
}
