import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "./supabaseClient";

// Documentos del Aula (SQL 181). Cada docente solo ve los suyos: lo garantiza la política RLS del servidor.
export const faltaSQL = (e) => /aula_docs|schema cache|42P01|PGRST205/i.test(String(e?.message || e || ""));
export const mensajeError = (e) => (faltaSQL(e) ? "Falta correr el SQL 181 en Supabase." : /tope_alcanzado/.test(String(e?.message || "")) ? "Llegaste al tope de documentos de este tipo. Borra alguno." : String(e?.message || "No se pudo completar.").slice(0, 160));

export async function listarDocs(tipo) {
  const { data, error } = await supabase.from("aula_docs").select("id,clave,nombre,datos,actualizado").eq("tipo", tipo).order("actualizado", { ascending: false }).limit(400);
  if (error) throw error; return data || [];
}
export async function guardarDoc(tipo, { id, clave = "", nombre, datos }) {
  const fila = { tipo, clave, nombre: String(nombre || "Sin nombre").trim().slice(0, 120) || "Sin nombre", datos: datos || {}, actualizado: new Date().toISOString() };
  if (id) { const { error } = await supabase.from("aula_docs").update(fila).eq("id", id); if (error) throw error; return id; }
  const { data, error } = await supabase.from("aula_docs").insert(fila).select("id").single(); if (error) throw error; return data.id;
}
export async function borrarDoc(id) { const { error } = await supabase.from("aula_docs").delete().eq("id", id); if (error) throw error; }
export async function leerPorClave(tipo, clave) {
  const { data, error } = await supabase.from("aula_docs").select("id,datos").eq("tipo", tipo).eq("clave", clave).maybeSingle();
  if (error) throw error; return data;
}

// Estado que se carga por clave y se guarda solo, unos instantes después del último cambio.
// Nunca guarda antes de haber leído (así no pisa lo que ya existe).
export function useDocClave(tipo, clave, nombre, inicial) {
  const [datos, setDatos] = useState(null), [estado, setEstado] = useState("cargando");
  const idRef = useRef(null), listo = useRef(false), t = useRef(null), ultimo = useRef(null), ini = useRef(inicial);
  useEffect(() => {
    let vivo = true; listo.current = false; setDatos(null); setEstado("cargando"); idRef.current = null;
    if (!clave) return undefined;
    leerPorClave(tipo, clave).then((r) => { if (!vivo) return; idRef.current = r?.id || null; setDatos({ ...ini.current, ...(r?.datos || {}) }); listo.current = true; setEstado("listo"); })
      .catch((e) => { if (vivo) { setEstado(faltaSQL(e) ? "sinsql" : "error"); setDatos({ ...ini.current }); } });
    return () => { vivo = false; clearTimeout(t.current); };
  }, [tipo, clave]);
  const cambiar = useCallback((fn) => {
    setDatos((d) => { const n = typeof fn === "function" ? fn(d) : fn; ultimo.current = n; return n; });
    if (!listo.current) return;
    clearTimeout(t.current); setEstado("guardando");
    t.current = setTimeout(async () => {
      try { idRef.current = await guardarDoc(tipo, { id: idRef.current, clave, nombre, datos: ultimo.current }); setEstado("guardado"); }
      catch (e) { setEstado(faltaSQL(e) ? "sinsql" : "error"); }
    }, 700);
  }, [tipo, clave, nombre]);
  return [datos, cambiar, estado];
}

export const aviso = { cargando: "Cargando…", listo: "", guardando: "Guardando…", guardado: "✓ Guardado", error: "No se pudo guardar", sinsql: "Falta correr el SQL 181 en Supabase" };

// utilidades compartidas
export const azar = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export function mezclar(lista) { const a = [...lista]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function sonido(tipo = "tick") {
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = (sonido.c = sonido.c || new C()); if (c.state === "suspended") c.resume();
    const nota = (f, ini, dur, vol = 0.15) => { const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(vol, c.currentTime + ini); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + ini + dur); o.connect(g); g.connect(c.destination); o.start(c.currentTime + ini); o.stop(c.currentTime + ini + dur + 0.02); };
    if (tipo === "tick") nota(700 + Math.random() * 200, 0, 0.05, 0.08);
    else if (tipo === "ok") { nota(523, 0, 0.15); nota(659, 0.12, 0.15); nota(784, 0.24, 0.3); }
    else if (tipo === "fin") [0, 0.35, 0.7, 1.05].forEach((s, i) => { nota(880, s, 0.25, 0.25); nota(1175, s + 0.1, 0.2, 0.18); });
    else if (tipo === "pop") nota(440, 0, 0.12, 0.12);
  } catch (_) { /* sin audio */ }
}
export const copiar = async (txt) => { try { await navigator.clipboard.writeText(txt); return true; } catch (_) { return false; } };
export const CSS_IMPRIMIR = `@media print{body *{visibility:hidden!important}#aula-imprimir,#aula-imprimir *{visibility:visible!important}#aula-imprimir{position:absolute;left:0;top:0;width:100%;color:#000;background:#fff}.aula-salto{break-before:page}@page{size:letter;margin:14mm}}`;
