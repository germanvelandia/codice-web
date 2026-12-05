// Boletín descriptivo: por estudiante y período junta la nota, los logros valorados y tus observaciones (fortalezas, aspectos por mejorar,
// recomendaciones) en un texto editable. PDF por estudiante, por curso o con todas tus asignaturas; Excel.
import React, { useEffect, useMemo, useState } from "react";
import { cargarBoletin, guardarObservacion, redactarDescripcion, textoDeBloque, infoNivel, unir } from "../lib/logrosApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaBoletinEstudiante } from "../components/HojaBoletin";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

const CAMPOS = [
  { k: "fortalezas", t: "Fortalezas", ayuda: "Lo que hace bien: participación, compromiso, aportes…" },
  { k: "dificultades", t: "Aspectos por mejorar", ayuda: "Lo que le cuesta o debe fortalecer." },
  { k: "recomendaciones", t: "Recomendaciones", ayuda: "Qué puede hacer el estudiante y su familia." },
];
const VACIO = { fortalezas: "", dificultades: "", recomendaciones: "", texto_final: "" };

export function VistaBoletinDescriptivo({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [cursoId, setCursoId] = useState(""), [datos, setDatos] = useState(null), [cargando, setCargando] = useState(false);
  const [idx, setIdx] = useState(0), [borrador, setBorrador] = useState(VACIO), [sucio, setSucio] = useState(false);
  const [mencionarPiar, setMencionarPiar] = useState(false), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [imprimir, setImprimir] = useState(null), [ocupado, setOcupado] = useState(false);

  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  const materia = f.materias.find((m) => String(m.id) === String(f.materiaId));
  useEffect(() => {
    if (!materia || !cursoId) { setDatos(null); return; }
    let vivo = true; setCargando(true); setError(""); setAviso(""); setIdx(0); setSucio(false);
    cargarBoletin({ materias: [materia], cursoId, periodo: f.periodo })
      .then((d) => vivo && setDatos(d)).catch((e) => vivo && (setDatos(null), setError(e.message || "No se pudo cargar el boletín.")))
      .finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [f.materiaId, cursoId, f.periodo, f.materias.length]);

  const est = datos?.estudiantes[idx] || null, bloque = est?.bloques[0] || null;
  useEffect(() => {
    const o = bloque?.obs;
    setBorrador({ fortalezas: o?.fortalezas || "", dificultades: o?.dificultades || "", recomendaciones: o?.recomendaciones || "", texto_final: o?.texto_final || "" }); setSucio(false);
  }, [datos, idx]);

  const cambiar = (k, v) => { setBorrador((b) => ({ ...b, [k]: v })); setSucio(true); };
  const sugerencia = useMemo(() => (est && bloque ? redactarDescripcion({ nombre: est.nombre, asignatura: bloque.asignatura, periodo: f.periodo, nota: bloque.nota, banda: bloque.banda, ...bloque.indicadores, fortalezas: borrador.fortalezas, dificultades: borrador.dificultades, recomendaciones: borrador.recomendaciones, mencionarPiar: mencionarPiar && est.piar }) : ""), [est, bloque, borrador, mencionarPiar, f.periodo]);

  const guardar = async (silencioso = false) => {
    if (!est || !bloque) return true;
    try {
      await guardarObservacion({ estudianteId: est.id, materiaId: f.materiaId, periodo: f.periodo, anio: datos.anio, fortalezas: borrador.fortalezas, dificultades: borrador.dificultades, recomendaciones: borrador.recomendaciones, textoFinal: borrador.texto_final });
      setDatos((d) => ({ ...d, estudiantes: d.estudiantes.map((s, i) => (i !== idx ? s : { ...s, bloques: s.bloques.map((b) => ({ ...b, obs: { ...(b.obs || {}), ...borrador } })) })) }));
      setSucio(false); if (!silencioso) setAviso("Guardado."); return true;
    } catch (e) { setError(e.message || "No se pudo guardar."); return false; }
  };
  const ir = async (nuevo) => { if (nuevo < 0 || nuevo >= (datos?.estudiantes.length || 0)) return; setError(""); setAviso(""); if (sucio && !(await guardar(true))) return; setIdx(nuevo); };

  const conObs = datos ? datos.estudiantes.filter((s) => s.bloques[0]?.obs?.texto_final || s.bloques[0]?.obs?.fortalezas || s.bloques[0]?.obs?.dificultades || s.bloques[0]?.obs?.recomendaciones).length : 0;
  const cursoTxt = (() => { const g = grados.find((x) => String(x.id) === String(cursoId)); return g?.nombre || g?.id || cursoId; })();
  const opciones = { mencionarPiar };

  const imprimirEstudiante = async () => { if (sucio && !(await guardar(true))) return; setImprimir({ est: [datos.estudiantes[idx]], datos }); };
  const imprimirCurso = async () => { if (sucio && !(await guardar(true))) return; setImprimir({ est: datos.estudiantes, datos }); };
  const imprimirTodas = async () => {
    setOcupado(true); setError("");
    try { if (sucio && !(await guardar(true))) { setOcupado(false); return; } const d = await cargarBoletin({ materias: f.materias, cursoId, periodo: f.periodo }); setImprimir({ est: d.estudiantes, datos: d }); }
    catch (e) { setError(e.message || "No se pudo preparar el boletín."); }
    setOcupado(false);
  };
  const excel = () => descargarXLSX(`Boletin_${f.materiaNombre(f.materiaId)}_${cursoTxt}_P${f.periodo}`, [{
    nombre: "Boletín", columnas: [{ t: "Nº", k: "n", w: 5 }, { t: "Estudiante", k: "nom", w: 36 }, { t: "Nota", k: "nota", w: 8 }, { t: "Desempeño", k: "banda", w: 14 }, { t: "Descripción", k: "txt", w: 110 }],
    filas: datos.estudiantes.map((s, i) => ({ n: i + 1, nom: s.nombre, nota: s.bloques[0].nota, banda: s.bloques[0].banda, txt: textoDeBloque(s, s.bloques[0], f.periodo, opciones) })),
  }]).catch((e) => setError(e.message));

  return (
    <div>
      <BarraFiltro f={f}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <button className={BTN} style={{ background: V.verde }} disabled={!est || ocupado} onClick={imprimirEstudiante}>🖨️ PDF estudiante</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!datos?.estudiantes.length || ocupado} onClick={imprimirCurso}>🖨️ Todo el curso</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!datos?.estudiantes.length || ocupado} onClick={imprimirTodas}>🖨️ Todas mis asignaturas</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!datos?.estudiantes.length} onClick={excel}>⬇️ Excel</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando boletín…</div>}
      {datos && !cargando && datos.estudiantes.length === 0 && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>Este curso no tiene estudiantes activos.</div>}
      {est && bloque && !cargando && (
        <div className="grid gap-3 min-w-0" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
          <div className="rounded-2xl bg-white p-4 flex flex-wrap gap-2 items-center min-w-0" style={CAJA}>
            <button className={BTN2} style={{ borderColor: V.borde }} disabled={idx === 0} onClick={() => ir(idx - 1)} aria-label="Estudiante anterior">‹</button>
            <select className={SEL + " flex-1 min-w-0 max-w-full w-[55%]"} value={idx} onChange={(e) => ir(Number(e.target.value))}>
              {datos.estudiantes.map((s, i) => <option key={s.id} value={i}>{i + 1}. {s.nombre}</option>)}
            </select>
            <button className={BTN2} style={{ borderColor: V.borde }} disabled={idx >= datos.estudiantes.length - 1} onClick={() => ir(idx + 1)} aria-label="Estudiante siguiente">›</button>
            <span className="text-xs w-full sm:w-auto" style={{ color: V.suave }}>{conObs} de {datos.estudiantes.length} con observaciones</span>
          </div>

          <div className="rounded-2xl bg-white p-4 min-w-0" style={CAJA}>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <div className="font-bold" style={{ color: V.tinta }}>{est.nombre}</div>
              {est.piar && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#EDE9FE", color: "#7C3AED" }}>PIAR</span>}
              <div className="ml-auto text-sm font-semibold" style={{ color: V.verde }}>{bloque.banda || "Sin nota"}{bloque.nota ? ` · ${bloque.nota}` : ""}</div>
            </div>
            {bloque.totalIndicadores === 0 ? (
              <p className="text-xs mb-3" style={{ color: V.suave }}>Esta asignatura aún no tiene indicadores para este grado y período (créalos en «Currículo»). Puedes escribir las observaciones igual.</p>
            ) : (
              <div className="grid gap-1 mb-3 text-xs" style={{ color: V.tinta }}>
                {["logrado", "proceso", "refuerzo"].map((k) => { const n = infoNivel(k); const l = bloque.indicadores[k]; return l.length ? <div key={k} className="min-w-0 break-words"><b style={{ color: n.color }}>{n.label}:</b> {unir(l)}</div> : null; })}
                {bloque.sinValorar > 0 && <div style={{ color: V.ambar }}>{bloque.sinValorar} indicador(es) sin valorar (hazlo en «Valorar logros»).</div>}
              </div>
            )}
            <div className="grid gap-3 md:grid-cols-3">
              {CAMPOS.map((c) => (
                <label key={c.k} className="block text-xs font-bold min-w-0" style={{ color: V.verde }}>{c.t}
                  <textarea rows={4} maxLength={1500} className={SEL + " w-full leading-snug mt-1 font-normal"} value={borrador[c.k]} onChange={(e) => cambiar(c.k, e.target.value)} placeholder={c.ayuda} style={{ resize: "vertical", color: V.tinta }} />
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4" style={CAJA}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <div className="text-xs font-bold" style={{ color: V.verde }}>Descripción para el boletín</div>
              <div className="flex gap-2 flex-wrap">
                <button className="text-xs font-semibold underline" style={{ color: V.suave }} onClick={() => cambiar("texto_final", sugerencia)}>Usar redacción sugerida</button>
                {borrador.texto_final && <button className="text-xs font-semibold underline" style={{ color: V.suave }} onClick={() => cambiar("texto_final", "")}>Volver a la automática</button>}
              </div>
            </div>
            <textarea rows={6} maxLength={3000} className={SEL + " w-full leading-snug"} style={{ resize: "vertical" }} value={borrador.texto_final || ""} onChange={(e) => cambiar("texto_final", e.target.value)} placeholder="Si lo dejas vacío, el boletín usa esta redacción automática:" />
            {!borrador.texto_final && <p className="text-sm mt-2 p-3 rounded-xl break-words" style={{ background: V.menta, color: V.tinta }}>{sugerencia}</p>}
            <label className="flex items-start gap-2 text-xs mt-3" style={{ color: V.suave }}>
              <input type="checkbox" className="mt-0.5" checked={mencionarPiar} onChange={(e) => setMencionarPiar(e.target.checked)} />
              <span>Mencionar en el boletín que se aplican ajustes razonables (solo a estudiantes con PIAR). Déjalo apagado si prefieres no nombrarlo; el boletín lo recibe la familia.</span>
            </label>
            <div className="flex gap-2 mt-3"><button className={BTN} style={{ background: V.verde }} disabled={!sucio} onClick={() => guardar(false)}>Guardar</button>{sucio && <span className="text-xs self-center" style={{ color: V.ambar }}>Cambios sin guardar</span>}</div>
          </div>
        </div>
      )}
      {imprimir && (
        <ImpresionPortal onFin={() => setImprimir(null)}>
          {imprimir.est.map((s, i) => <HojaBoletinEstudiante key={s.id} institucion={f.institucion} docente={f.docente} curso={cursoTxt} periodo={f.periodo} anio={imprimir.datos.anio} est={s} opciones={opciones} primera={i === 0} />)}
          <div className="print-footer">{f.institucion?.nombre} · Boletín descriptivo · Generado {new Date().toLocaleDateString("es-CO")}</div>
        </ImpresionPortal>
      )}
    </div>
  );
}
