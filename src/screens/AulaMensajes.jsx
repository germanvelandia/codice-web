import React, { useEffect, useMemo, useState } from "react";
import { listarDocs, guardarDoc, borrarDoc, mensajeError, copiar } from "../lib/aulaApi";

const AMARILLO = "#FFFD74";
const TONOS = { calido: "Cálido", formal: "Formal", breve: "Breve" };
const SIT = {
  felicitacion: { t: "🎉 Felicitación", ph: "Ej.: participó con mucha seguridad en la exposición de hoy",
    es: { c: "{n}: {d}. ¡Felicitaciones!", l: "Quiero compartirles una buena noticia: {d}. Me alegra mucho el esfuerzo de {n} y quería que lo supieran en casa." },
    en: { c: "{n}: {d}. Congratulations!", l: "I want to share some good news: {d}. I am so pleased with {n}'s effort and wanted you to know at home." } },
  tarea: { t: "📚 Tarea pendiente", ph: "Ej.: falta la reseña del libro, que se entregaba el lunes",
    es: { c: "Recordatorio: {n} tiene pendiente {d}. Gracias por apoyarlo(a) en casa.", l: "Les escribo para recordarles que {n} tiene pendiente lo siguiente: {d}. Con un poco de apoyo en casa, estoy seguro de que puede ponerse al día. Cualquier duda, con gusto la resolvemos." },
    en: { c: "Reminder: {n} is missing {d}. Thank you for your support at home.", l: "I am writing to remind you that {n} is missing the following: {d}. With a little support at home, I am confident {n} can catch up. Please let me know if you have any questions." } },
  junta: { t: "📅 Recordatorio de junta", ph: "Ej.: jueves 14 de marzo a las 6:00 p. m., salón 204",
    es: { c: "Recordatorio de reunión de familias: {d}. ¡Los esperamos!", l: "Les recuerdo la reunión de familias: {d}. Será una buena oportunidad para conversar sobre el avance de {n} y resolver sus dudas. Su presencia es muy importante." },
    en: { c: "Family meeting reminder: {d}. We hope to see you!", l: "This is a reminder of our family meeting: {d}. It will be a good chance to talk about {n}'s progress and answer your questions. Your presence is very important." } },
  excursion: { t: "🚌 Excursión", ph: "Ej.: visita al museo el 20 de abril; salida 7:30 a. m.; llevar autorización firmada",
    es: { c: "Salida pedagógica de {n}: {d}. Por favor, devuelvan la autorización firmada.", l: "Les informo sobre una salida pedagógica en la que participará {n}: {d}. Les pido revisar los detalles y devolver la autorización firmada a tiempo. Si tienen preguntas, estoy a su disposición." },
    en: { c: "Field trip for {n}: {d}. Please return the signed permission slip.", l: "I am writing about a field trip {n} will join: {d}. Please review the details and return the signed permission slip on time. I am happy to answer any questions." } },
  conducta: { t: "🤝 Cambio de conducta", ph: "Ej.: esta semana ha estado distraído en clase; quisiera conversar con ustedes",
    es: { c: "Quisiera hablar con ustedes sobre {n}: {d}. ¿Cuándo podemos conversar?", l: "Quisiera conversar con ustedes sobre un cambio que he notado en {n}: {d}. Mi intención es acompañarlo(a) y trabajar juntos para que se sienta bien en el colegio. ¿Podemos encontrar un momento para hablar?" },
    en: { c: "I would like to talk with you about {n}: {d}. When could we speak?", l: "I would like to talk with you about a change I have noticed in {n}: {d}. My goal is to support {n} and work together so they feel good at school. Could we find a time to talk?" } },
  libre: { t: "✍️ Situación libre", ph: "Escribe aquí el mensaje que quieres comunicar",
    es: { c: "Sobre {n}: {d}.", l: "Les escribo en relación con {n}: {d}. Gracias por su atención y su apoyo." },
    en: { c: "About {n}: {d}.", l: "I am writing about {n}: {d}. Thank you for your attention and support." } },
};
const SALUDO = { es: { calido: "Hola, familia de {n}:", formal: "Estimada familia de {n}:", breve: "Buen día, familia de {n}." }, en: { calido: "Hello, {n}'s family,", formal: "Dear family of {n},", breve: "Hi, {n}'s family." } };
const CIERRE = { es: { calido: "Con mucho cariño,", formal: "Cordialmente,", breve: "Gracias." }, en: { calido: "Warmly,", formal: "Sincerely,", breve: "Thank you," } };
const EXTRA = { es: { calido: "Gracias por ser parte de este camino con nosotros.", formal: "Agradezco de antemano su atención.", breve: "" }, en: { calido: "Thank you for being part of this journey with us.", formal: "I thank you in advance for your attention.", breve: "" } };
const sust = (t, n, d) => t.replaceAll("{n}", n).replaceAll("{d}", d.replace(/[.!\s]+$/, ""));

