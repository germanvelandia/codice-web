// Control de asistencia: resumen por estudiante, por sesión y por asignatura. Usa las mismas reglas de alerta de la app
// (faltas justificadas no cuentan; N retardos = 1 falta injustificada; límite de fallas del año).
import { supabase } from "./supabaseClient";
import * as api from "./api";
import { alertaAsistencia } from "./configAnio";

export const ESTADO_TXT = { verde: "Normal", amarillo: "En alerta", rojo: "Supera el límite", sin_datos: "Sin registros" };
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

async function resumenRpc(desde, hasta, materiaIds) {
  const { data, error } = await supabase.rpc("asistencia_resumen", { p_desde: desde || null, p_hasta: hasta || null, p_materias: materiaIds?.length ? materiaIds.map(String) : null });
  if (error) throw error;
  return (data || []).map((r) => ({ estudiante_id: r.estudiante_id, materia_id: r.materia_id, P: r.p || 0, R: r.r || 0, FI: r.fi || 0, FJ: r.fj || 0 }));
}

// Por estudiante en una asignatura (o todas las del docente si materiaId es null).
export async function fetchResumenEstudiantes({ materiaId, cursoId, config, desde, hasta }) {
  const [ests, filas] = await Promise.all([api.fetchEstudiantesPorGrado(cursoId), resumenRpc(desde, hasta, materiaId ? [materiaId] : null)]);
  const cuenta = {}; ests.forEach((e) => { cuenta[e.id] = { P: 0, R: 0, FI: 0, FJ: 0 }; });
  filas.forEach((r) => { const c = cuenta[r.estudiante_id]; if (c) { c.P += r.P; c.R += r.R; c.FI += r.FI; c.FJ += r.FJ; } });
  return ests.map((e) => {
    const c = cuenta[e.id], al = alertaAsistencia(c, config);
    return { id: e.id, nombre: e.nombre, ...c, sesiones: al.total, fallas: al.faltasEq, pctAsistencia: al.total ? pct(al.total - al.faltasEq, al.total) : null, pctFallas: al.pctFallas, limite: al.limite, nivel: al.nivel, estado: ESTADO_TXT[al.nivel] };
  });
}

// Asistentes por clase (por fecha) de una asignatura en un curso.
export async function fetchResumenSesiones({ materiaId, cursoId, desde, hasta }) {
  const regs = await api.fetchAsistenciaDetalladaCurso(cursoId, desde, hasta);
  const por = {};
  regs.filter((r) => String(r.materia_id) === String(materiaId)).forEach((r) => {
    const s = (por[r.fecha] = por[r.fecha] || { fecha: r.fecha, P: 0, R: 0, FI: 0, FJ: 0 });
    if (s[r.codigo] !== undefined) s[r.codigo]++;
  });
  return Object.values(por).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map((s) => {
    const total = s.P + s.R + s.FI + s.FJ, asistentes = s.P + s.R;
    return { ...s, total, asistentes, pctAsistentes: pct(asistentes, total) };
  });
}

// Por asignatura (todas las del docente) para un curso.
export async function fetchResumenAsignaturas({ cursoId, config, desde, hasta, materias }) {
  const [ests, filas] = await Promise.all([api.fetchEstudiantesPorGrado(cursoId), resumenRpc(desde, hasta, materias.map((m) => m.id))]);
  const ids = new Set(ests.map((e) => e.id));
  return materias.map((m) => {
    const porEst = {};
    filas.filter((r) => String(r.materia_id) === String(m.id) && ids.has(r.estudiante_id)).forEach((r) => { const c = (porEst[r.estudiante_id] = porEst[r.estudiante_id] || { P: 0, R: 0, FI: 0, FJ: 0 }); c.P += r.P; c.R += r.R; c.FI += r.FI; c.FJ += r.FJ; });
    let P = 0, R = 0, FI = 0, FJ = 0, enAlerta = 0, superan = 0;
    Object.values(porEst).forEach((c) => { P += c.P; R += c.R; FI += c.FI; FJ += c.FJ; const n = alertaAsistencia(c, config).nivel; if (n === "amarillo") enAlerta++; if (n === "rojo") superan++; });
    const al = alertaAsistencia({ P, R, FI, FJ }, config);
    return { materiaId: m.id, nombre: m.nombre, P, R, FI, FJ, sesiones: al.total, fallas: FI + Math.floor(R / Math.max(1, config.retardos_por_falla)), pctAsistencia: al.total ? pct(al.total - al.faltasEq, al.total) : null, enAlerta, superan };
  });
}
