// PIAR en mi clase: los estudiantes con PIAR de un curso, con los ajustes razonables que aplican en TU asignatura y su seguimiento por período.
// Usa el PIAR que ya existe (se llena en Estudiantes → Inclusión). Aquí no se muestran diagnósticos ni datos de salud.
import React, { useEffect, useState } from "react";
import { fetchPiarCurso, agregarSeguimientoPiar } from "../lib/piarAulaApi";
import { descargarXLSX } from "../lib/exportPlan";
import { ImpresionPortal } from "../components/ImpresionPortal";
import { HojaPiarAula } from "../components/HojaBoletin";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2, fechaCo } from "../components/FiltroPlan";

function Seguimiento({ ajuste, periodo, onGuardado, onError }) {
  const [abierto, setAbierto] = useState(false), [nota, setNota] = useState(""), [req, setReq] = useState(false), [ocupado, setOcupado] = useState(false);
  const guardar = async () => {
    setOcupado(true);
    try { await agregarSeguimientoPiar(ajuste.id, { periodo, nota, requiereModificacion: req }); setNota(""); setReq(false); setAbierto(false); await onGuardado(); }
    catch (e) { onError(e.message); }
    setOcupado(false);
  };
  return (
    <div className="mt-2">
      {ajuste.seguimientos.slice(0, 2).map((x) => (
        <div key={x.id} className="text-xs mb-1 break-words" style={{ color: V.tinta }}><b>{[x.periodo_academico, fechaCo(x.fecha)].filter(Boolean).join(" · ")}:</b> {x.nota}{x.requiere_modificacion && <span style={{ color: V.ambar }}> · requiere modificar el ajuste</span>}</div>
      ))}
      {!abierto ? <button className="text-xs font-bold underline" style={{ color: V.verde }} onClick={() => setAbierto(true)}>➕ Registrar seguimiento del período {periodo}</button> : (
        <div className="grid gap-2 mt-1">
          <textarea rows={3} maxLength={1000} className={SEL + " w-full text-sm"} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="¿Cómo funcionó el ajuste? ¿Qué observaste?" />
          <label className="text-xs flex items-center gap-2" style={{ color: V.suave }}><input type="checkbox" checked={req} onChange={(e) => setReq(e.target.checked)} /> El ajuste necesita modificarse</label>
          <div className="flex gap-2"><button className={BTN} style={{ background: V.verde }} disabled={ocupado || !nota.trim()} onClick={guardar}>Guardar</button><button className={BTN2} style={{ borderColor: V.borde }} onClick={() => setAbierto(false)}>Cancelar</button></div>
        </div>
      )}
    </div>
  );
}

