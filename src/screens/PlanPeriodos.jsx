// Por períodos: plan del año por asignatura y grado. Cada período tiene sus ejes/unidades con estándar, DBA, desempeños
// Saber-Hacer-Ser, semanas, evidencias, estrategia evaluativa y recursos. De cada eje se desprenden las clases.
import React, { useEffect, useMemo, useState } from "react";
import * as pa from "../lib/planAcademicoApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal, EncabezadoHoja } from "../components/ImpresionPortal";
import { BarraFiltro, CuadroTexto, Aviso, useFiltroPlan, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

const EJE_VACIO = { eje: "", estandar: "", dba: "", saber: "", hacer: "", ser: "", semanas: "", evidencias: "", estrategia: "", recursos: "", estado: "planeado", orden: 0 };

function EditorEje({ inicial, onGuardar, onCancelar, onEliminar }) {
  const [d, setD] = useState(inicial), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const guardar = async () => { setOcupado(true); setError(""); try { await onGuardar(d); } catch (e) { setError(e.message || "No se pudo guardar."); } setOcupado(false); };
  return (
    <div className="rounded-2xl bg-white p-4 mb-3" style={{ ...CAJA, borderColor: V.verde }}>
      <Aviso>{error}</Aviso>
      <div className="grid gap-3 md:grid-cols-2">
        {pa.CAMPOS_EJE.map((c) => <CuadroTexto key={c.k} campo={c} valor={d[c.k]} onCambio={(v) => set(c.k, v)} max={c.k === "eje" ? 240 : c.k === "semanas" ? 40 : 4000} />)}
        <label className="block">
          <span className="block text-xs font-bold mb-1" style={{ color: V.verde }}>Estado</span>
          <select className={SEL + " w-full"} value={d.estado} onChange={(e) => set("estado", e.target.value)}>{pa.ESTADOS_EJE.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
        </label>
      </div>
      <div className="flex gap-2 flex-wrap mt-4">
        <button disabled={ocupado} onClick={guardar} className={BTN} style={{ background: V.verde }}>{ocupado ? "Guardando…" : "Guardar eje"}</button>
        <button onClick={onCancelar} className={BTN2} style={{ borderColor: V.borde }}>Cancelar</button>
        {d.id && <button onClick={onEliminar} className="text-sm font-semibold px-3 py-2 rounded-full ml-auto" style={{ color: V.rojo }}>Eliminar eje</button>}
      </div>
    </div>
  );
}

export function VistaPlanPeriodos({ grados, gradoActivo, periodoActivo, materiaActiva, onIrA }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const { materiaId, nivel, periodo } = f;
  const [ejes, setEjes] = useState([]), [clases, setClases] = useState([]), [puestas, setPuestas] = useState([]);
  const [editando, setEditando] = useState(null), [aviso, setAviso] = useState(""), [error, setError] = useState("");
  const [imprimiendo, setImprimiendo] = useState(false), [copiarA, setCopiarA] = useState("");

  const cargar = async () => {
    if (!materiaId || !nivel) return;
    try {
      const [e, c] = await Promise.all([pa.fetchEjes({ materiaId, grado: nivel, periodo }), pa.fetchClases({ materiaId, grado: nivel, periodo })]);
      setEjes(e); setClases(c); setPuestas(await pa.fetchPuestas(c.map((x) => x.id))); setError("");
    } catch (er) { setError(er.message || "No se pudo cargar el plan."); }
  };
  useEffect(() => { setEditando(null); cargar(); }, [materiaId, nivel, periodo]);

  const conteo = useMemo(() => {
    const m = {};
    clases.forEach((c) => { const k = c.eje_id || "_"; m[k] = m[k] || { clases: 0, puestas: 0, hechas: 0 }; m[k].clases++; });
    const eje = {}; clases.forEach((c) => { eje[c.id] = c.eje_id || "_"; });
    puestas.forEach((p) => { const x = m[eje[p.clase_id]]; if (x) { x.puestas++; if (pa.cuentaHecha(p)) x.hechas++; } });
    return m;
  }, [clases, puestas]);

  const guardar = async (d) => {
    await pa.guardarEje({ ...d, periodo, materia_id: materiaId, grado: nivel, anio: f.anio, orden: d.id ? d.orden : ejes.length });
    setEditando(null); setAviso("Eje guardado."); await cargar();
  };
  const eliminar = async (d) => {
    if (!window.confirm("¿Eliminar este eje? Sus clases se conservan, pero quedan sin eje.")) return;
    try { await pa.eliminarEje(d.id); setEditando(null); setAviso("Eje eliminado."); await cargar(); } catch (e) { setError(e.message); }
  };
  const copiar = async () => {
    if (!copiarA || !ejes.length) return;
    try { const n = await pa.copiarEjes(ejes, { grado: copiarA }); setAviso(`Se copiaron ${n} eje(s) al grado ${copiarA} (sin sus clases).`); setCopiarA(""); } catch (e) { setError(e.message); }
  };

  const columnas = [
    { t: "Período", k: "p", w: 9 }, { t: "Asignatura", k: "a", w: 22 }, { t: "Grado", k: "g", w: 7 }, { t: "Eje / unidad temática", k: "eje", w: 34 },
    { t: "Estándar / competencia", k: "estandar", w: 42 }, { t: "DBA / aprendizaje esperado", k: "dba", w: 42 }, { t: "Desempeño SABER", k: "saber", w: 38 },
    { t: "Desempeño HACER", k: "hacer", w: 38 }, { t: "Desempeño SER", k: "ser", w: 38 }, { t: "Semanas", k: "semanas", w: 10 }, { t: "Evidencias de aprendizaje", k: "evidencias", w: 34 },
    { t: "Estrategia evaluativa", k: "estrategia", w: 34 }, { t: "Recursos", k: "recursos", w: 30 }, { t: "Estado", k: "estado", w: 12 }, { t: "Clases vinculadas", k: "cv", w: 10 }, { t: "Clases desarrolladas", k: "cd", w: 10 },
  ];
  const aFila = (e, c) => ({ p: `P${e.periodo}`, a: f.materiaNombre(e.materia_id), g: e.grado, ...e, estado: pa.ESTADOS_EJE.find((s) => s.key === e.estado)?.label || e.estado, cv: c?.clases ?? 0, cd: c?.hechas ?? 0 });
  const excel = async (todoElAnio) => {
    try {
      const lista = todoElAnio ? await pa.fetchEjes({ materiaId, grado: nivel }) : ejes;
      const cl = todoElAnio ? await pa.fetchClases({ materiaId, grado: nivel }) : clases;
      const pu = todoElAnio ? await pa.fetchPuestas(cl.map((x) => x.id)) : puestas;
      const porClase = {}; cl.forEach((c) => { porClase[c.id] = c.eje_id; });
      const cnt = {}; cl.forEach((c) => { if (c.eje_id) (cnt[c.eje_id] = cnt[c.eje_id] || { clases: 0, hechas: 0 }).clases++; });
      pu.forEach((p) => { const k = porClase[p.clase_id]; if (k && pa.cuentaHecha(p)) cnt[k].hechas++; });
      await descargarXLSX(`Plan_periodos_${f.materiaNombre(materiaId)}_${nivel}${todoElAnio ? "_anio" : "_P" + periodo}`, [{ nombre: "PLAN_PERIODO", columnas, filas: lista.map((e) => aFila(e, cnt[e.id])) }]);
    } catch (e) { setError(e.message || "No se pudo exportar."); }
  };

  return (
    <div>
      <BarraFiltro f={f}>
        <button onClick={() => setEditando({ ...EJE_VACIO })} className={BTN} style={{ background: V.verde }}>+ Nuevo eje</button>
        <button disabled={!ejes.length} onClick={() => setImprimiendo(true)} className={BTN2} style={{ borderColor: V.borde }}>🖨️ PDF</button>
        <button disabled={!ejes.length} onClick={() => excel(false)} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel (período)</button>
        <button onClick={() => excel(true)} className={BTN2} style={{ borderColor: V.borde }}>📊 Excel (año)</button>
      </BarraFiltro>
      <Aviso>{f.error || error}</Aviso>
      <Aviso tipo="ok">{aviso}</Aviso>

      {editando && !editando.id && <EditorEje inicial={editando} onGuardar={guardar} onCancelar={() => setEditando(null)} />}
      {ejes.length === 0 && !editando && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>Este período aún no tiene ejes. Crea el primero con «+ Nuevo eje»: de cada eje se desprenden las clases.</div>}

      {ejes.map((e) => {
        const c = conteo[e.id] || { clases: 0, puestas: 0, hechas: 0 }, est = pa.ESTADOS_EJE.find((s) => s.key === e.estado) || pa.ESTADOS_EJE[0];
        if (editando?.id === e.id) return <EditorEje key={e.id} inicial={editando} onGuardar={guardar} onCancelar={() => setEditando(null)} onEliminar={() => eliminar(e)} />;
        return (
          <div key={e.id} className="rounded-2xl bg-white p-4 mb-3" style={CAJA}>
            <div className="flex items-start gap-3 flex-wrap">
              <div className="min-w-0 flex-1">
                <div className="font-bold" style={{ color: V.tinta }}>{e.eje}</div>
                <div className="text-xs mt-0.5" style={{ color: V.suave }}>{e.semanas ? `Semanas ${e.semanas} · ` : ""}{c.clases} clase(s) vinculada(s) · {c.hechas} desarrollada(s)</div>
              </div>
              <span className="text-[11px] font-bold px-2 py-1 rounded-full" style={{ background: V.menta, color: est.color }}>{est.label}</span>
              <button onClick={() => setEditando({ ...e })} className={BTN2} style={{ borderColor: V.borde }}>✏️ Editar</button>
              <button onClick={() => eliminar(e)} className={BTN2} style={{ borderColor: "#f3c7bf", color: V.rojo }}>🗑 Eliminar</button>
              <button onClick={() => onIrA && onIrA("tablerosemanal")} className={BTN2} style={{ borderColor: V.borde }}>Clases →</button>
            </div>
            <div className="grid gap-x-6 gap-y-1 md:grid-cols-3 mt-3 text-xs" style={{ color: V.tinta }}>
              {[["Saber", e.saber], ["Hacer", e.hacer], ["Ser", e.ser]].map(([t, v]) => <div key={t}><b style={{ color: V.verde }}>{t}: </b>{v || <span style={{ color: V.suave }}>—</span>}</div>)}
            </div>
          </div>
        );
      })}

      {ejes.length > 0 && (
        <div className="flex gap-2 items-center flex-wrap mt-2 text-xs" style={{ color: V.suave }}>
          Copiar estos ejes al grado
          <select className={SEL} value={copiarA} onChange={(e) => setCopiarA(e.target.value)}><option value="">Elegir…</option>{f.niveles.filter((n) => n !== nivel).map((n) => <option key={n} value={n}>{n}</option>)}</select>
          <button disabled={!copiarA} onClick={copiar} className={BTN2} style={{ borderColor: V.borde }}>Copiar</button>
        </div>
      )}

      {imprimiendo && (
        <ImpresionPortal onFin={() => setImprimiendo(false)}>
          <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" }}>
            <EncabezadoHoja institucion={f.institucion} titulo={`PLAN DE PERÍODO ${periodo} · AÑO LECTIVO ${f.anio}`} subtitulo={`${f.materiaNombre(materiaId)} · Grado ${nivel} · Docente: ${f.docente}`} />
            {ejes.map((e, i) => (
              <table key={e.id} className="print-avoid-break" style={{ width: "100%", borderCollapse: "collapse", marginBottom: 12, fontSize: 11.5 }}>
                <tbody>
                  <tr><th colSpan={2} style={{ textAlign: "left", background: "#17483d", color: "#fff", padding: "5px 8px" }}>{i + 1}. {e.eje}{e.semanas ? ` — semanas ${e.semanas}` : ""}</th></tr>
                  {[["Estándar / competencia", e.estandar], ["DBA / aprendizaje esperado", e.dba], ["Desempeño SABER", e.saber], ["Desempeño HACER", e.hacer], ["Desempeño SER", e.ser], ["Evidencias de aprendizaje", e.evidencias], ["Estrategia evaluativa", e.estrategia], ["Recursos", e.recursos]].map(([t, v]) => (
                    <tr key={t}><th style={{ textAlign: "left", width: 150, background: "#e8f1ed", border: "1px solid #b9cbc3", padding: "3px 8px", verticalAlign: "top" }}>{t}</th><td style={{ border: "1px solid #b9cbc3", padding: "3px 8px", whiteSpace: "pre-line" }}>{v || "—"}</td></tr>
                  ))}
                </tbody>
              </table>
            ))}
            <div className="print-footer">{f.institucion?.nombre} · {f.materiaNombre(materiaId)} · Grado {nivel} · Período {periodo} · Generado {new Date().toLocaleDateString("es-CO")}</div>
          </div>
        </ImpresionPortal>
      )}
    </div>
  );
}