function generar(sit, tono, nombre, det, docente, idioma) {
  const n = nombre.trim() || "[nombre]", d = det.trim() || "[escribe el detalle]", firma = docente.trim() || "[tu nombre]";
  const s = SIT[sit][idioma];
  const corto = sust(s.c, n, d);
  const largo = [sust(SALUDO[idioma][tono], n, d), "", sust(s.l, n, d) + (EXTRA[idioma][tono] ? " " + EXTRA[idioma][tono] : ""), "", CIERRE[idioma][tono], firma].join("\n");
  return { corto: tono === "breve" ? corto : `${corto}`, largo };
}

// Mensajes para familias en español e inglés, con plantillas escritas por ti. No se envía nada: tú copias y pegas.
export function AulaMensajes() {
  const [sit, setSit] = useState("felicitacion"), [tono, setTono] = useState("calido"), [nombre, setNombre] = useState(""), [det, setDet] = useState(""), [docente, setDocente] = useState(() => { try { return localStorage.getItem("codice_aula_firma") || ""; } catch (_) { return ""; } });
  const [favs, setFavs] = useState(null), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [nomFav, setNomFav] = useState("");
  const cargar = async () => { try { setFavs(await listarDocs("mensaje")); setErr(""); } catch (e) { setErr(mensajeError(e)); setFavs([]); } };
  useEffect(() => { cargar(); }, []);
  useEffect(() => { try { localStorage.setItem("codice_aula_firma", docente.slice(0, 60)); } catch (_) { /* sin almacenamiento */ } }, [docente]);
  const es = useMemo(() => generar(sit, tono, nombre, det, docente, "es"), [sit, tono, nombre, det, docente]);
  const en = useMemo(() => generar(sit, tono, nombre, det, docente, "en"), [sit, tono, nombre, det, docente]);
  const cop = async (t, que) => setMsg((await copiar(t)) ? `Copiado: ${que}.` : "No se pudo copiar; selecciona el texto manualmente.");
  const guardarFav = async () => { try { await guardarDoc("mensaje", { nombre: nomFav.trim() || SIT[sit].t.replace(/^\S+\s/, ""), datos: { sit, tono, det: det.slice(0, 600) } }); setNomFav(""); setMsg("Plantilla guardada."); cargar(); } catch (e) { setErr(mensajeError(e)); } };
  const usar = (f) => { setSit(f.datos.sit in SIT ? f.datos.sit : "libre"); setTono(f.datos.tono in TONOS ? f.datos.tono : "calido"); setDet(String(f.datos.det || "")); setMsg("Plantilla cargada: cambia el nombre del estudiante."); };

  const Caja = ({ titulo, texto, que }) => (
    <div className="rounded-2xl border-2 border-black bg-white p-3 flex flex-col gap-2">
      <div className="flex items-center gap-2"><b className="text-sm">{titulo}</b><button onClick={() => cop(texto, que)} className="ml-auto rounded-lg bg-black text-[#FFFD74] font-bold text-sm px-3 py-1.5">Copiar</button></div>
      <pre className="whitespace-pre-wrap text-sm font-sans leading-relaxed">{texto}</pre>
    </div>
  );
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-extrabold">💌 Mensajes para las familias</h2>
      <div className="rounded-2xl border-2 border-black p-3 text-sm font-bold" style={{ background: AMARILLO }}>🔒 No incluyas información sensible del estudiante (salud, situación familiar, diagnósticos, notas con nombre completo). Usa solo el nombre de pila y los datos necesarios.</div>
      {err && <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm p-2">{err}</p>}
      <div className="grid gap-3 lg:grid-cols-[360px_1fr]">
        <div className="space-y-2">
          <label className="text-sm font-bold block">Situación<select value={sit} onChange={(e) => setSit(e.target.value)} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal">{Object.entries(SIT).map(([k, v]) => <option key={k} value={k}>{v.t}</option>)}</select></label>
          <div className="flex gap-1.5">{Object.entries(TONOS).map(([k, t]) => <button key={k} onClick={() => setTono(k)} className={`flex-1 rounded-xl border-2 border-black py-2 font-bold ${tono === k ? "bg-black text-[#FFFD74]" : "bg-white"}`}>{t}</button>)}</div>
          <label className="text-sm font-bold block">Nombre de pila del estudiante<input value={nombre} maxLength={30} onChange={(e) => setNombre(e.target.value)} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
          <label className="text-sm font-bold block">Detalles<textarea value={det} maxLength={600} rows={4} onChange={(e) => setDet(e.target.value)} placeholder={SIT[sit].ph} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
          <label className="text-sm font-bold block">Tu nombre (firma)<input value={docente} maxLength={60} onChange={(e) => setDocente(e.target.value)} className="block w-full rounded-xl border border-slate-300 px-3 py-2 mt-1 font-normal" /></label>
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-1.5">
            <b className="text-sm">⭐ Plantillas favoritas</b>
            <div className="flex gap-1.5"><input value={nomFav} maxLength={60} onChange={(e) => setNomFav(e.target.value)} placeholder="Nombre de la plantilla" className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2 py-1.5 text-sm" /><button onClick={guardarFav} className="rounded-lg bg-black text-[#FFFD74] font-bold text-sm px-3">Guardar</button></div>
            {favs === null ? <p className="text-xs text-slate-500">Cargando…</p> : !favs.length ? <p className="text-xs text-slate-500">Guarda la situación, el tono y los detalles actuales para reutilizarlos.</p> : favs.map((f) => (
              <div key={f.id} className="flex items-center gap-1.5 text-sm"><button onClick={() => usar(f)} className="flex-1 min-w-0 text-left truncate font-bold hover:underline">{f.nombre}</button><button onClick={async () => { try { await borrarDoc(f.id); cargar(); } catch (e) { setErr(mensajeError(e)); } }} aria-label={`Borrar ${f.nombre}`} className="text-rose-600 px-1">🗑</button></div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          {msg && <p className="text-sm font-bold" aria-live="polite">{msg}</p>}
          <div className="grid gap-3 md:grid-cols-2">
            <Caja titulo="🇨🇴 Español · corto (texto)" texto={es.corto} que="español corto" />
            <Caja titulo="🇺🇸 English · short (text)" texto={en.corto} que="inglés corto" />
            <Caja titulo="🇨🇴 Español · completo (correo)" texto={es.largo} que="español completo" />
            <Caja titulo="🇺🇸 English · full (email)" texto={en.largo} que="inglés completo" />
          </div>
          <p className="text-xs text-slate-500">Son plantillas con tu detalle insertado: léelas y ajústalas con tu voz antes de enviar. Si hay concordancia de género (“listo/a”), corrígela al pegar.</p>
        </div>
      </div>
    </div>
  );
}
export default AulaMensajes;
