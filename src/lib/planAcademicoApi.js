// Planeación académica (SQL 172): plan por períodos (ejes) → clases → puesta en cursos → registro.
// Todo se lee y escribe con la sesión del docente; la seguridad la pone RLS en el servidor.
import { supabase } from "./supabaseClient";

export const ESTADOS_EJE = [
  { key: "planeado", label: "Planeado", color: "#b7791f" },
  { key: "en_curso", label: "En curso", color: "#236858" },
  { key: "cerrado", label: "Cerrado", color: "#6d7b75" },
];
export const ESTADOS_CLASE = [
  { key: "pendiente", label: "Pendiente", color: "#b7791f" },
  { key: "desarrollada", label: "Desarrollada", color: "#236858" },
  { key: "parcial", label: "Desarrollada con cambios", color: "#c2680c" },
  { key: "aplazada", label: "Aplazada", color: "#6d5bd0" },
  { key: "cancelada", label: "Cancelada", color: "#b42318" },
];
export const infoEstado = (k) => ESTADOS_CLASE.find((e) => e.key === k) || ESTADOS_CLASE[0];

// Campos de cada formato: etiqueta, ayuda y filas del cuadro de texto. Mismo orden que el Excel (PLAN_PERIODO / PLAN_SEMANAL).
export const CAMPOS_EJE = [
  { k: "eje", t: "Eje / unidad temática", ayuda: "Ej.: Dignidad humana y autonomía moral", filas: 1, ancho: true, corto: true },
  { k: "estandar", t: "Estándar / competencia", ayuda: "Lo que el estudiante debe saber y saber hacer según el estándar.", filas: 3 },
  { k: "dba", t: "DBA / aprendizaje esperado", ayuda: "Código y enunciado del DBA o aprendizaje esperado.", filas: 3 },
  { k: "saber", t: "Desempeño SABER", ayuda: "Conceptos que identifica, explica o relaciona.", filas: 3 },
  { k: "hacer", t: "Desempeño HACER", ayuda: "Productos o procedimientos que realiza.", filas: 3 },
  { k: "ser", t: "Desempeño SER", ayuda: "Actitudes y valores que demuestra.", filas: 3 },
  { k: "semanas", t: "Semanas", ayuda: "Ej.: 1–10", filas: 1, corto: true },
  { k: "evidencias", t: "Evidencias de aprendizaje", ayuda: "Ensayo, mapa conceptual, participación en debate…", filas: 3 },
  { k: "estrategia", t: "Estrategia evaluativa", ayuda: "Auto, co y heteroevaluación con rúbrica…", filas: 3 },
  { k: "recursos", t: "Recursos", ayuda: "Guías, textos, videos, plataforma institucional…", filas: 3 },
];
export const CAMPOS_CLASE = [
  { k: "tema", t: "Tema", ayuda: "Título corto de la clase.", filas: 1, corto: true },
  { k: "objetivo", t: "Objetivo de aprendizaje", ayuda: "Comprender … y relacionarlo con …", filas: 3 },
  { k: "inicio", t: "Inicio / exploración", ayuda: "Saludo, llamado a lista y pregunta problematizadora para activar saberes previos.", filas: 4 },
  { k: "desarrollo", t: "Desarrollo / estructuración", ayuda: "Lectura guiada, explicación, trabajo colaborativo…", filas: 5 },
  { k: "cierre", t: "Cierre / transferencia", ayuda: "Síntesis grupal, conclusiones y compromiso personal.", filas: 4 },
  { k: "evaluacion", t: "Evaluación / evidencia", ayuda: "Rúbrica de participación y producto escrito (Saber, Hacer, Ser).", filas: 3 },
  { k: "recursos", t: "Recursos", ayuda: "Guía impresa, tablero, video corto, cuaderno.", filas: 2 },
  { k: "tarea", t: "Tarea", ayuda: "Lo que el estudiante hará fuera de clase (puede ser «Ninguna»).", filas: 2 },
  { k: "ajustes", t: "Ajustes razonables (DUA / PIAR)", ayuda: "Apoyos visuales, tiempo adicional, otras formas de representar y expresar.", filas: 3 },
];
// Texto sugerido que el docente puede aplicar con un clic y luego editar.
export const SUGERIDOS_CLASE = {
  inicio: "Saludo, llamado a lista y pregunta problematizadora para activar saberes previos.",
  desarrollo: "Lectura guiada y trabajo colaborativo sobre «{tema}».",
  cierre: "Síntesis grupal, conclusiones y compromiso personal en el cuaderno.",
  evaluacion: "Rúbrica de participación y producto escrito (Saber, Hacer, Ser).",
  recursos: "Guía impresa, tablero, video corto, cuaderno.",
  tarea: "Ninguna.",
  ajustes: "Guía con apoyos visuales y tiempo adicional para estudiantes con PIAR.",
};

