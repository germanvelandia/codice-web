import { supabase } from "./supabaseClient";
import { alertaAsistencia, periodoDeFecha } from "./configAnio";
import { esGrupoMixto } from "./gruposMixtos";

const hoyISO = () => new Date().toISOString().slice(0, 10);

// Rango por defecto: el periodo de hoy; si no hay periodos configurados, el año completo.
export function rangoDe(config, periodoN) {
  if (periodoN && periodoN !== "anio") { const p = (config.periodos || [])[Number(periodoN) - 1]; if (p?.inicio && p?.fin) return { desde: p.inicio, hasta: p.fin, etiqueta: p.nombre || `Periodo ${periodoN}` }; }
  if (!periodoN) { const p = periodoDeFecha(config, hoyISO()); if (p) return { desde: p.inicio, hasta: p.fin, etiqueta: p.nombre }; }
  const a = Number(config.anio) || new Date().getFullYear();
  return { desde: `${a}-01-01`, hasta: `${a}-12-31`, etiqueta: "Año completo" };
}

// Devuelve las filas estudiante × materia con alerta (rojo / amarillo). Los grupos mixtos y los inactivos se excluyen.
export async function fetchAlertasAsistencia({ materiaIds, config, desde, hasta }) {
  const { data, error } = await supabase.rpc("asistencia_resumen", { p_desde: desde || null, p_hasta: hasta || null, p_materias: materiaIds?.length ? materiaIds.map(String) : null });
  if (error) throw error;
  const filas = (data || []).map((r) => ({ estudiante_id: r.estudiante_id, materia_id: r.materia_id, P: r.p, R: r.r, FI: r.fi, FJ: r.fj }))
    .map((r) => ({ ...r, alerta: alertaAsistencia(r, config) }))
    .filter((r) => r.alerta.nivel === "rojo" || r.alerta.nivel === "amarillo");
  const ids = [...new Set(filas.map((f) => f.estudiante_id))];
  const est = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data: es } = await supabase.from("estudiantes").select("id, nombre, grado_id, activo").in("id", ids.slice(i, i + 200));
    (es || []).forEach((e) => { est[e.id] = e; });
  }
  const lista = filas.filter((f) => est[f.estudiante_id] && est[f.estudiante_id].activo !== false && !esGrupoMixto(est[f.estudiante_id].grado_id))
    .map((f) => ({ ...f, nombre: est[f.estudiante_id].nombre, grado_id: est[f.estudiante_id].grado_id }))
    .sort((a, b) => (a.alerta.nivel === b.alerta.nivel ? b.alerta.pctFallas - a.alerta.pctFallas : a.alerta.nivel === "rojo" ? -1 : 1));
  return lista;
}
