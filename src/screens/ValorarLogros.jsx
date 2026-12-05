// Valorar logros: para cada estudiante, qué nivel alcanzó en cada indicador del período (Logrado / En proceso / Requiere refuerzo).
// Un toque en la casilla cambia el nivel. «Sugerir según la nota» llena solo las casillas vacías con el desempeño de la planilla.
import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import { fetchIndicadores, VALORABLES, DIMENSIONES, nivelDe } from "../lib/curriculoApi";
import { fetchValoraciones, guardarValoracion, guardarValoracionesMasivo, NIVELES, infoNivel, siguienteNivel, nivelSugerido } from "../lib/logrosApi";
import { fetchResultados } from "../lib/evaluacionApi";
import { descargarXLSX } from "../lib/exportPlan";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN2 } from "../components/FiltroPlan";

export function VistaValorarLogros({ grados = [], gradoActivo, periodoActivo, materiaActiva, onIrA }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [cursoId, setCursoId] = useState(""), [inds, setInds] = useState([]), [est, setEst] = useState([]), [vals, setVals] = useState(new Map());
  const [cargando, setCargando] = useState(false), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);

  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  useEffect(() => {
    if (!f.materiaId || !cursoId) { setInds([]); setEst([]); return; }
    let vivo = true; setCargando(true); setError(""); setAviso("");
    (async () => {
      try {
        const [todos, estudiantes] = await Promise.all([fetchIndicadores({ materiaId: f.materiaId, grado: nivelDe(cursoId), periodo: f.periodo, anio: f.anio }), api.fetchEstudiantesPorGrado(cursoId)]);
        const valorables = todos.filter((i) => VALORABLES.includes(i.tipo));
        const v = await fetchValoraciones(valorables.map((i) => i.id));
        if (!vivo) return; setInds(valorables); setEst(estudiantes); setVals(v);
      } catch (e) { if (vivo) { setInds([]); setEst([]); setError(e.message || "No se pudo cargar."); } }
      if (vivo) setCargando(false);
    })();
    return () => { vivo = false; };
  }, [f.materiaId, cursoId, f.periodo, f.anio]);

  const clave = (s, i) => `${s}|${i}`;
  const cambiar = async (s, i) => {
    const actual = vals.get(clave(s.id, i.id))?.nivel || null;
    const nuevo = actual ? siguienteNivel(actual) : "logrado";
    const antes = new Map(vals), copia = new Map(vals);
    if (nuevo) copia.set(clave(s.id, i.id), { estudiante_id: s.id, indicador_id: i.id, nivel: nuevo }); else copia.delete(clave(s.id, i.id));
    setVals(copia); setError("");
    try { await guardarValoracion(s.id, i.id, nuevo); } catch (e) { setVals(antes); setError(e.message || "No se pudo guardar."); }
  };
  const sugerir = async () => {
    if (!window.confirm("Se llenarán SOLO las casillas vacías según el desempeño de la nota del período (Superior/Alto → Logrado, Básico → En proceso, Bajo → Requiere refuerzo). Podrás cambiarlas una por una. ¿Continuar?")) return;
    setOcupado(true); setError(""); setAviso("");
    try {
      const res = await fetchResultados(f.materiaId, cursoId, f.periodo);
      const porId = new Map(res.estudiantes.map((s) => [s.id, nivelSugerido(s.porPeriodo[String(f.periodo)]?.banda?.key)]));
      const nuevas = [];
      est.forEach((s) => { const nv = porId.get(s.id); if (!nv) return; inds.forEach((i) => { if (!vals.has(clave(s.id, i.id))) nuevas.push({ estudianteId: s.id, indicadorId: i.id, nivel: nv }); }); });
      const n = await guardarValoracionesMasivo(nuevas);
      const copia = new Map(vals); nuevas.forEach((x) => copia.set(clave(x.estudianteId, x.indicadorId), { estudiante_id: x.estudianteId, indicador_id: x.indicadorId, nivel: x.nivel }));
      setVals(copia); setAviso(n ? `Se llenaron ${n} casilla(s).` : "No había casillas vacías con nota para sugerir.");
    } catch (e) { setError(e.message || "No se pudo sugerir."); }
    setOcupado(false);
  };
  const exportar = () => descargarXLSX(`Logros_${f.materiaNombre(f.materiaId)}_${cursoId}_P${f.periodo}`, [{
    nombre: "Logros",
    columnas: [{ t: "Nº", k: "n", w: 5 }, { t: "Estudiante", k: "nom", w: 36 }, ...inds.map((i, j) => ({ t: `${j + 1}. ${i.codigo || ""} ${i.texto}`.slice(0, 60), k: "i" + j, w: 20 }))],
    filas: est.map((s, k) => ({ n: k + 1, nom: s.nombre, ...Object.fromEntries(inds.map((i, j) => ["i" + j, infoNivel(vals.get(clave(s.id, i.id))?.nivel)?.label || ""])) })),
  }]).catch((e) => setError(e.message));

  const total = est.length * inds.length, hechas = useMemo(() => est.reduce((t, s) => t + inds.filter((i) => vals.has(clave(s.id, i.id))).length, 0), [est, inds, vals]);
  const pct = total ? Math.round((hechas / total) * 100) : 0;

  return (
    <div>
      <BarraFiltro f={f}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={ocupado || !inds.length || !est.length} onClick={sugerir}>✨ Sugerir según la nota</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!inds.length || !est.length} onClick={exportar}>⬇️ Excel</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando…</div>}
      {!cargando && f.materiaId && cursoId && inds.length === 0 && !error && (
        <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>
          Esta asignatura aún no tiene indicadores de logro para el grado {nivelDe(cursoId)} en el período {f.periodo}.
          {onIrA && <div className="mt-2"><button className="font-bold underline" style={{ color: V.verde }} onClick={() => onIrA("curriculo")}>Ir a Currículo →</button></div>}
        </div>
      )}
      {!cargando && inds.length > 0 && (
        <>
          <div className="rounded-2xl bg-white p-4 mb-3" style={CAJA}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="text-[11px] font-bold uppercase tracking-wide" style={{ color: V.suave }}>Indicadores del período {f.periodo}</div>
              <div className="text-xs font-semibold" style={{ color: V.verde }}>{hechas} de {total} valoradas ({pct}%)</div>
            </div>
            <ol className="grid gap-1 text-sm">
              {inds.map((i, j) => (
                <li key={i.id} className="flex gap-2 min-w-0" style={{ color: V.tinta }}>
                  <b className="shrink-0 w-6 text-right">{j + 1}.</b>
                  <span className="min-w-0 break-words">{i.dimension && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full mr-1.5" style={{ background: V.menta, color: V.verde }}>{DIMENSIONES.find((d) => d.key === i.dimension)?.label}</span>}{i.codigo && <b className="mr-1">{i.codigo}</b>}{i.texto}</span>
                </li>
              ))}
            </ol>
            <div className="flex gap-3 flex-wrap mt-3 text-xs">
              {NIVELES.map((n) => <span key={n.key} className="inline-flex items-center gap-1"><span className="w-6 h-6 rounded-md grid place-items-center font-bold" style={{ background: n.fondo, color: n.color }}>{n.corto}</span>{n.label}</span>)}
              <span style={{ color: V.suave }}>· Toca una casilla para cambiar el nivel; después de «Requiere refuerzo» queda vacía.</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white p-3 overflow-x-auto" style={CAJA}>
            <table className="text-sm">
              <thead><tr className="text-xs" style={{ color: V.suave }}><th className="py-1 pr-2 text-left">Nº</th><th className="pr-3 text-left sticky left-0 bg-white">Estudiante</th>{inds.map((i, j) => <th key={i.id} className="px-1 text-center" title={i.texto}>{j + 1}</th>)}</tr></thead>
              <tbody>
                {est.map((s, k) => (
                  <tr key={s.id} className="border-t" style={{ borderColor: V.borde }}>
                    <td className="py-1 pr-2" style={{ color: V.suave }}>{k + 1}</td>
                    <td className="pr-3 font-semibold sticky left-0 bg-white text-xs leading-tight sm:text-sm sm:whitespace-nowrap min-w-[7.5rem] max-w-[8.5rem] sm:max-w-none" style={{ color: V.tinta }}>{s.nombre}</td>
                    {inds.map((i) => {
                      const nv = infoNivel(vals.get(clave(s.id, i.id))?.nivel);
                      return (
                        <td key={i.id} className="px-1 py-1 text-center">
                          <button onClick={() => cambiar(s, i)} aria-label={`${s.nombre}, indicador: ${nv ? nv.label : "sin valorar"}`} className="w-9 h-9 rounded-lg font-bold border" style={nv ? { background: nv.fondo, color: nv.color, borderColor: nv.color } : { background: "#fff", color: "#b9cbc3", borderColor: V.borde }}>{nv ? nv.corto : "·"}</button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {est.length === 0 && <tr><td colSpan={inds.length + 2} className="py-4 text-xs" style={{ color: V.suave }}>Este curso no tiene estudiantes activos.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
