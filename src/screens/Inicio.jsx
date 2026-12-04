import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { esGrupoMixto } from "../lib/gruposMixtos";
import { fetchSemaforoSeguimientos } from "../lib/compromisosApi";
import { fetchConfigAnio } from "../lib/configAnio";
import * as pa from "../lib/planAcademicoApi";
import { fetchAlertasAsistencia, rangoDe } from "../lib/asistenciaAlertas";
import { FotoLightbox } from "./Estudiantes";
import { TextoEnriquecido, textoPlano } from "../components/RichText";

const DIAS_NOMBRE = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const TIPO_EVENTO_COLOR = { institucional: "#236858", academico: "#17483d", convivencial: "#1d2925", festivo: "#F59E0B", otro: "#64748B" };

export function ContenidoLightbox({ html, onClose }) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: "rgba(0,0,0,0.75)" }} onClick={onClose}>
      <div style={{ maxWidth: "min(85vw, 500px)", maxHeight: "85vh", overflow: "auto" }} className="bg-white rounded-2xl shadow-2xl p-2" onClick={(e) => e.stopPropagation()} dangerouslySetInnerHTML={{ __html: html }} />
      <button onClick={onClose} className="absolute top-4 right-4 text-white text-2xl">✕</button>
    </div>,
    document.body
  );
}

const MESES_NOMBRE = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const DIAS_CORTOS = ["D", "L", "M", "M", "J", "V", "S"];

