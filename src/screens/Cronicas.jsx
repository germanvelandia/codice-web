import React, { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";

// MUNDO 2.0 · CÓDICE: Crónicas de los Ocho Reinos.
// El juego vive en /public/codice_0_2.html (mismo dominio, sin librerías externas) y se incrusta en un marco.
// Con un estudiante, el marco guarda y carga el progreso en Supabase (SQL 180). El id del estudiante sale de ESTE componente,
// nunca del juego, y el servidor vuelve a validar la sesión en cada llamada. Sin estudiante (modo docente) solo se guarda en el navegador.
export default function Cronicas({ estudianteInfo, docente = false }) {
  const marco = useRef(null), ifr = useRef(null), [lleno, setLleno] = useState(false);
  const estId = estudianteInfo?.id ?? null;
  const idSeg = estId ? String(estId).replace(/[^0-9a-zA-Z_-]/g, "").slice(0, 24) : docente ? "docente" : "";
  const nombre = estudianteInfo?.nombre ? String(estudianteInfo.nombre).split(" ")[0].slice(0, 16) : docente ? "Profe" : "";
  const src = `/codice_0_2.html?id=${encodeURIComponent(idSeg)}&nombre=${encodeURIComponent(nombre)}${estId ? "&nube=1" : ""}`;

  useEffect(() => {
    if (!estId) return undefined;
    const alMensaje = async (e) => {
      if (e.origin !== window.location.origin || !ifr.current || e.source !== ifr.current.contentWindow) return;
      const m = e.data; if (!m || m.fuente !== "codice02" || typeof m.id !== "string") return;
      const responder = (r) => { try { e.source.postMessage({ fuente: "codice02-padre", id: m.id, ...r }, window.location.origin); } catch (_) { /* la ventana se cerró */ } };
      try {
        if (m.tipo === "cargar") {
          const { data, error } = await supabase.rpc("cronicas_cargar", { p_est: estId }); if (error) throw error;
          responder({ ok: true, datos: data || null });
        } else if (m.tipo === "guardar") {
          const { data, error } = await supabase.rpc("cronicas_guardar", { p_est: estId, p_datos: m.datos }); if (error) throw error;
          responder({ ok: true, guardado: data !== false });
        }
      } catch (er) { responder({ ok: false, error: String(er?.message || "error").slice(0, 120) }); }
    };
    window.addEventListener("message", alMensaje); return () => window.removeEventListener("message", alMensaje);
  }, [estId]);

  const pantalla = async () => {
    const e = marco.current; if (!e) return;
    try { if (document.fullscreenElement) { await document.exitFullscreen(); setLleno(false); } else { await e.requestFullscreen(); setLleno(true); } } catch (_) { /* el navegador no lo permite */ }
  };
  return (
    <div className="w-full max-w-5xl mx-auto space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-extrabold">🗺️ Mundo 2.0 · Crónicas de los Ocho Reinos <span className="text-xs font-semibold text-violet-600">Bosque de la Empatía</span></h2>
        <button onClick={pantalla} className="ml-auto rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-sm font-bold">{lleno ? "Salir de pantalla completa" : "⛶ Pantalla completa"}</button>
      </div>
      <div ref={marco} className="w-full bg-black rounded-2xl overflow-hidden border border-slate-300" style={{ aspectRatio: "16 / 9" }}>
        <iframe ref={ifr} title="CÓDICE — Crónicas de los Ocho Reinos" src={src} className="w-full h-full border-0" allow="fullscreen" sandbox="allow-scripts allow-same-origin" />
      </div>
      <p className="text-xs text-slate-500">Flechas o WASD para moverte · E para interactuar · I mochila · B bestiario · J diario · M mapa. En el celular, gíralo en horizontal.{estId ? " Tu progreso se guarda en tu cuenta." : " Modo prueba: el progreso queda solo en este navegador."}</p>
    </div>
  );
}
