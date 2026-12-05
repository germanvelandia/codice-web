// Comunicados a acudientes: redacta con plantillas y abre WhatsApp o el correo con el mensaje listo (SQL 177).
// CÓDICE no envía por su cuenta: el docente confirma el envío en su propia app y aquí queda el historial.
import { supabase } from "./supabaseClient";

export const MAX_MENSAJE = 1500; // WhatsApp acepta enlaces largos, pero los muy extensos fallan en algunos celulares
export const VARIABLES = ["{acudiente}", "{estudiante}", "{curso}", "{docente}", "{institucion}", "{fecha}"];

export const PLANTILLAS_BASE = [
  { id: "citacion", nombre: "Citación a reunión", asunto: "Citación a reunión", mensaje: "Cordial saludo, {acudiente}.\n\nLo(a) invito a una reunión sobre el proceso de {estudiante} ({curso}). Por favor confirme su asistencia.\n\nFecha y hora: ______\nLugar: ______\n\nAtentamente,\n{docente}\n{institucion}" },
  { id: "inasistencia", nombre: "Inasistencia", asunto: "Inasistencia de {estudiante}", mensaje: "Cordial saludo, {acudiente}.\n\nLe informo que {estudiante} ({curso}) no asistió a clase en los últimos días. Agradezco comunicarse conmigo para conocer el motivo y acordar cómo ponerse al día.\n\nAtentamente,\n{docente}\n{institucion}" },
  { id: "desempeno", nombre: "Bajo desempeño", asunto: "Seguimiento académico de {estudiante}", mensaje: "Cordial saludo, {acudiente}.\n\n{estudiante} ({curso}) presenta dificultades en su desempeño académico. Quiero acordar con usted y con el estudiante un plan de apoyo para mejorar.\n\nQuedo atento(a) a su respuesta.\n\n{docente}\n{institucion}" },
  { id: "felicitacion", nombre: "Felicitación", asunto: "Felicitación a {estudiante}", mensaje: "Cordial saludo, {acudiente}.\n\nQuiero felicitar a {estudiante} ({curso}) por su excelente compromiso y desempeño. Gracias por su acompañamiento.\n\n{docente}\n{institucion}" },
  { id: "entrega", nombre: "Entrega de notas", asunto: "Entrega de informes académicos", mensaje: "Cordial saludo, {acudiente}.\n\nLo(a) invito a la entrega de informes académicos de {estudiante} ({curso}).\n\nFecha y hora: ______\n\nAtentamente,\n{docente}\n{institucion}" },
  { id: "tarea", nombre: "Tarea o entrega pendiente", asunto: "Pendiente de {estudiante}", mensaje: "Cordial saludo, {acudiente}.\n\n{estudiante} ({curso}) tiene un trabajo pendiente por entregar. Agradezco su apoyo para que lo presente a tiempo.\n\nFecha límite: ______\n\n{docente}\n{institucion}" },
  { id: "libre", nombre: "Mensaje libre", asunto: "", mensaje: "Cordial saludo, {acudiente}.\n\n\n\nAtentamente,\n{docente}\n{institucion}" },
];

export const fechaLarga = (d = new Date()) => d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
export function aplicarVariables(texto, v) {
  const m = { "{acudiente}": v.acudiente || "acudiente", "{estudiante}": v.estudiante || "", "{curso}": v.curso || "", "{docente}": v.docente || "", "{institucion}": v.institucion || "", "{fecha}": v.fecha || fechaLarga() };
  return String(texto || "").replace(/\{(acudiente|estudiante|curso|docente|institucion|fecha)\}/g, (x) => m[x]);
}

// Colombia: 10 dígitos que empiezan por 3 → antepone 57. Acepta 57XXXXXXXXXX. Devuelve "" si no parece un celular.
export function normalizarTelefono(t) {
  let d = String(t || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("3")) return "57" + d;
  if (d.length === 12 && d.startsWith("57") && d[2] === "3") return d;
  return "";
}
export const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(c || "").trim());
export const enlaceWhatsApp = (tel, texto) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
export function enlaceCorreo(correo, asunto, texto, gmail = true) {
  return gmail ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(correo)}&su=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`
    : `mailto:${String(correo).trim()}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`;
}

// Acudientes de varios estudiantes: [{clave,parentesco,nombre,telefono,correo}] por estudiante.
export async function fetchAcudientesCurso(estudianteIds) {
  const por = {};
  for (let i = 0; i < estudianteIds.length; i += 150) {
    const { data } = await supabase.from("acudientes").select("*").in("estudiante_id", estudianteIds.slice(i, i + 150));
    (data || []).forEach((a) => {
      const l = [];
      if (a.nombre_madre) l.push({ clave: "madre", parentesco: "Madre", nombre: a.nombre_madre, telefono: a.telefono_madre, correo: a.correo_madre });
      if (a.nombre_padre) l.push({ clave: "padre", parentesco: "Padre", nombre: a.nombre_padre, telefono: a.telefono_padre, correo: a.correo_padre });
      if (a.contacto_emergencia_nombre) l.push({ clave: "emergencia", parentesco: a.contacto_emergencia_relacion || "Contacto de emergencia", nombre: a.contacto_emergencia_nombre, telefono: a.contacto_emergencia_telefono, correo: a.contacto_emergencia_correo });
      por[a.estudiante_id] = l;
    });
  }
  return por;
}

export const errorComunicados = (e) => (/comunicados_|does not exist/i.test(e?.message || "") ? "Falta ejecutar el SQL 177 en Supabase para guardar el historial y las plantillas." : e?.message || "No se pudo completar la acción.");

export async function fetchPlantillasPropias() { const { data, error } = await supabase.from("comunicados_plantillas").select("*").order("nombre"); if (error) throw error; return data || []; }
export async function guardarPlantilla(p) {
  const nombre = String(p.nombre || "").trim().slice(0, 80), mensaje = String(p.mensaje || "").trim().slice(0, MAX_MENSAJE);
  if (!nombre) throw new Error("Ponle un nombre a la plantilla."); if (!mensaje) throw new Error("Escribe el mensaje.");
  const fila = { nombre, asunto: p.asunto ? String(p.asunto).slice(0, 150) : null, mensaje };
  const r = p.id ? await supabase.from("comunicados_plantillas").update(fila).eq("id", p.id) : await supabase.from("comunicados_plantillas").insert(fila);
  if (r.error) throw r.error;
}
export async function eliminarPlantilla(id) { const { error } = await supabase.from("comunicados_plantillas").delete().eq("id", id); if (error) throw error; }

export async function registrarEnvio({ estudiante_id, acudiente, canal, asunto, mensaje }) {
  const { error } = await supabase.from("comunicados_enviados").insert({ estudiante_id: estudiante_id ? Number(estudiante_id) : null, acudiente: acudiente ? String(acudiente).slice(0, 120) : null, canal, asunto: asunto ? String(asunto).slice(0, 150) : null, mensaje: String(mensaje).slice(0, MAX_MENSAJE) });
  if (error) throw error;
}
export async function fetchHistorial(limite = 300) {
  const { data, error } = await supabase.from("comunicados_enviados").select("*, estudiantes(nombre)").order("creado_en", { ascending: false }).limit(limite);
  if (error) throw error; return data || [];
}
export async function eliminarEnvio(id) { const { error } = await supabase.from("comunicados_enviados").delete().eq("id", id); if (error) throw error; }
