import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import * as XLSX from "xlsx";
import * as api from "../lib/api";
import { useEstadoPersistente, leerPersistido } from "../lib/api";
import {
  CONFIG_DEFAULT, periodosDe, bandaDesempeno, notaAutomatica, notaFinalPonderada,
  calcularEstadisticas, GAM_CATEGORIAS_OPCIONES,
} from "../lib/calificaciones";
import { buscarEstudiantePorNombre, agruparPorNivel, nivelYCurso, initials } from "../lib/gamification";
import { ActasModal } from "./Actas";
import { InclusionBadge, FotoLightbox } from "./Estudiantes";
import { EditorTexto, TextoEnriquecido, textoPlano } from "../components/RichText";
import { calcularNotaRubrica, SelectorRubrica, NivelesEditor, RubricaGrid } from "../components/Rubrica";
import { guardarResultadoRubrica } from "../lib/rubricaApi";
import { vincularColumnas, desvincularColumna } from "../lib/vinculos";
import { GruposMixtosModal, BannerGrupo } from "./GruposMixtos";
import { esGrupoMixto, fetchGruposMixtos, fetchEstudiantesGrupo } from "../lib/gruposMixtos";
import { AsistenciaNotaModal, AsistenciaMatrizModal } from "./AsistenciaPlanilla";
import { BonoParticipacionModal } from "./BonoParticipacion";
import { aplicarBono } from "../lib/bono";

// Grupos mixtos: estudiantes agrupados por grado y, dentro de cada grado, por APELLIDOS (en mayúsculas).
const _sinTildes = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function _apellidosYNombres(e) {
  const nombre = String(e?.nombre || "").trim(), ap = String(e?.apellidos || "").trim();
  const M = (x) => x.toLocaleUpperCase("es");
  if (ap) {
    const apT = ap.split(/\s+/).map(_sinTildes), t = nombre.split(/\s+/).filter(Boolean), k = apT.length;
    let sinAp = t;
    if (t.length > k && t.slice(-k).map(_sinTildes).join(" ") === apT.join(" ")) sinAp = t.slice(0, -k);
    else if (t.length > k && t.slice(0, k).map(_sinTildes).join(" ") === apT.join(" ")) sinAp = t.slice(k);
    else { const r = t.filter((w) => !apT.includes(_sinTildes(w))); if (r.length && r.length < t.length) sinAp = r; }
    return `${M(ap)} ${sinAp.join(" ")}`.trim();
  }
  const p = nombre.split(/\s+/).filter(Boolean);
  if (p.length <= 1) return nombre;
  if (p.length === 2) return `${M(p[1])} ${p[0]}`;
  return `${M(p.slice(-2).join(" "))} ${p.slice(0, -2).join(" ")}`;
}
const _gradoClave = (g) => { const n = parseInt(String(g ?? ""), 10); return [Number.isNaN(n) ? 9999 : n, String(g ?? "")]; };
function ordenarGrupoMixto(lista) {
  return (lista || []).map((e) => ({ ...e, nombre: _apellidosYNombres(e) })).sort((a, b) => {
    const [na, sa] = _gradoClave(a.grado_id), [nb, sb] = _gradoClave(b.grado_id);
    return na - nb || sa.localeCompare(sb, "es", { numeric: true }) || String(a.nombre).localeCompare(String(b.nombre), "es", { sensitivity: "base" });
  });
}
import { BookOpen, Edit, Archive, GraduationCap, Calendar, FileText, Award, BarChart, Settings, Users, TrendingDown, Plus } from "lucide-react";

// Tarjeta compacta para elegir entre varias opciones (materia, curso,
// periodo, pestaña) — mismo estilo en toda la app.
function ChipCal({ activo, onClick, children, Icono, destacado }) {
  return (
    <button onClick={onClick}
      className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border transition-colors ${activo ? "bg-violet-500 text-white border-violet-500" : destacado ? "bg-violet-50 text-violet-700 border-violet-200" : "bg-white text-slate-600 border-slate-200 hover:border-violet-300"}`}>
      {Icono && <Icono size={13} strokeWidth={2.2} />}
      {children}
    </button>
  );
}

// Menú "⋯ Más" convertido en tarjetas — reemplaza la lista de texto
// desplegable por un pequeño grid de opciones con ícono.
function MenuTarjetas({ abierto, onCerrar, opciones, alinear = "right" }) {
  if (!abierto) return null;
  return (
    <>
      <div className="fixed inset-0 z-10" onClick={onCerrar} />
      <div className={`absolute ${alinear === "right" ? "right-0" : "left-0"} top-full mt-1.5 bg-white rounded-2xl shadow-lg border border-slate-200 p-2 z-20 grid grid-cols-1 gap-1`} style={{ minWidth: 220 }}>
        {opciones.map((op, i) => op.separador ? (
          <div key={i} className="border-t border-slate-200 my-1" />
        ) : (
          <button key={i} onClick={() => { onCerrar(); op.onClick(); }}
            className={`flex items-center gap-2.5 text-left text-xs font-semibold px-2.5 py-2 rounded-xl hover:bg-slate-50 ${op.peligro ? "text-rose-500 hover:bg-rose-50" : "text-slate-700"}`}>
            {op.Icono ? (
              <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: op.peligro ? "#FEE2E2" : "#EDE9FE" }}>
                <op.Icono size={13} strokeWidth={2.2} color={op.peligro ? "#B91C1C" : "#6D28D9"} />
              </div>
            ) : <span className="w-7 text-center shrink-0">{op.emoji}</span>}
            {op.label}
          </button>
        ))}
      </div>
    </>
  );
}

function MiniAvatarCal({ estudiante, size = 22 }) {
  const [ampliada, setAmpliada] = useState(false);
  if (estudiante.foto_url) {
    return (
      <>
        <img src={estudiante.foto_url} alt={estudiante.nombre} onClick={() => setAmpliada(true)}
          className="rounded-full object-cover shrink-0 inline-block align-middle mr-1.5 cursor-pointer" style={{ width: size, height: size }} />
        {ampliada && <FotoLightbox url={estudiante.foto_url} nombre={estudiante.nombre} onClose={() => setAmpliada(false)} />}
      </>
    );
  }
  return (
    <div className="rounded-full flex items-center justify-center font-bold shrink-0 bg-violet-100 text-violet-600 inline-flex align-middle mr-1.5"
      style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {initials(estudiante.nombre)}
    </div>
  );
}

// Paso del asistente como "chip" compacto en una fila horizontal — al
// tocarlo despliega su selector como un menú flotante debajo, sin
// empujar el resto de la página hacia abajo.
function PasoMenu({ titulo, Icono, resumen, abierto, onAbrir, onCerrar, ancho, children }) {
  return (
    <div className="relative shrink-0">
      <button onClick={onAbrir} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-all ${abierto ? "border-violet-400 bg-violet-50" : "border-slate-200 bg-white hover:border-slate-300"}`}>
        {Icono && <Icono size={14} className="text-slate-400 shrink-0" />}
        <div className="min-w-0">
          <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wide leading-none mb-0.5">{titulo}</div>
          <div className="text-xs font-bold text-slate-700 truncate max-w-[170px]">{resumen}</div>
        </div>
        <span className="text-[9px] text-slate-400 shrink-0">{abierto ? "▲" : "▼"}</span>
      </button>
      {abierto && (
        <>
          <div className="fixed inset-0 z-20" onClick={onCerrar} />
          <div onClick={(e) => e.stopPropagation()} className={`absolute left-0 top-full mt-1.5 bg-white rounded-2xl shadow-lg border border-violet-200 p-3 z-30 ${ancho || "min-w-[280px]"}`}>
            {children}
          </div>
        </>
      )}
    </div>
  );
}

function BarraMateria({ materias, materiaActualId, setMateriaActualId, onCambio, onSeleccion, sinTarjeta }) {
  const [creando, setCreando] = useState(false);
  const [nombre, setNombre] = useState("");
  const [duplicando, setDuplicando] = useState(false);
  const [copiando, setCopiando] = useState(false);
  const [copiarDesdeId, setCopiarDesdeId] = useState("");
  const [renombrando, setRenombrando] = useState(false);
  const [nombreRenombrar, setNombreRenombrar] = useState("");
  const [menuAbierto, setMenuAbierto] = useState(false);

  const crear = async () => {
    if (!nombre.trim()) return;
    const nueva = await api.crearMateria(nombre.trim());
    setNombre(""); setCreando(false);
    onCambio();
    setMateriaActualId(nueva.id);
  };

  const duplicar = async () => {
    if (!nombre.trim()) return;
    const nueva = await api.duplicarMateria(materiaActualId, nombre.trim());
    setNombre(""); setDuplicando(false);
    onCambio();
    setMateriaActualId(nueva.id);
  };

  const eliminar = async () => {
    if (materias.length <= 1) { alert("Debes tener al menos una materia."); return; }
    if (!confirm("¿Eliminar esta materia? Se borran también sus categorías, actividades y notas.")) return;
    await api.eliminarMateria(materiaActualId);
    onCambio();
    setMateriaActualId(materias.find((m) => m.id !== materiaActualId)?.id || null);
  };

  const copiar = async () => {
    const origen = materias.find((m) => m.id === parseInt(copiarDesdeId, 10));
    if (!origen) return;
    if (!confirm(`¿Copiar todas las categorías, actividades y notas de "${origen.nombre}" a esta materia? Esto reemplaza lo que ya tengas aquí.`)) return;
    await api.copiarNotasDesdeMateria(origen.id, materiaActualId);
    setCopiando(false);
    onCambio();
  };

  const renombrar = async () => {
    if (!nombreRenombrar.trim()) return;
    await api.renombrarMateria(materiaActualId, nombreRenombrar.trim());
    setRenombrando(false);
    onCambio();
  };

  const contenido = (
    <>
      {!sinTarjeta && (
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-wide mb-2.5">
          <BookOpen size={13} /> Materia
        </div>
      )}
      <div className="flex flex-wrap items-center gap-1.5">
        {materias.length > 0 && !renombrando && materias.map((m) => (
          <ChipCal key={m.id} activo={materiaActualId === m.id} onClick={() => { setMateriaActualId(m.id); onSeleccion?.(); }}>{m.nombre}</ChipCal>
        ))}

        {renombrando && (
          <div className="flex gap-1">
            <input value={nombreRenombrar} onChange={(e) => setNombreRenombrar(e.target.value)} placeholder="Nuevo nombre" autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") renombrar(); if (e.key === "Escape") setRenombrando(false); }}
              className="text-xs rounded-lg px-2 py-1.5 border border-violet-300 outline-none" />
            <button onClick={renombrar} className="text-xs px-2 py-1.5 rounded-lg bg-violet-500 text-white">Guardar</button>
            <button onClick={() => setRenombrando(false)} className="text-xs px-2 py-1.5 text-slate-400">✕</button>
          </div>
        )}

        {!creando ? (
          <ChipCal Icono={Plus} destacado onClick={() => setCreando(true)}>Nueva materia</ChipCal>
        ) : (
          <div className="flex gap-1">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej: Ética)" autoFocus className="text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
            <button onClick={crear} className="text-xs px-2 py-1.5 rounded-lg bg-violet-500 text-white">Crear</button>
            <button onClick={() => setCreando(false)} className="text-xs px-2 py-1.5 text-slate-400">✕</button>
          </div>
        )}

        {materiaActualId && !renombrando && (
          <div className="relative ml-auto shrink-0">
            <ChipCal onClick={() => setMenuAbierto((v) => !v)}>⋯ Más</ChipCal>
            <MenuTarjetas abierto={menuAbierto} onCerrar={() => setMenuAbierto(false)} opciones={[
              { Icono: Edit, label: "Renombrar materia", onClick: () => { const actual = materias.find((m) => m.id === materiaActualId); setNombreRenombrar(actual?.nombre || ""); setRenombrando(true); } },
              { Icono: Archive, label: "Duplicar como nueva", onClick: () => setDuplicando(true) },
              ...(materias.length > 1 ? [{ Icono: Archive, label: "Copiar notas desde otra materia", onClick: () => setCopiando(true) }] : []),
              { separador: true },
              { emoji: "🗑", label: "Eliminar esta materia", peligro: true, onClick: eliminar },
            ]} />
          </div>
        )}
      </div>

      {duplicando && (
        <div className="flex gap-1.5 items-center mt-2 pt-2 border-t border-slate-200">
          <span className="text-xs text-slate-400 shrink-0">Nombre de la copia:</span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Ética 2026" autoFocus className="text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none flex-1 min-w-0" />
          <button onClick={duplicar} className="text-xs px-3 py-1.5 rounded-lg bg-violet-500 text-white shrink-0">Duplicar</button>
          <button onClick={() => setDuplicando(false)} className="text-xs px-2 py-1.5 text-slate-400 shrink-0">✕</button>
        </div>
      )}

      {copiando && (
        <div className="flex gap-1.5 items-center mt-2 pt-2 border-t border-slate-200">
          <span className="text-xs text-slate-400 shrink-0">Copiar notas desde:</span>
          <select value={copiarDesdeId} onChange={(e) => setCopiarDesdeId(e.target.value)} className="text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none flex-1 min-w-0">
            <option value="">Elige…</option>
            {materias.filter((m) => m.id !== materiaActualId).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
          <button disabled={!copiarDesdeId} onClick={copiar} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-violet-500 text-white disabled:opacity-40 shrink-0">Copiar con un clic</button>
          <button onClick={() => setCopiando(false)} className="text-xs px-2 py-1.5 text-slate-400 shrink-0">✕</button>
        </div>
      )}
    </>
  );

  if (sinTarjeta) return contenido;
  return <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 mb-4">{contenido}</div>;
}

function PanelCategorias({ materiaId, categorias, onCambio }) {
  const [nombre, setNombre] = useState("");
  const [porcentaje, setPorcentaje] = useState(25);
  const sumaTotal = categorias.reduce((a, c) => a + c.porcentaje, 0);

  const crear = async () => {
    if (!nombre.trim()) return;
    await api.crearCategoria(materiaId, nombre.trim(), porcentaje);
    setNombre("");
    onCambio();
  };
  const eliminar = async (id) => { await api.eliminarCategoria(id); onCambio(); };

  return (
    <div className="min-w-[260px]">
      {sumaTotal !== 100 && <p className="text-xs text-amber-600 mb-2">Suman {sumaTotal}% — deberían sumar 100%</p>}
      <div className="flex flex-wrap gap-2 mb-3">
        {categorias.map((c) => (
          <div key={c.id} className="flex items-center gap-2 bg-violet-50 rounded-full px-3 py-1.5 text-xs">
            <span>{c.nombre} ({c.porcentaje}%)</span>
            <button onClick={() => eliminar(c.id)} className="text-slate-400 hover:text-rose-500">✕</button>
          </div>
        ))}
        {categorias.length === 0 && <span className="text-xs text-slate-400">Sin categorías todavía.</span>}
      </div>
      <div className="flex gap-2">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej: Talleres)" className="text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none flex-1 min-w-0" />
        <input type="number" value={porcentaje} onChange={(e) => setPorcentaje(parseInt(e.target.value || "0", 10))} className="text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none w-16" />
        <button onClick={crear} className="text-sm font-semibold px-3 py-2 rounded-lg bg-violet-500 text-white shrink-0">Crear</button>
      </div>
    </div>
  );
}

