import React, { Suspense, lazy, useEffect, useState } from "react";
import * as api from "../lib/api";
import * as api3d from "../lib/mundo3dApi";
import { loginEstudiante, cerrarSesionEstudiante } from "../lib/sesionEstudiante";

const VistaMundo = lazy(() => import("./Mundo"));
const LLAVE_PERSONAJE = "codice_docente_personaje"; // el mismo perfil que usas en Códice Craft (3D)

// El docente juega el Mundo 2D con un perfil de estudiante que elige (lo ideal: uno solo para él, «Profe …»).
// Entra por el mismo acceso seguro de los estudiantes: el servidor valida el código y la sesión. No hay funciones nuevas ni permisos nuevos.
export default function Mundo2DDocente() {
  const [grados, setGrados] = useState(null), [grado, setGrado] = useState("");
  const [lista, setLista] = useState(null), [filtro, setFiltro] = useState("");
  const [sel, setSel] = useState(() => { try { return localStorage.getItem(LLAVE_PERSONAJE) || ""; } catch (_) { return ""; } });
  const [info, setInfo] = useState(null), [datos, setDatos] = useState(null), [codigo, setCodigo] = useState("");
  const [cargando, setCargando] = useState(false), [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    api3d.fetchGradosDocente().then((g) => { if (!vivo) return; setGrados(g); setGrado((a) => a || g[0] || ""); })
      .catch((e) => { if (vivo) { setGrados([]); setError(e.message || "No se pudieron cargar los cursos."); } });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    if (!grado) return undefined; let vivo = true; setLista(null);
    api.fetchEstudiantesPorGrado(grado).then((l) => { if (vivo) setLista(l || []); })
      .catch((e) => { if (vivo) { setLista([]); setError(e.message || "No se pudo cargar la lista."); } });
    return () => { vivo = false; };
  }, [grado]);

  // al salir de la pantalla se cierra la sesión de estudiante que se abrió para jugar
  useEffect(() => () => { try { cerrarSesionEstudiante(); } catch (_) { /* da igual */ } }, []);

  const refrescar = async (cod = codigo) => { try { const d = await api.consultarPortalEstudiante(cod); if (d) setDatos(d); } catch (_) { /* se mantiene lo último */ } };

  const entrar = async () => {
    const e = (lista || []).find((q) => String(q.id) === String(sel)); if (!e) return;
    setCargando(true); setError("");
    try {
      let cod = e.codigo_acceso; if (!cod) cod = await api.generarCodigoAcceso(e.id);
      const i = await loginEstudiante(cod); if (!i) throw new Error("No se pudo abrir ese perfil.");
      const d = await api.consultarPortalEstudiante(cod);
      try { localStorage.setItem(LLAVE_PERSONAJE, String(e.id)); } catch (_) { /* sin almacenamiento */ }
      setCodigo(cod); setDatos(d || null); setInfo(i);
    } catch (er) { setError(er.message || "No se pudo entrar."); }
    setCargando(false);
  };
  const salir = async () => { try { await cerrarSesionEstudiante(); } catch (_) { /* da igual */ } setInfo(null); setDatos(null); setCodigo(""); };

  if (info) {
    return (
      <div className="fixed inset-0 z-[80] overflow-auto" style={{ background: "#0f0a2a" }} role="dialog" aria-modal="true" aria-label="Jugando en el Mundo 2D">
        <div className="max-w-5xl mx-auto p-3">
          <div className="flex items-center justify-between text-white mb-2 px-1">
            <b className="text-base">🌍 Mundo 2D <span className="font-normal opacity-70 text-sm">· jugando como {info.nombre}</span></b>
            <button onClick={salir} className="text-xs px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 font-bold">✕ Salir del juego</button>
          </div>
          <div className="rounded-2xl bg-white p-3">
            <Suspense fallback={<p className="text-sm text-slate-400">Cargando el Mundo…</p>}>
              <VistaMundo estudianteInfo={info} datos={datos} onProgreso={() => refrescar()} onIrAPersonaje={() => {}} />
            </Suspense>
          </div>
        </div>
      </div>
    );
  }

  const vis = (lista || []).filter((q) => !filtro.trim() || String(q.nombre || "").toLowerCase().includes(filtro.trim().toLowerCase()));
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-extrabold">🌍 Mundo 2D · jugar como docente</h2>
      <section className="rounded-2xl border-2 border-violet-300 bg-violet-50 p-3 space-y-2">
        <p className="text-xs text-slate-700">Elige el perfil con el que vas a jugar. Lo que hagas (misiones, XP, oro, vida) se guarda en ese perfil y cuenta como suyo. Lo ideal es crear en <b>Estudiantes</b> un perfil solo para ti (por ejemplo «Profe Germán»); es el mismo que usas en Códice Craft 3D y queda recordado.</p>
        {grados && !grados.length && <p className="text-sm text-slate-500">Todavía no hay cursos con estudiantes activos.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <select value={grado} onChange={(e) => { setGrado(e.target.value); setSel(""); }} aria-label="Curso" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold">
            {(grados || []).map((g) => <option key={g} value={g}>Curso {g}</option>)}
          </select>
          <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar por nombre…" aria-label="Buscar perfil" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm w-44 max-w-full" />
          <select value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Perfil para jugar" className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-bold min-w-0 max-w-full">
            <option value="">{lista === null ? "Cargando…" : "— Elige un perfil —"}</option>
            {vis.map((q) => <option key={q.id} value={q.id}>{q.nombre}</option>)}
          </select>
          <button onClick={entrar} disabled={!sel || cargando} className="rounded-lg bg-violet-600 text-white px-3 py-1.5 text-sm font-bold disabled:opacity-50">{cargando ? "Entrando…" : "▶ Entrar a jugar"}</button>
        </div>
        {error && <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{error}</div>}
      </section>
    </div>
  );
}
