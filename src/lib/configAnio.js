import { supabase } from "./supabaseClient";

// Configuración del año (SQL 167). Reglas que usan Inicio, Asistencia y los informes.
export const CONFIG_BASE = {
  anio: new Date().getFullYear(),
  periodos: [], // [{ n, nombre, inicio:"YYYY-MM-DD", fin:"YYYY-MM-DD", peso: 25 }]
  limite_fallas_pct: 25,
  retardos_por_falla: 3,
};

export async function fetchConfigAnio() {
  const { data: u } = await supabase.auth.getUser();
  const id = u?.user?.id;
  if (!id) return { ...CONFIG_BASE };
  const { data, error } = await supabase.from("config_docente").select("*").eq("docente_id", id).maybeSingle();
  if (error || !data) return { ...CONFIG_BASE }; // sin el SQL 167 la app sigue con valores por defecto
  return { ...CONFIG_BASE, ...data, periodos: Array.isArray(data.periodos) ? data.periodos : [] };
}

export async function guardarConfigAnio(c) {
  const { data: u } = await supabase.auth.getUser();
  const id = u?.user?.id;
  if (!id) throw new Error("Sesión no válida.");
  const errores = validarConfig(c);
  if (errores.length) throw new Error(errores[0]);
  const fila = {
    docente_id: id, anio: Number(c.anio) || null,
    periodos: c.periodos.map((p, i) => ({ n: i + 1, nombre: String(p.nombre || `Periodo ${i + 1}`).slice(0, 60), inicio: p.inicio || null, fin: p.fin || null, peso: Number(p.peso) || 0 })),
    limite_fallas_pct: Number(c.limite_fallas_pct), retardos_por_falla: Number(c.retardos_por_falla), actualizado_en: new Date().toISOString(),
  };
  const { error } = await supabase.from("config_docente").upsert(fila);
  if (error) throw error;
}

export function validarConfig(c) {
  const e = [];
  const ps = c.periodos || [];
  ps.forEach((p, i) => { if (p.inicio && p.fin && p.fin < p.inicio) e.push(`El periodo ${i + 1} termina antes de empezar.`); });
  for (let i = 1; i < ps.length; i++) if (ps[i].inicio && ps[i - 1].fin && ps[i].inicio <= ps[i - 1].fin) e.push(`El periodo ${i + 1} empieza antes de que termine el ${i}.`);
  if (ps.length && Math.round(ps.reduce((t, p) => t + (Number(p.peso) || 0), 0)) !== 100) e.push("Los pesos de los periodos deben sumar 100 %.");
  const l = Number(c.limite_fallas_pct); if (!(l >= 1 && l <= 100)) e.push("El límite de fallas debe estar entre 1 y 100 %.");
  const r = Number(c.retardos_por_falla); if (!(r >= 1 && r <= 20)) e.push("Los retardos por falla deben estar entre 1 y 20.");
  return e;
}

// ¿En qué periodo cae una fecha? (devuelve el objeto del periodo o null)
export function periodoDeFecha(config, fechaISO) {
  return (config.periodos || []).find((p) => p.inicio && p.fin && fechaISO >= p.inicio && fechaISO <= p.fin) || null;
}

// Alerta de asistencia de un estudiante. cuenta = { P, R, FI, FJ } (códigos de la planilla).
// Las faltas justificadas NO cuentan; cada N retardos equivalen a 1 falta injustificada.
export function alertaAsistencia(cuenta, config = CONFIG_BASE) {
  const P = cuenta.P || 0, R = cuenta.R || 0, FI = cuenta.FI || 0, FJ = cuenta.FJ || 0;
  const total = P + R + FI + FJ;
  const faltasEq = FI + Math.floor(R / Math.max(1, config.retardos_por_falla));
  const pctFallas = total ? (faltasEq / total) * 100 : 0;
  const limite = Number(config.limite_fallas_pct) || 25;
  const nivel = total === 0 ? "sin_datos" : pctFallas >= limite ? "rojo" : pctFallas >= limite * 0.7 ? "amarillo" : "verde";
  return { total, faltasEq, pctFallas: Math.round(pctFallas * 10) / 10, limite, nivel };
}
