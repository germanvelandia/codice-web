import React, { useEffect, useState } from "react";
import * as api from "../lib/api";
import { BuscadorEstudiantesGlobal } from "./MenuDocente";

// ─────────────────────────────────────────────────────────────────────────────
// Carcasa del panel docente (estilo "Clarity Docente"): menú lateral verde,
// barra superior con ruta, 7 secciones y pestañas internas. NO cambia ninguna
// pantalla ni dato: solo agrupa las claves del menú de siempre.
// ─────────────────────────────────────────────────────────────────────────────

export const COLOR_CLARITY = {
  verde: "#17483d", verde2: "#236858", menta: "#e8f1ed", fondo: "#f5f7f6", tinta: "#1d2925",
  tenue: "#6d7b75", linea: "#e1e8e4", lateral: "#143d34", lateralActivo: "#28594e",
};

// Cada sección reúne claves del menú. Las claves que no existan para el usuario
// (p. ej. las de administrador para un docente) se omiten solas.
export const SECCIONES_CLARITY = [
  { key: "panel", label: "Panel principal", icono: "▦", emoji: "🏠",
    claves: ["inicio", "entregasrevisar", "reflexiones", "herr_anuncios"] },
  { key: "cursos", label: "Cursos", icono: "▤", emoji: "🏫",
    claves: ["direccioncurso", "asistencia", "roles", "herr_grupos", "herr_sorteoorden", "herr_selectorestudiante",
      "herr_ruleta", "herr_dado", "herr_cronometro", "herr_temporizador", "herr_semaforo", "herr_marcador", "herr_bingo"] },
  { key: "estudiantes", label: "Estudiantes", icono: "♙", emoji: "🧑‍🎓",
    claves: ["estudiantes", "riesgo", "anotaciones", "inclusion", "bajasvida", "corregirnombres"] },
  { key: "calificaciones", label: "Calificaciones", icono: "✓", emoji: "📖",
    claves: ["calificaciones", "evaluaciones", "recuperaciones", "coevaluacion", "proyectosforja", "imprimir", "mundonota", "vidanota",
      "herr_bancopreguntas", "herr_formasexamen", "herr_consignas", "herr_trivia", "herr_revisiontrivia", "herr_quizvivo"] },
  { key: "planificacion", label: "Planificación", icono: "▣", emoji: "🗺️",
    claves: ["planeaciones", "tablerosemanal", "horario", "gcal", "actividadesprogramadas", "rubricas", "guiasestudio", "modulosestudio", "biblioteca"] },
  { key: "reportes", label: "Reportes y datos", icono: "▥", emoji: "📊",
    claves: ["reportes", "herr_informe", "herr_encuestas", "herr_rankingganancias", "herr_rankdiplomas"] },
  { key: "gamificacion", label: "Gamificación", icono: "✦", emoji: "🎮",
    claves: ["comarca", "tablero", "puntosconducta", "detectives", "herr_accionesmasivas", "herr_recompensas", "herr_obras", "herr_gamext",
      "niveles", "objetos", "herr_logros", "herr_salonhonor", "herr_diplomas", "herr_album", "albumes", "herr_avatares", "herr_banco", "herr_ruletamonedas"] },
];

// Arma las secciones con los ítems reales (etiqueta e ícono de siempre).
// Cualquier clave del menú que no esté en ninguna sección cae en "Panel principal",
// así nunca se pierde una función.
export function construirSecciones(grupos) {
  const todos = grupos.flatMap((g) => g.items);
  const porClave = Object.fromEntries(todos.map((it) => [it.key, it]));
  const usadas = new Set(SECCIONES_CLARITY.flatMap((s) => s.claves));
  return SECCIONES_CLARITY.map((s) => {
    let items = s.claves.map((k) => porClave[k]).filter(Boolean);
    if (s.key === "panel") items = [...items, ...todos.filter((it) => !usadas.has(it.key))];
    return { ...s, items };
  }).filter((s) => s.items.length > 0);
}

export function seccionDeClave(secciones, clave) {
  return secciones.find((s) => s.items.some((it) => it.key === clave)) || null;
}

