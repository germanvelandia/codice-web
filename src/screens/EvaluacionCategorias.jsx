// Categorías y % por asignatura (con escala y nota para aprobar). Crear, modificar y eliminar.
import React, { useEffect, useState, useCallback } from "react";
import * as api from "../lib/api";
import { actualizarCategoria, crearCategoriaValidada, contarActividadesPorCategoria, guardarEscala } from "../lib/evaluacionApi";
import { CONFIG_DEFAULT } from "../lib/calificaciones";
import { useFiltroPlan, BarraFiltro, Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

export function VistaEvaluacionCategorias({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const f = useFiltroPlan({ grados, gradoActivo, periodoActivo, materiaActiva });
  const [cats, setCats] = useState([]), [cuenta, setCuenta] = useState({}), [config, setConfig] = useState(null), [esc, setEsc] = useState({});
  const [nuevo, setNuevo] = useState({ nombre: "", porcentaje: "" }), [edit, setEdit] = useState(null), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  const cursoRef = f.cursosDelNivel[0]?.id;

  const cargar = useCallback(async () => {
    if (!f.materiaId) return;
    try {
      const [c, cfg] = await Promise.all([api.fetchCategorias(f.materiaId), api.fetchNotasConfig(f.materiaId)]);
      setCats(c); setConfig(cfg); setEsc({ escala_min: cfg.escala_min ?? CONFIG_DEFAULT.escala_min, nota_minima: cfg.nota_minima ?? CONFIG_DEFAULT.nota_minima, nota_maxima: cfg.nota_maxima ?? CONFIG_DEFAULT.nota_maxima, cantidad_periodos: cfg.cantidad_periodos ?? CONFIG_DEFAULT.cantidad_periodos });
      setCuenta(cursoRef ? await contarActividadesPorCategoria(f.materiaId, cursoRef, f.periodo) : {});
    } catch (e) { setError(e.message || "No se pudo cargar."); }
  }, [f.materiaId, f.periodo, cursoRef]);
  useEffect(() => { cargar(); }, [cargar]);

  const suma = cats.reduce((a, c) => a + (Number(c.porcentaje) || 0), 0);
  const ok = async (fn, msg) => { setError(""); setAviso(""); setOcupado(true); try { await fn(); await cargar(); if (msg) setAviso(msg); } catch (e) { setError(e.message || "No se pudo completar."); } setOcupado(false); };
  const agregar = () => ok(async () => { await crearCategoriaValidada(f.materiaId, nuevo.nombre, nuevo.porcentaje); setNuevo({ nombre: "", porcentaje: "" }); }, "Categoría creada.");
  const guardarEdit = () => ok(async () => { await actualizarCategoria(edit.id, edit); setEdit(null); }, "Categoría actualizada.");
  const quitar = (c) => { if (!window.confirm(`¿Eliminar la categoría "${c.nombre}"? Las actividades que la usan quedarán sin categoría.`)) return; ok(() => api.eliminarCategoria(c.id), "Categoría eliminada."); };
  const guardarEsc = () => ok(() => guardarEscala(f.materiaId, config, esc), "Escala guardada.");

  return (
    <div>
      <BarraFiltro f={f} />
      <Aviso>{error || f.error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 min-w-0 rounded-2xl bg-white p-4" style={CAJA}>
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold" style={{ color: V.tinta }}>Categorías de {f.materiaNombre(f.materiaId) || "la asignatura"}</div>
            <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: suma === 100 ? V.menta : "#fdf1e0", color: suma === 100 ? V.verde : V.ambar }}>Suma: {suma}% {suma === 100 ? "✓" : "(debe ser 100%)"}</span>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs" style={{ color: V.suave }}><th className="py-1">Categoría</th><th>%</th><th title="Notas registradas en el período y grado seleccionados">Notas (P{f.periodo})</th><th /></tr></thead>
            <tbody>
              {cats.map((c) => edit?.id === c.id ? (
                <tr key={c.id}>
                  <td className="py-1 pr-2"><input className={SEL + " w-full"} value={edit.nombre} maxLength={80} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} /></td>
                  <td className="pr-2"><input className={SEL + " w-20"} type="number" min="0" max="100" value={edit.porcentaje} onChange={(e) => setEdit({ ...edit, porcentaje: e.target.value })} /></td>
                  <td /><td><div className="flex flex-wrap gap-1 justify-end"><button className={BTN} style={{ background: V.verde }} disabled={ocupado} onClick={guardarEdit}>Guardar</button><button className={BTN2} onClick={() => setEdit(null)}>Cancelar</button></div></td>
                </tr>
              ) : (
                <tr key={c.id} className="border-t" style={{ borderColor: V.borde }}>
                  <td className="py-2 font-semibold" style={{ color: V.tinta }}>{c.nombre}</td><td>{c.porcentaje}%</td><td>{cuenta[c.id] || 0}</td>
                  <td><div className="flex flex-wrap gap-1 justify-end"><button className={BTN2} onClick={() => setEdit({ id: c.id, nombre: c.nombre, porcentaje: c.porcentaje })}>✏️ Modificar</button><button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => quitar(c)}>🗑️ Eliminar</button></div></td>
                </tr>
              ))}
              {cats.length === 0 && <tr><td colSpan={4} className="py-4 text-xs" style={{ color: V.suave }}>Sin categorías todavía. Ejemplo: Saber 40%, Hacer 40%, Ser 20%.</td></tr>}
            </tbody>
          </table>
          </div>
          <div className="flex flex-wrap gap-2 items-end mt-3 pt-3 border-t" style={{ borderColor: V.borde }}>
            <label className="text-xs font-semibold" style={{ color: V.suave }}>Nueva categoría<br /><input className={SEL} value={nuevo.nombre} maxLength={80} placeholder="Ej. Saber" onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} /></label>
            <label className="text-xs font-semibold" style={{ color: V.suave }}>%<br /><input className={SEL + " w-20"} type="number" min="0" max="100" value={nuevo.porcentaje} onChange={(e) => setNuevo({ ...nuevo, porcentaje: e.target.value })} /></label>
            <button className={BTN} style={{ background: V.verde }} disabled={ocupado || !nuevo.nombre.trim() || nuevo.porcentaje === ""} onClick={agregar}>+ Agregar</button>
          </div>
          <p className="text-[11px] mt-2" style={{ color: V.suave }}>Las categorías aplican a toda la asignatura. Las actividades de cada una se crean en «Registro de notas».</p>
        </div>

        <div className="min-w-0 rounded-2xl bg-white p-4" style={CAJA}>
          <div className="font-bold mb-2" style={{ color: V.tinta }}>Escala y desempeño</div>
          {[["escala_min", "Nota mínima de la escala"], ["nota_minima", "Nota para aprobar"], ["nota_maxima", "Nota máxima"], ["cantidad_periodos", "Número de períodos (1-6)"]].map(([k, t]) => (
            <label key={k} className="block text-xs font-semibold mb-2" style={{ color: V.suave }}>{t}<br />
              <input className={SEL + " w-full"} type="number" step={k === "cantidad_periodos" ? 1 : 0.1} value={esc[k] ?? ""} onChange={(e) => setEsc({ ...esc, [k]: e.target.value })} /></label>
          ))}
          <button className={BTN + " w-full"} style={{ background: V.verde }} disabled={ocupado || !config} onClick={guardarEsc}>Guardar escala</button>
          <p className="text-[11px] mt-2 leading-snug" style={{ color: V.suave }}>Desempeño (Decreto 1290): Bajo por debajo de la nota para aprobar; Básico, Alto y Superior se reparten proporcionalmente hasta la nota máxima.</p>
        </div>
      </div>
    </div>
  );
}
