// Currículo institucional (SQL 178): estándares, DBA, competencias e indicadores de logro por asignatura, grado y período.
// Se pueden escribir a mano, importar desde Excel o traer desde la planeación (ejes). La seguridad la pone RLS en el servidor:
// todos los docentes ven el currículo; cada uno edita solo lo suyo.
import { supabase } from "./supabaseClient";
import { nivelYCurso } from "./gamification";

export const TIPOS = [
  { key: "estandar", label: "Estándar", plural: "Estándares", color: "#6d5bd0" },
  { key: "dba", label: "DBA / aprendizaje", plural: "DBA y aprendizajes esperados", color: "#0b7285" },
  { key: "competencia", label: "Competencia", plural: "Competencias", color: "#b7791f" },
  { key: "indicador", label: "Indicador de logro", plural: "Indicadores de logro", color: "#236858" },
];
export const DIMENSIONES = [
  { key: "saber", label: "Saber" }, { key: "hacer", label: "Hacer" }, { key: "ser", label: "Ser" },
];
export const infoTipo = (k) => TIPOS.find((t) => t.key === k) || TIPOS[3];
// Los que se valoran estudiante por estudiante (los estándares y DBA son referencia).
export const VALORABLES = ["indicador", "competencia"];

const MAX_FILAS = 2000, MAX_BYTES = 2 * 1024 * 1024;
const limpio = (v, max) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const clave = (r) => [r.anio, r.materia_id, r.grado, r.periodo, r.tipo, norm(r.texto)].join("|");
const trozos = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
const uid = async () => { const { data } = await supabase.auth.getUser(); const id = data?.user?.id; if (!id) throw new Error("Sesión no válida."); return id; };
export const nivelDe = (cursoOGrado) => nivelYCurso(cursoOGrado).nivel;

export async function fetchIndicadores({ materiaId, grado, periodo, anio, soloMios = false }) {
  let desde = 0, filas = [];
  const yo = soloMios ? await uid() : null;
  for (;;) {
    let q = supabase.from("cur_indicadores").select("*").order("tipo").order("orden").order("creado_en");
    if (materiaId) q = q.eq("materia_id", String(materiaId));
    if (grado) q = q.eq("grado", String(grado));
    if (periodo) q = q.eq("periodo", Number(periodo));
    if (anio) q = q.eq("anio", Number(anio));
    if (yo) q = q.eq("docente_id", yo);
    const { data, error } = await q.range(desde, desde + 999);
    if (error) throw error;
    filas = filas.concat(data || []);
    if (!data || data.length < 1000) return filas;
    desde += 1000;
  }
}

export function validarIndicador(i) {
  const texto = limpio(i.texto, 1000);
  if (!texto) throw new Error("Escribe el texto del indicador, estándar o DBA.");
  const tipo = TIPOS.some((t) => t.key === i.tipo) ? i.tipo : "indicador";
  const dimension = DIMENSIONES.some((d) => d.key === i.dimension) ? i.dimension : null;
  const periodo = parseInt(i.periodo, 10);
  if (!(periodo >= 1 && periodo <= 6)) throw new Error("Elige un período entre 1 y 6.");
  return { texto, tipo, dimension: tipo === "indicador" || tipo === "competencia" ? dimension : null, codigo: limpio(i.codigo, 30) || null, periodo };
}

export async function guardarIndicador(i) {
  const v = validarIndicador(i);
  if (i.id) {
    const { data, error } = await supabase.from("cur_indicadores").update({ ...v, orden: Number.isFinite(+i.orden) ? Math.trunc(+i.orden) : 0 }).eq("id", i.id).select().single();
    if (error) throw errorCurriculo(error); return data;
  }
  if (!i.materia_id || !i.grado) throw new Error("Falta elegir asignatura y grado.");
  const { data, error } = await supabase.from("cur_indicadores").insert({ ...v, docente_id: await uid(), anio: Number(i.anio) || new Date().getFullYear(), materia_id: String(i.materia_id), grado: limpio(i.grado, 12), orden: Number.isFinite(+i.orden) ? Math.trunc(+i.orden) : 0 }).select().single();
  if (error) throw errorCurriculo(error); return data;
}
export async function eliminarIndicador(id) { const { error } = await supabase.from("cur_indicadores").delete().eq("id", id); if (error) throw errorCurriculo(error); }

export function errorCurriculo(e) {
  const m = String(e?.message || e || "");
  if (/cur_indicadores|cur_valoraciones|bol_observaciones/i.test(m) && /does not exist|relation|schema cache/i.test(m)) return new Error("Falta ejecutar el SQL 178 en Supabase.");
  if (/uq_cur_ind_unico|duplicate key/i.test(m)) return new Error("Ese texto ya existe para esa asignatura, grado, período y tipo.");
  if (/row-level security|permission denied/i.test(m)) return new Error("No tienes permiso para modificar esto (solo el docente que lo creó o el administrador).");
  return new Error(m || "No se pudo completar la operación.");
}

