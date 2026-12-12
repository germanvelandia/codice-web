import * as api from "../lib/api";
import { asegurarGradosBaseSiCorresponde } from "../lib/cursosApi";
import { fijarUsuarioPersistencia, useEstadoPersistente } from "../lib/api";
import React, { useEffect, useState } from "react";
import { SidebarClarity, BarraSuperiorClarity, PestanasSeccion, PantallaSeccionClarity, construirSecciones, seccionDeClave, useNombreDocente, COLOR_CLARITY } from "./ShellClarity";
import { supabase } from "../lib/supabaseClient";
import { InstitucionModal } from "../screens/Institucion";
import { VistaAdministracion } from "../screens/Administracion";
import { VistaInicio, VistaReflexiones } from "../screens/Inicio";
import { VistaSeguimientoIndividual } from "../screens/SeguimientoIndividual";
import { VistaFichaEstudiante } from "../screens/FichaEstudiante";
import { VistaPortafolioDocente } from "../screens/PortafolioDocente";
import { VistaEstudiantesRiesgo } from "../screens/EstudiantesRiesgo";
import { VistaAlbumesDocente } from "../screens/AlbumesDocente";
import { VistaEntregasPorRevisar } from "../screens/EntregasPorRevisar";
import { VistaEstudiantes, VistaGrados, VistaReinos } from "../screens/Estudiantes";
import { VistaAsistencia } from "../screens/Asistencia";
import { BingoTool, CronometroTool, DadoTool, FormasExamenTool, GeneradorGruposTool, MarcadorPuntosTool, SelectorEstudianteTool, SemaforoTool, SorteoOrdenTool, VistaRuleta, VistaRuletaMonedas, VistaTemporizador } from "../screens/Herramientas";
import { VistaAccionesMasivas } from "../screens/AccionesMasivas";
import { VistaBanco } from "../screens/Banco";
import { VistaAlbum } from "../screens/Album";
import { VistaAnuncios } from "../screens/Anuncios";
import { VistaLogros } from "../screens/Logros";
import { VistaSalonHonor } from "../screens/SalonHonor";
import { VistaDiplomas } from "../screens/Diplomas";
import { SalaAvatares } from "../screens/SalaAvatares";
import { VistaRankingDiplomas } from "../screens/RankingDiplomas";
import { VistaGamificacionExtra } from "../screens/GamificacionExtra";
import { VistaConsignasCodice } from "../screens/ConsignasCodice";
import { VistaTriviaAdmin } from "../screens/TriviaAdmin";
import { VistaQuizVivoDocente } from "../screens/QuizVivo";
import { VistaRankingGanancias } from "../screens/RankingGanancias";
import { VistaRevisionTrivia } from "../screens/RevisionTrivia";
import { VistaRecompensasDocente } from "../screens/RecompensasDocente";
import { VistaObraDocente } from "../screens/ObraDocente";
import { VistaEncuestasDocente, VistaInformeImpacto } from "../screens/EncuestaInforme";
import { VistaBancoPreguntas } from "../screens/BancoPreguntas";
import { VistaRoles } from "../screens/Roles";
import { VistaCalificaciones } from "../screens/Calificaciones";
import { VistaCoevaluacion } from "../screens/Coevaluacion";
import { VistaRecuperaciones } from "../screens/Recuperaciones";
import { VistaGoogleCalendar } from "../screens/GoogleCalendar";
import { VistaVidaNota } from "../screens/VidaNota";
import { VistaImpresion } from "../screens/ImpresionPlanillas";
import { VistaMundoNota } from "../screens/MundoNota";
import { VistaAula } from "../screens/AulaDocente";
import { VistaProgresoAlumnos } from "../screens/ProgresoAlumnos";
import { VistaDetectives } from "../screens/DetectivesDocente";
import { VistaTableroMundial } from "../screens/TableroMundial";
import { VistaPuntosConducta } from "../screens/PuntosConducta";
import { VistaReportes } from "../screens/Reportes";
import { VistaHorario } from "../screens/Horario";
import { VistaPlanPeriodos } from "../screens/PlanPeriodos";
import { VistaPlanClases } from "../screens/PlanClases";
import { VistaRegistroClases } from "../screens/RegistroClases";
import { VistaRubricas } from "../screens/Rubricas";
import { VistaBiblioteca } from "../screens/Biblioteca";
import { VistaProyectosPiex } from "../screens/ProyectosPiex";
import { VistaAlertasAsistencia } from "../screens/AlertasAsistencia";
import { VistaPlaneacionAcademica } from "../screens/PlaneacionAcademica";
import { VistaComunicados } from "../screens/Comunicados";
import { VistaInformesPortada } from "../screens/InformesPortada";
import { VistaInformeCoordinacion } from "../screens/InformeCoordinacion";
import { VistaCompromisos } from "../screens/Compromisos";
import { VistaAgendaPortada } from "../screens/AgendaPortada";
import { VistaAgenda } from "../screens/AgendaDocente";
import { VistaAgendaCalendario } from "../screens/AgendaCalendario";
import { VistaAsistenciaPortada } from "../screens/AsistenciaPortada";
import { VistaAsistenciaResumen } from "../screens/AsistenciaResumen";
import { VistaEvaluacionPortada } from "../screens/EvaluacionPortada";
import { VistaEvaluacionCategorias } from "../screens/EvaluacionCategorias";
import { VistaEvaluacionResultados } from "../screens/EvaluacionResultados";
import { VistaLogrosPortada } from "../screens/LogrosPortada";
import { VistaCurriculo } from "../screens/CurriculoIndicadores";
import { VistaValorarLogros } from "../screens/ValorarLogros";
import { VistaBoletinDescriptivo } from "../screens/BoletinDescriptivo";
import { VistaPiarAula } from "../screens/PiarAula";
import { VistaPlanFormal } from "../screens/PlanFormal";
import { VistaAsignaturas } from "../screens/Asignaturas";
import { VistaConfiguracionAnio } from "../screens/ConfiguracionAnio";
import { VistaBancoEvidencias } from "../screens/BancoEvidencias";
import { VistaComarcaOakhaven } from "../screens/ComarcaOakhaven";
import { VistaAnotaciones } from "../screens/Anotaciones";
import { VistaInclusionGeneral } from "../screens/InclusionGeneral";
import { VistaBajasVida } from "../screens/BajasVida";
import { VistaCorregirNombres } from "../screens/CorregirNombres";
import { VistaNiveles } from "../screens/Niveles";
import { VistaObjetos } from "../screens/Objetos";
import { VistaDireccionCurso } from "../screens/DireccionCurso";
import { VistaGuiasEstudio } from "../screens/GuiasEstudio";
import { ModulosAdmin } from "../components/ModulosAdmin";
import { VistaActividadesProgramadas } from "../screens/ActividadesProgramadas";
import { VistaEvaluaciones } from "../screens/Evaluaciones";
import { VistaProyectosForja } from "../screens/TareasCalificables";
import { CLAVES_SOLO_ADMIN, MENU_PANEL, MENU_PANEL_GRUPOS, TarjetasMenuInicio } from "./MenuDocente";
import { MarcoSeccion, NOMBRES_HERRAMIENTAS, NavSeccionContext } from "./comunes";

