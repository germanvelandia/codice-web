import { supabase } from "./supabaseClient";

// Semáforo de seguimientos: toma la ÚLTIMA tutoría de cada estudiante y mira su "próximo seguimiento".
// Si después hiciste una tutoría nueva, la anterior queda cumplida y ya no cuenta.
const aISO = (d) => d.toISOString().slice(0, 10);
const diasEntre = (isoA, isoB) => Math.round((new Date(isoB + "T00:00:00") - new Date(isoA + "T00:00:00")) / 86400000);

export function clasificar(tutorias, hoy = aISO(new Date()), ventana = 7) {
  const ultima = {};
  (tutorias || []).forEach((t) => { const p = ultima[t.estudiante_id]; if (!p || (t.fecha || "") > (p.fecha || "") || ((t.fecha || "") === (p.fecha || "") && t.id > p.id)) ultima[t.estudiante_id] = t; });
  const lista = Object.values(ultima).filter((t) => t.proximo_seguimiento).map((t) => {
    const dias = diasEntre(hoy, t.proximo_seguimiento); // negativo = ya pasó
    return { id: t.id, estudiante_id: t.estudiante_id, tema: t.tema, compromisos: t.compromisos, fecha_seg: t.proximo_seguimiento, dias, nivel: dias < 0 ? "vencido" : dias <= ventana ? "por_vencer" : "programado" };
  }).sort((a, b) => a.dias - b.dias);
  return { vencidos: lista.filter((x) => x.nivel === "vencido"), porVencer: lista.filter((x) => x.nivel === "por_vencer"), programados: lista.filter((x) => x.nivel === "programado") };
}

export async function fetchSemaforoSeguimientos() {
  const { data: u } = await supabase.auth.getUser();
  const id = u?.user?.id;
  if (!id) return { vencidos: [], porVencer: [], programados: [] };
  const { data, error } = await supabase.from("tutorias_individuales").select("id, estudiante_id, fecha, tema, compromisos, proximo_seguimiento").eq("docente_id", id).order("fecha", { ascending: false }).limit(3000);
  if (error) throw error;
  const r = clasificar(data);
  const ids = [...new Set([...r.vencidos, ...r.porVencer, ...r.programados].map((x) => x.estudiante_id))];
  const nombres = {};
  for (let i = 0; i < ids.length; i += 200) {
    const { data: es } = await supabase.from("estudiantes").select("id, nombre, grado_id").in("id", ids.slice(i, i + 200));
    (es || []).forEach((e) => { nombres[e.id] = e; });
  }
  const poner = (x) => ({ ...x, nombre: nombres[x.estudiante_id]?.nombre || "Estudiante", grado_id: nombres[x.estudiante_id]?.grado_id || "" });
  return { vencidos: r.vencidos.map(poner), porVencer: r.porVencer.map(poner), programados: r.programados.map(poner) };
}
