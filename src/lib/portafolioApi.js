import { supabase } from "./supabaseClient";
import * as api from "./api";
import { fetchAvance } from "./avanceClasesApi";
import { contarEvidenciasPorComponente } from "./evidenciasApi";
import { esGrupoMixto } from "./gruposMixtos";

const prom = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const ok = (r) => (r.status === "fulfilled" ? r.value : null);

// Indicadores automáticos del año para el portafolio docente. Cada indicador falla por separado (queda en null).
export async function fetchIndicadoresPortafolio({ grados, materias, config }) {
  const cursos = grados.filter((g) => !esGrupoMixto(g.id));
  const cursoIds = cursos.map((c) => c.id);
  const anio = Number(config.anio) || new Date().getFullYear();
  const nPer = (config.periodos || []).length || 4;
  const { data: u } = await supabase.auth.getUser();
  const yo = u?.user?.id;

  const tareas = await Promise.allSettled([
    // 0 estudiantes atendidos
    supabase.from("estudiantes").select("id", { count: "exact", head: true }).in("grado_id", cursoIds).eq("activo", true).then((r) => { if (r.error) throw r.error; return r.count; }),
    // 1 estudiantes con PIAR o DUA
    supabase.from("estudiantes").select("id", { count: "exact", head: true }).in("grado_id", cursoIds).eq("activo", true).or("piar.eq.true,dua.eq.true").then((r) => { if (r.error) throw r.error; return r.count; }),
    // 2 notas finales por materia y periodo
    Promise.all(materias.map(async (m) => {
      const [finales, cfg] = await Promise.all([api.fetchNotasFinales(m.id), api.fetchNotasConfig(m.id)]);
      return { materia: m, finales: (finales || []).filter((f) => f.nota != null), minima: Number(cfg?.nota_minima) || 3 };
    })),
    // 3 asistencia del año
    supabase.rpc("asistencia_resumen", { p_desde: `${anio}-01-01`, p_hasta: `${anio}-12-31`, p_materias: materias.length ? materias.map((m) => String(m.id)) : null }).then((r) => { if (r.error) throw r.error; return r.data || []; }),
    // 4 clases planeadas vs dictadas, periodo por periodo
    Promise.all(Array.from({ length: nPer }, (_, i) => fetchAvance({ materias, cursos, periodo: i + 1 }))),
    // 5 tutorías (seguimientos) y compromisos
    Promise.all([
      supabase.from("tutorias_individuales").select("id", { count: "exact", head: true }).eq("docente_id", yo).then((r) => { if (r.error) throw r.error; return r.count; }),
      supabase.from("tutorias_individuales").select("id", { count: "exact", head: true }).eq("docente_id", yo).not("compromisos", "is", null).neq("compromisos", "").then((r) => { if (r.error) throw r.error; return r.count; }),
    ]),
    // 6 evidencias
    contarEvidenciasPorComponente(),
  ]);
  const [estudiantes, piar, notas, asist, avances, tut, evid] = tareas.map(ok);

  // Notas: promedio por materia × periodo, promedio general y % de aprobación
  let matriz = null, promedioGeneral = null, aprobacion = null, nNotas = 0;
  if (notas) {
    const todas = []; let aprob = 0;
    matriz = notas.map(({ materia, finales, minima }) => {
      const porPeriodo = {};
      finales.forEach((f) => { (porPeriodo[f.periodo] ||= []).push(Number(f.nota)); todas.push(Number(f.nota)); if (Number(f.nota) >= minima) aprob += 1; });
      const medias = {}; Object.keys(porPeriodo).forEach((p) => { medias[p] = prom(porPeriodo[p]); });
      const mv = Object.values(medias);
      return { materia, medias, anual: mv.length ? prom(mv) : null };
    });
    nNotas = todas.length;
    promedioGeneral = prom(todas);
    aprobacion = todas.length ? (aprob / todas.length) * 100 : null;
  }
  let asistenciaPct = null;
  if (asist && asist.length) { const t = asist.reduce((a, r) => ({ ok: a.ok + r.p + r.r, tot: a.tot + r.p + r.r + r.fi + r.fj }), { ok: 0, tot: 0 }); asistenciaPct = t.tot ? (t.ok / t.tot) * 100 : null; }
  let clases = null;
  if (avances) { const filas = avances.flat(); const planeadas = filas.reduce((a, f) => a + f.planeadas, 0), dictadas = filas.reduce((a, f) => a + f.dictada + f.alterada, 0); clases = { planeadas, dictadas, pct: planeadas ? (dictadas / planeadas) * 100 : null }; }
  return {
    anio, estudiantes, asignaturas: materias.length, piar,
    promedioGeneral, aprobacion, nNotas, matriz, nPer,
    asistenciaPct, sesiones: asist ? asist.length : null, clases,
    tutorias: tut ? tut[0] : null, compromisos: tut ? tut[1] : null,
    evidencias: evid,
  };
}