export function VistaPiarAula({ grados = [], gradoActivo, periodoActivo, materiaActiva, onIrA }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [cursoId, setCursoId] = useState(""), [soloMia, setSoloMia] = useState(true), [lista, setLista] = useState(null), [cargando, setCargando] = useState(false);
  const [error, setError] = useState(""), [imprimir, setImprimir] = useState(false);

  useEffect(() => { setCursoId((p) => (p && f.cursosDelNivel.some((c) => String(c.id) === String(p)) ? p : f.cursosDelNivel[0] ? String(f.cursosDelNivel[0].id) : "")); }, [f.nivel, grados]);
  const asignatura = f.materiaNombre(f.materiaId);
  const cargar = async () => {
    if (!cursoId) { setLista(null); return; }
    setCargando(true);
    try { setLista(await fetchPiarCurso(cursoId, asignatura, soloMia)); setError(""); } catch (e) { setLista(null); setError(e.message); }
    setCargando(false);
  };
  useEffect(() => { cargar(); }, [cursoId, f.materiaId, soloMia, f.materias.length]);

  const cursoTxt = (() => { const g = grados.find((x) => String(x.id) === String(cursoId)); return g?.nombre || g?.id || cursoId; })();
  const excel = () => descargarXLSX(`PIAR_aula_${asignatura}_${cursoTxt}`, [{
    nombre: "Ajustes", columnas: [{ t: "Estudiante", k: "e", w: 34 }, { t: "Asignatura / área", k: "a", w: 22 }, { t: "Barrera", k: "b", w: 40 }, { t: "Ajuste razonable", k: "d", w: 50 }, { t: "Apoyo", k: "p", w: 24 }, { t: "Último seguimiento", k: "s", w: 50 }],
    filas: (lista || []).flatMap((s) => (s.ajustes.length ? s.ajustes : [{}]).map((a) => ({ e: s.nombre, a: a.area_asignatura || "", b: a.barrera_identificada || "", d: a.descripcion_ajuste || a.objetivo || "", p: a.tipo_apoyo || "", s: a.seguimientos?.[0] ? `${a.seguimientos[0].periodo_academico || ""} ${a.seguimientos[0].nota}`.trim() : "" }))),
  }]).catch((e) => setError(e.message));

  return (
    <div>
      <BarraFiltro f={f}>
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Curso<br /><select className={SEL} value={cursoId} onChange={(e) => setCursoId(e.target.value)}>{f.cursosDelNivel.map((c) => <option key={c.id} value={String(c.id)}>{c.nombre || c.id}</option>)}</select></label>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!lista?.length} onClick={excel}>⬇️ Excel</button>
        <button className={BTN} style={{ background: V.verde }} disabled={!lista?.length} onClick={() => setImprimir(true)}>🖨️ PDF</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso>
      <div className="rounded-2xl p-3 mb-3 text-xs leading-snug" style={{ background: "#EDE9FE", color: "#4c1d95" }}>
        Información reservada: contiene datos de estudiantes con PIAR. Úsala solo para ajustar tu clase y no la compartas por chats ni correos abiertos (Ley 1581 de 2012). Aquí solo se muestran barreras, ajustes y apoyos; no diagnósticos.
      </div>
      <label className="flex items-center gap-2 text-xs mb-3" style={{ color: V.suave }}><input type="checkbox" checked={soloMia} onChange={(e) => setSoloMia(e.target.checked)} /> Mostrar solo los ajustes de mi asignatura ({asignatura || "—"}) y los generales</label>
      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando…</div>}
      {lista && !cargando && lista.length === 0 && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>En este curso no hay estudiantes marcados con PIAR. Se marcan en Estudiantes → Inclusión.</div>}
      <div className="grid gap-3">
        {(lista || []).map((s) => (
          <div key={s.id} className="rounded-2xl bg-white p-4 min-w-0" style={CAJA}>
            <div className="flex flex-wrap items-center gap-2 mb-2"><div className="font-bold" style={{ color: V.tinta }}>{s.nombre}</div><span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: "#EDE9FE", color: "#7C3AED" }}>PIAR</span></div>
            {!s.formulario && <p className="text-xs" style={{ color: V.ambar }}>Tiene la marca de PIAR pero aún no hay formulario ni ajustes. Se completan en Estudiantes → Inclusión.</p>}
            {s.formulario && s.ajustes.length === 0 && <p className="text-xs" style={{ color: V.suave }}>{s.totalAjustes ? `No hay ajustes para ${asignatura}; desmarca el filtro para ver los ${s.totalAjustes} registrados en otras áreas.` : "El formulario aún no tiene ajustes razonables registrados."}</p>}
            <div className="grid gap-3">
              {s.ajustes.map((a) => (
                <div key={a.id} className="rounded-xl p-3 border min-w-0" style={{ borderColor: V.borde }}>
                  {a.area_asignatura && <div className="text-[11px] font-bold uppercase tracking-wide mb-1" style={{ color: V.suave }}>{a.area_asignatura}</div>}
                  {a.barrera_identificada && <p className="text-sm break-words" style={{ color: V.tinta }}><b>Barrera:</b> {a.barrera_identificada}</p>}
                  {(a.descripcion_ajuste || a.objetivo) && <p className="text-sm break-words" style={{ color: V.tinta }}><b>Ajuste:</b> {a.descripcion_ajuste || a.objetivo}</p>}
                  {a.tipo_apoyo && <p className="text-xs break-words" style={{ color: V.suave }}><b>Apoyo:</b> {a.tipo_apoyo}</p>}
                  {a.indicador_seguimiento && <p className="text-xs break-words" style={{ color: V.suave }}><b>Cómo saber si funciona:</b> {a.indicador_seguimiento}</p>}
                  <Seguimiento ajuste={a} periodo={f.periodo} onGuardado={cargar} onError={setError} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {imprimir && lista && (
        <ImpresionPortal onFin={() => setImprimir(false)}>
          <HojaPiarAula institucion={f.institucion} docente={f.docente} curso={cursoTxt} asignatura={asignatura} anio={f.anio} estudiantes={lista} />
        </ImpresionPortal>
      )}
    </div>
  );
}
