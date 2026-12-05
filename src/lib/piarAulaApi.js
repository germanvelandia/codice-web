// PIAR en mi clase: lo que cada docente necesita aplicar en su asignatura (ajustes razonables) y el seguimiento por período.
// Reutiliza las tablas del PIAR que ya existen (piar_formularios, piar_ajustes, piar_seguimiento). NO lee diagnósticos ni datos de salud
// (piar_datos_sensibles): en el aula solo se muestran barreras, ajustes y apoyos. El acceso lo controla RLS (solo docentes con sesión).
import { supabase } from "./supabaseClient";

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const trozos = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
const uid = async () => { const { data } = await supabase.auth.getUser(); const id = data?.user?.id; if (!id) throw new Error("Sesión no válida."); return id; };
const errPiar = (e) => { const m = String(e?.message || e || ""); return new Error(/does not exist|schema cache/i.test(m) ? "Faltan las tablas del PIAR en Supabase (SQL 01)." : m || "No se pudo completar la operación."); };

export const coincideAsignatura = (area, materiaNombre) => {
  const a = norm(area), m = norm(materiaNombre);
  if (!a) return true; // un ajuste sin asignatura es general: aplica en todas
  if (!m) return true;
  return a.includes(m) || m.includes(a) || /todas|general|transversal/.test(a);
};

// Estudiantes con PIAR del curso, con los ajustes de su formulario más reciente y los seguimientos de cada ajuste.
export async function fetchPiarCurso(cursoId, materiaNombre, soloMiAsignatura = true) {
  const { data: est, error } = await supabase.from("estudiantes").select("id, nombre, grado_id, piar").eq("grado_id", String(cursoId)).eq("activo", true).eq("piar", true).order("nombre");
  if (error) throw errPiar(error);
  const estudiantes = est || [];
  if (!estudiantes.length) return [];
  const ids = estudiantes.map((s) => s.id);
  const forms = [];
  for (const l of trozos(ids, 100)) { const { data, error: e } = await supabase.from("piar_formularios").select("id, estudiante_id, fecha_diligenciamiento, creado_en").in("estudiante_id", l); if (e) throw errPiar(e); forms.push(...(data || [])); }
  const reciente = new Map();
  forms.forEach((f) => { const k = f.fecha_diligenciamiento || f.creado_en || ""; const p = reciente.get(f.estudiante_id); if (!p || String(k) > String(p.fecha_diligenciamiento || p.creado_en || "")) reciente.set(f.estudiante_id, f); });
  const formIds = [...reciente.values()].map((f) => f.id);
  const ajustes = [];
  for (const l of trozos(formIds, 100)) { const { data, error: e } = await supabase.from("piar_ajustes").select("id, piar_formulario_id, area_asignatura, objetivo, barrera_identificada, descripcion_ajuste, tipo_apoyo, indicador_seguimiento").in("piar_formulario_id", l).order("creado_en"); if (e) throw errPiar(e); ajustes.push(...(data || [])); }
  const segs = [];
  for (const l of trozos(ajustes.map((a) => a.id), 100)) { const { data, error: e } = await supabase.from("piar_seguimiento").select("id, piar_ajuste_id, fecha, periodo_academico, nota, requiere_modificacion").in("piar_ajuste_id", l).order("fecha", { ascending: false }); if (e) throw errPiar(e); segs.push(...(data || [])); }
  return estudiantes.map((s) => {
    const f = reciente.get(s.id) || null;
    const mios = f ? ajustes.filter((a) => a.piar_formulario_id === f.id) : [];
    const visibles = soloMiAsignatura ? mios.filter((a) => coincideAsignatura(a.area_asignatura, materiaNombre)) : mios;
    return { id: s.id, nombre: s.nombre, formulario: f, totalAjustes: mios.length, ajustes: visibles.map((a) => ({ ...a, seguimientos: segs.filter((x) => x.piar_ajuste_id === a.id) })) };
  });
}

export async function agregarSeguimientoPiar(ajusteId, { periodo, nota, requiereModificacion }) {
  const t = String(nota || "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, 1000);
  if (!t) throw new Error("Escribe la nota de seguimiento.");
  const { error } = await supabase.from("piar_seguimiento").insert({ piar_ajuste_id: ajusteId, autor_id: await uid(), periodo_academico: periodo ? `Período ${periodo}` : null, nota: t, requiere_modificacion: !!requiereModificacion });
  if (error) throw errPiar(error);
}
