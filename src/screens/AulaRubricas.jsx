import React, { useEffect, useRef, useState } from "react";
import { listarDocs, guardarDoc, borrarDoc, mensajeError, copiar, CSS_IMPRIMIR } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const NOMBRES = { 3: ["Logrado", "En proceso", "Por mejorar"], 4: ["Superior", "Alto", "Básico", "Bajo"] };
const VAGAS = /\b(excelente|buen[oa]s?|regular|mal[oa]s?|adecuad[oa]s?|suficiente|correct[oa]|apropiad[oa]|aceptable|muy|bastante|algo|generalmente)\b/i;
const crear = (nCrit = 4, nNiv = 4, puntos = true) => ({
  tarea: "", grado: "", puntos, niveles: NOMBRES[nNiv].map((n, i) => ({ nombre: n, pts: nNiv - i })),
  criterios: Array.from({ length: nCrit }, (_, i) => ({ nombre: `Criterio ${i + 1}`, desc: Array(nNiv).fill("") })),
});
const aYo = (t) => { const s = String(t || "").trim().replace(/\.$/, ""); return s ? `Yo puedo ${s.charAt(0).toLowerCase()}${s.slice(1)}.` : ""; };

// Rúbricas escritas por ti: tabla de criterios × niveles, revisor de palabras vagas, versión «Yo puedo…», impresión carta y copia.
export function AulaRubricas() {
  const [lista, setLista] = useState(null), [err, setErr] = useState(""), [sel, setSel] = useState(null);
  const cargar = async () => { try { setLista(await listarDocs("rubrica")); setErr(""); } catch (e) { setErr(mensajeError(e)); setLista([]); } };
  useEffect(() => { cargar(); }, []);
  if (sel) return <Editor doc={sel} onSalir={() => { setSel(null); cargar(); }} />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2"><h2 className="text-lg font-extrabold">📏 Rúbricas</h2><button onClick={() => setSel({ id: null, nombre: "Nueva rúbrica", datos: crear() })} className="ml-auto rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">+ Nueva rúbrica</button></div>
      <p className="text-sm text-slate-600">Entrega la versión para estudiantes <b>antes</b> del proyecto: así saben cómo se ve el éxito y pueden autoevaluarse.</p>
      {err && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{err}</p>}
      {lista === null ? <p className="text-sm text-slate-500">Cargando…</p> : !lista.length ? <p className="text-sm text-slate-500">Aún no tienes rúbricas.</p> : (
        <div className="grid gap-2 sm:grid-cols-2">{lista.map((d) => (
          <div key={d.id} className="rounded-2xl border-2 border-black bg-white p-3 flex items-center gap-2">
            <button onClick={() => setSel({ id: d.id, nombre: d.nombre, datos: { ...crear(), ...d.datos } })} className="flex-1 min-w-0 text-left"><b className="block truncate">{d.nombre}</b><span className="text-xs text-slate-500">{(d.datos?.criterios || []).length} criterios · {(d.datos?.niveles || []).length} niveles</span></button>
            <button onClick={async () => { try { await borrarDoc(d.id); cargar(); } catch (e) { setErr(mensajeError(e)); } }} aria-label={`Borrar ${d.nombre}`} className="text-rose-600 font-bold px-2">🗑</button>
          </div>))}</div>
      )}
    </div>
  );
}

