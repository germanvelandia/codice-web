import React, { useEffect, useRef, useState } from "react";
import { listarDocs, guardarDoc, borrarDoc, mensajeError, sonido } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const PUNTOS = [100, 200, 300, 400, 500];
const COLORES = ["#ef4444", "#3b82f6", "#22c55e", "#f97316", "#8b5cf6", "#ec4899"];
const vacio = (nCat = 4) => ({
  tema: "", cats: Array.from({ length: nCat }, (_, i) => ({ nombre: `Categoría ${i + 1}`, preguntas: PUNTOS.map((p) => ({ p, q: "", r: "" })) })),
  equipos: [0, 1, 2].map((i) => ({ nombre: `Equipo ${i + 1}`, color: COLORES[i], pts: 0 })), usadas: [], segundos: 30,
});

// Concurso de repaso tipo tele: tú escribes (o pegas) las preguntas y las revisas antes de proyectar.
export function AulaConcurso() {
  const [lista, setLista] = useState(null), [err, setErr] = useState(""), [sel, setSel] = useState(null);
  const cargar = async () => { try { setLista(await listarDocs("concurso")); setErr(""); } catch (e) { setErr(mensajeError(e)); setLista([]); } };
  useEffect(() => { cargar(); }, []);
  const nuevo = () => setSel({ id: null, nombre: "Nuevo concurso", datos: vacio() });
  const borrar = async (id) => { try { await borrarDoc(id); cargar(); } catch (e) { setErr(mensajeError(e)); } };
  if (sel) return <Tablero doc={sel} onSalir={() => { setSel(null); cargar(); }} />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><h2 className="text-lg font-extrabold">🎡 Concurso de repaso</h2><button onClick={nuevo} className="ml-auto rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">+ Nuevo tablero</button></div>
      <p className="text-sm text-slate-600">Escribe las preguntas tú mismo (o pégalas) y revísalas antes de proyectar. Los tableros se guardan en tu cuenta para reutilizarlos.</p>
      {err && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{err}</p>}
      {lista === null ? <p className="text-sm text-slate-500">Cargando…</p> : !lista.length ? <p className="text-sm text-slate-500">Todavía no tienes tableros.</p> : (
        <div className="grid gap-2 sm:grid-cols-2">
          {lista.map((d) => (
            <div key={d.id} className="rounded-2xl border-2 border-black bg-white p-3 flex items-center gap-2">
              <button onClick={() => setSel({ id: d.id, nombre: d.nombre, datos: { ...vacio(), ...d.datos } })} className="flex-1 min-w-0 text-left"><b className="block truncate">{d.nombre}</b><span className="text-xs text-slate-500">{(d.datos?.cats || []).length} categorías · {(d.datos?.equipos || []).length} equipos</span></button>
              <button onClick={() => borrar(d.id)} aria-label={`Borrar ${d.nombre}`} className="text-rose-600 font-bold px-2">🗑</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Tablero({ doc, onSalir }) {
  const [nombre, setNombre] = useState(doc.nombre), [d, setD] = useState(doc.datos), [id, setId] = useState(doc.id), [fase, setFase] = useState(doc.id ? "juego" : "editar");
  const [estado, setEstado] = useState(""), [abierta, setAbierta] = useState(null), [pegar, setPegar] = useState(""), [msg, setMsg] = useState("");
  const caja = useRef(null), prim = useRef(true), idRef = useRef(doc.id), ocupado = useRef(Promise.resolve());

  const guardar = (n = nombre, dd = d) => { setEstado("Guardando…"); ocupado.current = ocupado.current.then(async () => { try { idRef.current = await guardarDoc("concurso", { id: idRef.current, nombre: n, datos: dd }); setId(idRef.current); setEstado("✓ Guardado"); } catch (e) { setEstado(mensajeError(e)); } }); return ocupado.current; };
  useEffect(() => { if (prim.current) { prim.current = false; return undefined; } const t = setTimeout(() => guardar(), 900); return () => clearTimeout(t); }, [d, nombre]); // eslint-disable-line

  const setCat = (i, f) => setD((x) => ({ ...x, cats: x.cats.map((c, k) => (k === i ? f(c) : c)) }));
  const nCats = (n) => setD((x) => { const cats = [...x.cats]; while (cats.length < n) cats.push({ nombre: `Categoría ${cats.length + 1}`, preguntas: PUNTOS.map((p) => ({ p, q: "", r: "" })) }); return { ...x, cats: cats.slice(0, n), usadas: [] }; });
  const nEq = (n) => setD((x) => { const equipos = [...x.equipos]; while (equipos.length < n) equipos.push({ nombre: `Equipo ${equipos.length + 1}`, color: COLORES[equipos.length], pts: 0 }); return { ...x, equipos: equipos.slice(0, n) }; });

  // formato: Categoría | puntos | pregunta | respuesta   (un renglón por pregunta)
  const importar = () => {
    const filas = pegar.split("\n").map((l) => l.split("|").map((s) => s.trim())).filter((f) => f.length >= 4 && f[0]);
    if (!filas.length) { setMsg("No encontré renglones con el formato: Categoría | puntos | pregunta | respuesta"); return; }
    const nombres = [...new Set(filas.map((f) => f[0]))].slice(0, 6); while (nombres.length < 3) nombres.push(`Categoría ${nombres.length + 1}`);
    const cats = nombres.map((n) => ({ nombre: n.slice(0, 40), preguntas: PUNTOS.map((p) => ({ p, q: "", r: "" })) }));
    filas.forEach((f) => { const c = cats.find((x) => x.nombre === f[0].slice(0, 40)); const pt = Number(f[1]); const q = c?.preguntas.find((x) => x.p === pt); if (q) { q.q = f[2].slice(0, 500); q.r = f.slice(3).join(" | ").slice(0, 300); } });
    setD((x) => ({ ...x, cats, usadas: [] })); setMsg(`Importé ${filas.length} preguntas en ${nombres.length} categorías.`); setPegar("");
  };
  const vacias = d.cats.reduce((n, c) => n + c.preguntas.filter((q) => !q.q.trim() || !q.r.trim()).length, 0);
  const pantalla = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await caja.current?.requestFullscreen(); } catch (_) { /* no disponible */ } };

  const volver = async () => { await guardar(); onSalir(); };

  if (fase === "editar") {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={volver} className="rounded-xl bg-slate-100 px-3 py-2 font-bold">← Mis tableros</button>
          <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 120))} aria-label="Nombre del tablero" className="flex-1 min-w-[160px] rounded-xl border border-slate-300 px-3 py-2 font-bold" />
          <span className="text-xs text-slate-500">{estado}</span>
          <button onClick={() => setFase("juego")} className="rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">▶ Jugar</button>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
          <label>Categorías <select value={d.cats.length} onChange={(e) => nCats(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1">{[3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label>Equipos <select value={d.equipos.length} onChange={(e) => nEq(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1">{[2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label>Tiempo por pregunta (s) <input type="number" min="5" max="600" value={d.segundos} onChange={(e) => setD((x) => ({ ...x, segundos: Math.max(5, Math.min(600, Number(e.target.value) || 30)) }))} className="w-20 rounded-lg border border-slate-300 px-2 py-1" /></label>
        </div>
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-2.5 text-sm">Revisa cada pregunta y respuesta antes de proyectar. {vacias ? <b>Faltan {vacias} casillas por llenar (quedan marcadas en rojo).</b> : <b>Todas las casillas tienen pregunta y respuesta.</b>}</div>
        <details className="rounded-2xl border border-slate-200 bg-white p-3">
          <summary className="font-bold cursor-pointer">📋 Pegar preguntas de golpe</summary>
          <p className="text-xs text-slate-500 my-1">Un renglón por pregunta: <code>Categoría | 100 | ¿Pregunta? | Respuesta</code> (puntos 100 a 500).</p>
          <textarea value={pegar} onChange={(e) => setPegar(e.target.value.slice(0, 40000))} rows={5} className="w-full rounded-xl border border-slate-300 p-2 text-sm" />
          <button onClick={importar} className="rounded-lg bg-black text-[#FFFD74] font-bold px-3 py-1.5 mt-1">Importar</button> <span className="text-xs">{msg}</span>
        </details>
        <div className="grid gap-3 lg:grid-cols-2">
          {d.cats.map((c, i) => (
            <div key={i} className="rounded-2xl border-2 border-black bg-white p-3 space-y-2">
              <input value={c.nombre} onChange={(e) => setCat(i, (x) => ({ ...x, nombre: e.target.value.slice(0, 40) }))} aria-label="Nombre de la categoría" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-extrabold" />
              {c.preguntas.map((q, k) => (
                <div key={k} className={`rounded-lg p-2 ${q.q.trim() && q.r.trim() ? "bg-slate-50" : "bg-rose-50 border border-rose-200"}`}>
                  <div className="text-xs font-extrabold mb-1">{q.p} puntos</div>
                  <textarea value={q.q} onChange={(e) => setCat(i, (x) => ({ ...x, preguntas: x.preguntas.map((z, j) => (j === k ? { ...z, q: e.target.value.slice(0, 500) } : z)) }))} placeholder="Pregunta" rows={2} className="w-full rounded border border-slate-300 px-2 py-1 text-sm" />
                  <input value={q.r} onChange={(e) => setCat(i, (x) => ({ ...x, preguntas: x.preguntas.map((z, j) => (j === k ? { ...z, r: e.target.value.slice(0, 300) } : z)) }))} placeholder="Respuesta" className="w-full rounded border border-slate-300 px-2 py-1 text-sm mt-1" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const ab = abierta ? d.cats[abierta.c]?.preguntas[abierta.k] : null;
  return (
    <div ref={caja} className="rounded-3xl p-3 sm:p-5 space-y-3" style={{ background: AMARILLO, color: "#000" }}>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => setFase("editar")} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold">✏️ Editar</button>
        <b className="text-xl sm:text-2xl font-black truncate">{nombre}</b>
        <button onClick={() => { setD((x) => ({ ...x, usadas: [], equipos: x.equipos.map((e) => ({ ...e, pts: 0 })) })); }} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold">↺ Reiniciar juego</button>
        <span className="text-xs font-bold ml-auto">{estado}</span>
        <button onClick={pantalla} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold">⛶ Proyectar</button>
        <button onClick={volver} className="rounded-xl border-2 border-black bg-white px-3 py-2 font-bold">← Salir</button>
      </div>
      <div className="overflow-x-auto">
        <div className="grid gap-1.5 sm:gap-2 min-w-[560px]" style={{ gridTemplateColumns: `repeat(${d.cats.length}, minmax(0,1fr))` }}>
          {d.cats.map((c, i) => <div key={i} className="rounded-xl bg-black text-[#FFFD74] text-center font-black p-2 sm:p-3 break-words" style={{ fontSize: "clamp(.9rem,2vw,1.6rem)" }}>{c.nombre}</div>)}
          {PUNTOS.map((p, k) => d.cats.map((c, i) => {
            const usada = d.usadas.includes(`${i}-${k}`), ok = c.preguntas[k]?.q.trim();
            return <button key={`${i}-${k}`} disabled={usada || !ok} onClick={() => { setAbierta({ c: i, k, rev: false, seg: d.segundos, corre: false }); sonido("pop"); }} className={`rounded-xl font-black py-4 sm:py-7 ${usada ? "bg-black/20 text-black/30" : "bg-black text-[#FFFD74]"}`} style={{ fontSize: "clamp(1.4rem,4vw,3rem)" }} aria-label={`${c.nombre} ${p} puntos${usada ? ", usada" : ""}`}>{usada ? "✓" : p}</button>;
          }))}
        </div>
      </div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px,1fr))` }}>
        {d.equipos.map((e, i) => (
          <div key={i} className="rounded-2xl bg-white border-2 border-black p-2 text-center" style={{ borderTopWidth: 10, borderTopColor: e.color }}>
            <input value={e.nombre} onChange={(ev) => setD((x) => ({ ...x, equipos: x.equipos.map((q, j) => (j === i ? { ...q, nombre: ev.target.value.slice(0, 24) } : q)) }))} aria-label="Nombre del equipo" className="w-full text-center font-extrabold text-lg bg-transparent" />
            <div className="font-black tabular-nums" style={{ fontSize: "clamp(1.8rem,5vw,3.2rem)", lineHeight: 1.1 }}>{e.pts}</div>
          </div>
        ))}
      </div>
      {abierta && ab && <Pregunta ab={ab} cat={d.cats[abierta.c].nombre} equipos={d.equipos} estado={abierta} setEstado={setAbierta}
        sumar={(i, delta) => setD((x) => ({ ...x, equipos: x.equipos.map((e, j) => (j === i ? { ...e, pts: e.pts + delta } : e)) }))}
        cerrar={() => { setD((x) => ({ ...x, usadas: x.usadas.includes(`${abierta.c}-${abierta.k}`) ? x.usadas : [...x.usadas, `${abierta.c}-${abierta.k}`] })); setAbierta(null); }} volver={() => setAbierta(null)} />}
    </div>
  );
}

function Pregunta({ ab, cat, equipos, estado, setEstado, sumar, cerrar, volver }) {
  const [sonar, setSonar] = useState(true);
  useEffect(() => {
    if (!estado.corre) return undefined;
    const t = setInterval(() => setEstado((s) => { if (!s || s.seg <= 1) { clearInterval(t); if (sonar) sonido("fin"); return s ? { ...s, seg: 0, corre: false } : s; } return { ...s, seg: s.seg - 1 }; }), 1000);
    return () => clearInterval(t);
  }, [estado.corre]); // eslint-disable-line
  return (
    <div className="fixed inset-0 z-[90] bg-black text-white flex flex-col p-3 sm:p-6 overflow-auto" role="dialog" aria-modal="true">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <b style={{ color: AMARILLO }} className="text-lg sm:text-2xl font-black">{cat} · {ab.p}</b>
        <label className="text-xs ml-auto flex items-center gap-1"><input type="checkbox" checked={sonar} onChange={(e) => setSonar(e.target.checked)} /> Sonido</label>
        <button onClick={volver} className="rounded-xl bg-white/15 px-3 py-2 font-bold text-sm">← Volver (sin marcar)</button>
      </div>
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
        <div className="font-black leading-tight break-words max-w-5xl" style={{ fontSize: "clamp(1.8rem,5.5vw,4.2rem)" }}>{ab.q}</div>
        {estado.rev && <div className="rounded-3xl px-6 py-4 font-black max-w-4xl" style={{ background: AMARILLO, color: "#000", fontSize: "clamp(1.4rem,4vw,3rem)" }}>{ab.r}</div>}
        <div className="flex items-center gap-3">
          <div className="font-black tabular-nums" style={{ fontSize: "clamp(2.5rem,8vw,5rem)", color: estado.seg === 0 ? "#ef4444" : AMARILLO }}>{estado.seg}s</div>
          <button onClick={() => setEstado((s) => ({ ...s, corre: !s.corre }))} className="rounded-xl bg-white text-black font-extrabold px-5 py-3">{estado.corre ? "⏸" : "▶"}</button>
          <button onClick={() => setEstado((s) => ({ ...s, rev: true, corre: false }))} className="rounded-xl font-extrabold px-5 py-3" style={{ background: AMARILLO, color: "#000" }}>👁 Revelar respuesta</button>
        </div>
      </div>
      <div className="grid gap-2 mt-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px,1fr))" }}>
        {equipos.map((e, i) => (
          <div key={i} className="rounded-2xl p-2 text-center" style={{ background: "#111", borderTop: `8px solid ${e.color}` }}>
            <div className="font-extrabold truncate">{e.nombre} · {e.pts}</div>
            <div className="flex gap-2 mt-1"><button onClick={() => { sumar(i, ab.p); sonido("ok"); }} className="flex-1 rounded-xl bg-emerald-500 text-black font-black py-3 text-lg">+{ab.p}</button><button onClick={() => sumar(i, -ab.p)} className="flex-1 rounded-xl bg-rose-500 text-black font-black py-3 text-lg">−{ab.p}</button></div>
          </div>
        ))}
      </div>
      <button onClick={cerrar} className="mt-3 rounded-2xl font-black text-xl py-4" style={{ background: AMARILLO, color: "#000" }}>✓ Marcar como usada y volver al tablero</button>
    </div>
  );
}
export default AulaConcurso;
