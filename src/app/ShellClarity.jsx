import React, { useEffect, useState } from "react";
import { LayoutDashboard, CalendarDays, CalendarCheck, GraduationCap, UserSearch, HeartHandshake, FolderOpen, BarChart3, Briefcase, Gamepad2, Settings } from "lucide-react";

const ICONOS_SECCION = { panel: LayoutDashboard, agendadoc: CalendarCheck, planificador: CalendarDays, academica: GraduationCap, seguimiento: UserSearch, convivencia: HeartHandshake, recursos: FolderOpen, reportes: BarChart3, portafolio: Briefcase, gamificacion: Gamepad2, administracion: Settings };
const CORTOS = { academica: "Gestión académica", convivencia: "Asistencia y convivencia", recursos: "Recursos y evidencias", gamificacion: "Proyectos y gamificación" };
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

// Cada sección agrupa las funciones por TAREA (subgrupos), de lo diario a lo avanzado.
// Las claves que no existan para el usuario (p. ej. las de administrador para un
// docente) se omiten solas. Ninguna función se elimina: solo cambia dónde vive.
export const SECCIONES_CLARITY = [
  { key: "panel", label: "Panel de control", icono: "▦", emoji: "🏠",
    grupos: [
      { titulo: "Hoy", claves: ["inicio", "entregasrevisar", "reflexiones"] },
      { titulo: "Comunicar", claves: ["herr_anuncios"] },
      { titulo: "Configurar", claves: ["configanio"] },
    ] },
  { key: "agendadoc", label: "Agenda docente", icono: "▤", emoji: "📅",
    grupos: [
      { titulo: "Agenda docente", claves: ["agendaportada", "agenda", "agendacalendario"] },
    ] },
  { key: "planificador", label: "Planificador pedagógico", icono: "▣", emoji: "🗺️",
    grupos: [
      { titulo: "Planeación académica", claves: ["planacademica", "planeaciones", "tablerosemanal", "planformal", "avanceclases", "asignaturas", "horario"] },
      { titulo: "Más para planear", claves: ["rubricas", "gcal", "actividadesprogramadas"] },
    ] },
  { key: "academica", label: "Gestión académica y calificaciones", icono: "✓", emoji: "📖",
    grupos: [
      { titulo: "Estudiantes por curso", claves: ["estudiantes", "corregirnombres"] },
      { titulo: "Evaluación y calificaciones", claves: ["evaluacion", "evcategorias", "calificaciones", "evresultados", "recuperaciones"] },
      { titulo: "Currículo y logros", claves: ["logrosportada", "curriculo", "valorarlogros", "boletindescriptivo"] },
      { titulo: "Evaluar", claves: ["evaluaciones", "coevaluacion", "herr_bancopreguntas", "herr_formasexamen", "herr_consignas"] },
      { titulo: "Notas desde el juego", claves: ["mundonota", "vidanota"] },
    ] },
  { key: "seguimiento", label: "Seguimiento individual", icono: "♙", emoji: "🧑‍🏫",
    grupos: [
      { titulo: "Por estudiante", claves: ["seguimiento", "ficha", "progreso"] },
      { titulo: "Alertas y apoyos", claves: ["riesgo", "inclusion", "piaraula", "bajasvida"] },
    ] },
  { key: "convivencia", label: "Asistencia y convivencia", icono: "☑", emoji: "🤝",
    grupos: [
      { titulo: "Control de asistencia", claves: ["asisportada", "asistencia", "asisresumen", "alertasasistencia", "direccioncurso"] },
      { titulo: "Convivencia", claves: ["anotaciones", "puntosconducta"] },
      { titulo: "Comunicación con acudientes", claves: ["comunicados"] },
    ] },
  { key: "recursos", label: "Banco de recursos y evidencias", icono: "▤", emoji: "📚",
    grupos: [
      { titulo: "Material pedagógico", claves: ["biblioteca", "guiasestudio", "modulosestudio"] },
      { titulo: "Evidencias", claves: ["evidencias"] },
    ] },
  { key: "reportes", label: "Informes y reportes", icono: "▥", emoji: "📊",
    grupos: [
      { titulo: "Informes y seguimiento", claves: ["informesportada", "informecoord", "compromisos", "reportes", "imprimir", "herr_informe", "herr_encuestas"] },
      { titulo: "Rankings", claves: ["herr_rankingganancias", "herr_rankdiplomas", "tablero"] },
    ] },
  { key: "portafolio", label: "Portafolio docente", icono: "▨", emoji: "🗃️",
    grupos: [
      { titulo: "Mis evidencias", claves: ["portafolio"] },
    ] },
  { key: "gamificacion", label: "Proyectos y gamificación", icono: "✦", emoji: "🎮",
    grupos: [
      { titulo: "Proyectos", claves: ["piex", "proyectosforja"] },
      { titulo: "Mundo y retos", claves: ["comarca", "detectives", "herr_gamext", "herr_obras", "herr_accionesmasivas"] },
      { titulo: "Puntos, insignias y recompensas", claves: ["herr_banco", "herr_ruletamonedas", "herr_recompensas", "herr_logros", "herr_salonhonor", "herr_diplomas"] },
      { titulo: "Avatares y colecciones", claves: ["herr_avatares", "herr_album", "albumes"] },
      { titulo: "Juegos de clase", claves: ["herr_trivia", "herr_quizvivo", "herr_revisiontrivia"] },
      { titulo: "Para el aula", claves: ["aula", "herr_grupos", "herr_sorteoorden", "herr_selectorestudiante", "herr_ruleta", "herr_dado", "herr_bingo", "herr_marcador", "herr_semaforo", "herr_cronometro", "herr_temporizador"] },
    ] },
  { key: "administracion", label: "Administración", icono: "⚙", emoji: "🛡️", soloAdmin: true,
    grupos: [
      { titulo: "Reglas del juego", claves: ["niveles", "objetos", "roles"] },
    ] },
];

