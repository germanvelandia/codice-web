// Plan de clase en formato formal (igual al PLAN_CLASE del Excel). Sirve para vista previa y para imprimir/PDF.
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";
import { fechaCo, diaDe } from "./FiltroPlan";
import { infoEstado } from "../lib/planAcademicoApi";

const F = { fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" };
const th = { textAlign: "left", fontWeight: 700, padding: "4px 8px", background: "#e8f1ed", border: "1px solid #b9cbc3", width: 150, verticalAlign: "top", fontSize: 11.5 };
const td = { padding: "4px 8px", border: "1px solid #b9cbc3", verticalAlign: "top", fontSize: 11.5, whiteSpace: "pre-line", lineHeight: 1.4 };

const Fila = ({ t, v }) => <tr><th style={th}>{t}</th><td style={td}>{v || "—"}</td></tr>;

export function HojaPlanClase({ institucion, docente, asignatura, anio, clase, eje, puesta, primera }) {
  const hora = puesta?.hora ? `${puesta.hora}` : "";
  return (
    <div style={{ ...F, pageBreakBefore: primera ? "auto" : "always", marginBottom: 18 }}>
      <EncabezadoHoja institucion={institucion} titulo={`PLAN DE CLASE · AÑO LECTIVO ${anio || ""}`} />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>
          <tr><th style={th}>Docente</th><td style={td}>{docente}</td><th style={th}>Asignatura</th><td style={td}>{asignatura}</td></tr>
          <tr><th style={th}>Grupo</th><td style={td}>{puesta?.curso_id || "—"}</td><th style={th}>Período · Semana</th><td style={td}>P{clase.periodo}{clase.semana ? ` · Semana ${clase.semana}` : ""}</td></tr>
          <tr><th style={th}>Fecha</th><td style={td}>{puesta?.fecha ? `${diaDe(puesta.fecha)} ${fechaCo(puesta.fecha)}` : "Por programar"}</td><th style={th}>Hora · Duración</th><td style={td}>{[hora, clase.duracion_min ? `${clase.duracion_min} min` : ""].filter(Boolean).join(" · ") || "—"}</td></tr>
        </tbody>
      </table>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>
          <Fila t="Eje / unidad temática" v={eje?.eje} />
          <Fila t="Estándar / competencia" v={eje?.estandar} />
          <Fila t="DBA / aprendizaje esperado" v={eje?.dba} />
          <Fila t="Desempeños" v={[eje?.saber && `SABER: ${eje.saber}`, eje?.hacer && `HACER: ${eje.hacer}`, eje?.ser && `SER: ${eje.ser}`].filter(Boolean).join("\n")} />
          <Fila t="Tema" v={clase.tema} />
          <Fila t="Objetivo de aprendizaje" v={clase.objetivo} />
        </tbody>
      </table>
      <div style={{ fontWeight: 700, fontSize: 12, margin: "6px 0 3px", textTransform: "uppercase", letterSpacing: 0.5 }}>Momentos de la clase</div>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>
          <Fila t="Inicio / exploración" v={clase.inicio} />
          <Fila t="Desarrollo / estructuración" v={clase.desarrollo} />
          <Fila t="Cierre / transferencia" v={clase.cierre} />
          <Fila t="Evaluación / evidencia" v={clase.evaluacion} />
          <Fila t="Recursos" v={clase.recursos} />
          <Fila t="Tarea" v={clase.tarea} />
          <Fila t="Ajustes razonables (DUA/PIAR)" v={clase.ajustes} />
        </tbody>
      </table>
      <div className="print-avoid-break">
        <div style={{ fontWeight: 700, fontSize: 12, margin: "6px 0 3px", textTransform: "uppercase", letterSpacing: 0.5 }}>Registro posterior a la clase</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            <Fila t="Estado" v={puesta ? infoEstado(puesta.estado).label : "Sin programar"} />
            <Fila t="Tema desarrollado" v={puesta?.tema_desarrollado} />
            <Fila t="Observaciones" v={puesta?.observaciones} />
            <Fila t="Asistentes / ausentes" v={puesta && (puesta.asistentes != null || puesta.ausentes != null) ? `${puesta.asistentes ?? "—"} / ${puesta.ausentes ?? "—"}` : ""} />
          </tbody>
        </table>
        <div style={{ display: "flex", gap: 40, marginTop: 40, fontSize: 11 }}>
          <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>{docente}</div>
          <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>Coordinación académica</div>
        </div>
      </div>
    </div>
  );
}

// Fila de Excel con el mismo contenido de la hoja formal (para exportar el plan de clase).
export const filasPlanClase = ({ clase, eje, puesta, docente, asignatura }) => [
  ["Docente", docente], ["Asignatura", asignatura], ["Grupo", puesta?.curso_id || ""], ["Período", `P${clase.periodo}`], ["Semana", clase.semana || ""],
  ["Fecha", puesta?.fecha ? fechaCo(puesta.fecha) : ""], ["Hora", puesta?.hora || ""], ["Duración (min)", clase.duracion_min || ""],
  ["Eje / unidad temática", eje?.eje || ""], ["Estándar / competencia", eje?.estandar || ""], ["DBA / aprendizaje esperado", eje?.dba || ""],
  ["Desempeño SABER", eje?.saber || ""], ["Desempeño HACER", eje?.hacer || ""], ["Desempeño SER", eje?.ser || ""],
  ["Tema", clase.tema], ["Objetivo de aprendizaje", clase.objetivo || ""], ["Inicio / exploración", clase.inicio || ""], ["Desarrollo / estructuración", clase.desarrollo || ""],
  ["Cierre / transferencia", clase.cierre || ""], ["Evaluación / evidencia", clase.evaluacion || ""], ["Recursos", clase.recursos || ""], ["Tarea", clase.tarea || ""],
  ["Ajustes razonables (DUA/PIAR)", clase.ajustes || ""], ["Estado", puesta ? infoEstado(puesta.estado).label : "Sin programar"],
  ["Tema desarrollado", puesta?.tema_desarrollado || ""], ["Observaciones", puesta?.observaciones || ""],
  ["Asistentes / ausentes", puesta && (puesta.asistentes != null || puesta.ausentes != null) ? `${puesta.asistentes ?? ""} / ${puesta.ausentes ?? ""}` : ""],
];