function Editor({ doc, onSalir }) {
  const [nombre, setNombre] = useState(doc.nombre), [d, setD] = useState(doc.datos), [vista, setVista] = useState("editar"), [estado, setEstado] = useState(""), [aviso, setAviso] = useState("");
  const idRef = useRef(doc.id), cola = useRef(Promise.resolve()), prim = useRef(true), dRef = useRef(d), nRef = useRef(nombre);
  dRef.current = d; nRef.current = nombre;
  const guardar = () => { setEstado("Guardando…"); cola.current = cola.current.then(async () => { try { idRef.current = await guardarDoc("rubrica", { id: idRef.current, nombre: nRef.current, datos: dRef.current }); setEstado("✓ Guardado"); } catch (e) { setEstado(mensajeError(e)); } }); return cola.current; };
  useEffect(() => { if (prim.current) { prim.current = false; return undefined; } const t = setTimeout(guardar, 900); return () => clearTimeout(t); }, [d, nombre]); // eslint-disable-line

  const nNiv = d.niveles.length;
  const setNiv = (n) => setD((x) => ({ ...x, niveles: NOMBRES[n].map((nm, i) => x.niveles[i] || { nombre: nm, pts: n - i }).slice(0, n).map((v, i) => ({ ...v, pts: x.puntos ? v.pts : n - i })), criterios: x.criterios.map((c) => ({ ...c, desc: Array.from({ length: n }, (_, i) => c.desc[i] || "") })) }));
  const setCrit = (i, f) => setD((x) => ({ ...x, criterios: x.criterios.map((c, k) => (k === i ? f(c) : c)) }));
  const nCrit = (n) => setD((x) => { const c = [...x.criterios]; while (c.length < n) c.push({ nombre: `Criterio ${c.length + 1}`, desc: Array(x.niveles.length).fill("") }); return { ...x, criterios: c.slice(0, n) }; });
  const vagas = d.criterios.reduce((n, c) => n + c.desc.filter((t) => VAGAS.test(t)).length, 0);
  const total = d.puntos ? d.criterios.length * Math.max(...d.niveles.map((n) => Number(n.pts) || 0)) : 0;

  const tsv = (alumno) => {
    const enc = ["Criterio", ...d.niveles.map((n) => `${n.nombre}${d.puntos ? ` (${n.pts})` : ""}`)].join("\t");
    return [enc, ...d.criterios.map((c) => [c.nombre, ...c.desc.map((t) => (alumno ? aYo(t) : t))].join("\t"))].join("\n");
  };
  const imprimir = (v) => { setVista(v); setTimeout(() => window.print(), 250); };
  const alumno = vista === "alumno";

  return (
    <div className="space-y-3">
      <style>{CSS_IMPRIMIR}</style>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={async () => { await guardar(); onSalir(); }} className="rounded-xl bg-slate-100 px-3 py-2 font-bold">← Mis rúbricas</button>
        <input value={nombre} onChange={(e) => setNombre(e.target.value.slice(0, 120))} aria-label="Nombre de la rúbrica" className="flex-1 min-w-[160px] rounded-xl border border-slate-300 px-3 py-2 font-bold" />
        <span className="text-xs text-slate-500">{estado}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {[["editar", "✏️ Editar"], ["docente", "👩‍🏫 Versión docente"], ["alumno", "🙋 Yo puedo… (estudiantes)"]].map(([k, t]) => <button key={k} onClick={() => setVista(k)} className={`rounded-xl border-2 border-black px-4 py-2 font-bold ${vista === k ? "bg-black text-[#FFFD74]" : "bg-white"}`}>{t}</button>)}
        {vista !== "editar" && <><button onClick={() => imprimir(vista)} className="rounded-xl border-2 border-black bg-white px-4 py-2 font-bold">🖨️ Imprimir (carta)</button><button onClick={async () => setAviso((await copiar(tsv(alumno))) ? "Copiada: pégala en Word o Excel." : "No se pudo copiar.")} className="rounded-xl border-2 border-black bg-white px-4 py-2 font-bold">📋 Copiar tabla</button><span className="text-sm self-center">{aviso}</span></>}
      </div>

      {vista === "editar" ? (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-sm font-bold sm:col-span-2">Tarea o proyecto<input value={d.tarea} onChange={(e) => setD((x) => ({ ...x, tarea: e.target.value.slice(0, 200) }))} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
            <label className="text-sm font-bold">Grado<input value={d.grado} onChange={(e) => setD((x) => ({ ...x, grado: e.target.value.slice(0, 20) }))} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm font-bold">
            <label>Criterios <select value={d.criterios.length} onChange={(e) => nCrit(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1">{[3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
            <label>Niveles <select value={nNiv} onChange={(e) => setNiv(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1">{[3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={d.puntos} onChange={(e) => setD((x) => ({ ...x, puntos: e.target.checked }))} /> Puntos por nivel</label>
            {d.puntos && <span className="text-slate-500">Total posible: {total}</span>}
          </div>
          <div className={`rounded-2xl border p-2.5 text-sm ${vagas ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
            {vagas ? <>Hay <b>{vagas}</b> descriptor(es) con palabras vagas (“bueno”, “excelente”, “adecuado”, “muy”…). Reemplázalos por algo que se vea: cantidades, acciones, ejemplos.</> : "Sin palabras vagas detectadas. Revisa que cada descriptor describa algo observable y medible (por ejemplo: «incluye 3 ejemplos del texto»)."}
          </div>
          <div className="overflow-x-auto"><table className="min-w-[760px] w-full border-collapse text-sm">
            <thead><tr><th className="border border-slate-300 bg-slate-50 p-2 text-left w-40">Criterio</th>{d.niveles.map((n, i) => (
              <th key={i} className="border border-slate-300 bg-slate-50 p-2"><input value={n.nombre} onChange={(e) => setD((x) => ({ ...x, niveles: x.niveles.map((v, k) => (k === i ? { ...v, nombre: e.target.value.slice(0, 20) } : v)) }))} aria-label="Nombre del nivel" className="w-full rounded border border-slate-300 px-1 py-1 text-center font-bold" />
                {d.puntos && <input type="number" min="0" max="100" value={n.pts} onChange={(e) => setD((x) => ({ ...x, niveles: x.niveles.map((v, k) => (k === i ? { ...v, pts: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : v)) }))} aria-label="Puntos del nivel" className="w-16 mt-1 rounded border border-slate-300 px-1 py-1 text-center" />}</th>))}</tr></thead>
            <tbody>{d.criterios.map((c, i) => (
              <tr key={i}><td className="border border-slate-300 p-1.5 align-top"><textarea value={c.nombre} rows={2} onChange={(e) => setCrit(i, (x) => ({ ...x, nombre: e.target.value.slice(0, 80) }))} aria-label="Criterio" className="w-full rounded border border-slate-300 px-1.5 py-1 font-bold" /></td>
                {c.desc.map((t, k) => <td key={k} className={`border border-slate-300 p-1.5 align-top ${VAGAS.test(t) ? "bg-amber-50" : ""}`}><textarea value={t} rows={4} onChange={(e) => setCrit(i, (x) => ({ ...x, desc: x.desc.map((z, j) => (j === k ? e.target.value.slice(0, 400) : z)) }))} aria-label={`${c.nombre}, ${d.niveles[k]?.nombre}`} className="w-full rounded border border-slate-300 px-1.5 py-1" /></td>)}</tr>))}</tbody>
          </table></div>
        </>
      ) : (
        <div id="aula-imprimir" className="bg-white text-black rounded-2xl border border-slate-300 p-4 overflow-x-auto">
          <h3 className="text-xl font-extrabold">{alumno ? "Mi rúbrica: así se ve el éxito" : "Rúbrica"} · {nombre}</h3>
          <p className="text-sm mb-2">{d.tarea && <>Tarea: <b>{d.tarea}</b>. </>}{d.grado && <>Grado: {d.grado}. </>}{d.puntos && !alumno && <>Total: {total} puntos.</>}</p>
          <table className="w-full border-collapse text-sm" style={{ minWidth: 640 }}>
            <thead><tr><th style={{ border: "1px solid #000", background: AMARILLO, padding: 6, textAlign: "left" }}>Criterio</th>{d.niveles.map((n, i) => <th key={i} style={{ border: "1px solid #000", background: AMARILLO, padding: 6 }}>{n.nombre}{d.puntos && !alumno ? ` (${n.pts})` : ""}</th>)}</tr></thead>
            <tbody>{d.criterios.map((c, i) => <tr key={i}><td style={{ border: "1px solid #000", padding: 6, fontWeight: 700, verticalAlign: "top" }}>{c.nombre}</td>{c.desc.map((t, k) => <td key={k} style={{ border: "1px solid #000", padding: 6, verticalAlign: "top" }}>{alumno ? aYo(t) : t}</td>)}</tr>)}</tbody>
          </table>
          {alumno && <p className="text-sm mt-3">Mi autoevaluación: marco con ✔ el nivel en el que creo estar en cada criterio y escribo qué voy a mejorar: ______________________________</p>}
          {!alumno && <p className="text-sm mt-3">Estudiante: ____________________ Fecha: __________ Puntaje: ______ / {total || "—"}</p>}
        </div>
      )}
    </div>
  );
}
export default AulaRubricas;
