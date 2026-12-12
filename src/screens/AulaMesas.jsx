import React, { useEffect, useRef, useState } from "react";
import { useDocClave, aviso, sonido } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const COLORES = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#8b5cf6", "#ec4899", "#64748b"];
const RAZONES = ["Participar", "Ayudar a un compañero", "Entregar a tiempo", "Trabajar en equipo"];
const INICIAL = {
  mesas: Array.from({ length: 6 }, (_, i) => ({ id: `m${i + 1}`, nombre: `Mesa ${i + 1}`, color: COLORES[i] })),
  meta: 20, premio: "¡Premio sorpresa para la mesa ganadora!", historial: [], semana: null, resumenes: [], celebradas: [],
};
const hoy = () => new Date().toISOString();
const fechaCorta = (iso) => { try { return new Date(iso).toLocaleString("es-CO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (_) { return ""; } };

// Tablero de puntos positivos por mesa. Solo suma; el historial permite deshacer el último punto.
export function AulaMesas() {
  const [d, cambiar, estado] = useDocClave("mesas", "principal", "Puntos por mesa", INICIAL);
  const [pidiendo, setPidiendo] = useState(null), [libre, setLibre] = useState(""), [config, setConfig] = useState(false), [fiesta, setFiesta] = useState(null), [verHist, setVerHist] = useState(false), [confirmaSemana, setConfirmaSemana] = useState(false);
  const caja = useRef(null);
  if (!d) return <p className="text-sm text-slate-500">Cargando…</p>;
  const puntos = (id) => d.historial.filter((h) => h.mesa === id).length;
  const ordenadas = [...d.mesas].sort((a, b) => puntos(b.id) - puntos(a.id));

  const sumar = (mesa, razon) => {
    const r = String(razon || "").trim().slice(0, 80); if (!r) return;
    cambiar((x) => {
      const historial = [...x.historial, { t: hoy(), mesa: mesa.id, razon: r }].slice(-3000);
      const total = historial.filter((h) => h.mesa === mesa.id).length;
      let celebradas = x.celebradas;
      if (x.meta > 0 && total >= x.meta && !x.celebradas.includes(mesa.id)) { celebradas = [...x.celebradas, mesa.id]; setTimeout(() => { setFiesta(mesa); sonido("ok"); }, 50); }
      return { ...x, historial, celebradas };
    });
    setPidiendo(null); setLibre(""); sonido("pop");
  };
  const deshacer = () => cambiar((x) => { if (!x.historial.length) return x; const h = x.historial[x.historial.length - 1]; const historial = x.historial.slice(0, -1); const celebradas = x.celebradas.filter((id) => id !== h.mesa || historial.filter((q) => q.mesa === id).length >= x.meta); return { ...x, historial, celebradas }; });
  const nuevaSemana = () => {
    cambiar((x) => {
      const res = { cierre: hoy(), inicio: x.historial[0]?.t || null, meta: x.meta, mesas: x.mesas.map((m) => ({ nombre: m.nombre, puntos: x.historial.filter((h) => h.mesa === m.id).length })) };
      return { ...x, resumenes: [res, ...x.resumenes].slice(0, 30), historial: [], celebradas: [] };
    }); setConfirmaSemana(false);
  };
  const editarMesa = (id, campo, v) => cambiar((x) => ({ ...x, mesas: x.mesas.map((m) => (m.id === id ? { ...m, [campo]: campo === "nombre" ? v.slice(0, 30) : v } : m)) }));
  const pantalla = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await caja.current?.requestFullscreen(); } catch (_) { /* no disponible */ } };

  return (
    <div ref={caja} className="rounded-3xl p-3 sm:p-5 space-y-3" style={{ background: AMARILLO, color: "#000" }}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl sm:text-2xl font-black">🏆 Puntos positivos</h2>
        <span className="rounded-full bg-black text-[#FFFD74] px-3 py-1 text-sm font-bold">Meta semanal: {d.meta} · Premio: {d.premio}</span>
        <span className="text-xs font-bold ml-auto">{aviso[estado]}</span>
        <button onClick={deshacer} disabled={!d.historial.length} className="rounded-xl border-2 border-black bg-white px-4 py-2.5 font-extrabold disabled:opacity-40">↩ Deshacer último</button>
        <button onClick={() => setVerHist((v) => !v)} className="rounded-xl border-2 border-black bg-white px-4 py-2.5 font-extrabold">📜 Historial</button>
        <button onClick={() => setConfig((v) => !v)} className="rounded-xl border-2 border-black bg-white px-4 py-2.5 font-extrabold">⚙️ Ajustes</button>
        <button onClick={pantalla} className="rounded-xl border-2 border-black bg-white px-4 py-2.5 font-extrabold">⛶ Proyectar</button>
      </div>
      {estado === "sinsql" && <p role="alert" className="rounded-xl bg-white border-2 border-black p-2 text-sm font-bold">Falta correr el SQL 181 en Supabase para guardar los puntos.</p>}

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {ordenadas.map((m, i) => {
          const p = puntos(m.id), pct = d.meta > 0 ? Math.min(100, (p / d.meta) * 100) : 0;
          return (
            <div key={m.id} className="rounded-3xl bg-black p-4 text-white shadow-lg" style={{ borderTop: `14px solid ${m.color}` }}>
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-black text-2xl sm:text-3xl break-words min-w-0">{i === 0 && p > 0 ? "👑 " : ""}{m.nombre}</div>
                <div className="font-black tabular-nums" style={{ fontSize: "clamp(2.8rem,8vw,4.5rem)", color: AMARILLO, lineHeight: 1 }}>{p}</div>
              </div>
              <div className="my-2 h-3 rounded-full bg-white/20 overflow-hidden"><div className="h-full" style={{ width: `${pct}%`, background: m.color }} /></div>
              <button onClick={() => setPidiendo(m)} className="w-full rounded-2xl font-black text-2xl sm:text-3xl py-5" style={{ background: AMARILLO, color: "#000" }} aria-label={`Sumar un punto a ${m.nombre}`}>+1</button>
            </div>
          );
        })}
      </div>

      {pidiendo && (
        <div className="fixed inset-0 z-[90] bg-black/70 flex items-end sm:items-center justify-center p-3" role="dialog" aria-modal="true" onClick={() => setPidiendo(null)}>
          <div className="w-full max-w-xl rounded-3xl p-4 space-y-2" style={{ background: AMARILLO }} onClick={(e) => e.stopPropagation()}>
            <b className="text-xl block">+1 para {pidiendo.nombre}: ¿por qué?</b>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RAZONES.map((r) => <button key={r} onClick={() => sumar(pidiendo, r)} className="rounded-2xl bg-black text-[#FFFD74] font-extrabold text-lg py-4 px-3">{r}</button>)}
            </div>
            <div className="flex gap-2">
              <input value={libre} onChange={(e) => setLibre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sumar(pidiendo, libre)} maxLength={80} placeholder="Otra razón…" className="flex-1 min-w-0 rounded-2xl border-2 border-black px-3 py-3 text-base" />
              <button onClick={() => sumar(pidiendo, libre)} disabled={!libre.trim()} className="rounded-2xl bg-black text-[#FFFD74] font-extrabold px-5 disabled:opacity-40">Sumar</button>
            </div>
            <button onClick={() => setPidiendo(null)} className="w-full rounded-2xl border-2 border-black bg-white font-bold py-3">Cancelar</button>
          </div>
        </div>
      )}

      {config && (
        <div className="rounded-2xl bg-white border-2 border-black p-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm font-bold">Meta semanal (puntos por mesa)<input type="number" min="0" max="999" value={d.meta} onChange={(e) => cambiar((x) => ({ ...x, meta: Math.max(0, Math.min(999, Number(e.target.value) || 0)) }))} className="block w-full rounded-xl border-2 border-black px-3 py-2 mt-1" /></label>
            <label className="text-sm font-bold">Premio al alcanzarla<input value={d.premio} maxLength={120} onChange={(e) => cambiar((x) => ({ ...x, premio: e.target.value }))} className="block w-full rounded-xl border-2 border-black px-3 py-2 mt-1" /></label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {d.mesas.map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <input value={m.nombre} onChange={(e) => editarMesa(m.id, "nombre", e.target.value)} aria-label="Nombre de la mesa" className="flex-1 min-w-0 rounded-xl border-2 border-black px-3 py-2 font-bold" />
                <div className="flex gap-1 flex-wrap max-w-[150px]">{COLORES.map((c) => <button key={c} onClick={() => editarMesa(m.id, "color", c)} aria-label={`Color ${c}`} className="w-6 h-6 rounded-full" style={{ background: c, outline: m.color === c ? "3px solid #000" : "none" }} />)}</div>
              </div>
            ))}
          </div>
          {!confirmaSemana ? <button onClick={() => setConfirmaSemana(true)} className="rounded-xl bg-black text-[#FFFD74] font-extrabold px-4 py-2.5">📅 Reiniciar la semana</button>
            : <div className="rounded-xl bg-[#FFFD74] border-2 border-black p-2 flex flex-wrap items-center gap-2"><b className="text-sm">Se guarda el resumen y los puntos vuelven a cero. ¿Seguro?</b><button onClick={nuevaSemana} className="rounded-lg bg-black text-[#FFFD74] font-bold px-3 py-1.5">Sí, reiniciar</button><button onClick={() => setConfirmaSemana(false)} className="rounded-lg bg-white border-2 border-black font-bold px-3 py-1.5">No</button></div>}
          {!!d.resumenes.length && (
            <div><b className="text-sm">Semanas anteriores</b>
              {d.resumenes.map((r, i) => (
                <div key={i} className="text-sm border-t border-slate-200 py-1.5">Cierre {fechaCorta(r.cierre)} (meta {r.meta}): {[...r.mesas].sort((a, b) => b.puntos - a.puntos).map((m) => `${m.nombre} ${m.puntos}`).join(" · ")}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {verHist && (
        <div className="rounded-2xl bg-white border-2 border-black p-3 max-h-72 overflow-auto">
          {!d.historial.length ? <p className="text-sm">Aún no hay puntos esta semana.</p> : [...d.historial].reverse().map((h, i) => {
            const m = d.mesas.find((q) => q.id === h.mesa);
            return <div key={i} className="text-sm border-b border-slate-100 py-1"><span className="inline-block w-3 h-3 rounded-full mr-1.5 align-middle" style={{ background: m?.color }} /><b>{m?.nombre || "Mesa"}</b> · {h.razon} <span className="text-slate-500">· {fechaCorta(h.t)}</span></div>;
          })}
        </div>
      )}

      {fiesta && <Fiesta mesa={fiesta} premio={d.premio} onCerrar={() => setFiesta(null)} />}
    </div>
  );
}

function Fiesta({ mesa, premio, onCerrar }) {
  const cv = useRef(null);
  useEffect(() => {
    const c = cv.current; if (!c) return undefined; const x = c.getContext("2d"); c.width = window.innerWidth; c.height = window.innerHeight;
    const cols = ["#FFFD74", "#ef4444", "#22c55e", "#06b6d4", "#8b5cf6", "#f97316", "#fff"];
    const ps = Array.from({ length: 180 }, () => ({ x: Math.random() * c.width, y: -Math.random() * c.height, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 5, w: 6 + Math.random() * 8, h: 8 + Math.random() * 10, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3, c: cols[Math.floor(Math.random() * cols.length)] }));
    let raf, vivo = true;
    const paso = () => { if (!vivo) return; x.clearRect(0, 0, c.width, c.height); ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.a += p.va; if (p.y > c.height + 20) { p.y = -20; p.x = Math.random() * c.width; } x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); }); raf = requestAnimationFrame(paso); };
    paso(); return () => { vivo = false; cancelAnimationFrame(raf); };
  }, []);
  return (
    <div className="fixed inset-0 z-[95] bg-black/75 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onCerrar}>
      <canvas ref={cv} className="absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative rounded-3xl p-6 sm:p-10 text-center max-w-2xl" style={{ background: AMARILLO, color: "#000" }}>
        <div className="text-6xl">🎉</div>
        <div className="font-black leading-tight" style={{ fontSize: "clamp(2rem,7vw,4rem)" }}>¡{mesa.nombre} alcanzó la meta!</div>
        <div className="mt-3 font-extrabold text-xl sm:text-3xl">{premio}</div>
        <button onClick={onCerrar} className="mt-5 rounded-2xl bg-black text-[#FFFD74] font-black text-xl px-8 py-3">¡Seguimos!</button>
      </div>
    </div>
  );
}
export default AulaMesas;
