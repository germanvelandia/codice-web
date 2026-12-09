import React, { useEffect, useMemo, useRef, useState, Suspense, lazy } from "react";
import { createPortal } from "react-dom";
import * as XLSX from "xlsx";
import { supabase } from "../lib/supabaseClient";
import { initials, nextLevel, reinoColor, reinoInfo, sugerirApellidos, colorGrado, REINO_COLORS, buscarEstudiantePorNombre } from "../lib/gamification";
import { GraduationCap, Plus, Shield, Settings, Users, Image, Archive, FileText, BookOpen, Package } from "lucide-react";
import { EditorTexto, TextoEnriquecido } from "../components/RichText";

// (REINO_COLORS ahora se importa directo desde gamification.js, ver arriba)
import * as api from "../lib/api";
import { eliminarCursosCompleto, asegurarGradosBaseSiCorresponde } from "../lib/cursosApi";
import { ActasModal } from "./Actas";
import { RemisionModal } from "./Remision";
import { ResumenEstudianteModal } from "./Resumen";
import { ObservadorModal, ObservadorPorGradoModal } from "./Observador";
import { TutoriasModal } from "./Tutorias";
import { DirectorioModal } from "./Directorio";
import { InsigniaNivel, CapaEstrellasBanner } from "../components/NivelPersonaje";
import { EmojiPicker } from "../components/EmojiPicker";
import { nivelPersonaje, textoBeneficio, TIPOS_BENEFICIO } from "../lib/mejorasPersonaje";
import { useNivelesPersonaje } from "../lib/configNiveles";

// Carga diferida: el dibujo de cada personaje (con sus imágenes) solo se descarga
// cuando se abre esta pantalla — no forma parte del paquete principal de la app.
const PersonajeConMejoras = lazy(() => import("../components/PersonajeConMejoras"));
const GaleriaPersonajesRol = lazy(() => import("../components/GaleriaPersonajesRol"));
// La vista previa de niveles trae las imágenes de todos los niveles: se carga aparte, solo al abrir esa pestaña.
const VistaNivelesPersonaje = lazy(() => import("../components/VistaNivelesPersonaje"));
// El editor de niveles también se carga aparte, solo al abrir su pestaña.
const EditorNivelesPersonaje = lazy(() => import("../components/EditorNivelesPersonaje"));
// El editor de las misiones del Mundo también se carga aparte, solo al abrirlo.
const MisionesMundoModal = lazy(() => import("../components/MisionesMundoModal"));

