import React, { useEffect, useRef, useState } from "react";
import { listarDocs, guardarDoc, borrarDoc, mensajeError, copiar, CSS_IMPRIMIR } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const TIPOS = { mc: "Opción múltiple", vf: "Verdadero o falso", rel: "Relacionar columnas", corta: "Respuesta corta" };
const NIVELES = ["Recordar", "Comprender", "Aplicar", "Analizar"];
const L = "ABCDEFGH";
const nueva = (tipo = "mc") => ({ id: Math.random().toString(36).slice(2, 9), tipo, nivel: "Comprender", q: "", opts: ["", "", "", ""], ok: 0, vf: true, exp: "", r: "", pares: [{ a: "", b: "" }, { a: "", b: "" }, { a: "", b: "" }] });
const base = () => ({ titulo: "", grado: "", lectura: "", semilla: 1 + Math.floor(Math.random() * 99999), preguntas: [nueva("mc")] });

// Mezcla repetible: la «Versión B» siempre sale igual para el mismo examen.
function aleatorio(sem) { let a = sem >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const barajar = (arr, rnd) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function armar(d, version) {
  const rnd = aleatorio(d.semilla + 7919);
  let ps = d.preguntas.map((p) => ({ ...p }));
  if (version === "B") ps = barajar(ps, rnd);
  ps = ps.map((p) => {
    if (p.tipo !== "mc") return p;
    const vivas = p.opts.map((_, i) => i).filter((i) => p.opts[i].trim()), orden = version === "B" ? barajar(vivas, rnd) : vivas;
    return { ...p, opts: orden.map((i) => p.opts[i]), ok: Math.max(0, orden.indexOf(p.ok)) };
  });
  return ps.map((p) => {
    if (p.tipo === "rel") { const pares = p.pares.filter((x) => x.a.trim() && x.b.trim()); const ord = version === "B" ? barajar(pares.map((_, i) => i), rnd) : barajar(pares.map((_, i) => i), aleatorio(d.semilla + p.id.length * 31)); return { ...p, pares, columnaB: ord.map((i) => pares[i].b), clave: pares.map((x) => L[ord.indexOf(pares.indexOf(x))]) }; }
    return p;
  });
}

// Exámenes y quizzes escritos por ti: cuatro tipos de pregunta, niveles de pensamiento, clave con explicación, Versión B e impresión carta.
export function AulaExamenes() {
  const [lista, setLista] = useState(null), [err, setErr] = useState(""), [sel, setSel] = useState(null);
  const cargar = async () => { try { setLista(await listarDocs("examen")); setErr(""); } catch (e) { setErr(mensajeError(e)); setLista([]); } };
  useEffect(() => { cargar(); }, []);
  if (sel) return <Editor doc={sel} onSalir={() => { setSel(null); cargar(); }} />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><h2 className="text-lg font-extrabold">📝 Exámenes y quizzes</h2><button onClick={() => setSel({ id: null, nombre: "Nuevo examen", datos: base() })} className="ml-auto rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">+ Nuevo examen</button></div>
      <p className="text-sm text-slate-600">Tú escribes las preguntas y la clave; la app arma el examen limpio, la versión B y la hoja de respuestas. Revisa cada pregunta antes de imprimir.</p>
      {err && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{err}</p>}
      {lista === null ? <p className="text-sm text-slate-500">Cargando…</p> : !lista.length ? <p className="text-sm text-slate-500">Aún no tienes exámenes.</p> : (
        <div className="grid gap-2 sm:grid-cols-2">{lista.map((d) => (
          <div key={d.id} className="rounded-2xl border-2 border-black bg-white p-3 flex items-center gap-2">
            <button onClick={() => setSel({ id: d.id, nombre: d.nombre, datos: { ...base(), ...d.datos } })} className="flex-1 min-w-0 text-left"><b className="block truncate">{d.nombre}</b><span className="text-xs text-slate-500">{(d.datos?.preguntas || []).length} preguntas</span></button>
            <button onClick={async () => { try { await borrarDoc(d.id); cargar(); } catch (e) { setErr(mensajeError(e)); } }} aria-label={`Borrar ${d.nombre}`} className="text-rose-600 font-bold px-2">🗑</button>
          </div>))}</div>
      )}
    </div>
  );
}

