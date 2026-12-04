// Ficha y reporte individual del estudiante: reúne datos, acudiente, notas por período, asistencia, observador y compromisos.
// Solo LEE (excepto las observaciones del informe, SQL 174). El acceso lo controla RLS: cada docente ve lo que ya podía ver.
import { supabase } from "./supabaseClient";
import { fetchConfigAnio, alertaAsistencia } from "./configAnio";
import { bandaDesempeno, periodosDe } from "./calificaciones";

const hoy = () => new Date().toISOString().slice(0, 10);
const traer = async (consulta) => { let d = 0, f = []; for (;;) { const { data, error } = await consulta().range(d, d + 999); if (error) throw error; f = f.concat(data || []); if (!data || data.length < 1000) return f; d += 1000; } };
const seguro = async (p, vacio) => { try { return await p; } catch (e) { return vacio; } }; // si falta una tabla (SQL no ejecutado), esa sección queda vacía

const ESTADO_NIV = { superado: "Superado", en_proceso: "En proceso", pendiente: "Pendiente" };
const dias = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);

export function acudientesDe(a) {
  if (!a) return [];
  const l = [];
  if (a.nombre_padre) l.push({ clave: "padre", parentesco: "Padre", nombre: a.nombre_padre, telefono: a.telefono_padre, correo: a.correo_padre, documento: a.numero_documento_padre });
  if (a.nombre_madre) l.push({ clave: "madre", parentesco: "Madre", nombre: a.nombre_madre, telefono: a.telefono_madre, correo: a.correo_madre, documento: a.numero_documento_madre });
  if (a.contacto_emergencia_nombre) l.push({ clave: "emergencia", parentesco: a.contacto_emergencia_relacion || "Contacto de emergencia", nombre: a.contacto_emergencia_nombre, telefono: a.contacto_emergencia_telefono, correo: "", documento: "" });
  return l;
}