function ActividadModal({ materiaId, gradoId, periodo, categorias, editar, onClose, onGuardada }) {
  const [nombre, setNombre] = useState(editar?.nombre || "");
  const [fecha, setFecha] = useState(editar?.fecha || "");
  const [descripcion, setDescripcion] = useState(editar?.descripcion || "");
  const [categoriaId, setCategoriaId] = useState(editar?.categoria_id || categorias[0]?.id || "");
  const [tipo, setTipo] = useState(editar?.es_automatica ? "auto" : "manual");
  const [gamCategoria, setGamCategoria] = useState(editar?.gam_categoria || "academico");
  const [xpMeta, setXpMeta] = useState(editar?.xp_meta || 50);

  const guardar = async () => {
    if (!nombre.trim() || !categoriaId) return;
    const campos = {
      nombre: nombre.trim(), fecha: fecha || null, descripcion: descripcion || null,
      categoria_id: categoriaId, materia_id: materiaId, grado_id: gradoId, periodo,
      es_automatica: tipo === "auto", gam_categoria: tipo === "auto" ? gamCategoria : null, xp_meta: tipo === "auto" ? xpMeta : null,
    };
    if (editar) await api.editarActividad(editar.id, campos);
    else await api.crearActividad(campos);
    onGuardada();
  };

  if (categorias.length === 0) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 max-w-sm text-center shadow-xl">
          <p className="text-sm text-slate-700 mb-3">Primero crea al menos una categoría de evaluación.</p>
          <button onClick={onClose} className="text-sm px-4 py-2 rounded-lg bg-violet-500 text-white">Entendido</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">{editar ? "Editar actividad" : "Nueva actividad"}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre (ej: Taller 1)"
          className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <label className="text-xs text-slate-500 block mb-1">Fecha de trabajo/calificación (opcional)</label>
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <label className="text-xs text-slate-500 block mb-1">Descripción breve — qué se hizo (opcional)</label>
        <div className="mb-2"><EditorTexto value={descripcion} onChange={setDescripcion} minHeight={70} placeholder="Ej: Taller sobre ecuaciones de primer grado, trabajo en parejas" /></div>
        <select value={categoriaId} onChange={(e) => setCategoriaId(parseInt(e.target.value, 10))} className="w-full text-sm rounded-lg px-2 py-2 mb-2 border border-slate-200 outline-none">
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.porcentaje}%)</option>)}
        </select>
        <div className="flex gap-1 mb-2 rounded-full bg-slate-100 p-1">
          <button onClick={() => setTipo("manual")} className={`flex-1 text-xs py-1.5 rounded-full ${tipo === "manual" ? "bg-violet-500 text-white" : "text-slate-600"}`}>Manual</button>
          <button onClick={() => setTipo("auto")} className={`flex-1 text-xs py-1.5 rounded-full ${tipo === "auto" ? "bg-violet-500 text-white" : "text-slate-600"}`}>Automática (gamificación)</button>
        </div>
        {tipo === "auto" && (
          <div className="bg-slate-50 rounded-lg p-2 mb-2">
            <p className="text-xs text-slate-500 mb-1.5">La nota se calcula con todo el XP acumulado del estudiante en esta categoría de gamificación.</p>
            <select value={gamCategoria} onChange={(e) => setGamCategoria(e.target.value)} className="w-full text-sm rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none">
              {GAM_CATEGORIAS_OPCIONES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">XP para nota máxima:</label>
              <input type="number" value={xpMeta} onChange={(e) => setXpMeta(parseInt(e.target.value || "1", 10))} className="w-20 text-sm rounded-lg px-2 py-1 border border-slate-200 outline-none" />
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2 mt-2">
          <button onClick={onClose} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
          <button onClick={guardar} className="text-xs font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white">{editar ? "Guardar cambios" : "Crear actividad"}</button>
        </div>
      </div>
    </div>
  );
}

function ImportarMoodleModal({ materiaId, gradoId, periodo, categorias, periodos, estudiantes, onClose, onImportado }) {
  const [paso, setPaso] = useState(1);
  const [texto, setTexto] = useState("");
  const [filas, setFilas] = useState([]);
  const [encabezados, setEncabezados] = useState([]);
  const [colNombre, setColNombre] = useState("");
  const [config, setConfig] = useState({});
  const [importando, setImportando] = useState(false);
  const [progresoTexto, setProgresoTexto] = useState("");
  const [resultado, setResultado] = useState(null);

  const procesarDesdeArray = (arr) => {
    if (arr.length < 2) { alert("No se encontraron suficientes filas."); return; }
    const heads = arr[0].map((h) => String(h || "").trim()).filter(Boolean);
    const datos = arr.slice(1).filter((r) => r.length > 0 && r.some((c) => c !== "" && c !== undefined));
    setEncabezados(heads);
    setColNombre(heads[0]);
    const cfg = {};
    heads.slice(1).forEach((h) => { cfg[h] = { incluir: true, categoriaId: categorias[0]?.id || "", periodo: periodo || periodos[0] }; });
    setConfig(cfg);
    setFilas(datos.map((r) => {
      const obj = {};
      heads.forEach((h, i) => { obj[h] = r[i]; });
      return obj;
    }));
    setPaso(2);
  };

  const procesarPegado = () => {
    const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const arr = lineas.map((l) => l.split(/\t|;|,/).map((x) => x.trim()));
    procesarDesdeArray(arr);
  };

  const [procesandoArchivo, setProcesandoArchivo] = useState(false);

  const procesarArchivo = (file) => {
    setProcesandoArchivo(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      // Pequeña pausa para que el navegador alcance a pintar el aviso de "Procesando…"
      // antes del trabajo pesado de leer el Excel (que bloquea la pantalla un instante).
      setTimeout(() => {
        try {
          const wb = XLSX.read(e.target.result, { type: "binary" });
          const hoja = wb.Sheets[wb.SheetNames[0]];
          const arr = XLSX.utils.sheet_to_json(hoja, { header: 1 });
          procesarDesdeArray(arr);
        } catch (err) {
          alert("No se pudo leer el archivo.");
        }
        setProcesandoArchivo(false);
      }, 50);
    };
    reader.readAsBinaryString(file);
  };

  const columnasIncluidas = encabezados.filter((h) => h !== colNombre && config[h]?.incluir);

  if (categorias.length === 0) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 max-w-sm text-center shadow-xl">
          <p className="text-sm text-slate-700 mb-3">Primero crea al menos una categoría de evaluación.</p>
          <button onClick={onClose} className="text-sm px-4 py-2 rounded-lg bg-violet-500 text-white">Entendido</button>
        </div>
      </div>
    );
  }

  const marcarTodasComo = (periodoElegido) => {
    setConfig((prev) => {
      const nuevo = { ...prev };
      columnasIncluidas.forEach((h) => { nuevo[h] = { ...nuevo[h], periodo: periodoElegido }; });
      return nuevo;
    });
  };

  const marcarIncluirTodas = (valor) => {
    setConfig((prev) => {
      const nuevo = { ...prev };
      encabezados.filter((h) => h !== colNombre).forEach((h) => { nuevo[h] = { ...nuevo[h], incluir: valor }; });
      return nuevo;
    });
  };

  const importar = async () => {
    if (columnasIncluidas.length === 0) { alert("Selecciona al menos una columna de notas."); return; }
    setImportando(true);
    const encontrados = new Set();
    const noEncontrados = new Set();
    try {
      const actividadPorColumna = {};
      for (const col of columnasIncluidas) {
        setProgresoTexto(`Creando actividad "${col}"…`);
        const cfg = config[col];
        const act = await api.crearActividad({
          nombre: col, categoria_id: cfg.categoriaId, materia_id: materiaId, grado_id: gradoId,
          periodo: cfg.periodo, es_automatica: false,
        });
        actividadPorColumna[col] = act.id;
      }
      let i = 0;
      for (const fila of filas) {
        i++;
        setProgresoTexto(`Importando notas… (${i} / ${filas.length})`);
        const nombreMoodle = fila[colNombre];
        if (!nombreMoodle) continue;
        const estudiante = buscarEstudiantePorNombre(String(nombreMoodle), estudiantes);
        if (!estudiante) { noEncontrados.add(String(nombreMoodle)); continue; }
        encontrados.add(estudiante.id);
        for (const col of columnasIncluidas) {
          const valorCrudo = fila[col];
          const valor = parseFloat(String(valorCrudo).replace(",", "."));
          if (isNaN(valor)) continue;
          await api.setValor(actividadPorColumna[col], estudiante.id, valor);
        }
      }
      setResultado({ importados: encontrados.size, columnas: columnasIncluidas.length, noEncontrados: Array.from(noEncontrados) });
    } catch (e) {
      alert("Error al importar: " + e.message);
    }
    setImportando(false);
    setProgresoTexto("");
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-3xl max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">Importar notas de Moodle / Excel</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        {resultado ? (
          <div>
            <p className="text-sm text-emerald-600 mb-2">
              ✔️ Se importaron {resultado.columnas} actividad{resultado.columnas === 1 ? "" : "es"} con notas para {resultado.importados} estudiante{resultado.importados === 1 ? "" : "s"}.
            </p>
            {resultado.noEncontrados.length > 0 && (
              <div className="bg-amber-50 rounded-lg p-3 mb-3">
                <p className="text-xs text-amber-700 font-semibold mb-1">No se encontraron en el grado (verifica el nombre o agrégalos manualmente):</p>
                <ul className="text-xs text-amber-700 list-disc list-inside">
                  {resultado.noEncontrados.map((n) => <li key={n}>{n}</li>)}
                </ul>
              </div>
            )}
            <button onClick={() => { onImportado(); onClose(); }} className="w-full text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white">Listo</button>
          </div>
        ) : paso === 1 ? (
          <div>
            <p className="text-xs text-slate-500 mb-3">
              Puedes pegar o subir <b>un archivo grande con notas de varios periodos a la vez</b> (por ejemplo, columnas del Trimestre I y del Trimestre II juntas) — en el siguiente paso eliges a qué periodo va cada columna.
            </p>
            <div className="text-xs uppercase tracking-wide text-slate-400 mb-1.5">Opción 1 — Pegar tabla (incluye encabezados en la primera fila)</div>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6}
              placeholder={"Nombre\tTaller1_T1\tQuiz1_T1\tTaller1_T2\nJuan Pérez García\t4.5\t3.8\t4.0\nMaría Gómez\t5.0\t4.2\t4.8"}
              className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none font-mono" />
            <button onClick={procesarPegado} className="w-full text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white mb-4">Continuar</button>
            <div className="text-xs uppercase tracking-wide text-slate-400 mb-1.5">Opción 2 — Subir archivo exportado de Moodle (.xlsx / .csv)</div>
            <input type="file" accept=".xlsx,.xls,.csv" disabled={procesandoArchivo} onChange={(e) => { if (e.target.files[0]) procesarArchivo(e.target.files[0]); }} className="text-sm disabled:opacity-40" />
            {procesandoArchivo && <p className="text-xs text-violet-600 mt-2">⏳ Procesando el archivo, un momento (los archivos grandes pueden tardar unos segundos)…</p>}
            <p className="text-xs text-slate-400 mt-3">La primera fila debe tener los nombres de las columnas (Nombre, y una por cada actividad/calificación).</p>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-600 mb-3">Se encontraron {filas.length} filas con {encabezados.length} columnas.</p>
            <div className="mb-3">
              <label className="text-xs text-slate-500 block mb-1">¿Cuál columna tiene el nombre del estudiante?</label>
              <select value={colNombre} onChange={(e) => setColNombre(e.target.value)} className="w-full text-sm rounded-lg px-2 py-2 border border-slate-200 outline-none">
                {encabezados.map((h) => <option key={h} value={h}>{h}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs text-slate-500">Casillas de notas:</span>
              <button onClick={() => marcarIncluirTodas(true)} className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">✓ Seleccionar todas</button>
              <button onClick={() => marcarIncluirTodas(false)} className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">✕ Ninguna</button>
            </div>

            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs text-slate-500">Marcar todas las columnas incluidas como periodo:</span>
              {periodos.map((p) => (
                <button key={p} onClick={() => marcarTodasComo(p)} className="text-xs px-2.5 py-1 rounded-full bg-violet-50 text-violet-600">Periodo {p}</button>
              ))}
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden mb-3">
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left px-3 py-2">
                      <input type="checkbox"
                        checked={encabezados.filter((h) => h !== colNombre).length > 0 && encabezados.filter((h) => h !== colNombre).every((h) => config[h]?.incluir)}
                        onChange={(e) => marcarIncluirTodas(e.target.checked)} />
                    </th>
                    <th className="text-left px-3 py-2">Columna</th>
                    <th className="text-left px-3 py-2">Categoría</th>
                    <th className="text-left px-3 py-2">Periodo</th>
                  </tr>
                </thead>
                <tbody>
                  {encabezados.filter((h) => h !== colNombre).map((h) => (
                    <tr key={h} className="border-t border-slate-200">
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={!!config[h]?.incluir}
                          onChange={(e) => setConfig((prev) => ({ ...prev, [h]: { ...prev[h], incluir: e.target.checked } }))} />
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-700">{h}</td>
                      <td className="px-3 py-2">
                        <select value={config[h]?.categoriaId || ""} disabled={!config[h]?.incluir}
                          onChange={(e) => setConfig((prev) => ({ ...prev, [h]: { ...prev[h], categoriaId: parseInt(e.target.value, 10) } }))}
                          className="text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none disabled:opacity-40">
                          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <select value={config[h]?.periodo || ""} disabled={!config[h]?.incluir}
                          onChange={(e) => setConfig((prev) => ({ ...prev, [h]: { ...prev[h], periodo: e.target.value } }))}
                          className="text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none disabled:opacity-40">
                          {periodos.map((p) => <option key={p} value={p}>Periodo {p}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {importando && <p className="text-xs text-violet-600 mb-2">{progresoTexto}</p>}

            <div className="flex justify-end gap-2">
              <button onClick={() => setPaso(1)} className="text-xs text-slate-500 px-3 py-2">← Volver</button>
              <button disabled={importando} onClick={importar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
                {importando ? "Importando…" : `Importar ${columnasIncluidas.length} columna(s)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NotaMasivaModal({ actividades, estudiantesVisibles, reinoFiltro, valorDeActividad, resultadosRubrica = {}, onClose, onAplicado }) {
  const manuales = actividades.filter((a) => !a.es_automatica);
  const [actividadId, setActividadId] = useState(manuales[0]?.id || "");
  const [valor, setValor] = useState("");
  const [soloVacios, setSoloVacios] = useState(true);
  const [aplicando, setAplicando] = useState(false);

  if (manuales.length === 0) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 max-w-sm text-center shadow-xl">
          <p className="text-sm text-slate-700 mb-3">No hay actividades manuales en este periodo todavía (las automáticas se calculan solas, no se pueden fijar).</p>
          <button onClick={onClose} className="text-sm px-4 py-2 rounded-lg bg-violet-500 text-white">Entendido</button>
        </div>
      </div>
    );
  }

  const actividadElegida = actividades.find((a) => a.id === parseInt(actividadId, 10));
  const tieneRubrica = !!(actividadElegida?.rubrica?.length);
  // Quienes ya fueron calificados CON la rúbrica nunca se tocan: su detalle (niveles y observaciones) se conserva.
  const conRubrica = (s) => !!resultadosRubrica[actividadElegida?.id]?.[s.id];
  const nConRubrica = tieneRubrica ? estudiantesVisibles.filter(conRubrica).length : 0;
  const yaCalificados = actividadElegida ? estudiantesVisibles.filter((s) => {
    const v = valorDeActividad(actividadElegida, s.id);
    return v !== null && v !== undefined;
  }).length : 0;

  const aplicar = async () => {
    const v = parseFloat(String(valor).replace(",", "."));
    if (isNaN(v)) { alert("Escribe una nota válida."); return; }
    setAplicando(true);
    try {
      const destino = (soloVacios
        ? estudiantesVisibles.filter((s) => {
            const actual = valorDeActividad(actividadElegida, s.id);
            return actual === null || actual === undefined;
          })
        : estudiantesVisibles).filter((s) => !(tieneRubrica && conRubrica(s)));
      for (const s of destino) { await api.setValor(actividadId, s.id, v); }
      onAplicado(actividadId, destino.map((s) => s.id), v);
      onClose();
    } catch (e) {
      alert("Error al aplicar: " + e.message);
    }
    setAplicando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">Aplicar nota masiva</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Se aplicará a los <b>{estudiantesVisibles.length}</b> estudiantes visibles ({reinoFiltro === "Todos" ? "todo el grado" : reinoFiltro}).
        </p>
        <label className="text-xs text-slate-500 block mb-1">Actividad</label>
        <select value={actividadId} onChange={(e) => setActividadId(parseInt(e.target.value, 10))} className="w-full text-sm rounded-lg px-2 py-2 mb-3 border border-slate-200 outline-none">
          {manuales.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
        <label className="text-xs text-slate-500 block mb-1">Nota para todos</label>
        <input type="number" step="0.1" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="Ej: 4.5"
          className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />

        <label className="flex items-start gap-2 text-xs text-slate-600 mb-1 bg-violet-50 rounded-lg p-2">
          <input type="checkbox" checked={soloVacios} onChange={(e) => setSoloVacios(e.target.checked)} className="mt-0.5" />
          <span>Solo rellenar los que están <b>sin nota</b> — no toca a quienes ya tienen una nota puesta en esta actividad.</span>
        </label>
        <p className="text-[11px] text-slate-400 mb-4">
          {soloVacios
            ? `Se aplicará a ${estudiantesVisibles.length - yaCalificados} de ${estudiantesVisibles.length} estudiante(s) — ${yaCalificados} ya tienen nota y se van a respetar.`
            : `⚠️ Se aplicará a los ${estudiantesVisibles.length} estudiantes visibles, incluso reemplazando notas que ya tengan.`}
        </p>

        {tieneRubrica && (
          <p className="text-[11px] text-violet-700 bg-violet-50 rounded-lg p-2 mb-4">
            📊 Esta actividad tiene <b>rúbrica</b>. La nota masiva solo pone el número (útil para quienes no entregaron); la rúbrica se conserva.
            Cuando alguien entregue, abre su casilla 📊 y califícalo con la rúbrica: esa nota reemplaza la masiva.
            {nConRubrica > 0 && <> Los <b>{nConRubrica}</b> ya calificados con rúbrica no se modifican.</>}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
          <button disabled={aplicando} onClick={aplicar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
            {aplicando ? "Aplicando…" : "Aplicar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ObservacionMasivaModal({ actividades, estudiantesVisibles, valorDeActividad, onClose, onAplicado }) {
  const [actividadId, setActividadId] = useState(actividades[0]?.id || "");
  const [notaElegida, setNotaElegida] = useState("");
  const [texto, setTexto] = useState("");
  const [aplicando, setAplicando] = useState(false);

  const actividadElegida = actividades.find((a) => a.id === parseInt(actividadId, 10));

  const gruposPorNota = {};
  if (actividadElegida) {
    estudiantesVisibles.forEach((s) => {
      const v = valorDeActividad(actividadElegida, s.id);
      if (v === null || v === undefined) return;
      const clave = String(v);
      (gruposPorNota[clave] = gruposPorNota[clave] || []).push(s);
    });
  }
  const notasDisponibles = Object.keys(gruposPorNota).sort((a, b) => parseFloat(b) - parseFloat(a));

  const aplicar = async () => {
    if (!notaElegida) { alert("Elegí a qué grupo de nota aplicarlo."); return; }
    if (!texto.trim()) { alert("Escribí la observación."); return; }
    setAplicando(true);
    try {
      const destino = gruposPorNota[notaElegida] || [];
      for (const s of destino) { await api.setObservacionValor(actividadId, s.id, texto.trim()); }
      onAplicado(actividadId, destino.map((s) => s.id), texto.trim());
      onClose();
    } catch (e) {
      alert("Error al aplicar: " + e.message);
    }
    setAplicando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📝 Observación masiva</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">Dejá la misma observación a todos los que ya sacaron la misma nota en una actividad puntual.</p>

        <label className="text-xs text-slate-500 block mb-1">Actividad</label>
        <select value={actividadId} onChange={(e) => { setActividadId(parseInt(e.target.value, 10)); setNotaElegida(""); }} className="w-full text-sm rounded-lg px-2 py-2 mb-3 border border-slate-200 outline-none">
          {actividades.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>

        <label className="text-xs text-slate-500 block mb-1">Grupo de nota</label>
        {notasDisponibles.length === 0 ? (
          <p className="text-xs text-amber-600 bg-amber-50 rounded-lg p-2 mb-3">Todavía no hay ninguna nota puesta en esta actividad.</p>
        ) : (
          <select value={notaElegida} onChange={(e) => setNotaElegida(e.target.value)} className="w-full text-sm rounded-lg px-2 py-2 mb-3 border border-slate-200 outline-none">
            <option value="">Elegí…</option>
            {notasDisponibles.map((n) => <option key={n} value={n}>Nota {n} ({gruposPorNota[n].length} estudiante{gruposPorNota[n].length !== 1 ? "s" : ""})</option>)}
          </select>
        )}

        <label className="text-xs text-slate-500 block mb-1">Observación</label>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} placeholder="Ej: Excelente manejo del tema, sigue así…"
          className="w-full text-sm rounded-lg px-3 py-2 mb-4 border border-slate-200 outline-none" />

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
          <button disabled={aplicando || notasDisponibles.length === 0} onClick={aplicar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
            {aplicando ? "Aplicando…" : "Aplicar"}
          </button>
        </div>
      </div>
    </div>
  );
}

function CopiarPlanillaOtroCursoModal({ materiaId, gradoId, grados, periodo, periodos, onClose, onCopiado }) {
  const niveles = agruparPorNivel(grados);
  const { nivel: nivelActual } = nivelYCurso(gradoId);
  const [nivel, setNivel] = useState(nivelActual);
  const [destinosElegidos, setDestinosElegidos] = useState([]);
  const [periodoOrigen, setPeriodoOrigen] = useState(periodo);
  const [previa, setPrevia] = useState(null);
  const [cargandoPrevia, setCargandoPrevia] = useState(false);
  const [copiando, setCopiando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const cursosDelNivel = (niveles.find((n) => n.nivel === nivel)?.cursos || []).filter((g) => g.id !== gradoId);
  useEffect(() => { setDestinosElegidos([]); setPrevia(null); }, [nivel]);

  const toggleDestino = (id) => {
    setDestinosElegidos((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
    setPrevia(null);
  };

  const verPrevia = async () => {
    if (destinosElegidos.length === 0) { alert("Elegí al menos un curso destino."); return; }
    setCargandoPrevia(true);
    const [evaluaciones, tareas, actividades] = await Promise.all([
      api.fetchEvaluaciones(materiaId, gradoId, periodoOrigen),
      api.fetchTareasCalificables(materiaId, gradoId, periodoOrigen),
      api.fetchActividades(materiaId, gradoId, periodoOrigen),
    ]);
    setPrevia({ evaluaciones, tareas, actividades });
    setCargandoPrevia(false);
  };

  const copiar = async () => {
    setCopiando(true);
    try {
      const resultados = [];
      for (const destinoId of destinosElegidos) {
        const r = await api.copiarPlanillaCompleta(materiaId, gradoId, destinoId, periodoOrigen);
        resultados.push({ curso: destinoId, ...r });
      }
      setResultado(resultados);
      onCopiado();
    } catch (e) {
      alert("Error al copiar: " + e.message);
    }
    setCopiando(false);
  };

  const totalPrevia = previa ? previa.evaluaciones.length + previa.tareas.length + previa.actividades.length : 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📋 Copiar planilla completa a otros cursos</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        {resultado ? (
          <div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 mb-3">
              <p className="text-sm font-semibold text-emerald-700">✔ Listo</p>
              {resultado.map((r) => (
                <p key={r.curso} className="text-xs text-emerald-600 mt-1">
                  <b>Curso {r.curso}:</b> {r.evaluacionesCopiadas} Misión(es), {r.tareasCopiadas} Proyecto(s)/Forja, {r.actividadesCopiadas} columna(s) manual(es) — de {r.totalOrigen} en total.
                </p>
              ))}
            </div>
            {resultado.some((r) => r.advertencias.length > 0) && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3 text-xs text-amber-700">
                <p className="font-semibold mb-1">Algunas no se pudieron copiar:</p>
                {resultado.map((r) => r.advertencias.length > 0 && (
                  <div key={r.curso}><b>Curso {r.curso}:</b><ul className="list-disc list-inside">{r.advertencias.map((a, i) => <li key={i}>{a}</li>)}</ul></div>
                ))}
              </div>
            )}
            <button onClick={onClose} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white">Listo</button>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-500 mb-3">
              Copia todas las Misiones, Proyectos/Forja y columnas manuales de este curso a uno o varios cursos a la vez — sin fechas de entrega ni notas
              de estudiantes, para que las ajustes antes de usarlas.
            </p>

            <label className="text-xs text-slate-500 block mb-1">Periodo a copiar</label>
            <select value={periodoOrigen} onChange={(e) => { setPeriodoOrigen(e.target.value); setPrevia(null); }} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none">
              {periodos.map((p) => <option key={p} value={p}>Periodo {p}</option>)}
            </select>

            <label className="text-xs text-slate-500 block mb-1">Grado</label>
            <select value={nivel} onChange={(e) => setNivel(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none">
              {niveles.map((n) => <option key={n.nivel} value={n.nivel}>Grado {n.nivel}°</option>)}
            </select>

            <label className="text-xs text-slate-500 block mb-1">Cursos destino (elegí uno o varios)</label>
            {cursosDelNivel.length === 0 ? (
              <p className="text-xs text-slate-400 mb-3">No hay otro curso en este grado.</p>
            ) : (
              <div className="flex flex-wrap gap-2 mb-3">
                {cursosDelNivel.map((g) => (
                  <button key={g.id} onClick={() => toggleDestino(g.id)}
                    className={`text-xs px-3 py-1.5 rounded-full border ${destinosElegidos.includes(g.id) ? "bg-violet-500 text-white border-violet-500" : "bg-white text-slate-600 border-slate-200"}`}>
                    {destinosElegidos.includes(g.id) ? "✓ " : ""}Curso {g.id}
                  </button>
                ))}
              </div>
            )}

            {!previa ? (
              <button disabled={cargandoPrevia || destinosElegidos.length === 0} onClick={verPrevia} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-50">
                {cargandoPrevia ? "Cargando…" : "Ver qué se va a copiar →"}
              </button>
            ) : totalPrevia === 0 ? (
              <p className="text-sm text-slate-400 text-center py-3">Este curso no tiene ninguna columna en el periodo {periodoOrigen} todavía.</p>
            ) : (
              <>
                <div className="bg-slate-50 rounded-xl p-3 mb-3 text-xs text-slate-600 max-h-40 overflow-y-auto">
                  {previa.evaluaciones.length > 0 && <p className="font-semibold mt-1">⚔️ Misiones ({previa.evaluaciones.length})</p>}
                  {previa.evaluaciones.map((e) => <div key={e.id}>· {e.titulo}</div>)}
                  {previa.tareas.length > 0 && <p className="font-semibold mt-1">📜 Proyectos/Forja ({previa.tareas.length})</p>}
                  {previa.tareas.map((t) => <div key={t.id}>· {t.titulo}</div>)}
                  {previa.actividades.length > 0 && <p className="font-semibold mt-1">📝 Columnas manuales ({previa.actividades.length})</p>}
                  {previa.actividades.map((a) => <div key={a.id}>· {a.nombre}</div>)}
                </div>
                <button disabled={copiando} onClick={copiar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
                  {copiando ? "Copiando…" : `Copiar ${totalPrevia} columna(s) a ${destinosElegidos.length} curso(s)`}
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ModificarColumnasModal({ ids, actividades, categorias, periodos, periodoActual, onClose, onListo }) {
  const [categoria, setCategoria] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [fecha, setFecha] = useState("");
  const [limpiarFecha, setLimpiarFecha] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const elegidas = actividades.filter((a) => ids.includes(a.id));
  const cambios = {};
  if (categoria) cambios.categoria_id = parseInt(categoria, 10);
  if (periodo) cambios.periodo = periodo;
  if (limpiarFecha) cambios.fecha = null; else if (fecha) cambios.fecha = fecha;
  const aplicar = async () => {
    if (!Object.keys(cambios).length) { alert("Elige al menos un cambio."); return; }
    setGuardando(true);
    try { for (const a of elegidas) await api.editarActividad(a.id, cambios); onListo(); }
    catch (e) { alert("No se pudo modificar: " + e.message); setGuardando(false); }
  };
  const campo = "w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none bg-white";
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-slate-800">✎ Modificar {elegidas.length} columna{elegidas.length === 1 ? "" : "s"}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <div className="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-2 mb-3 max-h-24 overflow-y-auto">{elegidas.map((a) => a.nombre).join(" · ")}</div>
        <p className="text-xs text-slate-500 mb-3">Solo se cambia lo que elijas aquí; lo demás queda igual. Las notas no se tocan.</p>
        <label className="text-xs text-slate-500 block mb-1">Pasarlas a la categoría</label>
        <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo + " mb-3"}>
          <option value="">— No cambiar —</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.porcentaje}%)</option>)}
        </select>
        <label className="text-xs text-slate-500 block mb-1">Pasarlas al periodo</label>
        <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className={campo + " mb-3"}>
          <option value="">— No cambiar —</option>
          {periodos.filter((p) => String(p) !== String(periodoActual)).map((p) => <option key={p} value={p}>Periodo {p}</option>)}
        </select>
        <label className="text-xs text-slate-500 block mb-1">Fecha</label>
        <div className="flex gap-2 items-center mb-4">
          <input type="date" value={fecha} onChange={(e) => { setFecha(e.target.value); setLimpiarFecha(false); }} disabled={limpiarFecha} className={campo} />
          <label className="text-xs text-slate-500 flex items-center gap-1 shrink-0"><input type="checkbox" checked={limpiarFecha} onChange={(e) => setLimpiarFecha(e.target.checked)} /> Quitar fecha</label>
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="text-sm text-slate-500 px-4 py-2">Cancelar</button>
          <button onClick={aplicar} disabled={guardando || !Object.keys(cambios).length} className="text-sm font-bold px-5 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-40">{guardando ? "Guardando…" : "Aplicar"}</button>
        </div>
      </div>
    </div>
  );
}

function CopiarColumnasModal({ materiaDestinoId, gradoId, grados = [], periodos, categoriasDestino, materias, estudiantes, onClose, onCopiado }) {
  // De qué planilla traer las notas: esta misma (otra materia), otro curso o un grupo mixto.
  const [gradoOrigen, setGradoOrigen] = useState(gradoId);
  const [gruposOrigen, setGruposOrigen] = useState([]);
  useEffect(() => { fetchGruposMixtos().then((g) => setGruposOrigen(g || [])).catch(() => {}); }, []);
  const [materiaOrigenId, setMateriaOrigenId] = useState("");
  const [periodoOrigen, setPeriodoOrigen] = useState(periodos[0] || "1");
  const [actividadesOrigen, setActividadesOrigen] = useState([]);
  const [actividadesDestino, setActividadesDestino] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [seleccionadas, setSeleccionadas] = useState({}); // { actividadId: true }
  const [destinoPorActividad, setDestinoPorActividad] = useState({}); // { actividadId: "nueva" | actividadDestinoId }
  const [categoriaPorActividad, setCategoriaPorActividad] = useState({}); // { actividadId: categoriaDestinoId } (solo si destino = "nueva")
  const [copiando, setCopiando] = useState(false);
  const [alcance, setAlcance] = useState("todos"); // "todos" | "uno"
  const [estudianteId, setEstudianteId] = useState("");
  const [vincular, setVincular] = useState(false); // mantener las notas amarradas entre origen y destino

  const materiasOrigenPosibles = materias.filter((m) => m.id !== materiaDestinoId || String(gradoOrigen) !== String(gradoId));

  const cargarActividades = async (matId, per) => {
    if (!matId) { setActividadesOrigen([]); return; }
    setCargando(true);
    const [acts, actsDestino] = await Promise.all([
      api.fetchActividades(parseInt(matId, 10), gradoOrigen, per),
      api.fetchActividades(materiaDestinoId, gradoId, per),
    ]);
    setActividadesOrigen(acts);
    setActividadesDestino(actsDestino);
    // Por defecto: si hay una columna en destino con el mismo nombre, se sugiere esa;
    // si no, se sugiere crear una nueva con la primera categoría disponible.
    const mapaDestino = {};
    const mapaCategoria = {};
    acts.forEach((a) => {
      const igual = actsDestino.find((d) => d.nombre === a.nombre);
      mapaDestino[a.id] = igual ? igual.id : "nueva";
      mapaCategoria[a.id] = categoriasDestino[0]?.id || "";
    });
    setDestinoPorActividad(mapaDestino);
    setCategoriaPorActividad(mapaCategoria);
    setSeleccionadas({});
    setCargando(false);
  };

  useEffect(() => { cargarActividades(materiaOrigenId, periodoOrigen); }, [materiaOrigenId, periodoOrigen, gradoOrigen]);
  useEffect(() => { if (estudiantes.length && !estudianteId) setEstudianteId(estudiantes[0].id); }, [estudiantes]);

  const toggle = (id) => setSeleccionadas((prev) => ({ ...prev, [id]: !prev[id] }));
  const idsSeleccionados = Object.keys(seleccionadas).filter((id) => seleccionadas[id]).map((id) => parseInt(id, 10));

  const copiar = async () => {
    if (idsSeleccionados.length === 0) { alert("Elegí al menos una columna."); return; }
    const sinDefinir = idsSeleccionados.filter((id) => destinoPorActividad[id] === "nueva" && !categoriaPorActividad[id]);
    if (sinDefinir.length > 0) { alert("Elegí una categoría para cada columna nueva que vayas a crear."); return; }
    setCopiando(true);
    try {
      const mapaFinal = {};
      const vinculos = []; // [origenId, destinoId]
      for (const id of idsSeleccionados) {
        if (destinoPorActividad[id] === "nueva") {
          if (vincular) {
            // Para poder amarrarla, la columna nueva se crea aquí y la copia llena sus notas.
            const act = actividadesOrigen.find((x) => x.id === id);
            const nueva = await api.crearActividad({
              nombre: act.nombre, categoria_id: categoriaPorActividad[id], materia_id: materiaDestinoId, grado_id: gradoId,
              periodo: act.periodo, es_automatica: act.es_automatica, gam_categoria: act.gam_categoria || null,
            });
            mapaFinal[id] = { actividadDestinoId: nueva.id };
            vinculos.push([id, nueva.id]);
          } else mapaFinal[id] = { categoriaId: categoriaPorActividad[id] };
        } else {
          mapaFinal[id] = { actividadDestinoId: destinoPorActividad[id] };
          if (vincular) vinculos.push([id, destinoPorActividad[id]]);
        }
      }
      // Copia local: solo pasan las notas de los estudiantes de ESTA planilla (útil al traer de un grupo mixto o de otro curso).
      const permitidos = new Set(estudiantes.map((x) => x.id));
      const valoresOrigen = await api.fetchValores(idsSeleccionados);
      let n = 0;
      for (const id of idsSeleccionados) {
        const act = actividadesOrigen.find((x) => x.id === id);
        const destino = mapaFinal[id] || {};
        let destinoId = destino.actividadDestinoId || null;
        if (!destinoId) {
          const nueva = await api.crearActividad({
            nombre: act.nombre, categoria_id: destino.categoriaId, materia_id: materiaDestinoId, grado_id: gradoId,
            periodo: act.periodo, es_automatica: act.es_automatica, gam_categoria: act.gam_categoria || null,
          });
          destinoId = nueva.id;
        }
        for (const v of valoresOrigen.filter((x) => x.actividad_id === id && permitidos.has(x.estudiante_id) && (alcance !== "uno" || x.estudiante_id === estudianteId))) {
          await api.setValor(destinoId, v.estudiante_id, v.valor);
        }
        n++;
      }
      for (const [o, d] of vinculos) await vincularColumnas(o, d);
      alert(alcance === "uno"
        ? `Se copió la nota de ${estudiantes.find((s) => s.id === estudianteId)?.nombre || "ese estudiante"} en ${n} columna(s).`
        : `Se copiaron ${n} columna(s) con sus notas.`);
      onCopiado();
      onClose();
    } catch (e) {
      alert("Error al copiar: " + e.message);
    }
    setCopiando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📑 Copiar columnas específicas</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Elegí de qué materia y periodo traer columnas puntuales (con sus notas ya cargadas) hacia la materia actual — no reemplaza nada, solo agrega.
        </p>

        {categoriasDestino.length === 0 ? (
          <p className="text-xs text-amber-600 bg-amber-50 rounded-lg p-3 mb-3">
            Esta materia todavía no tiene categorías de notas creadas. Cerrá este panel y creá al menos una categoría (arriba, en "Categorías") antes de copiar columnas.
          </p>
        ) : (
          <>
        <div className="mb-3">
          <label className="text-xs text-slate-500 block mb-1">¿A quién aplica esta copia?</label>
          <div className="flex gap-1 mb-2">
            <button onClick={() => setAlcance("todos")} className={`text-xs px-3 py-1.5 rounded-full ${alcance === "todos" ? "bg-violet-500 text-white" : "bg-slate-100 text-slate-600"}`}>Todo el curso</button>
            <button onClick={() => setAlcance("uno")} className={`text-xs px-3 py-1.5 rounded-full ${alcance === "uno" ? "bg-violet-500 text-white" : "bg-slate-100 text-slate-600"}`}>Un solo estudiante</button>
          </div>
          {alcance === "uno" && (
            <select value={estudianteId} onChange={(e) => setEstudianteId(parseInt(e.target.value, 10))} className="w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none">
              {estudiantes.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          )}
        </div>

        <div className="mb-3">
          <label className="text-xs text-slate-500 block mb-1">Traer desde (curso o grupo mixto)</label>
          <select value={gradoOrigen} onChange={(e) => { setGradoOrigen(e.target.value); setMateriaOrigenId(""); }} className="w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none">
            <option value={gradoId}>Esta misma planilla (otra materia)</option>
            {gruposOrigen.filter((g) => g.id !== gradoId).map((g) => <option key={g.id} value={g.id}>👥 Grupo mixto: {g.nombre}</option>)}
            {grados.filter((g) => String(g.id) !== String(gradoId)).map((g) => <option key={g.id} value={g.id}>Curso {g.nombre || g.id}</option>)}
          </select>
          {String(gradoOrigen) !== String(gradoId) && <p className="text-[11px] text-violet-700 mt-1">Solo se copian las notas de los estudiantes que están en esta planilla; los demás se ignoran.</p>}
        </div>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-xs text-slate-500 block mb-1">Materia origen</label>
            <select value={materiaOrigenId} onChange={(e) => setMateriaOrigenId(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none">
              <option value="">Elegí…</option>
              {materiasOrigenPosibles.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-slate-500 block mb-1">Periodo origen</label>
            <select value={periodoOrigen} onChange={(e) => setPeriodoOrigen(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none">
              {periodos.map((p) => <option key={p} value={p}>Periodo {p}</option>)}
            </select>
          </div>
        </div>

        {cargando ? (
          <div className="text-sm text-slate-400">Cargando columnas…</div>
        ) : materiaOrigenId && actividadesOrigen.length === 0 ? (
          <div className="text-sm text-slate-400">Esa materia no tiene columnas en ese periodo.</div>
        ) : (
          <div className="space-y-2 mb-4">
            {actividadesOrigen.map((a) => (
              <div key={a.id} className={`border rounded-lg p-2 ${seleccionadas[a.id] ? "border-violet-300 bg-violet-50" : "border-slate-200"}`}>
                <label className="flex items-center gap-2 text-sm text-slate-700 mb-1">
                  <input type="checkbox" checked={!!seleccionadas[a.id]} onChange={() => toggle(a.id)} />
                  {a.es_automatica && <span title="Automática">⚡</span>}
                  {a.nombre}
                </label>
                {seleccionadas[a.id] && (
                  <div className="ml-6 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 shrink-0">Colocar en:</span>
                      <select value={destinoPorActividad[a.id] || "nueva"} onChange={(e) => setDestinoPorActividad((prev) => ({ ...prev, [a.id]: e.target.value === "nueva" ? "nueva" : parseInt(e.target.value, 10) }))}
                        className="text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none flex-1">
                        <option value="nueva">+ Crear columna nueva</option>
                        {actividadesDestino.map((d) => <option key={d.id} value={d.id}>{d.nombre} (columna existente)</option>)}
                      </select>
                    </div>
                    {destinoPorActividad[a.id] === "nueva" && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-slate-400 shrink-0">Categoría:</span>
                        <select value={categoriaPorActividad[a.id] || ""} onChange={(e) => setCategoriaPorActividad((prev) => ({ ...prev, [a.id]: parseInt(e.target.value, 10) }))}
                          className="text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none">
                          {categoriasDestino.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <label className="flex items-start gap-2 text-xs text-slate-600 mb-3 bg-violet-50 rounded-lg p-2">
          <input type="checkbox" checked={vincular} onChange={(e) => setVincular(e.target.checked)} className="mt-0.5" />
          <span>🔗 <b>Mantener las notas vinculadas</b>: si cambias una nota en una de las dos materias, cambia sola en la otra (en ambos sentidos). Se puede desvincular después desde el encabezado de la columna.</span>
        </label>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
          <button disabled={copiando || idsSeleccionados.length === 0} onClick={copiar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-40">
            {copiando ? "Copiando…" : `Copiar ${idsSeleccionados.length || ""} columna(s)`}
          </button>
        </div>
        </>
        )}
      </div>
    </div>
  );
}

// Colores reconocibles por tipo de categoría de evaluación (coinciden por nombre,
// sin distinguir mayúsculas/acentos); cualquier categoría con otro nombre cae a un
// color de una paleta de repuesto, siempre el mismo para el mismo nombre.
const PALETA_CATEGORIAS = ["#3B82F6", "#8B5CF6", "#F59E0B", "#14B8A6", "#EC4899", "#64748B", "#22C55E", "#F43F5E"];
const COLOR_CATEGORIA_FIJO = {
  cognitivo: "#3B82F6", conceptual: "#3B82F6", saber: "#3B82F6",
  procedimental: "#8B5CF6", propositivo: "#8B5CF6", "saberhacer": "#8B5CF6",
  actitudinal: "#F59E0B", ser: "#F59E0B",
  autoevaluacion: "#14B8A6",
  coevaluacion: "#EC4899",
  heteroevaluacion: "#64748B",
};
function colorCategoria(nombre) {
  const key = (nombre || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "");
  if (COLOR_CATEGORIA_FIJO[key]) return COLOR_CATEGORIA_FIJO[key];
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % PALETA_CATEGORIAS.length;
  return PALETA_CATEGORIAS[Math.abs(hash) % PALETA_CATEGORIAS.length];
}

// Editor de rúbrica para una actividad puntual de la Planilla — igual
// mecánica que en La Forja: se puede cargar desde el catálogo reutilizable,
// o armar acá mismo y guardarla como plantilla nueva.
function RubricaActividadModal({ actividad, config, onClose, onGuardada }) {
  const NIVELES_INICIALES = () => [{ nombre: "Alto", puntos: 5 }, { nombre: "Medio", puntos: 3 }, { nombre: "Bajo", puntos: 1 }];
  const [criterios, setCriterios] = useState(actividad.rubrica?.length ? actividad.rubrica : [{ criterio: "", niveles: NIVELES_INICIALES() }]);
  const [guardando, setGuardando] = useState(false);
  const [catalogo, setCatalogo] = useState([]);
  const [plantillaElegida, setPlantillaElegida] = useState("");
  const [guardandoComoPlantilla, setGuardandoComoPlantilla] = useState(false);
  const [nombrePlantilla, setNombrePlantilla] = useState("");

  useEffect(() => { api.fetchRubricasCatalogo().then(setCatalogo); }, []);

  const cargarDesdePlantilla = (id) => {
    setPlantillaElegida(id);
    const plantilla = catalogo.find((r) => r.id === parseInt(id, 10));
    if (plantilla) setCriterios(plantilla.criterios);
  };

  const guardarComoPlantilla = async () => {
    if (!nombrePlantilla.trim()) { alert("Ponele un nombre a la plantilla."); return; }
    const limpios = criterios.filter((c) => c.criterio.trim());
    if (limpios.length === 0) { alert("Agregá al menos un criterio antes de guardarla."); return; }
    try {
      await api.crearRubricaCatalogo(nombrePlantilla.trim(), limpios);
      alert(`"${nombrePlantilla.trim()}" quedó guardada en tu catálogo de Rúbricas.`);
      setGuardandoComoPlantilla(false);
      setNombrePlantilla("");
      api.fetchRubricasCatalogo().then(setCatalogo);
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
  };

  const actualizarCriterio = (i, texto) => setCriterios((prev) => prev.map((c, idx) => idx === i ? { ...c, criterio: texto } : c));
  const actualizarNivel = (i, j, campo, valor) => setCriterios((prev) => prev.map((c, idx) => idx === i
    ? { ...c, niveles: c.niveles.map((n, k) => k === j ? { ...n, [campo]: campo === "puntos" ? parseFloat(valor) || 0 : valor } : n) }
    : c));
  const agregarCriterio = () => setCriterios((prev) => [...prev, { criterio: "", niveles: NIVELES_INICIALES() }]);
  const quitarCriterio = (i) => setCriterios((prev) => prev.filter((_, idx) => idx !== i));
  const agregarNivel = (i) => setCriterios((prev) => prev.map((c, idx) => idx === i ? { ...c, niveles: [...c.niveles, { nombre: "Nuevo nivel", puntos: 0 }] } : c));
  const quitarNivel = (i, j) => setCriterios((prev) => prev.map((c, idx) => {
    if (idx !== i) return c;
    if (c.niveles.length <= 1) { alert("Cada criterio necesita al menos un nivel."); return c; }
    return { ...c, niveles: c.niveles.filter((_, k) => k !== j) };
  }));

  const guardar = async () => {
    const limpios = criterios.filter((c) => c.criterio.trim());
    if (limpios.some((c) => c.niveles.length === 0)) { alert("Cada criterio necesita al menos un nivel."); return; }
    setGuardando(true);
    try {
      await api.guardarRubricaActividad(actividad.id, limpios.length > 0 ? limpios : null);
      onGuardada();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  const quitarRubrica = async () => {
    if (!confirm("¿Quitar la rúbrica de esta columna? Vas a volver a calificar escribiendo la nota a mano.")) return;
    setGuardando(true);
    try {
      await api.guardarRubricaActividad(actividad.id, null);
      onGuardada();
    } catch (e) {
      alert("Error: " + e.message);
    }
    setGuardando(false);
  };

  const escalaMin = config?.escala_min ?? 1;
  const escalaMax = config?.nota_maxima ?? 5;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📊 Rúbrica — {actividad.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Con rúbrica activada, esta columna se califica eligiendo un nivel por criterio en vez de escribir la nota — se calcula sola, ajustada a tu escala ({escalaMin}–{escalaMax}).
        </p>

        {catalogo.length > 0 && (
          <select value={plantillaElegida} onChange={(e) => cargarDesdePlantilla(e.target.value)} className="w-full text-xs rounded-lg px-2 py-1.5 mb-3 border border-slate-200 outline-none">
            <option value="">📋 Cargar desde una rúbrica guardada…</option>
            {catalogo.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select>
        )}

        <div className="space-y-3 mb-4">
          {criterios.map((c, i) => (
            <div key={i} className="border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-2 mb-2">
                <input value={c.criterio} onChange={(e) => actualizarCriterio(i, e.target.value)} placeholder="Criterio a evaluar (ej: Ortografía)"
                  className="flex-1 text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
                <button onClick={() => quitarCriterio(i)} className="text-slate-300 hover:text-rose-500">🗑</button>
              </div>
              <NivelesEditor criterio={c} i={i} actualizarNivel={actualizarNivel} quitarNivel={quitarNivel} agregarNivel={agregarNivel} />
            </div>
          ))}
          <button onClick={agregarCriterio} className="text-xs text-violet-500">+ Agregar criterio</button>
        </div>

        {guardandoComoPlantilla && (
          <div className="flex gap-2 mb-3 bg-slate-50 rounded-lg p-2">
            <input value={nombrePlantilla} onChange={(e) => setNombrePlantilla(e.target.value)} placeholder="Nombre de la plantilla"
              autoFocus className="flex-1 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
            <button onClick={guardarComoPlantilla} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white">Guardar</button>
            <button onClick={() => setGuardandoComoPlantilla(false)} className="text-xs text-slate-400 px-2">✕</button>
          </div>
        )}

        <div className="flex gap-2">
          {actividad.rubrica?.length > 0 && (
            <button disabled={guardando} onClick={quitarRubrica} className="text-xs font-semibold px-3 py-2.5 rounded-lg border border-rose-200 text-rose-500">Quitar rúbrica</button>
          )}
          <button onClick={() => setGuardandoComoPlantilla(true)} className="text-xs font-semibold px-3 py-2.5 rounded-lg border border-violet-200 text-violet-600">💾 Guardar como plantilla</button>
          <button disabled={guardando} onClick={guardar} className="flex-1 text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
            {guardando ? "Guardando…" : "Guardar rúbrica"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Selector emergente para calificar una celda puntual con la rúbrica de su
// columna — aparece pegado al input de esa celda.
function CeldaConRubrica({ actividad, estudianteId, estudianteNombre, config, previo, notaSinRubrica, onGuardado, onCerrar }) {
  const [niveles, setNiveles] = useState(previo?.niveles || {});
  const [observaciones, setObservaciones] = useState(previo?.observaciones || {});
  const [guardada, setGuardada] = useState(previo?.nota ?? null); // nota ya enviada a la Planilla
  const [error, setError] = useState("");
  // Guarda la nota (escala de la Planilla) + el detalle de la rúbrica con sus observaciones.
  // Sola, en cuanto hay un nivel elegido en TODOS los criterios (o al pulsar "Guardar" aunque falten).
  const persistir = async (nv, ob, forzar) => {
    const r = calcularNotaRubrica(actividad.rubrica, nv, config);
    if (!r.completa && !forzar) return false;
    try {
      setError("");
      await onGuardado(r.nota, { rubrica: actividad.rubrica, niveles: nv, observaciones: ob, nota: r.nota });
      setGuardada(r.nota); return true;
    } catch (e) { setError("No se pudo guardar: " + e.message); return false; }
  };
  const elegir = (i, j) => { const nv = { ...niveles, [i]: j }; setNiveles(nv); persistir(nv, observaciones, false); };
  const escribirObs = (i, texto) => setObservaciones((prev) => ({ ...prev, [i]: texto }));
  const guardarYCerrar = async () => { if (await persistir(niveles, observaciones, true)) onCerrar(); };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.4)" }} onClick={onCerrar}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-4 w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-2">
          <h4 className="text-sm font-bold text-slate-800">📊 {actividad.nombre}{estudianteNombre ? ` — ${estudianteNombre}` : ""}</h4>
          <button onClick={onCerrar} className="text-slate-400">✕</button>
        </div>
        {!previo && notaSinRubrica !== null && notaSinRubrica !== undefined && guardada === null && (
          <div className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 mb-2">
            Este estudiante tiene una nota puesta sin rúbrica (<b>{notaSinRubrica}</b>, p. ej. masiva por no entrega). Si lo calificas aquí con la rúbrica, esa nota se reemplaza.
          </div>
        )}
        <RubricaGrid rubrica={actividad.rubrica} niveles={niveles} observaciones={observaciones} config={config}
          onElegir={elegir} onObservacion={escribirObs} onObservacionBlur={() => { if (guardada !== null) persistir(niveles, observaciones, false); }} />
        {error && <div className="text-xs text-rose-500 mt-2">{error}</div>}
        {guardada !== null
          ? <div className="text-xs font-semibold text-emerald-600 bg-emerald-50 rounded-lg px-3 py-2 mt-3">✔ Nota {guardada} guardada en la Planilla. El estudiante ya puede ver su rúbrica. Si cambias un nivel o una observación, se actualiza sola.</div>
          : <p className="text-[11px] text-slate-400 mt-3">Elige un nivel en cada criterio y la nota se guarda sola en la Planilla. Las observaciones se guardan al salir de la casilla.</p>}
        <div className="flex justify-end gap-2 mt-3">
          <button onClick={onCerrar} className="text-xs text-slate-500 px-3 py-2">Cerrar</button>
          <button onClick={guardarYCerrar} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white">Guardar y cerrar</button>
        </div>
      </div>
    </div>
  );
}

// Barra de «Guardar cambios» de la planilla. Vive aparte para que, al escribir notas, solo ella se repinte
// (y no toda la tabla): así puedes pasar de una casilla a otra sin esperas ni recargas.
function BarraGuardadoPlanilla({ bus, modoManual, onModo, onGuardar, onDescartar, guardando }) {
  const [n, setN] = useState(bus.map.size);
  useEffect(() => { const f = () => setN(bus.map.size); bus.subs.add(f); f(); return () => { bus.subs.delete(f); }; }, [bus]);
  useEffect(() => {
    if (!n) return undefined;
    const aviso = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [n]);
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2" style={{ position: "sticky", top: 8, zIndex: 30 }}>
      <label className="text-[11px] text-slate-500 flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1 cursor-pointer">
        <input type="checkbox" checked={modoManual} onChange={(e) => onModo(e.target.checked)} /> ✋ Guardar con botón (no automático)
      </label>
      {modoManual && n > 0 && (
        <div className="flex items-center gap-2 rounded-full px-3 py-1 shadow" style={{ background: "#fef3c7", border: "1px solid #f59e0b" }} role="status">
          <span className="text-xs font-semibold text-amber-900">● {n} cambio{n === 1 ? "" : "s"} sin guardar</span>
          <button disabled={guardando} onClick={onGuardar} className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-600 text-white disabled:opacity-60">{guardando ? "Guardando…" : "💾 Guardar cambios"}</button>
          <button disabled={guardando} onClick={onDescartar} className="text-[11px] font-semibold px-2 py-1 rounded-full border border-slate-300 text-slate-600 bg-white">Descartar</button>
        </div>
      )}
      {modoManual && n === 0 && <span className="text-[11px] text-slate-400">Escribe las notas con calma y pulsa «Guardar cambios» al terminar. Con Enter bajas a la siguiente casilla.</span>}
    </div>
  );
}

function Planilla({ materiaId, config, categorias, estudiantes, gradoId, grados, periodo, materias, onCambioCategorias, estudianteDestacadoId }) {
  const [actividades, setActividades] = useState([]);
  const [valores, setValores] = useState({});
  const [observaciones, setObservaciones] = useState({});
  const [xpMapa, setXpMapa] = useState({});
  const [cargando, setCargando] = useState(true);
  // Guardado manual: las notas escritas quedan «pendientes» (sin tocar el servidor ni repintar la tabla) hasta pulsar Guardar.
  const bus = useRef({ map: new Map(), subs: new Set() }).current;
  const [modoManual, setModoManualEstado] = useState(() => { try { return localStorage.getItem("codice_planilla_manual") !== "0"; } catch { return true; } });
  const setModoManual = (v) => { setModoManualEstado(v); try { localStorage.setItem("codice_planilla_manual", v ? "1" : "0"); } catch { /* sin almacenamiento */ } };
  const [guardandoPend, setGuardandoPend] = useState(false);
  const avisarBus = () => bus.subs.forEach((f) => f());
  const [modalAbierto, setModalAbierto] = useState(false);
  const [actividadEditar, setActividadEditar] = useState(null);
  const [importarMoodleAbierto, setImportarMoodleAbierto] = useState(false);
  const [notaMasivaAbierta, setNotaMasivaAbierta] = useState(false);
  const [observacionMasivaAbierta, setObservacionMasivaAbierta] = useState(false);
  const [reinoFiltro, setReinoFiltro] = useState("Todos");
  const [soloPerdiendo, setSoloPerdiendo] = useState(false);
  const [pasoTablaAbierto, setPasoTablaAbierto] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionando, setSeleccionando] = useState(false);
  const [seleccionadas, setSeleccionadas] = useState([]);
  const [finalesGuardados, setFinalesGuardados] = useState([]);
  const [editandoFinal, setEditandoFinal] = useState(null); // estudianteId
  const [valorFinalTemp, setValorFinalTemp] = useState("");
  const [copiarColumnasAbierto, setCopiarColumnasAbierto] = useState(false);
  const [copiarPlanillaAbierto, setCopiarPlanillaAbierto] = useState(false);
  const [menuHerramientasAbierto, setMenuHerramientasAbierto] = useState(false);
  const [rubricaColumnaAbierta, setRubricaColumnaAbierta] = useState(null); // actividad
  const [asistNotaAbierta, setAsistNotaAbierta] = useState(null); // { actividad? }
  const [asistMatrizAbierta, setAsistMatrizAbierta] = useState(false);
  const [bonoAbierto, setBonoAbierto] = useState(false);
  const [bonoCfg, setBonoCfg] = useState(null);
  const [bonosMapa, setBonosMapa] = useState({});
  const [celdaRubricaAbierta, setCeldaRubricaAbierta] = useState(null); // { actividad, estudianteId }
  const [resultadosRubrica, setResultadosRubrica] = useState({}); // { actividadId: { estudianteId: resultado } }

  // Cada carga lleva un número: si mientras llega una respuesta ya se pidió otro periodo, la vieja se descarta
  // (en conexiones lentas, como una tableta, la respuesta del Periodo 1 llegaba tarde y pisaba al Periodo 3).
  const cargaN = useRef(0);
  const cargar = async () => {
    const mi = ++cargaN.current;
    const vigente = () => mi === cargaN.current;
    setCargando(true);
    const acts = await api.fetchActividades(materiaId, gradoId, periodo);
    if (!vigente()) return;
    const valoresRows = await api.fetchValores(acts.map((a) => a.id));
    if (!vigente()) return;
    setActividades(acts);
    const valMap = {};
    const obsMap = {};
    const rubMap = {};
    valoresRows.forEach((v) => {
      if (v.rubrica_resultado) { rubMap[v.actividad_id] = rubMap[v.actividad_id] || {}; rubMap[v.actividad_id][v.estudiante_id] = v.rubrica_resultado; }
      valMap[v.actividad_id] = valMap[v.actividad_id] || {}; valMap[v.actividad_id][v.estudiante_id] = v.valor;
      if (v.observacion) { obsMap[v.actividad_id] = obsMap[v.actividad_id] || {}; obsMap[v.actividad_id][v.estudiante_id] = v.observacion; }
    });
    setValores(valMap);
    setObservaciones(obsMap);
    setResultadosRubrica(rubMap);
    const categoriasGam = [...new Set(acts.filter((a) => a.es_automatica).map((a) => a.gam_categoria))];
    // lo que no depende de lo demás se pide a la vez (antes era uno tras otro)
    const [xp, finales, bono] = await Promise.all([
      categoriasGam.length > 0 ? api.fetchXpPorCategoria(estudiantes.map((s) => s.id), categoriasGam).catch(() => ({})) : Promise.resolve({}),
      api.fetchNotasFinales(materiaId),
      api.fetchBonosPlanilla(materiaId, periodo, estudiantes).catch(() => null),
    ]);
    if (!vigente()) return;
    setXpMapa(xp);
    setFinalesGuardados(finales.filter((f) => f.periodo === periodo));
    if (bono) { setBonoCfg(bono.cfg); setBonosMapa(bono.bonos); } else { setBonoCfg(null); setBonosMapa({}); }
    setCargando(false);
  };
  useEffect(() => { cargar(); }, [materiaId, gradoId, periodo, estudiantes.length]);
  useEffect(() => { setReinoFiltro("Todos"); }, [gradoId]);
  useEffect(() => { setSeleccionando(false); setSeleccionadas([]); }, [materiaId, periodo]);

  const reinos = useMemo(() => {
    const set = new Set(estudiantes.map((s) => s.reino_actual || s.reino_original || "Sin grupo"));
    return ["Todos", ...Array.from(set)];
  }, [estudiantes]);

  const valorDeActividad = (actividad, estudianteId) => {
    if (actividad.es_automatica) {
      const xp = xpMapa[estudianteId]?.[actividad.gam_categoria] || 0;
      return notaAutomatica(xp, actividad.xp_meta, config);
    }
    return valores[actividad.id]?.[estudianteId] ?? null;
  };

  const guardarValorManual = async (actividadId, estudianteId, valorTexto) => {
    const v = valorTexto === "" ? null : Math.max(config.escala_min, Math.min(config.nota_maxima, parseFloat(valorTexto)));
    await api.setValor(actividadId, estudianteId, v);
    setValores((prev) => ({ ...prev, [actividadId]: { ...(prev[actividadId] || {}), [estudianteId]: v } }));
  };

  // --- guardado manual de notas ---
  const marcarPendiente = (actividadId, estudianteId, texto, original, el) => {
    const clave = `${actividadId}|${estudianteId}`;
    const igual = String(texto).trim() === String(original ?? "").trim();
    if (igual) {
      bus.map.delete(clave);
      if (el) { el.style.boxShadow = ""; el.removeAttribute("data-pend"); }
    } else {
      bus.map.set(clave, { actividadId, estudianteId, texto, original, el });
      if (el) { el.style.boxShadow = "0 0 0 2px #f59e0b"; el.setAttribute("data-pend", "1"); }
    }
    avisarBus();
  };
  const limpiarEl = (el) => { if (el) { el.style.boxShadow = ""; el.removeAttribute("data-pend"); } };
  const guardarPendientes = async () => {
    const lista = [...bus.map.entries()];
    if (!lista.length) return;
    setGuardandoPend(true);
    const guardados = []; let fallos = 0;
    for (let i = 0; i < lista.length; i += 6) {
      const tanda = lista.slice(i, i + 6);
      const res = await Promise.allSettled(tanda.map(([, p]) => {
        const num = String(p.texto).trim() === "" ? null : Math.max(config.escala_min, Math.min(config.nota_maxima, parseFloat(p.texto)));
        if (num !== null && Number.isNaN(num)) return Promise.reject(new Error("Nota no válida"));
        return api.setValor(p.actividadId, p.estudianteId, num).then(() => num);
      }));
      res.forEach((r, k) => {
        const [clave, p] = tanda[k];
        if (r.status === "fulfilled") { guardados.push({ ...p, num: r.value }); bus.map.delete(clave); limpiarEl(p.el); } else { fallos++; }
      });
    }
    if (guardados.length) {
      setValores((prev) => {
        const nuevo = { ...prev };
        guardados.forEach((g) => { nuevo[g.actividadId] = { ...(nuevo[g.actividadId] || {}), [g.estudianteId]: g.num }; });
        return nuevo;
      });
    }
    avisarBus(); setGuardandoPend(false);
    if (fallos) alert(`${guardados.length} nota(s) guardadas, pero ${fallos} no se pudieron guardar (siguen marcadas en amarillo). Revisa tu conexión y pulsa «Guardar cambios» otra vez.`);
  };
  const descartarPendientes = () => {
    if (!confirm("¿Descartar las notas que no has guardado?")) return;
    bus.map.forEach((p) => { if (p.el) { p.el.value = p.original ?? ""; limpiarEl(p.el); } });
    bus.map.clear(); avisarBus();
  };
  const siguienteCasilla = (e, actividadId) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const fila = e.target.closest("tr"); let sig = fila?.nextElementSibling;
    while (sig) { const c = sig.querySelector(`input[data-col="${actividadId}"]`); if (c) { c.focus(); c.select(); return; } sig = sig.nextElementSibling; }
  };

  const aplicarNotaMasiva = (actividadId, estudianteIds, valor) => {
    setValores((prev) => {
      const nuevo = { ...(prev[actividadId] || {}) };
      estudianteIds.forEach((id) => { nuevo[id] = valor; });
      return { ...prev, [actividadId]: nuevo };
    });
  };

  const aplicarObservacionMasiva = (actividadId, estudianteIds, texto) => {
    setObservaciones((prev) => {
      const nuevo = { ...(prev[actividadId] || {}) };
      estudianteIds.forEach((id) => { nuevo[id] = texto; });
      return { ...prev, [actividadId]: nuevo };
    });
  };

  // Si el docente ya fijó manualmente la nota final de este periodo, esa manda;
  // si no, se muestra el cálculo automático de siempre (como preview, hasta que se guarde).
  const notaManual = (estudianteId) => finalesGuardados.find((f) => f.estudiante_id === estudianteId)?.nota;

  const notaFinalCalculada = (estudianteId) => {
    const porCategoria = {};
    actividades.forEach((a) => {
      const v = valorDeActividad(a, estudianteId);
      if (v === null || v === undefined) return;
      porCategoria[a.categoria_id] = porCategoria[a.categoria_id] || [];
      porCategoria[a.categoria_id].push(v);
    });
    const base = notaFinalPonderada(porCategoria, categorias);
    return aplicarBono(base, bonosMapa[estudianteId] || 0, config.nota_maxima);
  };

  const notaFinal = (estudianteId) => {
    const manual = notaManual(estudianteId);
    return manual !== undefined && manual !== null ? manual : notaFinalCalculada(estudianteId);
  };

  const estudiantesVisiblesPorReino = estudiantes.filter((s) => reinoFiltro === "Todos" || (s.reino_actual || s.reino_original) === reinoFiltro);
  const estudiantesVisiblesPerdiendo = soloPerdiendo
    ? estudiantesVisiblesPorReino.filter((s) => { const n = notaFinal(s.id); return n !== null && n !== undefined && n < config.nota_minima; })
    : estudiantesVisiblesPorReino;
  const estudiantesVisibles = busqueda.trim()
    ? estudiantesVisiblesPerdiendo.filter((s) => s.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()))
    : estudiantesVisiblesPerdiendo;

  const esManual = (estudianteId) => {
    const manual = notaManual(estudianteId);
    return manual !== undefined && manual !== null;
  };

  const guardarNotaFinalManual = async (estudianteId) => {
    const valor = valorFinalTemp.trim() === "" ? null : parseFloat(valorFinalTemp.replace(",", "."));
    if (valorFinalTemp.trim() !== "" && (isNaN(valor) || valor < config.escala_min || valor > config.nota_maxima)) {
      alert(`La nota debe estar entre ${config.escala_min} y ${config.nota_maxima}.`);
      return;
    }
    if (valor === null) {
      await api.eliminarNotaFinalPeriodo(materiaId, estudianteId, periodo);
    } else {
      await api.guardarNotaFinal(materiaId, estudianteId, periodo, valor);
    }
    setEditandoFinal(null);
    cargar();
  };

  const quitarNotaManual = async (estudianteId) => {
    if (!confirm("¿Quitar el valor manual y volver a mostrar el cálculo automático/en vivo? (esto no borra las notas de las actividades, solo el valor fijado a mano)")) return;
    await api.eliminarNotaFinalPeriodo(materiaId, estudianteId, periodo);
    cargar();
  };

  const eliminarAct = async (id) => { if (!confirm("¿Eliminar esta actividad?")) return; await api.eliminarActividad(id); cargar(); };

  // Agrupa las actividades por categoría (contiguas, en el orden de las categorías)
  // para poder pintar una franja de color por grupo en el encabezado de la Planilla.
  const gruposCategoria = categorias
    .map((cat) => ({ id: cat.id, nombre: cat.nombre, color: colorCategoria(cat.nombre), items: actividades.filter((a) => a.categoria_id === cat.id) }))
    .filter((g) => g.items.length > 0);
  const idsAgrupados = new Set(gruposCategoria.flatMap((g) => g.items.map((a) => a.id)));
  const sinCategoria = actividades.filter((a) => !idsAgrupados.has(a.id));
  if (sinCategoria.length > 0) gruposCategoria.push({ id: "otras", nombre: "Otras", color: "#94A3B8", items: sinCategoria });
  const actividadesOrdenadas = gruposCategoria.flatMap((g) => g.items);
  const colorPorActividad = {};
  gruposCategoria.forEach((g) => g.items.forEach((a) => { colorPorActividad[a.id] = g.color; }));

  // ¿Cuántos estudiantes tienen nota en cada columna? (las automáticas se calculan solas)
  const conteoNotas = {};
  actividades.forEach((a) => { conteoNotas[a.id] = Object.values(valores[a.id] || {}).filter((v) => v !== null && v !== undefined && v !== "").length; });
  const esVacia = (a) => !a.es_automatica && conteoNotas[a.id] === 0;
  const vacias = actividadesOrdenadas.filter(esVacia);
  const [modificarAbierto, setModificarAbierto] = useState(false);

  const toggleSeleccion = (id) => {
    setSeleccionadas((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const eliminarSeleccionadas = async () => {
    if (seleccionadas.length === 0) return;
    const conNotas = actividadesOrdenadas.filter((a) => seleccionadas.includes(a.id) && !esVacia(a) && !a.es_automatica);
    const aviso = conNotas.length ? `\n\n⚠️ ${conNotas.length} de ellas TIENEN NOTAS y esas notas se perderán:\n· ${conNotas.slice(0, 8).map((a) => `${a.nombre} (${conteoNotas[a.id]} notas)`).join("\n· ")}${conNotas.length > 8 ? "\n· …" : ""}` : "\n\nTodas están vacías (sin notas).";
    if (!confirm(`¿Eliminar ${seleccionadas.length} columna${seleccionadas.length === 1 ? "" : "s"}? Esta acción no se puede deshacer.${aviso}`)) return;
    for (const id of seleccionadas) { await api.eliminarActividad(id); }
    setSeleccionadas([]);
    setSeleccionando(false);
    cargar();
  };

  return (
    <div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-3 mb-3">
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="🔍 Buscar estudiante…"
            className="text-sm rounded-lg px-3 py-1.5 border border-slate-200 outline-none w-48" />

          <PasoMenu titulo="Grupo" Icono={Users} abierto={pasoTablaAbierto === "grupo"}
            resumen={reinoFiltro === "Todos" ? "Todos los grupos" : reinoFiltro}
            onAbrir={() => setPasoTablaAbierto(pasoTablaAbierto === "grupo" ? null : "grupo")} onCerrar={() => setPasoTablaAbierto(null)}>
            <div className="flex flex-col gap-1 min-w-[180px]">
              {reinos.map((r) => (
                <button key={r} onClick={() => { setReinoFiltro(r); setPasoTablaAbierto(null); }}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold ${reinoFiltro === r ? "bg-violet-50 text-violet-700" : "text-slate-600 hover:bg-slate-50"}`}>
                  <Users size={12} />{r === "Todos" ? "Todos los grupos" : r}
                </button>
              ))}
              <div className="border-t border-slate-200 my-1" />
              <label className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                <input type="checkbox" checked={soloPerdiendo} onChange={(e) => setSoloPerdiendo(e.target.checked)} />
                Ver solo quienes van perdiendo
              </label>
            </div>
          </PasoMenu>

          <div className="text-xs text-slate-400 ml-auto">{actividades.length} actividad{actividades.length === 1 ? "" : "es"} · {estudiantesVisibles.length} estudiante{estudiantesVisibles.length === 1 ? "" : "s"}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <ChipCal Icono={Edit} onClick={() => setNotaMasivaAbierta(true)}>Nota masiva</ChipCal>
          <ChipCal Icono={FileText} onClick={() => setObservacionMasivaAbierta(true)}>Observación masiva</ChipCal>
          {!seleccionando && <ChipCal onClick={() => setSeleccionando(true)}>☑️ Seleccionar columnas</ChipCal>}

          {seleccionando ? (
            <>
              <ChipCal onClick={() => setSeleccionadas(vacias.map((a) => a.id))}>⚪ Seleccionar vacías ({vacias.length})</ChipCal>
              <ChipCal onClick={() => setSeleccionadas(actividadesOrdenadas.map((a) => a.id))}>☑️ Todas</ChipCal>
              <ChipCal onClick={() => setSeleccionadas([])}>Ninguna</ChipCal>
              <button onClick={() => setModificarAbierto(true)} disabled={seleccionadas.length === 0}
                className="text-xs font-semibold px-3 py-2 rounded-xl bg-violet-500 text-white disabled:opacity-40">
                ✎ Modificar {seleccionadas.length > 0 ? `(${seleccionadas.length})` : ""}
              </button>
              <button onClick={eliminarSeleccionadas} disabled={seleccionadas.length === 0}
                className="text-xs font-semibold px-3 py-2 rounded-xl bg-rose-500 text-white disabled:opacity-40">
                🗑 Eliminar {seleccionadas.length > 0 ? `(${seleccionadas.length})` : ""}
              </button>
              <ChipCal onClick={() => { setSeleccionando(false); setSeleccionadas([]); }}>Cancelar</ChipCal>
            </>
          ) : (
            <div className="relative">
              <ChipCal onClick={() => setMenuHerramientasAbierto((v) => !v)}>⋯ Más acciones</ChipCal>
              <MenuTarjetas abierto={menuHerramientasAbierto} onCerrar={() => setMenuHerramientasAbierto(false)} alinear="left" opciones={[
                { emoji: "🗓️", label: "Ver asistencia por fechas (retardos y faltas)", onClick: () => setAsistMatrizAbierta(true) },
                { emoji: "📋", label: "Nota actitudinal desde la asistencia", onClick: () => setAsistNotaAbierta({}) },
                { emoji: "⭐", label: "Bono de participación (con tope)", onClick: () => setBonoAbierto(true) },
                { separador: true },
                { Icono: Archive, label: "Copiar columnas de otra materia", onClick: () => setCopiarColumnasAbierto(true) },
                { Icono: FileText, label: "Copiar planilla a otro curso", onClick: () => setCopiarPlanillaAbierto(true) },
                { Icono: Archive, label: "Importar de Moodle/Excel", onClick: () => setImportarMoodleAbierto(true) },
                { separador: true },
                { emoji: "☑️", label: "Seleccionar columnas (modificar o borrar)", onClick: () => setSeleccionando(true) },
              ]} />
            </div>
          )}
        </div>
      </div>
      <BarraGuardadoPlanilla bus={bus} modoManual={modoManual} onModo={setModoManual} onGuardar={guardarPendientes} onDescartar={descartarPendientes} guardando={guardandoPend} />
      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : (
        <div className="bg-white rounded-2xl overflow-x-auto" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
          <table className="w-full text-xs" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-20 bg-[#f7faf8]"></th>
                {gruposCategoria.map((g) => (
                  <th key={g.id} colSpan={g.items.length} className="sticky top-0 z-10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white"
                    style={{ background: g.color }}>
                    {g.nombre}
                  </th>
                ))}
                <th className="sticky top-0 z-10 bg-[#f7faf8]"></th>
              </tr>
              <tr>
                <th className="sticky left-0 top-0 z-20 bg-[#f7faf8] text-left px-3 py-2 border-b border-slate-200 min-w-[220px]">Estudiante</th>
                {actividadesOrdenadas.map((a) => (
                  <th key={a.id} className={`sticky top-0 z-10 px-3 py-2 border-b border-slate-200 min-w-[110px] ${seleccionando && seleccionadas.includes(a.id) ? "bg-rose-50" : ""}`}
                    style={!seleccionando ? { background: `${colorPorActividad[a.id]}14` } : {}}>
                    <div className="flex items-center justify-center gap-1" title={[a.fecha, a.descripcion ? textoPlano(a.descripcion) : null].filter(Boolean).join(" — ") || undefined}>
                      {seleccionando && (
                        <input type="checkbox" checked={seleccionadas.includes(a.id)} onChange={() => toggleSeleccion(a.id)} />
                      )}
                      {a.es_automatica && <span title="Automática">⚡</span>}
                      {a.grupo_vinculo && !seleccionando && (
                        <button title="Vinculada con otra materia: sus notas se replican solas. Clic para desvincular."
                          onClick={async () => { if (confirm(`¿Desvincular "${a.nombre}"? Dejará de replicar sus notas con la otra materia (las notas actuales se conservan).`)) { await desvincularColumna(a.id); cargar(); } }}>🔗</button>
                      )}
                      <span>{a.nombre}</span>
                      {a.fecha && <span className="text-[9px] text-slate-400 font-normal">({a.fecha.slice(5)})</span>}
                      {!a.es_automatica && (
                        <span className={`text-[9px] font-bold rounded-full px-1.5 py-0.5 ${conteoNotas[a.id] === 0 ? "bg-slate-200 text-slate-500" : "bg-emerald-100 text-emerald-700"}`}
                          title={conteoNotas[a.id] === 0 ? "Sin notas: se puede borrar sin perder nada" : `${conteoNotas[a.id]} nota(s) cargada(s)`}>
                          {conteoNotas[a.id] === 0 ? "⚪ vacía" : `🟢 ${conteoNotas[a.id]}`}
                        </span>
                      )}
                      {!seleccionando && (
                        <>
                          {!a.es_automatica && (
                            <button onClick={() => setRubricaColumnaAbierta(a)} className={a.rubrica?.length > 0 ? "text-violet-500" : "text-slate-400"} title="Calificar esta columna con rúbrica">📊</button>
                          )}
                          {!a.es_automatica && (
                            <button onClick={() => setAsistNotaAbierta({ actividad: a })} className={a.config_auto?.asistencia ? "text-emerald-500" : "text-slate-300"} title="Poner esta columna con la nota de asistencia">📋</button>
                          )}
                          <button onClick={() => { setActividadEditar(a); setModalAbierto(true); }} className="text-slate-400">✎</button>
                          <button onClick={() => eliminarAct(a.id)} className="text-slate-400">✕</button>
                        </>
                      )}
                    </div>
                  </th>
                ))}
                <th className="sticky top-0 z-10 px-3 py-2 border-b border-slate-200 bg-[#f7faf8]">Nota Final</th>
              </tr>
            </thead>
            <tbody>
              {estudiantesVisibles.map((s, idx) => {
                const final = notaFinal(s.id);
                const nuevoGrado = esGrupoMixto(gradoId) && s.grado_id != null && (idx === 0 || estudiantesVisibles[idx - 1].grado_id !== s.grado_id);
                const banda = bandaDesempeno(final, config);
                const destacado = estudianteDestacadoId && s.id === estudianteDestacadoId;
                return (
                  <React.Fragment key={s.id}>
                  {nuevoGrado && <tr><td colSpan={200} className="text-left px-3 py-1 text-[11px] font-extrabold tracking-wide uppercase" style={{ background: "#EDE9FE", color: "#5B21B6" }}>Grado {s.grado_id}</td></tr>}
                  <tr ref={destacado ? (el) => el?.scrollIntoView({ behavior: "smooth", block: "center" }) : null}
                    className={destacado ? "bg-amber-100" : "odd:bg-white even:bg-[#f7faf8]"}
                    style={destacado ? { boxShadow: "inset 0 0 0 2px #F59E0B" } : undefined}>
                    <td className="sticky left-0 bg-inherit text-left px-3 py-2 font-medium text-slate-700 min-w-[220px]"><MiniAvatarCal estudiante={s} />{esGrupoMixto(gradoId) && s.grado_id != null ? <span className="text-[10px] font-bold rounded px-1 mr-1.5" style={{ background: "#EDE9FE", color: "#5B21B6" }}>{s.grado_id}</span> : null}{s.nombre} <InclusionBadge estudiante={s} size="text-xs" /></td>
                    {actividadesOrdenadas.map((a) => {
                      const v = valorDeActividad(a, s.id);
                      const b = bandaDesempeno(v, config);
                      const tinte = `${colorPorActividad[a.id]}0A`;
                      if (a.es_automatica) {
                        return <td key={a.id} className="text-center px-3 py-2" style={{ color: b.color, fontWeight: 600, background: tinte }}>{v}</td>;
                      }
                      return (
                        <td key={a.id} className="text-center px-3 py-2" style={{ background: tinte }}>
                          <div className="flex items-center justify-center gap-0.5">
                            {a.rubrica?.length > 0 ? (
                              <button onClick={() => setCeldaRubricaAbierta({ actividad: a, estudianteId: s.id })}
                                style={v !== null && v !== undefined ? { color: b.color, borderColor: b.color, background: `${b.color}11`, fontWeight: 700 } : {}}
                                className={"w-14 text-center text-xs rounded px-1 py-1 border " + (v !== null && v !== undefined && !resultadosRubrica[a.id]?.[s.id] ? "border-dashed border-slate-400" : "border-slate-200")}
                                title={v !== null && v !== undefined && !resultadosRubrica[a.id]?.[s.id] ? "Nota puesta sin rúbrica (masiva/manual). Clic para calificar con la rúbrica." : undefined}>
                                {v ?? "📊"}
                              </button>
                            ) : (
                              <input type="number" step="0.1" data-col={a.id} defaultValue={bus.map.get(`${a.id}|${s.id}`)?.texto ?? v ?? ""}
                                onChange={modoManual ? (e) => marcarPendiente(a.id, s.id, e.target.value, v, e.target) : undefined}
                                onBlur={modoManual ? undefined : (e) => guardarValorManual(a.id, s.id, e.target.value)}
                                onKeyDown={(e) => siguienteCasilla(e, a.id)}
                                style={{ ...(v !== null && v !== undefined ? { color: b.color, borderColor: b.color, background: `${b.color}11`, fontWeight: 700 } : {}), ...(bus.map.has(`${a.id}|${s.id}`) ? { boxShadow: "0 0 0 2px #f59e0b" } : {}) }}
                                className="w-14 text-center text-xs rounded px-1 py-1 border border-slate-200 outline-none" />
                            )}
                            {observaciones[a.id]?.[s.id] && (
                              <span title={observaciones[a.id][s.id]} className="text-[10px] cursor-help">📝</span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td className="text-center px-3 py-2 font-bold" style={{ color: banda.color }}>
                      {editandoFinal === s.id ? (
                        <div className="flex items-center justify-center gap-1">
                          <input autoFocus type="text" inputMode="decimal" value={valorFinalTemp} onChange={(e) => setValorFinalTemp(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") guardarNotaFinalManual(s.id); if (e.key === "Escape") setEditandoFinal(null); }}
                            className="w-14 text-center text-xs rounded px-1 py-0.5 border border-violet-300 outline-none font-normal" />
                          <button onClick={() => guardarNotaFinalManual(s.id)} className="text-emerald-500 text-xs">✔</button>
                          <button onClick={() => setEditandoFinal(null)} className="text-slate-400 text-xs">✕</button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1 group cursor-pointer"
                          onClick={() => { setEditandoFinal(s.id); setValorFinalTemp(final !== null && final !== undefined ? String(final) : ""); }}
                          title={esManual(s.id) ? "Nota fijada manualmente — clic para editar" : "Clic para fijar manualmente"}>
                          <span>{final ?? "—"}</span>
                          {!esManual(s.id) && final != null && (bonosMapa[s.id] || 0) > 0 && (
                            <span className="text-[9px] text-violet-500 font-semibold" title="Incluye bono de participación">+{bonosMapa[s.id]}</span>
                          )}
                          {esManual(s.id) ? (
                            <span className="text-violet-400 text-[10px]" title="Valor manual (no calculado)">✎</span>
                          ) : (
                            <span className="text-slate-300 text-[10px] opacity-0 group-hover:opacity-100">✎</span>
                          )}
                        </div>
                      )}
                      {esManual(s.id) && editandoFinal !== s.id && (
                        <button onClick={() => quitarNotaManual(s.id)} className="block mx-auto text-[9px] text-slate-400 hover:text-rose-500 font-normal mt-0.5">quitar manual</button>
                      )}
                    </td>
                  </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {modalAbierto && (
        <ActividadModal materiaId={materiaId} gradoId={gradoId} periodo={periodo} categorias={categorias} editar={actividadEditar}
          onClose={() => setModalAbierto(false)} onGuardada={() => { setModalAbierto(false); cargar(); }} />
      )}
      {importarMoodleAbierto && (
        <ImportarMoodleModal materiaId={materiaId} gradoId={gradoId} periodo={periodo} categorias={categorias} periodos={periodosDe(config)} estudiantes={estudiantes}
          onClose={() => setImportarMoodleAbierto(false)} onImportado={cargar} />
      )}
      {notaMasivaAbierta && (
        <NotaMasivaModal actividades={actividades} estudiantesVisibles={estudiantesVisibles} reinoFiltro={reinoFiltro} valorDeActividad={valorDeActividad} resultadosRubrica={resultadosRubrica}
          onClose={() => setNotaMasivaAbierta(false)} onAplicado={aplicarNotaMasiva} />
      )}
      {observacionMasivaAbierta && (
        <ObservacionMasivaModal actividades={actividades} estudiantesVisibles={estudiantesVisibles} valorDeActividad={valorDeActividad}
          onClose={() => setObservacionMasivaAbierta(false)} onAplicado={aplicarObservacionMasiva} />
      )}
      {bonoAbierto && (
        <BonoParticipacionModal materiaId={materiaId} periodo={periodo} cfg={bonoCfg} estudiantes={estudiantes} bonos={bonosMapa} config={config}
          onClose={() => setBonoAbierto(false)} onGuardado={() => { setBonoAbierto(false); cargar(); }} />
      )}
      {asistMatrizAbierta && (
        <AsistenciaMatrizModal materiaId={materiaId} gradoId={gradoId} materias={materias} estudiantes={estudiantes}
          nombreCurso={"Curso " + ((grados.find((g) => g.id === gradoId) || {}).nombre || gradoId)} onClose={() => setAsistMatrizAbierta(false)} />
      )}
      {asistNotaAbierta && (
        <AsistenciaNotaModal materiaId={materiaId} gradoId={gradoId} periodo={periodo} categorias={categorias} actividades={actividades}
          estudiantes={estudiantes} config={config} actividadInicial={asistNotaAbierta.actividad}
          onClose={() => setAsistNotaAbierta(null)} onAplicado={cargar} />
      )}
      {modificarAbierto && (
        <ModificarColumnasModal ids={seleccionadas} actividades={actividades} categorias={categorias} periodos={periodosDe(config)} periodoActual={periodo}
          onClose={() => setModificarAbierto(false)} onListo={() => { setModificarAbierto(false); setSeleccionadas([]); setSeleccionando(false); cargar(); }} />
      )}
      {copiarColumnasAbierto && (
        <CopiarColumnasModal materiaDestinoId={materiaId} gradoId={gradoId} grados={grados} periodos={periodosDe(config)} categoriasDestino={categorias} materias={materias} estudiantes={estudiantes}
          onClose={() => setCopiarColumnasAbierto(false)} onCopiado={cargar} />
      )}
      {copiarPlanillaAbierto && (
        <CopiarPlanillaOtroCursoModal materiaId={materiaId} gradoId={gradoId} grados={grados} periodo={periodo} periodos={periodosDe(config)}
          onClose={() => setCopiarPlanillaAbierto(false)} onCopiado={() => {}} />
      )}
      {rubricaColumnaAbierta && (
        <RubricaActividadModal actividad={rubricaColumnaAbierta} config={config}
          onClose={() => setRubricaColumnaAbierta(null)} onGuardada={() => { setRubricaColumnaAbierta(null); cargar(); }} />
      )}
      {celdaRubricaAbierta && (
        <CeldaConRubrica actividad={celdaRubricaAbierta.actividad} estudianteId={celdaRubricaAbierta.estudianteId} config={config}
          estudianteNombre={(estudiantes.find((x) => x.id === celdaRubricaAbierta.estudianteId) || {}).nombre}
          previo={resultadosRubrica[celdaRubricaAbierta.actividad.id]?.[celdaRubricaAbierta.estudianteId]}
          notaSinRubrica={valores[celdaRubricaAbierta.actividad.id]?.[celdaRubricaAbierta.estudianteId]}
          onGuardado={async (nota, resultado) => {
            const { actividad: act, estudianteId: eid } = celdaRubricaAbierta;
            await guardarValorManual(act.id, eid, String(nota));
            await guardarResultadoRubrica(act.id, eid, resultado);
            setResultadosRubrica((prev) => ({ ...prev, [act.id]: { ...(prev[act.id] || {}), [eid]: resultado } }));
          }}
          onCerrar={() => setCeldaRubricaAbierta(null)} />
      )}
    </div>
  );
}

// ==== INICIO INCUMPLIMIENTOS ====
// Lo que se imprime va en un portal directo sobre <body> (como las
// planeaciones y las actas): la hoja de estilos global oculta todo lo demás
// al imprimir. Sale en hoja horizontal para que quepan las dos firmas.
function ImpresionApaisada({ children }) {
  return createPortal(<div className="print-only print-horizontal">{children}</div>, document.body);
}

// Un solo documento por grado (todos sus cursos) con los estudiantes que no
// presentaron ni nivelaron — los que en Boletín / Nivelación quedan en
// "Sin marcar" — para dejar constancia con firmas.
function IncumplimientosGradoModal({ grados, gradoId, onClose }) {
  const niveles = agruparPorNivel(grados);
  const [nivel, setNivel] = useState(nivelYCurso(gradoId).nivel);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [institucion, setInstitucion] = useState(null);
  const [docente, setDocente] = useState("");

  useEffect(() => {
    Promise.all([api.fetchInstitucion(), api.fetchMiPerfil()])
      .then(([i, p]) => { setInstitucion(i); setDocente(p?.nombre || ""); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let cancelado = false;
    const cursos = niveles.find((n) => String(n.nivel) === String(nivel))?.cursos || [];
    setDatos(null); setError("");
    api.fetchIncumplimientosNivelacion(cursos.map((c) => c.id))
      .then((d) => { if (!cancelado) setDatos(d); })
      .catch((e) => { if (!cancelado) setError(e.message); });
    return () => { cancelado = true; };
  }, [nivel]);

  const fecha = new Date().toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
  const totalRegistros = datos ? datos.reduce((a, d) => a + d.items.length, 0) : 0;
  const celda = { border: "1px solid #334155", padding: "6px 8px", verticalAlign: "top", fontSize: 11 };
  const encabezado = { ...celda, background: "#e8f1ed", fontWeight: 700, textAlign: "left", verticalAlign: "middle" };

  const documento = datos && datos.length > 0 && (
    <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", color: "#111827" }}>
      <div style={{ textAlign: "center", marginBottom: 10, borderBottom: "2px solid #1d2925", paddingBottom: 8 }}>
        {institucion?.logo_url && <img src={institucion.logo_url} alt="Logo" style={{ maxHeight: 50, margin: "0 auto 4px", display: "block" }} />}
        <div style={{ fontSize: 16, fontWeight: 700 }}>{institucion?.nombre}</div>
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4, textTransform: "uppercase", letterSpacing: "0.04em" }}>Registro de incumplimiento académico — nivelaciones sin presentar</div>
        <div style={{ fontSize: 12, marginTop: 2 }}>Grado {nivel}° · {fecha}</div>
      </div>
      <p style={{ fontSize: 11, lineHeight: 1.45, margin: "0 0 10px" }}>
        Se deja constancia de que los estudiantes relacionados a continuación no presentaron ni superaron la nivelación de las áreas y periodos indicados, dentro de los plazos establecidos por la institución. Con su firma, el estudiante y su acudiente manifiestan que fueron informados de esta situación.
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...encabezado, width: "4%" }}>N°</th>
            <th style={{ ...encabezado, width: "7%" }}>Curso</th>
            <th style={{ ...encabezado, width: "24%" }}>Estudiante</th>
            <th style={{ ...encabezado, width: "25%" }}>Área y periodo pendiente</th>
            <th style={{ ...encabezado, width: "20%" }}>Firma del estudiante</th>
            <th style={{ ...encabezado, width: "20%" }}>Firma del acudiente</th>
          </tr>
        </thead>
        <tbody>
          {datos.map((d, i) => (
            <tr key={d.estudiante.id} style={{ breakInside: "avoid", pageBreakInside: "avoid" }}>
              <td style={celda}>{i + 1}</td>
              <td style={celda}>{d.estudiante.grado_id}</td>
              <td style={celda}>{d.estudiante.nombre}</td>
              <td style={celda}>
                {d.items.map((it, k) => <div key={k}>{it.materia} · Periodo {it.periodo} · nota {Number(it.nota).toFixed(1)}</div>)}
              </td>
              <td style={{ ...celda, height: 46 }}></td>
              <td style={celda}></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 40, marginTop: 30, fontSize: 11, breakInside: "avoid", pageBreakInside: "avoid" }}>
        <div style={{ flex: 1 }}>
          <div style={{ borderTop: "1px solid #334155", paddingTop: 4 }}>Docente: {docente || "—"}</div>
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ borderTop: "1px solid #334155", paddingTop: 4 }}>Coordinación / Rectoría</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-5xl max-h-[88vh] overflow-y-auto shadow-xl">
          <div className="flex justify-between items-start gap-3 mb-3">
            <div>
              <h3 className="font-bold text-slate-800">🖨️ Registro de incumplimiento — nivelaciones sin presentar</h3>
              <p className="text-xs text-slate-400 mt-0.5">Un solo documento por grado, con los estudiantes que perdieron un periodo cerrado y quedaron en "Sin marcar" en tus materias, para que firmen.</p>
            </div>
            <button onClick={onClose} className="text-slate-400 shrink-0">✕</button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mb-3">
            {niveles.map((n) => (
              <ChipCal key={n.nivel} activo={String(nivel) === String(n.nivel)} onClick={() => setNivel(n.nivel)}>Grado {n.nivel}°</ChipCal>
            ))}
          </div>

          {error ? (
            <p className="text-sm text-rose-500">No se pudo armar el documento: {error}</p>
          ) : datos === null ? (
            <p className="text-sm text-slate-400">Buscando estudiantes…</p>
          ) : datos.length === 0 ? (
            <div className="text-sm text-slate-500 bg-emerald-50 border border-emerald-100 rounded-xl p-4">
              ✅ En el grado {nivel}° no hay estudiantes con nivelación en "Sin marcar" en tus materias. No hace falta ningún documento.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <p className="text-xs text-slate-500"><b>{datos.length}</b> estudiante{datos.length === 1 ? "" : "s"} · <b>{totalRegistros}</b> área{totalRegistros === 1 ? "" : "s"}/periodo{totalRegistros === 1 ? "" : "s"} pendiente{totalRegistros === 1 ? "" : "s"}</p>
                <button onClick={() => window.print()} className="text-xs font-semibold px-4 py-2 rounded-full bg-violet-500 text-white">🖨️ Imprimir documento</button>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 overflow-x-auto">{documento}</div>
            </>
          )}
        </div>
      </div>
      {datos && datos.length > 0 && <ImpresionApaisada>{documento}</ImpresionApaisada>}
    </>
  );
}
// ==== FIN INCUMPLIMIENTOS ====

function Boletin({ materiaId, config, categorias, estudiantes, gradoId, guardarActual, grados }) {
  const periodos = periodosDe(config);
  const [finales, setFinales] = useState([]);
  const [nivelacion, setNivelacion] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [actaEstudiante, setActaEstudiante] = useState(null);
  const [editandoCelda, setEditandoCelda] = useState(null); // { estudianteId, periodo }
  const [valorTemp, setValorTemp] = useState("");
  // Cambios sin guardar: { "estudianteId|periodo": nota | null }. null = quitar la nota fijada y volver a calcular en vivo.
  const [pend, setPend] = useState({});
  const [guardandoPend, setGuardandoPend] = useState(false);
  const nPend = Object.keys(pend).length;
  useEffect(() => {
    if (!nPend) return undefined;
    const aviso = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [nPend]);
  const [soloPerdiendo, setSoloPerdiendo] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [incumplimientosAbierto, setIncumplimientosAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [errorCarga, setErrorCarga] = useState("");

  const cargar = async () => {
    setCargando(true); setErrorCarga("");
    try {
      const [f, n] = await Promise.all([api.fetchNotasFinales(materiaId), api.fetchNivelacion(materiaId)]);
      setFinales(f); setNivelacion(n);
    } catch (e) { setErrorCarga(e.message || "No se pudieron cargar las notas finales."); }
    setCargando(false);
  };
  useEffect(() => { cargar(); }, [materiaId]);

  // Índices para buscar al instante (antes se recorría la lista completa en cada celda).
  const idxFinales = useMemo(() => new Map(finales.map((f) => [`${f.estudiante_id}|${f.periodo}`, f])), [finales]);
  const idxNiv = useMemo(() => new Map(nivelacion.map((n) => [`${n.estudiante_id}|${n.periodo}`, n])), [nivelacion]);
  const notaServidor = (estudianteId, periodo) => idxFinales.get(`${estudianteId}|${periodo}`)?.nota ?? null;
  const esPend = (estudianteId, periodo) => Object.prototype.hasOwnProperty.call(pend, `${estudianteId}|${periodo}`);
  // La nota que se ve: si hay un cambio sin guardar, ese; si no, la guardada.
  const notaGuardada = (estudianteId, periodo) => (esPend(estudianteId, periodo) ? pend[`${estudianteId}|${periodo}`] : notaServidor(estudianteId, periodo));
  const estadoNiv = (estudianteId, periodo) => idxNiv.get(`${estudianteId}|${periodo}`)?.estado || "";
  const nivelacionDe = (estudianteId, periodo) => idxNiv.get(`${estudianteId}|${periodo}`);

  const marcarPend = (estudianteId, periodo, valor) => {
    const k = `${estudianteId}|${periodo}`;
    setPend((prev) => {
      const sig = { ...prev };
      if (valor === notaServidor(estudianteId, periodo)) delete sig[k]; else sig[k] = valor;
      return sig;
    });
  };

  // ✔ solo anota el cambio en pantalla; nada se envía hasta pulsar «Guardar cambios».
  const guardarNotaManual = (estudianteId, periodo) => {
    const valor = valorTemp.trim() === "" ? null : parseFloat(valorTemp.replace(",", "."));
    if (valorTemp.trim() !== "" && (isNaN(valor) || valor < config.escala_min || valor > config.nota_maxima)) {
      alert(`La nota debe estar entre ${config.escala_min} y ${config.nota_maxima}.`);
      return;
    }
    marcarPend(estudianteId, periodo, valor);
    setEditandoCelda(null);
  };

  const volverACalcularEnVivo = (estudianteId, periodo) => {
    marcarPend(estudianteId, periodo, null);
  };

  const guardarPendientes = async () => {
    const entradas = Object.entries(pend);
    if (!entradas.length) return;
    setGuardandoPend(true);
    const ok = []; let fallos = 0;
    const conNota = entradas.filter(([, v]) => v !== null).map(([k, v]) => { const [e, p] = k.split("|"); return { k, estudiante_id: isNaN(Number(e)) ? e : Number(e), periodo: p, nota: v }; });
    try {
      if (conNota.length) { await api.guardarNotasFinalesLote(materiaId, conNota); conNota.forEach((x) => ok.push(x.k)); }
    } catch (e) { fallos += conNota.length; }
    const sinNota = entradas.filter(([, v]) => v === null).map(([k]) => { const [e, p] = k.split("|"); return { k, estudiante_id: isNaN(Number(e)) ? e : Number(e), periodo: p }; });
    for (let i = 0; i < sinNota.length; i += 6) {
      const tanda = sinNota.slice(i, i + 6);
      const res = await Promise.allSettled(tanda.map((x) => api.eliminarNotaFinalPeriodo(materiaId, x.estudiante_id, x.periodo)));
      res.forEach((r, j) => { if (r.status === "fulfilled") ok.push(tanda[j].k); else fallos++; });
    }
    setFinales((prev) => {
      let sig = [...prev];
      ok.forEach((k) => {
        const [e, p] = k.split("|"); const per = p; const v = pend[k];
        sig = sig.filter((f) => !(String(f.estudiante_id) === e && f.periodo === per));
        if (v !== null && v !== undefined) sig.push({ materia_id: materiaId, estudiante_id: isNaN(Number(e)) ? e : Number(e), periodo: per, nota: v });
      });
      return sig;
    });
    setPend((prev) => { const sig = { ...prev }; ok.forEach((k) => delete sig[k]); return sig; });
    setGuardandoPend(false);
    if (fallos) alert(`${ok.length} cambio(s) guardados, pero ${fallos} no se pudieron guardar (siguen marcados en amarillo). Revisa tu conexión y pulsa «Guardar cambios» otra vez.`);
  };

  const cambiarNivelacion = async (estudianteId, periodo, estado) => {
    const registroPrevio = idxNiv.get(`${estudianteId}|${periodo}`);
    const notaActual = notaServidor(estudianteId, periodo);
    // La nota original solo se fija la primera vez que se marca "superado" para este
    // periodo — si ya se había guardado antes, se conserva (no se pisa en toggles repetidos).
    const notaOriginal = estado === "superado"
      ? (registroPrevio?.nota_original ?? notaActual)
      : undefined;

    await api.setNivelacion(materiaId, estudianteId, periodo, estado || null, notaOriginal);
    await api.sincronizarEstadoActaNivelacion(estudianteId, materiaId, periodo, estado);
    if (estado === "superado" && (notaActual === null || notaActual < config.nota_minima)) {
      await api.guardarNotaFinal(materiaId, estudianteId, periodo, config.nota_minima);
      setPend((prev) => { const sig = { ...prev }; delete sig[`${estudianteId}|${periodo}`]; return sig; });
    }
    cargar();
  };

  const promedioAnual = (estudianteId) => {
    const notas = periodos.map((p) => notaGuardada(estudianteId, p)).filter((n) => n !== null);
    if (notas.length === 0) return null;
    return Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10;
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-3 flex-wrap gap-2">
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="🔍 Buscar estudiante…"
          className="text-xs rounded-full px-3 py-2 border border-slate-200 outline-none w-44 shrink-0" />
        <ChipCal Icono={TrendingDown} activo={soloPerdiendo} onClick={() => setSoloPerdiendo((v) => !v)}>
          {soloPerdiendo ? "Viendo solo quienes van perdiendo" : "Ver solo quienes van perdiendo"}
        </ChipCal>
        <p className="text-[11px] text-slate-400 flex-1 min-w-[220px]">
          💡 Hacé clic en cualquier nota para editarla a mano (útil al migrar notas de otra planilla). El botón de la derecha recalcula con la fórmula y <b>sobreescribe</b> las notas de ese periodo — usalo solo si querés volver a calcular automáticamente.
        </p>
        <button onClick={() => setIncumplimientosAbierto(true)} className="text-xs font-semibold px-4 py-2 rounded-full border border-violet-300 text-violet-700 shrink-0">
          🖨️ Incumplimientos por grado
        </button>
        <button disabled={guardando} onClick={async () => { setGuardando(true); try { await guardarActual(); } finally { setGuardando(false); } cargar(); }} className="text-xs font-semibold px-4 py-2 rounded-full bg-violet-500 text-white shrink-0 disabled:opacity-60">
          {guardando ? "⏳ Guardando…" : "💾 Guardar notas finales del periodo actual"}
        </button>
      </div>
      {nPend > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl px-3 py-2 shadow" style={{ position: "sticky", top: 8, zIndex: 30, background: "#fef3c7", border: "1px solid #f59e0b" }} role="status">
          <span className="text-xs font-semibold text-amber-900">● {nPend} cambio{nPend === 1 ? "" : "s"} sin guardar en las notas finales</span>
          <button disabled={guardandoPend} onClick={guardarPendientes} className="text-xs font-bold px-4 py-1.5 rounded-full bg-emerald-600 text-white disabled:opacity-60">{guardandoPend ? "Guardando…" : "💾 Guardar cambios"}</button>
          <button disabled={guardandoPend} onClick={() => { if (confirm("¿Descartar los cambios que no has guardado?")) setPend({}); }} className="text-[11px] font-semibold px-3 py-1.5 rounded-full border border-slate-300 text-slate-600 bg-white">Descartar</button>
        </div>
      )}
      {errorCarga && <div role="alert" className="mb-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2.5">{errorCarga} <button onClick={cargar} className="underline font-bold">Reintentar</button></div>}
      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr>
                <th className="sticky left-0 top-0 z-20 text-left px-3 py-2 border-b border-slate-200 bg-slate-50 min-w-[220px]">Estudiante</th>
                {periodos.map((p) => <th key={p} className="sticky top-0 z-10 px-3 py-2 border-b border-slate-200 bg-slate-50">Periodo {p}</th>)}
                <th className="sticky top-0 z-10 px-3 py-2 border-b border-slate-200 bg-slate-50">Promedio</th>
              </tr>
            </thead>
            <tbody>
              {estudiantes
                .filter((s) => !soloPerdiendo || periodos.some((p) => { const n = notaGuardada(s.id, p); return n !== null && n < config.nota_minima; }))
                .filter((s) => !busqueda.trim() || s.nombre.toLowerCase().includes(busqueda.trim().toLowerCase()))
                .map((s, i) => {
                const prom = promedioAnual(s.id);
                const bandaProm = bandaDesempeno(prom, config);
                return (
                  <tr key={s.id} className="odd:bg-white even:bg-slate-50">
                    <td className="text-left px-3 py-2 font-medium text-slate-700 min-w-[220px]"><MiniAvatarCal estudiante={s} />{esGrupoMixto(gradoId) && s.grado_id != null ? <span className="text-[10px] font-bold rounded px-1 mr-1.5" style={{ background: "#EDE9FE", color: "#5B21B6" }}>{s.grado_id}</span> : null}{s.nombre} <InclusionBadge estudiante={s} size="text-xs" /></td>
                    {periodos.map((p) => {
                      const n = notaGuardada(s.id, p);
                      const b = bandaDesempeno(n, config);
                      const necesitaNiv = (n !== null && n < config.nota_minima) || !!nivelacionDe(s.id, p);
                      const registroNiv = nivelacionDe(s.id, p);
                      const mostrarOriginal = registroNiv?.estado === "superado" && registroNiv?.nota_original !== null && registroNiv?.nota_original !== undefined;
                      return (
                        <td key={p} className="text-center px-3 py-2">
                          {editandoCelda?.estudianteId === s.id && editandoCelda?.periodo === p ? (
                            <div className="flex items-center justify-center gap-1">
                              <input autoFocus type="text" inputMode="decimal" value={valorTemp} onChange={(e) => setValorTemp(e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") guardarNotaManual(s.id, p); if (e.key === "Escape") setEditandoCelda(null); }}
                                className="w-14 text-center text-xs rounded px-1 py-0.5 border border-violet-300 outline-none" />
                              <button onClick={() => guardarNotaManual(s.id, p)} className="text-emerald-500 text-xs">✔</button>
                              <button onClick={() => setEditandoCelda(null)} className="text-slate-400 text-xs">✕</button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1 group">
                              <span className="cursor-pointer" title={esPend(s.id, p) ? "Cambio sin guardar" : undefined} style={{ color: n !== null ? b.color : "#94A3B8", fontWeight: n !== null ? 700 : 400, ...(esPend(s.id, p) ? { background: "#fef3c7", borderRadius: 6, padding: "0 6px", boxShadow: "0 0 0 2px #f59e0b" } : {}) }}
                                onClick={() => { setEditandoCelda({ estudianteId: s.id, periodo: p }); setValorTemp(n !== null ? String(n) : ""); }}>
                                {n ?? "—"}
                                {mostrarOriginal && <span className="text-[10px] text-slate-400 font-normal"> ({registroNiv.nota_original})</span>}
                              </span>
                              <span className="text-slate-300 text-[10px] opacity-0 group-hover:opacity-100 cursor-pointer"
                                onClick={() => { setEditandoCelda({ estudianteId: s.id, periodo: p }); setValorTemp(n !== null ? String(n) : ""); }}>✎</span>
                              {n !== null && (
                                <button onClick={() => volverACalcularEnVivo(s.id, p)} title="Quitar nota fijada y volver a calcular en vivo"
                                  className="text-violet-300 hover:text-violet-600 text-[10px] opacity-0 group-hover:opacity-100">↺</button>
                              )}
                            </div>
                          )}
                          {necesitaNiv && (
                            <div className="flex items-center gap-1 mt-1">
                              <select value={estadoNiv(s.id, p)} onChange={(e) => cambiarNivelacion(s.id, p, e.target.value)} className="text-[10px] rounded px-1 py-0.5 border border-slate-200">
                                <option value="">Sin marcar</option>
                                <option value="pendiente">Pendiente</option>
                                <option value="en_proceso">En proceso</option>
                                <option value="superado">Superado</option>
                              </select>
                              <button onClick={() => setActaEstudiante(s)} title="Ver / editar acta de nivelación" className="text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-700">📋</button>
                            </div>
                          )}
                        </td>
                      );
                    })}
                    <td className="text-center px-3 py-2 font-bold" style={{ color: bandaProm.color }}>{prom ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {actaEstudiante && <ActasModal estudiante={actaEstudiante} onClose={() => setActaEstudiante(null)} />}
      {incumplimientosAbierto && <IncumplimientosGradoModal grados={grados} gradoId={gradoId} onClose={() => setIncumplimientosAbierto(false)} />}
    </div>
  );
}

function Estadisticas({ materiaId, config, categorias, estudiantes, gradoId, periodo }) {
  const [notas, setNotas] = useState({});
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    if (!materiaId || !gradoId || estudiantes.length === 0) { setCargando(false); return; }
    setCargando(true);
    api.calcularNotasFinalesPeriodo(materiaId, gradoId, periodo, estudiantes, categorias, config).then((n) => { setNotas(n); setCargando(false); });
  }, [materiaId, gradoId, periodo, estudiantes.length, categorias.length]);

  const valores = estudiantes.map((s) => notas[s.id]).filter((n) => n !== null && n !== undefined);
  const stats = calcularEstadisticas(valores);

  if (cargando) return <div className="text-sm text-slate-400">Cargando…</div>;

  return (
    <div>
      <div className="grid gap-2 mb-4" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))" }}>
        {[["Promedio", stats.media], ["Desv. estándar", stats.desviacion], ["Mediana", stats.mediana], ["Mínimo", stats.min], ["Máximo", stats.max]].map(([label, val]) => (
          <div key={label} className="bg-white rounded-xl p-3 text-center shadow-sm border border-slate-200">
            <div className="text-xl font-bold text-violet-600">{val ?? "—"}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-400 mt-1">{label}</div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
        <div className="text-sm font-semibold text-slate-700 mb-3">Notas por estudiante — Periodo {periodo}</div>
        {estudiantes.length === 0 ? (
          <div className="text-sm text-slate-400">No hay estudiantes en este grado.</div>
        ) : (
          <div className="space-y-2">
            {estudiantes.map((s) => {
              const n = notas[s.id];
              const banda = bandaDesempeno(n, config);
              const pct = n !== null && n !== undefined ? Math.max(2, Math.min(100, (n / config.nota_maxima) * 100)) : 0;
              return (
                <div key={s.id} className="flex items-center gap-2">
                  <div className="w-36 text-xs text-slate-600 truncate shrink-0">{s.nombre}</div>
                  <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: banda.color }} />
                  </div>
                  <div className="w-10 text-xs text-right font-bold shrink-0" style={{ color: banda.color }}>{n ?? "—"}</div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const BANDAS_INFO = [
  { key: "bajo", label: "Bajo", color: "#EF4444" },
  { key: "basico", label: "Básico", color: "#F59E0B" },
  { key: "alto", label: "Alto", color: "#3B82F6" },
  { key: "superior", label: "Superior", color: "#22C55E" },
];

function ComentariosDesempenoModal({ onClose }) {
  const [comentarios, setComentarios] = useState({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(null);

  useEffect(() => { api.fetchComentariosDesempeno().then((d) => { setComentarios(d); setCargando(false); }); }, []);

  const guardar = async (banda) => {
    setGuardando(banda);
    try {
      await api.guardarComentarioDesempeno(banda, comentarios[banda] || "");
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">💬 Comentarios por desempeño</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Un comentario general por nivel de desempeño, que se le muestra al estudiante junto a cada nota según en qué banda caiga
          (no es por estudiante puntual — aplica a todas las materias y todos los estudiantes que obtengan esa banda).
        </p>

        {cargando ? (
          <div className="text-sm text-slate-400">Cargando…</div>
        ) : (
          <div className="space-y-3">
            {BANDAS_INFO.map((b) => (
              <div key={b.key}>
                <label className="text-xs font-semibold block mb-1" style={{ color: b.color }}>{b.label}</label>
                <div className="flex gap-2">
                  <textarea value={comentarios[b.key] || ""} onChange={(e) => setComentarios((prev) => ({ ...prev, [b.key]: e.target.value }))} rows={2}
                    className="flex-1 text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none" />
                  <button disabled={guardando === b.key} onClick={() => guardar(b.key)} className="text-xs font-semibold px-3 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60 self-start">
                    {guardando === b.key ? "…" : "Guardar"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function VistaCalificaciones({ grados, destinoBusqueda, gradoActivo, materiaActiva }) {
  const [materias, setMaterias] = useState([]);
  // Materia, curso, periodo y vista se recuerdan al "Actualizar" la página.
  const [materiaActualId, setMateriaActualId] = useEstadoPersistente("planillas_materia", null);
  const [config, setConfig] = useState(CONFIG_DEFAULT);
  const [categorias, setCategorias] = useState([]);
  const [gradoId, setGradoId] = useEstadoPersistente("planillas_curso", gradoActivo || grados[0]?.id || "");
  const [periodo, setPeriodo] = useEstadoPersistente("planillas_periodo", "1");
  const [soloVigente, setSoloVigente] = useState(true);
  const [subVista, setSubVista] = useEstadoPersistente("planillas_vista", "planilla");
  // Si ya había un periodo recordado, la primera carga de la materia no lo pisa
  // con el "vigente" (solo lo hace al cambiar de materia a mano).
  const periodoRecordado = useRef(leerPersistido("planillas_periodo") !== undefined);
  const montado = useRef(false);
  const [comentariosAbiertos, setComentariosAbiertos] = useState(false);
  const [estudiantes, setEstudiantes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [pasoAbierto, setPasoAbierto] = useState(null); // "materia" | "grado" | "periodo" | "categorias" | "vista" | null
  const [actividadModalAbierto, setActividadModalAbierto] = useState(false);
  const [refrescoPlanilla, setRefrescoPlanilla] = useState(0);
  const [gruposMixtos, setGruposMixtos] = useState([]);
  const [gruposAbierto, setGruposAbierto] = useState(false);
  const [grupoAEditar, setGrupoAEditar] = useState(null);
  const [refrescoGrupo, setRefrescoGrupo] = useState(0);
  const cargarGrupos = async () => { setGruposMixtos(await fetchGruposMixtos()); setRefrescoGrupo((n) => n + 1); };
  useEffect(() => { cargarGrupos(); }, []);

  // Curso activo elegido en la barra superior — no pisa el salto puntual
  // que hace el buscador global de estudiantes (ver el efecto de abajo).
  // (No se aplica al montar: si no, cada vez que entrabas volvía al primer curso.)
  useEffect(() => { if (montado.current && gradoActivo) setGradoId(gradoActivo); }, [gradoActivo]);
  // Materia activa de la barra superior (el periodo sigue su propia lógica
  // de "vigente" por materia, no se pisa con un periodo global).
  useEffect(() => { if (montado.current && materiaActiva) setMateriaActualId(materiaActiva); }, [materiaActiva]);
  useEffect(() => { montado.current = true; }, []);

  // Cuando llega desde el buscador global de estudiantes: saltar directo a su
  // curso, en la Planilla, con su fila resaltada.
  useEffect(() => {
    if (!destinoBusqueda) return;
    setGradoId(destinoBusqueda.gradoId);
    setSubVista("planilla");
    setSoloVigente(false);
  }, [destinoBusqueda]);

  const cargarMaterias = async () => {
    const m = await api.fetchMaterias();
    setMaterias(m);
    // Si la materia recordada ya no existe (la borraron), se cae a la primera.
    if (m.length > 0 && !m.some((x) => x.id === materiaActualId)) setMateriaActualId(m[0].id);
    return m;
  };

  useEffect(() => { cargarMaterias().then(() => setCargando(false)); }, []);
  useEffect(() => { if (grados.length && (!gradoId || !(grados.some((g) => g.id === gradoId) || esGrupoMixto(gradoId)))) setGradoId(grados[0].id); }, [grados]);

  const cargarConfigYCategorias = async () => {
    if (!materiaActualId) return;
    const [cfg, cats] = await Promise.all([api.fetchNotasConfig(materiaActualId), api.fetchCategorias(materiaActualId)]);
    setConfig(cfg);
    setCategorias(cats);
    return cfg;
  };
  // Al cambiar de materia, el periodo arranca en el "vigente" que hayas marcado
  // para esa materia (no siempre en el Periodo 1).
  useEffect(() => {
    cargarConfigYCategorias().then((cfg) => {
      if (cfg && periodoRecordado.current) {
        periodoRecordado.current = false;
        // Se respeta el periodo recordado solo si no es anterior al vigente (si no, se quedaba pegado en el Periodo 1).
        const rec = parseInt(leerPersistido("planillas_periodo"), 10), vig = parseInt(cfg.periodo_actual, 10);
        if (!soloVigente || Number.isNaN(rec) || Number.isNaN(vig) || rec >= vig) return;
      }
      if (cfg?.periodo_actual) setPeriodo(cfg.periodo_actual);
    });
  }, [materiaActualId]);

  const marcarPeriodoVigente = async () => {
    await api.guardarNotasConfig(materiaActualId, { ...config, periodo_actual: periodo });
    setConfig((prev) => ({ ...prev, periodo_actual: periodo }));
  };

  useEffect(() => {
    if (soloVigente && config.periodo_actual && parseInt(periodo, 10) < parseInt(config.periodo_actual, 10)) {
      setPeriodo(config.periodo_actual);
    }
  }, [soloVigente]);

  useEffect(() => {
    if (!gradoId) return;
    (esGrupoMixto(gradoId) ? fetchEstudiantesGrupo(gradoId).then(ordenarGrupoMixto) : api.fetchEstudiantesPorGrado(gradoId)).then(setEstudiantes).catch(() => setEstudiantes([]));
  }, [gradoId, refrescoGrupo]);

  // Guarda las notas finales del periodo EN BLOQUE (rápido) y avisa con claridad qué pasó:
  // cuántas se guardaron, cuántos estudiantes no tienen ninguna nota cargada y si algo falló.
  const guardarNotasFinalesActual = async () => {
    try {
      const notas = await api.calcularNotasFinalesPeriodo(materiaActualId, gradoId, periodo, estudiantes, categorias, config);
      const materiaActual = materias.find((m) => m.id === materiaActualId);
      const conNota = estudiantes.filter((s) => notas[s.id] !== null && notas[s.id] !== undefined);
      const sinNota = estudiantes.length - conNota.length;
      const guardadas = await api.guardarNotasFinalesLote(materiaActualId, conNota.map((s) => ({ estudiante_id: s.id, periodo, nota: notas[s.id] })));
      let extra = "";
      try {
        const r = await api.crearActasNivelacionLote(materiaActualId, materiaActual?.nombre || "la materia", periodo, conNota.map((s) => ({ estudianteId: s.id, nota: notas[s.id] })), config);
        if (r.creadas) extra = ` Se crearon ${r.creadas} acta(s) de nivelación.`;
      } catch (e) {
        extra = ` Las notas quedaron guardadas, pero no se pudieron crear las actas de nivelación (${e.message || "error"}).`;
      }
      alert(`Notas finales del periodo ${periodo} guardadas: ${guardadas}.${sinNota ? ` ${sinNota} estudiante(s) no tienen ninguna nota cargada en este periodo y quedan en «—».` : ""}${extra}`);
    } catch (e) {
      alert(`No se pudieron guardar las notas finales: ${e.message || e}. Inténtalo de nuevo; lo que ya se guardó no se pierde.`);
    }
  };

  if (cargando) return <div className="text-sm text-slate-400">Cargando…</div>;

  return (
    <div>
      <div className="mb-3">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Calificaciones</h2>
        <p className="text-sm" style={{ color: "#6d7b75" }}>Registra resultados diferenciados por curso y asignatura.</p>
      </div>
      <div className="rounded-lg px-3.5 py-2.5 mb-4 text-xs" style={{ background: "#edf5f0", border: "1px solid #d5e7dc", color: "#315b49" }}>
        🔒 Esta planilla es privada de tu cuenta: otros docentes no ven ni afectan tus calificaciones. La ponderación definitiva debe ajustarse al SIEE vigente.
      </div>

      <div className="flex flex-wrap items-start gap-2 mb-4 p-3 rounded-2xl bg-white" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
        <PasoMenu titulo="Materia" Icono={BookOpen} abierto={pasoAbierto === "materia" || !materiaActualId}
          resumen={materias.find((m) => m.id === materiaActualId)?.nombre || "—"}
          onAbrir={() => setPasoAbierto(pasoAbierto === "materia" ? null : "materia")} onCerrar={() => setPasoAbierto(null)} ancho="min-w-[320px]">
          <BarraMateria materias={materias} materiaActualId={materiaActualId} setMateriaActualId={setMateriaActualId} onCambio={cargarMaterias} onSeleccion={() => setPasoAbierto("grado")} sinTarjeta />
        </PasoMenu>

        {materiaActualId && (
          <>
            <PasoMenu titulo="Grado y curso" Icono={GraduationCap} abierto={pasoAbierto === "grado"}
              resumen={esGrupoMixto(gradoId) ? `👥 ${(gruposMixtos.find((g) => g.id === gradoId) || {}).nombre || "Grupo mixto"}` : `Grado ${nivelYCurso(gradoId).nivel}° — Curso ${gradoId}`}
              onAbrir={() => setPasoAbierto(pasoAbierto === "grado" ? null : "grado")} onCerrar={() => setPasoAbierto(null)}>
              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  const niveles = agruparPorNivel(grados);
                  const { nivel: nivelActual } = nivelYCurso(gradoId);
                  const cursosDelNivel = niveles.find((n) => n.nivel === nivelActual)?.cursos || [];
                  return (
                    <>
                      {niveles.map((n) => (
                        <ChipCal key={n.nivel} activo={nivelActual === n.nivel} onClick={() => { if (n.cursos[0]) setGradoId(n.cursos[0].id); }}>
                          Grado {n.nivel}°
                        </ChipCal>
                      ))}
                      <div className="w-px bg-slate-200 mx-1" />
                      {cursosDelNivel.map((g) => (
                        <ChipCal key={g.id} activo={gradoId === g.id} onClick={() => { setGradoId(g.id); setPasoAbierto("periodo"); }}>Curso {g.id}</ChipCal>
                      ))}
                    </>
                  );
                })()}
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-slate-100 items-center">
                <span className="text-[11px] text-slate-400">Grupos mixtos:</span>
                {gruposMixtos.map((g) => (
                  <ChipCal key={g.id} activo={gradoId === g.id} onClick={() => { setGradoId(g.id); setPasoAbierto("periodo"); }}>👥 {g.nombre}</ChipCal>
                ))}
                <ChipCal onClick={() => setGruposAbierto(true)}>⚙️ Crear / gestionar</ChipCal>
              </div>
            </PasoMenu>

            <PasoMenu titulo="Periodo" Icono={Calendar} abierto={pasoAbierto === "periodo"}
              resumen={`Periodo ${periodo}${periodo === config.periodo_actual ? " (vigente)" : ""}`}
              onAbrir={() => setPasoAbierto(pasoAbierto === "periodo" ? null : "periodo")} onCerrar={() => setPasoAbierto(null)} ancho="min-w-[320px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {periodosDe(config)
                  .filter((p) => !soloVigente || parseInt(p, 10) >= parseInt(config.periodo_actual || "1", 10))
                  .map((p) => (
                    <ChipCal key={p} activo={periodo === p} onClick={() => { setPeriodo(p); setPasoAbierto(null); }}>
                      Periodo {p}{p === config.periodo_actual ? " (vigente)" : ""}
                    </ChipCal>
                  ))}
                {periodo !== config.periodo_actual && (
                  <ChipCal destacado onClick={marcarPeriodoVigente}>📌 Marcar como vigente</ChipCal>
                )}
                <label className="flex items-center gap-1.5 text-xs text-slate-500 shrink-0 ml-2">
                  <input type="checkbox" checked={soloVigente} onChange={(e) => setSoloVigente(e.target.checked)} />
                  Ocultar periodos anteriores
                </label>
              </div>
            </PasoMenu>

            <PasoMenu titulo="Categorías" Icono={Award} abierto={pasoAbierto === "categorias"}
              resumen={categorias.length > 0 ? `${categorias.length} categoría${categorias.length === 1 ? "" : "s"}` : "Sin definir"}
              onAbrir={() => setPasoAbierto(pasoAbierto === "categorias" ? null : "categorias")} onCerrar={() => setPasoAbierto(null)}>
              <PanelCategorias materiaId={materiaActualId} categorias={categorias} onCambio={cargarConfigYCategorias} />
            </PasoMenu>

            <PasoMenu titulo="Vista" Icono={FileText} abierto={pasoAbierto === "vista"}
              resumen={{ planilla: "Planilla", boletin: "Boletín / Nivelación", estadisticas: "Estadísticas", config: "Escala y periodos" }[subVista]}
              onAbrir={() => setPasoAbierto(pasoAbierto === "vista" ? null : "vista")} onCerrar={() => setPasoAbierto(null)} ancho="min-w-[220px]">
              <div className="flex flex-col gap-1">
                {[
                  { key: "planilla", label: "Planilla", Icono: FileText, fondo: "#e8f1ed", color: "#17483d" },
                  { key: "boletin", label: "Boletín / Nivelación", Icono: Award, fondo: "#e8f1ed", color: "#17483d" },
                  { key: "estadisticas", label: "Estadísticas", Icono: BarChart, fondo: "#DCFCE7", color: "#15803D" },
                  { key: "config", label: "Escala y periodos", Icono: Settings, fondo: "#FFEDD5", color: "#C2410C" },
                ].map((op) => (
                  <button key={op.key} onClick={() => { setSubVista(op.key); setPasoAbierto(null); }}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left ${subVista === op.key ? "bg-violet-50" : "hover:bg-slate-50"}`}>
                    <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ background: op.fondo }}><op.Icono size={13} color={op.color} /></div>
                    <span className="text-xs font-bold text-slate-800">{op.label}</span>
                  </button>
                ))}
              </div>
            </PasoMenu>

            <button onClick={() => setActividadModalAbierto(true)}
              className="flex items-center gap-1.5 rounded-xl border border-dashed border-violet-300 text-violet-600 px-3 py-2 text-xs font-bold shrink-0 hover:bg-violet-50">
              + Actividad
            </button>
            <button onClick={() => setComentariosAbiertos(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 text-slate-600 px-3 py-2 text-xs font-bold shrink-0 hover:bg-slate-50">
              💬 Comentarios
            </button>
          </>
        )}
      </div>

      {!materiaActualId ? (
        <div className="text-sm text-slate-400 bg-white rounded-2xl p-6 text-center border border-dashed border-slate-200">
          Crea tu primera materia (ej: "Ética" o "Religión") para empezar a calificar.
        </div>
      ) : (
        <>
          {esGrupoMixto(gradoId) && gruposMixtos.find((g) => g.id === gradoId) && (
            <BannerGrupo key={gradoId + refrescoGrupo} grupo={gruposMixtos.find((g) => g.id === gradoId)} estudiantes={estudiantes}
              onEditar={() => { setGrupoAEditar(gruposMixtos.find((g) => g.id === gradoId)); setGruposAbierto(true); }} />
          )}
          {estudiantes.some((s) => s.piar || s.dua) && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl px-4 py-3 mb-4 text-sm text-violet-800">
              🧩 <b>Recordatorio de inclusión</b> — este grupo tiene estudiantes con proceso PIAR/DUA activo:{" "}
              {estudiantes.filter((s) => s.piar || s.dua).map((s) => s.nombre).join(", ")}.
            </div>
          )}

          {subVista === "planilla" && (
            <Planilla key={refrescoPlanilla} materiaId={materiaActualId} config={config} categorias={categorias} estudiantes={estudiantes} gradoId={gradoId} grados={grados} periodo={periodo} materias={materias} onCambioCategorias={cargarConfigYCategorias} estudianteDestacadoId={destinoBusqueda?.estudianteId} />
          )}
          {subVista === "boletin" && (
            <Boletin materiaId={materiaActualId} config={config} categorias={categorias} estudiantes={estudiantes} gradoId={gradoId} grados={grados} guardarActual={guardarNotasFinalesActual} />
          )}
          {subVista === "estadisticas" && (
            <Estadisticas materiaId={materiaActualId} config={config} categorias={categorias} estudiantes={estudiantes} gradoId={gradoId} periodo={periodo} />
          )}
          {subVista === "config" && (
            <ConfigEscala materiaId={materiaActualId} config={config} onGuardado={cargarConfigYCategorias} />
          )}
          {comentariosAbiertos && <ComentariosDesempenoModal onClose={() => setComentariosAbiertos(false)} />}
          {actividadModalAbierto && (
            <ActividadModal materiaId={materiaActualId} gradoId={gradoId} periodo={periodo} categorias={categorias} editar={null}
              onClose={() => setActividadModalAbierto(false)}
              onGuardada={() => { setActividadModalAbierto(false); setRefrescoPlanilla((n) => n + 1); setSubVista("planilla"); }} />
          )}
        </>
      )}
      {gruposAbierto && (
        <GruposMixtosModal grupos={gruposMixtos} inicial={grupoAEditar} onClose={() => { setGruposAbierto(false); setGrupoAEditar(null); }} onCambio={cargarGrupos}
          onAbrir={(id) => { setGradoId(id); setSubVista("planilla"); setPasoAbierto("periodo"); }} />
      )}
    </div>
  );
}

function ConfigEscala({ materiaId, config, onGuardado }) {
  const [notaMinima, setNotaMinima] = useState(config.nota_minima);
  const [notaMaxima, setNotaMaxima] = useState(config.nota_maxima);
  const [escalaMin, setEscalaMin] = useState(config.escala_min);
  const [sistemaPeriodos, setSistemaPeriodos] = useState(config.sistema_periodos);
  const [cantidadPeriodos, setCantidadPeriodos] = useState(config.cantidad_periodos);

  const guardar = async () => {
    await api.guardarNotasConfig(materiaId, {
      escala_min: escalaMin, nota_minima: notaMinima, nota_maxima: notaMaxima,
      sistema_periodos: sistemaPeriodos, cantidad_periodos: cantidadPeriodos,
    });
    onGuardado();
    alert("Configuración guardada.");
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 max-w-md">
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div>
          <label className="text-xs text-slate-500 block mb-1">Escala mínima</label>
          <input type="number" step="0.1" value={escalaMin} onChange={(e) => setEscalaMin(parseFloat(e.target.value))} className="w-full text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-1">Nota mínima aprobatoria</label>
          <input type="number" step="0.1" value={notaMinima} onChange={(e) => setNotaMinima(parseFloat(e.target.value))} className="w-full text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
        </div>
        <div>
          <label className="text-xs text-slate-500 block mb-1">Nota máxima</label>
          <input type="number" step="0.1" value={notaMaxima} onChange={(e) => setNotaMaxima(parseFloat(e.target.value))} className="w-full text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
        </div>
      </div>
      <div className="mb-3">
        <label className="text-xs text-slate-500 block mb-1">Sistema de periodos</label>
        <select value={sistemaPeriodos} onChange={(e) => {
          const val = e.target.value; setSistemaPeriodos(val);
          setCantidadPeriodos(val === "bimestre" ? 4 : val === "trimestre" ? 3 : val === "semestre" ? 2 : cantidadPeriodos);
        }} className="w-full text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none">
          <option value="bimestre">Bimestres (4)</option>
          <option value="trimestre">Trimestres (3)</option>
          <option value="semestre">Semestres (2)</option>
          <option value="personalizado">Personalizado</option>
        </select>
      </div>
      {sistemaPeriodos === "personalizado" && (
        <div className="mb-3">
          <label className="text-xs text-slate-500 block mb-1">Cantidad de periodos</label>
          <input type="number" value={cantidadPeriodos} onChange={(e) => setCantidadPeriodos(parseInt(e.target.value || "1", 10))} className="w-full text-sm rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
        </div>
      )}
      <button onClick={guardar} className="w-full text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white">Guardar configuración</button>
    </div>
  );
}
