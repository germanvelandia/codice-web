// Agenda docente (SQL 175): reuniones, entregas, cierres de notas, tareas y recordatorios. La seguridad la pone RLS en el servidor.
import { supabase } from "./supabaseClient";

export const TIPOS = [
  { key: "reunion", label: "Reunión", icono: "👥", color: "#236858" },
  { key: "entrega", label: "Entrega", icono: "📥", color: "#2563a8" },
  { key: "cierre_notas", label: "Cierre de notas", icono: "🔒", color: "#b42318" },
  { key: "tarea", label: "Tarea", icono: "✅", color: "#b7791f" },
  { key: "recordatorio", label: "Recordatorio", icono: "🔔", color: "#6d5bd0" },
];
export const PRIORIDADES = [{ key: "alta", label: "Alta", color: "#b42318" }, { key: "media", label: "Media", color: "#b7791f" }, { key: "baja", label: "Baja", color: "#6d7b75" }];
export const ESTADOS = [{ key: "pendiente", label: "Pendiente" }, { key: "hecho", label: "Hecho" }, { key: "aplazado", label: "Aplazado" }, { key: "cancelado", label: "Cancelado" }];
export const infoTipo = (k) => TIPOS.find((t) => t.key === k) || TIPOS[4];
export const infoPrioridad = (k) => PRIORIDADES.find((t) => t.key === k) || PRIORIDADES[1];

const aISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hoy = () => aISO(new Date());
const aFecha = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
export const sumarDias = (iso, n) => { const d = aFecha(iso); d.setDate(d.getDate() + n); return aISO(d); };

// Días que faltan (negativo = ya pasó).
export function diasRestantes(fecha, h = hoy()) { const a = aFecha(fecha), b = aFecha(h); return a && b ? Math.round((a - b) / 86400000) : null; }
// Alerta de un pendiente: vencido, hoy, próximo (≤ 7 días) o futuro. Los hechos/cancelados no alertan.
export function alertaDe(ev, h = hoy()) {
  if (ev.estado === "hecho") return { key: "hecho", label: "Hecho", color: "#6d7b75" };
  if (ev.estado === "cancelado") return { key: "cancelado", label: "Cancelado", color: "#6d7b75" };
  const d = diasRestantes(ev.fecha, h);
  if (d < 0) return { key: "vencido", label: `Vencido (${-d} d)`, color: "#b42318", d };
  if (d === 0) return { key: "hoy", label: "Hoy", color: "#c2680c", d };
  if (d <= 7) return { key: "proximo", label: d === 1 ? "Mañana" : `En ${d} días`, color: "#b7791f", d };
  return { key: "futuro", label: `En ${d} días`, color: "#236858", d };
}

export async function fetchEventos({ desde, hasta } = {}) {
  let q = supabase.from("agenda_eventos").select("*");
  if (desde) q = q.gte("fecha", desde);
  if (hasta) q = q.lte("fecha", hasta);
  const { data, error } = await q.order("fecha").order("hora", { nullsFirst: true }).limit(2000);
  if (error) throw error;
  return data || [];
}
// Próximos pendientes (incluye los vencidos sin cerrar) para la portada.
export async function fetchProximos(n = 6) {
  const { data, error } = await supabase.from("agenda_eventos").select("*").eq("estado", "pendiente").lte("fecha", sumarDias(hoy(), 60)).order("fecha").order("hora", { nullsFirst: true }).limit(n);
  if (error) throw error;
  return data || [];
}

export function validarEvento(e) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha || "")) return "Elige la fecha.";
  if (!String(e.titulo || "").trim()) return "Escribe el título.";
  if (e.hora && !/^\d{2}:\d{2}/.test(e.hora)) return "La hora no es válida.";
  return "";
}
export async function guardarEvento(e) {
  const msg = validarEvento(e); if (msg) throw new Error(msg);
  const fila = { fecha: e.fecha, hora: e.hora || null, tipo: e.tipo || "recordatorio", titulo: String(e.titulo).trim().slice(0, 200), grupo: e.grupo ? String(e.grupo).slice(0, 40) : null, prioridad: e.prioridad || "media", estado: e.estado || "pendiente", notas: e.notas ? String(e.notas).slice(0, 2000) : null };
  const r = e.id ? await supabase.from("agenda_eventos").update(fila).eq("id", e.id) : await supabase.from("agenda_eventos").insert(fila);
  if (r.error) throw r.error;
}
export async function cambiarEstado(id, estado) { const { error } = await supabase.from("agenda_eventos").update({ estado }).eq("id", id); if (error) throw error; }
export async function eliminarEvento(id) { const { error } = await supabase.from("agenda_eventos").delete().eq("id", id); if (error) throw error; }
export const errorAgenda = (e) => (/agenda_eventos|does not exist/i.test(e?.message || "") ? "Falta ejecutar el SQL 175 en Supabase para usar la agenda." : e?.message || "No se pudo completar la acción.");