// Privilegios de clase que un estudiante compró (corona, estandarte…): acá el docente
// los marca como usados cuando los concede, o los vuelve a habilitar.
function PrivilegiosEstudianteModal({ estudiante, privilegios, onClose, onCambio }) {
  const [guardando, setGuardando] = useState(null);
  const alternar = async (f) => {
    setGuardando(f.id);
    try { await api.canjearPrivilegio(f.id, !f.canjeado); await onCambio(); }
    catch (e) { alert("No se pudo guardar: " + e.message); }
    setGuardando(null);
  };
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-bold text-slate-800">🎟️ Privilegios de {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-400 mb-3">Los compró con sus monedas. Cuando se lo concedas en clase, marcalo como usado.</p>
        <div className="space-y-2">
          {privilegios.map((f) => (
            <div key={f.id} className={`rounded-xl p-3 flex items-center gap-3 ${f.canjeado ? "bg-slate-50" : "bg-amber-50"}`}>
              <span className="text-2xl shrink-0">{f.mejora.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-800 leading-tight">{f.mejora.nombre}</div>
                <div className="text-[11px] text-slate-500">{textoBeneficio(f.mejora)}</div>
                {f.canjeado && f.canjeado_en && <div className="text-[10px] text-slate-400 mt-0.5">Usado el {new Date(f.canjeado_en).toLocaleDateString("es-CO")}</div>}
              </div>
              <button type="button" disabled={guardando === f.id} onClick={() => alternar(f)}
                className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-full shrink-0 disabled:opacity-50 ${f.canjeado ? "border border-slate-300 text-slate-600" : "bg-amber-500 text-white"}`}>
                {f.canjeado ? "Volver a habilitar" : "Marcar como usado"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Formulario de una pieza del catálogo (nueva o para editar).
function PiezaForm({ pieza, siguienteOrden, onCancelar, onGuardado }) {
  const [nombre, setNombre] = useState(pieza?.nombre || "");
  const [emoji, setEmoji] = useState(pieza?.emoji || "🎖️");
  const [costo, setCosto] = useState(pieza?.costo ?? 50);
  const [tipo, setTipo] = useState(pieza?.beneficio_tipo || "ninguno");
  const [valor, setValor] = useState(pieza?.beneficio_valor ?? 10);
  const [texto, setTexto] = useState(pieza?.beneficio_texto || "");
  const [slot, setSlot] = useState(pieza?.slot || "equipo");
  const [guardando, setGuardando] = useState(false);
  const def = TIPOS_BENEFICIO.find((t) => t.key === tipo);

  const guardar = async () => {
    if (!nombre.trim()) { alert("Escribí un nombre para la pieza."); return; }
    const c = parseInt(costo, 10);
    if (isNaN(c) || c < 0) { alert("El costo tiene que ser un número (0 o más)."); return; }
    if (tipo === "privilegio" && !texto.trim()) { alert("Escribí cuál es el privilegio (por ejemplo: elegir su puesto por una semana)."); return; }
    const v = def?.usaValor ? parseFloat(valor) : 0;
    if (def?.usaValor && (isNaN(v) || v <= 0)) { alert("El valor del beneficio tiene que ser mayor que 0."); return; }
    setGuardando(true);
    try {
      const campos = {
        nombre: nombre.trim(), emoji: emoji || "🎖️", costo: c, slot, beneficio_tipo: tipo, beneficio_valor: v,
        // Los beneficios automáticos se explican solos con su valor; solo el privilegio y lo decorativo llevan texto propio.
        beneficio_texto: tipo === "privilegio" || tipo === "ninguno" ? (texto.trim() || null) : null,
      };
      if (pieza?.id) await api.editarMejora(pieza.id, campos);
      else await api.crearMejora({ ...campos, orden: siguienteOrden });
      onGuardado();
    } catch (e) { alert("No se pudo guardar: " + e.message); }
    setGuardando(false);
  };

  const inputCls = "w-full text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none bg-white";
  return (
    <div className="bg-violet-50 rounded-2xl p-3 mb-3">
      <div className="flex items-end gap-2 mb-2">
        <div><label className="text-[11px] text-slate-500 block mb-1">Ícono</label><EmojiPicker value={emoji} onChange={setEmoji} /></div>
        <div className="flex-1 min-w-0"><label className="text-[11px] text-slate-500 block mb-1">Nombre</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Capa de aprendiz" className={inputCls} /></div>
        <div className="w-24"><label className="text-[11px] text-slate-500 block mb-1">Costo 🪙</label>
          <input type="number" min="0" value={costo} onChange={(e) => setCosto(e.target.value)} className={inputCls} /></div>
      </div>
      <label className="text-[11px] text-slate-500 block mb-1">Beneficio</label>
      <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={`${inputCls} mb-2`}>
        {TIPOS_BENEFICIO.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
      </select>
      {def?.usaValor && (
        <div className="mb-2">
          <label className="text-[11px] text-slate-500 block mb-1">{tipo === "xp_pct" ? "Porcentaje extra de experiencia" : "Monedas extra por acción positiva"}</label>
          <input type="number" min="1" value={valor} onChange={(e) => setValor(e.target.value)} className={inputCls} />
        </div>
      )}
      {(tipo === "privilegio" || tipo === "ninguno") && (
        <div className="mb-2">
          <label className="text-[11px] text-slate-500 block mb-1">{tipo === "privilegio" ? "¿Qué privilegio es? (se lo ve el estudiante)" : "Descripción (opcional)"}</label>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={tipo === "privilegio" ? "Ej: Elegir su puesto por una semana" : "Ej: Un compañero que lo acompaña"} className={inputCls} />
        </div>
      )}
      <label className="text-[11px] text-slate-500 block mb-1">Cómo se ve en el personaje</label>
      <select value={slot} onChange={(e) => setSlot(e.target.value)} className={`${inputCls} mb-3`}>
        <option value="equipo">Equipo (ícono junto al personaje)</option>
        <option value="companero">Compañero (aparece a su lado)</option>
      </select>
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
        <button disabled={guardando} onClick={guardar} className="text-xs font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">{guardando ? "Guardando…" : "Guardar pieza"}</button>
      </div>
    </div>
  );
}

// El catálogo de piezas que los estudiantes pueden comprar para mejorar su personaje.
function PiezasPersonajeModal({ onClose }) {
  const [piezas, setPiezas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [editando, setEditando] = useState(null); // null | "nueva" | pieza
  const [vista, setVista] = useState("piezas"); // "piezas" | "niveles" | "editar"
  const cargar = () => {
    setCargando(true);
    api.fetchMejorasCatalogo({ soloActivas: false })
      .then((d) => { setPiezas(d); setError(""); })
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  };
  useEffect(() => { cargar(); }, []);
  const alternarActiva = async (p) => {
    try { await api.editarMejora(p.id, { activo: !p.activo }); cargar(); } catch (e) { alert("No se pudo cambiar: " + e.message); }
  };
  const siguienteOrden = piezas.reduce((m, p) => Math.max(m, p.orden || 0), 0) + 1;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className={`bg-white rounded-2xl p-5 w-full ${vista === "niveles" ? "max-w-3xl" : vista === "editar" ? "max-w-xl" : "max-w-lg"} max-h-[88vh] overflow-y-auto shadow-xl`}>
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-bold text-slate-800">🎒 Piezas del personaje</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <div className="inline-flex gap-1 rounded-full bg-slate-100 p-1 mb-3">
          <button type="button" onClick={() => setVista("piezas")} className={`text-xs px-3 py-1.5 rounded-full ${vista === "piezas" ? "bg-violet-500 text-white" : "text-slate-600"}`}>🎒 Piezas</button>
          <button type="button" onClick={() => setVista("niveles")} className={`text-xs px-3 py-1.5 rounded-full ${vista === "niveles" ? "bg-violet-500 text-white" : "text-slate-600"}`}>⭐ Vista de niveles</button>
          <button type="button" onClick={() => setVista("editar")} className={`text-xs px-3 py-1.5 rounded-full ${vista === "editar" ? "bg-violet-500 text-white" : "text-slate-600"}`}>🏅 Editar niveles</button>
        </div>
        {vista === "piezas" && (
          <p className="text-xs text-slate-400 mb-3">Los estudiantes las compran con Oro en "Mi Personaje". Cada una trae un beneficio, y cuantas más tengan, más sube el nivel de su personaje (el brillo y el fondo cambian).</p>
        )}

        {vista === "niveles" ? (
          <Suspense fallback={<p className="text-sm text-slate-400">Cargando personajes…</p>}>
            <VistaNivelesPersonaje piezas={piezas.filter((p) => p.activo)} />
          </Suspense>
        ) : vista === "editar" ? (
          <Suspense fallback={<p className="text-sm text-slate-400">Cargando…</p>}>
            <EditorNivelesPersonaje cantidadPiezas={piezas.filter((p) => p.activo).length} />
          </Suspense>
        ) : error ? (
          <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3">
            No se pudo leer el catálogo. ¿Ya corriste el SQL <b>60_mejoras_personaje.sql</b> en Supabase?<br /><span className="text-amber-600">{error}</span>
          </div>
        ) : cargando ? (
          <p className="text-sm text-slate-400">Cargando…</p>
        ) : (
          <>
            {editando && (
              <PiezaForm pieza={editando === "nueva" ? null : editando} siguienteOrden={siguienteOrden}
                onCancelar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar(); }} />
            )}
            <div className="space-y-1.5 mb-3">
              {piezas.map((p) => (
                <div key={p.id} className={`rounded-xl border p-2.5 flex items-center gap-2.5 ${p.activo ? "border-slate-200 bg-white" : "border-slate-100 bg-slate-50 opacity-60"}`}>
                  <span className="text-2xl shrink-0">{p.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-800 leading-tight">{p.nombre} <span className="text-[11px] font-semibold text-amber-600">🪙 {p.costo}</span>{p.slot === "companero" && <span className="text-[10px] text-slate-400"> · compañero</span>}</div>
                    <div className="text-[11px] text-slate-500 truncate">{textoBeneficio(p)}</div>
                  </div>
                  <button type="button" onClick={() => setEditando(p)} className="text-[11px] font-semibold text-violet-600 shrink-0">Editar</button>
                  <button type="button" onClick={() => alternarActiva(p)} className="text-[11px] text-slate-400 shrink-0">{p.activo ? "Ocultar" : "Mostrar"}</button>
                </div>
              ))}
              {piezas.length === 0 && <p className="text-xs text-slate-400">Todavía no hay piezas. Agregá la primera.</p>}
            </div>
            {!editando && <button type="button" onClick={() => setEditando("nueva")} className="text-xs font-semibold text-violet-600">+ Nueva pieza</button>}
            <p className="text-[11px] text-slate-400 mt-3">Si ocultás una pieza, deja de venderse pero quienes ya la compraron la conservan con su beneficio.</p>
          </>
        )}
      </div>
    </div>
  );
}

// Ícono de estrella para el botón de la barra de acciones.
function IconoMundo({ size = 16, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20Z" />
    </svg>
  );
}
function IconoEstrella({ size = 16, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2Z" />
    </svg>
  );
}

// El docente le asigna a cada estudiante uno de los 14 personajes. Ese es el
// que se ve tanto en esta tarjeta como en el portal del estudiante (donde, si
// ya viene asignado, el estudiante no lo puede cambiar).
function SelectorPersonajeDocenteModal({ estudiante, onClose, onElegir, onQuitar, guardando }) {
  const elegido = estudiante.personaje_docente_rol
    ? { rolKey: estudiante.personaje_docente_rol, genero: estudiante.personaje_docente_genero || "masculino" }
    : null;
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-1">
          <h3 className="font-bold text-slate-800">🎭 Personaje de {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-400 mb-3">Elegí el personaje de este estudiante. Es el que vas a ver arriba en tu tarjeta y también el que él va a ver en su portal. Una vez asignado, el estudiante no puede cambiarlo (vos sí, cuando quieras).</p>
        <Suspense fallback={<p className="text-xs text-slate-400 text-center py-6">Cargando personajes…</p>}>
          <GaleriaPersonajesRol elegido={elegido} onElegir={onElegir} />
        </Suspense>
        {guardando && <p className="text-[11px] text-slate-400 text-center mt-2">Guardando…</p>}
        {elegido && <button type="button" onClick={onQuitar} className="mt-3 text-xs text-rose-600 underline">Quitar personaje</button>}
      </div>
    </div>
  );
}

function IconoCorazon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}
function IconoFlecha({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function LevelBar({ xp }) {
  const { level, next, pct } = nextLevel(xp);
  return (
    <div className="mb-1">
      <div className="flex justify-between text-[11px] text-slate-500 mb-0.5">
        <span className="font-semibold text-violet-600">{level.name}</span>
        <span>{xp}{next ? ` / ${next.min} XP` : " XP · nivel máximo"}</span>
      </div>
      <div className="h-2 rounded-full bg-violet-100 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-600" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
function VidaBar({ vida }) {
  const color = vida > 50 ? "from-emerald-400 to-emerald-500" : vida > 20 ? "from-amber-400 to-amber-500" : "from-rose-500 to-rose-600";
  return (
    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
      <div className={`h-full rounded-full bg-gradient-to-r ${color}`} style={{ width: `${vida}%` }} />
    </div>
  );
}

function AccionGamificacionForm({ tab, accion, onCancelar, onGuardado }) {
  const [label, setLabel] = useState(accion?.label || "");
  const [emoji, setEmoji] = useState(accion?.emoji || "");
  const [xp, setXp] = useState(accion?.xp ?? 10);
  const [vida, setVida] = useState(accion?.vida ?? 2);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!label.trim()) { alert("Escribe un nombre."); return; }
    setGuardando(true);
    try {
      const campos = { label: label.trim(), emoji: emoji.trim() || null, xp: parseInt(xp, 10) || 0, vida: parseInt(vida, 10) || 0 };
      if (accion) await api.editarAccionGamificacion(accion.id, campos);
      else await api.crearAccionGamificacion({ ...campos, tab, activo: true });
      onGuardado();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="bg-violet-50 rounded-xl p-3 mb-2">
      <div className="flex gap-2 mb-2">
        <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🙂" maxLength={4}
          className="w-14 text-sm text-center rounded-lg px-2 py-1.5 border border-slate-200 outline-none bg-white" />
        <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre de la acción"
          className="flex-1 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none bg-white" />
      </div>
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">XP (puede ser negativo)</label>
          <input type="number" value={xp} onChange={(e) => setXp(e.target.value)} className="w-full text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none bg-white" />
        </div>
        <div>
          <label className="text-[10px] text-slate-500 block mb-0.5">Vida (puede ser negativa)</label>
          <input type="number" value={vida} onChange={(e) => setVida(e.target.value)} className="w-full text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none bg-white" />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="text-xs text-slate-500 px-2 py-1">Cancelar</button>
        <button disabled={guardando} onClick={guardar} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Guardando…" : accion ? "Guardar cambios" : "Agregar"}
        </button>
      </div>
    </div>
  );
}

function QuickGamify({ estudiante, onAplicado, abiertoExterno, onCambioAbierto, ocultarBoton }) {
  // Puede funcionar solo (con su propio botón "⚡ Puntos") o ser abierto desde
  // afuera — así las flechitas de la tarjeta abren este mismo panel.
  const [abiertoInterno, setAbiertoInterno] = useState(false);
  const controlado = abiertoExterno !== undefined;
  const abierto = controlado ? abiertoExterno : abiertoInterno;
  const setAbierto = (v) => { if (controlado) { if (onCambioAbierto) onCambioAbierto(v); } else setAbiertoInterno(v); };
  const [tab, setTab] = useState("rapido");
  const [cargando, setCargando] = useState(false);
  const [catalogo, setCatalogo] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [gestionando, setGestionando] = useState(false);
  const [formAbierto, setFormAbierto] = useState(false);
  const [editando, setEditando] = useState(null);

  const cargarCatalogo = () => api.fetchAccionesGamificacion().then((d) => { setCatalogo(d); setCargandoCatalogo(false); });
  useEffect(() => { if (abierto) cargarCatalogo(); }, [abierto]);

  const aplicar = async (accion) => {
    setCargando(true);
    try {
      const nuevo = await api.registrarAccion(estudiante.id, { label: accion.label, xp: accion.xp, vida: accion.vida, categoria: accion.tab.startsWith("academico") ? "academico" : accion.tab === "pilares" ? "pilares" : accion.tab.startsWith("conviv") ? "convivencial" : "general" });
      onAplicado(estudiante.id, nuevo);
      setAbierto(false);
    } catch (e) {
      alert("No se pudo registrar: " + e.message);
    }
    setCargando(false);
  };

  const TABS = [
    { key: "rapido", label: "Rápido" },
    { key: "academico_pos", label: "Académico +" },
    { key: "academico_neg", label: "Académico −" },
    { key: "pilares", label: "Pilares" },
    { key: "conviv_pos", label: "Convivencial +" },
    { key: "conviv_neg", label: "Convivencial −" },
    { key: "asistencia", label: "Asistencia" },
  ];

  const listaActual = catalogo.filter((a) => a.tab === tab && a.activo);
  const eliminar = async (a) => { if (!confirm(`¿Eliminar "${a.label}" del catálogo?`)) return; await api.eliminarAccionGamificacion(a.id); cargarCatalogo(); };

  return (
    <>
      {!ocultarBoton && (
        <button onClick={() => setAbierto(true)} className="text-xs px-3 py-1.5 rounded-full bg-violet-500 text-white font-semibold">
          ⚡ Puntos
        </button>
      )}
      {abierto && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.4)" }} onClick={() => setAbierto(false)}>
          <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl shadow-xl p-4 w-full max-w-lg max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-800">Gamificación — {estudiante.nombre}</h3>
              <div className="flex items-center gap-2">
                <button onClick={() => { setGestionando((v) => !v); setFormAbierto(false); }} className="text-xs text-slate-400 hover:text-violet-600">{gestionando ? "✕ Salir" : "⚙️ Gestionar"}</button>
                <button onClick={() => setAbierto(false)} className="text-slate-400">✕</button>
              </div>
            </div>
            <div className="flex gap-1 mb-3 flex-wrap">
              {TABS.map((t) => (
                <button key={t.key} onClick={() => { setTab(t.key); setFormAbierto(false); }}
                  className={`text-xs px-2.5 py-1.5 rounded-full ${tab === t.key ? "bg-violet-500 text-white" : "bg-violet-50 text-violet-600"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {gestionando && (
              <div className="mb-3">
                {formAbierto ? (
                  <AccionGamificacionForm tab={tab} accion={editando} onCancelar={() => setFormAbierto(false)} onGuardado={() => { setFormAbierto(false); setEditando(null); cargarCatalogo(); }} />
                ) : (
                  <button onClick={() => { setEditando(null); setFormAbierto(true); }} className="text-xs font-semibold text-violet-500 mb-2">+ Agregar acción a "{TABS.find((t) => t.key === tab)?.label}"</button>
                )}
              </div>
            )}

            {cargandoCatalogo ? (
              <div className="text-xs text-slate-400">Cargando…</div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {listaActual.map((a) => (
                  gestionando ? (
                    <div key={a.id} className={`text-xs text-left px-2.5 py-2 rounded-xl flex items-center justify-between ${a.xp >= 0 ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      <div className="flex items-center gap-1.5">
                        {a.emoji && <span className="text-base">{a.emoji}</span>}
                        <div>
                          {a.label}<div className="text-[10px] opacity-70">{a.xp > 0 ? "+" : ""}{a.xp} XP</div>
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0 ml-1">
                        <button onClick={() => { setEditando(a); setFormAbierto(true); }} className="opacity-60 hover:opacity-100">✏️</button>
                        <button onClick={() => eliminar(a)} className="opacity-60 hover:opacity-100">🗑</button>
                      </div>
                    </div>
                  ) : (
                    <button key={a.id} disabled={cargando} onClick={() => aplicar(a)}
                      className={`text-xs text-left px-2.5 py-2 rounded-xl flex items-center gap-1.5 ${a.xp >= 0 ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-rose-50 text-rose-700 hover:bg-rose-100"}`}>
                      {a.emoji && <span className="text-base shrink-0">{a.emoji}</span>}
                      <span>{a.label}<div className="text-[10px] opacity-70">{a.xp > 0 ? "+" : ""}{a.xp} XP</div></span>
                    </button>
                  )
                ))}
                {listaActual.length === 0 && <p className="text-xs text-slate-400 col-span-2">Todavía no hay acciones en esta pestaña.</p>}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function InclusionBadge({ estudiante, size = "text-sm" }) {
  if (!estudiante?.piar && !estudiante?.dua) return null;
  const partes = [estudiante.piar && "PIAR", estudiante.dua && "DUA"].filter(Boolean).join(" · ");
  return <span title={`Proceso de inclusión activo: ${partes}`} className={size}>🧩</span>;
}

const TIPOS_APOYO = ["Humano", "Técnico", "Tecnológico", "Comunicativo", "Pedagógico", "Otro"];
const INDICADORES_SEGUIMIENTO = ["Permanente", "Temporal", "Por periodo", "Por actividad"];

function AjusteConSeguimiento({ ajuste, onEliminado }) {
  const [expandido, setExpandido] = useState(false);
  const [seguimientos, setSeguimientos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [nota, setNota] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [requiereModificacion, setRequiereModificacion] = useState(false);

  const cargar = () => { setCargando(true); api.fetchPiarSeguimiento(ajuste.id).then((d) => { setSeguimientos(d); setCargando(false); }); };
  useEffect(() => { if (expandido) cargar(); }, [expandido]);

  const agregar = async () => {
    if (!nota.trim()) return;
    await api.crearPiarSeguimiento(ajuste.id, { nota: nota.trim(), periodo_academico: periodo.trim() || null, requiere_modificacion: requiereModificacion });
    setNota(""); setPeriodo(""); setRequiereModificacion(false);
    cargar();
  };

  const eliminar = async () => {
    if (!confirm("¿Eliminar este ajuste razonable y todo su seguimiento?")) return;
    await api.eliminarPiarAjuste(ajuste.id);
    onEliminado();
  };

  return (
    <div className="border border-slate-200 rounded-lg p-3">
      <div className="flex justify-between items-start">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-violet-700">{ajuste.area_asignatura || "General"}{ajuste.tipo_apoyo ? ` · Apoyo ${ajuste.tipo_apoyo.toLowerCase()}` : ""}</div>
          {ajuste.objetivo && <div className="text-xs text-slate-700 mt-1"><b>Objetivo:</b> {ajuste.objetivo}</div>}
          {ajuste.barrera_identificada && <div className="text-xs text-slate-500 mt-0.5"><b>Barrera:</b> {ajuste.barrera_identificada}</div>}
          {ajuste.descripcion_ajuste && <div className="text-xs text-slate-500 mt-0.5"><b>Ajuste:</b> {ajuste.descripcion_ajuste}</div>}
          {ajuste.indicador_seguimiento && <div className="text-[10px] text-slate-400 mt-0.5">Seguimiento: {ajuste.indicador_seguimiento}</div>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={eliminar} className="text-[10px] text-slate-300 hover:text-rose-500">🗑</button>
          <button onClick={() => setExpandido((v) => !v)} className="text-[11px] text-violet-500">{expandido ? "▲" : "▼ Seguimiento"}</button>
        </div>
      </div>

      {expandido && (
        <div className="mt-2 pt-2 border-t border-slate-200">
          <div className="bg-slate-50 rounded-lg p-2 mb-2">
            <textarea value={nota} onChange={(e) => setNota(e.target.value)} rows={2} placeholder="¿Funcionó el ajuste? Observación libre…"
              className="w-full text-xs rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none" />
            <div className="flex items-center gap-2 flex-wrap">
              <input value={periodo} onChange={(e) => setPeriodo(e.target.value)} placeholder="Periodo (opcional)"
                className="text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none w-32" />
              <label className="flex items-center gap-1 text-[11px] text-slate-500">
                <input type="checkbox" checked={requiereModificacion} onChange={(e) => setRequiereModificacion(e.target.checked)} /> Requiere modificar el ajuste
              </label>
              <button onClick={agregar} className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-violet-500 text-white ml-auto">+ Agregar</button>
            </div>
          </div>
          {cargando ? (
            <div className="text-[11px] text-slate-400">Cargando…</div>
          ) : seguimientos.length === 0 ? (
            <div className="text-[11px] text-slate-400">Sin registros todavía.</div>
          ) : (
            <div className="space-y-1.5">
              {seguimientos.map((s) => (
                <div key={s.id} className="text-[11px] bg-white border border-slate-200 rounded-lg p-2">
                  <div className="flex justify-between">
                    <span className="text-slate-400">{s.fecha}{s.periodo_academico ? ` · ${s.periodo_academico}` : ""} · {s.autor_nombre}</span>
                    {s.requiere_modificacion && <span className="text-amber-600 font-semibold">⚠ Requiere modificar</span>}
                  </div>
                  <div className="text-slate-600 mt-0.5">{s.nota}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PiarCompleto({ estudianteId }) {
  const [formularios, setFormularios] = useState([]);
  const [formularioActivo, setFormularioActivo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [creandoForm, setCreandoForm] = useState(false);

  const cargarFormularios = async () => {
    setCargando(true);
    const data = await api.fetchPiarFormularios(estudianteId);
    setFormularios(data);
    if (data.length > 0 && !formularioActivo) setFormularioActivo(data[0]);
    setCargando(false);
  };
  useEffect(() => { cargarFormularios(); }, [estudianteId]);

  if (cargando) return <div className="text-xs text-slate-400">Cargando PIAR…</div>;

  if (formularios.length === 0 && !creandoForm) {
    return (
      <div className="bg-violet-50 rounded-xl p-4 text-center">
        <p className="text-xs text-slate-500 mb-2">Todavía no hay un formulario PIAR diligenciado para este estudiante.</p>
        <button onClick={() => setCreandoForm(true)} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white">+ Diligenciar formulario PIAR</button>
      </div>
    );
  }

  if (creandoForm) {
    return <NuevoPiarFormulario estudianteId={estudianteId} onCancelar={() => setCreandoForm(false)} onCreado={async (f) => { setCreandoForm(false); await cargarFormularios(); setFormularioActivo(f); }} />;
  }

  return (
    <div>
      {formularios.length > 1 && (
        <select value={formularioActivo?.id} onChange={(e) => setFormularioActivo(formularios.find((f) => f.id === parseInt(e.target.value, 10)))}
          className="w-full text-xs rounded-lg px-2 py-1.5 mb-3 border border-slate-200 outline-none">
          {formularios.map((f) => <option key={f.id} value={f.id}>Diligenciado {f.fecha_diligenciamiento || "(sin fecha)"}</option>)}
        </select>
      )}
      {formularioActivo && <PiarFormularioDetalle formulario={formularioActivo} onNuevoFormulario={() => setCreandoForm(true)} onEliminado={cargarFormularios} />}
    </div>
  );
}

function NuevoPiarFormulario({ estudianteId, onCancelar, onCreado }) {
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [lugar, setLugar] = useState("");
  const [institucion, setInstitucion] = useState("");
  const [guardando, setGuardando] = useState(false);

  const crear = async () => {
    setGuardando(true);
    try {
      const f = await api.crearPiarFormulario(estudianteId, { fecha_diligenciamiento: fecha || null, lugar_diligenciamiento: lugar.trim() || null, institucion_educativa: institucion.trim() || null });
      onCreado(f);
    } catch (e) {
      alert("Error al crear: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="bg-violet-50 rounded-xl p-4">
      <label className="text-xs text-slate-500 block mb-1">Fecha de diligenciamiento</label>
      <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
      <label className="text-xs text-slate-500 block mb-1">Lugar de diligenciamiento (opcional)</label>
      <input value={lugar} onChange={(e) => setLugar(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
      <label className="text-xs text-slate-500 block mb-1">Institución educativa (opcional)</label>
      <input value={institucion} onChange={(e) => setInstitucion(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
        <button disabled={guardando} onClick={crear} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Creando…" : "Crear formulario"}
        </button>
      </div>
    </div>
  );
}

function PiarFormularioDetalle({ formulario, onNuevoFormulario, onEliminado }) {
  const [tab, setTab] = useState("ajustes"); // "ajustes" | "sensibles"
  const [ajustes, setAjustes] = useState([]);
  const [cargandoAjustes, setCargandoAjustes] = useState(true);
  const [formAjusteAbierto, setFormAjusteAbierto] = useState(false);

  const cargarAjustes = () => { setCargandoAjustes(true); api.fetchPiarAjustes(formulario.id).then((d) => { setAjustes(d); setCargandoAjustes(false); }); };
  useEffect(() => { cargarAjustes(); }, [formulario.id]);

  return (
    <div>
      <div className="text-[11px] text-slate-400 mb-2">
        Diligenciado: {formulario.fecha_diligenciamiento || "—"}{formulario.lugar_diligenciamiento ? ` · ${formulario.lugar_diligenciamiento}` : ""}
      </div>
      <div className="flex gap-1 mb-3 rounded-full bg-slate-100 p-1 w-fit">
        <button onClick={() => setTab("ajustes")} className={`text-xs px-3 py-1.5 rounded-full ${tab === "ajustes" ? "bg-violet-500 text-white" : "text-slate-600"}`}>Ajustes razonables</button>
        <button onClick={() => setTab("sensibles")} className={`text-xs px-3 py-1.5 rounded-full ${tab === "sensibles" ? "bg-violet-500 text-white" : "text-slate-600"}`}>Datos de salud/hogar</button>
      </div>

      {tab === "ajustes" && (
        <div>
          {cargandoAjustes ? (
            <div className="text-xs text-slate-400">Cargando…</div>
          ) : (
            <div className="space-y-2 mb-2">
              {ajustes.map((a) => <AjusteConSeguimiento key={a.id} ajuste={a} onEliminado={cargarAjustes} />)}
            </div>
          )}
          {formAjusteAbierto ? (
            <NuevoAjusteForm formularioId={formulario.id} onCancelar={() => setFormAjusteAbierto(false)} onCreado={() => { setFormAjusteAbierto(false); cargarAjustes(); }} />
          ) : (
            <button onClick={() => setFormAjusteAbierto(true)} className="text-xs text-violet-500">+ Agregar ajuste razonable</button>
          )}
        </div>
      )}

      {tab === "sensibles" && <PiarDatosSensiblesForm formularioId={formulario.id} />}

      <button onClick={onNuevoFormulario} className="text-[11px] text-slate-400 mt-4">+ Diligenciar un nuevo formulario (revisión)</button>
    </div>
  );
}

function NuevoAjusteForm({ formularioId, onCancelar, onCreado }) {
  const [area, setArea] = useState("");
  const [objetivo, setObjetivo] = useState("");
  const [barrera, setBarrera] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [tipoApoyo, setTipoApoyo] = useState("Pedagógico");
  const [indicador, setIndicador] = useState("Por periodo");
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!descripcion.trim()) { alert("Describí el ajuste."); return; }
    setGuardando(true);
    try {
      await api.crearPiarAjuste(formularioId, {
        area_asignatura: area.trim() || null, objetivo: objetivo.trim() || null, barrera_identificada: barrera.trim() || null,
        descripcion_ajuste: descripcion.trim(), tipo_apoyo: tipoApoyo, indicador_seguimiento: indicador,
      });
      onCreado();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="bg-violet-50 rounded-lg p-3 mt-2">
      <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Área/asignatura (ej: Matemáticas, Comportamental…)"
        className="w-full text-xs rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none" />
      <input value={objetivo} onChange={(e) => setObjetivo(e.target.value)} placeholder="Objetivo"
        className="w-full text-xs rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none" />
      <input value={barrera} onChange={(e) => setBarrera(e.target.value)} placeholder="Barrera identificada"
        className="w-full text-xs rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none" />
      <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={2} placeholder="Descripción del ajuste"
        className="w-full text-xs rounded-lg px-2 py-1.5 mb-1.5 border border-slate-200 outline-none" />
      <div className="flex gap-1.5 mb-2">
        <select value={tipoApoyo} onChange={(e) => setTipoApoyo(e.target.value)} className="flex-1 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none">
          {TIPOS_APOYO.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={indicador} onChange={(e) => setIndicador(e.target.value)} className="flex-1 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none">
          {INDICADORES_SEGUIMIENTO.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="text-xs text-slate-500 px-2 py-1">Cancelar</button>
        <button disabled={guardando} onClick={guardar} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Guardando…" : "Agregar"}
        </button>
      </div>
    </div>
  );
}

function PiarDatosSensiblesForm({ formularioId }) {
  const [datos, setDatos] = useState({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { api.fetchPiarDatosSensibles(formularioId).then((d) => { setDatos(d || {}); setCargando(false); }); }, [formularioId]);

  const campo = (clave) => datos[clave] || "";
  const set = (clave, valor) => setDatos((prev) => ({ ...prev, [clave]: valor }));

  const guardar = async () => {
    setGuardando(true);
    try {
      await api.guardarPiarDatosSensibles(formularioId, {
        afiliacion_salud: campo("afiliacion_salud") || null, diagnostico_medico: campo("diagnostico_medico") || null,
        atencion_medica: campo("atencion_medica") || null, medicamentos: campo("medicamentos") || null, apoyos_tecnicos: campo("apoyos_tecnicos") || null,
        nombre_madre: campo("nombre_madre") || null, nombre_padre: campo("nombre_padre") || null, nombre_cuidador: campo("nombre_cuidador") || null,
        ocupacion_madre: campo("ocupacion_madre") || null, ocupacion_padre: campo("ocupacion_padre") || null,
        redes_apoyo: campo("redes_apoyo") || null, otras_observaciones: campo("otras_observaciones") || null,
      });
      alert("Guardado.");
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  if (cargando) return <div className="text-xs text-slate-400">Cargando…</div>;

  const Campo = ({ etiqueta, clave, textarea }) => (
    <div className="mb-2">
      <label className="text-[11px] text-slate-500 block mb-1">{etiqueta}</label>
      {textarea ? (
        <textarea value={campo(clave)} onChange={(e) => set(clave, e.target.value)} rows={2} className="w-full text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
      ) : (
        <input value={campo(clave)} onChange={(e) => set(clave, e.target.value)} className="w-full text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
      )}
    </div>
  );

  return (
    <div>
      <p className="text-[10px] text-amber-600 bg-amber-50 rounded-lg p-2 mb-3">🔒 Información sensible de salud y hogar — manejar con confidencialidad.</p>
      <div className="text-xs font-semibold text-slate-600 mb-2">Entorno salud</div>
      <Campo etiqueta="Afiliación en salud" clave="afiliacion_salud" />
      <Campo etiqueta="Diagnóstico médico" clave="diagnostico_medico" textarea />
      <Campo etiqueta="Atención médica" clave="atencion_medica" textarea />
      <Campo etiqueta="Medicamentos" clave="medicamentos" textarea />
      <Campo etiqueta="Apoyos técnicos" clave="apoyos_tecnicos" textarea />
      <div className="text-xs font-semibold text-slate-600 mb-2 mt-3">Entorno hogar</div>
      <Campo etiqueta="Nombre de la madre" clave="nombre_madre" />
      <Campo etiqueta="Ocupación de la madre" clave="ocupacion_madre" />
      <Campo etiqueta="Nombre del padre" clave="nombre_padre" />
      <Campo etiqueta="Ocupación del padre" clave="ocupacion_padre" />
      <Campo etiqueta="Nombre del cuidador (si aplica)" clave="nombre_cuidador" />
      <Campo etiqueta="Redes de apoyo" clave="redes_apoyo" textarea />
      <Campo etiqueta="Otras observaciones" clave="otras_observaciones" textarea />
      <button disabled={guardando} onClick={guardar} className="w-full text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60 mt-1">
        {guardando ? "Guardando…" : "Guardar datos sensibles"}
      </button>
    </div>
  );
}

function EntradaCodiceDocente({ entrada, onCambio }) {
  const [comentarios, setComentarios] = useState([]);
  const [comentando, setComentando] = useState(false);
  const [calificando, setCalificando] = useState(false);
  const [notaTemp, setNotaTemp] = useState(entrada.nota ?? "");
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(true);

  const cargar = () => api.fetchComentariosCodice(entrada.id).then((d) => { setComentarios(d); setCargando(false); });
  useEffect(() => { cargar(); if (!entrada.revisado) api.marcarCodiceRevisado(entrada.id); }, [entrada.id]);

  const enviar = async () => {
    if (!texto.trim()) return;
    await api.crearComentarioCodice(entrada.id, texto.trim());
    setTexto(""); setComentando(false);
    cargar();
  };

  const guardarNota = async () => {
    const valor = parseFloat(String(notaTemp).replace(",", "."));
    if (isNaN(valor)) { alert("Escribí una nota válida."); return; }
    try {
      await api.calificarEntradaCodice(entrada, entrada.estudiante_id, entrada.grado_id, valor, entrada.categoria_id, null);
      setCalificando(false);
      onCambio && onCambio();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
  };

  return (
    <div className={`rounded-xl p-3 ${entrada.autor_docente_id ? "bg-violet-50 border border-violet-100" : "bg-slate-50"}`}>
      <div className="text-[11px] text-slate-400 mb-1">
        {entrada.fecha}{entrada.materia_nombre ? ` · ${entrada.materia_nombre}` : ""}
        {entrada.autor_docente_id && <span className="ml-1.5 text-violet-600 font-semibold">· ✍️ Escrita por vos</span>}
      </div>
      {entrada.titulo && <div className="text-sm font-bold text-slate-800 mb-1">{entrada.titulo}</div>}
      {entrada.tarea_titulo && <div className="text-[11px] text-violet-500 mb-1">🔗 Vinculada a: {entrada.tarea_titulo}</div>}
      <TextoEnriquecido html={entrada.contenido} className="text-xs text-slate-600 mb-2" />
      {!cargando && comentarios.length > 0 && (
        <div className="space-y-1.5 mb-2">
          {comentarios.map((c) => (
            <div key={c.id} className="bg-white rounded-lg p-2 text-[11px]">
              <span className="font-semibold text-violet-600">{c.autor_nombre}: </span>
              <span className="text-slate-600">{c.comentario}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        {comentando ? (
          <div className="flex gap-1.5 flex-1 min-w-[180px]">
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribí tu comentario…" className="flex-1 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
            <button onClick={enviar} className="text-xs px-2.5 py-1.5 rounded-lg bg-violet-500 text-white">Enviar</button>
            <button onClick={() => setComentando(false)} className="text-xs text-slate-400">✕</button>
          </div>
        ) : (
          <button onClick={() => setComentando(true)} className="text-[11px] text-violet-500">💬 Comentar</button>
        )}
        {calificando ? (
          <div className="flex gap-1.5 items-center">
            <input type="text" inputMode="decimal" value={notaTemp} onChange={(e) => setNotaTemp(e.target.value)} placeholder="Nota" className="w-14 text-xs text-center rounded px-2 py-1 border border-slate-200 outline-none" />
            <button onClick={guardarNota} className="text-xs px-2 py-1 rounded bg-violet-500 text-white">✔</button>
            <button onClick={() => setCalificando(false)} className="text-xs text-slate-400">✕</button>
          </div>
        ) : (
          <button onClick={() => setCalificando(true)} className="text-[11px] text-violet-500">{entrada.nota !== null && entrada.nota !== undefined ? `Nota: ${entrada.nota} ✏️` : "+ Poner nota"}</button>
        )}
      </div>
    </div>
  );
}

function NuevaEntradaCodiceDocenteForm({ estudianteId, onCancelar, onCreada }) {
  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");
  const [materiaId, setMateriaId] = useState("");
  const [materias, setMaterias] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => { api.fetchMaterias().then(setMaterias); }, []);

  const guardar = async () => {
    if (!contenido.trim()) { alert("Escribí el contenido de la entrada."); return; }
    setGuardando(true);
    try {
      await api.crearEntradaCodiceDocente(estudianteId, {
        titulo: titulo.trim() || null, contenido: contenido.trim(),
        materia_id: materiaId ? parseInt(materiaId, 10) : null,
      });
      onCreada();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="bg-violet-50 rounded-xl p-3 mb-3">
      <p className="text-[11px] text-slate-500 mb-2">Esta entrada la va a ver el estudiante en su propio Códice, marcada como escrita por vos.</p>
      <select value={materiaId} onChange={(e) => setMateriaId(e.target.value)} className="w-full text-xs rounded-lg px-2 py-1.5 mb-2 border border-slate-200 outline-none bg-white">
        <option value="">Sin materia específica</option>
        {materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
      </select>
      <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título (opcional)"
        className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none bg-white" />
      <div className="mb-2"><EditorTexto value={contenido} onChange={setContenido} minHeight={90} placeholder="Escribí la entrada — por ejemplo, recordarle una actividad o dejarle una reflexión guía" /></div>
      <div className="flex justify-end gap-2">
        <button onClick={onCancelar} className="text-xs text-slate-500 px-2 py-1.5">Cancelar</button>
        <button disabled={guardando} onClick={guardar} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Guardando…" : "Agregar al Códice del estudiante"}
        </button>
      </div>
    </div>
  );
}

function CodiceDocenteModal({ estudiante, onClose }) {
  const [entradas, setEntradas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [formAbierto, setFormAbierto] = useState(false);

  const cargar = () => api.fetchEntradasCodice(estudiante.id).then((d) => { setEntradas(d); setCargando(false); });
  useEffect(() => { cargar(); }, [estudiante.id]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📖 Códice de {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        {formAbierto ? (
          <NuevaEntradaCodiceDocenteForm estudianteId={estudiante.id} onCancelar={() => setFormAbierto(false)} onCreada={() => { setFormAbierto(false); cargar(); }} />
        ) : (
          <button onClick={() => setFormAbierto(true)} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-violet-500 text-white mb-3">+ Nueva entrada</button>
        )}

        {cargando ? (
          <div className="text-sm text-slate-400">Cargando…</div>
        ) : entradas.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">Este estudiante todavía no tiene ninguna entrada.</p>
        ) : (
          <div className="space-y-2">
            {entradas.map((e) => <EntradaCodiceDocente key={e.id} entrada={{ ...e, grado_id: estudiante.grado_id }} onCambio={cargar} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export function InclusionModal({ estudiante, materiaId, onClose, onGuardado }) {
  const [piar, setPiar] = useState(!!estudiante.piar);
  const [dua, setDua] = useState(!!estudiante.dua);
  const [ajustes, setAjustes] = useState(estudiante.ajustes_inclusion || "");
  const [guardando, setGuardando] = useState(false);
  const [seguimientos, setSeguimientos] = useState([]);
  const [cargandoSeg, setCargandoSeg] = useState(true);
  const [nuevoTipo, setNuevoTipo] = useState("General");
  const [nuevaObs, setNuevaObs] = useState("");

  const cargarSeguimientos = () => {
    setCargandoSeg(true);
    api.fetchSeguimientosInclusion(estudiante.id).then((d) => { setSeguimientos(d); setCargandoSeg(false); });
  };
  useEffect(() => { cargarSeguimientos(); }, [estudiante.id]);

  const guardar = async () => {
    setGuardando(true);
    try {
      await api.guardarInclusion(estudiante.id, { piar, dua, ajustes_inclusion: ajustes.trim() || null });
      onGuardado?.({ ...estudiante, piar, dua, ajustes_inclusion: ajustes.trim() || null });
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  const agregarSeguimiento = async () => {
    if (!nuevaObs.trim()) return;
    try {
      await api.crearSeguimientoInclusion(estudiante.id, materiaId, nuevoTipo, nuevaObs.trim());
      setNuevaObs("");
      cargarSeguimientos();
    } catch (e) {
      alert("Error al guardar el seguimiento: " + e.message);
    }
  };

  const borrarSeguimiento = async (id) => {
    if (!confirm("¿Eliminar este registro de seguimiento?")) return;
    await api.eliminarSeguimientoInclusion(id);
    cargarSeguimientos();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">🧩 Proceso de inclusión — {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        <div className="flex gap-4 mb-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={piar} onChange={(e) => setPiar(e.target.checked)} /> Tiene PIAR
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={dua} onChange={(e) => setDua(e.target.checked)} /> Aplica DUA
          </label>
        </div>

        <label className="text-xs text-slate-500 block mb-1">Ajustes razonables / apoyos acordados</label>
        <textarea value={ajustes} onChange={(e) => setAjustes(e.target.value)} rows={3}
          placeholder="Ej: Tiempo adicional en evaluaciones, material en letra ampliada, ubicación cerca al docente…"
          className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />

        <button disabled={guardando} onClick={guardar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60 mb-4">
          {guardando ? "Guardando…" : "Guardar"}
        </button>

        <div className="border-t border-slate-200 pt-4">
          <div className="text-xs font-semibold text-slate-600 mb-2">Bitácora de seguimiento</div>

          <div className="bg-violet-50 rounded-lg p-3 mb-3">
            <div className="flex gap-2 mb-2">
              {["PIAR", "DUA", "General"].map((t) => (
                <button key={t} onClick={() => setNuevoTipo(t)} className={`text-xs px-2.5 py-1 rounded-full ${nuevoTipo === t ? "bg-violet-500 text-white" : "bg-white text-slate-600"}`}>{t}</button>
              ))}
            </div>
            <textarea value={nuevaObs} onChange={(e) => setNuevaObs(e.target.value)} rows={2}
              placeholder="Ej: Se aplicó tiempo adicional en la evaluación del periodo, buen desempeño…"
              className="w-full text-xs rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
            <button onClick={agregarSeguimiento} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white">+ Agregar al seguimiento</button>
          </div>

          {cargandoSeg ? (
            <div className="text-xs text-slate-400">Cargando…</div>
          ) : seguimientos.length === 0 ? (
            <div className="text-xs text-slate-400">Todavía no hay registros de seguimiento.</div>
          ) : (
            <div className="space-y-2">
              {seguimientos.map((s) => (
                <div key={s.id} className="border border-slate-200 rounded-lg p-2">
                  <div className="flex justify-between items-start">
                    <div className="text-[11px] font-semibold text-violet-600">{s.tipo} · {s.fecha}{s.materias?.nombre ? ` · ${s.materias.nombre}` : ""}</div>
                    <button onClick={() => borrarSeguimiento(s.id)} className="text-[10px] text-slate-300 hover:text-rose-500">✕</button>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{s.observacion}</div>
                  <div className="text-[10px] text-slate-400 mt-1">{s.profesores?.nombre}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TrasladoModal({ estudiante, grados, gradoActual, onClose, onTrasladado }) {
  const opciones = grados.filter((g) => g.id !== gradoActual);
  const [destino, setDestino] = useState(opciones[0]?.id || "");
  const [reiniciarGrupo, setReiniciarGrupo] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const trasladar = async () => {
    if (!destino) return;
    if (!confirm(`¿Trasladar a ${estudiante.nombre} al grado ${destino}? Conserva todas sus notas, asistencia y actas.`)) return;
    setGuardando(true);
    try {
      await api.trasladarEstudiante(estudiante.id, destino, reiniciarGrupo);
      onTrasladado();
      onClose();
    } catch (e) {
      alert("Error al trasladar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">🔀 Trasladar de grado</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          {estudiante.nombre} pasa del grado {gradoActual} a otro grado, conservando sus notas, asistencia, actas y progreso —
          no hace falta volver a crearlo ni recalificarlo.
        </p>

        <label className="text-xs text-slate-500 block mb-1">Grado destino</label>
        <select value={destino} onChange={(e) => setDestino(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none">
          {opciones.map((g) => <option key={g.id} value={g.id}>Grado {g.id}</option>)}
        </select>

        <label className="flex items-center gap-2 text-xs text-slate-600 mb-4">
          <input type="checkbox" checked={reiniciarGrupo} onChange={(e) => setReiniciarGrupo(e.target.checked)} />
          Reiniciar su grupo/reino a "Sin grupo" (recomendado, ya que los grupos suelen ser propios de cada grado)
        </label>

        <button disabled={guardando || !destino} onClick={trasladar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Trasladando…" : "Confirmar traslado"}
        </button>
      </div>
    </div>
  );
}

function DocumentoModal({ estudiante, onClose, onGuardado }) {
  const [documento, setDocumento] = useState(estudiante.documento || "");
  const [tipoDocumento, setTipoDocumento] = useState(estudiante.tipo_documento || "RC");
  const [fechaNacimiento, setFechaNacimiento] = useState(estudiante.fecha_nacimiento || "");
  const [eps, setEps] = useState(estudiante.eps || "");
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    setGuardando(true);
    try {
      await api.guardarDocumento(estudiante.id, documento, { tipo_documento: tipoDocumento, fecha_nacimiento: fechaNacimiento || null, eps: eps.trim() || null });
      onGuardado(documento.trim() || null);
      onClose();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">🪪 Identificación — {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">
          Se guarda completo, pero en las actas oficiales solo se muestran los últimos 4 dígitos.
        </p>
        <div className="grid grid-cols-2 gap-2 mb-2">
          <select value={tipoDocumento} onChange={(e) => setTipoDocumento(e.target.value)} className="text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none">
            <option value="RC">RC</option>
            <option value="TI">TI</option>
            <option value="CC">CC</option>
            <option value="CE">CE</option>
            <option value="PPT">PPT</option>
          </select>
          <input value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="Número de documento"
            className="text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none" />
        </div>
        <label className="text-xs text-slate-500 block mb-1">Fecha de nacimiento</label>
        <input type="date" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <label className="text-xs text-slate-500 block mb-1">EPS</label>
        <input value={eps} onChange={(e) => setEps(e.target.value)} placeholder="Nombre de la EPS"
          className="w-full text-sm rounded-lg px-3 py-2 mb-4 border border-slate-200 outline-none" />
        <button disabled={guardando} onClick={guardar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}

export function FotoLightbox({ url, nombre, onClose }) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" style={{ background: "rgba(0,0,0,0.75)" }} onClick={onClose}>
      <img src={url} alt={nombre} className="rounded-2xl shadow-2xl" style={{ maxWidth: "min(80vw, 420px)", maxHeight: "80vh", objectFit: "contain" }} />
      <button onClick={onClose} className="absolute top-4 right-4 text-white text-2xl">✕</button>
    </div>,
    document.body
  );
}

const CATEGORIA_INFO = {
  academico: { label: "Académico", color: "#3B82F6", emoji: "📘" },
  convivencial: { label: "Convivencial", color: "#F59E0B", emoji: "🤝" },
  general: { label: "General", color: "#8B5CF6", emoji: "⚡" },
  respeto: { label: "Respeto", color: "#22C55E", emoji: "🌱" },
  responsabilidad: { label: "Responsabilidad", color: "#22C55E", emoji: "✅" },
  confiabilidad: { label: "Confiabilidad", color: "#22C55E", emoji: "🤲" },
  justicia: { label: "Justicia", color: "#22C55E", emoji: "⚖️" },
  solidaridad: { label: "Solidaridad", color: "#22C55E", emoji: "💛" },
  ciudadania: { label: "Ciudadanía", color: "#22C55E", emoji: "🏛️" },
};

export function HistorialGamificacionModal({ estudiante, onClose }) {
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState("todas");

  useEffect(() => { api.fetchHistorialGamificacion(estudiante.id).then((d) => { setHistorial(d); setCargando(false); }); }, [estudiante.id]);

  const visibles = filtro === "todas" ? historial : historial.filter((h) => h.categoria === filtro);
  const categoriasPresentes = Array.from(new Set(historial.map((h) => h.categoria)));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📜 Historial de comportamiento — {estudiante.nombre}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        {categoriasPresentes.length > 0 && (
          <div className="flex gap-1 mb-3 flex-wrap">
            <button onClick={() => setFiltro("todas")} className={`text-xs px-3 py-1.5 rounded-full ${filtro === "todas" ? "bg-violet-500 text-white" : "bg-violet-50 text-violet-600"}`}>Todas</button>
            {categoriasPresentes.map((c) => {
              const info = CATEGORIA_INFO[c] || { label: c, color: "#94A3B8", emoji: "•" };
              return (
                <button key={c} onClick={() => setFiltro(c)} className={`text-xs px-3 py-1.5 rounded-full ${filtro === c ? "text-white" : ""}`}
                  style={filtro === c ? { background: info.color } : { background: `${info.color}18`, color: info.color }}>
                  {info.emoji} {info.label}
                </button>
              );
            })}
          </div>
        )}

        {cargando ? (
          <div className="text-sm text-slate-400">Cargando…</div>
        ) : visibles.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-4">Todavía no hay acciones registradas para este estudiante.</p>
        ) : (
          <div className="space-y-1.5">
            {visibles.map((h) => {
              const info = CATEGORIA_INFO[h.categoria] || { label: h.categoria, color: "#94A3B8", emoji: "•" };
              return (
                <div key={h.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-700">{h.etiqueta}</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(h.ts).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })}
                      <span style={{ color: info.color }}> · {info.emoji} {info.label}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-[11px]">
                    <div className={h.xp >= 0 ? "text-emerald-600 font-semibold" : "text-rose-500 font-semibold"}>{h.xp > 0 ? "+" : ""}{h.xp} XP</div>
                    <div className="text-slate-400">{h.vida > 0 ? "+" : ""}{h.vida} vida</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Área del Estudiante — reemplaza el menú chico de "⋯ Más" por una
// pantalla completa, organizada por categorías, con todo lo que involucra
// a este estudiante en un solo lugar. Reutiliza los mismos modales de
// siempre (Actas, Observador, etc.) — solo cambia cómo se llega a ellos.
function AreaEstudiante({ estudiante, progreso, grados, onClose, onAbrir }) {
  const CATEGORIAS = [
    {
      titulo: "🎓 Académico y seguimiento",
      items: [
        { key: "resumen", label: "Resumen del estudiante", icono: "📊" },
        { key: "observador", label: "Observador del Estudiante", icono: "📋" },
        { key: "tutorias", label: "Tutoría individual", icono: "🧑‍🏫" },
      ],
    },
    {
      titulo: "🤝 Convivencia",
      items: [
        { key: "actas", label: "Actas", icono: "📋" },
        { key: "historial", label: "Historial de comportamiento", icono: "📜" },
        { key: "remision", label: "Remisión a Orientación", icono: "📨" },
      ],
    },
    {
      titulo: "🧩 Apoyo e inclusión",
      items: [
        { key: "inclusion", label: estudiante.piar || estudiante.dua ? "Inclusión (PIAR/DUA activo)" : "Inclusión (sin registrar)", icono: "🧩" },
      ],
    },
    {
      titulo: "🪪 Datos y administración",
      items: [
        { key: "documento", label: "Documento / datos personales", icono: "🪪" },
        onAbrir.traslado ? { key: "traslado", label: "Trasladar de grado", icono: "🔀" } : null,
      ].filter(Boolean),
    },
    {
      titulo: "🎮 Vida en CÓDICE",
      items: [
        { key: "codice", label: "Ver Códice", icono: "📖" },
      ],
    },
  ];

  const COLOR_CATEGORIA = {
    "🎓 Académico y seguimiento": "#7C3AED",
    "🤝 Convivencia": "#F59E0B",
    "🧩 Apoyo e inclusión": "#3B82F6",
    "🪪 Datos y administración": "#64748B",
    "🎮 Vida en CÓDICE": "#10B981",
  };

  return (
    <div className="fixed inset-0 z-20 bg-white overflow-y-auto">
      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        <button onClick={onClose} className="text-sm text-violet-500 mb-4">← Volver</button>

        <div className="flex items-center gap-4 mb-6">
          {api.urlFotoEstudiante(estudiante) ? (
            <img src={api.urlFotoEstudiante(estudiante)} alt={estudiante.nombre} className="w-16 h-16 rounded-full object-cover border-2 border-violet-100" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-violet-100 flex items-center justify-center text-2xl font-bold text-violet-500">
              {estudiante.nombre?.[0] || "?"}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-800 truncate">{estudiante.nombre}</h2>
            <p className="text-xs text-slate-400">Curso {estudiante.grado_id} {(estudiante.piar || estudiante.dua) && <span className="ml-1">🧩</span>}</p>
            <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-500">
              <span>🪙 {progreso.monedas || 0}</span>
              <span>⭐ {progreso.xp || 0} XP</span>
              <span>❤️ {progreso.vida ?? 100}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CATEGORIAS.map((cat) => {
            const color = COLOR_CATEGORIA[cat.titulo] || "#7C3AED";
            return (
              <div key={cat.titulo} className="rounded-2xl border p-4" style={{ background: `${color}0D`, borderColor: `${color}40` }}>
                <h3 className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color }}>{cat.titulo}</h3>
                <div className="space-y-2">
                  {cat.items.map((item) => (
                    <button key={item.key} onClick={() => onAbrir[item.key]()}
                      className="w-full flex items-center gap-2.5 bg-white rounded-xl border border-slate-200 shadow-sm px-3 py-2.5 text-left hover:shadow-md transition"
                      style={{ borderColor: `${color}30` }}>
                      <span className="text-lg">{item.icono}</span>
                      <span className="text-sm font-medium text-slate-700">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 pt-4 border-t border-slate-200">
          <button onClick={() => { if (confirm(`¿Quitar a ${estudiante.nombre} de la lista?`)) { onAbrir.quitar(); onClose(); } }}
            className="text-xs text-rose-500 hover:text-rose-600">🗑 Quitar de la lista</button>
        </div>
      </div>
    </div>
  );
}

function TarjetaEstudiante({ estudiante, onQuitar, onRenombrar, onAplicado, onFotoActualizada, reinos, catalogoReinos, onCambiarReino, roles, onCambiarRol, onCodigoGenerado, grados, gradoActual, onTrasladado, onPersonajeCambiado, mejoras = [], onMejorasCambiaron }) {
  const [actasAbiertas, setActasAbiertas] = useState(false);
  const [inclusionAbierta, setInclusionAbierta] = useState(false);
  const [codiceAbierto, setCodiceAbierto] = useState(false);
  const [remisionAbierta, setRemisionAbierta] = useState(false);
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [tutoriasAbierta, setTutoriasAbierta] = useState(false);
  const [observadorAbierto, setObservadorAbierto] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [trasladoAbierto, setTrasladoAbierto] = useState(false);
  const [documentoAbierto, setDocumentoAbierto] = useState(false);
  const [areaAbierta, setAreaAbierta] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [puntosAbierto, setPuntosAbierto] = useState(false);
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [privilegiosAbierto, setPrivilegiosAbierto] = useState(false);
  const [guardandoPersonaje, setGuardandoPersonaje] = useState(false);
  const [aplicandoRapido, setAplicandoRapido] = useState(false);
  const [menuPuntos, setMenuPuntos] = useState(null); // "xp" | "monedas" | null — cuál desplegable de suma rápida está abierto
  const [valorLibre, setValorLibre] = useState("");
  const [destello, setDestello] = useState(null); // { tipo, texto } — el "+10" que aparece un instante
  const temporizadorDestello = useRef(null);
  useEffect(() => () => clearTimeout(temporizadorDestello.current), []);
  const [generando, setGenerando] = useState(false);
  const [editandoNombre, setEditandoNombre] = useState(false);
  const [nombreTemp, setNombreTemp] = useState(estudiante.nombre);
  const codigo = estudiante.codigo_acceso || null;
  const progreso = estudiante.progreso?.[0] || estudiante.progreso || { xp: 0, vida: 100, monedas: 0 };
  const reino = estudiante.reino_actual || estudiante.reino_original || "Sin grupo";
  const infoReino = reinoInfo(reino, catalogoReinos);
  const rolActualId = estudiante.roles_asignados?.[0]?.rol_id || estudiante.roles_asignados?.rol_id || "";

  const generarCodigo = async () => {
    setGenerando(true);
    try {
      const nuevo = await api.generarCodigoAcceso(estudiante.id);
      onCodigoGenerado(estudiante.id, nuevo);
    } catch (e) {
      alert("No se pudo generar el código: " + e.message);
    }
    setGenerando(false);
  };

  const guardarNombre = async () => {
    if (!nombreTemp.trim()) { setNombreTemp(estudiante.nombre); setEditandoNombre(false); return; }
    if (nombreTemp.trim() !== estudiante.nombre) {
      try {
        await onRenombrar(estudiante.id, nombreTemp);
      } catch (e) {
        alert("Error al renombrar: " + e.message);
        setNombreTemp(estudiante.nombre);
      }
    }
    setEditandoNombre(false);
  };

  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(false);

  const subirFoto = async (file) => {
    setSubiendoFoto(true);
    try {
      const dataUrlChica = await redimensionarImagen(file);
      await api.guardarFotoEstudiante(estudiante.id, dataUrlChica);
      onFotoActualizada(estudiante.id, dataUrlChica);
    } catch (err) {
      alert("Error al guardar la foto: " + err.message);
    }
    setSubiendoFoto(false);
  };

  const quitarFoto = async () => {
    if (!confirm("¿Quitar la foto de este estudiante?")) return;
    try {
      await api.guardarFotoEstudiante(estudiante.id, null);
      onFotoActualizada(estudiante.id, null);
    } catch (err) {
      alert("Error al quitar la foto: " + err.message);
    }
  };

  const guardarPersonaje = async (rolKey, genero) => {
    setGuardandoPersonaje(true);
    try {
      await api.guardarPersonajeDocente(estudiante.id, rolKey, genero);
      onPersonajeCambiado(estudiante.id, rolKey, genero);
      setSelectorAbierto(false);
    } catch (e) {
      alert("No se pudo guardar el personaje: " + e.message);
    }
    setGuardandoPersonaje(false);
  };

  // Suma (o resta) experiencia u oro al instante, sin abrir ningún panel.
  const sumarRapido = async (tipo, cantidad) => {
    const n = parseInt(cantidad, 10);
    if (!n) return;
    if (Math.abs(n) > 1000 && !confirm(`¿Seguro que querés ${n > 0 ? "sumar" : "restar"} ${Math.abs(n)} de ${tipo === "xp" ? "experiencia" : "oro"}?`)) return;
    setMenuPuntos(null);
    setValorLibre("");
    setAplicandoRapido(true);
    try {
      const nuevo = await api.ajustarPuntosRapido(estudiante.id, tipo === "xp" ? { xp: n } : { monedas: n });
      onAplicado(estudiante.id, nuevo);
      setDestello({ tipo, texto: `${n > 0 ? "+" : ""}${n}` });
      clearTimeout(temporizadorDestello.current);
      temporizadorDestello.current = setTimeout(() => setDestello(null), 1400);
    } catch (e) {
      alert("No se pudo registrar: " + e.message);
    }
    setAplicandoRapido(false);
  };
  const aplicarLibre = async () => {
    if (menuPuntos) await sumarRapido(menuPuntos, valorLibre);
  };
  const abrirMenuPuntos = (tipo) => { setValorLibre(""); setMenuPuntos((v) => (v === tipo ? null : tipo)); };

  // Desplegable de la flechita de Experiencia u Oro: +10 / +30 / +50 y una cantidad
  // libre (con un número negativo se resta). Solo se ve mientras está abierto, así
  // la tarjeta no se llena de botones.
  const menuRapido = (tipo) => {
    if (menuPuntos !== tipo) return null;
    const esXp = tipo === "xp";
    const estilo = esXp
      ? { background: "#F5F3FF", color: "#6D28D9", borderColor: "#DDD6FE" }
      : { background: "#FFFBEB", color: "#B45309", borderColor: "#FDE68A" };
    return (
      <>
        <div className="fixed inset-0 z-20" onClick={() => { setMenuPuntos(null); setValorLibre(""); }} />
        <div className={`absolute ${esXp ? "left-0" : "right-0"} top-full mt-1 z-30 w-44 bg-white rounded-xl shadow-lg border border-slate-200 p-2`}>
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5 px-0.5">Sumar {esXp ? "experiencia" : "oro"}</div>
          <div className="flex items-center gap-1">
            {[10, 30, 50].map((n) => (
              <button key={n} type="button" disabled={aplicandoRapido} onClick={() => sumarRapido(tipo, n)}
                className="flex-1 text-xs font-bold rounded-full py-1.5 border disabled:opacity-50" style={estilo}>+{n}</button>
            ))}
          </div>
          <div className="flex items-center gap-1 mt-1.5">
            <span className="text-xs font-bold text-slate-400 w-4 text-center">#</span>
            <input type="number" value={valorLibre} onChange={(e) => setValorLibre(e.target.value)} placeholder="Otra (ej: 25 o -5)"
              onKeyDown={(e) => { if (e.key === "Enter") aplicarLibre(); if (e.key === "Escape") { setMenuPuntos(null); setValorLibre(""); } }}
              className="w-full min-w-0 text-[11px] rounded-lg px-2 py-1 border border-slate-200 outline-none" />
            <button type="button" disabled={aplicandoRapido} onClick={aplicarLibre}
              className="text-[11px] font-bold px-2 py-1 rounded-lg bg-violet-500 text-white disabled:opacity-50">✓</button>
          </div>
          <button type="button" onClick={() => { setMenuPuntos(null); setValorLibre(""); setPuntosAbierto(true); }}
            className="mt-1.5 w-full text-left text-[11px] text-slate-500 hover:text-violet-600 px-0.5">⚡ Más acciones…</button>
        </div>
      </>
    );
  };

  const colorReino = infoReino.color;
  const vida = progreso.vida ?? 100;
  const vidaPct = Math.max(0, Math.min(100, vida));
  const colorVida = vida > 50 ? "#22C55E" : vida > 20 ? "#F59E0B" : "#EF4444";
  const { level, next, pct } = nextLevel(progreso.xp || 0);
  const fotoUrl = api.urlFotoEstudiante(estudiante);

  // La flechita de Vida abre el panel completo de acciones; las de Experiencia y Oro abren su desplegable de suma rápida.
  const botonFlecha = (titulo, alTocar = () => setPuntosAbierto(true)) => (
    <button type="button" onClick={alTocar} title={titulo}
      className="w-8 h-8 rounded-full bg-white shadow flex items-center justify-center shrink-0 text-slate-500">
      <IconoFlecha />
    </button>
  );

  // Lo que compró el estudiante: define el nivel de su personaje, el equipo que se ve
  // junto a él y los privilegios que todavía están sin usar.
  useNivelesPersonaje(); // para que la tarjeta se actualice si cambian los niveles en "Editar niveles"
  const piezasConPieza = mejoras.filter((f) => f.mejora);
  const nv = nivelPersonaje(piezasConPieza.length);
  const equipoPuesto = piezasConPieza.filter((f) => f.mejora.slot !== "companero").map((f) => ({ emoji: f.mejora.emoji, nombre: f.mejora.nombre }));
  const companero = piezasConPieza.find((f) => f.mejora.slot === "companero")?.mejora.emoji || null;
  const privilegios = piezasConPieza.filter((f) => f.mejora.beneficio_tipo === "privilegio");
  const privilegiosSinUsar = privilegios.filter((f) => !f.canjeado).length;

  // Arriba va el personaje que le asignaste vos (uno de los 14), con el brillo, el
  // equipo y el compañero que le dan sus piezas. Si todavía no le asignaste ninguno,
  // se invita a elegirlo — el que arme o elija el estudiante en su portal no se usa acá.
  const personajeBanner = estudiante.personaje_docente_rol ? (
    <Suspense fallback={<span className="text-4xl">🎭</span>}>
      <PersonajeConMejoras rolKey={estudiante.personaje_docente_rol} genero={estudiante.personaje_docente_genero || "masculino"} size={92}
        nivel={nv.nivel} equipo={equipoPuesto} companero={companero} />
    </Suspense>
  ) : (
    <div className="flex flex-col items-center" style={{ color: "rgba(255,255,255,0.92)" }}>
      <span className="text-4xl">🎭</span>
      <span className="text-[10px] font-semibold mt-0.5">Elegir personaje</span>
    </div>
  );

  return (
    <div className="relative rounded-2xl bg-white shadow-sm border-2 min-w-0 flex flex-col"
      style={{ borderColor: `${colorReino}66` }}>
      <div className="relative h-28 flex items-center justify-center overflow-hidden rounded-t-xl"
        style={{ background: `linear-gradient(160deg, ${colorReino} 0%, ${colorReino}99 55%, #17264D 140%)` }}>
        <div aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle, #ffffff 1.2px, transparent 1.2px)", backgroundSize: "16px 16px" }} />
        <CapaEstrellasBanner nivel={nv.nivel} />
        <div className="absolute top-2 left-2 z-10"><InclusionBadge estudiante={estudiante} /></div>
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
          {privilegiosSinUsar > 0 && (
            <button type="button" onClick={() => setPrivilegiosAbierto(true)} title="Tiene privilegios para canjear"
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#FBBF24", color: "#451A03", boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>🎟️ {privilegiosSinUsar}</button>
          )}
          {piezasConPieza.length > 0 && <InsigniaNivel nivel={nv.nivel} nombre={nv.nombre} color={nv.color} />}
        </div>
        <button type="button" onClick={() => setSelectorAbierto(true)} title="Elegir el personaje de este estudiante"
          className="relative" style={{ filter: "drop-shadow(0 5px 8px rgba(0,0,0,0.35))" }}>{personajeBanner}</button>
      </div>

      <div className="px-3 pb-3 flex flex-col">
        <div className="relative z-10 flex justify-end gap-1.5 -mt-4 mb-1">
          <button type="button" onClick={() => setAreaAbierta(true)} title="Ver toda la información de este estudiante"
            className="w-8 h-8 rounded-full bg-blue-600 text-white shadow flex items-center justify-center">
            <GraduationCap size={16} />
          </button>
          <div className="relative">
            <button type="button" onClick={() => setMenuAbierto((v) => !v)} title="Más opciones"
              className="w-8 h-8 rounded-full bg-slate-700 text-white shadow flex items-center justify-center text-base leading-none">⋮</button>
            {menuAbierto && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setMenuAbierto(false)} />
                <div className="absolute right-0 top-9 z-30 w-48 bg-white rounded-xl shadow-lg border border-slate-200 py-1 text-left">
                  <button type="button" onClick={() => { setSelectorAbierto(true); setMenuAbierto(false); }}
                    className="w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-slate-700">🎭 Cambiar personaje</button>
                  {privilegios.length > 0 && (
                    <button type="button" onClick={() => { setPrivilegiosAbierto(true); setMenuAbierto(false); }}
                      className="w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-slate-700">🎟️ Privilegios ({privilegios.length})</button>
                  )}
                  <button type="button" onClick={() => { setNombreTemp(estudiante.nombre); setEditandoNombre(true); setMenuAbierto(false); }}
                    className="w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-slate-700">✏️ Editar nombre</button>
                  <label className="block w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-slate-700 cursor-pointer">
                    📷 {subiendoFoto ? "Subiendo…" : "Subir foto"}
                    <input type="file" accept="image/*" className="hidden"
                      onChange={(e) => { if (e.target.files[0]) subirFoto(e.target.files[0]); setMenuAbierto(false); }} />
                  </label>
                  {fotoUrl && (
                    <button type="button" onClick={() => { setMenuAbierto(false); quitarFoto(); }}
                      className="w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-rose-600">🗑 Quitar foto</button>
                  )}
                  {!codigo && (
                    <button type="button" disabled={generando} onClick={() => { setMenuAbierto(false); generarCodigo(); }}
                      className="w-full text-left text-xs px-3 py-2 hover:bg-slate-50 text-violet-600">🔑 {generando ? "Generando…" : "Generar código"}</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <div className="relative shrink-0">
            {fotoUrl ? (
              <img src={fotoUrl} alt={estudiante.nombre} onClick={() => setFotoAmpliada(true)}
                className="w-12 h-12 object-cover rounded-full border border-slate-200 cursor-pointer" />
            ) : infoReino.logo_url ? (
              <img src={infoReino.logo_url} alt="" className="w-12 h-12 object-contain rounded-full border border-slate-200" />
            ) : (
              <div className="w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold"
                style={{ background: `${colorReino}22`, color: colorReino }}>
                {initials(estudiante.nombre)}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            {editandoNombre ? (
              <input autoFocus value={nombreTemp} onChange={(e) => setNombreTemp(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") guardarNombre(); if (e.key === "Escape") { setNombreTemp(estudiante.nombre); setEditandoNombre(false); } }}
                onBlur={guardarNombre}
                className="w-full text-[13px] font-bold uppercase text-slate-800 border-b border-violet-300 outline-none bg-transparent" />
            ) : (
              <button type="button" onClick={() => setAreaAbierta(true)} title="Ver toda la información de este estudiante"
                className="text-left text-[13px] font-extrabold uppercase leading-tight text-slate-800 hover:text-violet-600 break-words">
                {estudiante.nombre}
              </button>
            )}
            <div className="flex flex-wrap items-center gap-1 mt-1">
              <select value={reino} onChange={(e) => onCambiarReino(estudiante.id, e.target.value)}
                className="text-[10px] font-semibold rounded-full px-2 py-0.5 outline-none max-w-full"
                style={{ background: `${colorReino}18`, color: colorReino, border: `1px solid ${colorReino}55` }}>
                {reinos.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              {roles && roles.length > 0 && (
                <select value={rolActualId} onChange={(e) => onCambiarRol(estudiante.id, e.target.value ? parseInt(e.target.value, 10) : null)}
                  className="text-[10px] font-semibold bg-violet-50 text-violet-600 rounded-full px-2 py-0.5 outline-none max-w-full">
                  <option value="">Sin rol</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
                </select>
              )}
              {codigo && <span className="text-[10px] text-slate-400">🔑 <span className="font-mono font-bold text-violet-600">{codigo}</span></span>}
            </div>
          </div>
        </div>

        <div className="relative mt-3 h-10 rounded-full overflow-hidden" style={{ background: "#E2E8F0" }}>
          <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${vidaPct}%`, background: colorVida }} />
          <div className="absolute inset-0 flex items-center justify-center gap-1.5 text-white font-bold text-sm" style={{ textShadow: "0 1px 2px rgba(0,0,0,0.4)" }}>
            <IconoCorazon /> <span>{vida} VIDA</span>
          </div>
          <div className="absolute right-1 top-1">{botonFlecha("Dar o quitar puntos")}</div>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-3">
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1 pl-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Experiencia</span>
              {destello && destello.tipo === "xp" && <span className="text-[11px] font-bold text-emerald-600">{destello.texto}</span>}
            </div>
            <div className="relative">
              <div className="flex items-center h-10 rounded-full pl-3 pr-1" style={{ background: "linear-gradient(90deg, #8B5CF6, #A78BFA)" }}>
                <span className="text-white text-sm">✨</span>
                <span className="flex-1 text-center text-white font-bold text-sm">{progreso.xp || 0}</span>
                {botonFlecha("Sumar experiencia", () => abrirMenuPuntos("xp"))}
              </div>
              {menuRapido("xp")}
            </div>
            <div className="h-1 rounded-full bg-violet-100 overflow-hidden mt-1.5">
              <div className="h-full rounded-full bg-violet-500" style={{ width: `${pct}%` }} />
            </div>
            <div className="text-[9px] text-slate-400 mt-0.5 truncate pl-1">{level.name}{next ? ` · ${progreso.xp || 0}/${next.min}` : " · máx"}</div>
          </div>
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1 pl-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Oro</span>
              {destello && destello.tipo === "monedas" && <span className="text-[11px] font-bold text-emerald-600">{destello.texto}</span>}
            </div>
            <div className="relative">
              <div className="flex items-center h-10 rounded-full pl-3 pr-1" style={{ background: "linear-gradient(90deg, #F59E0B, #FBBF24)" }}>
                <span className="text-sm">🪙</span>
                <span className="flex-1 text-center text-white font-bold text-sm">{progreso.monedas || 0}</span>
                {botonFlecha("Sumar oro", () => abrirMenuPuntos("monedas"))}
              </div>
              {menuRapido("monedas")}
            </div>
          </div>
        </div>
      </div>

      <QuickGamify estudiante={estudiante} onAplicado={onAplicado} ocultarBoton abiertoExterno={puntosAbierto} onCambioAbierto={setPuntosAbierto} />
      {selectorAbierto && (
        <SelectorPersonajeDocenteModal estudiante={estudiante} guardando={guardandoPersonaje}
          onClose={() => setSelectorAbierto(false)}
          onElegir={guardarPersonaje}
          onQuitar={() => guardarPersonaje(null, null)} />
      )}
      {privilegiosAbierto && (
        <PrivilegiosEstudianteModal estudiante={estudiante} privilegios={privilegios} onClose={() => setPrivilegiosAbierto(false)}
          onCambio={async () => { if (onMejorasCambiaron) await onMejorasCambiaron(); }} />
      )}
      {actasAbiertas && <ActasModal estudiante={estudiante} onClose={() => setActasAbiertas(false)} />}
      {inclusionAbierta && <InclusionModal estudiante={estudiante} onClose={() => setInclusionAbierta(false)} onGuardado={() => setInclusionAbierta(false)} />}
      {codiceAbierto && <CodiceDocenteModal estudiante={estudiante} onClose={() => setCodiceAbierto(false)} />}
      {remisionAbierta && <RemisionModal estudiante={estudiante} onClose={() => setRemisionAbierta(false)} />}
      {resumenAbierto && <ResumenEstudianteModal estudiante={estudiante} onClose={() => setResumenAbierto(false)} />}
      {tutoriasAbierta && <TutoriasModal estudiante={estudiante} onClose={() => setTutoriasAbierta(false)} />}
      {observadorAbierto && <ObservadorModal estudiante={estudiante} onClose={() => setObservadorAbierto(false)} />}
      {historialAbierto && <HistorialGamificacionModal estudiante={estudiante} onClose={() => setHistorialAbierto(false)} />}
      {trasladoAbierto && (
        <TrasladoModal estudiante={estudiante} grados={grados} gradoActual={gradoActual} onClose={() => setTrasladoAbierto(false)} onTrasladado={onTrasladado} />
      )}
      {documentoAbierto && (
        <DocumentoModal estudiante={estudiante} onClose={() => setDocumentoAbierto(false)} onGuardado={onTrasladado} />
      )}
      {fotoAmpliada && api.urlFotoEstudiante(estudiante) && (
        <FotoLightbox url={api.urlFotoEstudiante(estudiante)} nombre={estudiante.nombre} onClose={() => setFotoAmpliada(false)} />
      )}
      {areaAbierta && (
        <AreaEstudiante
          estudiante={estudiante}
          progreso={progreso}
          grados={grados}
          onClose={() => setAreaAbierta(false)}
          onAbrir={{
            actas: () => setActasAbiertas(true),
            documento: () => setDocumentoAbierto(true),
            historial: () => setHistorialAbierto(true),
            inclusion: () => setInclusionAbierta(true),
            observador: () => setObservadorAbierto(true),
            remision: () => setRemisionAbierta(true),
            resumen: () => setResumenAbierto(true),
            tutorias: () => setTutoriasAbierta(true),
            traslado: grados && grados.length > 1 ? () => setTrasladoAbierto(true) : null,
            codice: () => setCodiceAbierto(true),
            quitar: () => onQuitar(estudiante.id),
          }}
        />
      )}
    </div>
  );
}

function ImportarEstudiantesModal({ gradoId, reinoDefault, onClose, onImportado }) {
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const fileRef = useRef(null);

  const procesarFilas = async (filas) => {
    const limpias = filas.filter((f) => f.nombre && f.nombre.trim()).map((f) => ({
      nombre: f.nombre.trim(), grado_id: gradoId, reino_original: (f.reino && f.reino.trim()) || reinoDefault,
    }));
    if (limpias.length === 0) { alert("No se encontraron nombres para importar."); return; }
    setCargando(true);
    try {
      await api.crearEstudiantesMasivo(limpias);
      onImportado(limpias.length);
      onClose();
    } catch (e) {
      alert("Error al importar: " + e.message);
    }
    setCargando(false);
  };

  const procesarPegado = () => {
    const filas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const partes = l.split(/\t|;|,/).map((x) => x.trim());
      return { nombre: partes[0], reino: partes[1] };
    });
    procesarFilas(filas);
  };

  const procesarArchivo = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: "binary" });
        const hoja = wb.Sheets[wb.SheetNames[0]];
        const arr = XLSX.utils.sheet_to_json(hoja, { header: 1 });
        const filas = arr.filter((r) => r.length && r[0]).map((r) => ({ nombre: String(r[0]), reino: r[1] ? String(r[1]) : undefined }));
        procesarFilas(filas);
      } catch (err) {
        alert("No se pudo leer el archivo. Verifica que sea un .xlsx o .csv válido.");
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.4)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">Importar estudiantes — Grado {gradoId}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <div className="text-xs uppercase tracking-wide text-slate-400 mb-1.5">Opción 1 — Pegar lista</div>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={6}
          placeholder={"Un estudiante por línea.\nOpcional: 'Nombre, Grupo' por línea.\nEj:\nJuan Pérez, Reino Dorado\nMaría Gómez"}
          className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none font-mono" />
        <button disabled={cargando} onClick={procesarPegado} className="w-full text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white mb-4 disabled:opacity-60">
          {cargando ? "Importando…" : "Importar lo pegado"}
        </button>
        <div className="text-xs uppercase tracking-wide text-slate-400 mb-1.5">Opción 2 — Subir archivo (.xlsx / .csv)</div>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { if (e.target.files[0]) procesarArchivo(e.target.files[0]); }} className="text-sm" />
        <p className="text-xs text-slate-400 mt-3">Primera columna: nombre. Segunda columna (opcional): grupo/reino.</p>
      </div>
    </div>
  );
}

function OrganizarApellidosModal({ estudiantes, onClose, onGuardado }) {
  const [filas, setFilas] = useState(
    estudiantes.map((s) => ({ id: s.id, nombre: s.nombre, apellidos: s.apellidos || sugerirApellidos(s.nombre) }))
  );
  const [guardando, setGuardando] = useState(false);

  const cambiar = (id, valor) => setFilas((prev) => prev.map((f) => (f.id === id ? { ...f, apellidos: valor } : f)));

  const previa = [...filas].sort((a, b) =>
    `${a.apellidos} ${a.nombre}`.localeCompare(`${b.apellidos} ${b.nombre}`, "es", { sensitivity: "base" })
  );

  const guardar = async () => {
    setGuardando(true);
    try {
      for (const f of filas) {
        await api.guardarApellidos(f.id, f.apellidos);
      }
      onGuardado();
      onClose();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-slate-800">🔤 Organizar orden alfabético</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          Se sugirió un apellido a partir del nombre completo de cada estudiante — revisalo y corregilo donde haga falta.
          Una vez guardado, ese apellido queda fijo y se usa siempre para ordenar (deja de adivinarse).
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-1">Nombre completo → Apellido(s)</div>
            <div className="space-y-1.5">
              {filas.map((f) => (
                <div key={f.id} className="flex items-center gap-2">
                  <div className="flex-1 text-xs text-slate-600 truncate">{f.nombre}</div>
                  <input value={f.apellidos} onChange={(e) => cambiar(f.id, e.target.value)}
                    className="w-32 text-xs rounded-lg px-2 py-1.5 border border-slate-200 outline-none" />
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500 mb-1">Vista previa del orden resultante</div>
            <div className="space-y-1.5">
              {previa.map((f, i) => (
                <div key={f.id} className="text-xs text-slate-600 px-2 py-1.5 bg-slate-50 rounded-lg">{i + 1}. {f.nombre}</div>
              ))}
            </div>
          </div>
        </div>

        <button disabled={guardando} onClick={guardar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60 mt-4">
          {guardando ? "Guardando…" : "Guardar y aplicar orden"}
        </button>
      </div>
    </div>
  );
}

function CodigosModal({ estudiantes, gradoId, onClose, onActualizado }) {
  const [lista, setLista] = useState(estudiantes);
  const [generando, setGenerando] = useState(false);
  const [institucion, setInstitucion] = useState(null);
  const [imprimiendo, setImprimiendo] = useState(false);

  useEffect(() => { api.fetchInstitucion().then(setInstitucion); }, []);

  useEffect(() => {
    if (!imprimiendo) return;
    const id = setTimeout(() => window.print(), 150);
    const onAfter = () => setImprimiendo(false);
    window.addEventListener("afterprint", onAfter);
    return () => { clearTimeout(id); window.removeEventListener("afterprint", onAfter); };
  }, [imprimiendo]);

  const generarUno = async (id) => {
    try {
      const codigo = await api.generarCodigoAcceso(id);
      setLista((prev) => prev.map((s) => (s.id === id ? { ...s, codigo_acceso: codigo } : s)));
      onActualizado(id, codigo);
    } catch (e) {
      alert("No se pudo generar: " + e.message);
    }
  };

  const generarTodos = async () => {
    setGenerando(true);
    try {
      const faltantes = lista.filter((s) => !s.codigo_acceso);
      for (const s of faltantes) { await generarUno(s.id); }
    } catch (e) {
      alert("Error: " + e.message);
    }
    setGenerando(false);
  };

  const conCodigo = lista.filter((s) => s.codigo_acceso);

  const contenidoImprimible = imprimiendo ? (
    <div className="print-only" style={{ maxWidth: 900, margin: "0 auto", padding: 28, fontFamily: "Georgia, serif", color: "#1e293b" }}>
      <div style={{ textAlign: "center", marginBottom: 16, borderBottom: "2px solid #8B5CF6", paddingBottom: 10 }}>
        {institucion?.logo_url && (
          <img src={institucion.logo_url} alt="Logo" style={{ maxHeight: 60, marginBottom: 6, display: "block", marginLeft: "auto", marginRight: "auto" }} />
        )}
        <div style={{ fontSize: 18, fontWeight: "bold" }}>{institucion?.nombre || "Institución Educativa"}</div>
        <div style={{ fontSize: 14, marginTop: 4 }}>Códigos de acceso — Grado {gradoId}</div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
        {conCodigo.map((s) => (
          <div key={s.id} className="print-avoid-break" style={{ border: "1.5px dashed #C4B5FD", borderRadius: 8, padding: 10, textAlign: "center" }}>
            <div style={{ fontSize: 11, marginBottom: 4 }}>{s.nombre}</div>
            <div style={{ fontSize: 20, fontWeight: "bold", letterSpacing: 2, color: "#7C3AED", fontFamily: "monospace" }}>{s.codigo_acceso}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, fontSize: 10, color: "#64748b" }}>Generado el {new Date().toLocaleDateString("es-CO")} — codice-web.vercel.app/#estudiante</div>
    </div>
  ) : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 no-print" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">Códigos de acceso</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <div className="flex gap-2 mb-4">
          <button disabled={generando} onClick={generarTodos} className="flex-1 text-sm font-semibold py-2 rounded-lg bg-violet-500 text-white disabled:opacity-60">
            {generando ? "Generando…" : "🔑 Generar los que falten"}
          </button>
          <button disabled={conCodigo.length === 0} onClick={() => setImprimiendo(true)} className="text-sm font-semibold px-3 py-2 rounded-lg border border-slate-200 text-slate-600 disabled:opacity-40">
            🖨️ PDF
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {lista.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-2">
              <span className="text-sm text-slate-700 truncate">{s.nombre}</span>
              {s.codigo_acceso ? (
                <span className="font-mono font-bold text-violet-600 text-sm shrink-0">{s.codigo_acceso}</span>
              ) : (
                <button onClick={() => generarUno(s.id)} className="text-xs text-violet-500 underline shrink-0">Generar</button>
              )}
            </div>
          ))}
        </div>
        <p className="text-xs text-slate-400 mt-4">Comparte cada código con el estudiante o acudiente correspondiente — con él pueden entrar desde el link de estudiantes.</p>
      </div>

      {contenidoImprimible && createPortal(contenidoImprimible, document.body)}
    </div>
  );
}

function PlanillaBlancoModal({ estudiantes, gradoId, onClose }) {
  const [institucion, setInstitucion] = useState({ nombre: "Institución Educativa", ciclo: "", anio: "", logo_url: null });
  const [docente, setDocente] = useState("");
  const [materia, setMateria] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [numColumnas, setNumColumnas] = useState(5);
  const [imprimiendo, setImprimiendo] = useState(false);

  useEffect(() => {
    api.fetchInstitucion().then(setInstitucion);
    supabase.auth.getUser().then(({ data }) => setDocente(data?.user?.email || ""));
  }, []);

  useEffect(() => {
    if (!imprimiendo) return;
    const id = setTimeout(() => window.print(), 150);
    const onAfter = () => setImprimiendo(false);
    window.addEventListener("afterprint", onAfter);
    return () => { clearTimeout(id); window.removeEventListener("afterprint", onAfter); };
  }, [imprimiendo]);

  const contenidoImprimible = imprimiendo ? (
    <div className="print-only" style={{ maxWidth: 900, margin: "0 auto", padding: 28, fontFamily: "Georgia, serif", color: "#1e293b" }}>
      <div style={{ textAlign: "center", marginBottom: 16, borderBottom: "2px solid #8B5CF6", paddingBottom: 10 }}>
        {institucion.logo_url && (
          <img src={institucion.logo_url} alt="Logo" style={{ maxHeight: 60, marginBottom: 6, display: "block", marginLeft: "auto", marginRight: "auto" }} />
        )}
        <div style={{ fontSize: 18, fontWeight: "bold" }}>{institucion.nombre}</div>
        {(institucion.ciclo || institucion.anio) && (
          <div style={{ fontSize: 11, color: "#64748b" }}>{institucion.ciclo}{institucion.ciclo && institucion.anio ? " — " : ""}{institucion.anio}</div>
        )}
        <div style={{ fontSize: 14, marginTop: 4 }}>Planilla de Calificaciones</div>
      </div>
      <table style={{ width: "100%", fontSize: 11, marginBottom: 14, borderCollapse: "collapse" }}>
        <tbody>
          <tr>
            <td style={{ padding: 3, fontWeight: "bold" }}>Grado:</td><td style={{ padding: 3 }}>{gradoId}</td>
            <td style={{ padding: 3, fontWeight: "bold" }}>Materia:</td><td style={{ padding: 3 }}>{materia || "—"}</td>
          </tr>
          <tr>
            <td style={{ padding: 3, fontWeight: "bold" }}>Docente:</td><td style={{ padding: 3 }}>{docente || "—"}</td>
            <td style={{ padding: 3, fontWeight: "bold" }}>Periodo:</td><td style={{ padding: 3 }}>{periodo || "—"}</td>
          </tr>
        </tbody>
      </table>
      <table style={{ width: "100%", fontSize: 11, borderCollapse: "collapse", border: "1px solid #cbd5e1" }}>
        <thead>
          <tr>
            <th style={{ border: "1px solid #cbd5e1", padding: 6, width: 28 }}>#</th>
            <th style={{ border: "1px solid #cbd5e1", padding: 6, textAlign: "left" }}>Estudiante</th>
            {Array.from({ length: numColumnas }).map((_, i) => (
              <th key={i} style={{ border: "1px solid #cbd5e1", padding: 6, width: 60 }}>&nbsp;</th>
            ))}
            <th style={{ border: "1px solid #cbd5e1", padding: 6, width: 70 }}>Nota Final</th>
          </tr>
        </thead>
        <tbody>
          {estudiantes.map((s, i) => (
            <tr key={s.id}>
              <td style={{ border: "1px solid #cbd5e1", padding: 6, textAlign: "center" }}>{i + 1}</td>
              <td style={{ border: "1px solid #cbd5e1", padding: 6 }}>{s.nombre}</td>
              {Array.from({ length: numColumnas }).map((_, j) => (
                <td key={j} style={{ border: "1px solid #cbd5e1", padding: 6 }}>&nbsp;</td>
              ))}
              <td style={{ border: "1px solid #cbd5e1", padding: 6 }}>&nbsp;</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 16, fontSize: 10, color: "#64748b" }}>Generado el {new Date().toLocaleDateString("es-CO")}</div>
    </div>
  ) : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 no-print" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-md shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">Imprimir planilla en blanco — Grado {gradoId}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <label className="text-xs text-slate-500 block mb-1">Materia (opcional)</label>
        <input value={materia} onChange={(e) => setMateria(e.target.value)} placeholder="Ej: Ética"
          className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <label className="text-xs text-slate-500 block mb-1">Periodo (opcional)</label>
        <input value={periodo} onChange={(e) => setPeriodo(e.target.value)} placeholder="Ej: Periodo 1"
          className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none" />
        <label className="text-xs text-slate-500 block mb-1">Columnas en blanco para notas</label>
        <input type="number" min={1} max={10} value={numColumnas} onChange={(e) => setNumColumnas(parseInt(e.target.value || "1", 10))}
          className="w-full text-sm rounded-lg px-3 py-2 mb-4 border border-slate-200 outline-none" />
        <button onClick={() => setImprimiendo(true)} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white">
          🖨️ Imprimir / PDF
        </button>
      </div>

      {contenidoImprimible && createPortal(contenidoImprimible, document.body)}
    </div>
  );
}

// Limpia el nombre de archivo para intentar emparejarlo con un estudiante:
// saca la extensión, cambia guiones/subrayados por espacios, quita números sueltos.
// Redimensiona y comprime una imagen antes de guardarla — así el avatar
// ocupa unos pocos KB en vez de cientos, y el listado de estudiantes carga
// mucho más rápido (antes se traía la foto a tamaño completo de cada uno).
function redimensionarImagen(file, maxDim = 200, calidad = 0.72) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height) {
          if (width > maxDim) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        } else {
          if (height > maxDim) { width = Math.round(width * (maxDim / height)); height = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", calidad));
      };
      img.onerror = () => reject(new Error("No se pudo procesar la imagen."));
      img.src = e.target.result;
    };
    lector.onerror = () => reject(new Error("No se pudo leer el archivo."));
    lector.readAsDataURL(file);
  });
}

function nombreDesdeArchivo(filename) {
  return filename
    .replace(/\.[^/.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\d+/g, " ")
    .trim();
}

function SubirFotosMasivoModal({ estudiantes, onClose, onGuardado }) {
  const [filas, setFilas] = useState([]); // { archivo, previewUrl, nombreArchivo, estudianteId }
  const [guardando, setGuardando] = useState(false);
  const [progreso, setProgreso] = useState(0);

  const elegirArchivos = (files) => {
    const nuevas = Array.from(files).map((file) => {
      const nombreLimpio = nombreDesdeArchivo(file.name);
      const match = buscarEstudiantePorNombre(nombreLimpio, estudiantes);
      return { archivo: file, previewUrl: URL.createObjectURL(file), nombreArchivo: file.name, estudianteId: match?.id || "" };
    });
    setFilas(nuevas);
  };

  const cambiarEstudiante = (i, estudianteId) => {
    setFilas((prev) => prev.map((f, idx) => idx === i ? { ...f, estudianteId } : f));
  };

  const quitarFila = (i) => setFilas((prev) => prev.filter((_, idx) => idx !== i));

  const emparejadas = filas.filter((f) => f.estudianteId);
  const sinEmparejar = filas.filter((f) => !f.estudianteId);

  const guardarTodas = async () => {
    setGuardando(true);
    setProgreso(0);
    let hechos = 0;
    for (const fila of emparejadas) {
      try {
        const dataUrlChica = await redimensionarImagen(fila.archivo);
        await api.guardarFotoEstudiante(fila.estudianteId, dataUrlChica);
      } catch (e) {
        // sigue con las demás aunque una falle
      }
      hechos++; setProgreso(hechos);
    }
    setGuardando(false);
    onGuardado();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={guardando ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📷 Subir fotos masivo</h3>
          {!guardando && <button onClick={onClose} className="text-slate-400">✕</button>}
        </div>

        {filas.length === 0 ? (
          <div>
            <p className="text-xs text-slate-500 mb-3">
              Elegí todas las fotos a la vez (de una carpeta) — la app intenta emparejar cada archivo con un estudiante de este grado
              según el nombre del archivo. Consejo: nombrá los archivos como el nombre del estudiante (ej: "Juan Perez.jpg") para que
              el emparejado automático funcione mejor.
            </p>
            <input type="file" accept="image/*" multiple onChange={(e) => e.target.files.length && elegirArchivos(e.target.files)}
              className="text-sm" />
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-500 mb-3">
              {emparejadas.length} emparejada(s) automáticamente, {sinEmparejar.length} sin emparejar todavía — revisá y corregí antes de guardar.
            </p>
            <div className="space-y-2 mb-4">
              {filas.map((f, i) => (
                <div key={i} className={`flex items-center gap-2 rounded-lg p-2 ${f.estudianteId ? "bg-emerald-50" : "bg-amber-50"}`}>
                  <img src={f.previewUrl} alt="" className="w-10 h-10 rounded-full object-cover shrink-0 border border-white" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] text-slate-400 truncate">{f.nombreArchivo}</div>
                    <select value={f.estudianteId} onChange={(e) => cambiarEstudiante(i, e.target.value ? parseInt(e.target.value, 10) : "")}
                      className="w-full text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none bg-white">
                      <option value="">— Sin emparejar (no se va a guardar) —</option>
                      {estudiantes.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                    </select>
                  </div>
                  <button onClick={() => quitarFila(i)} className="text-slate-300 hover:text-rose-500 text-xs shrink-0">✕</button>
                </div>
              ))}
            </div>
            {guardando ? (
              <div className="text-center text-sm text-violet-600 font-semibold">Guardando… {progreso}/{emparejadas.length}</div>
            ) : (
              <div className="flex justify-end gap-2">
                <button onClick={onClose} className="text-xs text-slate-500 px-3 py-2">Cancelar</button>
                <button disabled={emparejadas.length === 0} onClick={guardarTodas} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-50">
                  Guardar {emparejadas.length} foto(s)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Excel a veces guarda las fechas como un número interno (días desde 1900) en
// vez de texto — esto lo detecta y lo convierte a "AAAA-MM-DD" real.
function normalizarFechaExcel(valor) {
  if (!valor) return null;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return texto; // ya viene en formato correcto
  const numero = Number(texto);
  if (!isNaN(numero) && numero > 20000 && numero < 60000) {
    // Número de serie de Excel (días desde 1899-12-30)
    const fecha = new Date(Math.round((numero - 25569) * 86400 * 1000));
    if (!isNaN(fecha.getTime())) return fecha.toISOString().slice(0, 10);
  }
  return null; // formato irreconocible — mejor dejarlo vacío que romper el guardado
}

const COLUMNAS_PLANTILLA_DIRECTORIO = [
  "Nombre del Estudiante", "Tipo de Documento (RC/TI/CC/CE/PPT)", "Número de Documento", "Fecha de Nacimiento (AAAA-MM-DD)", "EPS",
  "Nombre del Padre", "Teléfono del Padre", "Nombre de la Madre", "Teléfono de la Madre",
  "Contacto de Emergencia", "Teléfono de Emergencia", "Parentesco del Contacto de Emergencia", "Dirección de Residencia",
];

function descargarPlantillaDirectorio(estudiantes) {
  const filas = [COLUMNAS_PLANTILLA_DIRECTORIO];
  // Precarga los nombres reales del curso, para que el docente solo tenga que completar el resto
  estudiantes.forEach((e) => filas.push([e.nombre, "", "", "", "", "", "", "", "", "", "", "", ""]));
  const hoja = XLSX.utils.aoa_to_sheet(filas);
  hoja["!cols"] = COLUMNAS_PLANTILLA_DIRECTORIO.map(() => ({ wch: 22 }));
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, "Directorio");
  XLSX.writeFile(libro, "plantilla_directorio_codice.xlsx");
}

function ImportarDatosPersonalesModal({ estudiantes, onClose, onGuardado }) {
  const [paso, setPaso] = useState(1); // 1: elegir archivo, 2: revisar, 3: resultado
  const [filas, setFilas] = useState([]); // { nombreArchivo, estudianteId, campos:{...} }
  const [procesando, setProcesando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [resultado, setResultado] = useState(null);

  const procesarDesdeArray = (arr) => {
    if (arr.length < 2) { alert("No se encontraron suficientes filas."); return; }
    const heads = arr[0].map((h) => String(h || "").trim());
    const idx = (nombreColumna) => heads.findIndex((h) => h.toLowerCase().startsWith(nombreColumna.toLowerCase()));
    const iNombre = 0; // siempre la primera columna
    const iTipoDoc = idx("Tipo de Documento");
    const iDocumento = idx("Número de Documento");
    const iFechaNac = idx("Fecha de Nacimiento");
    const iEps = idx("EPS");
    const iPadre = idx("Nombre del Padre");
    const iTelPadre = idx("Teléfono del Padre");
    const iMadre = idx("Nombre de la Madre");
    const iTelMadre = idx("Teléfono de la Madre");
    const iEmergNombre = idx("Contacto de Emergencia");
    const iEmergTel = idx("Teléfono de Emergencia");
    const iEmergParentesco = idx("Parentesco");
    const iDireccion = idx("Dirección");

    const datos = arr.slice(1).filter((r) => r.length > 0 && r.some((c) => c !== "" && c !== undefined) && String(r[iNombre] || "").trim());
    const limpio = (v) => (v === undefined || v === null ? "" : String(v).trim());

    const procesadas = datos.map((r) => {
      const nombreFila = limpio(r[iNombre]);
      const match = buscarEstudiantePorNombre(nombreFila, estudiantes);
      return {
        nombreArchivo: nombreFila,
        estudianteId: match?.id || "",
        campos: {
          tipo_documento: iTipoDoc >= 0 ? limpio(r[iTipoDoc]) : "",
          documento: iDocumento >= 0 ? limpio(r[iDocumento]) : "",
          fecha_nacimiento: iFechaNac >= 0 ? limpio(r[iFechaNac]) : "",
          eps: iEps >= 0 ? limpio(r[iEps]) : "",
          nombre_padre: iPadre >= 0 ? limpio(r[iPadre]) : "",
          telefono_padre: iTelPadre >= 0 ? limpio(r[iTelPadre]) : "",
          nombre_madre: iMadre >= 0 ? limpio(r[iMadre]) : "",
          telefono_madre: iTelMadre >= 0 ? limpio(r[iTelMadre]) : "",
          contacto_emergencia_nombre: iEmergNombre >= 0 ? limpio(r[iEmergNombre]) : "",
          contacto_emergencia_telefono: iEmergTel >= 0 ? limpio(r[iEmergTel]) : "",
          contacto_emergencia_relacion: iEmergParentesco >= 0 ? limpio(r[iEmergParentesco]) : "",
          direccion: iDireccion >= 0 ? limpio(r[iDireccion]) : "",
        },
      };
    });
    setFilas(procesadas);
    setPaso(2);
  };

  const procesarArchivo = (file) => {
    setProcesando(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      setTimeout(() => {
        try {
          const wb = XLSX.read(e.target.result, { type: "binary" });
          const hoja = wb.Sheets[wb.SheetNames[0]];
          const arr = XLSX.utils.sheet_to_json(hoja, { header: 1 });
          procesarDesdeArray(arr);
        } catch (err) {
          alert("No se pudo leer el archivo. Asegurate de usar la plantilla descargada.");
        }
        setProcesando(false);
      }, 50);
    };
    reader.readAsBinaryString(file);
  };

  const cambiarEstudiante = (i, estudianteId) => {
    setFilas((prev) => prev.map((f, idx) => idx === i ? { ...f, estudianteId } : f));
  };

  const quitarFila = (i) => setFilas((prev) => prev.filter((_, idx) => idx !== i));

  const emparejadas = filas.filter((f) => f.estudianteId);

  const guardarTodo = async () => {
    setGuardando(true);
    setProgreso(0);
    let hechos = 0;
    let errores = 0;
    const detalleErrores = [];
    for (const fila of emparejadas) {
      const c = fila.campos;
      let fallo = false;

      try {
        await api.guardarDocumento(fila.estudianteId, c.documento || "", {
          tipo_documento: c.tipo_documento || "RC",
          fecha_nacimiento: normalizarFechaExcel(c.fecha_nacimiento),
          eps: c.eps || null,
        });
      } catch (e) {
        fallo = true;
        detalleErrores.push(`${fila.nombreArchivo} (documento/fecha/EPS): ${e.message}`);
      }

      try {
        await api.guardarAcudiente(fila.estudianteId, {
          nombre_padre: c.nombre_padre || null, telefono_padre: c.telefono_padre || null,
          nombre_madre: c.nombre_madre || null, telefono_madre: c.telefono_madre || null,
          contacto_emergencia_nombre: c.contacto_emergencia_nombre || null,
          contacto_emergencia_telefono: c.contacto_emergencia_telefono || null,
          contacto_emergencia_relacion: c.contacto_emergencia_relacion || null,
          direccion: c.direccion || null,
        });
      } catch (e) {
        fallo = true;
        detalleErrores.push(`${fila.nombreArchivo} (acudientes): ${e.message}`);
      }

      if (fallo) errores++; else hechos++;
      setProgreso(hechos + errores);
    }
    setResultado({ hechos, errores, total: emparejadas.length, detalleErrores });
    setGuardando(false);
    onGuardado();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={guardando ? undefined : onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">📥 Importar directorio y datos personales</h3>
          {!guardando && <button onClick={onClose} className="text-slate-400">✕</button>}
        </div>

        {paso === 1 && (
          <div>
            <p className="text-xs text-slate-500 mb-3">
              Descargá la plantilla (ya viene con los nombres de este curso precargados), completala en Excel con los datos de cada estudiante,
              y subila de vuelta acá. La app va a reconocer a cada estudiante por su nombre.
            </p>
            <button onClick={() => descargarPlantillaDirectorio(estudiantes)} className="w-full text-sm font-semibold py-2.5 rounded-lg border border-violet-200 text-violet-600 mb-3">
              📄 Descargar plantilla ({estudiantes.length} estudiante{estudiantes.length !== 1 ? "s" : ""} de este curso)
            </button>
            <label className="text-xs text-slate-500 block mb-1">Subir la plantilla ya completada</label>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => e.target.files[0] && procesarArchivo(e.target.files[0])} className="text-sm" disabled={procesando} />
            {procesando && <p className="text-xs text-violet-500 mt-2">Procesando…</p>}
          </div>
        )}

        {paso === 2 && (
          <>
            <p className="text-xs text-slate-500 mb-3">
              {emparejadas.length} de {filas.length} fila(s) emparejadas automáticamente con un estudiante. Revisá y corregí antes de guardar —
              las filas sin emparejar no se van a guardar.
            </p>
            <div className="space-y-2 mb-4 max-h-96 overflow-y-auto">
              {filas.map((f, i) => (
                <div key={i} className={`rounded-lg p-2 ${f.estudianteId ? "bg-emerald-50" : "bg-amber-50"}`}>
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-slate-400 truncate">Fila: "{f.nombreArchivo}"</div>
                      <select value={f.estudianteId} onChange={(e) => cambiarEstudiante(i, e.target.value ? parseInt(e.target.value, 10) : "")}
                        className="w-full text-xs rounded-lg px-2 py-1 border border-slate-200 outline-none bg-white">
                        <option value="">— Sin emparejar (no se va a guardar) —</option>
                        {estudiantes.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                      </select>
                    </div>
                    <button onClick={() => quitarFila(i)} className="text-slate-300 hover:text-rose-500 text-xs shrink-0">✕</button>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1 pl-0.5">
                    {[f.campos.documento && `Doc: ${f.campos.documento}`, f.campos.nombre_padre && `Padre: ${f.campos.nombre_padre}`, f.campos.nombre_madre && `Madre: ${f.campos.nombre_madre}`, f.campos.direccion && `Dir: ${f.campos.direccion}`]
                      .filter(Boolean).join(" · ") || "Sin datos adicionales en esta fila"}
                  </div>
                </div>
              ))}
            </div>
            {guardando ? (
              <div className="text-center text-sm text-violet-600 font-semibold">Guardando… {progreso}/{emparejadas.length}</div>
            ) : (
              <div className="flex justify-end gap-2">
                <button onClick={() => setPaso(1)} className="text-xs text-slate-500 px-3 py-2">← Volver</button>
                <button disabled={emparejadas.length === 0} onClick={guardarTodo} className="text-sm font-semibold px-4 py-2 rounded-lg bg-violet-500 text-white disabled:opacity-50">
                  Guardar {emparejadas.length} estudiante(s)
                </button>
              </div>
            )}
          </>
        )}

        {resultado && (
          <div className="mt-3 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <p className="text-sm font-semibold text-emerald-700">✔ Listo</p>
            <p className="text-xs text-emerald-600 mt-1">
              Se guardaron {resultado.hechos} de {resultado.total} estudiante(s){resultado.errores > 0 ? ` (${resultado.errores} con error)` : ""}.
            </p>
            {resultado.detalleErrores?.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 mt-2 text-[11px] text-amber-700 max-h-32 overflow-y-auto">
                <p className="font-semibold mb-1">Detalle de lo que falló:</p>
                <ul className="list-disc list-inside">{resultado.detalleErrores.map((e, i) => <li key={i}>{e}</li>)}</ul>
              </div>
            )}
            <button onClick={onClose} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-violet-500 text-white mt-2">Cerrar</button>
          </div>
        )}
      </div>
    </div>
  );
}

const PALETA_ACCIONES = [
  { fondo: "#EDE9FE", icono: "#6D28D9" }, { fondo: "#DBEAFE", icono: "#1D4ED8" },
  { fondo: "#DCFCE7", icono: "#15803D" }, { fondo: "#FCE7F3", icono: "#BE185D" },
  { fondo: "#FEF3C7", icono: "#B45309" }, { fondo: "#E0E7FF", icono: "#4338CA" },
  { fondo: "#CCFBF1", icono: "#0F766E" }, { fondo: "#FFEDD5", icono: "#C2410C" },
  { fondo: "#F3E8FF", icono: "#7E22CE" },
];

function TarjetaAccion({ Icono, color, label, destacada, onClick }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left hover:shadow-sm transition-all"
      style={destacada ? { borderColor: "#17483d", background: "#e8f1ed" } : { borderColor: "#e1e8e4", background: "#fff" }}>
      <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "#e8f1ed" }}>
        <Icono size={16} strokeWidth={2} color="#17483d" />
      </div>
      <span className="text-xs font-semibold leading-tight" style={{ color: "#1d2925" }}>{label}</span>
    </button>
  );
}

export function VistaEstudiantes({ gradoId, grados, reinoFiltro, onVolver, onVerGrupos }) {
  const [estudiantes, setEstudiantes] = useState([]);
  const [roles, setRoles] = useState([]);
  const [catalogoReinos, setCatalogoReinos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [query, setQuery] = useState("");
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoReino, setNuevoReino] = useState("Sin grupo");
  const [importarAbierto, setImportarAbierto] = useState(false);
  const [codigosAbierto, setCodigosAbierto] = useState(false);
  const [agregarAbierto, setAgregarAbierto] = useState(false);
  const [planillaBlancoAbierta, setPlanillaBlancoAbierta] = useState(false);
  const [ordenAbierto, setOrdenAbierto] = useState(false);
  const [directorioAbierto, setDirectorioAbierto] = useState(false);
  const [fotosMasivoAbierto, setFotosMasivoAbierto] = useState(false);
  const [importarDatosAbierto, setImportarDatosAbierto] = useState(false);
  const [observadoresGradoAbierto, setObservadoresGradoAbierto] = useState(false);
  const [piezasAbierto, setPiezasAbierto] = useState(false);
  const [misionesMundoAbierto, setMisionesMundoAbierto] = useState(false);
  const [mejorasPorEst, setMejorasPorEst] = useState({});
  const [modoSeleccion, setModoSeleccion] = useState(false);
  const [seleccionados, setSeleccionados] = useState([]);
  const [eliminandoVarios, setEliminandoVarios] = useState(false);
  const [confirmacionTexto, setConfirmacionTexto] = useState("");
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("codice_vista_estudiantes") === "tarjetas" ? "tarjetas" : "tabla"; } catch { return "tabla"; } });
  const cambiarVista = (v) => { setVista(v); try { localStorage.setItem("codice_vista_estudiantes", v); } catch { /* sin almacenamiento */ } };

  const cargar = async () => {
    setCargando(true);
    const [data, rolesData, reinosData] = await Promise.all([api.fetchEstudiantesPorGrado(gradoId), api.fetchRoles(), api.fetchReinos()]);
    setEstudiantes(data);
    setRoles(rolesData);
    setCatalogoReinos(reinosData);
    setCargando(false);
    // Las piezas de cada estudiante se piden aparte, sin frenar la lista — si todavía no
    // se corrió el SQL de las piezas, simplemente no se muestra nada de eso.
    api.fetchMejorasDeEstudiantes(data.map((e) => e.id)).then(setMejorasPorEst).catch(() => {});
  };
  useEffect(() => { cargar(); }, [gradoId]);
  const recargarMejoras = async () => {
    try { setMejorasPorEst(await api.fetchMejorasDeEstudiantes(estudiantes.map((e) => e.id))); } catch (e) { /* se reintenta en la próxima carga */ }
  };

  const reinos = useMemo(() => {
    const set = new Set(estudiantes.map((s) => s.reino_actual || s.reino_original || "Sin grupo"));
    set.add("Sin grupo");
    return Array.from(set);
  }, [estudiantes]);

  const visibles = estudiantes
    .filter((s) => !reinoFiltro || (s.reino_actual || s.reino_original) === reinoFiltro)
    .filter((s) => s.nombre.toLowerCase().includes(query.toLowerCase()));

  const actualizarProgresoLocal = (id, nuevo) => {
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, progreso: [nuevo] } : s)));
  };

  const actualizarPersonajeLocal = (id, rolKey, genero) => {
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, personaje_docente_rol: rolKey, personaje_docente_genero: genero } : s)));
  };

  const actualizarFotoLocal = (id, fotoUrl) => {
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, foto_url: fotoUrl } : s)));
  };

  const actualizarCodigoLocal = (id, codigo) => {
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, codigo_acceso: codigo } : s)));
  };

  const agregar = async () => {
    if (!nuevoNombre.trim()) return;
    await api.crearEstudiante({ nombre: nuevoNombre.trim(), grado_id: gradoId, reino_original: nuevoReino });
    setNuevoNombre("");
    cargar();
  };

  const quitar = async (id) => {
    if (!confirm("¿Quitar este estudiante de la lista?")) return;
    await api.quitarEstudiante(id);
    cargar();
  };

  const toggleSeleccion = (id) => setSeleccionados((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  const seleccionarTodos = () => setSeleccionados(visibles.map((s) => s.id));

  const quitarVarios = async () => {
    if (confirmacionTexto.trim().toUpperCase() !== "QUITAR") { alert('Escribí exactamente "QUITAR" para confirmar.'); return; }
    setEliminandoVarios(true);
    try {
      await api.quitarEstudiantesVarios(seleccionados);
      setModoSeleccion(false);
      setSeleccionados([]);
      setConfirmacionTexto("");
      cargar();
    } catch (e) {
      alert("Error al quitar: " + e.message);
    }
    setEliminandoVarios(false);
  };

  const cambiarReino = async (id, reino) => {
    await api.cambiarReino(id, reino);
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, reino_actual: reino } : s)));
  };

  const renombrar = async (id, nombreNuevo) => {
    await api.editarNombreEstudiante(id, nombreNuevo);
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, nombre: nombreNuevo.trim() } : s)));
  };

  const cambiarRol = async (id, rolId) => {
    await api.asignarRol(id, rolId);
    setEstudiantes((prev) => prev.map((s) => (s.id === id ? { ...s, roles_asignados: rolId ? [{ rol_id: rolId }] : [] } : s)));
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>
            {reinoFiltro ? reinoFiltro : `Grado ${gradoId}`}
          </h2>
          <p className="text-sm" style={{ color: "#6d7b75" }}>{visibles.length} estudiante{visibles.length === 1 ? "" : "s"}{reinoFiltro ? ` · Grado ${gradoId}` : " · todos los grupos"}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={onVolver} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>← Cursos</button>
          {onVerGrupos && <button onClick={onVerGrupos} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>👪 Ver por grupos/reinos</button>}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-3 mb-4" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-2">
          <TarjetaAccion Icono={Plus} color={PALETA_ACCIONES[0]} label="Agregar Estudiante" destacada={agregarAbierto} onClick={() => setAgregarAbierto((v) => !v)} />
          <TarjetaAccion Icono={Shield} color={PALETA_ACCIONES[1]} label="Ver códigos de acceso" onClick={() => setCodigosAbierto(true)} />
          <TarjetaAccion Icono={Settings} color={PALETA_ACCIONES[2]} label="Organizar orden alfabético" onClick={() => setOrdenAbierto(true)} />
          <TarjetaAccion Icono={Users} color={PALETA_ACCIONES[3]} label="Directorio de acudientes" onClick={() => setDirectorioAbierto(true)} />
          <TarjetaAccion Icono={Image} color={PALETA_ACCIONES[4]} label="Subir fotos masivo" onClick={() => setFotosMasivoAbierto(true)} />
          <TarjetaAccion Icono={Archive} color={PALETA_ACCIONES[5]} label="Importar directorio y datos" onClick={() => setImportarDatosAbierto(true)} />
          <TarjetaAccion Icono={FileText} color={PALETA_ACCIONES[6]} label="Observadores del curso" onClick={() => setObservadoresGradoAbierto(true)} />
          <TarjetaAccion Icono={BookOpen} color={PALETA_ACCIONES[7]} label="Planilla en blanco" onClick={() => setPlanillaBlancoAbierta(true)} />
          <TarjetaAccion Icono={Package} color={PALETA_ACCIONES[8]} label="Importar varios" onClick={() => setImportarAbierto(true)} />
          <TarjetaAccion Icono={IconoEstrella} color={{ fondo: "#FEF9C3", icono: "#A16207" }} label="Piezas del personaje" onClick={() => setPiezasAbierto(true)} />
          <TarjetaAccion Icono={IconoMundo} color={{ fondo: "#DCFCE7", icono: "#15803D" }} label="Misiones del Mundo" onClick={() => setMisionesMundoAbierto(true)} />
          <TarjetaAccion Icono={Archive} color={{ fondo: "#FEE2E2", icono: "#B91C1C" }} label={modoSeleccion ? "Cancelar selección" : "Quitar varios"} destacada={modoSeleccion}
            onClick={() => { setModoSeleccion((v) => !v); setSeleccionados([]); setConfirmacionTexto(""); }} />
        </div>
        {agregarAbierto && (
        <div className="flex flex-wrap gap-2">
          <input value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} placeholder="Nombre del estudiante"
            className="flex-1 min-w-[180px] text-sm rounded-lg px-3 py-2 border border-slate-200 outline-none" />
          <select value={nuevoReino} onChange={(e) => setNuevoReino(e.target.value)} className="text-sm rounded-lg px-2 py-2 border border-slate-200 outline-none">
            {reinos.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button onClick={agregar} className="text-sm font-semibold px-4 py-2 rounded-lg text-white" style={{ background: "#17483d" }}>Agregar</button>
        </div>
        )}
      </div>
      {importarAbierto && (
        <ImportarEstudiantesModal
          gradoId={gradoId}
          reinoDefault={reinoFiltro || "Sin grupo"}
          onClose={() => setImportarAbierto(false)}
          onImportado={(n) => { cargar(); alert(`Se importaron ${n} estudiantes.`); }}
        />
      )}
      {codigosAbierto && (
        <CodigosModal
          estudiantes={visibles}
          gradoId={gradoId}
          onClose={() => setCodigosAbierto(false)}
          onActualizado={actualizarCodigoLocal}
        />
      )}
      {planillaBlancoAbierta && (
        <PlanillaBlancoModal estudiantes={visibles} gradoId={gradoId} onClose={() => setPlanillaBlancoAbierta(false)} />
      )}
      {ordenAbierto && (
        <OrganizarApellidosModal estudiantes={estudiantes} onClose={() => setOrdenAbierto(false)} onGuardado={cargar} />
      )}
      {directorioAbierto && (
        <DirectorioModal gradoId={gradoId} onClose={() => setDirectorioAbierto(false)} />
      )}
      {fotosMasivoAbierto && (
        <SubirFotosMasivoModal estudiantes={estudiantes} onClose={() => setFotosMasivoAbierto(false)} onGuardado={() => { setFotosMasivoAbierto(false); cargar(); }} />
      )}
      {importarDatosAbierto && (
        <ImportarDatosPersonalesModal estudiantes={estudiantes} onClose={() => setImportarDatosAbierto(false)} onGuardado={cargar} />
      )}
      {piezasAbierto && <PiezasPersonajeModal onClose={() => setPiezasAbierto(false)} />}
      {misionesMundoAbierto && <Suspense fallback={null}><MisionesMundoModal onClose={() => setMisionesMundoAbierto(false)} grados={grados || []} gradoActual={gradoId} /></Suspense>}
      {observadoresGradoAbierto && (
        <ObservadorPorGradoModal gradoId={gradoId} onClose={() => setObservadoresGradoAbierto(false)} />
      )}

      <div className="flex items-center gap-3 flex-wrap mb-4">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre…"
          className="flex-1 min-w-[200px] max-w-md text-sm rounded-lg px-3 py-2 border outline-none bg-white" style={{ borderColor: "#dce5e0" }} />
        <div className="flex rounded-lg overflow-hidden border" style={{ borderColor: "#e1e8e4" }}>
          {[["tabla", "▤ Tabla"], ["tarjetas", "🎴 Tarjetas"]].map(([k, t]) => (
            <button key={k} onClick={() => cambiarVista(k)} className="text-xs font-semibold px-3 py-2"
              style={vista === k ? { background: "#17483d", color: "#fff" } : { background: "#fff", color: "#1d2925" }}>{t}</button>
          ))}
        </div>
      </div>

      {modoSeleccion && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 mb-4">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-xs font-semibold text-rose-700">{seleccionados.length} de {visibles.length} seleccionados</span>
            <button onClick={seleccionarTodos} className="text-xs font-semibold text-violet-600 underline">Seleccionar todo el curso</button>
            <button onClick={() => setSeleccionados([])} className="text-xs text-slate-400">Ninguno</button>
          </div>
          {seleccionados.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-rose-700">Escribí <b>QUITAR</b> para confirmar:</span>
              <input value={confirmacionTexto} onChange={(e) => setConfirmacionTexto(e.target.value)} placeholder="QUITAR"
                className="text-xs rounded-lg px-2 py-1.5 border border-rose-300 outline-none w-28" />
              <button disabled={eliminandoVarios} onClick={quitarVarios} className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-rose-500 text-white disabled:opacity-50">
                {eliminandoVarios ? "Quitando…" : `Quitar ${seleccionados.length} estudiante${seleccionados.length === 1 ? "" : "s"}`}
              </button>
              <span className="text-[11px] text-slate-400">Es reversible — quedan en la Papelera de estudiantes.</span>
            </div>
          )}
        </div>
      )}

      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : visibles.length === 0 ? (
        <div className="text-sm text-slate-400">No hay estudiantes todavía. Agrega el primero arriba.</div>
      ) : modoSeleccion ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {visibles.map((s) => (
            <label key={s.id} className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 cursor-pointer ${seleccionados.includes(s.id) ? "border-rose-300 bg-rose-50" : "border-slate-200 bg-white"}`}>
              <input type="checkbox" checked={seleccionados.includes(s.id)} onChange={() => toggleSeleccion(s.id)} />
              <span className="text-xs font-semibold text-slate-700 truncate">{s.nombre}</span>
            </label>
          ))}
        </div>
      ) : vista === "tabla" ? (
        <div className="overflow-auto rounded-xl border bg-white" style={{ borderColor: "#e1e8e4" }}>
          <table className="w-full text-xs" style={{ minWidth: 650, borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#f7faf8", color: "#607069" }}>
                {["Estudiante", "Reino / grupo", "Código de acceso", "XP", "Vida", "Monedas", ""].map((h) => <th key={h} className="text-left font-semibold px-3 py-2.5 whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {visibles.map((s) => {
                const pr = (Array.isArray(s.progreso) ? s.progreso[0] : s.progreso) || {};
                return (
                  <tr key={s.id} style={{ borderTop: "1px solid #e1e8e4" }}>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {s.foto_url ? <img src={s.foto_url} alt="" className="w-8 h-8 rounded-full object-cover shrink-0" />
                          : <span className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-bold shrink-0" style={{ background: "#e8f1ed", color: "#17483d" }}>{initials(s.nombre)}</span>}
                        <strong className="truncate" style={{ color: "#1d2925" }}>{s.nombre}</strong>
                      </div>
                    </td>
                    <td className="px-3 py-2.5" style={{ color: "#6d7b75" }}>{s.reino_actual || s.reino_original || "Sin grupo"}</td>
                    <td className="px-3 py-2.5 font-mono">{s.codigo_acceso || "—"}</td>
                    <td className="px-3 py-2.5">{pr.xp ?? 0}</td>
                    <td className="px-3 py-2.5">{pr.vida ?? 100}</td>
                    <td className="px-3 py-2.5">{pr.monedas ?? 0}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-right">
                      <button onClick={() => cambiarVista("tarjetas")} className="text-[11px] font-semibold px-2 py-1 rounded-lg border mr-1" style={{ borderColor: "#e1e8e4" }} title="Abre las tarjetas con todas las acciones del estudiante">Abrir tarjeta</button>
                      <button onClick={() => quitar(s.id)} className="text-[11px] font-semibold px-2 py-1 rounded-lg border text-rose-600" style={{ borderColor: "#e1e8e4" }}>Quitar</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {visibles.map((s) => (
            <TarjetaEstudiante key={s.id} estudiante={s} reinos={reinos} catalogoReinos={catalogoReinos} onQuitar={quitar} onRenombrar={renombrar} onCambiarReino={cambiarReino} onAplicado={actualizarProgresoLocal} onFotoActualizada={actualizarFotoLocal} roles={roles} onCambiarRol={cambiarRol} onCodigoGenerado={actualizarCodigoLocal} grados={grados} gradoActual={gradoId} onTrasladado={cargar} onPersonajeCambiado={actualizarPersonajeLocal} mejoras={mejorasPorEst[s.id] || []} onMejorasCambiaron={recargarMejoras} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReinoEditorModal({ reino, gradoId, otrosReinos, onClose, onGuardado }) {
  // reino puede ser un registro existente del catálogo, o { nombre, esNuevo: true }
  // para uno que todavía no está registrado (solo existe como texto en estudiantes).
  const [nombre, setNombre] = useState(reino.nombre || "");
  const [color, setColor] = useState(reino.color || reinoColor(reino.nombre || ""));
  const [logoUrl, setLogoUrl] = useState(reino.logo_url || null);
  const [guardando, setGuardando] = useState(false);
  const [destinoRetiro, setDestinoRetiro] = useState("Sin grupo");

  const subirLogo = (file) => {
    if (file.size > 500 * 1024) {
      alert("La imagen es muy grande. Usa un logo pequeño (menos de 500 KB).");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => setLogoUrl(e.target.result);
    reader.readAsDataURL(file);
  };

  const guardar = async () => {
    if (!nombre.trim()) { alert("Escribe un nombre para el reino."); return; }
    setGuardando(true);
    try {
      if (reino.id) {
        // Ya existe en el catálogo: renombrar (en cascada) si cambió, y guardar color/logo
        if (nombre.trim() !== reino.nombre) {
          await api.renombrarReino(reino.id, reino.nombre, nombre.trim());
        }
        await api.guardarReino(reino.id, { color, logo_url: logoUrl });
      } else {
        // Todavía no está en el catálogo (era solo texto en estudiantes)
        const nuevo = await api.crearReino(nombre.trim(), color);
        await api.guardarReino(nuevo.id, { logo_url: logoUrl });
        if (nombre.trim() !== reino.nombre) {
          await api.renombrarReino(nuevo.id, reino.nombre, nombre.trim());
        }
      }
      onGuardado();
      onClose();
    } catch (e) {
      alert("Error al guardar: " + e.message);
    }
    setGuardando(false);
  };

  const eliminarDelCatalogo = async () => {
    if (!confirm(`¿Quitar "${reino.nombre}" del catálogo? Solo pierde su color y logo personalizados — sigue apareciendo en el listado si hay estudiantes con este grupo.`)) return;
    setGuardando(true);
    try {
      await api.eliminarReino(reino.id);
      onGuardado();
      onClose();
    } catch (e) {
      alert("Error al eliminar: " + e.message);
    }
    setGuardando(false);
  };

  const retirarGrupo = async () => {
    if (!confirm(`¿Retirar el grupo "${reino.nombre}" por completo? Todos sus estudiantes pasarán a "${destinoRetiro}", y el grupo dejará de aparecer en cualquier listado.`)) return;
    setGuardando(true);
    try {
      await api.moverEstudiantesReino(gradoId, reino.nombre, destinoRetiro);
      if (reino.id) await api.eliminarReino(reino.id);
      onGuardado();
      onClose();
    } catch (e) {
      alert("Error al retirar el grupo: " + e.message);
    }
    setGuardando(false);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-sm shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">{reino.id ? "Editar reino" : "Registrar reino"}</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        <label className="text-xs text-slate-500 block mb-1">Nombre del reino</label>
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Reino del Fuego"
          className="w-full text-sm rounded-lg px-3 py-2 mb-3 border border-slate-200 outline-none" />
        {reino.id && nombre.trim() !== reino.nombre && (
          <p className="text-[11px] text-amber-600 -mt-2 mb-3">Al guardar, se renombrará en todos los estudiantes que pertenezcan a este reino.</p>
        )}

        <label className="text-xs text-slate-500 block mb-1">Color</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {REINO_COLORS.map((c) => (
            <button key={c} onClick={() => setColor(c)}
              className="w-7 h-7 rounded-full border-2"
              style={{ background: c, borderColor: color === c ? "#1e293b" : "transparent" }} />
          ))}
        </div>
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full h-9 rounded-lg border border-slate-200 mb-4" />

        <label className="text-xs text-slate-500 block mb-1">Logo (opcional)</label>
        <div className="flex items-center gap-3 mb-4">
          {logoUrl ? (
            <img src={logoUrl} alt="Logo" className="h-14 w-14 object-contain rounded-lg border border-slate-200" />
          ) : (
            <div className="h-14 w-14 rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-400">Sin logo</div>
          )}
          <div className="flex flex-col gap-1">
            <input type="file" accept="image/*" onChange={(e) => { if (e.target.files[0]) subirLogo(e.target.files[0]); }} className="text-xs" />
            {logoUrl && <button onClick={() => setLogoUrl(null)} className="text-xs text-rose-500 text-left">Quitar logo</button>}
          </div>
        </div>

        <button disabled={guardando} onClick={guardar} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white disabled:opacity-60">
          {guardando ? "Guardando…" : "Guardar"}
        </button>

        <div className="border-t border-slate-200 mt-4 pt-4">
          <div className="text-xs font-semibold text-rose-600 mb-2">Retirar este grupo (ya no continúa)</div>
          <label className="text-xs text-slate-500 block mb-1">Mover a sus estudiantes a:</label>
          <select value={destinoRetiro} onChange={(e) => setDestinoRetiro(e.target.value)} className="w-full text-sm rounded-lg px-3 py-2 mb-2 border border-slate-200 outline-none">
            <option value="Sin grupo">Sin grupo</option>
            {(otrosReinos || []).filter((r) => r !== reino.nombre).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <button disabled={guardando} onClick={retirarGrupo} className="w-full text-xs font-semibold py-2 rounded-lg bg-rose-50 text-rose-600 disabled:opacity-60">
            🗑 Retirar grupo y mover estudiantes
          </button>
          {reino.id && (
            <button disabled={guardando} onClick={eliminarDelCatalogo} className="w-full text-[11px] text-slate-400 py-2 mt-1">
              Solo quitar del catálogo (mantener estudiantes en este grupo)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function VistaReinos({ gradoId, onElegirReino, onVerTodos, onVolver }) {
  const [estudiantes, setEstudiantes] = useState([]);
  const [catalogo, setCatalogo] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState(null); // reino (del catálogo o { nombre, esNuevo }) que se está editando

  const cargar = () => {
    setCargando(true);
    Promise.all([api.fetchEstudiantesPorGrado(gradoId), api.fetchReinos()]).then(([est, cat]) => {
      setEstudiantes(est);
      setCatalogo(cat);
      setCargando(false);
    });
  };
  useEffect(() => { cargar(); }, [gradoId]);

  const reinos = useMemo(() => {
    const mapa = {};
    estudiantes.forEach((s) => {
      const r = s.reino_actual || s.reino_original || "Sin grupo";
      mapa[r] = (mapa[r] || 0) + 1;
    });
    return Object.entries(mapa);
  }, [estudiantes]);

  const abrirEditor = (nombre) => {
    const existente = catalogo.find((r) => r.nombre === nombre);
    setEditando(existente || { nombre });
  };

  return (
    <div>
      <button onClick={onVolver} className="text-sm text-violet-500 mb-3">← Grados</button>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="text-xl font-bold text-slate-800">Grado {gradoId} — Reinos</h2>
        <div className="flex gap-2">
          <button onClick={() => setEditando({ nombre: "" })} className="text-xs font-semibold px-3 py-1.5 rounded-full bg-violet-100 text-violet-700">+ Nuevo reino</button>
          <button onClick={onVerTodos} className="text-sm text-violet-500 font-semibold">Ver listado completo →</button>
        </div>
      </div>
      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : reinos.length === 0 ? (
        <div className="text-sm text-slate-400">Este grado no tiene estudiantes todavía.</div>
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
          {reinos.map(([nombre, n]) => {
            const info = reinoInfo(nombre, catalogo);
            return (
              <div key={nombre} className="relative bg-white rounded-2xl p-4 shadow-sm border-t-4" style={{ borderTopColor: info.color }}>
                <button onClick={() => abrirEditor(nombre)} title="Editar reino"
                  className="absolute top-2 right-2 text-xs w-6 h-6 rounded-full bg-slate-50 text-slate-400 hover:text-violet-600">✏️</button>
                <button onClick={() => onElegirReino(nombre)} className="text-left w-full">
                  <div className="flex items-center gap-2">
                    {info.logo_url && <img src={info.logo_url} alt="" className="w-8 h-8 object-contain rounded" />}
                    <div className="font-semibold text-slate-800">{nombre}</div>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">{n} estudiante{n === 1 ? "" : "s"}</div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {editando && (
        <ReinoEditorModal reino={editando} gradoId={gradoId} otrosReinos={reinos.map(([nombre]) => nombre)} onClose={() => setEditando(null)} onGuardado={cargar} />
      )}
    </div>
  );
}

// Mapeo de columnas del formato típico de formularios de matrícula institucionales
// (una hoja por curso, con datos de padre/madre/acudiente/emergencia)
function extraerFilaAcudiente(fila) {
  const val = (clave) => (fila[clave] ?? "").toString().trim();
  const nombres = val("Nombres del Estudiante (Completos)") || val("Nombres del Estudiante");
  const apellidos = val("Apellidos del Estudiante");
  const direccionBase = val("Dirección de Residencia Principal");
  const direccionExtra = val("Detalles adicionales de dirección");
  return {
    nombreCompleto: [nombres, apellidos].filter(Boolean).join(" "),
    documento: val("profile_field_documento") || val("Documento"),
    direccion: [direccionBase, direccionExtra].filter(Boolean).join(" — ") || null,
    nombre_padre: val("profile_field_padre") || null,
    telefono_padre: val("profile_field_telefono_padre") || null,
    nombre_madre: val("profile_field_madre") || null,
    telefono_madre: val("profile_field_telefono_madre") || null,
    contacto_emergencia_nombre: val("CONTACTO DE EMERGENCIA (Distinto a padres/acudiente)") || null,
    contacto_emergencia_telefono: val("Teléfono del Contacto de Emergencia") || null,
  };
}

function ImportarDirectorioInstitucionalModal({ onClose }) {
  const [paso, setPaso] = useState(1);
  const [procesando, setProcesando] = useState(false);
  const [progresoTexto, setProgresoTexto] = useState("");
  const [resultado, setResultado] = useState(null);

  const procesarArchivo = (file) => {
    setProcesando(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      setTimeout(async () => {
        try {
          const wb = XLSX.read(e.target.result, { type: "binary" });
          const resumenPorCurso = [];
          for (const nombreHoja of wb.SheetNames) {
            const gradoId = nombreHoja.trim();
            const hoja = wb.Sheets[nombreHoja];
            const filas = XLSX.utils.sheet_to_json(hoja, { defval: "" });
            if (filas.length === 0) continue;

            setProgresoTexto(`Cargando estudiantes del curso ${gradoId}…`);
            const estudiantesDelCurso = await api.fetchEstudiantesPorGrado(gradoId);

            let actualizados = 0;
            const sinEmparejar = [];

            for (let i = 0; i < filas.length; i++) {
              const datos = extraerFilaAcudiente(filas[i]);
              if (!datos.nombreCompleto.trim()) continue;
              setProgresoTexto(`Curso ${gradoId}: procesando ${i + 1} de ${filas.length}…`);

              const estudiante = buscarEstudiantePorNombre(datos.nombreCompleto, estudiantesDelCurso);
              if (!estudiante) { sinEmparejar.push(datos.nombreCompleto); continue; }

              if (datos.documento) await api.guardarDocumento(estudiante.id, datos.documento);
              await api.guardarAcudiente(estudiante.id, {
                nombre_padre: datos.nombre_padre, telefono_padre: datos.telefono_padre,
                nombre_madre: datos.nombre_madre, telefono_madre: datos.telefono_madre,
                contacto_emergencia_nombre: datos.contacto_emergencia_nombre, contacto_emergencia_telefono: datos.contacto_emergencia_telefono,
                contacto_emergencia_relacion: null, direccion: datos.direccion,
              });
              actualizados++;
            }
            resumenPorCurso.push({ gradoId, actualizados, sinEmparejar, total: filas.length });
          }
          setResultado(resumenPorCurso);
          setPaso(2);
        } catch (err) {
          alert("Error al procesar el archivo: " + err.message);
        }
        setProcesando(false);
      }, 50);
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-slate-800">🗂️ Importar directorio institucional</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>

        {paso === 1 ? (
          <>
            <p className="text-xs text-slate-500 mb-3">
              Subí el Excel de matrícula con <b>una hoja por curso</b> (ej: "801", "802", "803", "804") — cada nombre de hoja debe
              coincidir con un grado ya creado en la app. Reconoce automáticamente las columnas de nombre, documento, dirección,
              padre/madre y contacto de emergencia del formato típico de formularios de matrícula.
            </p>
            <input type="file" accept=".xlsx,.xls" disabled={procesando} onChange={(e) => { if (e.target.files[0]) procesarArchivo(e.target.files[0]); }} className="text-sm disabled:opacity-40" />
            {procesando && <p className="text-xs text-violet-600 mt-3">⏳ {progresoTexto || "Procesando…"}</p>}
          </>
        ) : (
          <div>
            <p className="text-sm text-emerald-600 mb-3">✔️ Importación completada.</p>
            <div className="space-y-2">
              {resultado.map((r) => (
                <div key={r.gradoId} className="bg-slate-50 rounded-lg p-3">
                  <div className="text-sm font-semibold text-slate-700">Curso {r.gradoId}</div>
                  <div className="text-xs text-slate-500">{r.actualizados} de {r.total} estudiantes actualizados.</div>
                  {r.sinEmparejar.length > 0 && (
                    <div className="text-xs text-amber-700 mt-1">
                      <b>No se encontraron ({r.sinEmparejar.length}):</b> {r.sinEmparejar.join(", ")}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button onClick={onClose} className="w-full text-sm font-semibold py-2.5 rounded-lg bg-violet-500 text-white mt-4">Listo</button>
          </div>
        )}
      </div>
    </div>
  );
}

// Deriva un fondo pastel a partir del color propio de cada grado —
// mezclando con blanco — para armar la tarjeta con el mismo estilo que
// el resto de la plataforma, sin perder el código de color por curso.
function pastelDeColor(hex) {
  const limpio = (hex || "#8B5CF6").replace("#", "");
  const r = parseInt(limpio.substring(0, 2), 16) || 139;
  const g = parseInt(limpio.substring(2, 4), 16) || 92;
  const b = parseInt(limpio.substring(4, 6), 16) || 246;
  const mezclar = (canal) => Math.round(canal + (255 - canal) * 0.82);
  return `rgb(${mezclar(r)}, ${mezclar(g)}, ${mezclar(b)})`;
}

// Papelera de estudiantes "quitados" — se pueden restaurar sin tocar
// Supabase directamente, o borrarlos de verdad si ya no hacen falta.
function PapeleraModal({ onClose, onCambio }) {
  const [inactivos, setInactivos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState(null);

  const cargar = () => { setCargando(true); api.fetchEstudiantesInactivos().then((d) => { setInactivos(d); setCargando(false); }); };
  useEffect(() => { cargar(); }, []);

  const restaurar = async (e) => {
    setOcupado(e.id);
    try {
      await api.restaurarEstudiante(e.id);
      cargar();
      onCambio();
    } catch (err) {
      alert("Error al restaurar: " + err.message);
    }
    setOcupado(null);
  };

  const borrarDefinitivo = async (e) => {
    if (!confirm(`¿Eliminar a ${e.nombre} PARA SIEMPRE? Se borran también todas sus notas, asistencia, puntos e historial. Esto NO se puede deshacer — si tienes dudas, mejor déjalo en la papelera.`)) return;
    setOcupado(e.id);
    try {
      await api.eliminarEstudiantePermanente(e.id);
      cargar();
    } catch (err) {
      alert("Error al eliminar: " + err.message);
    }
    setOcupado(null);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.45)" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[80vh] overflow-y-auto shadow-xl">
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-bold text-slate-800">🗑️ Papelera de estudiantes</h3>
          <button onClick={onClose} className="text-slate-400">✕</button>
        </div>
        <p className="text-xs text-slate-500 mb-3">Estudiantes que quitaste de algún curso — siguen acá con todos sus datos hasta que los restaures o los borres para siempre.</p>
        {cargando ? (
          <div className="text-sm text-slate-400">Cargando…</div>
        ) : inactivos.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">La papelera está vacía.</p>
        ) : (
          <div className="space-y-1.5">
            {inactivos.map((e) => (
              <div key={e.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-700 truncate">{e.nombre}</div>
                  <div className="text-[11px] text-slate-400">Curso {e.grado_id}{(e.reino_actual || e.reino_original) ? ` · ${e.reino_actual || e.reino_original}` : ""}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button disabled={ocupado === e.id} onClick={() => restaurar(e)} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-violet-500 text-white disabled:opacity-50">
                    {ocupado === e.id ? "…" : "♻️ Restaurar"}
                  </button>
                  <button disabled={ocupado === e.id} onClick={() => borrarDefinitivo(e)} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full border border-rose-200 text-rose-500 disabled:opacity-50">
                    🗑 Borrar para siempre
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

export function VistaGrados({ onElegirGrado, onGradosCambiaron }) {
  const avisar = () => { if (onGradosCambiaron) onGradosCambiaron(); }; // el panel vuelve a leer los cursos (selectores de grado)
  const [grados, setGrados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [nuevoGrado, setNuevoGrado] = useState("");
  const [editandoColorDe, setEditandoColorDe] = useState(null);
  const [importarAbierto, setImportarAbierto] = useState(false);
  const [papeleraAbierta, setPapeleraAbierta] = useState(false);
  const [busquedaCurso, setBusquedaCurso] = useState("");
  const [conteos, setConteos] = useState({});
  const [seleccion, setSeleccion] = useState(() => new Set());
  const [borrado, setBorrado] = useState(null); // { ids, texto, ocupado, error }
  const [resultado, setResultado] = useState("");

  const cargar = async () => {
    setCargando(true);
    await asegurarGradosBaseSiCorresponde();
    const data = await api.fetchGrados(true);
    setGrados(data);
    setCargando(false);
    // Cantidad de estudiantes activos por curso (no frena la pantalla si falla).
    Promise.all(data.map((g) => supabase.from("estudiantes").select("id", { count: "exact", head: true }).eq("grado_id", g.id).eq("activo", true).then(({ count }) => [g.id, count || 0])))
      .then((pares) => setConteos(Object.fromEntries(pares)))
      .catch(() => {});
  };
  useEffect(() => { cargar(); }, []);

  const crear = async () => {
    if (!nuevoGrado.trim()) return;
    await api.crearGrado(nuevoGrado.trim());
    setNuevoGrado("");
    cargar(); avisar();
  };

  const elegirColor = async (gradoId, color) => {
    await api.guardarColorGrado(gradoId, color);
    setEditandoColorDe(null);
    cargar(); avisar();
  };

  const toggleOculto = async (grado) => {
    await api.guardarOcultoGrado(grado.id, !grado.oculto);
    cargar(); avisar();
  };

  // Eliminar: uno (🗑 de la tarjeta), varios o todos (casillas). Pide escribir ELIMINAR y borra el curso completo en el servidor.
  const eliminar = (gradoId) => { setResultado(""); setBorrado({ ids: [gradoId], texto: "", ocupado: false, error: "" }); };
  const eliminarSeleccion = () => { if (seleccion.size) { setResultado(""); setBorrado({ ids: [...seleccion], texto: "", ocupado: false, error: "" }); } };
  const confirmarEliminar = async () => {
    if (!borrado || borrado.texto.trim().toUpperCase() !== "ELIMINAR") return;
    setBorrado((b) => ({ ...b, ocupado: true, error: "" }));
    try {
      const r = await eliminarCursosCompleto(borrado.ids);
      setResultado(`Listo: ${borrado.ids.length} curso(s) eliminado(s)${r.estudiantes ? ` con ${r.estudiantes} estudiante(s)` : ""}${r.notas ? ` y ${r.notas} nota(s)` : ""}.`);
      setSeleccion(new Set()); setBorrado(null); await cargar(); avisar();
    } catch (e) { setBorrado((b) => ({ ...b, ocupado: false, error: e.message || "No se pudo eliminar." })); }
  };
  const visibles = grados.filter((g) => String(g.id).toLowerCase().includes(busquedaCurso.trim().toLowerCase()));
  const todosMarcados = visibles.length > 0 && visibles.every((g) => seleccion.has(g.id));
  const alternarTodos = () => setSeleccion((p) => { const n = new Set(p); if (todosMarcados) visibles.forEach((g) => n.delete(g.id)); else visibles.forEach((g) => n.add(g.id)); return n; });
  const alternarUno = (id) => setSeleccion((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <div>
      <div className="flex items-start justify-between mb-4 flex-wrap gap-3">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Cursos y grupos</h2>
          <p className="text-sm" style={{ color: "#6d7b75" }}>Administra los grados y entra a sus estudiantes.</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <input value={nuevoGrado} onChange={(e) => setNuevoGrado(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") crear(); }} placeholder="Nuevo grado (ej: 1004)"
            className="text-sm rounded-lg px-3 py-2 border outline-none w-44 bg-white" style={{ borderColor: "#dce5e0" }} />
          <button onClick={crear} className="text-sm font-semibold px-4 py-2 rounded-lg text-white" style={{ background: "#17483d" }}>＋ Agregar curso</button>
          <button onClick={() => setImportarAbierto(true)} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>🗂️ Importar directorio</button>
          <button onClick={() => setPapeleraAbierta(true)} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>🗑️ Papelera</button>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <input value={busquedaCurso} onChange={(e) => setBusquedaCurso(e.target.value)} placeholder="Buscar curso…"
          className="flex-1 min-w-[200px] max-w-sm text-sm rounded-lg px-3 py-2 border outline-none bg-white" style={{ borderColor: "#dce5e0" }} />
        <span className="text-xs" style={{ color: "#6d7b75" }}>El color de cada curso se usa en el calendario y en otras pantallas. Toca el círculo para cambiarlo; los cursos atenuados están ocultos.</span>
      </div>
      {grados.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap mb-3 text-sm">
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer" style={{ color: "#1d2925" }}>
            <input type="checkbox" checked={todosMarcados} onChange={alternarTodos} className="w-4 h-4" /> Seleccionar todos ({visibles.length})
          </label>
          {seleccion.size > 0 && (
            <>
              <span className="text-xs" style={{ color: "#6d7b75" }}>{seleccion.size} seleccionado(s)</span>
              <button onClick={() => setSeleccion(new Set())} className="text-xs font-semibold px-3 py-1.5 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>Quitar selección</button>
              <button onClick={eliminarSeleccion} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#b42318" }}>🗑 Eliminar seleccionados ({seleccion.size})</button>
            </>
          )}
        </div>
      )}
      {resultado && <div className="rounded-xl p-3 mb-3 text-sm" style={{ background: "#e8f6ef", color: "#17483d", border: "1px solid #bfe3d0" }}>{resultado}</div>}
      {borrado && (
        <div className="rounded-xl p-4 mb-4" style={{ background: "#fff5f4", border: "1px solid #f3c4bf" }}>
          <div className="font-bold text-sm mb-1" style={{ color: "#b42318" }}>Eliminar {borrado.ids.length} curso(s) de forma permanente</div>
          <p className="text-xs mb-2 break-words" style={{ color: "#5b2a25" }}>
            Cursos: <b>{borrado.ids.join(", ")}</b> ({borrado.ids.reduce((t, id) => t + (conteos[id] || 0), 0)} estudiantes activos). Se borran también los estudiantes (incluidos los «quitados»), sus notas, actividades, asistencia, puntos e historial.
            <b> No se puede deshacer</b>; si tienes dudas, mejor usa «Ocultar» o haz antes una copia de seguridad. Solo el administrador puede hacerlo.
          </p>
          <div className="flex gap-2 flex-wrap items-center">
            <input value={borrado.texto} onChange={(e) => setBorrado({ ...borrado, texto: e.target.value })} placeholder="Escribe ELIMINAR" disabled={borrado.ocupado}
              className="text-sm rounded-lg px-3 py-2 border outline-none bg-white w-44" style={{ borderColor: "#f3c4bf" }} />
            <button onClick={confirmarEliminar} disabled={borrado.ocupado || borrado.texto.trim().toUpperCase() !== "ELIMINAR"}
              className="text-sm font-semibold px-4 py-2 rounded-lg text-white disabled:opacity-40" style={{ background: "#b42318" }}>{borrado.ocupado ? "Eliminando…" : "Eliminar definitivamente"}</button>
            <button onClick={() => setBorrado(null)} disabled={borrado.ocupado} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: "#e1e8e4" }}>Cancelar</button>
          </div>
          {borrado.error && <p className="text-xs mt-2 font-semibold" style={{ color: "#b42318" }}>{borrado.error}</p>}
        </div>
      )}
      {cargando ? (
        <div className="text-sm text-slate-400">Cargando…</div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((g) => {
            const color = colorGrado(g.id, grados);
            return (
              <div key={g.id} className={`relative bg-white rounded-xl p-4 ${g.oculto ? "opacity-50" : ""}`} style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <input type="checkbox" checked={seleccion.has(g.id)} onChange={() => alternarUno(g.id)} className="w-4 h-4 shrink-0" aria-label={`Seleccionar curso ${g.id}`} />
                    <span className="text-lg font-bold" style={{ color: "#1d2925" }}>{g.id}{g.oculto ? " · oculto" : ""}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "#e8f1ed", color: "#17483d" }}>{conteos[g.id] ?? "…"} estudiantes</span>
                    <button onClick={(e) => { e.stopPropagation(); setEditandoColorDe(editandoColorDe === g.id ? null : g.id); }}
                      className="w-4 h-4 rounded-full border border-white shadow" style={{ background: color }} title="Cambiar color" />
                  </span>
                </div>
                <p className="text-xs my-2" style={{ color: "#6d7b75" }}>Grado {g.id}</p>
                <div className="flex items-center justify-between pt-2.5 text-[11px]" style={{ borderTop: "1px solid #e1e8e4", color: "#6d7b75" }}>
                  <span className="flex items-center gap-1.5">
                    <button onClick={() => toggleOculto(g)} className="font-semibold px-2 py-1 rounded-lg border" style={{ borderColor: "#e1e8e4" }}>{g.oculto ? "👁️ Mostrar" : "🙈 Ocultar"}</button>
                    <button onClick={() => eliminar(g.id)} className="px-2 py-1 rounded-lg border hover:text-rose-600" style={{ borderColor: "#e1e8e4" }} title="Eliminar este curso">🗑</button>
                  </span>
                  <button onClick={() => onElegirGrado(g.id)} className="text-xs font-semibold" style={{ color: "#236858" }}>Abrir curso →</button>
                </div>
                {editandoColorDe === g.id && (
                  <div className="absolute z-20 top-10 right-3 bg-white rounded-xl shadow-lg border border-slate-200 p-2 grid grid-cols-4 gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {REINO_COLORS.map((c) => (
                      <button key={c} onClick={() => elegirColor(g.id, c)} className="w-6 h-6 rounded-full border border-slate-200" style={{ background: c }} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {grados.length === 0 && <div className="empty text-sm text-slate-400">No hay cursos todavía.</div>}
        </div>
      )}
      {importarAbierto && <ImportarDirectorioInstitucionalModal onClose={() => setImportarAbierto(false)} />}
      {papeleraAbierta && <PapeleraModal onClose={() => setPapeleraAbierta(false)} onCambio={() => { cargar(); avisar(); }} />}
    </div>
  );
}
