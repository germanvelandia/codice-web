// Portada del módulo 5 · Agenda docente: para qué sirve, qué registras, qué obtienes y los próximos eventos.
import React, { useEffect, useState } from "react";
import { fetchProximos, alertaDe, infoTipo, errorAgenda } from "../lib/agendaApi";
import { fechaCo, diaDe } from "../components/FiltroPlan";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const ENTRADAS = [
  { key: "agenda", icono: "📅", titulo: "Agenda", texto: "Lista de pendientes con días restantes y alertas de vencido, hoy y próximo." },
  { key: "agendacalendario", icono: "🗓️", titulo: "Calendario mensual", texto: "Tu mes completo: ve qué hay cada día y agrega un pendiente con un clic." },
];
const BLOQUES = [
  { t: "Para qué sirve", c: "Reúne en un solo lugar reuniones, entregas, cierres de notas, tareas y recordatorios." },
  { t: "Usted registra", c: "Fecha, hora, tipo, título, grupo, prioridad y estado de cada pendiente." },
  { t: "Obtiene", c: "Días restantes, alertas (vencido, hoy, próximo), calendario mensual y los próximos eventos en esta portada." },
];

export function VistaAgendaPortada({ onIrA }) {
  const [prox, setProx] = useState(null), [error, setError] = useState("");
  useEffect(() => { fetchProximos(6).then(setProx).catch((e) => { setProx([]); setError(errorAgenda(e)); }); }, []);
  return (
    <div>
      <div className="grid gap-3 md:grid-cols-3 mb-5">
        {BLOQUES.map((b) => (
          <div key={b.t} className="rounded-2xl bg-white p-4" style={CAJA}>
            <div className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: V.verde }}>{b.t}</div>
            <p className="text-sm leading-snug" style={{ color: V.tinta }}>{b.c}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 min-w-0 rounded-2xl bg-white p-4" style={CAJA}>
          <div className="flex items-center justify-between mb-2"><div className="font-bold" style={{ color: V.tinta }}>Próximos eventos</div><button className="text-xs font-bold" style={{ color: V.verde }} onClick={() => onIrA && onIrA("agenda")}>Ver agenda →</button></div>
          {error && <p className="text-xs text-rose-700">{error}</p>}
          {prox === null && <p className="text-xs" style={{ color: V.suave }}>Cargando…</p>}
          {prox && prox.length === 0 && !error && <p className="text-xs" style={{ color: V.suave }}>No tienes pendientes en los próximos 60 días.</p>}
          {prox && prox.map((e) => { const t = infoTipo(e.tipo), a = alertaDe(e); return (
            <div key={e.id} className="flex items-center gap-3 border-t py-2" style={{ borderColor: V.borde }}>
              <span className="text-lg">{t.icono}</span>
              <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate" style={{ color: V.tinta }}>{e.titulo}</div><div className="text-[11px]" style={{ color: V.suave }}>{t.label} · {diaDe(e.fecha)} {fechaCo(e.fecha)}{e.hora ? ` · ${e.hora.slice(0, 5)}` : ""}</div></div>
              <span className="text-xs font-bold whitespace-nowrap" style={{ color: a.color }}>{a.label}</span>
            </div>); })}
        </div>
        <div className="grid gap-3 content-start min-w-0">
          {ENTRADAS.map((e, i) => (
            <button key={e.key} onClick={() => onIrA && onIrA(e.key)} className="text-left rounded-2xl bg-white p-4 hover:-translate-y-0.5 transition" style={CAJA}>
              <div className="flex items-center gap-2 mb-1.5"><span className="w-9 h-9 rounded-xl grid place-items-center text-xl" style={{ background: V.menta }}>{e.icono}</span><span className="text-[11px] font-bold" style={{ color: V.suave }}>{i + 1}</span><span className="font-bold" style={{ color: V.tinta }}>{e.titulo}</span></div>
              <p className="text-xs leading-snug" style={{ color: V.suave }}>{e.texto}</p><div className="text-xs font-bold mt-2" style={{ color: V.verde }}>Abrir →</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