function Editor({ doc, onSalir }) {
  const [nombre, setNombre] = useState(doc.nombre), [d, setD] = useState(doc.datos), [vista, setVista] = useState("editar"), [ver, setVer] = useState("A"), [clave, setClave] = useState(false), [estado, setEstado] = useState(""), [aviso, setAviso] = useState("");
  const idRef = useRef(doc.id), cola = useRef(Promise.resolve()), prim = useRef(true), dRef = useRef(d), nRef = useRef(nombre); dRef.current = d; nRef.current = nombre;
  const guardar = () => { setEstado("Guardando…"); cola.current = cola.current.then(async () => { try { idRef.current = await guardarDoc("examen", { id: idRef.current, nombre: nRef.current, datos: dRef.current }); setEstado("✓ Guardado"); } catch (e) { setEstado(mensajeError(e)); } }); return cola.current; };
  useEffect(() => { if (prim.current) { prim.current = false; return undefined; } const t = setTimeout(guardar, 900); return () => clearTimeout(t); }, [d, nombre]); // eslint-disable-line
  const setP = (id, f) => setD((x) => ({ ...x, preguntas: x.preguntas.map((p) => (p.id === id ? f(p) : p)) }));
  const mover = (i, s) => setD((x) => { const a = [...x.preguntas], j = i + s; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, preguntas: a }; });
  const incompletas = d.preguntas.filter((p) => !p.q.trim() || (p.tipo === "mc" && (p.opts.filter((o) => o.trim()).length < 2 || !p.opts[p.ok]?.trim())) || (p.tipo === "rel" && p.pares.filter((x) => x.a.trim() && x.b.trim()).length < 2) || (p.tipo === "corta" && !p.r.trim())).length;
  const cuenta = NIVELES.map((n) => [n, d.preguntas.filter((p) => p.nivel === n).length]);

  const texto = (v) => armar(d, v).map((p, i) => `${i + 1}. ${p.q}${p.tipo === "mc" ? "\n" + p.opts.map((o, k) => `   ${L[k]}) ${o}`).join("\n") : p.tipo === "vf" ? "\n   ( ) Verdadero   ( ) Falso" : p.tipo === "rel" ? "\n" + p.pares.map((x, k) => `   ${k + 1}. ${x.a}      ( ) ${p.columnaB[k]}`).join("\n") : ""}`).join("\n\n");
  const imprimir = () => { setClave(true); setTimeout(() => window.print(), 250); };

  if (vista === "ver") {
    const ps = armar(d, ver);
    return (
      <div className="space-y-3">
        <style>{CSS_IMPRIMIR}</style>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setVista("editar")} className="rounded-xl bg-slate-100 px-3 py-2 font-bold">← Editar</button>
          {["A", "B"].map((v) => <button key={v} onClick={() => setVer(v)} className={`rounded-xl border-2 border-black px-4 py-2 font-bold ${ver === v ? "bg-black text-[#FFFD74]" : "bg-white"}`}>Versión {v}</button>)}
          <label className="flex items-center gap-1.5 font-bold rounded-xl border-2 border-black bg-white px-3 py-2"><input type="checkbox" checked={clave} onChange={(e) => setClave(e.target.checked)} /> Mostrar clave</label>
          <button onClick={imprimir} className="rounded-xl border-2 border-black bg-white px-4 py-2 font-bold">🖨️ Imprimir examen + clave</button>
          <button onClick={async () => setAviso((await copiar(texto(ver))) ? "Examen copiado." : "No se pudo copiar.")} className="rounded-xl border-2 border-black bg-white px-4 py-2 font-bold">📋 Copiar</button><span className="text-sm">{aviso}</span>
        </div>
        <div id="aula-imprimir" className="bg-white text-black rounded-2xl border border-slate-300 p-5 text-[15px] leading-relaxed">
          <div style={{ borderBottom: "3px solid #000", paddingBottom: 6 }}>
            <h3 className="text-xl font-extrabold">{d.titulo || nombre} <span style={{ background: AMARILLO, padding: "0 8px", border: "1px solid #000" }}>Versión {ver}</span></h3>
            <div className="flex flex-wrap gap-x-8 text-sm mt-2"><span>Nombre: ________________________</span><span>Fecha: ___________</span><span>Grupo: ______</span>{d.grado && <span>Grado: {d.grado}</span>}</div>
          </div>
          {d.lectura.trim() && <blockquote className="my-3 p-3 text-sm whitespace-pre-wrap" style={{ border: "1px solid #000", background: "#f6f6f6" }}>{d.lectura}</blockquote>}
          <ol className="mt-3 space-y-4 list-decimal pl-6">
            {ps.map((p) => (
              <li key={p.id} style={{ breakInside: "avoid" }}>
                <div className="font-semibold">{p.q}</div>
                {p.tipo === "mc" && <div className="mt-1 space-y-0.5">{p.opts.map((o, k) => <div key={k}>{L[k]}) {o}</div>)}</div>}
                {p.tipo === "vf" && <div className="mt-1">( ) Verdadero &nbsp;&nbsp; ( ) Falso</div>}
                {p.tipo === "rel" && <div className="mt-1 grid grid-cols-2 gap-x-8">{p.pares.map((x, k) => <React.Fragment key={k}><div>{k + 1}. {x.a}</div><div>( ) {L[k]}. {p.columnaB[k]}</div></React.Fragment>)}</div>}
                {p.tipo === "corta" && <div className="mt-1" style={{ borderBottom: "1px solid #000", height: 40 }} />}
              </li>
            ))}
          </ol>
          {clave && (
            <div className="aula-salto mt-8 pt-4" style={{ borderTop: "3px dashed #000" }}>
              <h3 className="text-xl font-extrabold">Clave de respuestas · Versión {ver}</h3>
              <ol className="mt-3 space-y-3 list-decimal pl-6 text-sm">
                {ps.map((p) => (
                  <li key={p.id} style={{ breakInside: "avoid" }}>
                    <b>{p.tipo === "mc" ? `${L[p.ok]}) ${p.opts[p.ok]}` : p.tipo === "vf" ? (p.vf ? "Verdadero" : "Falso") : p.tipo === "rel" ? p.clave.map((l, k) => `${k + 1}→${l}`).join("  ") : p.r}</b> <span className="text-slate-600">· {p.nivel} · {TIPOS[p.tipo]}</span>
                    {p.exp && <div>{p.exp}</div>}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={async () => { await guardar(); onSalir(); }} className="rounded-xl bg-slate-100 px-3 py-2 font-bold">← Mis exámenes</button>
        <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 120))} aria-label="Nombre del examen" className="flex-1 min-w-[160px] rounded-xl border border-slate-300 px-3 py-2 font-bold" />
        <span className="text-xs text-slate-500">{estado}</span>
        <button onClick={() => setVista("ver")} className="rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">👁 Ver / imprimir</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="text-sm font-bold sm:col-span-2">Título en el examen<input value={d.titulo} onChange={(e) => setD((x) => ({ ...x, titulo: e.target.value.slice(0, 120) }))} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
        <label className="text-sm font-bold">Grado<input value={d.grado} onChange={(e) => setD((x) => ({ ...x, grado: e.target.value.slice(0, 20) }))} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
      </div>
      <details className="rounded-2xl border border-slate-200 bg-white p-3"><summary className="font-bold cursor-pointer">📖 Texto o lectura base (opcional)</summary>
        <textarea value={d.lectura} onChange={(e) => setD((x) => ({ ...x, lectura: e.target.value.slice(0, 8000) }))} rows={5} placeholder="Pega aquí el fragmento sobre el que se hacen las preguntas." className="w-full rounded-xl border border-slate-300 p-2 text-sm mt-2" /></details>
      <div className="rounded-2xl border p-2.5 text-sm flex flex-wrap gap-x-4 gap-y-1" style={{ borderColor: incompletas ? "#f59e0b" : "#a7f3d0", background: incompletas ? "#fffbeb" : "#ecfdf5" }}>
        <b>{d.preguntas.length} preguntas</b>{cuenta.map(([n, c]) => <span key={n}>{n}: {c}</span>)}
        <span>{incompletas ? `⚠ ${incompletas} incompleta(s)` : "✓ Todas completas"}</span>
        <span className="text-slate-500">Mezcla niveles: de recordar a analizar.</span>
      </div>
      {d.preguntas.map((p, i) => (
        <div key={p.id} className="rounded-2xl border-2 border-black bg-white p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <b>{i + 1}.</b>
            <select value={p.tipo} onChange={(e) => setP(p.id, (x) => ({ ...x, tipo: e.target.value }))} aria-label="Tipo" className="rounded-lg border border-slate-300 px-2 py-1 text-sm">{Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <select value={p.nivel} onChange={(e) => setP(p.id, (x) => ({ ...x, nivel: e.target.value }))} aria-label="Nivel" className="rounded-lg border border-slate-300 px-2 py-1 text-sm">{NIVELES.map((n) => <option key={n}>{n}</option>)}</select>
            <span className="ml-auto flex gap-1"><button onClick={() => mover(i, -1)} aria-label="Subir" className="px-2 rounded bg-slate-100">↑</button><button onClick={() => mover(i, 1)} aria-label="Bajar" className="px-2 rounded bg-slate-100">↓</button><button onClick={() => setD((x) => ({ ...x, preguntas: x.preguntas.filter((q) => q.id !== p.id) }))} aria-label="Quitar pregunta" className="px-2 rounded bg-rose-50 text-rose-600">🗑</button></span>
          </div>
          <textarea value={p.q} onChange={(e) => setP(p.id, (x) => ({ ...x, q: e.target.value.slice(0, 600) }))} rows={2} placeholder="Enunciado" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm" />
          {p.tipo === "mc" && p.opts.map((o, k) => (
            <div key={k} className="flex items-center gap-2"><input type="radio" name={`ok-${p.id}`} checked={p.ok === k} onChange={() => setP(p.id, (x) => ({ ...x, ok: k }))} aria-label={`Correcta: ${L[k]}`} /><b className="w-5">{L[k]}</b><input value={o} onChange={(e) => setP(p.id, (x) => ({ ...x, opts: x.opts.map((z, j) => (j === k ? e.target.value.slice(0, 200) : z)) }))} className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2 py-1 text-sm" /></div>
          ))}
          {p.tipo === "vf" && <div className="flex gap-3 text-sm font-bold"><label><input type="radio" checked={p.vf} onChange={() => setP(p.id, (x) => ({ ...x, vf: true }))} /> Verdadero</label><label><input type="radio" checked={!p.vf} onChange={() => setP(p.id, (x) => ({ ...x, vf: false }))} /> Falso</label></div>}
          {p.tipo === "rel" && <>{p.pares.map((x, k) => <div key={k} className="grid grid-cols-2 gap-2"><input value={x.a} placeholder={`Columna A, ${k + 1}`} onChange={(e) => setP(p.id, (q) => ({ ...q, pares: q.pares.map((z, j) => (j === k ? { ...z, a: e.target.value.slice(0, 120) } : z)) }))} className="rounded-lg border border-slate-300 px-2 py-1 text-sm" /><input value={x.b} placeholder="Su pareja correcta" onChange={(e) => setP(p.id, (q) => ({ ...q, pares: q.pares.map((z, j) => (j === k ? { ...z, b: e.target.value.slice(0, 120) } : z)) }))} className="rounded-lg border border-slate-300 px-2 py-1 text-sm" /></div>)}
            {p.pares.length < 6 && <button onClick={() => setP(p.id, (q) => ({ ...q, pares: [...q.pares, { a: "", b: "" }] }))} className="text-xs font-bold text-violet-700">+ Agregar pareja</button>}</>}
          {p.tipo === "corta" && <input value={p.r} onChange={(e) => setP(p.id, (x) => ({ ...x, r: e.target.value.slice(0, 300) }))} placeholder="Respuesta esperada" className="w-full rounded-lg border border-slate-300 px-2 py-1 text-sm" />}
          <textarea value={p.exp} onChange={(e) => setP(p.id, (x) => ({ ...x, exp: e.target.value.slice(0, 500) }))} rows={2} placeholder="Explicación para la clave (por qué es correcta y por qué las otras no)" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm bg-slate-50" />
        </div>
      ))}
      <button onClick={() => d.preguntas.length < 60 && setD((x) => ({ ...x, preguntas: [...x.preguntas, nueva(x.preguntas[x.preguntas.length - 1]?.tipo || "mc")] }))} className="rounded-xl border-2 border-black bg-white px-4 py-2.5 font-extrabold">+ Agregar pregunta</button>
    </div>
  );
}
export default AulaExamenes;
