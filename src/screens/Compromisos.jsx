// Compromisos con acudientes: crear, modificar, marcar cumplido, eliminar; alertas de seguimiento; formato imprimible para firmar. SQL 176.
import React, { useEffect, useMemo, useState, useCallback } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { fetchCompromisos, guardarCompromiso, cambiarEstadoComp, eliminarCompromiso, fetchAcudientesDe, alertaSeguimiento, infoEstadoComp, ESTADOS_COMP, errorInformes } from "../lib/informesApi";
import { hoy } from "../lib/agendaApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaCompromiso } from "../components/HojaInformes";
import { fechaCo, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

function Formulario({ inicial, estudiantes, onGuardar, onCancelar, ocupado }) {
  const [c, setC] = useState({ fecha: hoy(), estado: "pendiente", firmado: false, ...inicial }), [acu, setAcu] = useState([]);
  useEffect(() => { if (c.estudiante_id) fetchAcudientesDe(c.estudiante_id).then(setAcu).catch(() => setAcu([])); else setAcu([]); }, [c.estudiante_id]);
  const s = (k) => (e) => setC({ ...c, [k]: e.target.value });
  const L = "text-xs font-semibold block";
  return (
    <div className="rounded-2xl bg-white p-4 mb-4" style={{ border: `2px solid ${V.verde}` }}>
      <div className="font-bold mb-2" style={{ color: V.tinta }}>{c.id ? "Modificar compromiso" : "Nuevo compromiso"}</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className={L + " lg:col-span-2"} style={{ color: V.suave }}>Estudiante<select className={SEL + " w-full"} value={c.estudiante_id || ""} disabled={!!c.id} onChange={s("estudiante_id")}><option value="">Elige…</option>{estudiantes.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
        <label className={L} style={{ color: V.suave }}>Fecha<input type="date" className={SEL + " w-full"} value={c.fecha || ""} onChange={s("fecha")} /></label>
        <label className={L} style={{ color: V.suave }}>Fecha de seguimiento<input type="date" className={SEL + " w-full"} value={c.fecha_seguimiento || ""} onChange={s("fecha_seguimiento")} /></label>
        <label className={L + " lg:col-span-2"} style={{ color: V.suave }}>Acudiente{acu.length > 0 && <select className="text-[11px] ml-2" value="" onChange={(e) => e.target.value && setC({ ...c, acudiente_nombre: e.target.value })}><option value="">usar…</option>{acu.map((a) => <option key={a.clave} value={a.nombre}>{a.parentesco}: {a.nombre}</option>)}</select>}<input className={SEL + " w-full"} maxLength={120} value={c.acudiente_nombre || ""} onChange={s("acudiente_nombre")} /></label>
        <label className={L} style={{ color: V.suave }}>Estado<select className={SEL + " w-full"} value={c.estado} onChange={s("estado")}>{ESTADOS_COMP.map((e) => <option key={e.key} value={e.key}>{e.label}</option>)}</select></label>
        <label className={L + " flex items-end gap-2 pb-2"} style={{ color: V.suave }}><input type="checkbox" checked={!!c.firmado} onChange={(e) => setC({ ...c, firmado: e.target.checked })} /> Firmado por el acudiente</label>
        <label className={L + " sm:col-span-2 lg:col-span-4"} style={{ color: V.suave }}>Motivo<input className={SEL + " w-full"} maxLength={500} value={c.motivo || ""} placeholder="Ej.: Inasistencia reiterada y bajo desempeño en Ética" onChange={s("motivo")} /></label>
        <label className={L + " sm:col-span-2"} style={{ color: V.suave }}>Compromiso del acudiente<textarea rows={3} maxLength={2000} className={SEL + " w-full"} value={c.compromiso_acudiente || ""} onChange={s("compromiso_acudiente")} /></label>
        <label className={L + " sm:col-span-2"} style={{ color: V.suave }}>Compromiso del estudiante<textarea rows={3} maxLength={2000} className={SEL + " w-full"} value={c.compromiso_estudiante || ""} onChange={s("compromiso_estudiante")} /></label>
        <label className={L + " sm:col-span-2 lg:col-span-4"} style={{ color: V.suave }}>Observaciones (opcional)<textarea rows={2} maxLength={2000} className={SEL + " w-full"} value={c.observaciones || ""} onChange={s("observaciones")} /></label>
      </div>
      <div className="flex gap-2 mt-3"><button className={BTN} style={{ background: V.verde }} disabled={ocupado} onClick={() => onGuardar(c)}>Guardar</button><button className={BTN2} onClick={onCancelar}>Cancelar</button></div>
    </div>
  );
}

export function VistaCompromisos({ grados = [], gradoActivo }) {
  const [gradoId, setGradoId] = useState(gradoActivo || grados[0]?.id || ""), [estudiantes, setEstudiantes] = useState([]), [lista, setLista] = useState([]), [estado, setEstado] = useState("abiertos"), [q, setQ] = useState("");
  const [form, setForm] = useState(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false), [imprimir, setImprimir] = useState(null), [institucion, setInstitucion] = useState(null), [docente, setDocente] = useState("");

  useEffect(() => {
    api.fetchInstitucion().then(setInstitucion).catch(() => {});
    supabase.auth.getUser().then(async ({ data }) => { const id = data?.user?.id; if (!id) return; const { data: p } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(p?.nombre || ""); }).catch(() => {});
  }, []);
  const cargar = useCallback(async () => {
    if (!gradoId) return;
    try { const es = await api.fetchEstudiantesPorGrado(gradoId); setEstudiantes(es); setLista(await fetchCompromisos(es.map((e) => e.id))); setError(""); } catch (e) { setError(errorInformes(e)); }
  }, [gradoId]);
  useEffect(() => { cargar(); }, [cargar]);

  const nombre = (id) => estudiantes.find((e) => String(e.id) === String(id))?.nombre || "";
  const grupoTxt = grados.find((g) => String(g.id) === String(gradoId))?.nombre || gradoId;
  const h = hoy();
  const visibles = useMemo(() => lista.filter((c) => (estado === "todos" || (estado === "abiertos" ? c.estado === "pendiente" || c.estado === "en_seguimiento" : c.estado === estado)) && (!q || nombre(c.estudiante_id).toLowerCase().includes(q.toLowerCase()))), [lista, estado, q, estudiantes]);
  const venc = lista.filter((c) => ["vencido", "hoy"].includes(alertaSeguimiento(c, h).key)).length, prox = lista.filter((c) => alertaSeguimiento(c, h).key === "proximo").length;

  const ok = async (fn, msg) => { setError(""); setAviso(""); setOcupado(true); try { await fn(); await cargar(); if (msg) setAviso(msg); } catch (e) { setError(errorInformes(e)); } setOcupado(false); };
  const exportar = () => descargarXLSX(`Compromisos_${grupoTxt}`, [{ nombre: "Compromisos", columnas: [{ t: "Estudiante", k: "e", w: 34 }, { t: "Fecha", k: "f", w: 12 }, { t: "Acudiente", k: "a", w: 28 }, { t: "Motivo", k: "m", w: 40 }, { t: "Compromiso acudiente", k: "ca", w: 44 }, { t: "Compromiso estudiante", k: "ce", w: 44 }, { t: "Seguimiento", k: "s", w: 12 }, { t: "Estado", k: "es", w: 14 }, { t: "Firmado", k: "fi", w: 9 }],
    filas: visibles.map((c) => ({ e: nombre(c.estudiante_id), f: fechaCo(c.fecha), a: c.acudiente_nombre || "", m: c.motivo, ca: c.compromiso_acudiente || "", ce: c.compromiso_estudiante || "", s: fechaCo(c.fecha_seguimiento), es: infoEstadoComp(c.estado).label, fi: c.firmado ? "Sí" : "No" })) }]);

  return (
    <div>
      <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Grupo<br /><select className={SEL} value={gradoId} onChange={(e) => setGradoId(e.target.value)}>{grados.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Estado<br /><select className={SEL} value={estado} onChange={(e) => setEstado(e.target.value)}><option value="abiertos">Abiertos</option><option value="todos">Todos</option>{ESTADOS_COMP.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Buscar<br /><input className={SEL} value={q} placeholder="Estudiante…" onChange={(e) => setQ(e.target.value)} /></label>
        <div className="flex gap-2 ml-auto flex-wrap"><button className={BTN2} disabled={!visibles.length} onClick={exportar}>⬇️ Excel</button><button className={BTN} style={{ background: V.verde }} onClick={() => setForm({})}>+ Nuevo compromiso</button></div>
      </div>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      <div className="grid grid-cols-3 gap-2 mb-4">{[["Seguimiento vencido u hoy", venc, V.rojo], ["Próximos 7 días", prox, V.ambar], ["Total", lista.length, V.tinta]].map(([t, v, c]) => <div key={t} className="rounded-2xl bg-white p-3 text-center" style={CAJA}><div className="text-2xl font-bold" style={{ color: c }}>{v}</div><div className="text-[11px] font-semibold" style={{ color: V.suave }}>{t}</div></div>)}</div>
      {form && <Formulario key={form.id || "nuevo"} inicial={form} estudiantes={estudiantes} ocupado={ocupado} onCancelar={() => setForm(null)} onGuardar={(c) => ok(async () => { await guardarCompromiso(c); setForm(null); }, "Compromiso guardado.")} />}
      <div className="grid gap-3">
        {visibles.map((c) => { const al = alertaSeguimiento(c, h), est = infoEstadoComp(c.estado); return (
          <div key={c.id} className="rounded-2xl bg-white p-4" style={CAJA}>
            <div className="flex flex-wrap items-center gap-2 mb-1"><span className="font-bold" style={{ color: V.tinta }}>{nombre(c.estudiante_id)}</span><span className="text-xs" style={{ color: V.suave }}>{fechaCo(c.fecha)}</span><span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: V.menta, color: est.color }}>{est.label}</span>{c.firmado && <span className="text-[11px] font-bold" style={{ color: V.verde }}>✍️ Firmado</span>}<span className="text-xs font-bold ml-auto" style={{ color: al.color }}>{al.label}{c.fecha_seguimiento ? ` · ${fechaCo(c.fecha_seguimiento)}` : ""}</span></div>
            <div className="text-sm" style={{ color: V.tinta }}><b>Motivo:</b> {c.motivo}</div>
            <div className="grid sm:grid-cols-2 gap-2 text-xs mt-1" style={{ color: V.suave }}><div><b>Acudiente{c.acudiente_nombre ? ` (${c.acudiente_nombre})` : ""}:</b> {c.compromiso_acudiente || "—"}</div><div><b>Estudiante:</b> {c.compromiso_estudiante || "—"}</div></div>
            <div className="flex gap-2 flex-wrap mt-2">
              {c.estado !== "cumplido" ? <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstadoComp(c.id, "cumplido"), "Marcado como cumplido.")}>✓ Cumplido</button> : <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstadoComp(c.id, "en_seguimiento"))}>↩ Reabrir</button>}
              <button className={BTN2} onClick={() => setImprimir(c)}>🖨️ Formato para firmar</button><button className={BTN2} onClick={() => setForm(c)}>✏️ Modificar</button>
              <button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => { if (window.confirm("¿Eliminar este compromiso?")) ok(() => eliminarCompromiso(c.id), "Compromiso eliminado."); }}>🗑️ Eliminar</button>
            </div>
          </div>); })}
        {visibles.length === 0 && <div className="rounded-2xl bg-white p-4 text-xs" style={{ ...CAJA, color: V.suave }}>No hay compromisos con estos filtros.</div>}
      </div>
      {imprimir && <ImpresionPortal onFin={() => setImprimir(null)}><HojaCompromiso institucion={institucion} docente={docente} estudiante={nombre(imprimir.estudiante_id)} curso={grupoTxt} c={imprimir} estadoTxt={infoEstadoComp(imprimir.estado).label} /></ImpresionPortal>}
    </div>
  );
}