export async function fetchFichaEstudiante(id) {
  const [{ data: est, error }, cfg] = await Promise.all([supabase.from("estudiantes").select("*").eq("id", id).maybeSingle(), fetchConfigAnio()]);
  if (error) throw error;
  if (!est) throw new Error("No se encontró al estudiante o no tienes acceso.");
  const anio = cfg.anio || new Date().getFullYear();
  const [acu, notas, asis, anot, actas, rem, tut, obs, mats, comAcu] = await Promise.all([
    seguro(supabase.from("acudientes").select("*").eq("estudiante_id", id).maybeSingle().then((r) => r.data), null),
    seguro(traer(() => supabase.from("notas_finales_periodo").select("materia_id, periodo, nota").eq("estudiante_id", id)), []),
    seguro(traer(() => supabase.from("asistencia").select("materia_id, codigo, fecha").eq("estudiante_id", id).order("fecha")), []),
    seguro(supabase.from("anotaciones_estudiantes").select("*").eq("estudiante_id", id).then((r) => r.data || []), []),
    seguro(supabase.from("actas").select("*").eq("estudiante_id", id).then((r) => r.data || []), []),
    seguro(supabase.from("remisiones_estudiantes").select("*").eq("estudiante_id", id).then((r) => r.data || []), []),
    seguro(supabase.from("tutorias_individuales").select("*").eq("estudiante_id", id).then((r) => r.data || []), []),
    seguro(supabase.from("ficha_observaciones").select("texto").eq("estudiante_id", id).eq("anio", anio).maybeSingle().then((r) => r.data?.texto || ""), ""),
    seguro(supabase.from("materias").select("id, nombre").then((r) => r.data || []), []),
    seguro(supabase.from("compromisos_acudientes").select("*").eq("estudiante_id", id).then((r) => r.data || []), []),
  ]);
  const nombreMat = Object.fromEntries(mats.map((m) => [String(m.id), m.nombre]));

  // --- Notas por período
  const ids = [...new Set(notas.map((n) => String(n.materia_id)))];
  const cfgMat = {};
  await Promise.all(ids.map(async (m) => { const { data } = await supabase.from("notas_config").select("*").eq("materia_id", m).maybeSingle(); cfgMat[m] = data || {}; }));
  const nPer = Math.min(6, Math.max(4, ...ids.map((m) => periodosDe(cfgMat[m]).length), 0));
  const pesos = (cfg.periodos || []).map((p) => Number(p.peso) || 0);
  const usaPesos = pesos.length >= nPer && pesos.slice(0, nPer).every((x) => x > 0);
  const asisMat = {}; asis.filter((a) => a.materia_id != null).forEach((a) => { const k = String(a.materia_id); (asisMat[k] = asisMat[k] || { P: 0, R: 0, FI: 0, FJ: 0 })[a.codigo] = ((asisMat[k][a.codigo]) || 0) + 1; });
  const materias = ids.sort((a, b) => (nombreMat[a] || "").localeCompare(nombreMat[b] || "")).map((m) => {
    const porP = {}; notas.filter((n) => String(n.materia_id) === m).forEach((n) => { porP[Number(n.periodo)] = Number(n.nota); });
    const vals = Object.entries(porP).filter(([, v]) => Number.isFinite(v));
    let def = null;
    if (vals.length) {
      if (usaPesos) { const w = vals.reduce((t, [p]) => t + (pesos[p - 1] || 0), 0); def = w ? vals.reduce((t, [p, v]) => t + v * (pesos[p - 1] || 0), 0) / w : null; }
      else def = vals.reduce((t, [, v]) => t + v, 0) / vals.length;
    }
    const c = { ...cfgMat[m] }; const b = bandaDesempeno(def, c);
    const al = alertaAsistencia(asisMat[m] || {}, cfg);
    return { materiaId: m, nombre: nombreMat[m] || "Asignatura", periodos: porP, definitiva: def, desempeno: def == null ? "—" : b.label, fallas: al.faltasEq };
  });
  const conDef = materias.filter((x) => x.definitiva != null);
  const promedio = conDef.length ? conDef.reduce((t, x) => t + x.definitiva, 0) / conDef.length : null;
  const promPer = Array.from({ length: nPer }, (_, i) => { const v = materias.map((x) => x.periodos[i + 1]).filter((x) => Number.isFinite(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });

  // --- Asistencia (solo registros por asignatura; si no hay, los generales)
  const filasAsis = asis.some((a) => a.materia_id != null) ? asis.filter((a) => a.materia_id != null) : asis;
  const c = { P: 0, R: 0, FI: 0, FJ: 0 }; filasAsis.forEach((a) => { if (c[a.codigo] != null) c[a.codigo]++; });
  const alAsis = alertaAsistencia(c, cfg);
  const asistencia = { sesiones: alAsis.total, presente: c.P, ausente: c.FI, tarde: c.R, excusa: c.FJ, pctAsistencia: alAsis.total ? Math.round(((alAsis.total - alAsis.faltasEq) / alAsis.total) * 1000) / 10 : null, pctFallas: alAsis.pctFallas, limite: alAsis.limite,
    estado: { verde: "Normal", amarillo: "En alerta", rojo: "Riesgo de pérdida por inasistencia", sin_datos: "Sin registros" }[alAsis.nivel] };

  // --- Historial de seguimiento (observador)
  const CAT = { academico: "Académico", convivencial: "Convivencial" };
  const seguimiento = [
    ...anot.map((a) => ({ fecha: a.fecha, tipo: CAT[a.categoria] || "Anotación", asignatura: "—", descripcion: a.contenido || "", accion: a.url ? "Evidencia adjunta" : "Anotación del docente", estado: "Registrada" })),
    ...actas.map((a) => ({ fecha: a.fecha, tipo: a.tipo || "Acta", asignatura: "—", descripcion: a.motivo || a.asunto || "", accion: a.tipo_falta ? `Falta ${a.tipo_falta}${a.articulo ? " (" + a.articulo + ")" : ""}` : "Acta firmada", estado: ESTADO_NIV[a.estado] || "Registrada" })),
    ...rem.map((r) => ({ fecha: r.fecha_remision, tipo: "Remisión", asignatura: "—", descripcion: [r.motivo_socioemocional && "Socioemocional", r.motivo_familiar && "Familiar", r.motivo_convivencial && "Convivencial", r.motivo_remision_otras && String(r.motivo_remision_otras).replace(/<[^>]*>/g, " ").trim()].filter(Boolean).join(" · "), accion: "Remitido a orientación", estado: "Remitido" })),
  ].filter((x) => x.fecha || x.descripcion).sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));

  // --- Compromisos con el acudiente
  const h = hoy();
  const compromisos = [
    ...comAcu.map((c) => { const d = c.fecha_seguimiento ? dias(h, c.fecha_seguimiento) : null; const E = { pendiente: "Pendiente", en_seguimiento: "En seguimiento", cumplido: "Cumplido", incumplido: "Incumplido" }; return { fecha: c.fecha, motivo: c.motivo || "", acudiente: [c.acudiente_nombre && `${c.acudiente_nombre}:`, c.compromiso_acudiente].filter(Boolean).join(" "), estudiante: c.compromiso_estudiante || "", seguimiento: c.fecha_seguimiento || "", estado: c.estado === "cumplido" ? "Cumplido" : d != null && d < 0 ? "Vencido" : (E[c.estado] || "Pendiente") + (c.firmado ? " · firmado" : "") }; }),
    ...tut.map((t) => { const d = t.proximo_seguimiento ? dias(h, t.proximo_seguimiento) : null; return { fecha: t.fecha, motivo: t.tema || "", acudiente: "", estudiante: t.compromisos || "", seguimiento: t.proximo_seguimiento || "", estado: d == null ? "Sin seguimiento programado" : d < 0 ? "Vencido" : d <= 7 ? "Por vencer" : "Programado" }; }),
    ...actas.filter((a) => a.compromisos || a.compromisos_academicos || a.compromisos_convivenciales).map((a) => { const reunion = a.tipo === "Reunión de Padres"; return { fecha: a.fecha, motivo: a.motivo || a.asunto || a.tipo || "", acudiente: reunion ? a.compromisos || "" : "", estudiante: [a.compromisos_academicos, a.compromisos_convivenciales, !reunion && a.compromisos].filter(Boolean).join("\n"), seguimiento: "", estado: ESTADO_NIV[a.estado] || "Registrado" }; }),
  ].sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));

  return { estudiante: est, acudientes: acudientesDe(acu), anio, nPer, materias, promedio, promPer, asistencia, seguimiento, compromisos, observaciones: obs };
}

export async function guardarObservacionesFicha(estudianteId, anio, texto) {
  const { data: u } = await supabase.auth.getUser();
  const id = u?.user?.id; if (!id) throw new Error("Sesión no válida.");
  const t = String(texto || "").trim().slice(0, 4000);
  const { error } = await supabase.from("ficha_observaciones").upsert({ docente_id: id, estudiante_id: estudianteId, anio, texto: t || null, actualizado_en: new Date().toISOString() }, { onConflict: "docente_id,estudiante_id,anio" });
  if (error) throw error;
}
