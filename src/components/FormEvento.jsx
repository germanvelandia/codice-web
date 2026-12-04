// Formulario de un pendiente de la agenda (crear / modificar). Lo usan la Agenda y el Calendario mensual.
import React, { useState } from "react";
import { TIPOS, PRIORIDADES, ESTADOS } from "../lib/agendaApi";
import { V, SEL, BTN, BTN2 } from "./FiltroPlan";

export function FormEvento({ inicial, grados = [], onGuardar, onCancelar, ocupado }) {
  const [e, setE] = useState({ tipo: "recordatorio", prioridad: "media", estado: "pendiente", ...inicial });
  const c = (k) => (ev) => setE({ ...e, [k]: ev.target.value });
  const L = "text-xs font-semibold block";
  return (
    <div className="rounded-2xl bg-white p-4 mb-4" style={{ border: `2px solid ${V.verde}` }}>
      <div className="font-bold mb-2" style={{ color: V.tinta }}>{e.id ? "Modificar pendiente" : "Nuevo pendiente"}</div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className={L} style={{ color: V.suave }}>Fecha<input type="date" className={SEL + " w-full"} value={e.fecha || ""} onChange={c("fecha")} /></label>
        <label className={L} style={{ color: V.suave }}>Hora (opcional)<input type="time" className={SEL + " w-full"} value={(e.hora || "").slice(0, 5)} onChange={c("hora")} /></label>
        <label className={L} style={{ color: V.suave }}>Tipo<select className={SEL + " w-full"} value={e.tipo} onChange={c("tipo")}>{TIPOS.map((t) => <option key={t.key} value={t.key}>{t.icono} {t.label}</option>)}</select></label>
        <label className={L} style={{ color: V.suave }}>Grupo (opcional)<select className={SEL + " w-full"} value={e.grupo || ""} onChange={c("grupo")}><option value="">Todos / ninguno</option>{grados.map((g) => <option key={g.id} value={String(g.id)}>{g.nombre || g.id}</option>)}</select></label>
        <label className={L + " sm:col-span-2"} style={{ color: V.suave }}>Título<input className={SEL + " w-full"} maxLength={200} value={e.titulo || ""} placeholder="Ej.: Reunión de área, cierre de notas P4…" onChange={c("titulo")} /></label>
        <label className={L} style={{ color: V.suave }}>Prioridad<select className={SEL + " w-full"} value={e.prioridad} onChange={c("prioridad")}>{PRIORIDADES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
        <label className={L} style={{ color: V.suave }}>Estado<select className={SEL + " w-full"} value={e.estado} onChange={c("estado")}>{ESTADOS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
        <label className={L + " sm:col-span-2 lg:col-span-4"} style={{ color: V.suave }}>Notas (opcional)<textarea rows={2} maxLength={2000} className={SEL + " w-full"} value={e.notas || ""} onChange={c("notas")} /></label>
      </div>
      <div className="flex gap-2 mt-3">
        <button className={BTN} style={{ background: V.verde }} disabled={ocupado} onClick={() => onGuardar(e)}>Guardar</button>
        <button className={BTN2} onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  );
}
