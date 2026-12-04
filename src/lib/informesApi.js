// Informes y seguimiento: informe para coordinación (por período, asignatura y grupo) y compromisos con acudientes (SQL 176).
import { supabase } from "./supabaseClient";
import * as api from "./api";
import { fetchResultados } from "./evaluacionApi";
import { fetchResumenEstudiantes } from "./asistenciaResumenApi";
import { rangoDe } from "./asistenciaAlertas";
import { acudientesDe } from "./fichaEstudianteApi";
import { hoy, diasRestantes } from "./agendaApi";

// ---------- Compromisos ----------
export const ESTADOS_COMP = [
  { key: "pendiente", label: "Pendiente", color: "#b7791f" }, { key: "en_seguimiento", label: "En seguimiento", color: "#236858" },
  { key: "cumplido", label: "Cumplido", color: "#6d7b75" }, { key: "incumplido", label: "Incumplido", color: "#b42318" },
];
export const infoEstadoComp = (k) => ESTADOS_COMP.find((e) => e.key === k) || ESTADOS_COMP[0];
export const errorInformes = (e) => (/compromisos_acudientes|does not exist/i.test(e?.message || "") ? "Falta ejecutar el SQL 176 en Supabase para usar los compromisos." : e?.message || "No se pudo completar la acción.");

// Alerta de seguimiento: vencido / hoy / próximo (≤ 7 días) / programado. Los cumplidos no alertan.
export function alertaSeguimiento(c, h = hoy()) {
  if (c.estado === "cumplido") return { key: "cumplido", label: "Cumplido", color: "#6d7b75" };
  if (!c.fecha_seguimiento) return { key: "sin", label: "Sin fecha de seguimiento", color: "#6d7b75" };
  const d = diasRestantes(c.fecha_seguimiento, h);
  if (d < 0) return { key: "vencido", label: `Seguimiento vencido (${-d} d)`, color: "#b42318" };
  if (d === 0) return { key: "hoy", label: "Seguimiento hoy", color: "#c2680c" };
  if (d <= 7) return { key: "proximo", label: `Seguimiento en ${d} d`, color: "#b7791f" };
  return { key: "programado", label: "Programado", color: "#236858" };
}

export async function fetchCompromisos(estudianteIds) {
  if (!estudianteIds.length) return [];
  const filas = [];
  for (let i = 0; i < estudianteIds.length; i += 150) {
    const { data, error } = await supabase.from("compromisos_acudientes").select("*").in("estudiante_id", estudianteIds.slice(i, i + 150)).order("fecha", { ascending: false }).limit(2000);
    if (error) throw error; filas.push(...(data || []));
  }
  return filas;
}
export function validarCompromiso(c) {
  if (!c.estudiante_id) return "Elige al estudiante.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.fecha || "")) return "Elige la fecha del compromiso.";
  if (!String(c.motivo || "").trim()) return "Escribe el motivo.";
  if (c.fecha_seguimiento && c.fecha_seguimiento < c.fecha) return "La fecha de seguimiento no puede ser anterior a la del compromiso.";
  return "";
}
export async function guardarCompromiso(c) {
  const msg = validarCompromiso(c); if (msg) throw new Error(msg);
  const rec = (v, n) => (v ? String(v).slice(0, n) : null);
  const fila = { estudiante_id: Number(c.estudiante_id), fecha: c.fecha, motivo: String(c.motivo).trim().slice(0, 500), acudiente_nombre: rec(c.acudiente_nombre, 120), compromiso_acudiente: rec(c.compromiso_acudiente, 2000), compromiso_estudiante: rec(c.compromiso_estudiante, 2000), fecha_seguimiento: c.fecha_seguimiento || null, estado: c.estado || "pendiente", firmado: !!c.firmado, observaciones: rec(c.observaciones, 2000) };
  const r = c.id ? await supabase.from("compromisos_acudientes").update(fila).eq("id", c.id) : await supabase.from("compromisos_acudientes").insert(fila);
  if (r.error) throw r.error;
}
export async function cambiarEstadoComp(id, estado) { const { error } = await supabase.from("compromisos_acudientes").update({ estado }).eq("id", id); if (error) throw error; }
export async function eliminarCompromiso(id) { const { error } = await supabase.from("compromisos_acudientes").delete().eq("id", id); if (error) throw error; }
export async function fetchAcudientesDe(estudianteId) {
  const { data } = await supabase.from("acudientes").select("*").eq("estudiante_id", estudianteId).maybeSingle();
  return acudientesDe(data);
}

