import { supabase } from "./supabaseClient";

// Banco de evidencias: tabla "evidencias" + bucket privado "evidencias" (ver SQL 164).
export const MAX_BYTES = 15 * 1024 * 1024;
// Componentes del portafolio docente (evaluación de desempeño).
export const COMPONENTES = [
  { key: "academica", label: "Gestión académica", icono: "📘" },
  { key: "administrativa", label: "Gestión administrativa", icono: "🗂️" },
  { key: "comunitaria", label: "Gestión comunitaria", icono: "🤝" },
  { key: "comportamentales", label: "Competencias comportamentales", icono: "🧭" },
  { key: "formacion", label: "Formación profesional", icono: "🎓" },
];
const PERMITIDOS = /^(image\/(jpeg|png|webp|heic)|application\/(pdf|msword|vnd\.ms-excel|vnd\.ms-powerpoint|vnd\.openxmlformats-officedocument\.[a-z.]+)|text\/plain|video\/(mp4|quicktime))$/;

export function tipoPorMime(mime) {
  if (/^image\//.test(mime)) return "foto";
  if (/^video\//.test(mime)) return "video";
  return "documento";
}

export async function fetchEvidencias({ gradoId, materiaId, periodo, tipo, texto, componente } = {}) {
  let q = supabase.from("evidencias").select("*").order("fecha", { ascending: false }).order("id", { ascending: false }).limit(500);
  if (gradoId) q = q.eq("grado_id", gradoId);
  if (materiaId) q = q.eq("materia_id", String(materiaId));
  if (periodo) q = q.eq("periodo", Number(periodo));
  if (tipo) q = q.eq("tipo", tipo);
  if (componente) q = q.eq("componente", componente);
  if (texto) q = q.ilike("titulo", `%${texto.replace(/[%,()]/g, " ")}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

export async function subirEvidencia({ archivo, enlace, titulo, descripcion, gradoId, materiaId, periodo, fecha, componente }) {
  const { data: u } = await supabase.auth.getUser();
  const uid = u?.user?.id;
  if (!uid) throw new Error("Inicia sesión de nuevo.");
  if (!titulo?.trim()) throw new Error("Escribe un título.");
  const fila = { titulo: titulo.trim().slice(0, 160), descripcion: (descripcion || "").trim().slice(0, 2000) || null,
    grado_id: gradoId || null, materia_id: materiaId ? String(materiaId) : null, periodo: periodo ? Number(periodo) : null, fecha: fecha || undefined, componente: componente || null };
  let path = null;
  if (archivo) {
    if (archivo.size > MAX_BYTES) throw new Error("El archivo supera los 15 MB.");
    if (!PERMITIDOS.test(archivo.type || "")) throw new Error("Tipo de archivo no permitido (usa imagen, PDF, Office, texto o video MP4).");
    const limpio = archivo.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(-80);
    path = `${uid}/${Date.now()}_${limpio}`;
    const { error: e1 } = await supabase.storage.from("evidencias").upload(path, archivo, { contentType: archivo.type, upsert: false });
    if (e1) throw e1;
    Object.assign(fila, { tipo: tipoPorMime(archivo.type), archivo_path: path, archivo_nombre: archivo.name, archivo_tipo: archivo.type, tamano: archivo.size });
  } else if (enlace) {
    if (!/^https?:\/\//i.test(enlace)) throw new Error("El enlace debe empezar por http:// o https://");
    Object.assign(fila, { tipo: "enlace", enlace: enlace.trim() });
  } else throw new Error("Adjunta un archivo o pega un enlace.");
  const { data, error } = await supabase.from("evidencias").insert(fila).select().single();
  if (error) { if (path) await supabase.storage.from("evidencias").remove([path]); throw error; }
  return data;
}

export async function actualizarEvidencia(id, cambios) {
  const permitido = {};
  ["titulo", "descripcion", "grado_id", "materia_id", "periodo", "fecha", "componente"].forEach((k) => { if (k in cambios) permitido[k] = cambios[k]; });
  const { error } = await supabase.from("evidencias").update(permitido).eq("id", id);
  if (error) throw error;
}

export async function borrarEvidencia(ev) {
  const { error } = await supabase.from("evidencias").delete().eq("id", ev.id);
  if (error) throw error;
  if (ev.archivo_path) await supabase.storage.from("evidencias").remove([ev.archivo_path]);
}

// Enlace firmado temporal (10 min) para ver/descargar; el bucket es privado.
export async function urlFirmada(path, segundos = 600) {
  const { data, error } = await supabase.storage.from("evidencias").createSignedUrl(path, segundos);
  if (error) throw error;
  return data.signedUrl;
}

// Conteo de evidencias por componente (y total). Si aún no existe la columna (SQL 170), todo va a "sin componente".
export async function contarEvidenciasPorComponente() {
  let r = await supabase.from("evidencias").select("componente").limit(5000);
  if (r.error) r = await supabase.from("evidencias").select("id").limit(5000);
  if (r.error) throw r.error;
  const por = {}; let total = 0;
  (r.data || []).forEach((e) => { total += 1; const k = e.componente || "sin"; por[k] = (por[k] || 0) + 1; });
  return { total, por };
}
