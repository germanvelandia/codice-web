// Valoración de logros por estudiante y boletín descriptivo (SQL 178).
// Cada docente ve y modifica solo lo suyo (RLS). Las notas se calculan con las mismas reglas de la planilla.
import { supabase } from "./supabaseClient";
import { fetchResultados } from "./evaluacionApi";
import { fetchIndicadores, VALORABLES, errorCurriculo, nivelDe } from "./curriculoApi";
import { fetchConfigAnio } from "./configAnio";
import * as api from "./api";

export const NIVELES = [
  { key: "logrado", label: "Logrado", corto: "L", color: "#1f6b52", fondo: "#dcf0e6" },
  { key: "proceso", label: "En proceso", corto: "P", color: "#9a6a12", fondo: "#fbeccb" },
  { key: "refuerzo", label: "Requiere refuerzo", corto: "R", color: "#b42318", fondo: "#fde3df" },
];
export const infoNivel = (k) => NIVELES.find((n) => n.key === k) || null;
export const siguienteNivel = (k) => { const i = NIVELES.findIndex((n) => n.key === k); return i === NIVELES.length - 1 ? null : NIVELES[i + 1].key; };
// Sugerencia a partir del desempeño de la nota del período.
export const nivelSugerido = (bandaKey) => (bandaKey === "superior" || bandaKey === "alto" ? "logrado" : bandaKey === "basico" ? "proceso" : bandaKey === "bajo" ? "refuerzo" : null);

const uid = async () => { const { data } = await supabase.auth.getUser(); const id = data?.user?.id; if (!id) throw new Error("Sesión no válida."); return id; };
const trozos = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
const limpio = (v, max) => { const s = String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim(); return s ? s.slice(0, max) : null; };
const n1 = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : Number(v).toFixed(1));

/* ---------- Valoraciones ---------- */
export async function fetchValoraciones(indicadorIds) {
  const mapa = new Map();
  for (const lote of trozos(indicadorIds, 100)) {
    let desde = 0;
    for (;;) {
      const { data, error } = await supabase.from("cur_valoraciones").select("estudiante_id, indicador_id, nivel, observacion").in("indicador_id", lote).range(desde, desde + 999);
      if (error) throw errorCurriculo(error);
      (data || []).forEach((v) => mapa.set(`${v.estudiante_id}|${v.indicador_id}`, v));
      if (!data || data.length < 1000) break;
      desde += 1000;
    }
  }
  return mapa;
}

export async function guardarValoracion(estudianteId, indicadorId, nivel) {
  if (!nivel) {
    const { error } = await supabase.from("cur_valoraciones").delete().eq("estudiante_id", estudianteId).eq("indicador_id", indicadorId);
    if (error) throw errorCurriculo(error); return;
  }
  if (!infoNivel(nivel)) throw new Error("Nivel no válido.");
  const { error } = await supabase.from("cur_valoraciones").upsert({ docente_id: await uid(), estudiante_id: estudianteId, indicador_id: indicadorId, nivel }, { onConflict: "docente_id,estudiante_id,indicador_id" });
  if (error) throw errorCurriculo(error);
}

export async function guardarValoracionesMasivo(filas) {
  if (!filas.length) return 0;
  const yo = await uid();
  const datos = filas.filter((f) => infoNivel(f.nivel)).map((f) => ({ docente_id: yo, estudiante_id: f.estudianteId, indicador_id: f.indicadorId, nivel: f.nivel }));
  for (const lote of trozos(datos, 200)) {
    const { error } = await supabase.from("cur_valoraciones").upsert(lote, { onConflict: "docente_id,estudiante_id,indicador_id" });
    if (error) throw errorCurriculo(error);
  }
  return datos.length;
}

/* ---------- Observaciones del boletín ---------- */
export async function fetchObservaciones({ materiaId, periodo, anio, estudianteIds }) {
  const mapa = new Map();
  for (const lote of trozos(estudianteIds, 100)) {
    const { data, error } = await supabase.from("bol_observaciones").select("*").eq("materia_id", String(materiaId)).eq("periodo", Number(periodo)).eq("anio", Number(anio)).in("estudiante_id", lote);
    if (error) throw errorCurriculo(error);
    (data || []).forEach((o) => mapa.set(o.estudiante_id, o));
  }
  return mapa;
}

export async function guardarObservacion({ estudianteId, materiaId, periodo, anio, fortalezas, dificultades, recomendaciones, textoFinal }) {
  const fila = { docente_id: await uid(), estudiante_id: estudianteId, materia_id: String(materiaId), periodo: Number(periodo), anio: Number(anio), fortalezas: limpio(fortalezas, 1500), dificultades: limpio(dificultades, 1500), recomendaciones: limpio(recomendaciones, 1500), texto_final: limpio(textoFinal, 3000) };
  const { error } = await supabase.from("bol_observaciones").upsert(fila, { onConflict: "docente_id,estudiante_id,materia_id,periodo,anio" });
  if (error) throw errorCurriculo(error);
}