// ---------- Informe para coordinación ----------
export const CONV_RIESGO = 3; // anotaciones convivenciales en el período que activan alerta
export async function fetchInformeCoordinacion({ materiaId, cursoId, periodo, config }) {
  const rango = rangoDe(config, String(periodo));
  const [res, asis] = await Promise.all([
    fetchResultados(materiaId, cursoId, periodo),
    fetchResumenEstudiantes({ materiaId, cursoId, config, desde: rango.desde, hasta: rango.hasta }),
  ]);
  const ids = res.estudiantes.map((s) => s.id);
  const anot = {};
  try {
    for (let i = 0; i < ids.length; i += 150) {
      const { data } = await supabase.from("anotaciones_estudiantes").select("estudiante_id, categoria, fecha").in("estudiante_id", ids.slice(i, i + 150)).gte("fecha", rango.desde).lte("fecha", rango.hasta);
      (data || []).forEach((a) => { const o = (anot[a.estudiante_id] = anot[a.estudiante_id] || { academico: 0, convivencial: 0 }); if (o[a.categoria] !== undefined) o[a.categoria]++; });
    }
  } catch (e) { /* sin anotaciones */ }
  const aMap = Object.fromEntries(asis.map((a) => [a.id, a]));
  const filas = res.estudiantes.map((s) => {
    const p = s.porPeriodo[String(periodo)], a = aMap[s.id] || {}, n = anot[s.id] || { academico: 0, convivencial: 0 };
    const motivos = [];
    if (p.banda.key === "bajo") motivos.push("Desempeño bajo");
    if (a.nivel === "rojo") motivos.push("Supera el límite de fallas");
    else if (a.nivel === "amarillo") motivos.push("Asistencia en alerta");
    if (n.convivencial >= CONV_RIESGO) motivos.push(`${n.convivencial} anotaciones convivenciales`);
    return { id: s.id, nombre: s.nombre, def: p.def, banda: p.banda, aprobado: p.aprobado, pctAsistencia: a.pctAsistencia ?? null, fallas: a.fallas ?? 0, nivelAsis: a.nivel || "sin_datos", acad: n.academico, conv: n.convivencial, motivos, riesgo: motivos.length > 0 };
  });
  const conNota = filas.filter((f) => f.def != null);
  const resumen = {
    total: filas.length, promedio: conNota.length ? Math.round((conNota.reduce((t, f) => t + f.def, 0) / conNota.length) * 10) / 10 : null,
    aprueban: conNota.filter((f) => f.aprobado).length, noAprueban: conNota.filter((f) => !f.aprobado).length, sinNota: filas.length - conNota.length,
    conteo: { superior: 0, alto: 0, basico: 0, bajo: 0, sin_nota: 0, ...filas.reduce((o, f) => ((o[f.banda.key] = (o[f.banda.key] || 0) + 1), o), {}) },
    enRiesgo: filas.filter((f) => f.riesgo).length,
  };
  const conAsis = filas.filter((f) => f.pctAsistencia != null);
  resumen.asistenciaProm = conAsis.length ? Math.round((conAsis.reduce((t, f) => t + f.pctAsistencia, 0) / conAsis.length) * 10) / 10 : null;
  return { filas, resumen, rango, config: res.config };
}