const uid = async () => {
  const { data } = await supabase.auth.getUser();
  const id = data?.user?.id;
  if (!id) throw new Error("Sesión no válida.");
  return id;
};
const num = (v, a, b) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= a && n <= b ? n : null; };
const txt = (v, max) => { const s = String(v ?? "").trim(); return s ? s.slice(0, max) : null; };

// Trae todas las filas por páginas (Supabase devuelve máx. 1000 por consulta).
async function todo(consulta) {
  let desde = 0, filas = [];
  for (;;) {
    const { data, error } = await consulta().range(desde, desde + 999);
    if (error) throw error;
    filas = filas.concat(data || []);
    if (!data || data.length < 1000) return filas;
    desde += 1000;
  }
}

/* ---------------- Ejes (plan por períodos) ---------------- */
export const fetchEjes = ({ materiaId, grado, periodo }) => todo(() => {
  let q = supabase.from("pa_ejes").select("*").order("periodo").order("orden").order("creado_en");
  if (materiaId) q = q.eq("materia_id", String(materiaId));
  if (grado) q = q.eq("grado", String(grado));
  if (periodo) q = q.eq("periodo", Number(periodo));
  return q;
});

export async function guardarEje(e) {
  const eje = txt(e.eje, 240);
  if (!eje) throw new Error("Escribe el nombre del eje o unidad.");
  const base = { eje, estado: ESTADOS_EJE.some((s) => s.key === e.estado) ? e.estado : "planeado", orden: num(e.orden, 0, 9999) ?? 0 };
  ["estandar", "dba", "saber", "hacer", "ser", "evidencias", "estrategia", "recursos"].forEach((k) => { base[k] = txt(e[k], 4000); });
  base.semanas = txt(e.semanas, 40);
  if (e.id) {
    const { data, error } = await supabase.from("pa_ejes").update(base).eq("id", e.id).select().single();
    if (error) throw error; return data;
  }
  const periodo = num(e.periodo, 1, 6);
  if (!periodo || !e.materia_id || !e.grado) throw new Error("Falta elegir asignatura, grado y período.");
  const { data, error } = await supabase.from("pa_ejes").insert({ ...base, docente_id: await uid(), periodo, materia_id: String(e.materia_id), grado: String(e.grado), anio: num(e.anio, 2000, 2100) }).select().single();
  if (error) throw error; return data;
}
export async function eliminarEje(id) { const { error } = await supabase.from("pa_ejes").delete().eq("id", id); if (error) throw error; }

// Copia los ejes (sin clases) de un grado a otro, o de un período a otro.
export async function copiarEjes(ejes, { grado, periodo }) {
  const d = await uid();
  const filas = ejes.map((e) => ({
    docente_id: d, anio: e.anio, periodo: periodo ? Number(periodo) : e.periodo, materia_id: e.materia_id, grado: grado ? String(grado) : e.grado,
    eje: e.eje, estandar: e.estandar, dba: e.dba, saber: e.saber, hacer: e.hacer, ser: e.ser, semanas: e.semanas,
    evidencias: e.evidencias, estrategia: e.estrategia, recursos: e.recursos, estado: "planeado", orden: e.orden,
  }));
  if (!filas.length) return 0;
  const { error } = await supabase.from("pa_ejes").insert(filas);
  if (error) throw error;
  return filas.length;
}

