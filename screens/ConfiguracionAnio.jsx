import React, { useEffect, useState } from "react";
import * as api from "../lib/api";
import { fetchConfigAnio, guardarConfigAnio, validarConfig, CONFIG_BASE } from "../lib/configAnio";

const V = { tinta: "#1d2925", suave: "#6d7b75", borde: "#e1e8e4", verde: "#17483d", menta: "#e8f1ed" };
const CAJA = { border: `1px solid ${V.borde}`, boxShadow: "0 8px 24px rgba(24,55,43,.06)" };
const inp = "text-sm rounded-lg px-3 py-2 bg-white outline-none w-full";
const inpS = { border: `1px solid ${V.borde}` };

const Tarjeta = ({ paso, titulo, texto, children }) => (
  <div className="bg-white rounded-xl p-4 mb-4" style={CAJA}>
    <div className="flex items-center gap-2 mb-1">
      <span className="w-6 h-6 rounded-full grid place-items-center text-xs font-bold text-white" style={{ background: V.verde }}>{paso}</span>
      <h3 className="font-bold text-[15px]" style={{ color: V.tinta }}>{titulo}</h3>
    </div>
    <p className="text-xs mb-3" style={{ color: V.suave }}>{texto}</p>
    {children}
  </div>
);

export function VistaConfiguracionAnio({ onIrA, institucion: institucionProp, onEditarInstitucion }) {
  const [instData, setInstData] = useState(institucionProp || null);
  const [instError, setInstError] = useState("");
  // La pantalla lee la institución por su cuenta (y se refresca al cerrar el formulario de edición).
  const cargarInst = () => api.fetchInstitucion().then((d) => { setInstData(d); setInstError(""); }).catch((e) => setInstError(e.message || "No se pudo leer."));
  useEffect(() => { cargarInst(); }, [institucionProp]);
  const institucion = instData || institucionProp;
  const [c, setC] = useState({ ...CONFIG_BASE });
  const [anioEsc, setAnioEsc] = useState({ fecha_inicio: "", fecha_fin: "" });
  const [cargando, setCargando] = useState(true);
  const [msg, setMsg] = useState(null); // {tipo, texto}
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    Promise.all([fetchConfigAnio(), api.fetchAnioEscolar()]).then(([cfg, ae]) => {
      setC(cfg); setAnioEsc({ fecha_inicio: ae.fecha_inicio || "", fecha_fin: ae.fecha_fin || "" });
    }).finally(() => setCargando(false));
  }, []);

  const setP = (i, k, v) => setC({ ...c, periodos: c.periodos.map((p, j) => (j === i ? { ...p, [k]: v } : p)) });
  const nuevoSet = (n) => Array.from({ length: n }, (_, i) => ({ n: i + 1, nombre: `Periodo ${i + 1}`, inicio: "", fin: "", peso: Math.round(100 / n) }));
  const repartir = (ps) => { const n = ps.length; return ps.map((p, i) => ({ ...p, peso: i === n - 1 ? 100 - Math.floor(100 / n) * (n - 1) : Math.floor(100 / n) })); };
  const desdePeriodos = () => {
    const ini = c.periodos.map((p) => p.inicio).filter(Boolean).sort()[0], fin = c.periodos.map((p) => p.fin).filter(Boolean).sort().slice(-1)[0];
    setAnioEsc({ fecha_inicio: ini || "", fecha_fin: fin || "" });
  };
  const errores = validarConfig(c);
  const sumaPesos = c.periodos.reduce((t, p) => t + (Number(p.peso) || 0), 0);

  const guardar = async () => {
    setGuardando(true); setMsg(null);
    try {
      await guardarConfigAnio(c);
      await api.guardarAnioEscolar({ fecha_inicio: anioEsc.fecha_inicio || null, fecha_fin: anioEsc.fecha_fin || null });
      setMsg({ tipo: "ok", texto: "Configuración guardada." });
    } catch (e) {
      setMsg({ tipo: "error", texto: /does not exist|relation/i.test(e.message || "") ? "Falta ejecutar el SQL 167 en Supabase." : e.message });
    } finally { setGuardando(false); }
  };

  if (cargando) return <p className="text-sm" style={{ color: V.suave }}>Cargando…</p>;
  return (
    <div className="max-w-3xl">
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: V.tinta }}>Configuración del año</h2>
        <p className="text-sm" style={{ color: V.suave }}>Es el primer paso: aquí defines los periodos y las reglas que usan el Inicio, la asistencia y los informes.</p>
      </div>

      <Tarjeta paso="★" titulo="Datos de la institución" texto="Aparecen en el encabezado de las actas y planillas impresas.">
        <div className="flex items-start gap-3">
          {institucion?.logo_url ? <img src={institucion.logo_url} alt="Logo" className="w-14 h-14 object-contain rounded-lg shrink-0" style={{ border: `1px solid ${V.borde}` }} /> : null}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold" style={{ color: V.tinta }}>{institucion?.nombre || "Sin datos todavía"}</div>
            <div className="text-xs" style={{ color: V.suave }}>{[institucion?.ciclo, institucion?.anio].filter(Boolean).join(" · ")}</div>
          </div>
          {onEditarInstitucion
            ? <button onClick={onEditarInstitucion} className="text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0" style={{ border: `1px solid ${V.borde}` }}>Editar</button>
            : <span className="text-xs shrink-0" style={{ color: V.suave }}>Los edita el administrador</span>}
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 mt-3 text-xs">
          {[["Resolución de licencia", institucion?.resolucion], ["Código DANE", institucion?.codigo_dane], ["Código ICFES", institucion?.codigo_icfes], ["Dirección", institucion?.direccion], ["Teléfono", institucion?.telefono], ["Correo", institucion?.correo]].map(([t, v]) => (
            <div key={t} className="min-w-0"><dt style={{ color: V.suave }}>{t}</dt><dd className="font-semibold break-words" style={{ color: V.tinta }}>{v || "—"}</dd></div>
          ))}
        </dl>
        {instError && <p className="text-xs mt-2" style={{ color: "#b42318" }}>No se pudieron leer los datos: {instError}</p>}
      </Tarjeta>

      <Tarjeta paso="1" titulo="Año lectivo" texto="Las fechas limitan el calendario, las clases de hoy y el aviso de cierre de año.">
        <div className="grid grid-cols-3 gap-2 items-end">
          <label className="text-[11px]" style={{ color: V.suave }}>Año<input type="number" className={inp} style={inpS} value={c.anio || ""} onChange={(e) => setC({ ...c, anio: e.target.value })} /></label>
          <label className="text-[11px]" style={{ color: V.suave }}>Inicio de clases<input type="date" className={inp} style={inpS} value={anioEsc.fecha_inicio} onChange={(e) => setAnioEsc({ ...anioEsc, fecha_inicio: e.target.value })} /></label>
          <label className="text-[11px]" style={{ color: V.suave }}>Fin del año escolar<input type="date" className={inp} style={inpS} value={anioEsc.fecha_fin} onChange={(e) => setAnioEsc({ ...anioEsc, fecha_fin: e.target.value })} /></label>
        </div>
        {c.periodos.length > 0 && <button onClick={desdePeriodos} className="mt-2 text-xs font-semibold underline" style={{ color: V.verde }}>Tomar inicio y fin desde los periodos</button>}
      </Tarjeta>

      <Tarjeta paso="2" titulo="Periodos académicos" texto="Fechas y peso de cada periodo (el peso es su participación en la nota definitiva del año; deben sumar 100 %).">
        {c.periodos.length === 0 ? (
          <div className="flex flex-wrap gap-2 items-center"><span className="text-sm" style={{ color: V.suave }}>¿Cuántos periodos tiene tu año?</span>
            {[3, 4].map((n) => <button key={n} onClick={() => setC({ ...c, periodos: nuevoSet(n) })} className="text-sm font-semibold px-4 py-2 rounded-lg" style={{ border: `1px solid ${V.borde}` }}>{n} periodos</button>)}</div>
        ) : (
          <>
            <div className="grid gap-2">
              {c.periodos.map((p, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <input className={`${inp} col-span-12 sm:col-span-3`} style={inpS} value={p.nombre} maxLength={60} onChange={(e) => setP(i, "nombre", e.target.value)} />
                  <input type="date" className={`${inp} col-span-5 sm:col-span-3`} style={inpS} value={p.inicio || ""} onChange={(e) => setP(i, "inicio", e.target.value)} />
                  <input type="date" className={`${inp} col-span-5 sm:col-span-3`} style={inpS} value={p.fin || ""} onChange={(e) => setP(i, "fin", e.target.value)} />
                  <div className="col-span-2 sm:col-span-3 flex items-center gap-1"><input type="number" min="0" max="100" className={inp} style={inpS} value={p.peso} onChange={(e) => setP(i, "peso", e.target.value)} /><span className="text-xs" style={{ color: V.suave }}>%</span></div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
              <span style={{ color: Math.round(sumaPesos) === 100 ? "#236858" : "#b42318", fontWeight: 700 }}>Suma de pesos: {sumaPesos} %</span>
              <button onClick={() => setC({ ...c, periodos: repartir(c.periodos) })} className="underline" style={{ color: V.verde }}>Repartir en partes iguales</button>
              {c.periodos.length < 6 && <button onClick={() => setC({ ...c, periodos: repartir([...c.periodos, { n: c.periodos.length + 1, nombre: `Periodo ${c.periodos.length + 1}`, inicio: "", fin: "", peso: 0 }]) })} className="underline" style={{ color: V.verde }}>+ Agregar periodo</button>}
              <button onClick={() => setC({ ...c, periodos: repartir(c.periodos.slice(0, -1)) })} className="underline" style={{ color: "#b42318" }}>Quitar el último</button>
            </div>
          </>
        )}
      </Tarjeta>

      <Tarjeta paso="3" titulo="Reglas de asistencia" texto="Con estas reglas CÓDICE calcula la alerta de fallas de cada estudiante. Las faltas justificadas (FJ) no cuentan.">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11px]" style={{ color: V.suave }}>Límite de fallas injustificadas (% de las sesiones)
            <div className="flex items-center gap-1 mt-1"><input type="number" min="1" max="100" className={inp} style={inpS} value={c.limite_fallas_pct} onChange={(e) => setC({ ...c, limite_fallas_pct: e.target.value })} /><span className="text-xs">%</span></div></label>
          <label className="text-[11px]" style={{ color: V.suave }}>Retardos que equivalen a 1 falta
            <input type="number" min="1" max="20" className={`${inp} mt-1`} style={inpS} value={c.retardos_por_falla} onChange={(e) => setC({ ...c, retardos_por_falla: e.target.value })} /></label>
        </div>
        <p className="text-[11px] mt-2" style={{ color: V.suave }}>Verde: por debajo del 70 % del límite · Amarillo: cerca del límite · Rojo: igual o por encima del límite.</p>
      </Tarjeta>

      <Tarjeta paso="4" titulo="Calificaciones" texto="La escala de valoración, la nota aprobatoria y las categorías con porcentajes se definen por materia, en Calificaciones.">
        <button onClick={() => onIrA?.("calificaciones")} className="text-xs font-semibold px-3 py-1.5 rounded-lg" style={{ border: `1px solid ${V.borde}` }}>Ir a Calificaciones →</button>
      </Tarjeta>

      {(errores.length > 0 || msg) && (
        <div className="mb-3 text-sm rounded-lg px-3 py-2" style={msg?.tipo === "ok" ? { background: "#e8f5ee", color: "#17483d" } : { background: "#fdecea", color: "#b42318" }}>
          {msg ? msg.texto : errores[0]}
        </div>
      )}
      <button disabled={guardando || errores.length > 0} onClick={guardar} className="text-sm font-semibold px-5 py-2.5 rounded-lg text-white disabled:opacity-50" style={{ background: V.verde }}>{guardando ? "Guardando…" : "Guardar configuración"}</button>
    </div>
  );
}
