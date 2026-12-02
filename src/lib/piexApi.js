import { supabase } from "./supabaseClient";

// Proyectos PIEX (ver SQL 165). Todo pasa por RLS: cada docente solo ve y modifica lo suyo.
const ok = ({ data, error }) => { if (error) throw error; return data; };

export const fetchProyectos = async (f = {}) => {
  let q = supabase.from("piex_proyectos").select("*, piex_fases(estado), piex_equipos(id)").order("created_at", { ascending: false });
  if (f.gradoId) q = q.eq("grado_id", f.gradoId);
  if (f.estado) q = q.eq("estado", f.estado);
  return ok(await q) || [];
};
export const guardarProyecto = async (p) => {
  const fila = { titulo: p.titulo.trim(), pregunta_guia: p.pregunta_guia || null, descripcion: p.descripcion || null,
    grado_id: p.grado_id || null, materia_id: p.materia_id ? String(p.materia_id) : null, periodo: p.periodo ? Number(p.periodo) : null,
    fecha_inicio: p.fecha_inicio || null, fecha_fin: p.fecha_fin || null, estado: p.estado || "activo" };
  if (p.id) { ok(await supabase.from("piex_proyectos").update(fila).eq("id", p.id)); return p.id; }
  return ok(await supabase.from("piex_proyectos").insert(fila).select("id").single()).id;
};
export const borrarProyecto = async (id) => ok(await supabase.from("piex_proyectos").delete().eq("id", id));

export const fetchDetalle = async (id) => {
  const [fases, equipos, criterios] = await Promise.all([
    supabase.from("piex_fases").select("*").eq("proyecto_id", id).order("orden").order("id"),
    supabase.from("piex_equipos").select("*, piex_equipo_miembros(estudiante_id, estudiante_nombre), piex_valoraciones(criterio_id, puntaje)").eq("proyecto_id", id).order("id"),
    supabase.from("piex_criterios").select("*").eq("proyecto_id", id).order("id"),
  ]);
  return { fases: ok(fases) || [], equipos: ok(equipos) || [], criterios: ok(criterios) || [] };
};
export const agregarFase = async (proyecto_id, f, orden) => ok(await supabase.from("piex_fases").insert({ proyecto_id, orden, nombre: f.nombre.trim(), descripcion: f.descripcion || null, fecha_limite: f.fecha_limite || null }));
export const estadoFase = async (id, estado) => ok(await supabase.from("piex_fases").update({ estado }).eq("id", id));
export const borrarFase = async (id) => ok(await supabase.from("piex_fases").delete().eq("id", id));

export const crearEquipo = async (proyecto_id, nombre) => ok(await supabase.from("piex_equipos").insert({ proyecto_id, nombre: nombre.trim() }).select("id").single());
export const actualizarEquipo = async (id, c) => ok(await supabase.from("piex_equipos").update({ producto: c.producto || null, enlace: c.enlace || null, observaciones: c.observaciones || null, nombre: c.nombre }).eq("id", id));
export const borrarEquipo = async (id) => ok(await supabase.from("piex_equipos").delete().eq("id", id));
export const ponerMiembro = async (equipo_id, est) => ok(await supabase.from("piex_equipo_miembros").upsert({ equipo_id, estudiante_id: String(est.id), estudiante_nombre: est.nombre }));
export const quitarMiembro = async (equipo_id, estudiante_id) => ok(await supabase.from("piex_equipo_miembros").delete().eq("equipo_id", equipo_id).eq("estudiante_id", String(estudiante_id)));

export const agregarCriterio = async (proyecto_id, nombre, peso) => ok(await supabase.from("piex_criterios").insert({ proyecto_id, nombre: nombre.trim(), peso: Number(peso) || 1 }));
export const borrarCriterio = async (id) => ok(await supabase.from("piex_criterios").delete().eq("id", id));
export const valorar = async (equipo_id, criterio_id, puntaje) => ok(await supabase.from("piex_valoraciones").upsert({ equipo_id, criterio_id, puntaje: Number(puntaje) }));

// Nota 1.0–5.0 ponderada por el peso de cada criterio (si faltan criterios por valorar, se calcula con los valorados).
export function notaEquipo(equipo, criterios) {
  const v = Object.fromEntries((equipo.piex_valoraciones || []).map((x) => [x.criterio_id, Number(x.puntaje)]));
  let suma = 0, pesos = 0;
  criterios.forEach((c) => { if (v[c.id] != null) { suma += v[c.id] * Number(c.peso); pesos += Number(c.peso); } });
  return pesos ? suma / pesos : null;
}
