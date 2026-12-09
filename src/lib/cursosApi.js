// Gestión de cursos: eliminar uno, varios o todos (solo administrador) y evitar que se vuelvan a crear los cursos base.
// Requiere el SQL 179. La seguridad la pone el servidor: la función solo la puede ejecutar un administrador con sesión.
import { supabase } from "./supabaseClient";
import * as api from "./api";

export function errorCursos(e) {
  const m = String(e?.message || e || "");
  if (/solo_administrador/.test(m)) return new Error("Solo el administrador puede eliminar cursos.");
  if (/curso_inexistente/.test(m)) return new Error("Alguno de los cursos ya no existe. Recarga la pantalla.");
  if (/eliminar_cursos_completo/.test(m) && /(does not exist|schema cache|Could not find)/i.test(m)) return new Error("Falta ejecutar el SQL 179 en Supabase.");
  if (/foreign key/i.test(m)) return new Error("No se pudo eliminar por datos relacionados. Ejecuta el SQL 179 e inténtalo de nuevo.");
  return new Error(m || "No se pudo eliminar.");
}

// Elimina los cursos con TODO lo que depende de ellos (estudiantes, notas, asistencia, puntos…). Irreversible.
// Devuelve cuántas filas se borraron por tabla, p. ej. { estudiantes: 34, notas: 820, grados: 2 }.
export async function eliminarCursosCompleto(ids) {
  const lista = [...new Set((ids || []).map((x) => String(x)))];
  if (!lista.length) throw new Error("No hay cursos seleccionados.");
  const { data, error } = await supabase.rpc("eliminar_cursos_completo", { p_grados: lista });
  if (error) throw errorCursos(error);
  return data || {};
}

// Crea los cursos base (801…1003) solo si nunca se vació la lista de cursos. Si falta la marca o la tabla, se comporta como antes.
export async function asegurarGradosBaseSiCorresponde() {
  try {
    const { data, error } = await supabase.from("plataforma_marcas").select("valor").eq("clave", "sembrar_cursos_base").maybeSingle();
    if (!error && data?.valor === "no") return;
  } catch { /* sin marca: comportamiento normal */ }
  await api.asegurarGradosBase();
}
