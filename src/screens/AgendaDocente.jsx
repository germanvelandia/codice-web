// Agenda: lista de pendientes con días restantes y alerta (vencido / hoy / próximo). Crear, modificar, marcar hecho, eliminar. PDF y Excel.
import React, { useEffect, useMemo, useState, useCallback } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { fetchEventos, guardarEvento, cambiarEstado, eliminarEvento, alertaDe, infoTipo, infoPrioridad, TIPOS, ESTADOS, hoy, sumarDias, errorAgenda } from "../lib/agendaApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaAsistencia } from "../components/HojaAsistencia";
import { FormEvento } from "../components/FormEvento";
import { fechaCo, diaDe, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

export function VistaAgenda({ grados = [] }) {
  const [desde, setDesde] = useState(sumarDias(hoy(), -30)), [hasta, setHasta] = useState(sumarDias(hoy(), 120)), [tipo, setTipo] = useState(""), [estado, setEstado] = useState("abiertos");
  const [eventos, setEventos] = useState([]), [form, setForm] = useState(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false), [imprimir, setImprimir] = useState(false);
  const [institucion, setInstitucion] = useState(null), [docente, setDocente] = useState("");

  useEffect(() => {
    api.fetchInstitucion().then(setInstitucion).catch(() => {});
    supabase.auth.getUser().then(async ({ data }) => { const id = data?.user?.id; if (!id) return; const { data: p } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(p?.nombre || ""); }).catch(() => {});
    try { const x = JSON.parse(sessionStorage.getItem("agenda_nuevo") || "null"); sessionStorage.removeItem("agenda_nuevo"); if (x?.fecha) setForm({ fecha: x.fecha }); } catch (e) { /* sin sesión de navegador */ }
  }, []);
  const cargar = useCallback(async () => { try { setEventos(await fetchEventos({ desde, hasta })); } catch (e) { setError(errorAgenda(e)); } }, [desde, hasta]);
  useEffect(() => { cargar(); }, [cargar]);

  const nombreGrupo = (id) => (id ? grados.find((g) => String(g.id) === String(id))?.nombre || id : "");
  const visibles = useMemo(() => eventos.filter((e) => (!tipo || e.tipo === tipo) && (estado === "todos" || (estado === "abiertos" ? e.estado === "pendiente" || e.estado === "aplazado" : e.estado === estado))), [eventos, tipo, estado]);
  const h = hoy();
  const cuenta = useMemo(() => { const c = { vencido: 0, hoy: 0, proximo: 0 }; eventos.forEach((e) => { const a = alertaDe(e, h).key; if (c[a] !== undefined && e.estado !== "aplazado") c[a]++; }); return c; }, [eventos, h]);

  const ok = async (fn, msg) => { setError(""); setAviso(""); setOcupado(true); try { await fn(); await cargar(); if (msg) setAviso(msg); } catch (e) { setError(errorAgenda(e)); } setOcupado(false); };
  const guardar = (e) => ok(async () => { await guardarEvento(e); setForm(null); }, "Pendiente guardado.");
  const quitar = (e) => { if (!window.confirm(`¿Eliminar "${e.titulo}"?`)) return; ok(() => eliminarEvento(e.id), "Pendiente eliminado."); };

  const columnas = [
    { t: "Fecha", izq: true, get: (e) => `${diaDe(e.fecha)} ${fechaCo(e.fecha)}${e.hora ? " " + e.hora.slice(0, 5) : ""}` }, { t: "Tipo", get: (e) => infoTipo(e.tipo).label }, { t: "Título", izq: true, get: (e) => e.titulo },
    { t: "Grupo", get: (e) => nombreGrupo(e.grupo) }, { t: "Prioridad", get: (e) => infoPrioridad(e.prioridad).label }, { t: "Estado", get: (e) => ESTADOS.find((s) => s.key === e.estado)?.label }, { t: "Alerta", get: (e) => alertaDe(e, h).label, color: (e) => alertaDe(e, h).color },
  ];
  const exportar = () => descargarXLSX(`Agenda_${hoy()}`, [{ nombre: "Agenda", columnas: [{ t: "Fecha", k: "fecha", w: 12 }, { t: "Hora", k: "hora", w: 8 }, { t: "Tipo", k: "tipo", w: 16 }, { t: "Título", k: "titulo", w: 44 }, { t: "Grupo", k: "grupo", w: 12 }, { t: "Prioridad", k: "prioridad", w: 10 }, { t: "Estado", k: "estado", w: 12 }, { t: "Días restantes", k: "dias", w: 14 }, { t: "Notas", k: "notas", w: 40 }],
    filas: visibles.map((e) => ({ fecha: fechaCo(e.fecha), hora: (e.hora || "").slice(0, 5), tipo: infoTipo(e.tipo).label, titulo: e.titulo, grupo: nombreGrupo(e.grupo), prioridad: infoPrioridad(e.prioridad).label, estado: ESTADOS.find((s) => s.key === e.estado)?.label, dias: alertaDe(e, h).d ?? "", notas: e.notas || "" })) }]);

  return (
    <div>
      <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Desde<br /><input type="date" className={SEL} value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Hasta<br /><input type="date" className={SEL} value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Tipo<br /><select className={SEL} value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos</option>{TIPOS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Estado<br /><select className={SEL} value={estado} onChange={(e) => setEstado(e.target.value)}><option value="abiertos">Abiertos</option><option value="todos">Todos</option>{ESTADOS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</select></label>
        <div className="flex gap-2 ml-auto flex-wrap">
          <button className={BTN2} disabled={!visibles.length} onClick={exportar}>⬇️ Excel</button>
          <button className={BTN2} disabled={!visibles.length} onClick={() => setImprimir(true)}>🖨️ PDF</button>
          <button className={BTN} style={{ background: V.verde }} onClick={() => setForm({ fecha: hoy() })}>+ Nuevo pendiente</button>
        </div>
      </div>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[["Vencidos", cuenta.vencido, V.rojo], ["Hoy", cuenta.hoy, "#c2680c"], ["Próximos 7 días", cuenta.proximo, V.ambar]].map(([t, v, c]) => <div key={t} className="rounded-2xl bg-white p-3 text-center" style={CAJA}><div className="text-2xl font-bold" style={{ color: c }}>{v}</div><div className="text-[11px] font-semibold" style={{ color: V.suave }}>{t}</div></div>)}
      </div>
      {form && <FormEvento key={form.id || "nuevo"} inicial={form} grados={grados} ocupado={ocupado} onGuardar={guardar} onCancelar={() => setForm(null)} />}
      {/* Celular: tarjetas, una por pendiente */}
      <div className="md:hidden grid gap-2">
        {visibles.map((e) => { const t = infoTipo(e.tipo), a = alertaDe(e, h), hecho = e.estado === "hecho" || e.estado === "cancelado"; return (
          <div key={e.id} className="rounded-2xl bg-white p-3" style={{ ...CAJA, opacity: hecho ? 0.65 : 1 }}>
            <div className="flex items-center justify-between gap-2 text-xs"><span className="font-bold" style={{ color: t.color }}>{t.icono} {t.label}</span><span className="font-bold" style={{ color: a.color }}>{a.label}</span></div>
            <div className="font-semibold mt-1" style={{ color: V.tinta, textDecoration: hecho ? "line-through" : "none" }}>{e.titulo}</div>
            <div className="text-xs mt-0.5" style={{ color: V.suave }}>{diaDe(e.fecha)} {fechaCo(e.fecha)}{e.hora ? ` · ${e.hora.slice(0, 5)}` : ""}{nombreGrupo(e.grupo) ? ` · ${nombreGrupo(e.grupo)}` : ""} · <span style={{ color: infoPrioridad(e.prioridad).color }}>{infoPrioridad(e.prioridad).label}</span></div>
            {e.notas && <div className="text-xs mt-1" style={{ color: V.suave }}>{e.notas}</div>}
            <div className="flex gap-1.5 flex-wrap mt-2">
              {e.estado !== "hecho" ? <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstado(e.id, "hecho"))}>✓ Hecho</button> : <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstado(e.id, "pendiente"))}>↩ Reabrir</button>}
              <button className={BTN2} onClick={() => setForm(e)}>✏️ Modificar</button><button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => quitar(e)}>🗑️ Eliminar</button>
            </div>
          </div>); })}
        {visibles.length === 0 && <div className="rounded-2xl bg-white p-4 text-xs" style={{ ...CAJA, color: V.suave }}>No hay pendientes con estos filtros.</div>}
      </div>
      <div className="hidden md:block rounded-2xl bg-white p-3 overflow-x-auto" style={CAJA}>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs" style={{ color: V.suave }}><th className="py-1 pr-2">Fecha</th><th>Tipo</th><th>Título</th><th>Grupo</th><th>Prioridad</th><th>Alerta</th><th /></tr></thead>
          <tbody>
            {visibles.map((e) => { const t = infoTipo(e.tipo), a = alertaDe(e, h), hecho = e.estado === "hecho" || e.estado === "cancelado"; return (
              <tr key={e.id} className="border-t" style={{ borderColor: V.borde, opacity: hecho ? 0.6 : 1 }}>
                <td className="py-2 pr-2 whitespace-nowrap">{diaDe(e.fecha).slice(0, 3)} {fechaCo(e.fecha)}{e.hora ? <span style={{ color: V.suave }}> · {e.hora.slice(0, 5)}</span> : ""}</td>
                <td className="whitespace-nowrap"><span style={{ color: t.color }}>{t.icono} {t.label}</span></td>
                <td className="font-semibold pr-2" style={{ color: V.tinta, textDecoration: hecho ? "line-through" : "none" }}>{e.titulo}{e.notas && <div className="text-[11px] font-normal" style={{ color: V.suave }}>{e.notas}</div>}</td>
                <td>{nombreGrupo(e.grupo)}</td><td style={{ color: infoPrioridad(e.prioridad).color }}>{infoPrioridad(e.prioridad).label}</td>
                <td className="font-bold whitespace-nowrap" style={{ color: a.color }}>{a.label}</td>
                <td className="text-right whitespace-nowrap">
                  {e.estado !== "hecho" ? <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstado(e.id, "hecho"))}>✓ Hecho</button> : <button className={BTN2} disabled={ocupado} onClick={() => ok(() => cambiarEstado(e.id, "pendiente"))}>↩ Reabrir</button>}{" "}
                  <button className={BTN2} onClick={() => setForm(e)}>✏️ Modificar</button>{" "}<button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => quitar(e)}>🗑️ Eliminar</button>
                </td>
              </tr>); })}
            {visibles.length === 0 && <tr><td colSpan={7} className="py-4 text-xs" style={{ color: V.suave }}>No hay pendientes con estos filtros.</td></tr>}
          </tbody>
        </table>
      </div>
      {imprimir && <ImpresionPortal onFin={() => setImprimir(false)}><HojaAsistencia institucion={institucion} docente={docente} titulo="AGENDA DOCENTE" subtitulo={`${fechaCo(desde)} a ${fechaCo(hasta)}`} linea={<><b>Docente:</b> {docente} &nbsp; <b>Generada:</b> {fechaCo(h)}</>} columnas={columnas} filas={visibles} /></ImpresionPortal>}
    </div>
  );
}
