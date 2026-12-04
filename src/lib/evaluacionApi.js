// Evaluación y calificaciones: categorías con % por asignatura y resultados (promedio por categoría, definitiva, desempeño, estado).
// Reutiliza las mismas reglas de la planilla (notaFinalPonderada, notaAutomatica, bono) para que los números coincidan.
import { supabase } from "./supabaseClient";
import * as api from "./api";
import { bandaDesempeno, periodosDe, notaAutomatica, CONFIG_DEFAULT } from "./calificaciones";

const num = (v) => (v === null || v === undefined || v === "" ? null : Number(v));
export const r1 = (x) => (x === null || x === undefined || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);

export async function actualizarCategoria(id, { nombre, porcentaje }) {
  const n = String(nombre || "").trim().slice(0, 80), p = Number(porcentaje);
  if (!n) throw new Error("Escribe el nombre de la categoría.");
  if (!Number.isFinite(p) || p < 0 || p > 100) throw new Error("El porcentaje debe estar entre 0 y 100.");
  const { error } = await supabase.from("notas_categorias").update({ nombre: n, porcentaje: p }).eq("id", id);
  if (error) throw error;
}

export async function crearCategoriaValidada(materiaId, nombre, porcentaje) {
  const n = String(nombre || "").trim().slice(0, 80), p = Number(porcentaje);
  if (!n) throw new Error("Escribe el nombre de la categoría.");
  if (!Number.isFinite(p) || p < 0 || p > 100) throw new Error("El porcentaje debe estar entre 0 y 100.");
  await api.crearCategoria(materiaId, n, p);
}

// Cuántas notas (actividades) tiene cada categoría en un período, por curso.
export async function contarActividadesPorCategoria(materiaId, cursoId, periodo) {
  const acts = await api.fetchActividades(materiaId, cursoId, periodo);
  const m = {}; acts.forEach((a) => { m[a.categoria_id] = (m[a.categoria_id] || 0) + 1; });
  return m;
}

export async function guardarEscala(materiaId, config, cambios) {
  const min = Number(cambios.nota_minima), max = Number(cambios.nota_maxima), esc = Number(cambios.escala_min), n = parseInt(cambios.cantidad_periodos, 10);
  if (![min, max, esc].every(Number.isFinite) || !(esc < min && min < max)) throw new Error("La escala debe cumplir: mínima < nota para aprobar < máxima.");
  if (!(n >= 1 && n <= 6)) throw new Error("Los períodos deben ser entre 1 y 6.");
  await api.guardarNotasConfig(materiaId, { ...config, escala_min: esc, nota_minima: min, nota_maxima: max, cantidad_periodos: n });
}

// Resultados de un curso en una asignatura. Devuelve:
// { config, categorias, periodos, estudiantes:[{id,nombre, porPeriodo:{p:{cats:{catId:prom|null}, def, banda, aprobado}}, anual, bandaAnual, aprobadoAnual}] }
export async function fetchResultados(materiaId, cursoId, soloPeriodo = null) {
  const [config0, categorias, estudiantes] = await Promise.all([api.fetchNotasConfig(materiaId), api.fetchCategorias(materiaId), api.fetchEstudiantesPorGrado(cursoId)]);
  const config = { ...CONFIG_DEFAULT, ...config0 };
  const periodos = periodosDe(config);
  const lista = soloPeriodo ? [String(soloPeriodo)] : periodos;
  const estOrden = estudiantes.map((s) => ({ id: s.id, nombre: s.nombre }));
  const res = estOrden.map((s) => ({ ...s, porPeriodo: {} }));
  for (const p of lista) {
    const acts = await api.fetchActividades(materiaId, cursoId, p);
    const valores = await api.fetchValores(acts.map((a) => a.id));
    const valorDe = new Map(valores.map((r) => [`${r.actividad_id}|${r.estudiante_id}`, r.valor]));
    const gam = [...new Set(acts.filter((a) => a.es_automatica).map((a) => a.gam_categoria))];
    const xp = gam.length ? await api.fetchXpPorCategoria(estOrden.map((s) => s.id), gam) : {};
    const finales = await api.calcularNotasFinalesPeriodo(materiaId, cursoId, p, estudiantes, categorias, config);
    res.forEach((s) => {
      const cats = {};
      categorias.forEach((c) => {
        const vs = acts.filter((a) => a.categoria_id === c.id).map((a) => (a.es_automatica ? notaAutomatica(xp[s.id]?.[a.gam_categoria] || 0, a.xp_meta, config) : num(valorDe.get(`${a.id}|${s.id}`)))).filter((v) => v !== null && Number.isFinite(v));
        cats[c.id] = vs.length ? r1(vs.reduce((x, y) => x + y, 0) / vs.length) : null;
      });
      const def = num(finales[s.id]);
      s.porPeriodo[p] = { cats, def, banda: bandaDesempeno(def, config), aprobado: def === null ? null : def >= Number(config.nota_minima) };
    });
  }
  if (!soloPeriodo) res.forEach((s) => {
    const ds = periodos.map((p) => s.porPeriodo[p]?.def).filter((v) => v !== null && v !== undefined);
    s.anual = ds.length ? r1(ds.reduce((x, y) => x + y, 0) / ds.length) : null;
    s.bandaAnual = bandaDesempeno(s.anual, config);
    s.aprobadoAnual = s.anual === null ? null : s.anual >= Number(config.nota_minima);
  });
  return { config, categorias, periodos, estudiantes: res };
}

// Resumen del curso: conteo por desempeño y aprobados.
export function resumenCurso(estudiantes, getDef, getBanda, getAprob) {
  const conteo = { superior: 0, alto: 0, basico: 0, bajo: 0, sin_nota: 0 }; let ap = 0, rep = 0, suma = 0, n = 0;
  estudiantes.forEach((s) => {
    const d = getDef(s), b = getBanda(s).key; conteo[b] = (conteo[b] || 0) + 1;
    if (d !== null && d !== undefined) { suma += d; n++; if (getAprob(s)) ap++; else rep++; }
  });
  return { conteo, aprobados: ap, reprobados: rep, promedio: n ? r1(suma / n) : null, sinNota: conteo.sin_nota };
}
