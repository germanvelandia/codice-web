import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api";
import { useDocClave, aviso, azar, mezclar, sonido, copiar } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

// Escoger al azar sin repetir (con ruleta), formar parejas/equipos y temporizador. Pensado para proyectar.
// La lista sale del curso de CÓDICE o de nombres pegados; el avance de la ronda se guarda solo en tu cuenta.
export function AulaSorteo({ grados = [], gradoActivo }) {
  const [gradoId, setGradoId] = useState(() => String(gradoActivo || grados[0]?.id || "manual"));
  const esManual = gradoId === "manual";
  const [curso, setCurso] = useState([]), [modo, setModo] = useState("sorteo");
  const [d, cambiar, estado] = useDocClave("sorteo", `sorteo-${gradoId}`, esManual ? "Lista pegada" : `Sorteo curso ${gradoId}`, { usados: [], ausentes: [], texto: "", ronda: 1 });
  const [actual, setActual] = useState(null), [girando, setGirando] = useState(false), [editar, setEditar] = useState(false);
  const caja = useRef(null);

  useEffect(() => {
    if (esManual) { setCurso([]); return undefined; }
    let vivo = true; api.fetchEstudiantesPorGrado(gradoId).then((l) => { if (vivo) setCurso((l || []).map((e) => String(e.nombre || "").trim()).filter(Boolean)); }).catch(() => { if (vivo) setCurso([]); });
    return () => { vivo = false; };
  }, [gradoId, esManual]);
  useEffect(() => { setActual(null); }, [gradoId]);

  const nombres = useMemo(() => (esManual ? (d?.texto || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 80) : curso), [esManual, d?.texto, curso]);
  const presentes = nombres.filter((n) => !(d?.ausentes || []).includes(n));
  const faltan = presentes.filter((n) => !(d?.usados || []).includes(n));

  const escoger = () => {
    if (girando || !d || !presentes.length) return;
    let pool = faltan, ronda = d.ronda || 1, usados = d.usados || [];
    if (!pool.length) { pool = presentes; usados = []; ronda += 1; }
    const final = pool[azar(pool.length)];
    setGirando(true); let paso = 0; const total = 22 + azar(8);
    const girar = () => {
      paso += 1; const n = paso >= total ? final : pool[azar(pool.length)];
      setActual(n); sonido("tick");
      if (paso >= total) { setGirando(false); sonido("ok"); cambiar((x) => ({ ...x, usados: [...usados, final], ronda })); return; }
      setTimeout(girar, 45 + Math.pow(paso / total, 3) * 380);
    };
    girar();
  };
  const reiniciar = () => { setActual(null); cambiar((x) => ({ ...x, usados: [], ronda: 1 })); };
  const alternarAusente = (n) => cambiar((x) => ({ ...x, ausentes: x.ausentes.includes(n) ? x.ausentes.filter((q) => q !== n) : [...x.ausentes, n] }));
  const pantalla = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await caja.current?.requestFullscreen(); } catch (_) { /* no disponible */ } };

  return (
    <div ref={caja} className="rounded-3xl p-3 sm:p-5 space-y-3" style={{ background: AMARILLO, color: "#000" }}>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Curso" value={gradoId} onChange={(e) => setGradoId(e.target.value)} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold">
          {grados.map((g) => <option key={g.id} value={String(g.id)}>{g.nombre || `Curso ${g.id}`}</option>)}
          <option value="manual">✍️ Lista pegada</option>
        </select>
        {[["sorteo", "🎯 Escoger"], ["equipos", "👥 Equipos"], ["tiempo", "⏱️ Tiempo"]].map(([k, t]) => (
          <button key={k} onClick={() => setModo(k)} className={`rounded-xl border-2 border-black px-4 py-2 font-extrabold ${modo === k ? "bg-black text-[#FFFD74]" : "bg-white"}`}>{t}</button>
        ))}
        <span className="text-xs font-bold ml-auto">{aviso[estado]}</span>
        <button onClick={pantalla} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold" aria-label="Pantalla completa">⛶ Proyectar</button>
      </div>

      {estado === "sinsql" && <p role="alert" className="rounded-xl bg-white border-2 border-black p-2 text-sm font-bold">Falta correr el SQL 181 en Supabase para guardar tu avance. Mientras tanto funciona, pero no se guarda.</p>}

      {modo === "sorteo" && d && (
        <>
          <div className="rounded-3xl bg-black text-center px-3 py-8 sm:py-14 min-h-[220px] flex flex-col items-center justify-center" aria-live="polite">
            <div className="font-black leading-tight break-words max-w-full" style={{ color: AMARILLO, fontSize: "clamp(2.2rem, 9vw, 7rem)", opacity: girando ? 0.85 : 1 }}>
              {actual || (presentes.length ? "¿A quién le toca?" : "Agrega estudiantes")}
            </div>
            <div className="mt-3 text-sm sm:text-base font-bold text-white/80">Ronda {d.ronda || 1} · faltan {faltan.length} de {presentes.length}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={escoger} disabled={girando || !presentes.length} className="flex-1 min-w-[200px] rounded-2xl bg-black text-[#FFFD74] font-black text-2xl sm:text-4xl py-5 disabled:opacity-50">{girando ? "Girando…" : "ESCOGER"}</button>
            <button onClick={reiniciar} className="rounded-2xl border-2 border-black bg-white font-extrabold px-5 py-3">↺ Reiniciar ronda</button>
            <button onClick={() => setEditar((v) => !v)} className="rounded-2xl border-2 border-black bg-white font-extrabold px-5 py-3">✏️ Lista</button>
          </div>
        </>
      )}

      {modo === "equipos" && d && <Equipos nombres={presentes} />}
      {modo === "tiempo" && <Temporizador />}

      {editar && d && (
        <div className="rounded-2xl bg-white border-2 border-black p-3 space-y-2">
          {esManual ? (
            <>
              <label className="text-sm font-bold">Un nombre por renglón (hasta 80). Pega o edita aquí:</label>
              <textarea value={d.texto || ""} onChange={(e) => cambiar((x) => ({ ...x, texto: e.target.value.slice(0, 6000) }))} rows={8} className="w-full rounded-xl border-2 border-black p-2 text-sm" />
            </>
          ) : <p className="text-sm">La lista sale de los estudiantes activos del curso. Toca un nombre para marcarlo <b>ausente</b> (no entra al sorteo).</p>}
          <div className="flex flex-wrap gap-1.5">
            {nombres.map((n) => {
              const aus = (d.ausentes || []).includes(n), ya = (d.usados || []).includes(n);
              return <button key={n} onClick={() => alternarAusente(n)} className={`rounded-full border-2 border-black px-3 py-1 text-sm font-bold ${aus ? "bg-slate-300 line-through" : ya ? "bg-[#FFFD74]" : "bg-white"}`}>{n}</button>;
            })}
          </div>
          <p className="text-xs">Amarillo = ya pasó en esta ronda · tachado = ausente.</p>
        </div>
      )}
    </div>
  );
}

