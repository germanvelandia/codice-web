// Comunicados a acudientes: redacta con plantillas y abre WhatsApp o el correo con un clic. Historial y plantillas propias (SQL 177).
import React, { useEffect, useMemo, useState, useCallback } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { PLANTILLAS_BASE, VARIABLES, MAX_MENSAJE, aplicarVariables, normalizarTelefono, correoValido, enlaceWhatsApp, enlaceCorreo, fetchAcudientesCurso, fetchPlantillasPropias, guardarPlantilla, eliminarPlantilla, registrarEnvio, fetchHistorial, eliminarEnvio, errorComunicados, fechaLarga } from "../lib/comunicadosApi";
import { Aviso, V, CAJA, SEL, BTN, BTN2 } from "../components/FiltroPlan";

export function VistaComunicados({ grados = [], gradoActivo }) {
  const [vista, setVista] = useState("redactar"), [gradoId, setGradoId] = useState(gradoActivo || grados[0]?.id || "");
  const [estudiantes, setEstudiantes] = useState([]), [acu, setAcu] = useState({}), [sel, setSel] = useState({}), [elegido, setElegido] = useState({}), [enviados, setEnviados] = useState({}), [q, setQ] = useState("");
  const [propias, setPropias] = useState([]), [plantillaId, setPlantillaId] = useState("citacion"), [asunto, setAsunto] = useState(PLANTILLAS_BASE[0].asunto), [mensaje, setMensaje] = useState(PLANTILLAS_BASE[0].mensaje);
  const [gmail, setGmail] = useState(true), [institucion, setInstitucion] = useState(""), [docente, setDocente] = useState("");
  const [historial, setHistorial] = useState([]), [nombrePl, setNombrePl] = useState(""), [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    api.fetchInstitucion().then((i) => setInstitucion(i?.nombre || "")).catch(() => {});
    supabase.auth.getUser().then(async ({ data }) => { const id = data?.user?.id; if (!id) return; const { data: p } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(p?.nombre || ""); }).catch(() => {});
    fetchPlantillasPropias().then(setPropias).catch(() => {});
  }, []);
  useEffect(() => {
    if (!gradoId) return; let vivo = true;
    (async () => { try { const es = await api.fetchEstudiantesPorGrado(gradoId); const a = await fetchAcudientesCurso(es.map((e) => e.id)); if (!vivo) return; setEstudiantes(es); setAcu(a); setSel({}); setEnviados({}); setElegido({}); } catch (e) { setError(e.message || "No se pudieron cargar los estudiantes."); } })();
    return () => { vivo = false; };
  }, [gradoId]);
  const cargarHistorial = useCallback(async () => { try { setHistorial(await fetchHistorial()); } catch (e) { setError(errorComunicados(e)); } }, []);
  useEffect(() => { if (vista === "historial") cargarHistorial(); }, [vista, cargarHistorial]);

  const todas = useMemo(() => [...PLANTILLAS_BASE, ...propias.map((p) => ({ ...p, id: "p" + p.id, propia: true, idReal: p.id }))], [propias]);
  const elegirPlantilla = (id) => { setPlantillaId(id); const p = todas.find((x) => x.id === id); if (p) { setAsunto(p.asunto || ""); setMensaje(p.mensaje); } };
  const curso = grados.find((g) => String(g.id) === String(gradoId))?.nombre || gradoId;
  const lista = estudiantes.filter((e) => !q || e.nombre.toLowerCase().includes(q.toLowerCase()));
  const marcados = estudiantes.filter((e) => sel[e.id]);
  const acudienteDe = (e) => { const l = acu[e.id] || []; return l.find((x) => x.clave === elegido[e.id]) || l.find((x) => normalizarTelefono(x.telefono) || correoValido(x.correo)) || l[0] || null; };
  const textoPara = (e) => { const a = acudienteDe(e); const v = { acudiente: a?.nombre, estudiante: e.nombre, curso, docente, institucion, fecha: fechaLarga() }; return { asunto: aplicarVariables(asunto, v), mensaje: aplicarVariables(mensaje, v), a }; };

  const ok = async (fn, msg) => { setError(""); setAviso(""); setOcupado(true); try { await fn(); if (msg) setAviso(msg); } catch (e) { setError(errorComunicados(e)); } setOcupado(false); };
  const enviar = async (e, canal) => {
    const { asunto: as, mensaje: m, a } = textoPara(e);
    if (!mensaje.trim()) { setError("Escribe el mensaje."); return; }
    if (m.length > MAX_MENSAJE) { setError(`El mensaje supera ${MAX_MENSAJE} caracteres.`); return; }
    setError("");
    if (canal === "whatsapp") window.open(enlaceWhatsApp(normalizarTelefono(a.telefono), m), "_blank", "noopener,noreferrer");
    else if (canal === "correo") { const u = enlaceCorreo(a.correo.trim(), as, m, gmail); if (gmail) window.open(u, "_blank", "noopener,noreferrer"); else window.location.href = u; }
    else { try { await navigator.clipboard.writeText((as ? as + "\n\n" : "") + m); setAviso("Mensaje copiado."); } catch (x) { setError("No se pudo copiar; selecciona el texto manualmente."); } }
    try { await registrarEnvio({ estudiante_id: e.id, acudiente: a?.nombre, canal: canal === "copiar" ? "copiado" : canal, asunto: as, mensaje: m }); setEnviados((p) => ({ ...p, [e.id]: [...new Set([...(p[e.id] || []), canal])] })); } catch (x) { setError(errorComunicados(x)); }
  };
  const guardarComoPlantilla = () => ok(async () => { await guardarPlantilla({ nombre: nombrePl, asunto, mensaje }); setNombrePl(""); setPropias(await fetchPlantillasPropias()); }, "Plantilla guardada.");
  const quitarPlantilla = (p) => { if (!window.confirm(`¿Eliminar la plantilla "${p.nombre}"?`)) return; ok(async () => { await eliminarPlantilla(p.idReal); setPropias(await fetchPlantillasPropias()); if (plantillaId === p.id) elegirPlantilla("libre"); }, "Plantilla eliminada."); };
  const quitarEnvio = (h) => { if (!window.confirm("¿Quitar este registro del historial?")) return; ok(async () => { await eliminarEnvio(h.id); await cargarHistorial(); }, "Registro eliminado."); };
  const plActual = todas.find((x) => x.id === plantillaId);

  const Pestana = ({ k, t }) => <button onClick={() => setVista(k)} className="px-3 py-1.5 rounded-full text-sm font-bold" style={{ background: vista === k ? V.verde : "#fff", color: vista === k ? "#fff" : V.tinta, border: `1px solid ${V.borde}` }}>{t}</button>;

  return (
    <div>
      <div className="flex gap-2 mb-4"><Pestana k="redactar" t="✉️ Redactar" /><Pestana k="historial" t="🕘 Historial" /></div>
      <Aviso>{error}</Aviso><Aviso tipo="ok">{aviso}</Aviso>

      {vista === "redactar" && (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2 rounded-2xl bg-white p-4 h-fit" style={CAJA}>
            <div className="font-bold mb-2" style={{ color: V.tinta }}>1 · Mensaje</div>
            <label className="text-xs font-semibold block mb-2" style={{ color: V.suave }}>Plantilla
              <select className={SEL + " w-full"} value={plantillaId} onChange={(e) => elegirPlantilla(e.target.value)}>
                <optgroup label="De CÓDICE">{PLANTILLAS_BASE.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>
                {propias.length > 0 && <optgroup label="Mis plantillas">{todas.filter((p) => p.propia).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</optgroup>}
              </select></label>
            <label className="text-xs font-semibold block mb-2" style={{ color: V.suave }}>Asunto (para correo)<input className={SEL + " w-full"} maxLength={150} value={asunto} onChange={(e) => setAsunto(e.target.value)} /></label>
            <label className="text-xs font-semibold block" style={{ color: V.suave }}>Mensaje<textarea rows={11} maxLength={MAX_MENSAJE} className={SEL + " w-full"} value={mensaje} onChange={(e) => setMensaje(e.target.value)} /></label>
            <div className="text-[11px] mt-1" style={{ color: V.suave }}>{mensaje.length}/{MAX_MENSAJE} · Se reemplazan solas: {VARIABLES.join(" ")}</div>
            <div className="flex gap-2 mt-3 items-end flex-wrap"><label className="text-xs font-semibold flex-1" style={{ color: V.suave }}>Guardar como plantilla<input className={SEL + " w-full"} maxLength={80} placeholder="Nombre" value={nombrePl} onChange={(e) => setNombrePl(e.target.value)} /></label><button className={BTN2} disabled={ocupado || !nombrePl.trim()} onClick={guardarComoPlantilla}>Guardar</button></div>
            {plActual?.propia && <div className="mt-2"><button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => quitarPlantilla(plActual)}>🗑️ Eliminar esta plantilla</button> <button className={BTN2} disabled={ocupado} onClick={() => ok(async () => { await guardarPlantilla({ id: plActual.idReal, nombre: plActual.nombre, asunto, mensaje }); setPropias(await fetchPlantillasPropias()); }, "Plantilla actualizada.")}>✏️ Guardar cambios</button></div>}
            <label className="text-xs font-semibold flex items-center gap-2 mt-3" style={{ color: V.suave }}><input type="checkbox" checked={gmail} onChange={(e) => setGmail(e.target.checked)} /> Abrir el correo en Gmail web (si no, usa tu programa de correo)</label>
          </div>

          <div className="lg:col-span-3 rounded-2xl bg-white p-4" style={CAJA}>
            <div className="flex flex-wrap gap-2 items-end mb-2"><div className="font-bold" style={{ color: V.tinta }}>2 · Estudiantes y acudientes</div>
              <select className={SEL + " ml-auto"} value={gradoId} onChange={(e) => setGradoId(e.target.value)}>{grados.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}</select>
              <input className={SEL} placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="flex gap-2 mb-2 text-xs"><button className={BTN2} onClick={() => setSel(Object.fromEntries(lista.map((e) => [e.id, true])))}>Marcar todos</button><button className={BTN2} onClick={() => setSel({})}>Quitar marcas</button><span className="self-center" style={{ color: V.suave }}>{marcados.length} marcado(s). WhatsApp y correo se abren uno por uno, tú confirmas cada envío.</span></div>
            {lista.map((e) => {
              const l = acu[e.id] || [], a = acudienteDe(e), tel = normalizarTelefono(a?.telefono), mail = correoValido(a?.correo), hecho = enviados[e.id] || [];
              return (
                <div key={e.id} className="border-t py-2" style={{ borderColor: V.borde }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="checkbox" checked={!!sel[e.id]} onChange={(x) => setSel({ ...sel, [e.id]: x.target.checked })} />
                    <span className="font-semibold text-sm flex-1 min-w-[140px]" style={{ color: V.tinta }}>{e.nombre}{hecho.length > 0 && <span className="ml-2 text-[11px] font-bold" style={{ color: V.verde }}>✓ enviado</span>}</span>
                    {l.length > 0 ? <select className={SEL + " !text-xs"} value={a?.clave || ""} onChange={(x) => setElegido({ ...elegido, [e.id]: x.target.value })}>{l.map((x) => <option key={x.clave} value={x.clave}>{x.parentesco}: {x.nombre}</option>)}</select> : <span className="text-[11px]" style={{ color: V.ambar }}>Sin acudiente registrado</span>}
                  </div>
                  {sel[e.id] && (
                    <div className="mt-1.5 pl-6">
                      <div className="text-[11px] whitespace-pre-line rounded-lg p-2 mb-1.5" style={{ background: V.menta, color: V.tinta, maxHeight: 110, overflow: "auto" }}>{textoPara(e).mensaje}</div>
                      <div className="flex gap-1.5 flex-wrap items-center">
                        <button className={BTN} style={{ background: "#1f8f4e" }} disabled={!tel || !mensaje.trim()} onClick={() => enviar(e, "whatsapp")} title={tel ? "" : "Falta un celular válido"}>WhatsApp</button>
                        <button className={BTN} style={{ background: V.verde }} disabled={!mail || !mensaje.trim()} onClick={() => enviar(e, "correo")} title={mail ? "" : "Falta un correo válido"}>Correo</button>
                        <button className={BTN2} disabled={!mensaje.trim()} onClick={() => enviar(e, "copiar")}>Copiar</button>
                        <span className="text-[11px]" style={{ color: V.suave }}>{a ? `${tel ? "+" + tel : "sin celular válido"} · ${mail ? a.correo : "sin correo válido"}` : "—"}</span>
                      </div>
                    </div>
                  )}
                </div>);
            })}
            {lista.length === 0 && <p className="text-xs" style={{ color: V.suave }}>No hay estudiantes en este grupo.</p>}
          </div>
        </div>
      )}

      {vista === "historial" && (
        <div className="rounded-2xl bg-white p-4 overflow-x-auto" style={CAJA}>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs" style={{ color: V.suave }}><th className="py-1 pr-2">Fecha</th><th>Estudiante</th><th>Acudiente</th><th>Canal</th><th>Mensaje</th><th /></tr></thead>
            <tbody>
              {historial.map((h) => (
                <tr key={h.id} className="border-t align-top" style={{ borderColor: V.borde }}>
                  <td className="py-2 pr-2 whitespace-nowrap">{new Date(h.creado_en).toLocaleString("es-CO", { dateStyle: "short", timeStyle: "short" })}</td>
                  <td className="pr-2">{h.estudiantes?.nombre || "—"}</td><td className="pr-2">{h.acudiente || "—"}</td><td className="pr-2">{{ whatsapp: "WhatsApp", correo: "Correo", copiado: "Copiado" }[h.canal]}</td>
                  <td className="text-xs whitespace-pre-line max-w-md" style={{ color: V.suave }}>{h.asunto && <b>{h.asunto}<br /></b>}{h.mensaje.length > 220 ? h.mensaje.slice(0, 220) + "…" : h.mensaje}</td>
                  <td className="text-right"><button className={BTN2} style={{ color: V.rojo }} disabled={ocupado} onClick={() => quitarEnvio(h)}>🗑️</button></td>
                </tr>))}
              {historial.length === 0 && <tr><td colSpan={6} className="py-4 text-xs" style={{ color: V.suave }}>Todavía no has enviado comunicados.</td></tr>}
            </tbody>
          </table>
          <p className="text-[11px] mt-2" style={{ color: V.suave }}>El historial guarda lo que abriste para enviar. CÓDICE no puede confirmar que el acudiente lo recibió.</p>
        </div>
      )}
    </div>
  );
}