// Inserta filas ya validadas, saltando las que ya existen (mismo docente, año, asignatura, grado, período, tipo y texto).
export async function insertarSinRepetir(filas) {
  if (!filas.length) return { nuevas: 0, repetidas: 0 };
  const yo = await uid();
  const grupos = new Map();
  filas.forEach((f) => { const k = [f.anio, f.materia_id, f.grado, f.periodo].join("|"); (grupos.get(k) || grupos.set(k, []).get(k)).push(f); });
  const existentes = new Set();
  for (const g of grupos.values()) {
    const e = await fetchIndicadores({ materiaId: g[0].materia_id, grado: g[0].grado, periodo: g[0].periodo, anio: g[0].anio, soloMios: true });
    e.forEach((r) => existentes.add(clave(r)));
  }
  const nuevas = []; let repetidas = 0;
  filas.forEach((f) => { const k = clave(f); if (existentes.has(k)) repetidas++; else { existentes.add(k); nuevas.push({ ...f, docente_id: yo }); } });
  for (const lote of trozos(nuevas, 200)) { const { error } = await supabase.from("cur_indicadores").insert(lote); if (error) throw errorCurriculo(error); }
  return { nuevas: nuevas.length, repetidas };
}

// ---- Traer desde la planeación (ejes): estándar, DBA y los desempeños Saber / Hacer / Ser ----
const sinVineta = (s) => s.replace(/^[\s•·\-–—*▪●•]+/, "").replace(/^\(?\d{1,2}[.)]\s+/, "").trim();
const lineas = (t) => String(t || "").split(/\r?\n+/).map(sinVineta).filter(Boolean);
export async function traerDesdePlaneacion({ materiaId, grado, periodo, anio }) {
  const { data, error } = await supabase.from("pa_ejes").select("eje, estandar, dba, saber, hacer, ser, orden").eq("materia_id", String(materiaId)).eq("grado", String(grado)).eq("periodo", Number(periodo)).order("orden");
  if (error) throw new Error(/pa_ejes/.test(error.message || "") ? "Falta ejecutar el SQL 172 (planeación académica)." : error.message);
  const base = { anio: Number(anio) || new Date().getFullYear(), materia_id: String(materiaId), grado: String(grado), periodo: Number(periodo), origen: "planeacion" };
  const filas = [];
  (data || []).forEach((e, i) => {
    lineas(e.estandar).forEach((t) => filas.push({ ...base, tipo: "estandar", dimension: null, texto: limpio(t, 1000), orden: i }));
    lineas(e.dba).forEach((t) => filas.push({ ...base, tipo: "dba", dimension: null, texto: limpio(t, 1000), orden: i }));
    ["saber", "hacer", "ser"].forEach((d) => lineas(e[d]).forEach((t) => filas.push({ ...base, tipo: "indicador", dimension: d, texto: limpio(t, 1000), orden: i })));
  });
  const validas = filas.filter((f) => f.texto);
  if (!validas.length) throw new Error("La planeación de ese período aún no tiene estándar, DBA ni desempeños escritos.");
  return insertarSinRepetir(validas);
}

// ---- Importación y plantilla de Excel ----
export const COLUMNAS_PLANTILLA = [
  { t: "Asignatura", k: "asignatura", w: 22 }, { t: "Grado", k: "grado", w: 8 }, { t: "Período", k: "periodo", w: 9 },
  { t: "Tipo (Estándar / DBA / Competencia / Indicador)", k: "tipo", w: 30 }, { t: "Dimensión (Saber / Hacer / Ser)", k: "dimension", w: 24 },
  { t: "Código", k: "codigo", w: 10 }, { t: "Texto", k: "texto", w: 80 },
];
export const EJEMPLOS_PLANTILLA = [
  { asignatura: "EJEMPLO Ética", grado: "8", periodo: 1, tipo: "Estándar", dimension: "", codigo: "", texto: "Reconozco la dignidad humana como fundamento de los derechos." },
  { asignatura: "EJEMPLO Ética", grado: "8", periodo: 1, tipo: "Indicador", dimension: "Saber", codigo: "I1", texto: "Explica por qué toda persona merece respeto." },
  { asignatura: "EJEMPLO Ética", grado: "8", periodo: 1, tipo: "Indicador", dimension: "Hacer", codigo: "I2", texto: "Elabora un ensayo breve sobre un dilema moral." },
  { asignatura: "EJEMPLO Ética", grado: "8", periodo: 1, tipo: "Indicador", dimension: "Ser", codigo: "I3", texto: "Escucha y respeta las opiniones de sus compañeros." },
];
const INSTRUCCIONES = [
  "1. Borra las filas de EJEMPLO y escribe las tuyas, una por fila.",
  "2. Asignatura: el nombre tal como aparece en CÓDICE (si lo dejas vacío se usa la asignatura elegida en pantalla).",
  "3. Grado: 6, 7, 8, 9, 10 o 11 (también sirve un curso como 801; se toma el grado).",
  "4. Período: número de 1 a 6.",
  "5. Tipo: Estándar, DBA, Competencia o Indicador (si lo dejas vacío se toma como Indicador).",
  "6. Dimensión: Saber, Hacer o Ser (solo para indicadores y competencias; es opcional).",
  "7. Texto: máximo 1000 caracteres. Sube el archivo en Currículo → Importar Excel.",
];
export const HOJA_INSTRUCCIONES = { nombre: "Instrucciones", columnas: [{ t: "Cómo llenar la plantilla", k: "t", w: 110 }], filas: INSTRUCCIONES.map((t) => ({ t })) };

