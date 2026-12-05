// Currículo institucional: estándares, DBA, competencias e indicadores de logro por asignatura, grado y período.
// Se escriben a mano, se importan desde Excel o se traen desde la planeación. Todos los docentes ven el currículo; cada uno edita lo suyo.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { TIPOS, DIMENSIONES, infoTipo, fetchIndicadores, guardarIndicador, eliminarIndicador, traerDesdePlaneacion, insertarSinRepetir, leerExcelIndicadores, COLUMNAS_PLANTILLA, EJEMPLOS_PLANTILLA, HOJA_INSTRUCCIONES } from "../lib/curriculoApi";
import { descargarXLSX } from "../lib/exportPlan";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

const VACIO = { tipo: "indicador", dimension: "", codigo: "", texto: "" };

export function VistaCurriculo({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [items, setItems] = useState([]), [yo, setYo] = useState(""), [cargando, setCargando] = useState(false);
  const [form, setForm] = useState(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  const [previa, setPrevia] = useState(null), archivoRef = useRef(null);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setYo(data?.user?.id || "")).catch(() => {}); }, []);
  const cargar = async () => {
    if (!f.materiaId || !f.nivel) { setItems([]); return; }
    setCargando(true);
    try { setItems(await fetchIndicadores({ materiaId: f.materiaId, grado: f.nivel, periodo: f.periodo, anio: f.anio })); setError(""); }
    catch (e) { setItems([]); setError(e.message || "No se pudo cargar el currículo."); }
    setCargando(false);
  };
  useEffect(() => { cargar(); setForm(null); setPrevia(null); }, [f.materiaId, f.nivel, f.periodo, f.anio]);

  const porTipo = useMemo(() => TIPOS.map((t) => ({ ...t, filas: items.filter((i) => i.tipo === t.key) })), [items]);
  const guardar = async () => {
    setError(""); setAviso("");
    try { await guardarIndicador({ ...form, materia_id: f.materiaId, grado: f.nivel, periodo: f.periodo, anio: f.anio }); setForm(null); setAviso("Guardado."); await cargar(); }
    catch (e) { setError(e.message); }
  };
  const borrar = async (i) => {
    if (!window.confirm("¿Eliminar este texto? También se borrarán las valoraciones de estudiantes que dependan de él.")) return;
    try { await eliminarIndicador(i.id); await cargar(); } catch (e) { setError(e.message); }
  };
  const desdePlaneacion = async () => {
    setOcupado(true); setError(""); setAviso("");
    try { const r = await traerDesdePlaneacion({ materiaId: f.materiaId, grado: f.nivel, periodo: f.periodo, anio: f.anio }); setAviso(`Desde la planeación: ${r.nuevas} nuevo(s)${r.repetidas ? `, ${r.repetidas} ya estaban` : ""}.`); await cargar(); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const elegirArchivo = async (ev) => {
    const archivo = ev.target.files?.[0]; ev.target.value = ""; if (!archivo) return;
    setOcupado(true); setError(""); setAviso(""); setPrevia(null);
    try { setPrevia(await leerExcelIndicadores(archivo, f.materias, { materiaId: f.materiaId, grado: f.nivel, periodo: f.periodo, anio: f.anio })); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const confirmarImportacion = async () => {
    setOcupado(true); setError("");
    try { const r = await insertarSinRepetir(previa.filas); setAviso(`Importación lista: ${r.nuevas} nuevo(s)${r.repetidas ? `, ${r.repetidas} repetido(s) omitido(s)` : ""}.`); setPrevia(null); await cargar(); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const plantilla = () => descargarXLSX("Plantilla_curriculo", [{ nombre: "Currículo", columnas: COLUMNAS_PLANTILLA, filas: EJEMPLOS_PLANTILLA }, HOJA_INSTRUCCIONES]).catch((e) => setError(e.message));
  const exportar = () => descargarXLSX(`Curriculo_${f.materiaNombre(f.materiaId)}_${f.nivel}_P${f.periodo}`, [{ nombre: "Currículo", columnas: COLUMNAS_PLANTILLA, filas: items.map((i) => ({ asignatura: f.materiaNombre(i.materia_id), grado: i.grado, periodo: i.periodo, tipo: infoTipo(i.tipo).label, dimension: DIMENSIONES.find((d) => d.key === i.dimension)?.label || "", codigo: i.codigo || "", texto: i.texto })) }]).catch((e) => setError(e.message));

  return (
    <div>
      <BarraFiltro f={f}>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={ocupado || !f.materiaId} onClick={() => setForm({ ...VACIO })}>➕ Agregar</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={ocupado || !f.materiaId} onClick={desdePlaneacion}>🧭 Traer de mi planeación</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={ocupado || !f.materiaId} onClick={() => archivoRef.current?.click()}>⬆️ Importar Excel</button>
        <input ref={archivoRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={elegirArchivo} />
        <button className={BTN2} style={{ borderColor: V.borde }} onClick={plantilla}>📄 Plantilla</button>
        <button className={BTN2} style={{ borderColor: V.borde }} disabled={!items.length} onClick={exportar}>⬇️ Excel</button>
      </BarraFiltro>
      <Aviso>{error || f.error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>

      {previa && (
        <div className="rounded-2xl bg-white p-4 mb-4" style={CAJA}>
          <div className="font-bold text-sm mb-1" style={{ color: V.tinta }}>Vista previa de la importación</div>
          <p className="text-xs mb-2" style={{ color: V.suave }}>{previa.filas.length} fila(s) válidas{previa.errores.length ? ` · ${previa.errores.length} con problemas (no se importarán)` : ""}. Las que ya existen se omiten solas.</p>
          {previa.errores.length > 0 && <ul className="text-xs mb-2 list-disc pl-5" style={{ color: V.rojo }}>{previa.errores.slice(0, 8).map((e, i) => <li key={i}>Fila {e.fila}: {e.motivo}</li>)}{previa.errores.length > 8 && <li>…y {previa.errores.length - 8} más.</li>}</ul>}
          <div className="flex gap-2 flex-wrap">
            <button className={BTN} style={{ background: V.verde }} disabled={ocupado || !previa.filas.length} onClick={confirmarImportacion}>Importar {previa.filas.length} fila(s)</button>
            <button className={BTN2} style={{ borderColor: V.borde }} onClick={() => setPrevia(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {form && (
        <div className="rounded-2xl bg-white p-4 mb-4" style={CAJA}>
          <div className="font-bold text-sm mb-2" style={{ color: V.tinta }}>{form.id ? "Editar" : "Nuevo"} · {f.materiaNombre(f.materiaId)} · Grado {f.nivel} · Período {f.periodo}</div>
          <div className="grid gap-2 sm:grid-cols-3 mb-2">
            <label className="text-xs font-semibold min-w-0" style={{ color: V.suave }}>Tipo<br /><select className={SEL + " w-full"} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>{TIPOS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select></label>
            <label className="text-xs font-semibold min-w-0" style={{ color: V.suave }}>Dimensión<br /><select className={SEL + " w-full"} disabled={form.tipo === "estandar" || form.tipo === "dba"} value={form.dimension || ""} onChange={(e) => setForm({ ...form, dimension: e.target.value })}><option value="">—</option>{DIMENSIONES.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
            <label className="text-xs font-semibold min-w-0" style={{ color: V.suave }}>Código (opcional)<br /><input className={SEL + " w-full"} maxLength={30} value={form.codigo || ""} onChange={(e) => setForm({ ...form, codigo: e.target.value })} placeholder="Ej.: I1, DBA 3" /></label>
          </div>
          <label className="block text-xs font-semibold mb-2" style={{ color: V.suave }}>Texto<br /><textarea className={SEL + " w-full leading-snug"} rows={3} maxLength={1000} value={form.texto} onChange={(e) => setForm({ ...form, texto: e.target.value })} placeholder="Ej.: Explica por qué toda persona merece respeto." /></label>
          <div className="flex gap-2 flex-wrap"><button className={BTN} style={{ background: V.verde }} onClick={guardar}>Guardar</button><button className={BTN2} style={{ borderColor: V.borde }} onClick={() => setForm(null)}>Cancelar</button></div>
        </div>
      )}

      {cargando && <div className="text-sm" style={{ color: V.suave }}>Cargando…</div>}
      {!cargando && items.length === 0 && !error && <div className="rounded-2xl bg-white p-6 text-sm text-center" style={{ ...CAJA, color: V.suave }}>Aún no hay currículo para esta asignatura, grado y período. Usa «Traer de mi planeación», «Importar Excel» o «Agregar».</div>}
      <div className="grid gap-3">
        {porTipo.filter((t) => t.filas.length).map((t) => (
          <div key={t.key} className="rounded-2xl bg-white p-4 min-w-0" style={CAJA}>
            <div className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: t.color }}>{t.plural} ({t.filas.length})</div>
            <ul className="grid gap-1.5">
              {t.filas.map((i) => (
                <li key={i.id} className="flex gap-2 items-start text-sm min-w-0" style={{ color: V.tinta }}>
                  <div className="flex-1 min-w-0 break-words">
                    {i.codigo && <b className="mr-1">{i.codigo}</b>}
                    {i.dimension && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full mr-1.5" style={{ background: V.menta, color: V.verde }}>{DIMENSIONES.find((d) => d.key === i.dimension)?.label}</span>}
                    {i.texto}
                  </div>
                  {i.docente_id === yo && (
                    <div className="flex gap-1 shrink-0">
                      <button className="text-xs px-2 py-1 rounded-lg border" style={{ borderColor: V.borde }} onClick={() => setForm({ ...i })} aria-label="Editar">✏️</button>
                      <button className="text-xs px-2 py-1 rounded-lg border" style={{ borderColor: V.borde }} onClick={() => borrar(i)} aria-label="Eliminar">🗑️</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="text-[11px] mt-3" style={{ color: V.suave }}>Los indicadores y competencias se valoran estudiante por estudiante en «Valorar logros». Los estándares y DBA son referencia. Todos los docentes ven este currículo; solo quien lo creó puede cambiarlo.</p>
    </div>
  );
}