export function SidebarClarity({ secciones, seccionActiva, onSeccion, institucion, nombreDocente, esAdmin, esAdminEfectivo,
  previsualizandoDocente, onCambiarPrevisualizacion, onAdmin, onInstitucion, onSalir, menuAbierto, onCerrarMenu }) {
  const nombreInst = institucion?.nombre && institucion.nombre !== "Institución Educativa" ? institucion.nombre : "CÓDICE";
  const logo = institucion?.logo_url || institucion?.imagen_menu_url;
  const contenido = (
    <div className="h-full flex flex-col text-white" style={{ background: COLOR_CLARITY.lateral }}>
      <div className="flex items-center gap-3 px-4 pt-6 pb-5">
        {logo ? <img src={logo} alt="Escudo" className="w-10 h-10 object-contain shrink-0" />
          : <div className="w-10 h-10 rounded-xl grid place-items-center font-black text-lg shrink-0" style={{ background: "#dcece4", color: COLOR_CLARITY.verde }}>C</div>}
        <div className="min-w-0">
          <strong className="block text-[15px] leading-tight tracking-wide truncate">{nombreInst}</strong>
          <small className="block text-[10px] tracking-[0.12em]" style={{ color: "#b9d0c7" }}>SISTEMA DE GESTIÓN EDUCATIVA</small>
        </div>
      </div>
      <div className="px-4 mb-1 text-[10px] uppercase tracking-[0.14em]" style={{ color: "#9db9ae" }}>Espacio de trabajo</div>
      <nav className="px-3 grid gap-1 content-start flex-1 overflow-y-auto">
        {secciones.map((s) => {
          const activa = s.key === seccionActiva;
          return (
            <button key={s.key} onClick={() => { onSeccion(s); onCerrarMenu?.(); }}
              className="w-full text-left px-3 py-2.5 rounded-lg flex items-center gap-3 text-sm transition"
              style={{ background: activa ? COLOR_CLARITY.lateralActivo : "transparent", color: activa ? "#fff" : "#d6e4de" }}
              onMouseEnter={(e) => { if (!activa) e.currentTarget.style.background = COLOR_CLARITY.lateralActivo; }}
              onMouseLeave={(e) => { if (!activa) e.currentTarget.style.background = "transparent"; }}>
              <span className="w-5 text-center text-base">{s.icono}</span>
              <span className="font-semibold">{s.label}</span>
              <span className="ml-auto text-[10px] opacity-60">{s.items.length}</span>
            </button>
          );
        })}
      </nav>
      <div className="p-3 mt-2" style={{ borderTop: "1px solid #315b51" }}>
        {esAdmin && (
          <button onClick={() => onCambiarPrevisualizacion((v) => !v)}
            className="w-full text-[10px] font-bold px-2.5 py-1.5 rounded-full border mb-2"
            style={previsualizandoDocente ? { background: "#fbbf24", color: "#1e293b", borderColor: "#fbbf24" } : { borderColor: "#4c7a6d", color: "#cfe3da" }}
            title="Como administrador, puedes ver la app tal como la ve un docente regular.">
            {previsualizandoDocente ? "👤 Viendo como docente" : "🔍 Ver como docente"}
          </button>
        )}
        <div className="text-[11px] truncate" style={{ color: "#b9d0c7" }}>{nombreDocente || (esAdminEfectivo ? "Administrador" : "Docente")}</div>
        <div className="flex items-center gap-4 mt-1.5 text-base">
          <button onClick={onAdmin} title={esAdminEfectivo ? "Docentes y mi cuenta" : "Mi cuenta"}>👤</button>
          {esAdminEfectivo && <button onClick={onInstitucion} title="Institución">⚙️</button>}
          <button onClick={onSalir} title="Cerrar sesión">🚪</button>
        </div>
      </div>
    </div>
  );
  return (
    <>
      <aside className="hidden lg:block fixed left-0 top-0 bottom-0 w-[248px] z-30">{contenido}</aside>
      {menuAbierto && (
        <>
          <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => onCerrarMenu?.()} />
          <div className="fixed left-0 top-0 bottom-0 z-50 w-[260px] shadow-xl lg:hidden">{contenido}</div>
        </>
      )}
    </>
  );
}