export function Panel({ session }) {
  // Lo que se recuerda al "Actualizar" es propio de cada docente.
  fijarUsuarioPersistencia(session.user.id);
  const [tab, setTab] = useEstadoPersistente("panel_seccion", "inicio");
  const [menuFijo, setMenuFijo] = useEstadoPersistente("panel_menu_fijo", true);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [esAdmin, setEsAdmin] = useState(null); // null = todavía no se sabe
  const [previsualizandoDocente, setPrevisualizandoDocente] = useState(false);
  const esAdminEfectivo = esAdmin && !previsualizandoDocente;
  useEffect(() => { api.fetchMiPerfil().then((p) => setEsAdmin(!!p?.es_admin)); }, []);
  const [subTabHerramientas, setSubTabHerramientas] = useEstadoPersistente("panel_herramienta", "ruleta");
  const [grado, setGrado] = useEstadoPersistente("panel_estudiantes_curso", null);
  const [gradoActivo, setGradoActivo] = useEstadoPersistente("panel_curso_activo", null);
  const [periodoActivo, setPeriodoActivo] = useEstadoPersistente("panel_periodo_activo", "1");
  const [materias, setMaterias] = useState([]);
  const [materiaActiva, setMateriaActiva] = useEstadoPersistente("panel_materia_activa", null);
  const [reino, setReino] = useEstadoPersistente("panel_estudiantes_reino", null);
  const [modoLista, setModoLista] = useEstadoPersistente("panel_estudiantes_lista", false);
  const [grados, setGrados] = useState([]);
  const [gradosCargados, setGradosCargados] = useState(false);
  const [institucionAbierta, setInstitucionAbierta] = useState(false);
  const [mostrarCatalogo, setMostrarCatalogo] = useEstadoPersistente("panel_inicio_catalogo", false);
  const [institucion, setInstitucion] = useState(null);
  const [destinoBusqueda, setDestinoBusqueda] = useState(null);

  const irACalificacionesDesdeBusqueda = (estudiante) => {
    setTab("calificaciones");
    setDestinoBusqueda({ estudianteId: estudiante.id, gradoId: estudiante.grado_id, ts: Date.now() });
  };

  const cargarInstitucion = () => api.fetchInstitucion().then(setInstitucion);

  // Vuelve a leer los cursos (tras crear, ocultar o eliminar en «Cursos y grupos») para que los selectores de grado queden al día.
  const recargarGrados = () => api.fetchGrados().then((data) => {
    setGrados(data); setGradosCargados(true);
    setGradoActivo((prev) => (prev && data.some((g) => g.id === prev) ? prev : data[0]?.id || null));
  }).catch(() => {});

  useEffect(() => {
    api.asegurarProfesor().then(() => asegurarGradosBaseSiCorresponde()).then(() => api.fetchGrados()).then((data) => {
      setGrados(data); setGradosCargados(true);
      setGradoActivo((prev) => (prev && data.some((g) => g.id === prev) ? prev : data[0]?.id || null));
    });
    api.fetchMaterias().then((data) => {
      setMaterias(data);
      setMateriaActiva((prev) => (prev && data.some((m) => m.id === prev) ? prev : data[0]?.id || null));
    });
    cargarInstitucion();
  }, []);

  const irA = (key) => {
    if (CLAVES_SOLO_ADMIN.includes(key) && !esAdminEfectivo) return;
    if (key.startsWith("estudiantes:")) {
      setTab("estudiantes"); setGrado(key.slice(12)); setReino(null); setModoLista(true);
      return;
    }
    if (key.startsWith("herr_")) {
      setTab("herramientas");
      setSubTabHerramientas(key.slice(5));
      return;
    }
    setTab(key);
    if (key === "estudiantes") { setGrado(null); setReino(null); setModoLista(false); }
  };

  // Para que el menú resalte bien el ítem activo cuando estás en una
  // herramienta específica (en vez de mostrar "Herramientas" resaltado
  // en general sin distinguir cuál).
  const claveActivaMenu = tab === "herramientas" ? `herr_${subTabHerramientas}` : String(tab).startsWith("grupo:") ? "inicio" : tab;

  // Los docentes que no son admin no ven las opciones de administración, y los grupos que quedan vacíos se ocultan.
  const menuPanelVisible = esAdminEfectivo ? MENU_PANEL_GRUPOS : MENU_PANEL_GRUPOS
    .map((g) => ({ ...g, items: g.items.filter((it) => !CLAVES_SOLO_ADMIN.includes(it.key)) }))
    .filter((g) => g.items.length > 0);

  const secciones = construirSecciones(menuPanelVisible);
  const nombreDocente = useNombreDocente();
  const seccionActual = String(tab).startsWith("grupo:") ? secciones.find((x) => "grupo:" + x.key === tab) || null : seccionDeClave(secciones, claveActivaMenu);
  const itemActual = secciones.flatMap((x) => x.items).find((it) => it.key === claveActivaMenu);
  const rutaActual = String(tab).startsWith("grupo:") ? (seccionActual?.label || "") : tab === "administracion" ? "Administración" : (seccionActual ? `${seccionActual.label} / ${itemActual?.label || ""}` : (itemActual?.label || "Panel principal"));

  // Favoritos del docente (se recuerdan en este navegador, también al volver otro día)
  const claveFav = `codice_fav_${session.user.id}`;
  const [favoritos, setFavoritos] = useState(() => { try { const v = JSON.parse(localStorage.getItem(claveFav) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } });
  const alternarFavorito = (key) => setFavoritos((prev) => {
    const nuevo = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
    try { localStorage.setItem(claveFav, JSON.stringify(nuevo)); } catch { /* sin almacenamiento: no pasa nada */ }
    return nuevo;
  });

  // Si la sección recordada ya no existe (o cambiaste de rol), se vuelve a Inicio.
  // El chequeo de administrador espera a saber quién sos: antes de eso "esAdmin"
  // es null y una pantalla de administración recordada se perdería en cada F5.
  const seccionesValidas = ["inicio", "herramientas", "administracion", "reflexiones", ...MENU_PANEL.map((i) => i.key).filter((k) => !k.startsWith("herr_"))];
  useEffect(() => {
    if (!seccionesValidas.includes(tab) && !(String(tab).startsWith("grupo:") && secciones.some((g) => "grupo:" + g.key === tab))) { setTab("inicio"); return; }
    if (esAdmin === null) return;
    if (!esAdminEfectivo && CLAVES_SOLO_ADMIN.includes(tab)) { setTab("inicio"); }
  }, [tab, esAdmin, esAdminEfectivo]);
  useEffect(() => {
    if (!NOMBRES_HERRAMIENTAS[subTabHerramientas]) setSubTabHerramientas("ruleta");
  }, [subTabHerramientas]);

  // Desde "Entregas por revisar": salta directo a Misiones o Proyectos/Forja,
  // ya con el curso, la materia y el periodo correctos seleccionados arriba.
  const irAGradoDesdeRevisar = (gradoId, materiaId, periodo, destino) => {
    setGradoActivo(gradoId);
    if (materiaId) setMateriaActiva(materiaId);
    if (periodo) setPeriodoActivo(String(periodo));
    setTab(destino);
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: COLOR_CLARITY.fondo, color: COLOR_CLARITY.tinta }}>
      <SidebarClarity secciones={secciones} seccionActiva={seccionActual?.key} onSeccion={(sec) => irA(sec.key === "panel" ? "inicio" : sec.items.length === 1 ? sec.items[0].key : "grupo:" + sec.key)}
        institucion={institucion} nombreDocente={nombreDocente} esAdmin={esAdmin} esAdminEfectivo={esAdminEfectivo}
        previsualizandoDocente={previsualizandoDocente} onCambiarPrevisualizacion={setPrevisualizandoDocente}
        onAdmin={() => irA("administracion")} onConfiguracion={() => irA("configanio")} onSalir={() => supabase.auth.signOut()}
        menuAbierto={menuMovilAbierto} onCerrarMenu={(abrir) => setMenuMovilAbierto(!!abrir)} />

      {institucionAbierta && <InstitucionModal onClose={() => { setInstitucionAbierta(false); cargarInstitucion(); }} />}

      <NavSeccionContext.Provider value={{ onInicio: () => setTab("inicio"), zona: seccionActual?.label, pestanas: <PestanasSeccion seccion={seccionActual} activo={claveActivaMenu} onIrA={irA} /> }}>
      <div className="flex-1 min-w-0 lg:pl-[248px]">
      <BarraSuperiorClarity ruta={rutaActual} institucion={institucion} nombreDocente={nombreDocente} onMenu={() => setMenuMovilAbierto(true)} onInicio={() => setTab("inicio")} onBuscarEstudiante={irACalificacionesDesdeBusqueda} />
      <div className="p-4 md:p-8">
        {gradosCargados && grados.length === 0 && tab !== "estudiantes" && tab !== "inicio" && (
          <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 p-4 mb-3 text-sm">
            <b>Aún no tienes cursos.</b> Muchas secciones (como Mundo → nota, Planillas o Vida → nota) necesitan al menos un curso para mostrarse.
            Crea uno en <b>Estudiantes → Cursos y grupos → Nuevo grado</b> (por ejemplo 801) y vuelve aquí.
            <div className="mt-2"><button onClick={() => setTab("estudiantes")} className="rounded-lg bg-amber-600 text-white px-3 py-1.5 text-sm font-bold">Ir a Estudiantes</button></div>
          </div>
        )}
        {tab === "inicio" && (
          <VistaInicio
            onIrA={irA}
            rolEtiqueta={esAdminEfectivo ? "Administrador" : "Docente"}
            soloEncabezado={mostrarCatalogo}
            accionSuperior={
              <button onClick={() => setMostrarCatalogo(!mostrarCatalogo)} className="text-sm font-semibold px-3.5 py-2 rounded-lg bg-white border transition" style={{ color: "#1d2925", borderColor: "#e1e8e4" }}>
                {mostrarCatalogo ? "📊 Ver resumen del día" : "🧭 Ver solo el menú"}
              </button>
            }
            contenidoMedio={mostrarCatalogo ? <TarjetasMenuInicio grupos={secciones} onIrA={irA} favoritos={favoritos} /> : null}
          />
        )}
        {tab === "ficha" && grados.length > 0 && <MarcoSeccion zonaLabel="Seguimiento — Ficha y reporte del estudiante" icono="🧑‍🎓"><VistaFichaEstudiante grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "seguimiento" && grados.length > 0 && <MarcoSeccion zonaLabel="Seguimiento individual" icono="🧑‍🏫"><VistaSeguimientoIndividual grados={grados} gradoActivo={gradoActivo} onIrA={irA} /></MarcoSeccion>}
        {tab === "portafolio" && grados.length > 0 && <MarcoSeccion zonaLabel="Portafolio docente" icono="🗃️"><VistaPortafolioDocente grados={grados} gradoActivo={gradoActivo} onIrA={irA} /></MarcoSeccion>}
        {tab === "reflexiones" && <MarcoSeccion zonaLabel="Mi clase — Reflexiones del Códice" icono="📜"><VistaReflexiones onIrA={irA} /></MarcoSeccion>}
        {tab === "administracion" && <MarcoSeccion zonaLabel="Administración — Docentes y mi cuenta" icono="👑"><VistaAdministracion /></MarcoSeccion>}
        {String(tab).startsWith("grupo:") && (() => {
          const g = secciones.find((x) => "grupo:" + x.key === tab);
          return g ? <PantallaSeccionClarity seccion={g} onIrA={irA} onVolver={() => setTab("inicio")} favoritos={favoritos} onAlternarFavorito={alternarFavorito} /> : null;
        })()}
        {tab === "entregasrevisar" && <MarcoSeccion zonaLabel="Académico — Entregas por revisar" icono="🎓"><VistaEntregasPorRevisar onIrAGrado={irAGradoDesdeRevisar} /></MarcoSeccion>}
        {tab === "estudiantes" && (
          <MarcoSeccion zonaLabel="Académico — Estudiantes" icono="🎓">
            {!grado && <VistaGrados onElegirGrado={(g) => { setGrado(g); setReino(null); setModoLista(true); }} onGradosCambiaron={recargarGrados} />}
            {grado && !modoLista && !reino && (
              <VistaReinos
                gradoId={grado}
                onElegirReino={(r) => setReino(r)}
                onVerTodos={() => setModoLista(true)}
                onVolver={() => setGrado(null)}
              />
            )}
            {grado && (modoLista || reino) && (
              <VistaEstudiantes
                gradoId={grado}
                grados={grados}
                reinoFiltro={modoLista ? null : reino}
                onVolver={() => setGrado(null)}
                onVerGrupos={() => { setReino(null); setModoLista(false); }}
              />
            )}
          </MarcoSeccion>
        )}
        {tab === "asistencia" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Asistencia" icono="🎓"><VistaAsistencia grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "herramientas" && grados.length > 0 && (
          <MarcoSeccion zonaLabel={`Herramientas — ${NOMBRES_HERRAMIENTAS[subTabHerramientas] || "Herramienta"}`} icono="🎮">
                {subTabHerramientas === "ruleta" && <VistaRuleta grados={grados} gradoActivo={gradoActivo} />}
                {subTabHerramientas === "ruletamonedas" && <VistaRuletaMonedas grados={grados} gradoActivo={gradoActivo} />}
                {subTabHerramientas === "accionesmasivas" && <VistaAccionesMasivas grados={grados} gradoActivo={gradoActivo} />}
            {subTabHerramientas === "banco" && <VistaBanco />}
            {subTabHerramientas === "album" && <VistaAlbum />}
            {subTabHerramientas === "anuncios" && <VistaAnuncios grados={grados} />}
            {subTabHerramientas === "logros" && <VistaLogros />}
            {subTabHerramientas === "salonhonor" && <VistaSalonHonor grados={grados} />}
            {subTabHerramientas === "diplomas" && <VistaDiplomas grados={grados} gradoActivo={gradoActivo} />}
            {subTabHerramientas === "avatares" && <SalaAvatares esDocente />}
            {subTabHerramientas === "rankdiplomas" && <VistaRankingDiplomas grados={grados} gradoActivo={gradoActivo} />}
            {subTabHerramientas === "gamext" && <VistaGamificacionExtra grados={grados} />}
            {subTabHerramientas === "consignas" && <VistaConsignasCodice grados={grados} />}
            {subTabHerramientas === "trivia" && <VistaTriviaAdmin grados={grados} />}
            {subTabHerramientas === "quizvivo" && <VistaQuizVivoDocente />}
            {subTabHerramientas === "rankingganancias" && <VistaRankingGanancias grados={grados} />}
            {subTabHerramientas === "revisiontrivia" && <VistaRevisionTrivia grados={grados} />}
            {subTabHerramientas === "recompensas" && <VistaRecompensasDocente grados={grados} />}
            {subTabHerramientas === "obras" && <VistaObraDocente grados={grados} />}
            {subTabHerramientas === "encuestas" && <VistaEncuestasDocente grados={grados} />}
            {subTabHerramientas === "informe" && <VistaInformeImpacto grados={grados} />}
            {subTabHerramientas === "bancopreguntas" && <VistaBancoPreguntas grados={grados} />}
            {subTabHerramientas === "temporizador" && <VistaTemporizador />}
            {subTabHerramientas === "dado" && <DadoTool />}
            {subTabHerramientas === "cronometro" && <CronometroTool />}
            {subTabHerramientas === "semaforo" && <SemaforoTool />}
            {subTabHerramientas === "sorteoorden" && <SorteoOrdenTool grados={grados} />}
            {subTabHerramientas === "grupos" && <GeneradorGruposTool grados={grados} />}
            {subTabHerramientas === "marcador" && <MarcadorPuntosTool />}
            {subTabHerramientas === "selectorestudiante" && <SelectorEstudianteTool grados={grados} />}
                {subTabHerramientas === "bingo" && <BingoTool />}
                {subTabHerramientas === "formasexamen" && <FormasExamenTool />}
          </MarcoSeccion>
        )}
        {tab === "roles" && <MarcoSeccion zonaLabel="Administración — Roles" icono="🎭"><VistaRoles /></MarcoSeccion>}
        {tab === "calificaciones" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Planillas" icono="🎓"><VistaCalificaciones grados={grados} destinoBusqueda={destinoBusqueda} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "coevaluacion" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Auto y coevaluación" icono="🪞"><VistaCoevaluacion grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "recuperaciones" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Recuperaciones" icono="🎓"><VistaRecuperaciones grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "gcal" && <MarcoSeccion zonaLabel="Académico — Google Calendar" icono="📆"><VistaGoogleCalendar /></MarcoSeccion>}
        {tab === "vidanota" && grados.length > 0 && <MarcoSeccion zonaLabel="Gamificación — Vida → nota" icono="🩸"><VistaVidaNota grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "imprimir" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Imprimir" icono="🖨️"><VistaImpresion grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "detectives" && <MarcoSeccion zonaLabel="Gamificación — Detectives del Códice" icono="🕵️"><VistaDetectives grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "mundonota" && grados.length > 0 && <MarcoSeccion zonaLabel="Gamificación — Mundo → nota" icono="🧮"><VistaMundoNota grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "tablero" && grados.length > 0 && <MarcoSeccion zonaLabel="Gamificación — Tablero Mundial" icono="🌍"><VistaTableroMundial grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "aula" && <MarcoSeccion zonaLabel="Gamificación — Aula en el pizarrón" icono="🖥️"><VistaAula grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "puntosconducta" && <MarcoSeccion zonaLabel="Gamificación — Puntos por conducta" icono="🎮"><VistaPuntosConducta /></MarcoSeccion>}
        {tab === "reportes" && grados.length > 0 && <MarcoSeccion zonaLabel="Informes — Reportes" icono="📊"><VistaReportes grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "informesportada" && <MarcoSeccion zonaLabel="Informes — Informes y seguimiento" icono="📊"><VistaInformesPortada onIrA={irA} /></MarcoSeccion>}
        {tab === "informecoord" && grados.length > 0 && <MarcoSeccion zonaLabel="Informes — Informe para coordinación" icono="📑"><VistaInformeCoordinacion grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "compromisos" && grados.length > 0 && <MarcoSeccion zonaLabel="Informes — Compromisos con acudientes" icono="🤝"><VistaCompromisos grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "agendaportada" && <MarcoSeccion zonaLabel="Agenda — Agenda docente" icono="📅"><VistaAgendaPortada onIrA={irA} /></MarcoSeccion>}
        {tab === "agenda" && <MarcoSeccion zonaLabel="Agenda — Pendientes" icono="🗒️"><VistaAgenda grados={grados} /></MarcoSeccion>}
        {tab === "agendacalendario" && <MarcoSeccion zonaLabel="Agenda — Calendario mensual" icono="🗓️"><VistaAgendaCalendario grados={grados} /></MarcoSeccion>}
        {tab === "asisportada" && <MarcoSeccion zonaLabel="Asistencia — Control de asistencia" icono="✅"><VistaAsistenciaPortada onIrA={irA} /></MarcoSeccion>}
        {tab === "asisresumen" && grados.length > 0 && <MarcoSeccion zonaLabel="Asistencia — Resumen por estudiante" icono="📊"><VistaAsistenciaResumen grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "evaluacion" && <MarcoSeccion zonaLabel="Académico — Evaluación y calificaciones" icono="📝"><VistaEvaluacionPortada onIrA={irA} /></MarcoSeccion>}
        {tab === "evcategorias" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Categorías y %" icono="⚖️"><VistaEvaluacionCategorias grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "evresultados" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Resultados" icono="🏁"><VistaEvaluacionResultados grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "logrosportada" && <MarcoSeccion zonaLabel="Académico — Currículo y logros" icono="🎯"><VistaLogrosPortada onIrA={irA} /></MarcoSeccion>}
        {tab === "curriculo" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Currículo" icono="📚"><VistaCurriculo grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "valorarlogros" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Valorar logros" icono="✅"><VistaValorarLogros grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} onIrA={irA} /></MarcoSeccion>}
        {tab === "boletindescriptivo" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Boletín descriptivo" icono="📝"><VistaBoletinDescriptivo grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "piaraula" && grados.length > 0 && <MarcoSeccion zonaLabel="Seguimiento — PIAR en mi clase" icono="🧩"><VistaPiarAula grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "planacademica" && <MarcoSeccion zonaLabel="Planeación — Planeación académica" icono="🧭"><VistaPlaneacionAcademica onIrA={irA} /></MarcoSeccion>}
        {tab === "planformal" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Plan formal" icono="🖨️"><VistaPlanFormal grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} onIrA={irA} /></MarcoSeccion>}
        {tab === "asignaturas" && <MarcoSeccion zonaLabel="Planeación — Asignaturas" icono="📚"><VistaAsignaturas onAbrir={(materiaId, destino) => { setMateriaActiva(materiaId); irA(destino); }} /></MarcoSeccion>}
        {tab === "horario" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Horario" icono="🗓️"><VistaHorario grados={grados} /></MarcoSeccion>}
        {tab === "planeaciones" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Por períodos" icono="🗺️"><VistaPlanPeriodos grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} onIrA={irA} /></MarcoSeccion>}
        {tab === "tablerosemanal" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Semanal" icono="🗓️"><VistaPlanClases grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} onIrA={irA} /></MarcoSeccion>}
        {tab === "rubricas" && <MarcoSeccion zonaLabel="Planeación — Rúbricas" icono="🗺️"><VistaRubricas /></MarcoSeccion>}
        {tab === "biblioteca" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Biblioteca" icono="🗺️"><VistaBiblioteca grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "evidencias" && <MarcoSeccion zonaLabel="Recursos — Banco de evidencias" icono="🗃️"><VistaBancoEvidencias grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "piex" && grados.length > 0 && <MarcoSeccion zonaLabel="Proyectos — PIEX" icono="🚀"><VistaProyectosPiex grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "configanio" && <MarcoSeccion zonaLabel="Panel — Configuración del año" icono="⚙️"><VistaConfiguracionAnio onIrA={irA} institucion={institucion} onEditarInstitucion={esAdminEfectivo ? () => setInstitucionAbierta(true) : null} /></MarcoSeccion>}
        {tab === "avanceclases" && <MarcoSeccion zonaLabel="Planeación — Registro de clases" icono="📈"><VistaRegistroClases grados={grados} /></MarcoSeccion>}
        {tab === "alertasasistencia" && <MarcoSeccion zonaLabel="Asistencia — Alertas" icono="🚨"><VistaAlertasAsistencia onIrA={irA} /></MarcoSeccion>}
        {tab === "comarca" && grados.length > 0 && (
          <MarcoSeccion zonaLabel="Comarca de Oakhaven" icono="🏛️">
            <VistaComarcaOakhaven grados={grados} gradoActivo={gradoActivo} />
          </MarcoSeccion>
        )}
        {tab === "albumes" && <MarcoSeccion zonaLabel="Reconocimientos — Álbumes de colección" icono="📒"><VistaAlbumesDocente /></MarcoSeccion>}
        {tab === "progreso" && grados.length > 0 && <MarcoSeccion zonaLabel="Seguimiento — Progreso por alumno" icono="📈"><VistaProgresoAlumnos grados={grados} gradoActivo={gradoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "riesgo" && grados.length > 0 && <MarcoSeccion zonaLabel="Convivencial — Estudiantes en riesgo" icono="🚨"><VistaEstudiantesRiesgo grados={grados} gradoActivo={gradoActivo} onIrA={irA} /></MarcoSeccion>}
        {tab === "comunicados" && grados.length > 0 && <MarcoSeccion zonaLabel="Convivencial — Comunicados a acudientes" icono="✉️"><VistaComunicados grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "anotaciones" && <MarcoSeccion zonaLabel="Convivencial — Anotaciones" icono="🤝"><VistaAnotaciones /></MarcoSeccion>}
        {tab === "inclusion" && <MarcoSeccion zonaLabel="Convivencial — Inclusión" icono="🤝"><VistaInclusionGeneral /></MarcoSeccion>}
        {tab === "bajasvida" && <MarcoSeccion zonaLabel="Convivencial — Bajas de Vida" icono="🤝"><VistaBajasVida /></MarcoSeccion>}
        {tab === "corregirnombres" && <MarcoSeccion zonaLabel="Informes — Corregir Nombres" icono="🪪"><VistaCorregirNombres /></MarcoSeccion>}
        {tab === "niveles" && <MarcoSeccion zonaLabel="Gamificación — Niveles" icono="🏅"><VistaNiveles /></MarcoSeccion>}
        {tab === "objetos" && <MarcoSeccion zonaLabel="Gamificación — Objetos" icono="🎒"><VistaObjetos grados={grados} gradoActivo={gradoActivo} /></MarcoSeccion>}
        {tab === "direccioncurso" && <MarcoSeccion zonaLabel="Convivencial — Dirección de Curso" icono="🤝"><VistaDireccionCurso grados={grados} gradoActivo={gradoActivo} esAdmin={esAdminEfectivo} /></MarcoSeccion>}
        {tab === "guiasestudio" && <MarcoSeccion zonaLabel="Planeación — Guías de Estudio" icono="🗺️"><VistaGuiasEstudio grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "modulosestudio" && grados.length > 0 && <MarcoSeccion zonaLabel="Planeación — Módulos de Estudio" icono="🗺️"><ModulosAdmin grados={grados} /></MarcoSeccion>}
        {tab === "actividadesprogramadas" && <MarcoSeccion zonaLabel="Planeación — Actividades Programadas" icono="🗺️"><VistaActividadesProgramadas grados={grados} /></MarcoSeccion>}
        {tab === "evaluaciones" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — Evaluaciones" icono="🎓"><VistaEvaluaciones grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
        {tab === "proyectosforja" && grados.length > 0 && <MarcoSeccion zonaLabel="Académico — La Forja" icono="🎓"><VistaProyectosForja grados={grados} gradoActivo={gradoActivo} periodoActivo={periodoActivo} materiaActiva={materiaActiva} /></MarcoSeccion>}
      </div>
      </div>
      </NavSeccionContext.Provider>
    </div>
  );
}
