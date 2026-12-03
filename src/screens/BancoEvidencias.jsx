import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { esGrupoMixto } from "../lib/gruposMixtos";
import { fetchEvidencias, subirEvidencia, actualizarEvidencia, borrarEvidencia, urlFirmada, MAX_BYTES, COMPONENTES } from "../lib/evidenciasApi";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const ICONO = { foto: "🖼️", documento: "📄", video: "🎬", enlace: "🔗" };
const kb = (n) => (n ? (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`) : "");
const fechaCorta = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : ""; };

export function VistaBancoEvidencias({ grados = [], gradoActivo, periodoActivo, materiaActiva }) {
  const cursos = useMemo(() => grados.filter((g) => !esGrupoMixto(g.id)), [grados]);
  const [materias, setMaterias] = useState([]);
  const [filtro, setFiltro] = useState({ gradoId: "", materiaId: "", periodo: "", tipo: "", texto: "", componente: "" });
  const [lista, setLista] = useState([]);
  const [miniaturas, setMiniaturas] = useState({});
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null | objeto
  const [subiendo, setSubiendo] = useState(false);
  const [confirmar, setConfirmar] = useState(null);
  const inputArchivo = useRef(null);

  useEffect(() => { api.fetchMisMaterias().then(setMaterias).catch(() => {}); }, []);

  const cargar = async () => {
    setCargando(true); setError("");
    try {
      const filas = await fetchEvidencias(filtro);
      setLista(filas);
      const rutas = filas.filter((f) => f.tipo === "foto" && f.archivo_path).map((f) => f.archivo_path).slice(0, 60);
      if (rutas.length) {
        const { data } = await supabase.storage.from("evidencias").createSignedUrls(rutas, 600);
        const mapa = {}; (data || []).forEach((d) => { if (d.signedUrl) mapa[d.path] = d.signedUrl; });
        setMiniaturas(mapa);
      } else setMiniaturas({});
    } catch (e) {
      setError(/relation .*evidencias|does not exist/i.test(e.message || "") ? "Falta ejecutar el SQL 164 en Supabase." : (e.message || "No se pudieron cargar las evidencias."));
    } finally { setCargando(false); }
  };
  useEffect(() => { cargar(); /* eslint-disable-next-line */ }, [filtro.gradoId, filtro.materiaId, filtro.periodo, filtro.tipo, filtro.componente]);

  const nombreCurso = (id) => grados.find((g) => g.id === id)?.nombre || id || "Sin curso";
  const nombreMateria = (id) => materias.find((m) => String(m.id) === String(id))?.nombre || "";
  const abrir = async (ev) => {
    if (ev.enlace) return window.open(ev.enlace, "_blank", "noopener,noreferrer");
    try { window.open(await urlFirmada(ev.archivo_path), "_blank", "noopener,noreferrer"); } catch (e) { setError(e.message); }
  };
  const nuevo = () => setForm({ titulo: "", descripcion: "", gradoId: filtro.gradoId || gradoActivo || "", materiaId: filtro.materiaId || materiaActiva || "", periodo: filtro.periodo || periodoActivo || "", componente: filtro.componente || "", enlace: "", archivo: null, fecha: new Date().toISOString().slice(0, 10) });
  const guardar = async () => {
    setSubiendo(true); setError("");
    try {
      if (form.id) await actualizarEvidencia(form.id, { titulo: form.titulo, descripcion: form.descripcion, grado_id: form.gradoId || null, materia_id: form.materiaId ? String(form.materiaId) : null, periodo: form.periodo ? Number(form.periodo) : null, componente: form.componente || null, fecha: form.fecha });
      else await subirEvidencia({ ...form });
      setForm(null); await cargar();
    } catch (e) { setError(e.message || "No se pudo guardar."); } finally { setSubiendo(false); }
  };
  const quitar = async (ev) => { try { await borrarEvidencia(ev); setConfirmar(null); await cargar(); } catch (e) { setError(e.message); } };

  const visibles = filtro.texto ? lista.filter((e) => e.titulo.toLowerCase().includes(filtro.texto.toLowerCase())) : lista;
  const sel = "text-sm rounded-lg px-3 py-2 bg-white outline-none";
  const selStyle = { border: `1px solid ${V.borde}` };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight" style={{ color: V.tinta }}>Banco de recursos y evidencias</h2>
          <p className="text-sm" style={{ color: V.suave }}>Fotos, documentos y enlaces de tu trabajo, ordenados por curso, materia y periodo. Solo tú (y el administrador) pueden verlos.</p>
        </div>
        <button onClick={nuevo} className="text-sm font-semibold px-4 py-2 rounded-lg text-white" style={{ background: V.verde }}>+ Agregar evidencia</button>
      </div>

      <div className="bg-white rounded-xl p-3 mb-4 flex flex-wrap gap-2" style={CAJA}>
        <select className={sel} style={selStyle} value={filtro.gradoId} onChange={(e) => setFiltro({ ...filtro, gradoId: e.target.value })}>
          <option value="">Todos los cursos</option>{cursos.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}
        </select>
        <select className={sel} style={selStyle} value={filtro.materiaId} onChange={(e) => setFiltro({ ...filtro, materiaId: e.target.value })}>
          <option value="">Todas las materias</option>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
        </select>
        <select className={sel} style={selStyle} value={filtro.periodo} onChange={(e) => setFiltro({ ...filtro, periodo: e.target.value })}>
          <option value="">Todos los periodos</option>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periodo {p}</option>)}
        </select>
        <select className={sel} style={selStyle} value={filtro.componente} onChange={(e) => setFiltro({ ...filtro, componente: e.target.value })}>
          <option value="">Todos los componentes</option>{COMPONENTES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <select className={sel} style={selStyle} value={filtro.tipo} onChange={(e) => setFiltro({ ...filtro, tipo: e.target.value })}>
          <option value="">Todos los tipos</option><option value="foto">Fotos</option><option value="documento">Documentos</option><option value="video">Videos</option><option value="enlace">Enlaces</option>
        </select>
        <input className={`${sel} flex-1 min-w-[160px]`} style={selStyle} placeholder="Buscar por título…" value={filtro.texto} onChange={(e) => setFiltro({ ...filtro, texto: e.target.value })} />
      </div>

      {error && <div className="mb-3 text-sm rounded-lg px-3 py-2" style={{ background: "#fdecea", color: "#b42318" }}>{error}</div>}
      {cargando ? <p className="text-sm" style={{ color: V.suave }}>Cargando…</p> : visibles.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center" style={CAJA}>
          <div className="text-4xl mb-2">🗃️</div>
          <div className="font-bold" style={{ color: V.tinta }}>Aún no hay evidencias {Object.values({ ...filtro, texto: "" }).some(Boolean) ? "con estos filtros" : ""}</div>
          <p className="text-sm mt-1" style={{ color: V.suave }}>Sube fotos de actividades, listas firmadas, guías, actas o enlaces para tenerlos a la mano.</p>
        </div>
      ) : (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibles.map((ev) => (
            <div key={ev.id} className="bg-white rounded-xl overflow-hidden flex flex-col" style={CAJA}>
              <button onClick={() => abrir(ev)} className="h-32 grid place-items-center" style={{ background: V.menta }} title="Abrir">
                {ev.tipo === "foto" && miniaturas[ev.archivo_path] ? <img src={miniaturas[ev.archivo_path]} alt={ev.titulo} className="w-full h-full object-cover" loading="lazy" /> : <span className="text-4xl">{ICONO[ev.tipo]}</span>}
              </button>
              <div className="p-3 flex-1 flex flex-col">
                <div className="font-bold text-sm leading-tight" style={{ color: V.tinta }}>{ev.titulo}</div>
                <div className="text-[11px] mt-1" style={{ color: V.suave }}>
                  {[nombreCurso(ev.grado_id), nombreMateria(ev.materia_id), ev.periodo ? `P${ev.periodo}` : "", COMPONENTES.find((c) => c.key === ev.componente)?.label || "", fechaCorta(ev.fecha)].filter(Boolean).join(" · ")}
                </div>
                {ev.descripcion && <p className="text-xs mt-1 line-clamp-2" style={{ color: V.suave }}>{ev.descripcion}</p>}
                <div className="mt-auto pt-2 flex items-center gap-1.5 text-[11px]">
                  <span style={{ color: V.suave }}>{kb(ev.tamano)}</span>
                  <span className="ml-auto" />
                  <button onClick={() => abrir(ev)} className="px-2 py-1 rounded-md font-semibold" style={{ border: `1px solid ${V.borde}` }}>Abrir</button>
                  <button onClick={() => setForm({ id: ev.id, titulo: ev.titulo, descripcion: ev.descripcion || "", gradoId: ev.grado_id || "", materiaId: ev.materia_id || "", periodo: ev.periodo || "", componente: ev.componente || "", fecha: ev.fecha })} className="px-2 py-1 rounded-md font-semibold" style={{ border: `1px solid ${V.borde}` }}>Editar</button>
                  <button onClick={() => setConfirmar(ev)} className="px-2 py-1 rounded-md font-semibold" style={{ border: "1px solid #f3c1bb", color: "#b42318" }}>Borrar</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(15,30,25,.45)" }} onClick={() => !subiendo && setForm(null)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-lg mb-3" style={{ color: V.tinta }}>{form.id ? "Editar evidencia" : "Agregar evidencia"}</h3>
            <div className="grid gap-2.5">
              {!form.id && (
                <>
                  <div className="rounded-xl p-3" style={{ border: `2px dashed ${V.borde}`, background: "#fafcfb" }}>
                    <input ref={inputArchivo} type="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,video/mp4,video/quicktime" className="text-sm w-full"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f && f.size > MAX_BYTES) { setError("El archivo supera los 15 MB."); e.target.value = ""; return; } setForm({ ...form, archivo: f || null, titulo: form.titulo || (f ? f.name.replace(/\.[^.]+$/, "") : "") }); }} />
                    <p className="text-[11px] mt-1" style={{ color: V.suave }}>Imagen, PDF, Word, Excel, PowerPoint, texto o video MP4 · máx. 15 MB</p>
                  </div>
                  <input className="text-sm rounded-lg px-3 py-2" style={selStyle} placeholder="…o pega un enlace (https://…)" value={form.enlace} disabled={!!form.archivo} onChange={(e) => setForm({ ...form, enlace: e.target.value })} />
                </>
              )}
              <input className="text-sm rounded-lg px-3 py-2" style={selStyle} placeholder="Título *" maxLength={160} value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} />
              <textarea className="text-sm rounded-lg px-3 py-2" style={selStyle} rows={2} maxLength={2000} placeholder="Descripción (opcional)" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <select className={sel} style={selStyle} value={form.gradoId} onChange={(e) => setForm({ ...form, gradoId: e.target.value })}><option value="">Curso…</option>{cursos.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}</select>
                <select className={sel} style={selStyle} value={form.materiaId} onChange={(e) => setForm({ ...form, materiaId: e.target.value })}><option value="">Materia…</option>{materias.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
                <select className={`${sel} col-span-2`} style={selStyle} value={form.componente || ""} onChange={(e) => setForm({ ...form, componente: e.target.value })}><option value="">Componente del portafolio (opcional)…</option>{COMPONENTES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
                <select className={sel} style={selStyle} value={form.periodo} onChange={(e) => setForm({ ...form, periodo: e.target.value })}><option value="">Periodo…</option>{[1, 2, 3, 4].map((p) => <option key={p} value={p}>Periodo {p}</option>)}</select>
                <input type="date" className={sel} style={selStyle} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} />
              </div>
            </div>
            {error && <div className="mt-2 text-xs" style={{ color: "#b42318" }}>{error}</div>}
            <div className="flex justify-end gap-2 mt-4">
              <button disabled={subiendo} onClick={() => setForm(null)} className="text-sm px-4 py-2 rounded-lg" style={{ border: `1px solid ${V.borde}` }}>Cancelar</button>
              <button disabled={subiendo || !form.titulo.trim() || (!form.id && !form.archivo && !form.enlace.trim())} onClick={guardar} className="text-sm font-semibold px-4 py-2 rounded-lg text-white disabled:opacity-50" style={{ background: V.verde }}>{subiendo ? "Guardando…" : "Guardar"}</button>
            </div>
          </div>
        </div>
      )}

      {confirmar && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(15,30,25,.45)" }} onClick={() => setConfirmar(null)}>
          <div className="bg-white rounded-2xl p-5 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold mb-1" style={{ color: V.tinta }}>¿Borrar «{confirmar.titulo}»?</h3>
            <p className="text-sm mb-4" style={{ color: V.suave }}>Se elimina también el archivo guardado. No se puede deshacer.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirmar(null)} className="text-sm px-4 py-2 rounded-lg" style={{ border: `1px solid ${V.borde}` }}>Cancelar</button>
              <button onClick={() => quitar(confirmar)} className="text-sm font-semibold px-4 py-2 rounded-lg text-white" style={{ background: "#b42318" }}>Borrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