const tipoDe = (s) => { const n = norm(s); if (!n) return "indicador"; if (n.startsWith("estandar")) return "estandar"; if (n.startsWith("dba") || n.includes("derechos") || n.includes("aprendizaje")) return "dba"; if (n.startsWith("competencia")) return "competencia"; return "indicador"; };
const dimDe = (s) => { const n = norm(s); return n.startsWith("saber") ? "saber" : n.startsWith("hacer") ? "hacer" : n.startsWith("ser") ? "ser" : null; };
const gradoDe = (s) => {
  const t = norm(s).replace(/grado|°|º|\./g, "").trim();
  if (/^\d{3,4}$/.test(t)) return nivelYCurso(t).nivel;
  const m = /^(\d{1,2})$/.exec(t); return m ? String(parseInt(m[1], 10)) : null;
};
const buscarCol = (fila, ...opciones) => { const ks = Object.keys(fila); for (const o of opciones) { const k = ks.find((x) => norm(x).startsWith(o)); if (k) return fila[k]; } return ""; };

// Lee un archivo .xlsx/.csv y devuelve { filas, errores }. materias: [{id,nombre}]; porDefecto: { materiaId, grado, periodo, anio }.
export async function leerExcelIndicadores(archivo, materias, porDefecto = {}) {
  if (!archivo) throw new Error("Elige un archivo.");
  if (archivo.size > MAX_BYTES) throw new Error("El archivo pesa más de 2 MB. Divídelo en partes.");
  if (!/\.(xlsx|xls|csv)$/i.test(archivo.name || "")) throw new Error("El archivo debe ser Excel (.xlsx) o CSV.");
  const mod = await import("xlsx"); const X = mod.read ? mod : mod.default;
  let hoja;
  try { const wb = X.read(await archivo.arrayBuffer(), { type: "array" }); hoja = wb.Sheets[wb.SheetNames.find((n) => !/instruc/i.test(n)) || wb.SheetNames[0]]; }
  catch { throw new Error("No pude leer el archivo. Revisa que no esté dañado."); }
  const crudas = X.utils.sheet_to_json(hoja, { defval: "", raw: false });
  if (!crudas.length) throw new Error("El archivo no tiene filas.");
  if (crudas.length > MAX_FILAS) throw new Error(`El archivo tiene más de ${MAX_FILAS} filas. Divídelo en partes.`);
  const porNombre = materias.map((m) => ({ id: String(m.id), n: norm(m.nombre) }));
  const filas = [], errores = [];
  crudas.forEach((c, i) => {
    const nFila = i + 2;
    const texto = limpio(buscarCol(c, "texto", "indicador", "descripcion"), 1000);
    if (!texto) { if (Object.values(c).some((v) => String(v).trim())) errores.push({ fila: nFila, motivo: "Sin texto." }); return; }
    const nomMat = norm(buscarCol(c, "asignatura", "materia", "area"));
    let materia_id = null;
    if (nomMat) { const m = porNombre.find((x) => x.n === nomMat) || porNombre.find((x) => x.n.includes(nomMat) || nomMat.includes(x.n)); materia_id = m?.id || null; if (!materia_id) { errores.push({ fila: nFila, motivo: `La asignatura «${limpio(buscarCol(c, "asignatura", "materia", "area"), 40)}» no es una de tus asignaturas.` }); return; } }
    else materia_id = porDefecto.materiaId ? String(porDefecto.materiaId) : null;
    if (!materia_id) { errores.push({ fila: nFila, motivo: "Falta la asignatura." }); return; }
    const gradoTxt = buscarCol(c, "grado", "nivel", "curso");
    const grado = gradoTxt ? gradoDe(gradoTxt) : (porDefecto.grado ? String(porDefecto.grado) : null);
    if (!grado) { errores.push({ fila: nFila, motivo: "Grado no válido (usa 6, 7, 8, 9, 10 u 11)." }); return; }
    const perTxt = buscarCol(c, "periodo", "per");
    const periodo = perTxt !== "" ? parseInt(String(perTxt).replace(/\D/g, ""), 10) : parseInt(porDefecto.periodo, 10);
    if (!(periodo >= 1 && periodo <= 6)) { errores.push({ fila: nFila, motivo: "Período no válido (1 a 6)." }); return; }
    const tipo = tipoDe(buscarCol(c, "tipo"));
    filas.push({ anio: Number(porDefecto.anio) || new Date().getFullYear(), materia_id, grado, periodo, tipo, dimension: tipo === "indicador" || tipo === "competencia" ? dimDe(buscarCol(c, "dimension")) : null, codigo: limpio(buscarCol(c, "codigo", "cod"), 30) || null, texto, orden: i, origen: "excel" });
  });
  return { filas, errores };
}
