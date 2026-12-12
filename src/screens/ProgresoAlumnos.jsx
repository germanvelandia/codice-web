import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { useDocClave, aviso, copiar } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const CAMPOS = [["alumno", "Alumno"], ["nota", "Calificación"], ["tarea", "Tarea"], ["fecha", "Fecha"], ["cat", "Categoría"]];
const DETECTA = { alumno: /alumn|estudiant|student/i, nota: /calific|nota|punt|grade|score/i, tarea: /tarea|activid|task|trabajo|evalu/i, fecha: /fecha|date/i, cat: /categor|tipo|type|rubro/i };

// ---------- lectura del CSV (acepta coma, punto y coma o tabulador; comillas; decimal con coma) ----------
function leerCSV(texto) {
  const t = String(texto || "").replace(/^﻿/, ""), primera = t.split(/\r?\n/)[0] || "";
  const sep = [";", "\t", ","].map((d) => [d, primera.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const filas = []; let f = "", r = [], q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === sep) { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); f = ""; if (r.some((x) => x.trim())) filas.push(r); r = []; }
    else f += c;
  }
  r.push(f); if (r.some((x) => x.trim())) filas.push(r);
  return filas;
}
const numero = (v) => { const n = Number(String(v ?? "").trim().replace("%", "").replace(",", ".")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null; };
const fechaISO = (v) => { const s = String(v || "").trim(); let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`; m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; return ""; };
const detectar = (enc) => { const usado = new Set(), mapa = {}; ["alumno", "nota", "fecha", "cat", "tarea"].forEach((k) => { const i = enc.findIndex((h, j) => !usado.has(j) && DETECTA[k].test(h)); if (i >= 0) { mapa[k] = i; usado.add(i); } }); if (mapa.alumno === undefined) { const i = enc.findIndex((h, j) => !usado.has(j) && /nombre|name/i.test(h)); if (i >= 0) mapa.alumno = i; } return mapa; };

// ---------- cálculo ----------
const prom = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r1 = (x) => (x === null || x === undefined ? "—" : (Math.round(x * 10) / 10).toFixed(1));
function preparar(filas, pesos) {
  const acts = new Map(); let orden = 0;
  filas.forEach((f) => { const k = `${f.fecha || ""}|${f.tarea}`; if (!acts.has(k)) acts.set(k, { key: k, tarea: f.tarea, fecha: f.fecha || "", orden: orden++, notas: [] }); acts.get(k).notas.push(f.nota); });
  const conFechas = [...acts.values()].every((a) => a.fecha);
  const lista = [...acts.values()].sort((a, b) => (conFechas && a.fecha !== b.fecha ? (a.fecha < b.fecha ? -1 : 1) : a.orden - b.orden));
  lista.forEach((a, i) => { a.i = i; a.media = prom(a.notas); });
  const idx = new Map(lista.map((a) => [a.key, a.i]));
  const al = new Map();
  filas.forEach((f) => { if (!al.has(f.alumno)) al.set(f.alumno, []); al.get(f.alumno).push({ i: idx.get(`${f.fecha || ""}|${f.tarea}`), nota: f.nota, cat: f.cat || "General", tarea: f.tarea }); });
  const alumnos = [...al.entries()].map(([nombre, notas]) => {
    notas.sort((a, b) => a.i - b.i);
    const porCat = {}; notas.forEach((n) => { (porCat[n.cat] = porCat[n.cat] || []).push(n.nota); });
    const medias = Object.entries(porCat).map(([c, v]) => [c, prom(v)]);
    let p;
    const conPeso = pesos ? medias.filter(([c]) => pesos[c] > 0) : [];
    if (conPeso.length) { const tot = conPeso.reduce((s, [c]) => s + pesos[c], 0); p = conPeso.reduce((s, [c, m]) => s + m * pesos[c], 0) / tot; } else p = prom(notas.map((n) => n.nota));
    return { nombre, notas, porCat: Object.fromEntries(medias), prom: p };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return { acts: lista, alumnos };
}
function tendencia(notas, escala) {
  const v = notas.map((n) => n.nota).slice(-6); if (v.length < 3) return { t: 0, d: null };
  const m = Math.floor(v.length / 2), d = prom(v.slice(-m)) - prom(v.slice(0, v.length - m)), umbral = 0.04 * escala;
  return { t: d > umbral ? 1 : d < -umbral ? -1 : 0, d };
}

// ---------- gráfica de líneas en SVG ----------
function Linea({ series, n, min, max, umbral, etiquetas, alto = 190 }) {
  const W = 640, H = alto, m = { l: 34, r: 10, t: 10, b: 22 };
  const x = (i) => m.l + (n <= 1 ? (W - m.l - m.r) / 2 : (i * (W - m.l - m.r)) / (n - 1)), y = (v) => m.t + (1 - (v - min) / (max - min || 1)) * (H - m.t - m.b);
  const ticks = [min, min + (max - min) / 2, max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Gráfica de calificaciones en el tiempo">
      {ticks.map((t) => <g key={t}><line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="#e5e7eb" /><text x={m.l - 5} y={y(t) + 4} fontSize="10" textAnchor="end" fill="#6b7280">{r1(t)}</text></g>)}
      {umbral !== null && <><line x1={m.l} x2={W - m.r} y1={y(umbral)} y2={y(umbral)} stroke="#dc2626" strokeDasharray="4 4" /><text x={W - m.r} y={y(umbral) - 3} fontSize="9" textAnchor="end" fill="#dc2626">mínimo {r1(umbral)}</text></>}
      {series.map((s, k) => {
        const pts = s.pts.filter((p) => p.y !== null); const d = pts.map((p, j) => `${j ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
        return <g key={k}><path d={d} fill="none" stroke={s.color} strokeWidth={s.ancho || 2.5} strokeDasharray={s.punteada ? "5 4" : undefined} strokeLinejoin="round" />
          {!s.sinPuntos && pts.map((p) => <circle key={p.x} cx={x(p.x)} cy={y(p.y)} r="3.5" fill={s.color}><title>{`${etiquetas[p.x] || ""}: ${r1(p.y)}`}</title></circle>)}</g>;
      })}
      {etiquetas.map((e, i) => (n <= 8 || i % Math.ceil(n / 8) === 0) && <text key={i} x={x(i)} y={H - 6} fontSize="9" textAnchor="middle" fill="#6b7280">{String(e).slice(0, 10)}</text>)}
    </svg>
  );
}