// Una línea que explica para qué sirve cada función (se ve en las tarjetas y se puede buscar).
export const DESCRIPCIONES = {
  seguimiento: "Abre el observador, los compromisos y las actas de un estudiante.", portafolio: "Tus evidencias: planeaciones, actas, encuestas e informes.",
  inicio: "Resumen del día: clases, pendientes y cursos.", entregasrevisar: "Todo lo que los estudiantes entregaron y falta revisar.",
  reflexiones: "Reflexiones del Códice escritas por los estudiantes.", herr_anuncios: "Publica avisos que ven los estudiantes.", configanio: "Periodos con fechas y pesos, y reglas de asistencia (límite de fallas).",
  direccioncurso: "Datos y notas de tu dirección de curso.", asistencia: "Registra quién asistió a cada clase.", alertasasistencia: "Estudiantes que superan o se acercan al límite de fallas.",
  herr_grupos: "Arma grupos de trabajo al azar o a tu gusto.", herr_sorteoorden: "Sortea el orden de turnos o las parejas.",
  herr_selectorestudiante: "Elige un estudiante al azar para participar.", herr_ruleta: "Ruleta de nombres o premios para la clase.",
  herr_dado: "Lanza un dado en pantalla.", herr_bingo: "Bingo para repasar contenidos.", herr_marcador: "Marcador de puntos por equipos.",
  herr_semaforo: "Semáforo de ruido o de comportamiento.", herr_cronometro: "Mide el tiempo hacia adelante.", herr_temporizador: "Cuenta regresiva para actividades.",
  estudiantes: "Lista de cada curso, fichas, códigos y fotos.", corregirnombres: "Corrige nombres mal escritos en bloque.",
  riesgo: "Estudiantes que necesitan atención pronto.", anotaciones: "Anotaciones de convivencia y seguimiento.", bajasvida: "Quién perdió vida en el juego y por qué.",
  inclusion: "Estudiantes con PIAR/DUA y sus ajustes.",
  calificaciones: "Planillas de notas por curso, materia y periodo.", recuperaciones: "Nivelaciones y planes de recuperación.", imprimir: "Imprime planillas e informes.",
  evaluaciones: "Crea evaluaciones y revisa las entregas.", proyectosforja: "Proyectos y trabajos grandes (La Forja).", piex: "Proyectos con fases, equipos y valoración por criterios.", coevaluacion: "Auto y coevaluación de los estudiantes.",
  herr_bancopreguntas: "Tus preguntas guardadas para reutilizar.", herr_formasexamen: "Genera formas A/B/C/D de un examen.", herr_consignas: "Consignas de escritura del Códice.",
  herr_trivia: "Juego Preguntados para repasar.", herr_quizvivo: "Quiz en vivo con respuestas en tiempo real.", herr_revisiontrivia: "Revisa respuestas sospechosas de Preguntados.",
  progreso: "Promedio del grupo, tendencia de cada alumno, su gráfica y un resumen para la junta (desde tus notas o un CSV).",
  aula: "Para proyectar: sorteo con ruleta, equipos, temporizador, puntos por mesa, concurso, rúbricas, exámenes y mensajes a familias.",
  mundonota: "Convierte el avance en el Mundo en una nota.", vidanota: "Convierte la vida del juego en nota de comportamiento.",
  ficha: "Datos, notas por período, asistencia, observador y compromisos de un estudiante, listos para imprimir.",
  comunicados: "Redacta con plantillas y abre WhatsApp o el correo con un clic; guarda el historial.",
  informesportada: "Portada: para qué sirve el módulo y su ruta de trabajo.", informecoord: "Informe por período, asignatura y grupo con estudiantes en riesgo, en PDF y Excel.", compromisos: "Compromisos firmados con acudientes y fechas de seguimiento.",
  agendaportada: "Portada: para qué sirve la agenda y tus próximos eventos.", agenda: "Reuniones, entregas, cierres de notas, tareas y recordatorios con alertas.", agendacalendario: "Tu mes en un calendario; agrega pendientes con un clic.",
  asisportada: "Portada del módulo: para qué sirve, qué registras y la ruta de trabajo de la asistencia.", asisresumen: "% de asistencia, fallas por asignatura, asistentes por clase y alerta de límite, con PDF y Excel.",
  logrosportada: "Portada: para qué sirve el módulo de currículo, logros y boletín descriptivo, y su ruta de trabajo.", curriculo: "Estándares, DBA, competencias e indicadores por asignatura, grado y período; manual, desde Excel o desde tu planeación.",
  valorarlogros: "Marca si cada estudiante logró, está en proceso o requiere refuerzo en cada indicador del período.", boletindescriptivo: "Nota, logros y tus observaciones en un texto editable; PDF por estudiante o por curso.",
  piaraula: "Ajustes razonables del PIAR que aplicas en tu asignatura y su seguimiento por período.",
  evaluacion: "Portada del módulo: para qué sirve, qué registras y la ruta de trabajo de las notas.", evcategorias: "Categorías (Saber, Hacer, Ser…), su % por asignatura, escala y nota para aprobar.", evresultados: "Promedio por categoría, definitiva, desempeño y estado, con PDF y Excel.",
  planacademica: "Portada del módulo: para qué sirve, qué registras y la ruta de trabajo.", planformal: "Plan de clase formal para imprimir o guardar en PDF.", asignaturas: "Tus asignaturas con unidades, clases planeadas y dictadas.",
  planeaciones: "Unidades de cada período con sus clases, estándares y DBA.", tablerosemanal: "Tu semana de clases en un tablero.", avanceclases: "Clases planeadas frente a clases dictadas, por asignatura y curso.", rubricas: "Rúbricas para evaluar con criterios.",
  guiasestudio: "Guías de estudio para los estudiantes.", modulosestudio: "Módulos de estudio paso a paso.", biblioteca: "Archivos y recursos para compartir.", evidencias: "Fotos, documentos y enlaces de tu trabajo por curso, materia y periodo.",
  horario: "Horario semanal, fin del año escolar y clases sin registrar.", gcal: "Sincroniza con Google Calendar.", actividadesprogramadas: "Actividades que se activan solas en una fecha.",
  reportes: "Exporta notas y accesos a Excel.", herr_informe: "Informe del impacto de CÓDICE en tu clase.", herr_encuestas: "Encuesta de satisfacción de los estudiantes.",
  herr_rankingganancias: "Quién ganó más XP y oro.", herr_rankdiplomas: "Ranking que alimenta los diplomas.", tablero: "Tablero mundial entre cursos.",
  comarca: "Comarca de Oakhaven: roles y progreso del grupo.", detectives: "Casos de Detectives del Códice.", puntosconducta: "Puntos positivos y negativos por conducta.",
  herr_accionesmasivas: "Da o quita XP/oro a muchos a la vez.", herr_gamext: "Desafíos, misiones y cosméticos.", herr_obras: "Gran Obra que construye todo el curso.",
  herr_banco: "Banco de monedas y premios canjeables.", herr_ruletamonedas: "Ruleta que reparte monedas.", herr_recompensas: "Recompensas que piden los estudiantes.",
  herr_logros: "Logros que se desbloquean.", herr_salonhonor: "Salón de Honor del curso.", herr_diplomas: "Diplomas para los estudiantes.", herr_album: "Álbum de cromos de la clase.",
  albumes: "Álbumes de colección del curso.", herr_avatares: "Sala de avatares y personajes.", niveles: "Define los niveles de XP.", objetos: "Catálogo de objetos del juego.", roles: "Roles de clase de la Comarca.",
};

