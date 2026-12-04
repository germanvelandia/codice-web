// Calendario mensual de la agenda: ver los pendientes de cada día y agregar uno al hacer clic en un día.
import React, { useEffect, useState, useCallback } from "react";
import { fetchEventos, guardarEvento, cambiarEstado, eliminarEvento, alertaDe, infoTipo, hoy, errorAgenda } from "../lib/agendaApi";
import { FormEvento } from "../components/FormEvento";
import { fechaCo, Aviso, V, CAJA, BTN, BTN2 } from "../components/FiltroPlan";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const SEM = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const iso = (a, m, d) => `${a}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function VistaAgendaCalendario({ grados = [] }) {
  const h = hoy(), [a0, m0] = [Number(h.slice(0, 4)), Number(h.slice(5, 7)) - 1];
  const [anio, setAnio] = useState(a0), [mes, setMes] = useState(m0), [dia, setDia] = useState(h), [eventos, setEventos] = useState([]), [form, setForm] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const cargar = useCallback(async () => { try { setEventos(await fetchEventos({ desde: iso(anio, mes, 1), hasta: iso(anio, mes, 31) })); setError(""); } catch (e) { setError(errorAgenda(e)); } }, [anio, mes]);
  useEffect(() => { cargar(); }, [cargar]);

  const primero = (new Date(anio, mes, 1).getDay() + 6) % 7, nDias = new Date(anio, mes + 1, 0).getDate();
  const celdas = [...Array(primero).fill(null), ...Array.from({ length: nDias }, (_, i) => i + 1)];
  const porDia = {}; eventos.forEach((e) => { (porDia[e.fecha] = porDia[e.fecha] || []).push(e); });
  const mover = (n) => { const d = new Date(anio, mes + n, 1); setAnio(d.getFullYear()); setMes(d.getMonth()); };
  const ok = async (fn) => { setOcupado(true); setError(""); try { await fn(); await cargar(); } catch (e) { setError(errorAgenda(e)); } setOcupado(false); };
  const delDia = porDia[dia] || [];

  return (
    <div>
      <Aviso>{error}</Aviso>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl bg-white p-4" style={CAJA}>
          <div className="flex items-center justify-between mb-3">
            <button className={BTN2} onClick={() => mover(-1)}>←</button>
            <div className="font-bold" style={{ color: V.tinta }}>{MESES[mes]} {anio}</div>
            <div className="flex gap-2"><button className={BTN2} onClick={() => { setAnio(a0); setMes(m0); setDia(h); }}>Hoy</button><button className={BTN2} onClick={() => mover(1)}>→</button></div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold mb-1" style={{ color: V.suave }}>{SEM.map((s) => <div key={s}>{s}</div>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {celdas.map((d, i) => { if (!d) return <div key={i} />; const f = iso(anio, mes, d), ev = porDia[f] || [], sel = f === dia, esHoy = f === h; return (
              <button key={i} onClick={() => setDia(f)} className="rounded-lg p-1 text-left min-h-[58px] align-top" style={{ border: `1px solid ${sel ? V.verde : V.borde}`, background: sel ? V.menta : "#fff", outline: esHoy ? `2px solid ${V.ambar}` : "none" }}>
                <div className="text-xs font-bold" style={{ color: V.tinta }}>{d}</div>
                <div className="flex flex-wrap gap-0.5 mt-0.5">{ev.slice(0, 6).map((e) => <span key={e.id} title={e.titulo} className="w-2 h-2 rounded-full" style={{ background: e.estado === "hecho" || e.estado === "cancelado" ? "#c5cdc9" : infoTipo(e.tipo).color }} />)}</div>
                {ev.length > 0 && <div className="text-[10px] mt-0.5" style={{ color: V.suave }}>{ev.length} pend.</div>}
              </button>); })}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 text-[11px]" style={{ color: V.suave }}>{["reunion", "entrega", "cierre_notas", "tarea", "recordatorio"].map((k) => <span key={k}><span className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: infoTipo(k).color }} />{infoTipo(k).label}</span>)}</div>
        </div>
        <div className="rounded-2xl bg-white p-4" style={CAJA}>
          <div className="flex items-center justify-between mb-2"><div className="font-bold" style={{ color: V.tinta }}>{fechaCo(dia)}</div><button className={BTN} style={{ background: V.verde }} onClick={() => setForm({ fecha: dia })}>+ Agregar</button></div>
          {delDia.length === 0 && <p className="text-xs" style={{ color: V.suave }}>Sin pendientes este día.</p>}
          {delDia.map((e) => { const t = infoTipo(e.tipo), al = alertaDe(e, h); return (
            <div key={e.id} className="border-t py-2" style={{ borderColor: V.borde }}>
              <div className="text-sm font-semibold" style={{ color: V.tinta, textDecoration: e.estado === "hecho" ? "line-through" : "none" }}>{t.icono} {e.titulo}</div>
              <div className="text-[11px]" style={{ color: V.suave }}>{t.label}{e.hora ? ` · ${e.hora.slice(0, 5)}` : ""} · <span style={{ color: al.color, fontWeight: 700 }}>{al.label}</span></div>
              <div className="flex gap-1 mt-1 flex-wrap">
                <button className={BTN2 + " !text-xs"} disabled={ocupado} onClick={() => ok(() => cambiarEstado(e.id, e.estado === "hecho" ? "pendiente" : "hecho"))}>{e.estado === "hecho" ? "↩ Reabrir" : "✓ Hecho"}</button>
                <button className={BTN2 + " !text-xs"} onClick={() => setForm(e)}>✏️ Modificar</button>
                <button className={BTN2 + " !text-xs"} style={{ color: V.rojo }} disabled={ocupado} onClick={() => { if (window.confirm(`¿Eliminar "${e.titulo}"?`)) ok(() => eliminarEvento(e.id)); }}>🗑️</button>
              </div>
            </div>); })}
        </div>
      </div>
      {form && <div className="mt-4"><FormEvento key={form.id || form.fecha} inicial={form} grados={grados} ocupado={ocupado} onGuardar={(e) => ok(async () => { await guardarEvento(e); setForm(null); })} onCancelar={() => setForm(null)} /></div>}
    </div>
  );
}