export function CalendarioPlaneaciones({ onAbrirBitacora }) {
  const [horario, setHorario] = useState(null);
  const [mesVisto, setMesVisto] = useState(() => { const h = new Date(); return { anio: h.getFullYear(), mes: h.getMonth() }; });
  const [selectorDia, setSelectorDia] = useState(null); // { fecha, clases: [...] }

  const [finAnio, setFinAnio] = useState("");
  useEffect(() => { api.fetchHorarioDelDocente().then(setHorario); }, []);
  useEffect(() => { api.fetchAnioEscolar().then((a) => setFinAnio(a?.fecha_fin || "")); }, []);
  const aISO = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  const fueraDeAnio = (f) => !!finAnio && aISO(f) > finAnio; // después del fin del año escolar no hay clases

  const diasConClase = new Set((horario || []).map((h) => h.dia_semana));

  const hoy = new Date();
  const primerDiaMes = new Date(mesVisto.anio, mesVisto.mes, 1);
  const diasEnMes = new Date(mesVisto.anio, mesVisto.mes + 1, 0).getDate();
  const offsetInicio = primerDiaMes.getDay(); // 0=domingo

  const celdas = [];
  for (let i = 0; i < offsetInicio; i++) celdas.push(null);
  for (let d = 1; d <= diasEnMes; d++) celdas.push(d);

  const cambiarMes = (delta) => {
    setMesVisto((prev) => {
      const nuevaFecha = new Date(prev.anio, prev.mes + delta, 1);
      return { anio: nuevaFecha.getFullYear(), mes: nuevaFecha.getMonth() };
    });
  };

  const clickDia = (d) => {
    const fechaCelda = new Date(mesVisto.anio, mesVisto.mes, d);
    if (fueraDeAnio(fechaCelda)) return;
    const clasesDelDia = (horario || []).filter((h) => h.dia_semana === fechaCelda.getDay());
    if (clasesDelDia.length === 0) return;
    const fechaISO = `${fechaCelda.getFullYear()}-${String(fechaCelda.getMonth() + 1).padStart(2, "0")}-${String(fechaCelda.getDate()).padStart(2, "0")}`;
    if (clasesDelDia.length === 1) {
      const h = clasesDelDia[0];
      onAbrirBitacora({ gradoId: h.grado_id, materiaId: h.materia_id || null, materiaNombre: h.materias?.nombre, fecha: fechaISO });
    } else {
      setSelectorDia({ fecha: fechaISO, clases: clasesDelDia });
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 h-full relative">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => cambiarMes(-1)} className="text-slate-400 hover:text-violet-600 px-1">‹</button>
        <div className="text-sm font-bold text-slate-800">{MESES_NOMBRE[mesVisto.mes]} {mesVisto.anio}</div>
        <button onClick={() => cambiarMes(1)} disabled={!!finAnio && aISO(new Date(mesVisto.anio, mesVisto.mes + 1, 0)) >= finAnio} className="text-slate-400 hover:text-violet-600 px-1 disabled:opacity-30 disabled:cursor-not-allowed">›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {DIAS_CORTOS.map((d, i) => <div key={i} className="text-[9px] font-bold text-slate-400">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {celdas.map((d, i) => {
          if (d === null) return <div key={i} />;
          const fechaCelda = new Date(mesVisto.anio, mesVisto.mes, d);
          const esHoy = fechaCelda.toDateString() === hoy.toDateString();
          const tieneClase = diasConClase.has(fechaCelda.getDay()) && !fueraDeAnio(fechaCelda);
          return (
            <button key={i} onClick={() => clickDia(d)} disabled={!tieneClase} className="flex flex-col items-center py-1 rounded-lg hover:bg-violet-50 disabled:hover:bg-transparent">
              <div className={`w-6 h-6 flex items-center justify-center rounded-full text-[11px] ${esHoy ? "bg-violet-500 text-white font-bold" : "text-slate-600"}`}>{d}</div>
              {tieneClase && <div className={`w-1 h-1 rounded-full mt-0.5 ${esHoy ? "bg-violet-500" : "bg-violet-300"}`} />}
            </button>
          );
        })}
      </div>
      <div className="text-[10px] text-slate-400 mt-2 flex items-center gap-1">
        <div className="w-1.5 h-1.5 rounded-full bg-violet-300" /> Día con clase planeada — tocá un día para su bitácora{finAnio ? ` · año escolar hasta el ${fechaLarga(finAnio)}` : ""}
      </div>

      {selectorDia && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={() => setSelectorDia(null)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-4 w-full max-w-xs shadow-xl">
            <div className="flex justify-between items-center mb-3">
              <h4 className="text-sm font-bold text-slate-800">¿Qué clase?</h4>
              <button onClick={() => setSelectorDia(null)} className="text-slate-400">✕</button>
            </div>
            <div className="space-y-1.5">
              {selectorDia.clases.map((h) => (
                <button key={h.id} onClick={() => { onAbrirBitacora({ gradoId: h.grado_id, materiaId: h.materia_id || null, materiaNombre: h.materias?.nombre, fecha: selectorDia.fecha }); setSelectorDia(null); }}
                  className="w-full text-left text-xs bg-slate-50 hover:bg-violet-50 rounded-lg px-3 py-2">
                  <span className="font-semibold text-slate-700">{h.materias?.nombre || "Sin materia"}</span>
                  <span className="text-slate-400"> · Grado {h.grado_id}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Tarjeta de una entrada de bitácora (una clase ya registrada).
function TarjetaBitacora({ entrada, onEditar, onEliminar }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <div className="text-xs font-bold text-violet-600">{new Date(entrada.fecha + "T00:00:00").toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" })}</div>
        <div className="flex gap-1 shrink-0">
          <button onClick={() => onEditar(entrada)} className="text-xs text-slate-300 hover:text-violet-600">✏️</button>
          <button onClick={() => onEliminar(entrada)} className="text-xs text-slate-300 hover:text-rose-500">🗑</button>
        </div>
      </div>
      {entrada.tema && <div className="text-sm font-bold text-slate-800 mb-1">📖 {entrada.tema}</div>}
      {entrada.actividades_realizadas && <p className="text-xs text-slate-600 mb-1 whitespace-pre-line">{entrada.actividades_realizadas}</p>}
      {entrada.observaciones && <p className="text-xs text-slate-400 italic whitespace-pre-line">{entrada.observaciones}</p>}
    </div>
  );
}

// Modal principal de la bitácora — lista las entradas anteriores como
// tarjetas, y permite agregar una nueva para la fecha indicada.
export function BitacoraClaseModal({ gradoId, materiaId, materiaNombre, fechaInicial, onCerrar }) {
  const [entradas, setEntradas] = useState(null);
  const [formAbierto, setFormAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [fecha, setFecha] = useState(fechaInicial);
  const [tema, setTema] = useState("");
  const [actividades, setActividades] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cargar = () => api.fetchBitacorasDeClase(gradoId, materiaId).then(setEntradas);
  useEffect(() => { cargar(); }, [gradoId, materiaId]);

  const abrirNueva = () => {
    setEditando(null); setFecha(fechaInicial); setTema(""); setActividades(""); setObservaciones("");
    setFormAbierto(true);
  };
  const abrirEditar = (e) => {
    setEditando(e); setFecha(e.fecha); setTema(e.tema || ""); setActividades(e.actividades_realizadas || ""); setObservaciones(e.observaciones || "");
    setFormAbierto(true);
  };

  const guardar = async () => {
    if (!tema.trim() && !actividades.trim()) { alert("Contá al menos el tema o qué se hizo en la clase."); return; }
    setGuardando(true);
    try {
      const campos = { grado_id: gradoId, materia_id: materiaId || null, fecha, tema: tema.trim() || null, actividades_realizadas: actividades.trim() || null, observaciones: observaciones.trim() || null };
      if (editando) await api.editarBitacoraClase(editando.id, campos);
      else await api.crearBitacoraClase(campos);
      setFormAbierto(false);
      cargar();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  const eliminar = async (e) => {
    if (!confirm("¿Eliminar esta entrada de la bitácora?")) return;
    await api.eliminarBitacoraClase(e.id);
    cargar();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="bg-slate-50 rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-bold text-slate-800">📔 Bitácora de clase</h3>
          <button onClick={onCerrar} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-400 mb-4">Grado {gradoId}{materiaNombre ? ` · ${materiaNombre}` : ""}</p>

        {formAbierto ? (
          <div className="bg-white rounded-2xl border border-violet-200 p-4 mb-4">
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Fecha</label>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Tema visto</label>
            <input value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Ej: Ecuaciones de primer grado"
              className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Qué se hizo</label>
            <textarea value={actividades} onChange={(e) => setActividades(e.target.value)} rows={3} placeholder="Actividades realizadas en la clase"
              className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none resize-none" />
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Observaciones (opcional)</label>
            <textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} rows={2} placeholder="Cómo salió, qué faltó, para retomar la próxima"
              className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none resize-none" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setFormAbierto(false)} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
              <button disabled={guardando} onClick={guardar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
                {guardando ? "Guardando…" : editando ? "Guardar cambios" : "Agregar entrada"}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={abrirNueva} className="w-full text-sm font-semibold py-2.5 rounded-2xl border-2 border-dashed border-violet-200 text-violet-500 mb-4 hover:bg-violet-50">
            + Agregar lo que se hizo hoy
          </button>
        )}

        {entradas === null ? (
          <p className="text-xs text-slate-400">Cargando…</p>
        ) : entradas.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-4">Todavía no hay entradas en esta bitácora.</p>
        ) : (
          <div className="space-y-2">
            {entradas.map((e) => <TarjetaBitacora key={e.id} entrada={e} onEditar={abrirEditar} onEliminar={eliminar} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function ValorSemanaCard() {
  const [valor, setValor] = useState(null);
  const [editando, setEditando] = useState(false);
  const [ampliado, setAmpliado] = useState(false);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [imagenUrl, setImagenUrl] = useState(null);
  const [htmlContenido, setHtmlContenido] = useState("");
  const [modo, setModo] = useState("archivo"); // "archivo" | "html"
  const [guardando, setGuardando] = useState(false);

  const cargar = () => api.fetchValorSemanal().then((v) => {
    setValor(v); setNombre(v.nombre || ""); setDescripcion(v.descripcion || "");
    setImagenUrl(v.imagen_url || null); setHtmlContenido(v.html_contenido || "");
    setModo(v.html_contenido ? "html" : "archivo");
  });
  useEffect(() => { cargar(); }, []);

  const subirImagen = (file) => {
    if (file.size > 500 * 1024) { alert("La imagen es muy grande. Usa una de menos de 500 KB, o mejor usá la opción de código HTML para imágenes más grandes."); return; }
    const reader = new FileReader();
    reader.onload = (e) => setImagenUrl(e.target.result);
    reader.readAsDataURL(file);
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      await api.guardarValorSemanal({
        nombre: nombre.trim() || null, descripcion: descripcion.trim() || null,
        imagen_url: modo === "archivo" ? imagenUrl : null,
        html_contenido: modo === "html" ? htmlContenido.trim() || null : null,
      });
      setEditando(false);
      cargar();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  if (!valor) return null;

  if (editando) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-4">
        <div className="font-bold text-slate-800 mb-3">🌟 Valor de la semana</div>

        <div className="flex gap-1 rounded-full bg-violet-50 p-1 w-fit mb-3">
          <button onClick={() => setModo("archivo")} className={`text-xs px-3 py-1.5 rounded-full ${modo === "archivo" ? "bg-violet-500 text-white" : "text-slate-600"}`}>🖼️ Subir archivo</button>
          <button onClick={() => setModo("html")} className={`text-xs px-3 py-1.5 rounded-full ${modo === "html" ? "bg-violet-500 text-white" : "text-slate-600"}`}>🔤 Código HTML</button>
        </div>

        {modo === "archivo" ? (
          <div className="flex items-center gap-3 mb-3">
            <input type="file" accept="image/*" onChange={(e) => { if (e.target.files[0]) subirImagen(e.target.files[0]); }} className="text-xs flex-1" />
            {imagenUrl && <button onClick={() => setImagenUrl(null)} className="text-xs text-rose-500">Quitar</button>}
          </div>
        ) : (
          <div className="mb-3">
            <label className="text-xs text-slate-500 block mb-1">Pegá el código HTML de la imagen (ej: {"<img src=\"https://...\">"})</label>
            <textarea value={htmlContenido} onChange={(e) => setHtmlContenido(e.target.value)} rows={3} placeholder='<img src="https://ejemplo.com/imagen.jpg">'
              className="w-full text-xs font-mono rounded-lg px-3 py-2 border border-slate-200 outline-none" />
            <p className="text-[11px] text-slate-400 mt-1">Sin límite de tamaño — la imagen se muestra en su proporción real, sin recortarse.</p>
          </div>
        )}

        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del valor (ej: Respeto)"
          className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} placeholder="Descripción (opcional)"
          className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />
        <div className="flex justify-end gap-2">
          <button onClick={() => setEditando(false)} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
          <button disabled={guardando} onClick={guardar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col items-center text-center gap-2 h-full">
      <div className="w-full flex justify-between items-start">
        <div className="text-[10px] font-bold text-violet-500 uppercase tracking-wide">Valor de la semana</div>
        <button onClick={() => setEditando(true)} className="text-xs text-slate-400 hover:text-violet-600 shrink-0">✏️</button>
      </div>
      {valor.html_contenido ? (
        <div className="rounded-xl overflow-hidden cursor-pointer" style={{ maxWidth: 120 }} onClick={() => setAmpliado(true)} dangerouslySetInnerHTML={{ __html: valor.html_contenido }} />
      ) : (
        <div className="rounded-xl overflow-hidden shrink-0" style={{ width: 64, height: 64, background: "#e8f1ed" }}>
          {valor.imagen_url ? (
            <img src={valor.imagen_url} alt={valor.nombre || "Valor de la semana"} onClick={() => setAmpliado(true)} className="w-full h-full object-contain cursor-pointer" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-3xl">🌟</div>
          )}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-base font-bold text-slate-800 truncate">{valor.nombre || "Sin definir todavía"}</div>
        {valor.descripcion && <div className="text-xs text-slate-500 mt-0.5">{valor.descripcion}</div>}
      </div>
      {ampliado && valor.html_contenido && <ContenidoLightbox html={valor.html_contenido} onClose={() => setAmpliado(false)} />}
      {ampliado && !valor.html_contenido && valor.imagen_url && <FotoLightbox url={valor.imagen_url} nombre={valor.nombre || "Valor de la semana"} onClose={() => setAmpliado(false)} />}
    </div>
  );
}

function CalificarEntradaCodiceForm({ entrada, onCancelar, onCalificado }) {
  const [nota, setNota] = useState(entrada.nota ?? "");
  const [categoriaId, setCategoriaId] = useState(entrada.categoria_id || "");
  const [periodo, setPeriodo] = useState("1");
  const [categorias, setCategorias] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (entrada.materia_id) {
      api.fetchCategorias(entrada.materia_id).then(setCategorias);
      api.fetchNotasConfig(entrada.materia_id).then((c) => setPeriodo(c.periodo_actual || "1"));
    }
  }, [entrada.materia_id]);

  const guardar = async () => {
    const valor = parseFloat(String(nota).replace(",", "."));
    if (isNaN(valor)) { alert("Escribí una nota válida."); return; }
    setGuardando(true);
    try {
      await api.calificarEntradaCodice(entrada, entrada.estudiante_id, entrada.grado_id, valor, categoriaId || null, entrada.materia_id ? periodo : null);
      onCalificado();
    } catch (e) {
      alert("Error al calificar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="bg-violet-50 rounded-lg p-2 mt-2 flex items-center gap-1.5 flex-wrap">
      <input type="text" inputMode="decimal" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota"
        className="w-16 text-xs text-center rounded px-2 py-1 border border-slate-200 outline-none" />
      {entrada.materia_id && categorias.length > 0 && (
        <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)} className="text-xs rounded px-2 py-1 border border-slate-200 outline-none">
          <option value="">Sin enviar a Calificaciones</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre} (P{periodo})</option>)}
        </select>
      )}
      <button disabled={guardando} onClick={guardar} className="text-xs px-2.5 py-1 rounded bg-violet-500 text-white">{guardando ? "…" : "Guardar"}</button>
      <button onClick={onCancelar} className="text-xs text-slate-400">Cancelar</button>
    </div>
  );
}

function EntradaCodicePendiente({ entrada, onCambio }) {
  const [calificando, setCalificando] = useState(false);

  const marcarRevisada = async () => { await api.marcarCodiceRevisado(entrada.id); onCambio(); };
  const eliminar = async () => {
    if (!confirm(`¿Eliminar la reflexión de ${entrada.estudiante_nombre}? Se borra para siempre (también para el estudiante y su nota, si la tenía).`)) return;
    try {
      const n = await api.eliminarCodiceEntradasLote([entrada.id]);
      if (n === 0) alert("No se pudo eliminar (sin permiso). Revisa la política de borrado en Supabase.");
      onCambio();
    } catch (e) { alert("No se pudo eliminar: " + (e.message || e)); }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-3">
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <div className="text-xs text-slate-400">{entrada.fecha}{entrada.materia_nombre ? ` · ${entrada.materia_nombre}` : ""}</div>
          <div className="text-sm font-bold text-slate-800">{entrada.estudiante_nombre} <span className="text-xs font-normal text-slate-400">· Grado {entrada.grado_id}</span></div>
          {entrada.titulo && <div className="text-xs font-semibold text-slate-600 mt-1">{entrada.titulo}</div>}
          <TextoEnriquecido html={entrada.contenido} className="text-sm text-slate-600 mt-1.5" />
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <button onClick={marcarRevisada} className="text-[10px] text-slate-400 hover:text-emerald-600">✔ Marcar visto</button>
          <button onClick={eliminar} className="text-[10px] text-slate-400 hover:text-rose-600">🗑 Eliminar</button>
        </div>
      </div>
      {calificando ? (
        <CalificarEntradaCodiceForm entrada={entrada} onCancelar={() => setCalificando(false)} onCalificado={() => { setCalificando(false); onCambio(); }} />
      ) : (
        <button onClick={() => setCalificando(true)} className="text-[11px] text-violet-500 mt-2">
          {entrada.nota !== null ? `Nota: ${entrada.nota} — editar` : "+ Poner nota"}
        </button>
      )}
    </div>
  );
}

// Página completa (independiente) para revisar las reflexiones del Códice.
export function VistaReflexiones() {
  const [entradas, setEntradas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [curso, setCurso] = useState("todos");
  const [busqueda, setBusqueda] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [marcando, setMarcando] = useState(false);

  const cargar = () => { setCargando(true); api.fetchEntradasCodiceSinRevisar().then((d) => { setEntradas(d); setCargando(false); }).catch((e) => { setError(e.message || String(e)); setCargando(false); }); };
  useEffect(() => { cargar(); }, []);

  const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const cursos = [...new Set(entradas.map((e) => e.grado_id).filter(Boolean))].sort();
  const q = norm(busqueda.trim());
  const visibles = entradas.filter((e) => (curso === "todos" || String(e.grado_id) === String(curso)) &&
    (!q || norm(e.estudiante_nombre).includes(q) || norm(e.titulo).includes(q) || norm(textoPlano(e.contenido)).includes(q) || norm(e.materia_nombre).includes(q)));
  const porCurso = {};
  visibles.forEach((e) => { (porCurso[e.grado_id || "—"] = porCurso[e.grado_id || "—"] || []).push(e); });

  const marcarTodas = async () => {
    if (!visibles.length) return;
    if (!confirm(`¿Marcar ${visibles.length} reflexión(es) como leídas? Podrás volver a ponerles nota desde la Planilla, pero dejarán de aparecer aquí.`)) return;
    setError(""); setMsg(""); setMarcando(true);
    try {
      const n = await api.marcarCodiceRevisadoLote(visibles.map((e) => e.id));
      setMsg(`✔ ${n} reflexión(es) marcadas como leídas.`);
      cargar();
    } catch (e) { setError("No se pudieron marcar: " + (e.message || e)); }
    setMarcando(false);
  };

  const eliminarTodas = async () => {
    if (!visibles.length) return;
    const t = prompt(`Vas a ELIMINAR PARA SIEMPRE ${visibles.length} reflexión(es)${curso !== "todos" ? ` del curso ${curso}` : ""}. También desaparecen para los estudiantes y se pierden las notas que tuvieran.\n\nEscribe ELIMINAR para confirmar:`);
    if (t === null) return;
    if (t.trim().toUpperCase() !== "ELIMINAR") { setError("Eliminación cancelada: no escribiste ELIMINAR."); return; }
    setError(""); setMsg(""); setMarcando(true);
    try {
      const n = await api.eliminarCodiceEntradasLote(visibles.map((e) => e.id));
      if (n < visibles.length) setError(`Solo se eliminaron ${n} de ${visibles.length}. Falta permiso de borrado (RLS) para el resto: ejecuta el SQL 156.`);
      else setMsg(`🗑 ${n} reflexión(es) eliminadas.`);
      cargar();
    } catch (e) { setError("No se pudieron eliminar: " + (e.message || e)); }
    setMarcando(false);
  };

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg,#FDECEC,#fff)", border: "1px solid #F5C6C8" }}>
          <div className="text-3xl font-extrabold" style={{ color: "#C92A2F" }}>{entradas.length}</div>
          <div className="text-xs font-bold text-slate-500">Reflexiones sin revisar</div>
        </div>
        <div className="rounded-2xl p-4" style={{ background: "linear-gradient(135deg,#e8f1ed,#fff)", border: "1px solid #dce5e0" }}>
          <div className="text-3xl font-extrabold" style={{ color: "#17483d" }}>{cursos.length}</div>
          <div className="text-xs font-bold text-slate-500">Cursos con pendientes</div>
        </div>
        <div className="rounded-2xl p-4 flex flex-col gap-2 justify-center" style={{ background: "linear-gradient(135deg,#E7F7EC,#fff)", border: "1px solid #BFE5CD" }}>
          <button onClick={eliminarTodas} disabled={!visibles.length || marcando}
            className="w-full text-xs font-extrabold px-4 py-2 rounded-xl text-rose-700 bg-white border border-rose-300 disabled:opacity-40 order-2">
            🗑 Eliminar {curso === "todos" ? "todas" : `las del curso ${curso}`} ({visibles.length})
          </button>
          <button onClick={marcarTodas} disabled={!visibles.length || marcando}
            className="w-full text-sm font-extrabold px-4 py-3 rounded-xl text-white disabled:opacity-40" style={{ background: "#1B9A59" }}>
            {marcando ? "Marcando…" : `✔ Marcar todas como leídas (${visibles.length})`}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex items-center gap-2 bg-white rounded-xl px-3 py-2 flex-1 min-w-[220px]" style={{ border: "1px solid #dce5e0" }}>
          <span className="text-slate-400">🔍</span>
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por estudiante, título o texto…" className="flex-1 text-sm outline-none bg-transparent" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["todos", ...cursos].map((c) => (
            <button key={c} onClick={() => setCurso(c)} className={`text-xs font-bold px-3 py-1.5 rounded-full border ${String(curso) === String(c) ? "text-white border-transparent" : "bg-white text-slate-600 border-slate-200"}`}
              style={String(curso) === String(c) ? { background: "#236858" } : undefined}>{c === "todos" ? "Todos los cursos" : `Curso ${c}`}</button>
          ))}
        </div>
      </div>

      {msg && <div className="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3 py-2 mb-3">{msg}</div>}
      {error && <div className="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2 mb-3">{error}</div>}

      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : visibles.length === 0 ? (
        <div className="text-sm text-slate-500 bg-slate-50 rounded-2xl p-8 text-center">{entradas.length === 0 ? "No hay reflexiones pendientes. 🎉" : "Ninguna reflexión coincide con el filtro."}</div>
      ) : (
        <div className="space-y-5">
          {Object.keys(porCurso).sort().map((g) => (
            <div key={g}>
              <div className="text-sm font-extrabold italic mb-2" style={{ color: "#1d2925" }}>Curso {g} <span className="text-xs not-italic font-bold text-slate-400">· {porCurso[g].length}</span></div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {porCurso[g].map((e) => <EntradaCodicePendiente key={e.id} entrada={e} onCambio={cargar} />)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Acciones prioritarias: Urgente / En proceso / Completado ----------
function PanelAccionesPrioritarias({ items }) {
  const urgentes = items.filter((i) => i.col === "urgente" && i.n > 0);
  const proceso = items.filter((i) => i.col === "proceso" && i.n > 0);
  const total = urgentes.reduce((t, i) => t + i.n, 0) + proceso.filter((i) => i.label !== "Clases de hoy").reduce((t, i) => t + i.n, 0);
  const caja = { border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
  // Sin pendientes: una franja pequeña, no tres cajas vacías.
  if (urgentes.length === 0 && proceso.length === 0) {
    return (
      <div className="mb-5 flex items-center gap-3 rounded-2xl bg-white px-4 py-3" style={caja}>
        <span className="w-8 h-8 rounded-full grid place-items-center text-white text-lg shrink-0" style={{ background: "#236858" }}>✓</span>
        <div className="min-w-0">
          <div className="text-sm font-bold" style={{ color: "#1d2925" }}>Estás al día: no tienes acciones prioritarias</div>
          <div className="text-xs" style={{ color: "#6d7b75" }}>Cuando haya entregas, clases o pendientes por atender, aparecerán aquí.</div>
        </div>
      </div>
    );
  }
  const Columna = ({ titulo, color, filas }) => (
    <div className="rounded-2xl bg-white overflow-hidden" style={{ ...caja, borderTop: `4px solid ${color}` }}>
      <div className="px-4 pt-3 pb-1 text-xs font-bold uppercase tracking-wide" style={{ color }}>{titulo}</div>
      <div className="p-3 space-y-2">
        {filas.map((it) => (
          <button key={it.label} onClick={it.onClick} className="w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:shadow-sm transition-all" style={{ border: "1px solid #e1e8e4", background: "#fff" }}>
            <span className="text-xl shrink-0">{it.icono}</span>
            <span className="flex-1 min-w-0 text-sm font-semibold leading-tight" style={{ color: "#1d2925" }}>{it.label}</span>
            <span className="min-w-[24px] h-6 px-1.5 rounded-full text-[12px] font-bold text-white grid place-items-center" style={{ background: color }}>{it.n}</span>
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="mb-5">
      <h2 className="text-[15px] font-bold mb-2" style={{ color: "#1d2925" }}>⭐ Tienes {total} {total === 1 ? "acción prioritaria" : "acciones prioritarias"}</h2>
      <div className={`grid grid-cols-1 gap-3 ${urgentes.length && proceso.length ? "lg:grid-cols-2" : ""}`}>
        {urgentes.length > 0 && <Columna titulo="Urgente · requiere acción" color="#b42318" filas={urgentes} />}
        {proceso.length > 0 && <Columna titulo="En proceso · seguimiento" color="#b7791f" filas={proceso} />}
      </div>
    </div>
  );
}

const MESES_LARGOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
// "2026-11-25" → "25 de noviembre de 2026"
export function fechaLarga(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m ? `${parseInt(m[3], 10)} de ${MESES_LARGOS[parseInt(m[2], 10) - 1]} de ${m[1]}` : String(iso || "");
}

export function VistaInicio({ onIrA, soloEncabezado, accionSuperior, contenidoMedio, rolEtiqueta = "Docente" }) {
  const [stats, setStats] = useState(null);
  const [cursos, setCursos] = useState([]);
  const [alertas, setAlertas] = useState({ total: 0, lista: [] });
  const [seg, setSeg] = useState({ vencidos: [], porVencer: [], programados: [] });
  const [segError, setSegError] = useState(false);
  const [inas, setInas] = useState({ rojos: [], amarillos: [], limite: 25, etiqueta: "" });
  const [resumen, setResumen] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [nombreDocente, setNombreDocente] = useState("");
  const [pendientesHoy, setPendientesHoy] = useState({});
  const [pendPA, setPendPA] = useState(null); // clases programadas por dictar (planeación nueva)
  useEffect(() => { pa.contarPendientes().then(setPendPA).catch(() => {}); }, []);
  const [marcandoId, setMarcandoId] = useState(null);
  const [observacionAbiertaId, setObservacionAbiertaId] = useState(null);
  const [bitacoraAbierta, setBitacoraAbierta] = useState(null); // { gradoId, materiaId, materiaNombre, fecha }
  const [observacionTemp, setObservacionTemp] = useState("");

  useEffect(() => {
    // Conteo por curso con consultas exactas (no se corta si hay más de 1000 estudiantes).
    api.fetchGrados().then(async (gs0) => {
      const gs = gs0.filter((g) => !esGrupoMixto(g.id));
      const pares = await Promise.all(gs.map((g) => supabase.from("estudiantes").select("id", { count: "exact", head: true }).eq("grado_id", g.id).eq("activo", true).then(({ count }) => ({ ...g, cantidadEstudiantes: count || 0 }))));
      setCursos(pares);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    // Alertas: estudiantes activos con vida baja en el juego (≤ 30), los más bajos primero.
    supabase.from("progreso").select("vida, estudiantes!inner(id, nombre, grado_id, activo)", { count: "exact" })
      .lte("vida", 30).eq("estudiantes.activo", true).order("vida", { ascending: true }).limit(6)
      .then(({ data, count }) => setAlertas({ total: count || (data || []).length, lista: (data || []).filter((r) => r.estudiantes && !esGrupoMixto(r.estudiantes.grado_id)) }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    // Inasistencia: periodo actual, todas mis materias. Si falta el SQL 169, simplemente no se muestra.
    Promise.all([fetchConfigAnio(), api.fetchMisMaterias()]).then(async ([cfg, mats]) => {
      const r = rangoDe(cfg, "");
      const filas = await fetchAlertasAsistencia({ materiaIds: mats.map((m) => m.id), config: cfg, desde: r.desde, hasta: r.hasta });
      const porEst = {}; filas.forEach((f) => { const p = porEst[f.estudiante_id]; if (!p || (f.alerta.nivel === "rojo" && p.alerta.nivel !== "rojo") || (f.alerta.nivel === p.alerta.nivel && f.alerta.pctFallas > p.alerta.pctFallas)) porEst[f.estudiante_id] = f; });
      const unicos = Object.values(porEst);
      setInas({ rojos: unicos.filter((f) => f.alerta.nivel === "rojo"), amarillos: unicos.filter((f) => f.alerta.nivel === "amarillo"), limite: cfg.limite_fallas_pct, etiqueta: r.etiqueta });
    }).catch(() => {});
  }, []);

  useEffect(() => { fetchSemaforoSeguimientos().then(setSeg).catch(() => setSegError(true)); }, []);

  useEffect(() => {
    Promise.all([api.fetchStatsDocente(), api.fetchResumenDocente(), api.fetchMiPerfil(), api.fetchResumenEntregasPorRevisar().catch(() => null)]).then(([s, r0, perfil, rev]) => {
      // Los conteos de entregas salen de la misma fuente que la pantalla «Entregas por revisar», para que coincidan.
      const r = rev ? { ...r0, entregasPendientes: (rev.evaluaciones || []).reduce((a, e) => a + e.cantidad, 0), tareasSinCalificar: (rev.tareas || []).reduce((a, t) => a + t.cantidad, 0) } : r0;
      setStats(s); setResumen(r); setNombreDocente(perfil?.nombre || ""); setCargando(false);
      const pares = (r?.clasesHoy || []).filter((h) => h.materia_id && h.grado_id).map((h) => ({ materiaId: h.materia_id, gradoId: h.grado_id, horarioId: h.id }));
      if (pares.length > 0) pa.fetchPendientesHoy(pares).then(setPendientesHoy).catch(() => setPendientesHoy({}));
    });
  }, []);

  const marcarEstado = async (horarioId, gradoId, estado) => {
    const info = pendientesHoy[horarioId];
    if (!info) return;
    setMarcandoId(horarioId);
    try {
      await pa.marcarPuestaHoy(info.dictado.id, estado);
      pa.contarPendientes().then(setPendPA).catch(() => {});
      const pares = (resumen?.clasesHoy || []).filter((h) => h.materia_id && h.grado_id).map((h) => ({ materiaId: h.materia_id, gradoId: h.grado_id, horarioId: h.id }));
      const actualizado = await pa.fetchPendientesHoy(pares);
      setPendientesHoy(actualizado);
    } catch (e) {
      alert("Error al marcar: " + e.message);
    }
    setMarcandoId(null);
  };

  const guardarObservacionRapida = async (horarioId) => {
    const info = pendientesHoy[horarioId];
    if (!info?.dictado) { alert("Marcá primero un estado (Dictada/Alterada/Aplazada) antes de agregar la nota."); return; }
    await pa.actualizarPuesta(info.dictado.id, { observaciones: observacionTemp.trim() || null });
    setObservacionAbiertaId(null);
    const pares = (resumen?.clasesHoy || []).filter((h) => h.materia_id && h.grado_id).map((h) => ({ materiaId: h.materia_id, gradoId: h.grado_id, horarioId: h.id }));
    pa.fetchPendientesHoy(pares).then(setPendientesHoy).catch(() => {});
  };

  const hoy = new Date();
  const fechaLegible = hoy.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fechaHoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;

  if (cargando) return <div className="text-sm text-slate-400">Cargando…</div>;

  const { level, pctNivel } = (() => {
    const niveles = [0, 100, 300, 600, 1000];
    const idx = niveles.filter((n) => stats.xp >= n).length - 1;
    const actual = niveles[idx] ?? 0;
    const siguiente = niveles[idx + 1];
    const pct = siguiente ? Math.min(100, Math.round(((stats.xp - actual) / (siguiente - actual)) * 100)) : 100;
    return { level: stats.nivel, pctNivel: pct };
  })();

  const hora = hoy.getHours();
  const saludo = hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches";
  const totalEstudiantes = cursos.reduce((a, c) => a + (c.cantidadEstudiantes || 0), 0);
  const totalPorRevisar = (resumen.entregasPendientes || 0) + (resumen.tareasSinCalificar || 0) + (resumen.codiceSinRevisar || 0);

  // Pendientes reales del docente (los mismos datos que ya calcula la plataforma).
  const irSeguro = (k) => () => onIrA && onIrA(k);
  const accionesPrioritarias = [
    { col: "urgente", n: resumen.entregasPendientes || 0, label: "Entregas de evaluaciones por revisar", icono: "📝", onClick: irSeguro("evaluaciones") },
    { col: "urgente", n: resumen.tareasSinCalificar || 0, label: "Proyectos y Forja por calificar", icono: "📖", onClick: irSeguro("entregasrevisar") },
    { col: "urgente", n: resumen.codiceSinRevisar || 0, label: "Reflexiones del Códice sin revisar", icono: "🪞", onClick: irSeguro("reflexiones") },
    { col: "proceso", n: (pendPA ?? resumen.clasesPendientes ?? 0), label: "Clases planeadas por dictar", icono: "🗓️", onClick: irSeguro("planeaciones") },
    { col: "proceso", n: (resumen.clasesHoy || []).length, label: "Clases de hoy", icono: "🎓", onClick: irSeguro("asistencia") },
  ];

  return (
    <div>
      {/* Encabezado del panel (estilo Clarity) */}
      <div className="flex items-start justify-between gap-4 flex-wrap mb-5">
        <div className="min-w-0">
          <h1 className="text-[25px] font-bold tracking-tight" style={{ color: "#1d2925" }}>
            {saludo}{nombreDocente ? `, ${nombreDocente.split(" ")[0]}` : ""}
          </h1>
          <p className="text-sm" style={{ color: "#6d7b75" }}>
            {rolEtiqueta === "Administrador" ? "Panel de administración" : "Tu espacio de organización académica y pedagógica"} · {fechaLegible.charAt(0).toUpperCase() + fechaLegible.slice(1)}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          {accionSuperior}
          <button onClick={irSeguro("planeaciones")} className="text-sm font-semibold px-3.5 py-2 rounded-lg text-white" style={{ background: "#17483d" }}>＋ Nueva planeación</button>
        </div>
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { icono: "▤", label: "Cursos configurados", valor: cursos.length, nota: "Grados activos", onClick: irSeguro("grupo:cursos") },
          { icono: "♙", label: "Estudiantes registrados", valor: totalEstudiantes, nota: "En todos los cursos", onClick: irSeguro("estudiantes") },
          { icono: "✓", label: "Por revisar", valor: totalPorRevisar, nota: "Entregas, proyectos y reflexiones", onClick: irSeguro("entregasrevisar") },
          { icono: "▣", label: "Clases de hoy", valor: (resumen.clasesHoy || []).length, nota: `${(pendPA ?? resumen.clasesPendientes ?? 0)} planeadas por dictar`, onClick: irSeguro("planeaciones") },
        ].map((t) => (
          <button key={t.label} onClick={t.onClick} className="text-left bg-white rounded-2xl p-4 hover:shadow-md transition min-w-0" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
            <span className="float-right w-9 h-9 rounded-xl grid place-items-center text-lg" style={{ background: "#e8f1ed", color: "#17483d" }}>{t.icono}</span>
            <div className="text-xs" style={{ color: "#6d7b75" }}>{t.label}</div>
            <div className="text-[27px] font-bold tracking-tight mt-1.5 leading-none" style={{ color: "#1d2925" }}>{t.valor}</div>
            <div className="text-[11px] mt-1" style={{ color: "#6d7b75" }}>{t.nota}</div>
          </button>
        ))}
      </div>

      {/* Cierre del año escolar */}
      {resumen.anioTerminado && (
        <div className="rounded-2xl p-4 mb-5" style={{ background: "#edf5f0", border: "1px solid #d5e7dc" }}>
          <h2 className="text-[15px] font-bold" style={{ color: "#17483d" }}>🎓 Cierre del año escolar{resumen.finAnioEscolar ? ` · terminó el ${fechaLarga(resumen.finAnioEscolar)}` : ""}</h2>
          <p className="text-xs mb-3" style={{ color: "#315b49" }}>Lista para dejar todo en orden antes del año nuevo.</p>
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            {[["1. Notas finales", "calificaciones"], ["2. Recuperaciones", "recuperaciones"], ["3. Informes", "reportes"], ["4. Actas y evidencias", "portafolio"], ["5. Respaldo y reinicio", "administracion"]].map(([t, k]) => (
              <button key={k} onClick={irSeguro(k)} className="text-left text-sm font-semibold rounded-xl px-3 py-2.5 bg-white hover:shadow-sm" style={{ border: "1px solid #d5e7dc", color: "#1d2925" }}>{t} →</button>
            ))}
          </div>
        </div>
      )}

      {/* Alertas académicas */}
      {alertas.lista.length > 0 && (
        <div className="bg-white rounded-2xl p-4 mb-5" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[15px] font-bold" style={{ color: "#1d2925" }}>🚨 Alertas: {alertas.total} estudiante{alertas.total === 1 ? "" : "s"} con vida baja</h2>
            <button onClick={irSeguro("riesgo")} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border" style={{ borderColor: "#e1e8e4" }}>Ver estudiantes en riesgo</button>
          </div>
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {alertas.lista.map((r) => (
              <button key={r.estudiantes.id} onClick={irSeguro("seguimiento")} className="flex items-center gap-2 rounded-xl px-3 py-2 text-left hover:shadow-sm" style={{ border: "1px solid #e1e8e4" }}>
                <span className="text-sm font-semibold truncate flex-1" style={{ color: "#1d2925" }}>{r.estudiantes.nombre}</span>
                <span className="text-[11px]" style={{ color: "#6d7b75" }}>{r.estudiantes.grado_id}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: "#b42318" }}>❤ {r.vida}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Inasistencia: límite de fallas */}
      {(inas.rojos.length + inas.amarillos.length) > 0 && (
        <div className="bg-white rounded-2xl p-4 mb-5" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[15px] font-bold" style={{ color: "#1d2925" }}>🚨 Inasistencia · límite {inas.limite} % <span className="text-xs font-normal" style={{ color: "#6d7b75" }}>({inas.etiqueta})</span></h2>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b42318" }}>{inas.rojos.length} superan</span>
              <span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b7791f" }}>{inas.amarillos.length} cerca</span>
              <button onClick={irSeguro("alertasasistencia")} className="px-2.5 py-1 rounded-lg border font-semibold" style={{ borderColor: "#e1e8e4", color: "#1d2925" }}>Ver todos</button>
            </div>
          </div>
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {[...inas.rojos, ...inas.amarillos].slice(0, 6).map((f) => (
              <button key={f.estudiante_id} onClick={irSeguro("alertasasistencia")} className="text-left rounded-xl px-3 py-2 hover:shadow-sm" style={{ border: "1px solid #e1e8e4", borderLeft: `4px solid ${f.alerta.nivel === "rojo" ? "#b42318" : "#b7791f"}` }}>
                <div className="text-sm font-semibold truncate" style={{ color: "#1d2925" }}>{f.nombre} <span className="text-[11px] font-normal" style={{ color: "#6d7b75" }}>{f.grado_id}</span></div>
                <div className="text-[11px]" style={{ color: f.alerta.nivel === "rojo" ? "#b42318" : "#b7791f" }}>{f.alerta.pctFallas} % de fallas · {f.FI} injustificadas, {f.R} retardos</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Compromisos y seguimientos (semáforo) */}
      {(
        <div className="bg-white rounded-2xl p-4 mb-5" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[15px] font-bold" style={{ color: "#1d2925" }}>🤝 Compromisos y seguimientos</h2>
            <div className="flex gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b42318" }}>{seg.vencidos.length} vencidos</span>
              <span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#b7791f" }}>{seg.porVencer.length} esta semana</span>
              <span className="px-2.5 py-1 rounded-full text-white" style={{ background: "#236858" }}>{seg.programados.length} programados</span>
            </div>
          </div>
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {[...seg.vencidos, ...seg.porVencer].slice(0, 6).map((x) => (
              <button key={x.id} onClick={irSeguro("seguimiento")} className="text-left rounded-xl px-3 py-2 hover:shadow-sm" style={{ border: "1px solid #e1e8e4", borderLeft: `4px solid ${x.nivel === "vencido" ? "#b42318" : "#b7791f"}` }}>
                <div className="text-sm font-semibold truncate" style={{ color: "#1d2925" }}>{x.nombre} <span className="text-[11px] font-normal" style={{ color: "#6d7b75" }}>{x.grado_id}</span></div>
                <div className="text-[11px]" style={{ color: x.nivel === "vencido" ? "#b42318" : "#b7791f" }}>
                  {x.nivel === "vencido" ? `Venció hace ${-x.dias} día${x.dias === -1 ? "" : "s"}` : x.dias === 0 ? "Seguimiento hoy" : `En ${x.dias} día${x.dias === 1 ? "" : "s"}`} · {fechaLarga(x.fecha_seg)}
                </div>
                {x.tema && <div className="text-[11px] truncate" style={{ color: "#6d7b75" }}>{x.tema}</div>}
              </button>
            ))}
            {seg.vencidos.length + seg.porVencer.length === 0 && (
              <p className="text-xs sm:col-span-2 lg:col-span-3" style={{ color: segError ? "#b42318" : "#6d7b75" }}>
                {segError ? "No se pudieron leer los seguimientos."
                  : seg.programados.length ? "Nada vence esta semana. Los demás seguimientos están programados."
                  : "Aún no tienes seguimientos programados. Cuando registres una tutoría con «Próximo seguimiento», aparecerá aquí con su semáforo."}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mis cursos */}
      <div className="bg-white rounded-2xl p-4 mb-5" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-bold" style={{ color: "#1d2925" }}>Mis cursos</h2>
          <button onClick={irSeguro("estudiantes")} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border" style={{ borderColor: "#e1e8e4" }}>Ver todos</button>
        </div>
        {cursos.length === 0 ? <p className="text-xs" style={{ color: "#6d7b75" }}>Aún no hay cursos. Créalos en Estudiantes.</p> : (
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {cursos.slice(0, 12).map((c) => (
              <div key={c.id} className="rounded-xl p-3.5 bg-white" style={{ border: "1px solid #e1e8e4" }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold" style={{ color: "#1d2925" }}>{c.id}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "#e8f1ed", color: "#17483d" }}>{c.cantidadEstudiantes} est.</span>
                </div>
                <div className="flex justify-between items-center mt-3 pt-2 text-[11px]" style={{ borderTop: "1px solid #e1e8e4", color: "#6d7b75" }}>
                  <span>Grado {c.id}</span>
                  <button onClick={irSeguro("estudiantes:" + c.id)} className="font-semibold" style={{ color: "#236858" }}>Abrir curso →</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Acciones prioritarias */}
      <PanelAccionesPrioritarias items={accionesPrioritarias} />

      {contenidoMedio}

      {!soloEncabezado && (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        <ValorSemanaCard />

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
          <div className="font-bold text-slate-800 mb-3">Clases de hoy ({DIAS_NOMBRE[hoy.getDay()]})</div>
          {resumen.clasesHoy.length === 0 ? (
            <p className="text-xs text-slate-400">{resumen.anioTerminado ? `🎉 El año escolar terminó${resumen.finAnioEscolar ? ` el ${fechaLarga(resumen.finAnioEscolar)}` : ""}. Ya no se muestran clases.` : "No tenés clases registradas para hoy en tu Horario."}</p>
          ) : (
            <div className="space-y-1.5">
              {resumen.clasesHoy.map((h) => {
                const info = pendientesHoy[h.id];
                return (
                  <div key={h.id} className="bg-slate-50 rounded-lg px-2.5 py-1.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-700 min-w-0 break-words">{h.materias?.nombre || h.nombre_actividad || "—"}{h.grado_id ? ` · ${h.grado_id}` : ""}</span>
                      <span className="text-slate-400 shrink-0 whitespace-nowrap">{h.hora_inicio?.slice(0, 5)}–{h.hora_fin?.slice(0, 5)}</span>
                    </div>
                    {info && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-200">
                        <div className="text-[11px] text-violet-600 font-medium mb-1">📝 {info.clase.titulo}</div>
                        <div className="flex flex-wrap gap-1 items-center">
                          <button disabled={marcandoId === h.id} onClick={() => marcarEstado(h.id, h.grado_id, "dictada")}
                            className={`text-[10px] font-semibold px-2 py-1 rounded-full ${info.dictado?.estado === "dictada" ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-700"}`}>✔ Dictada</button>
                          <button disabled={marcandoId === h.id} onClick={() => marcarEstado(h.id, h.grado_id, "alterada")}
                            className={`text-[10px] font-semibold px-2 py-1 rounded-full ${info.dictado?.estado === "alterada" ? "bg-orange-500 text-white" : "bg-orange-50 text-orange-700"}`}>⚠ Cambió</button>
                          <button disabled={marcandoId === h.id} onClick={() => marcarEstado(h.id, h.grado_id, "aplazada")}
                            className={`text-[10px] font-semibold px-2 py-1 rounded-full ${info.dictado?.estado === "aplazada" ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-700"}`}>✕ Aplazada</button>
                          <button onClick={() => { setObservacionAbiertaId(observacionAbiertaId === h.id ? null : h.id); setObservacionTemp(info.dictado?.observacion || ""); }}
                            className="text-[10px] text-slate-400">{info.dictado?.observacion ? "📝 Ver nota" : "+ Nota"}</button>
                        </div>
                        {observacionAbiertaId === h.id && (
                          <div className="flex gap-1 mt-1">
                            <input value={observacionTemp} onChange={(e) => setObservacionTemp(e.target.value)} placeholder="¿Qué pasó realmente en esta clase?"
                              className="flex-1 text-[11px] rounded-lg px-2 py-1 border border-slate-200 outline-none" />
                            <button onClick={() => guardarObservacionRapida(h.id)} className="text-[10px] px-2 py-1 rounded-lg bg-violet-500 text-white">Guardar</button>
                          </div>
                        )}
                      </div>
                    )}
                    <button onClick={() => setBitacoraAbierta({ gradoId: h.grado_id, materiaId: h.materia_id || null, materiaNombre: h.materias?.nombre, fecha: fechaHoyISO })}
                      className="text-[10px] font-semibold text-violet-500 mt-1.5">📔 Bitácora de esta clase</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <CalendarioPlaneaciones onAbrirBitacora={setBitacoraAbierta} />
      </div>
      )}

      {bitacoraAbierta && (
        <BitacoraClaseModal gradoId={bitacoraAbierta.gradoId} materiaId={bitacoraAbierta.materiaId} materiaNombre={bitacoraAbierta.materiaNombre}
          fechaInicial={bitacoraAbierta.fecha} onCerrar={() => setBitacoraAbierta(null)} />
      )}
    </div>
  );
}