// ---------- resumen para la junta (sin IA: arma las frases solo con los datos del alumno) ----------
function resumen(a, ctx) {
  const { escala, minimo, grupo } = ctx, cats = Object.entries(a.porCat).sort((x, y) => y[1] - x[1]);
  const mejor = cats[0], peor = cats[cats.length - 1], tend = tendencia(a.notas, escala), n = a.notas.length;
  const v = a.notas.map((q) => q.nota), ini = prom(v.slice(0, Math.max(1, Math.floor(v.length / 2)))), fin = prom(v.slice(-Math.max(1, Math.floor(v.length / 2))));
  const objetivo = (x) => Math.min(escala, Math.round((x + 0.06 * escala) * 10) / 10);
  const bajo = a.prom < minimo;
  const metaCat = cats.length > 1 && peor[1] < (mejor[1] - 0.02 * escala) ? peor : null;
  const nombre = a.nombre.split(" ")[0];
  const es = {
    datos: `${nombre} tiene ${n} calificaciones registradas con un promedio de ${r1(a.prom)} sobre ${r1(escala)}${grupo !== null ? ` (promedio del grupo: ${r1(grupo)})` : ""}. Su tendencia reciente es ${tend.t > 0 ? "ascendente" : tend.t < 0 ? "descendente" : "estable"}.`,
    logro: tend.t > 0 ? `Logro: mejoró de ${r1(ini)} a ${r1(fin)} entre sus primeras y sus últimas calificaciones.` : mejor ? `Logro: su mejor desempeño está en ${mejor[0]}, con promedio de ${r1(mejor[1])}.` : "",
    meta: metaCat ? `Meta: subir su promedio en ${metaCat[0]} de ${r1(metaCat[1])} a ${r1(objetivo(metaCat[1]))} en el próximo periodo.` : `Meta: ${bajo ? `alcanzar al menos ${r1(minimo)} de promedio general` : `mantener o superar su promedio de ${r1(a.prom)}`} en el próximo periodo.`,
  };
  const en = {
    datos: `${nombre} has ${n} recorded grades with an average of ${r1(a.prom)} out of ${r1(escala)}${grupo !== null ? ` (class average: ${r1(grupo)})` : ""}. Recent trend: ${tend.t > 0 ? "improving" : tend.t < 0 ? "declining" : "steady"}.`,
    logro: tend.t > 0 ? `Achievement: improved from ${r1(ini)} to ${r1(fin)} between the first and the most recent grades.` : mejor ? `Achievement: strongest performance is in ${mejor[0]}, with an average of ${r1(mejor[1])}.` : "",
    meta: metaCat ? `Goal: raise the ${metaCat[0]} average from ${r1(metaCat[1])} to ${r1(objetivo(metaCat[1]))} next period.` : `Goal: ${bajo ? `reach an overall average of at least ${r1(minimo)}` : `maintain or exceed the current average of ${r1(a.prom)}`} next period.`,
  };
  return { es: [es.datos, es.logro, es.meta].filter(Boolean).join("\n"), en: [en.datos, en.logro, en.meta].filter(Boolean).join("\n") };
}