export function BarraSuperiorClarity({ ruta, institucion, nombreDocente, onMenu, onInicio, onBuscarEstudiante }) {
  const iniciales = (nombreDocente || "D").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 md:px-8"
      style={{ height: 64, background: "#fff", borderBottom: `1px solid ${COLOR_CLARITY.linea}` }}>
      <div className="flex items-center gap-3 min-w-0">
        <button onClick={onMenu} className="lg:hidden text-xl" title="Menú">☰</button>
        <div className="text-xs truncate" style={{ color: COLOR_CLARITY.tenue }}>
          <button onClick={onInicio} className="hover:underline">Espacio docente</button> / <strong style={{ color: COLOR_CLARITY.tinta }}>{ruta}</strong>
        </div>
      </div>
      <div className="flex items-center gap-3 min-w-0">
        <div className="hidden sm:block w-56"><BuscadorEstudiantesGlobal onSeleccionar={onBuscarEstudiante} /></div>
        <span className="hidden md:inline text-[11px] truncate max-w-[220px]" style={{ color: COLOR_CLARITY.tenue }}>
          {institucion?.nombre && institucion.nombre !== "Institución Educativa" ? institucion.nombre : ""}
        </span>
        <div className="w-9 h-9 rounded-full grid place-items-center font-bold text-sm shrink-0" style={{ background: COLOR_CLARITY.menta, color: COLOR_CLARITY.verde }}>{iniciales}</div>
      </div>
    </header>
  );
}

// Pestañas con las funciones de la sección actual (como las de Clarity).
export function PestanasSeccion({ seccion, activo, onIrA }) {
  if (!seccion || seccion.items.length < 2) return null;
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-2 mb-3" style={{ scrollbarWidth: "thin" }}>
      {seccion.items.map((it) => {
        const on = it.key === activo;
        return (
          <button key={it.key} onClick={() => onIrA(it.key)}
            className="shrink-0 whitespace-nowrap text-[12px] px-3 py-1.5 rounded-lg border transition"
            style={on ? { background: COLOR_CLARITY.verde, color: "#fff", borderColor: COLOR_CLARITY.verde } : { background: "#fff", color: COLOR_CLARITY.tinta, borderColor: COLOR_CLARITY.linea }}>
            <span className="mr-1">{it.icono}</span>{it.label}
          </button>
        );
      })}
    </div>
  );
}

// Página de una sección: tarjetas de sus funciones (como «Cursos» en Clarity).
export function PantallaSeccionClarity({ seccion, onIrA, onVolver, favoritos = [], onAlternarFavorito }) {
  return (
    <div className="max-w-[1450px] mx-auto">
      <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight" style={{ color: COLOR_CLARITY.tinta }}>{seccion.label}</h1>
          <p className="text-sm" style={{ color: COLOR_CLARITY.tenue }}>{seccion.items.length} {seccion.items.length === 1 ? "función" : "funciones"} en esta sección.</p>
        </div>
        <button onClick={onVolver} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: COLOR_CLARITY.linea }}>← Panel principal</button>
      </div>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        {seccion.items.map((it) => {
          const fav = favoritos.includes(it.key);
          return (
            <div key={it.key} className="relative bg-white rounded-xl p-4 hover:shadow-md transition" style={{ border: `1px solid ${COLOR_CLARITY.linea}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
              <button onClick={() => onIrA(it.key)} className="w-full flex items-center gap-3 text-left">
                <span className="w-10 h-10 rounded-xl grid place-items-center text-xl shrink-0" style={{ background: COLOR_CLARITY.menta }}>{it.icono}</span>
                <span className="font-bold text-[15px] leading-tight pr-6" style={{ color: COLOR_CLARITY.tinta }}>{it.label}</span>
              </button>
              <div className="flex justify-between items-center mt-3 pt-2 text-[11px]" style={{ borderTop: `1px solid ${COLOR_CLARITY.linea}`, color: COLOR_CLARITY.tenue }}>
                <span>{seccion.label}</span><button onClick={() => onIrA(it.key)} className="font-semibold" style={{ color: COLOR_CLARITY.verde2 }}>Abrir →</button>
              </div>
              {onAlternarFavorito && (
                <button onClick={() => onAlternarFavorito(it.key)} title={fav ? "Quitar de favoritos" : "Agregar a favoritos"}
                  className="absolute top-3 right-3 text-base" style={{ color: fav ? "#f59e0b" : "#cbd5d0" }}>{fav ? "★" : "☆"}</button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function useNombreDocente() {
  const [nombre, setNombre] = useState("");
  useEffect(() => { api.fetchMiPerfil().then((p) => setNombre(p?.nombre || "")); }, []);
  return nombre;
}
