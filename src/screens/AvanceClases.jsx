import React, { useEffect, useMemo, useState } from "react";
import * as api from "../lib/api";
import { fetchConfigAnio } from "../lib/configAnio";
import { esGrupoMixto } from "../lib/gruposMixtos";
import { ESTADOS, fetchAvance, marcarClase } from "../lib/avanceClasesApi";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const info = (k) => ESTADOS.find((e) => e.key === k) || ESTADOS[0];
const hoy = () => new Date().toISOString().slice(0, 10);
const fechaCorta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${+m[3]}/${+m[2]}` : ""; };
const colorPct = (p) => (p >= 80 ? "#236858" : p >= 50 ? "#b7791f" : "#b42318");

export function VistaAvanceClases({ grados = [], periodoActivo }) {
  const cursos = useMemo(() => grados.filter((g) => !esGrupoMixto(g.id)), [grados]);
  const [materias, setMaterias] = useState([]);
  const [periodos, setPeriodos] = useState([1, 2, 3, 4]);
  const [periodo, setPeriodo] = useState(Number(periodoActivo) || 1);
  const [filas, setFilas] = useState([]);
  const [abierta, setAbierta] = useState(null); // `${materia.id}|${curso.id}`
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.fetchMisMaterias().then(setMaterias).catch((e) => setError(e.message));
    fetchConfigAnio().then((c) => { if (c.periodos?.length) setPeriodos(c.periodos.map((_, i) => i + 1)); }).catch(() => {});
  }, []);

  const cargar = async () => {
    if (!materias.length || !cursos.length) { setCargando(false); return; }
    setCargando(true); setError("");
    try { setFilas(await fetchAvance({ materias, cursos, periodo })); }
    catch (e) { setError(e.message || "No se pudo calcular el avance."); }
    finally { setCargando(false); }
  };
  useEffect(() => { cargar(); /* eslint-disable-next-line */ }, [materias.length, cursos.length, periodo]);

  const marcar = async (fila, c, estado) => {
    try { await marcarClase({ claseId: c.clase.id, cursoId: fila.curso.id, estado, fecha: c.dictado?.fecha || hoy(), dictadoId: c.dictado?.id }); await cargar(); }
    catch (e) { setError(e.message?.includes("check") ? "Falta ejecutar el SQL 168 en Supabase (estado «Cancelada»)." : e.message); }
  };

  const total = filas.reduce((t, f) => ({ plan: t.plan + f.planeadas, hechas: t.hechas + f.dictada + f.alterada, pend: t.pend + f.pendiente }), { plan: 0, hechas: 0, pend: 0 });
  const abiertaFila = filas.find((f) => `${f.materia.id}|${f.curso.id}` === abierta);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight" style={{ color: V.tinta }}>Avance de clases</h2>
          <p className="text-sm" style={{ color: V.suave }}>Lo que planeaste frente a lo que realmente dictaste, por asignatura y curso.</p>
        </div>
        <div className="flex gap-1">{periodos.map((p) => (
          <button key={p} onClick={() => { setPeriodo(p); setAbierta(null); }} className="text-sm font-semibold px-3 py-1.5 rounded-lg"
            style={periodo === p ? { background: V.verde, color: "#fff" } : { background: "#fff", border: `1px solid ${V.borde}`, color: V.tinta }}>Periodo {p}</button>))}</div>
      </div>

      {error && <div className="mb-3 text-sm rounded-lg px-3 py-2" style={{ background: "#fdecea", color: "#b42318" }}>{error}</div>}

      {!cargando && filas.length > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          {[["Clases planeadas", total.plan, V.tinta], ["Dictadas (incl. parciales)", total.hechas, "#236858"], ["Pendientes de registrar", total.pend, total.pend ? "#b7791f" : V.suave]].map(([t, n, c]) => (
            <div key={t} className="bg-white rounded-xl p-3" style={CAJA}><div className="text-[11px]" style={{ color: V.suave }}>{t}</div><div className="text-2xl font-bold" style={{ color: c }}>{n}</div></div>))}
        </div>
      )}

      {cargando ? <p className="text-sm" style={{ color: V.suave }}>Calculando avance…</p> : filas.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center" style={CAJA}><div className="text-4xl mb-2">🗂️</div>
          <div className="font-bold" style={{ color: V.tinta }}>No hay clases planeadas en el periodo {periodo}</div>
          <p className="text-sm mt-1" style={{ color: V.suave }}>Crea unidades y clases en Planeaciones y aquí verás su avance.</p></div>
      ) : (
        <div className="bg-white rounded-xl overflow-x-auto" style={CAJA}>
          <table className="w-full text-sm">
            <thead><tr style={{ color: V.suave }} className="text-[11px] uppercase tracking-wide">
              <th className="text-left p-3">Asignatura</th><th className="p-2">Curso</th><th className="p-2">Plan</th>
              {ESTADOS.map((e) => <th key={e.key} className="p-2" title={e.label}>{e.corto}</th>)}<th className="p-3 text-left min-w-[140px]">Avance</th></tr></thead>
            <tbody>{filas.map((f) => { const k = `${f.materia.id}|${f.curso.id}`; return (
              <tr key={k} onClick={() => setAbierta(abierta === k ? null : k)} className="cursor-pointer hover:bg-slate-50" style={{ borderTop: `1px solid ${V.borde}`, background: abierta === k ? V.menta : undefined }}>
                <td className="p-3 font-semibold" style={{ color: V.tinta }}>{f.materia.nombre}</td>
                <td className="p-2 text-center">{f.curso.nombre || f.curso.id}</td><td className="p-2 text-center font-semibold">{f.planeadas}</td>
                {ESTADOS.map((e) => <td key={e.key} className="p-2 text-center" style={{ color: f[e.key] ? e.color : "#c5cfca", fontWeight: f[e.key] ? 700 : 400 }}>{f[e.key]}</td>)}
                <td className="p-3"><div className="flex items-center gap-2"><div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: V.menta }}><div className="h-full" style={{ width: `${f.pct}%`, background: colorPct(f.pct) }} /></div><span className="text-xs font-bold w-9 text-right" style={{ color: colorPct(f.pct) }}>{f.pct}%</span></div></td>
              </tr>); })}</tbody>
          </table>
        </div>
      )}

      {abiertaFila && (
        <div className="bg-white rounded-xl p-4 mt-4" style={CAJA}>
          <div className="flex items-center justify-between mb-2"><h3 className="font-bold" style={{ color: V.tinta }}>{abiertaFila.materia.nombre} · {abiertaFila.curso.nombre || abiertaFila.curso.id} · Periodo {periodo}</h3>
            <button onClick={() => setAbierta(null)} className="text-xs" style={{ color: V.suave }}>Cerrar ✕</button></div>
          {abiertaFila.detalle.map((u) => (
            <div key={u.unidad.id} className="mb-3">
              <div className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: V.verde }}>{u.unidad.titulo}</div>
              {u.clases.length === 0 && <p className="text-xs" style={{ color: V.suave }}>Esta unidad aún no tiene clases.</p>}
              <div className="grid gap-1.5">{u.clases.map((c) => { const e = info(c.dictado?.estado); return (
                <div key={c.clase.id} className="flex flex-wrap items-center gap-2 rounded-lg px-3 py-2" style={{ border: `1px solid ${V.borde}` }}>
                  <span className="flex-1 min-w-[160px] text-sm" style={{ color: V.tinta }}>{c.clase.titulo}</span>
                  {c.dictado?.fecha && <span className="text-[11px]" style={{ color: V.suave }}>{fechaCorta(c.dictado.fecha)}</span>}
                  <select value={c.dictado?.estado || "pendiente"} onChange={(ev) => marcar(abiertaFila, c, ev.target.value)} className="text-xs font-semibold rounded-full px-2.5 py-1 outline-none" style={{ background: `${e.color}1f`, color: e.color, border: "none" }}>
                    {ESTADOS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
                  {!c.dictado && <button onClick={() => marcar(abiertaFila, c, "dictada")} className="text-[11px] font-semibold px-2 py-1 rounded-md text-white" style={{ background: V.verde }}>✓ Dictada hoy</button>}
                </div>); })}</div>
            </div>))}
        </div>
      )}
    </div>
  );
}
