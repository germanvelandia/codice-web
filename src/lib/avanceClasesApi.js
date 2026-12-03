import { supabase } from "./supabaseClient";

// Avance de clases: cruza lo PLANEADO (planeaciones: unidades y clases) con lo REAL (planeacion_dictados).
// Un plan de "nivel" (ej. grado 8) aplica a todos sus cursos (801, 802…), igual que en Planeaciones.
export const ESTADOS = [
  { key: "pendiente", label: "Pendiente", corto: "Pend.", color: "#b7791f" },
  { key: "dictada", label: "Dictada como se planeó", corto: "Dictada", color: "#236858" },
  { key: "alterada", label: "Dictada, con cambios (parcial)", corto: "Parcial", color: "#c2680c" },
  { key: "aplazada", label: "Aplazada / reprogramada", corto: "Aplazada", color: "#6d5bd0" },
  { key: "cancelada", label: "Cancelada", corto: "Cancel.", color: "#b42318" },
];
export const nivelDe = (cursoId) => String(cursoId).slice(0, -2) || String(cursoId);
const aplica = (unidad, cursoId) => unidad.grado_id === cursoId || unidad.grado_id === nivelDe(cursoId);
const lotes = (arr, n = 200) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };

async function traer(q) { // paginado: Supabase entrega máx. 1000 por consulta
  let todo = [], ini = 0;
  for (;;) { const { data, error } = await q().range(ini, ini + 999); if (error) throw error; todo = todo.concat(data || []); if (!data || data.length < 1000) break; ini += 1000; }
  return todo;
}

// Carga todo el periodo en 3 consultas y arma el avance para cada materia × curso.
export async function fetchAvance({ materias, cursos, periodo }) {
  const ids = new Set(materias.map((m) => String(m.id)));
  const unidadesTodas = await traer(() => supabase.from("planeaciones").select("id, titulo, materia_id, materias_extra, grado_id, periodo, orden").eq("tipo", "unidad").eq("periodo", periodo).order("orden"));
  const unidades = unidadesTodas.filter((u) => ids.has(String(u.materia_id)) || (u.materias_extra || []).some((x) => ids.has(String(x))));
  let clases = [];
  for (const l of lotes(unidades.map((u) => u.id))) {
    clases = clases.concat(await traer(() => supabase.from("planeaciones").select("id, titulo, unidad_id, orden").eq("tipo", "clase").in("unidad_id", l).order("orden")));
  }
  let dictados = [];
  for (const l of lotes(clases.map((c) => c.id))) {
    dictados = dictados.concat(await traer(() => supabase.from("planeacion_dictados").select("*").in("clase_id", l)));
  }
  const dictadoDe = {}; // `${clase_id}|${grado_id}` → registro más reciente
  dictados.forEach((d) => { const k = `${d.clase_id}|${d.grado_id}`; if (!dictadoDe[k] || (d.fecha || "") >= (dictadoDe[k].fecha || "")) dictadoDe[k] = d; });
  const clasesDe = {}; clases.forEach((c) => { (clasesDe[c.unidad_id] ||= []).push(c); });

  const filas = [];
  for (const m of materias) {
    for (const curso of cursos) {
      const us = unidades.filter((u) => (String(u.materia_id) === String(m.id) || (u.materias_extra || []).map(String).includes(String(m.id))) && aplica(u, curso.id));
      if (!us.length) continue;
      const detalle = us.map((u) => ({ unidad: u, clases: (clasesDe[u.id] || []).map((c) => ({ clase: c, dictado: dictadoDe[`${c.id}|${curso.id}`] || null })) }));
      const cuenta = { pendiente: 0, dictada: 0, alterada: 0, aplazada: 0, cancelada: 0 };
      detalle.forEach((d) => d.clases.forEach((c) => { cuenta[c.dictado?.estado || "pendiente"] += 1; }));
      const planeadas = Object.values(cuenta).reduce((a, b) => a + b, 0);
      if (!planeadas) continue;
      filas.push({ materia: m, curso, planeadas, ...cuenta, pct: Math.round(((cuenta.dictada + cuenta.alterada) / planeadas) * 100), detalle });
    }
  }
  return filas;
}

// Registra o corrige el estado real de una clase en un curso.
export async function marcarClase({ claseId, cursoId, estado, fecha, dictadoId }) {
  if (dictadoId) { const { error } = await supabase.from("planeacion_dictados").update({ estado, fecha: fecha || null }).eq("id", dictadoId); if (error) throw error; return; }
  const { error } = await supabase.from("planeacion_dictados").insert({ clase_id: claseId, grado_id: cursoId, fecha: fecha || null, estado });
  if (error) throw error;
}
