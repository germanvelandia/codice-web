// Piezas comunes de la Planeación académica: filtro (asignatura · grado · período), cuadro de texto y estilos.
import React, { useEffect, useMemo, useRef, useState } from "react";
import * as api from "../lib/api";
import { supabase } from "../lib/supabaseClient";
import { fetchConfigAnio } from "../lib/configAnio";
import { nivelYCurso } from "../lib/gamification";
import { periodosDe } from "../lib/calificaciones";

export const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed", ambar: "#b7791f", rojo: "#b42318" };
export const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
export const SEL = "text-sm rounded-lg px-3 py-2 border border-slate-300 bg-white outline-none focus:border-emerald-700";
export const BTN = "text-sm font-bold px-4 py-2 rounded-full text-white disabled:opacity-40";
export const BTN2 = "text-sm font-semibold px-3 py-2 rounded-full border bg-white disabled:opacity-40";
export const hoyISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const fechaCo = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const diaDe = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? DIAS[new Date(+m[1], +m[2] - 1, +m[3]).getDay()] : ""; };

export function useFiltroPlan({ grados = [], gradoActivo, periodoActivo, materiaActiva } = {}) {
  const niveles = useMemo(() => Array.from(new Set(grados.map((g) => nivelYCurso(g.id).nivel))).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)), [grados]);
  const [materias, setMaterias] = useState([]), [materiaId, setMateriaId] = useState(materiaActiva ? String(materiaActiva) : "");
  const [nivel, setNivel] = useState(gradoActivo ? nivelYCurso(gradoActivo).nivel : "");
  const [periodo, setPeriodoRaw] = useState(periodoActivo ? String(periodoActivo) : "1"), [nPer, setNPer] = useState(4);
  const periodoPorDefecto = useRef(true); // el período vigente solo se aplica al abrir; si el usuario o una navegación lo elige, se respeta
  const setPeriodo = (p) => { periodoPorDefecto.current = false; setPeriodoRaw(p); };
  const [institucion, setInstitucion] = useState(null), [docente, setDocente] = useState(""), [anio, setAnio] = useState(new Date().getFullYear());
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [ms, inst, cfg, u] = await Promise.all([api.fetchMisMaterias(), api.fetchInstitucion(), fetchConfigAnio(), supabase.auth.getUser()]);
        setMaterias(ms); setInstitucion(inst); if (cfg?.anio) setAnio(cfg.anio);
        setMateriaId((p) => (p && ms.some((m) => String(m.id) === p) ? p : ms[0] ? String(ms[0].id) : ""));
        const id = u?.data?.user?.id;
        if (id) { const { data } = await supabase.from("profesores").select("nombre").eq("id", id).maybeSingle(); setDocente(data?.nombre || ""); }
      } catch (e) { setError(e.message || "No se pudo cargar."); }
    })();
  }, []);
  useEffect(() => { if (!nivel && niveles[0]) setNivel(niveles[0]); }, [niveles]);
  useEffect(() => {
    if (!materiaId) return;
    api.fetchNotasConfig(materiaId).then((c) => {
      const n = periodosDe(c).length; setNPer(Math.min(6, n));
      if (periodoPorDefecto.current && !periodoActivo && c?.periodo_actual) setPeriodoRaw(String(c.periodo_actual));
      periodoPorDefecto.current = false;
    }).catch(() => {});
  }, [materiaId]);

  const materiaNombre = (id) => materias.find((m) => String(m.id) === String(id))?.nombre || "";
  const cursosDelNivel = grados.filter((g) => nivelYCurso(g.id).nivel === String(nivel));
  return { materias, materiaId, setMateriaId, nivel, setNivel, niveles, periodo, setPeriodo, nPer, institucion, docente, anio, error, setError, materiaNombre, cursosDelNivel, grados };
}

export function BarraFiltro({ f, sinPeriodo, children }) {
  return (
    <div className="rounded-2xl bg-white p-4 mb-4 flex flex-wrap gap-2 items-end" style={CAJA}>
      <label className="text-xs font-semibold" style={{ color: V.suave }}>Asignatura<br />
        <select className={SEL} value={f.materiaId} onChange={(e) => f.setMateriaId(e.target.value)}>
          {f.materias.length === 0 && <option value="">Sin asignaturas</option>}
          {f.materias.map((m) => <option key={m.id} value={String(m.id)}>{m.nombre}</option>)}
        </select></label>
      <label className="text-xs font-semibold" style={{ color: V.suave }}>Grado<br />
        <select className={SEL} value={f.nivel} onChange={(e) => f.setNivel(e.target.value)}>{f.niveles.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
      {!sinPeriodo && (
        <label className="text-xs font-semibold" style={{ color: V.suave }}>Período<br />
          <select className={SEL} value={f.periodo} onChange={(e) => f.setPeriodo(e.target.value)}>
            {Array.from({ length: f.nPer }, (_, i) => String(i + 1)).map((p) => <option key={p} value={p}>Período {p}</option>)}
          </select></label>
      )}
      <div className="flex gap-2 flex-wrap items-end ml-auto">{children}</div>
    </div>
  );
}

// Cuadro de texto de los formularios: etiqueta, ayuda como texto de fondo, contador y botón de sugerencia opcional.
export function CuadroTexto({ campo, valor, onCambio, max = 4000, sugerido }) {
  const v = valor ?? "";
  return (
    <label className={`block ${campo.ancho ? "md:col-span-2" : ""}`}>
      <span className="flex items-center justify-between gap-2 text-xs font-bold mb-1" style={{ color: V.verde }}>
        <span>{campo.t}</span>
        {sugerido && !v && <button type="button" onClick={() => onCambio(sugerido)} className="text-[11px] font-semibold underline" style={{ color: V.suave }}>Usar sugerencia</button>}
      </span>
      {campo.filas === 1 ? (
        <input value={v} maxLength={max} onChange={(e) => onCambio(e.target.value)} placeholder={campo.ayuda} className={SEL + " w-full"} />
      ) : (
        <textarea value={v} maxLength={max} rows={campo.filas} onChange={(e) => onCambio(e.target.value)} placeholder={campo.ayuda} className={SEL + " w-full leading-snug"} style={{ resize: "vertical" }} />
      )}
    </label>
  );
}

export function Aviso({ tipo = "error", children }) {
  if (!children) return null;
  const c = tipo === "error" ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800";
  return <div className={`text-xs border rounded-xl p-2.5 mb-3 ${c}`}>{children}</div>;
}