/* ---------------- Clases planeadas ---------------- */
export const fetchClases = ({ materiaId, grado, periodo, ejeId }) => todo(() => {
  let q = supabase.from("pa_clases").select("*").order("semana", { nullsFirst: false }).order("orden").order("creado_en");
  if (materiaId) q = q.eq("materia_id", String(materiaId));
  if (grado) q = q.eq("grado", String(grado));
  if (periodo) q = q.eq("periodo", Number(periodo));
  if (ejeId) q = q.eq("eje_id", ejeId);
  return q;
});

export async function guardarClase(c) {
  const tema = txt(c.tema, 240);
  if (!tema) throw new Error("Escribe el tema de la clase.");
  const base = { tema, semana: num(c.semana, 1, 60), duracion_min: num(c.duracion_min, 5, 600), eje_id: c.eje_id || null,
    estado_plan: c.estado_plan === "lista" ? "lista" : "borrador", orden: num(c.orden, 0, 9999) ?? 0 };
  [["objetivo", 4000], ["inicio", 8000], ["desarrollo", 8000], ["cierre", 8000], ["evaluacion", 4000], ["recursos", 4000], ["tarea", 4000], ["ajustes", 4000]].forEach(([k, m]) => { base[k] = txt(c[k], m); });
  if (c.id) {
    const { data, error } = await supabase.from("pa_clases").update(base).eq("id", c.id).select().single();
    if (error) throw error; return data;
  }
  const periodo = num(c.periodo, 1, 6);
  if (!periodo || !c.materia_id || !c.grado) throw new Error("Falta elegir asignatura, grado y período.");
  const { data, error } = await supabase.from("pa_clases").insert({ ...base, docente_id: await uid(), periodo, materia_id: String(c.materia_id), grado: String(c.grado), anio: num(c.anio, 2000, 2100) }).select().single();
  if (error) throw error; return data;
}
export async function eliminarClase(id) { const { error } = await supabase.from("pa_clases").delete().eq("id", id); if (error) throw error; }

/* ---------------- Puesta en cursos y registro ---------------- */
export const fetchPuestas = (claseIds) => {
  const ids = (claseIds || []).filter(Boolean);
  if (!ids.length) return Promise.resolve([]);
  return Promise.all(Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100)).map((parte) =>
    todo(() => supabase.from("pa_clase_cursos").select("*").in("clase_id", parte).order("fecha", { nullsFirst: false })))).then((r) => r.flat());
};

// Registro completo del docente: cada puesta con los datos de su clase (se filtra en el servidor lo posible).
export const fetchRegistro = async ({ cursoId, estado, desde, hasta }) => {
  const puestas = await todo(() => {
    let q = supabase.from("pa_clase_cursos").select("*, pa_clases(tema, materia_id, grado, periodo, semana, eje_id, objetivo)").order("fecha", { nullsFirst: false });
    if (cursoId) q = q.eq("curso_id", String(cursoId));
    if (estado) q = q.eq("estado", estado);
    if (desde) q = q.gte("fecha", desde);
    if (hasta) q = q.lte("fecha", hasta);
    return q;
  });
  return puestas;
};

export async function ponerEnCursos(claseId, items) {
  const d = await uid();
  const filas = (items || []).filter((i) => i && i.curso_id).map((i) => ({
    docente_id: d, clase_id: claseId, curso_id: String(i.curso_id).slice(0, 12), fecha: /^\d{4}-\d{2}-\d{2}$/.test(i.fecha || "") ? i.fecha : null, hora: txt(i.hora, 40), estado: "pendiente",
  }));
  if (!filas.length) throw new Error("Elige al menos un curso.");
  const { data, error } = await supabase.from("pa_clase_cursos").upsert(filas, { onConflict: "clase_id,curso_id,fecha", ignoreDuplicates: true }).select();
  if (error) throw error;
  return data || [];
}