/* ---------- Redacción sugerida (neutral en género; el docente la edita) ---------- */
export const unir = (l) => l.map((t) => String(t).replace(/[.;\s]+$/, "")).join("; ");
export function redactarDescripcion({ nombre, asignatura, periodo, nota, banda, logrado = [], proceso = [], refuerzo = [], fortalezas, dificultades, recomendaciones, mencionarPiar = false }) {
  const partes = [];
  const primero = String(nombre || "El estudiante").trim().split(/\s+/).slice(0, 2).join(" ");
  const cabeza = `En el período ${periodo}${asignatura ? ` de ${asignatura}` : ""}, ${primero}`;
  partes.push(nota !== "" && nota != null && banda ? `${cabeza} obtuvo desempeño ${banda} (${nota}).` : `${cabeza} aún no tiene nota registrada.`);
  if (logrado.length) partes.push(`Logró: ${unir(logrado)}.`);
  if (proceso.length) partes.push(`Se encuentra en proceso de: ${unir(proceso)}.`);
  if (refuerzo.length) partes.push(`Requiere reforzar: ${unir(refuerzo)}.`);
  if (limpio(fortalezas, 1500)) partes.push(`Fortalezas: ${String(fortalezas).trim().replace(/[.\s]+$/, "")}.`);
  if (limpio(dificultades, 1500)) partes.push(`Aspectos por mejorar: ${String(dificultades).trim().replace(/[.\s]+$/, "")}.`);
  if (limpio(recomendaciones, 1500)) partes.push(`Recomendaciones: ${String(recomendaciones).trim().replace(/[.\s]+$/, "")}.`);
  if (mencionarPiar) partes.push("Su proceso de evaluación se desarrolla con los ajustes razonables acordados.");
  return partes.join(" ").slice(0, 3000);
}

/* ---------- Carga para el boletín descriptivo ---------- */
// Devuelve { anio, grado, estudiantes: [{ id, nombre, piar, bloques: [{ materiaId, asignatura, nota, banda, bandaKey, indicadores:{logrado,proceso,refuerzo}, sinValorar, obs }] }] }
export async function cargarBoletin({ materias, cursoId, periodo }) {
  const cfg = await fetchConfigAnio();
  const anio = cfg?.anio || new Date().getFullYear();
  const grado = nivelDe(cursoId);
  const estudiantes = await api.fetchEstudiantesPorGrado(cursoId);
  const ids = estudiantes.map((s) => s.id);
  const resultado = estudiantes.map((s) => ({ id: s.id, nombre: s.nombre, piar: !!s.piar, bloques: [] }));
  for (const m of materias) {
    const [res, inds] = await Promise.all([fetchResultados(m.id, cursoId, periodo), fetchIndicadores({ materiaId: m.id, grado, periodo, anio })]);
    const valorables = inds.filter((i) => VALORABLES.includes(i.tipo));
    const [vals, obs] = await Promise.all([fetchValoraciones(valorables.map((i) => i.id)), fetchObservaciones({ materiaId: m.id, periodo, anio, estudianteIds: ids })]);
    const porId = new Map(res.estudiantes.map((s) => [s.id, s]));
    resultado.forEach((s) => {
      const r = porId.get(s.id)?.porPeriodo?.[String(periodo)];
      const grupos = { logrado: [], proceso: [], refuerzo: [] };
      let sinValorar = 0;
      valorables.forEach((i) => { const v = vals.get(`${s.id}|${i.id}`); if (v) grupos[v.nivel].push(i.texto); else sinValorar++; });
      s.bloques.push({ materiaId: String(m.id), asignatura: m.nombre, nota: n1(r?.def), banda: r?.banda?.label || "", bandaKey: r?.banda?.key || "sin_nota", indicadores: grupos, totalIndicadores: valorables.length, sinValorar, obs: obs.get(s.id) || null });
    });
  }
  return { anio, grado, estudiantes: resultado };
}

// Texto del boletín de un bloque: el final guardado o la redacción sugerida.
export function textoDeBloque(est, b, periodo, { mencionarPiar = false } = {}) {
  const o = b.obs;
  if (o?.texto_final) return o.texto_final;
  return redactarDescripcion({ nombre: est.nombre, asignatura: b.asignatura, periodo, nota: b.nota, banda: b.banda, ...b.indicadores, fortalezas: o?.fortalezas, dificultades: o?.dificultades, recomendaciones: o?.recomendaciones, mencionarPiar: mencionarPiar && est.piar });
}