// Arma las secciones con los ítems reales (etiqueta e ícono de siempre), con sus subgrupos.
// Cualquier clave del menú que no esté en ninguna sección cae en "Panel principal",
// así nunca se pierde una función.
export function construirSecciones(grupos) {
  const todos = grupos.flatMap((g) => g.items);
  const porClave = Object.fromEntries(todos.map((it) => [it.key, it]));
  const usadas = new Set(SECCIONES_CLARITY.flatMap((s) => s.grupos.flatMap((g) => g.claves)));
  return SECCIONES_CLARITY.map((s) => {
    const subgrupos = s.grupos.map((g) => ({ titulo: g.titulo, items: g.claves.map((k) => porClave[k]).filter(Boolean).map((it) => ({ ...it, desc: DESCRIPCIONES[it.key] || "" })) })).filter((g) => g.items.length > 0);
    if (s.key === "panel") {
      const huerfanas = todos.filter((it) => !usadas.has(it.key));
      if (huerfanas.length) subgrupos.push({ titulo: "Otras", items: huerfanas });
    }
    return { ...s, subgrupos, items: subgrupos.flatMap((g) => g.items) };
  }).filter((s) => s.items.length > 0);
}

export function seccionDeClave(secciones, clave) {
  return secciones.find((s) => s.items.some((it) => it.key === clave)) || null;
}