function Equipos({ nombres }) {
  const [tam, setTam] = useState(2), [res, setRes] = useState([]);
  const formar = () => {
    const m = mezclar(nombres); if (!m.length) return;
    const k = Math.max(1, Math.round(m.length / tam)), eq = Array.from({ length: k }, () => []);
    m.forEach((n, i) => eq[i % k].push(n)); setRes(eq); sonido("pop");
  };
  const texto = res.map((e, i) => `${tam === 2 ? "Pareja" : "Equipo"} ${i + 1}: ${e.join(", ")}`).join("\n");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {[[2, "Parejas"], [3, "Equipos de 3"], [4, "Equipos de 4"]].map(([n, t]) => <button key={n} onClick={() => setTam(n)} className={`rounded-xl border-2 border-black px-4 py-2 font-extrabold ${tam === n ? "bg-black text-[#FFFD74]" : "bg-white"}`}>{t}</button>)}
        <button onClick={formar} disabled={!nombres.length} className="rounded-xl bg-black text-[#FFFD74] font-black text-xl px-6 py-2.5 disabled:opacity-50">🎲 Formar</button>
        {!!res.length && <button onClick={() => copiar(texto)} className="rounded-xl border-2 border-black bg-white px-4 py-2 font-bold">Copiar</button>}
      </div>
      <p className="text-xs font-bold">{nombres.length} estudiantes presentes. Si sobra alguien, se suma a un grupo (quedan grupos de {tam} o {tam + 1}).</p>
      <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        {res.map((e, i) => (
          <div key={i} className="rounded-2xl bg-black p-3" style={{ color: AMARILLO }}>
            <div className="text-xs font-bold text-white/70">{tam === 2 && e.length === 2 ? "Pareja" : "Equipo"} {i + 1}</div>
            {e.map((n) => <div key={n} className="font-black text-xl sm:text-2xl leading-tight break-words">{n}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

function Temporizador() {
  const [resto, setResto] = useState(60), [total, setTotal] = useState(60), [corre, setCorre] = useState(false), [fin, setFin] = useState(false);
  const [min, setMin] = useState(3), [seg, setSeg] = useState(0), ref = useRef(null);
  useEffect(() => {
    if (!corre) return undefined;
    ref.current = setInterval(() => setResto((r) => { if (r <= 1) { clearInterval(ref.current); setCorre(false); setFin(true); sonido("fin"); return 0; } if (r <= 6) sonido("tick"); return r - 1; }), 1000);
    return () => clearInterval(ref.current);
  }, [corre]);
  const poner = (s) => { setTotal(s); setResto(s); setFin(false); setCorre(true); sonido("pop"); };
  const personal = () => poner(Math.max(1, Math.min(5999, (Number(min) || 0) * 60 + (Number(seg) || 0))));
  const pct = total ? (resto / total) * 100 : 0;
  return (
    <div className="space-y-3">
      <div className={`rounded-3xl text-center px-3 py-8 sm:py-12 ${fin ? "animate-pulse" : ""}`} style={{ background: fin ? "#dc2626" : "#000", color: fin ? "#fff" : AMARILLO }} aria-live="polite">
        <div className="font-black tabular-nums" style={{ fontSize: "clamp(4rem, 18vw, 11rem)", lineHeight: 1 }}>{fin ? "¡Tiempo!" : fmt(resto)}</div>
        <div className="mt-4 mx-auto max-w-xl h-3 rounded-full bg-white/20 overflow-hidden"><div className="h-full" style={{ width: `${pct}%`, background: fin ? "#fff" : AMARILLO, transition: "width 1s linear" }} /></div>
      </div>
      <div className="flex flex-wrap gap-2">
        {[[30, "30 s"], [60, "1 min"], [120, "2 min"], [300, "5 min"]].map(([s, t]) => <button key={s} onClick={() => poner(s)} className="rounded-xl bg-black text-[#FFFD74] font-black text-lg sm:text-2xl px-5 py-3">{t}</button>)}
        <span className="flex items-center gap-1 rounded-xl border-2 border-black bg-white px-2 py-1">
          <input aria-label="Minutos" type="number" min="0" max="99" value={min} onChange={(e) => setMin(e.target.value)} className="w-14 rounded-lg border border-black px-1 py-1.5 text-center font-bold" />:
          <input aria-label="Segundos" type="number" min="0" max="59" value={seg} onChange={(e) => setSeg(e.target.value)} className="w-14 rounded-lg border border-black px-1 py-1.5 text-center font-bold" />
          <button onClick={personal} className="rounded-lg bg-black text-[#FFFD74] font-bold px-3 py-1.5">Iniciar</button>
        </span>
        <button onClick={() => { if (resto > 0) setCorre((c) => !c); }} disabled={fin || resto === 0} className="rounded-xl border-2 border-black bg-white font-extrabold px-5 py-3 disabled:opacity-50">{corre ? "⏸ Pausa" : "▶ Seguir"}</button>
        <button onClick={() => { setCorre(false); setFin(false); setResto(total); }} className="rounded-xl border-2 border-black bg-white font-extrabold px-5 py-3">↺ Reiniciar</button>
      </div>
      <p className="text-xs font-bold">Piensa · platica con tu pareja · comparte. Al terminar suena un aviso (activa el sonido de tu equipo).</p>
    </div>
  );
}
export default AulaSorteo;