// ---------- pantalla ----------
export function VistaProgresoAlumnos({ grados = [], gradoActivo, materiaActiva }) {
  const [fuente, setFuente] = useState("codice");
  const [gradoId, setGradoId] = useState(() => gradoActivo || grados[0]?.id || "");
  const [materias, setMaterias] = useState([]), [materiaId, setMateriaId] = useState(materiaActiva || "");
  const [periodo, setPeriodo] = useState("todos"), [periodos, setPeriodos] = useState([]);
  const [crudo, setCrudo] = useState(null), [pesos, setPesos] = useState(null), [escala, setEscala] = useState(5), [minimo, setMinimo] = useState(3.5), [cargando, setCargando] = useState(false), [err, setErr] = useState("");
  const [csv, cambiarCsv, estado] = useDocClave("progreso", "ultimo_csv", "Último CSV de progreso", { texto: "", mapa: {}, minimo: "" });
  const [ajustar, setAjustar] = useState(false), [sel, setSel] = useState(null), [aviso2, setAviso2] = useState(""), fileRef = useRef(null);

  useEffect(() => { api.fetchMaterias().then((m) => { setMaterias(m); setMateriaId((a) => (m.some((x) => x.id === a) ? a : m[0]?.id || "")); }).catch(() => setMaterias([])); }, []);
  useEffect(() => { if (grados.length && !grados.some((g) => g.id === gradoId)) setGradoId(grados[0].id); }, [grados]); // eslint-disable-line

  // datos de CÓDICE: actividades y notas de la asignatura en el curso
  useEffect(() => {
    if (fuente !== "codice" || !gradoId || !materiaId) { return undefined; }
    let vivo = true; setCargando(true); setErr(""); setSel(null);
    (async () => {
      try {
        const [cfg, cats, ests, acts] = await Promise.all([
          api.fetchNotasConfig(materiaId), api.fetchCategorias(materiaId), api.fetchEstudiantesPorGrado(gradoId),
          supabase.from("notas_actividades").select("*").eq("materia_id", materiaId).eq("grado_id", gradoId).order("id").then((r) => { if (r.error) throw r.error; return r.data || []; }),
        ]);
        const vals = await api.fetchValores(acts.map((a) => a.id));
        if (!vivo) return;
        const nomEst = new Map(ests.map((e) => [e.id, String(e.nombre || "").trim()])), catPorId = new Map(cats.map((c) => [c.id, c.nombre])), actPorId = new Map(acts.map((a) => [a.id, a]));
        const filas = vals.map((v) => { const a = actPorId.get(v.actividad_id), n = numero(v.valor); const nom = nomEst.get(v.estudiante_id); return a && n !== null && nom ? { alumno: nom, tarea: a.nombre || `Actividad ${a.id}`, fecha: fechaISO(a.fecha), cat: catPorId.get(a.categoria_id) || "General", nota: n, periodo: String(a.periodo ?? "") } : null; }).filter(Boolean);
        const pe = [...new Set(filas.map((f) => f.periodo))].sort(); setPeriodos(pe);
        setPesos(Object.fromEntries(cats.map((c) => [c.nombre, Number(c.porcentaje) || 0])));
        setEscala(Number(cfg.nota_maxima) || 5); setMinimo(Number(cfg.nota_minima) || 3.5); setCrudo(filas);
      } catch (e) { if (vivo) { setErr(e.message || "No se pudieron cargar las notas."); setCrudo([]); } }
      if (vivo) setCargando(false);
    })();
    return () => { vivo = false; };
  }, [fuente, gradoId, materiaId]);

  // datos del CSV
  const tabla = useMemo(() => (csv?.texto ? leerCSV(csv.texto) : []), [csv?.texto]);
  const enc = tabla[0] || [];
  const mapa = useMemo(() => ({ ...detectar(enc), ...(csv?.mapa || {}) }), [enc, csv?.mapa]);
  const csvListo = mapa.alumno !== undefined && mapa.nota !== undefined && (mapa.tarea !== undefined || mapa.fecha !== undefined);
  const filasCsv = useMemo(() => {
    if (!csvListo) return [];
    return tabla.slice(1).map((r) => { const n = numero(r[mapa.nota]), a = String(r[mapa.alumno] || "").trim(); if (n === null || !a) return null; return { alumno: a, nota: n, tarea: String((mapa.tarea !== undefined ? r[mapa.tarea] : r[mapa.fecha]) || "Actividad").trim(), fecha: mapa.fecha !== undefined ? fechaISO(r[mapa.fecha]) : "", cat: mapa.cat !== undefined ? String(r[mapa.cat] || "").trim() || "General" : "General", periodo: "" }; }).filter(Boolean);
  }, [tabla, mapa, csvListo]);
  const escalaCsv = useMemo(() => { const mx = Math.max(0, ...filasCsv.map((f) => f.nota)); return mx <= 5 ? 5 : mx <= 10 ? 10 : 100; }, [filasCsv]);

  const filas = fuente === "csv" ? filasCsv : (crudo || []).filter((f) => periodo === "todos" || f.periodo === periodo);
  const esc = fuente === "csv" ? escalaCsv : escala;
  const min = fuente === "csv" ? (Number(csv?.minimo) || Math.round(0.7 * escalaCsv * 10) / 10) : minimo;
  const { acts, alumnos } = useMemo(() => preparar(filas, fuente === "csv" ? null : pesos), [filas, pesos, fuente]);
  const grupo = prom(alumnos.map((a) => a.prom).filter((x) => x !== null));
  const bajo = alumnos.filter((a) => a.prom < min).length;
  const etiquetas = acts.map((a) => a.fecha ? a.fecha.slice(5) : a.tarea);
  const alumno = alumnos.find((a) => a.nombre === sel);
  const res = alumno ? resumen(alumno, { escala: esc, minimo: min, grupo }) : null;

  const cargarArchivo = (e) => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 400000) { setAviso2("El archivo es muy grande (máx. 400 KB)."); return; } const lector = new FileReader(); lector.onload = () => { cambiarCsv((x) => ({ ...x, texto: String(lector.result).slice(0, 250000), mapa: {} })); setFuente("csv"); setAviso2(""); }; lector.readAsText(f); e.target.value = ""; };
  const cop = async (t) => setAviso2((await copiar(t)) ? "Copiado." : "No se pudo copiar.");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-extrabold">📈 Progreso por alumno</h2>
        {[["codice", "Notas de CÓDICE"], ["csv", "Archivo CSV"]].map(([k, t]) => <button key={k} onClick={() => { setFuente(k); setSel(null); }} className={`rounded-xl border-2 border-black px-4 py-2 font-bold ${fuente === k ? "bg-black text-[#FFFD74]" : "bg-white"}`}>{t}</button>)}
        {fuente === "csv" && <span className="text-xs text-slate-500 ml-auto">{aviso[estado]}</span>}
      </div>

      {fuente === "codice" ? (
        <div className="flex flex-wrap gap-2 items-center">
          <select aria-label="Curso" value={gradoId} onChange={(e) => setGradoId(e.target.value === "" ? "" : (grados.find((g) => String(g.id) === e.target.value)?.id ?? e.target.value))} className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold">{grados.map((g) => <option key={g.id} value={g.id}>{g.nombre || `Curso ${g.id}`}</option>)}</select>
          <select aria-label="Asignatura" value={materiaId} onChange={(e) => setMateriaId(Number(e.target.value) || e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold">{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
          <select aria-label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold"><option value="todos">Todos los periodos</option>{periodos.map((p) => <option key={p} value={p}>Periodo {p}</option>)}</select>
          <span className="text-xs text-slate-500">Escala 1–{r1(escala)} · mínimo aprobatorio {r1(minimo)}. El promedio pondera por el porcentaje de cada categoría.</span>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2">
          <div className="flex flex-wrap gap-2 items-center">
            <button onClick={() => fileRef.current?.click()} className="rounded-xl bg-black text-[#FFFD74] font-bold px-4 py-2">📂 Subir CSV</button>
            <input ref={fileRef} type="file" accept=".csv,.txt,text/csv" onChange={cargarArchivo} className="hidden" />
            <span className="text-sm text-slate-600">o pega el contenido aquí abajo. Columnas esperadas: alumno, fecha, tarea, categoría, calificación.</span>
            {csv?.texto && <button onClick={() => { cambiarCsv((x) => ({ ...x, texto: "", mapa: {} })); setSel(null); }} className="ml-auto text-rose-600 font-bold text-sm">Borrar archivo guardado</button>}
          </div>
          <textarea value={csv?.texto || ""} onChange={(e) => cambiarCsv((x) => ({ ...x, texto: e.target.value.slice(0, 250000), mapa: {} }))} rows={3} placeholder="alumno,fecha,tarea,categoría,calificación" className="w-full rounded-xl border border-slate-300 p-2 text-xs font-mono" />
          {enc.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-sm">{csvListo ? <span className="text-emerald-700 font-bold">✓ Columnas reconocidas · {filasCsv.length} calificaciones · escala 0–{escalaCsv}</span> : <span className="text-amber-700 font-bold">No pude reconocer todas las columnas: elige cuál es cuál.</span>} <button onClick={() => setAjustar((v) => !v)} className="text-violet-700 font-bold ml-2">{ajustar || !csvListo ? "Ocultar" : "Ajustar columnas"}</button></div>
              {(ajustar || !csvListo) && <div className="flex flex-wrap gap-2">{CAMPOS.map(([k, t]) => <label key={k} className="text-xs font-bold">{t}{k === "alumno" || k === "nota" ? " *" : ""}<select value={mapa[k] ?? ""} onChange={(e) => cambiarCsv((x) => ({ ...x, mapa: { ...x.mapa, [k]: e.target.value === "" ? undefined : Number(e.target.value) } }))} className="block rounded-lg border border-slate-300 px-2 py-1 font-normal mt-0.5"><option value="">(ninguna)</option>{enc.map((h, i) => <option key={i} value={i}>{h || `Columna ${i + 1}`}</option>)}</select></label>)}
                <label className="text-xs font-bold">Mínimo aprobatorio<input type="number" step="0.1" value={csv?.minimo || ""} placeholder={String(Math.round(0.7 * escalaCsv * 10) / 10)} onChange={(e) => cambiarCsv((x) => ({ ...x, minimo: e.target.value }))} className="block w-24 rounded-lg border border-slate-300 px-2 py-1 font-normal mt-0.5" /></label></div>}
            </div>
          )}
        </div>
      )}
      {err && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{err}</p>}
      {aviso2 && <p className="text-sm font-bold">{aviso2}</p>}

      {cargando ? <p className="text-sm text-slate-500">Cargando notas…</p> : !alumnos.length ? (
        <p className="text-sm text-slate-500">{fuente === "csv" ? "Sube o pega un CSV para ver el tablero." : "No hay notas registradas para esta asignatura y curso."}</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[["Promedio del grupo", r1(grupo), `de ${r1(esc)}`], ["Alumnos", alumnos.length, `${acts.length} actividades`], [`Por debajo de ${r1(min)}`, bajo, bajo ? "necesitan apoyo" : "¡ninguno!"]].map(([t, v, s], i) => (
              <div key={t} className="rounded-3xl p-4" style={{ background: i === 2 && bajo ? "#000" : i === 2 ? AMARILLO : "#000", color: i === 2 && !bajo ? "#000" : AMARILLO, border: "2px solid #000" }}>
                <div className="text-xs font-bold opacity-80">{t}</div><div className="font-black leading-none my-1" style={{ fontSize: "clamp(2.2rem,6vw,3.6rem)" }}>{v}</div><div className="text-xs opacity-80">{s}</div>
              </div>))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3">
            <b className="text-sm">Promedio del grupo en el tiempo</b>
            <Linea n={acts.length} min={0} max={esc} umbral={min} etiquetas={etiquetas} series={[{ color: "#111", pts: acts.map((a) => ({ x: a.i, y: a.media })) }]} />
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 text-xs font-bold text-slate-500">Alumnos (toca uno para ver su detalle)</div>
              <div className="max-h-[480px] overflow-auto divide-y divide-slate-100">
                {alumnos.map((a) => { const t = tendencia(a.notas, esc); return (
                  <button key={a.nombre} onClick={() => setSel(a.nombre)} className={`w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[#FFFD74]/40 ${sel === a.nombre ? "bg-[#FFFD74]" : ""}`}>
                    <span className="flex-1 min-w-0 truncate font-bold">{a.nombre}</span>
                    <span className={`font-black tabular-nums ${a.prom < min ? "text-rose-600" : ""}`}>{r1(a.prom)}</span>
                    <span title={t.t > 0 ? "Va subiendo" : t.t < 0 ? "Va bajando" : t.d === null ? "Pocas notas" : "Estable"} className="w-6 text-center font-black" style={{ color: t.t > 0 ? "#16a34a" : t.t < 0 ? "#dc2626" : "#64748b" }}>{t.d === null ? "·" : t.t > 0 ? "▲" : t.t < 0 ? "▼" : "▬"}</span>
                  </button>); })}
              </div>
              <div className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-100">▲ sube · ▬ estable · ▼ baja (compara sus últimas notas con las anteriores; con menos de 3 notas no se calcula).</div>
            </div>
            <div className="rounded-2xl border-2 border-black bg-white p-3 space-y-3 min-h-[200px]">
              {!alumno ? <p className="text-sm text-slate-500">Elige un alumno de la lista.</p> : (
                <>
                  <div className="flex items-center gap-2"><b className="text-lg truncate flex-1">{alumno.nombre}</b><span className="font-black text-2xl">{r1(alumno.prom)}</span></div>
                  <Linea n={acts.length} min={0} max={esc} umbral={min} etiquetas={etiquetas} alto={170}
                    series={[{ color: "#9ca3af", punteada: true, ancho: 1.5, sinPuntos: true, pts: acts.map((a) => ({ x: a.i, y: a.media })) }, { color: "#111", pts: alumno.notas.map((n) => ({ x: n.i, y: n.nota })) }]} />
                  <p className="text-[11px] text-slate-500 -mt-2">Línea negra: sus notas · gris punteada: promedio del grupo.</p>
                  <div><b className="text-sm">Promedio por categoría</b>
                    {Object.entries(alumno.porCat).map(([c, v]) => <div key={c} className="flex items-center gap-2 text-sm py-0.5"><span className="w-28 truncate">{c}</span><div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden"><div className="h-full" style={{ width: `${Math.min(100, (v / esc) * 100)}%`, background: v < min ? "#dc2626" : "#111" }} /></div><b className="w-9 text-right tabular-nums">{r1(v)}</b></div>)}</div>
                  <div className="rounded-xl p-3 space-y-2" style={{ background: AMARILLO, border: "2px solid #000" }}>
                    <b className="text-sm">📋 Resumen para la junta</b>
                    <div className="grid gap-2 md:grid-cols-2">
                      {[["Español", res.es], ["English", res.en]].map(([t, x]) => <div key={t} className="rounded-lg bg-white p-2 text-sm"><div className="flex items-center"><b className="text-xs">{t}</b><button onClick={() => cop(x)} className="ml-auto text-xs font-bold bg-black text-[#FFFD74] rounded px-2 py-1">Copiar</button></div><p className="whitespace-pre-wrap mt-1">{x}</p></div>)}
                    </div>
                    <p className="text-[11px]">Armado solo con las notas de este alumno; léelo y ajústalo antes de la junta.</p>
                  </div>
                </>)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
export default VistaProgresoAlumnos;