export async function actualizarPuesta(id, c) {
  const cambios = {};
  if ("estado" in c) { if (!ESTADOS_CLASE.some((e) => e.key === c.estado)) throw new Error("Estado no válido."); cambios.estado = c.estado; }
  if ("fecha" in c) cambios.fecha = /^\d{4}-\d{2}-\d{2}$/.test(c.fecha || "") ? c.fecha : null;
  if ("hora" in c) cambios.hora = txt(c.hora, 40);
  if ("tema_desarrollado" in c) cambios.tema_desarrollado = txt(c.tema_desarrollado, 240);
  if ("observaciones" in c) cambios.observaciones = txt(c.observaciones, 4000);
  if ("evidencia" in c) cambios.evidencia = txt(c.evidencia, 500);
  if ("asistentes" in c) cambios.asistentes = num(c.asistentes, 0, 200);
  if ("ausentes" in c) cambios.ausentes = num(c.ausentes, 0, 200);
  const { data, error } = await supabase.from("pa_clase_cursos").update(cambios).eq("id", id).select().single();
  if (error) throw error; return data;
}
export async function eliminarPuesta(id) { const { error } = await supabase.from("pa_clase_cursos").delete().eq("id", id); if (error) throw error; }

/* ---------------- Resumen (Asignaturas e Inicio) ---------------- */
export const pctAvance = (hechas, total) => (total ? Math.round((hechas / total) * 100) : 0);
export const cuentaHecha = (p) => p.estado === "desarrollada" || p.estado === "parcial";

export async function fetchPendientesAntesDe(fechaISO) {
  const filas = await fetchRegistro({ estado: "pendiente", hasta: fechaISO });
  return filas.filter((p) => p.fecha);
}

/* ---------------- Inicio: clases de hoy y pendientes ---------------- */
const A_VIEJO = { pendiente: "pendiente", desarrollada: "dictada", parcial: "alterada", aplazada: "aplazada", cancelada: "cancelada" };
const A_NUEVO = { dictada: "desarrollada", alterada: "parcial", aplazada: "aplazada", cancelada: "cancelada", pendiente: "pendiente" };
const hoyLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// Para cada clase del horario de hoy ({ materiaId, gradoId, horarioId }) busca la clase programada hoy en ese curso
// (o la más antigua que quedó pendiente). Devuelve { [horarioId]: { clase: { id, titulo }, dictado: { id, estado, observacion } } }.
export async function fetchPendientesHoy(pares) {
  if (!pares || !pares.length) return {};
  const hoy = hoyLocal();
  const filas = await todo(() => supabase.from("pa_clase_cursos").select("id, clase_id, curso_id, fecha, estado, observaciones, pa_clases(tema, materia_id)")
    .or(`fecha.eq.${hoy},and(estado.eq.pendiente,fecha.lte.${hoy})`).order("fecha"));
  const r = {};
  pares.forEach(({ materiaId, gradoId, horarioId }) => {
    const c = filas.filter((p) => p.curso_id === String(gradoId) && String(p.pa_clases?.materia_id) === String(materiaId));
    const p = c.find((x) => x.fecha === hoy) || c.find((x) => x.estado === "pendiente");
    if (p) r[horarioId] = { clase: { id: p.clase_id, titulo: p.pa_clases?.tema || "Clase" }, dictado: { id: p.id, estado: A_VIEJO[p.estado] || "pendiente", observacion: p.observaciones } };
  });
  return r;
}
// Marca desde el Inicio con los nombres cortos de siempre (dictada / alterada / aplazada).
export const marcarPuestaHoy = (puestaId, estadoCorto) => actualizarPuesta(puestaId, { estado: A_NUEVO[estadoCorto] || "pendiente", fecha: hoyLocal() });
export async function contarPendientes() {
  const { count, error } = await supabase.from("pa_clase_cursos").select("id", { count: "exact", head: true }).eq("estado", "pendiente");
  if (error) throw error;
  return count || 0;
}
