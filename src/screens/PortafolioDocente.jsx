import React, { useEffect, useState } from "react";
import * as api from "../lib/api";
import { fetchConfigAnio } from "../lib/configAnio";
import { fetchIndicadoresPortafolio } from "../lib/portafolioApi";
import { COMPONENTES } from "../lib/evidenciasApi";
import { HistorialReunionesModal, GenerarActaMultipleModal } from "./Actas";

// Portafolio docente: puerta única a las evidencias de tu trabajo que CÓDICE ya guarda.
export function VistaPortafolioDocente({ grados, gradoActivo, onIrA }) {
  const [modal, setModal] = useState(null); // "historial" | "acta"
  const [ind, setInd] = useState(null);
  const [cargandoInd, setCargandoInd] = useState(true);
  useEffect(() => {
    let vivo = true;
    Promise.all([fetchConfigAnio(), api.fetchMisMaterias()])
      .then(([config, materias]) => fetchIndicadoresPortafolio({ grados, materias, config }))
      .then((r) => { if (vivo) setInd(r); })
      .catch(() => {})
      .finally(() => { if (vivo) setCargandoInd(false); });
    return () => { vivo = false; };
    // eslint-disable-next-line
  }, [grados.length]);
  const f1 = (n) => (n == null ? "—" : n.toFixed(1));
  const pc = (n) => (n == null ? "—" : `${Math.round(n)} %`);
  const Dato = ({ titulo, valor, detalle, color }) => (
    <div className="bg-white rounded-xl p-3" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
      <div className="text-[11px]" style={{ color: "#6d7b75" }}>{titulo}</div>
      <div className="text-2xl font-bold leading-tight" style={{ color: color || "#1d2925" }}>{valor}</div>
      {detalle && <div className="text-[11px]" style={{ color: "#6d7b75" }}>{detalle}</div>}
    </div>
  );
  const [gradoActa, setGradoActa] = useState(gradoActivo || grados[0]?.id || "");
  const Tarjeta = ({ icono, titulo, texto, boton, onClick, children }) => (
    <div className="bg-white rounded-xl p-4" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
      <span className="w-10 h-10 rounded-xl grid place-items-center text-xl mb-2" style={{ background: "#e8f1ed" }}>{icono}</span>
      <div className="font-bold text-[15px]" style={{ color: "#1d2925" }}>{titulo}</div>
      <p className="text-xs mt-1 mb-3" style={{ color: "#6d7b75" }}>{texto}</p>
      {children}
      <button onClick={onClick} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#17483d" }}>{boton}</button>
    </div>
  );
  return (
    <div>
      <div className="mb-4">
        <h2 className="text-[22px] font-bold tracking-tight" style={{ color: "#1d2925" }}>Portafolio docente</h2>
        <p className="text-sm" style={{ color: "#6d7b75" }}>Tus evidencias de desempeño: planeaciones, actas, encuestas e informes de impacto.</p>
      </div>
      <h3 className="text-[15px] font-bold mb-2" style={{ color: "#1d2925" }}>Indicadores del año {ind?.anio || ""} <span className="text-xs font-normal" style={{ color: "#6d7b75" }}>(se calculan solos con lo que ya registras)</span></h3>
      {cargandoInd ? <p className="text-sm mb-4" style={{ color: "#6d7b75" }}>Calculando indicadores…</p> : !ind ? <p className="text-sm mb-4" style={{ color: "#b42318" }}>No se pudieron calcular los indicadores.</p> : (
        <>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4 mb-4">
            <Dato titulo="Estudiantes atendidos" valor={ind.estudiantes ?? "—"} detalle={`${ind.asignaturas} asignaturas orientadas`} />
            <Dato titulo="Promedio general de notas" valor={f1(ind.promedioGeneral)} detalle={ind.nNotas ? `${ind.nNotas} notas definitivas` : "sin notas finales aún"} />
            <Dato titulo="% de aprobación" valor={pc(ind.aprobacion)} color={ind.aprobacion == null ? undefined : ind.aprobacion >= 80 ? "#236858" : ind.aprobacion >= 60 ? "#b7791f" : "#b42318"} />
            <Dato titulo="% de asistencia" valor={pc(ind.asistenciaPct)} detalle="presentes y retardos" />
            <Dato titulo="Clases planeadas" valor={ind.clases?.planeadas ?? "—"} />
            <Dato titulo="Clases dictadas" valor={ind.clases?.dictadas ?? "—"} detalle={ind.clases?.pct != null ? `${Math.round(ind.clases.pct)} % de cumplimiento` : undefined} color="#236858" />
            <Dato titulo="Seguimientos (tutorías)" valor={ind.tutorias ?? "—"} detalle={ind.compromisos != null ? `${ind.compromisos} con compromisos` : undefined} />
            <Dato titulo="Estudiantes con PIAR o DUA" valor={ind.piar ?? "—"} detalle="ajustes razonables" />
          </div>
          {ind.matriz && ind.matriz.length > 0 && (
            <div className="bg-white rounded-xl overflow-x-auto mb-5" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
              <table className="w-full text-sm">
                <thead><tr className="text-[11px] uppercase tracking-wide" style={{ color: "#6d7b75" }}><th className="text-left p-3">Promedio por asignatura</th>{Array.from({ length: ind.nPer }, (_, i) => <th key={i} className="p-2">P{i + 1}</th>)}<th className="p-3">Anual</th></tr></thead>
                <tbody>{ind.matriz.map((m) => (
                  <tr key={m.materia.id} style={{ borderTop: "1px solid #e1e8e4" }}>
                    <td className="p-3 font-semibold" style={{ color: "#1d2925" }}>{m.materia.nombre}</td>
                    {Array.from({ length: ind.nPer }, (_, i) => <td key={i} className="p-2 text-center">{f1(m.medias[i + 1])}</td>)}
                    <td className="p-3 text-center font-bold" style={{ color: "#17483d" }}>{f1(m.anual)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
        </>
      )}

      <h3 className="text-[15px] font-bold mb-1" style={{ color: "#1d2925" }}>Evidencias por componente <span className="text-xs font-normal" style={{ color: "#6d7b75" }}>({ind?.evidencias?.total ?? 0} en total)</span></h3>
      <p className="text-xs mb-2" style={{ color: "#6d7b75" }}>Las fotos, documentos y enlaces se guardan en el Banco de evidencias y se asignan a un componente al subirlos.</p>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5 mb-2">
        {COMPONENTES.map((c) => (
          <button key={c.key} onClick={() => onIrA?.("evidencias")} className="bg-white rounded-xl p-3 text-left hover:shadow-md transition" style={{ border: "1px solid #e1e8e4", boxShadow: "0 8px 24px rgba(24,55,43,.06)" }}>
            <div className="text-xl">{c.icono}</div>
            <div className="text-xs font-semibold mt-1 leading-tight" style={{ color: "#1d2925" }}>{c.label}</div>
            <div className="text-2xl font-bold" style={{ color: (ind?.evidencias?.por?.[c.key] || 0) ? "#236858" : "#b9c5bf" }}>{ind?.evidencias?.por?.[c.key] || 0}</div>
          </button>
        ))}
      </div>
      {(ind?.evidencias?.por?.sin || 0) > 0 && <p className="text-xs mb-1" style={{ color: "#b7791f" }}>{ind.evidencias.por.sin} evidencias aún sin componente: edítalas en el Banco de evidencias para clasificarlas.</p>}
      <div className="mb-5"><button onClick={() => onIrA?.("evidencias")} className="text-xs font-semibold px-3 py-1.5 rounded-lg text-white" style={{ background: "#17483d" }}>Abrir Banco de evidencias →</button></div>

      <h3 className="text-[15px] font-bold mb-2" style={{ color: "#1d2925" }}>Otras fuentes de tu portafolio</h3>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
        <Tarjeta icono="🗺️" titulo="Planeaciones realizadas" texto="Unidades y clases planeadas por grado, con su bitácora." boton="Abrir planeaciones" onClick={() => onIrA?.("planeaciones")} />
        <Tarjeta icono="📚" titulo="Guías, módulos y recursos" texto="Material pedagógico que has creado para tus cursos." boton="Abrir biblioteca" onClick={() => onIrA?.("biblioteca")} />
        <Tarjeta icono="🗂️" titulo="Actas y reuniones" texto="Historial de reuniones con estudiantes y acudientes, listo para imprimir." boton="Ver historial" onClick={() => setModal("historial")} />
        <Tarjeta icono="👥" titulo="Acta múltiple por curso" texto="Genera una misma acta para varios estudiantes a la vez." boton="Generar acta" onClick={() => setModal("acta")}>
          <select value={gradoActa} onChange={(e) => setGradoActa(e.target.value)} className="text-xs rounded-lg px-2 py-1.5 border bg-white mb-2 mr-2" style={{ borderColor: "#dce5e0" }}>
            {grados.map((g) => <option key={g.id} value={g.id}>Curso {g.id}</option>)}
          </select>
        </Tarjeta>
        <Tarjeta icono="📊" titulo="Informe de impacto" texto="Evidencia del efecto de CÓDICE en tu clase." boton="Abrir informe" onClick={() => onIrA?.("herr_informe")} />
        <Tarjeta icono="📝" titulo="Encuesta de satisfacción" texto="Lo que opinan tus estudiantes: insumo para tu autoevaluación docente." boton="Abrir encuestas" onClick={() => onIrA?.("herr_encuestas")} />
      </div>
      {modal === "historial" && <HistorialReunionesModal onClose={() => setModal(null)} />}
      {modal === "acta" && <GenerarActaMultipleModal gradoId={gradoActa} grados={grados} onClose={() => setModal(null)} />}
    </div>
  );
}