export function SidebarClarity({ secciones, seccionActiva, onSeccion, institucion, nombreDocente, esAdmin, esAdminEfectivo,
  previsualizandoDocente, onCambiarPrevisualizacion, onAdmin, onConfiguracion, onSalir, menuAbierto, onCerrarMenu }) {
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
              {(() => { const I = ICONOS_SECCION[s.key]; return I ? <I size={18} className="shrink-0" /> : <span className="w-5 text-center">{s.icono}</span>; })()}
              <span className="font-semibold truncate" title={s.label}>{CORTOS[s.key] || s.label}</span>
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
          <button onClick={onConfiguracion} title="Configuración">⚙️</button>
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
          <button onClick={onInicio} className="hover:underline">Espacio docente</button> / <strong style={{ color: COLOR_CLARITY.tinta }}>{ruta === "Inicio" ? "Panel de control" : ruta}</strong>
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

// Navegación de la sección actual en dos niveles, sin desplazamiento lateral:
// 1) los grupos de la sección (pestañas) y 2) las funciones del grupo elegido (botones que se acomodan en filas).
export function PestanasSeccion({ seccion, activo, onIrA }) {
  const grupoDelActivo = seccion?.subgrupos.find((g) => g.items.some((it) => it.key === activo))?.titulo;
  const [verGrupo, setVerGrupo] = useState(grupoDelActivo);
  useEffect(() => { if (grupoDelActivo) setVerGrupo(grupoDelActivo); }, [grupoDelActivo, activo]);
  if (!seccion || seccion.items.length < 2) return null;
  const grupo = seccion.subgrupos.find((g) => g.titulo === verGrupo) || seccion.subgrupos[0];
  return (
    <div className="mb-4 rounded-2xl bg-white px-3 pt-2 pb-3" style={{ border: `1px solid ${COLOR_CLARITY.linea}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
      {seccion.subgrupos.length > 1 && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 mb-2" style={{ borderBottom: `1px solid ${COLOR_CLARITY.linea}` }}>
          {seccion.subgrupos.map((g) => {
            const on = g.titulo === grupo.titulo;
            return (
              <button key={g.titulo} onClick={() => setVerGrupo(g.titulo)} className="text-[13px] font-semibold py-2 -mb-px"
                style={{ color: on ? COLOR_CLARITY.verde : COLOR_CLARITY.tenue, borderBottom: `2px solid ${on ? COLOR_CLARITY.verde : "transparent"}` }}>
                {g.titulo}<span className="ml-1.5 text-[10px] font-normal opacity-60">{g.items.length}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {grupo.items.map((it) => {
          const on = it.key === activo;
          return (
            <button key={it.key} onClick={() => onIrA(it.key)} title={it.desc || undefined}
              className="text-[13px] px-3.5 py-2 rounded-lg border transition flex items-center gap-1.5"
              style={on ? { background: COLOR_CLARITY.verde, color: "#fff", borderColor: COLOR_CLARITY.verde } : { background: "#fff", color: COLOR_CLARITY.tinta, borderColor: COLOR_CLARITY.linea }}>
              <span>{it.icono}</span><span>{it.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Página de una sección: funciones agrupadas por tarea, con una línea que explica cada una.
export function PantallaSeccionClarity({ seccion, onIrA, onVolver, favoritos = [], onAlternarFavorito }) {
  const [filtro, setFiltro] = useState("");
  const norm = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const q = norm(filtro.trim());
  const subgrupos = seccion.subgrupos
    .map((g) => ({ ...g, items: g.items.filter((it) => !q || norm(it.label).includes(q) || norm(it.desc).includes(q)) }))
    .filter((g) => g.items.length > 0);
  const favs = seccion.items.filter((it) => favoritos.includes(it.key));
  const Tarjeta = ({ it }) => {
    const fav = favoritos.includes(it.key);
    return (
      <div className="relative bg-white rounded-xl p-4 hover:shadow-md transition" style={{ border: `1px solid ${COLOR_CLARITY.linea}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
        <button onClick={() => onIrA(it.key)} className="w-full flex items-start gap-3 text-left">
          <span className="w-10 h-10 rounded-xl grid place-items-center text-xl shrink-0" style={{ background: COLOR_CLARITY.menta }}>{it.icono}</span>
          <span className="min-w-0 pr-6">
            <span className="block font-bold text-[15px] leading-tight" style={{ color: COLOR_CLARITY.tinta }}>{it.label}</span>
            {it.desc && <span className="block text-xs mt-1 leading-snug" style={{ color: COLOR_CLARITY.tenue }}>{it.desc}</span>}
          </span>
        </button>
        {onAlternarFavorito && (
          <button onClick={() => onAlternarFavorito(it.key)} title={fav ? "Quitar de favoritos" : "Agregar a favoritos"}
            className="absolute top-3 right-3 text-base" style={{ color: fav ? "#f59e0b" : "#cbd5d0" }}>{fav ? "★" : "☆"}</button>
        )}
      </div>
    );
  };
  return (
    <div className="max-w-[1450px] mx-auto">
      <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
        <div>
          <h1 className="text-[25px] font-bold tracking-tight" style={{ color: COLOR_CLARITY.tinta }}>{seccion.label}</h1>
          <p className="text-sm" style={{ color: COLOR_CLARITY.tenue }}>{seccion.items.length} {seccion.items.length === 1 ? "función" : "funciones"} en {seccion.subgrupos.length} {seccion.subgrupos.length === 1 ? "grupo" : "grupos"}.</p>
        </div>
        <button onClick={onVolver} className="text-sm font-semibold px-3 py-2 rounded-lg border bg-white" style={{ borderColor: COLOR_CLARITY.linea }}>← Panel principal</button>
      </div>
      <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder={`Buscar en ${seccion.label}…`}
        className="w-full max-w-sm text-sm rounded-lg px-3 py-2 border outline-none bg-white mb-5" style={{ borderColor: "#dce5e0" }} />
      {!q && favs.length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "#b45309" }}>⭐ Mis favoritos</h2>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">{favs.map((it) => <Tarjeta key={it.key} it={it} />)}</div>
        </div>
      )}
      {subgrupos.length === 0 && <p className="text-sm" style={{ color: COLOR_CLARITY.tenue }}>Ninguna función coincide con esa búsqueda.</p>}
      {subgrupos.map((g) => (
        <div key={g.titulo} className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: COLOR_CLARITY.tenue }}>{g.titulo}</h2>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">{g.items.map((it) => <Tarjeta key={it.key} it={it} />)}</div>
        </div>
      ))}
    </div>
  );
}

export function useNombreDocente() {
  const [nombre, setNombre] = useState("");
  useEffect(() => { api.fetchMiPerfil().then((p) => setNombre(p?.nombre || "")); }, []);
  return nombre;
}
