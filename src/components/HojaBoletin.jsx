// Hojas imprimibles: boletín descriptivo por estudiante (una o varias asignaturas) y seguimiento PIAR por curso.
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";
import { textoDeBloque } from "../lib/logrosApi";

const F = { fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" };
const th = { textAlign: "left", fontWeight: 700, padding: "3px 6px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10.5 };
const td = { padding: "4px 6px", border: "1px solid #b9cbc3", fontSize: 10.5, verticalAlign: "top" };

// est: { id, nombre, piar, bloques:[...] } — de cargarBoletin. opciones: { mencionarPiar }
export function HojaBoletinEstudiante({ institucion, docente, curso, periodo, anio, est, opciones = {}, primera }) {
  const bloques = est.bloques.filter((b) => b.nota !== "" || b.obs || b.totalIndicadores > 0);
  return (
    <div style={{ ...F, pageBreakBefore: primera ? "auto" : "always" }}>
      <EncabezadoHoja institucion={institucion} titulo="BOLETÍN DESCRIPTIVO" subtitulo={`Período ${periodo} · Año lectivo ${anio}`} />
      <div style={{ fontSize: 11, marginBottom: 8 }}><b>Estudiante:</b> {est.nombre} &nbsp; <b>Curso:</b> {curso} &nbsp; <b>Docente:</b> {docente}</div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={{ ...th, width: "22%" }}>Asignatura</th><th style={{ ...th, width: "13%", textAlign: "center" }}>Desempeño</th><th style={th}>Descripción del proceso</th></tr></thead>
        <tbody>
          {bloques.length === 0 && <tr><td style={td} colSpan={3}>Aún no hay información registrada para este período.</td></tr>}
          {bloques.map((b) => (
            <tr key={b.materiaId} className="print-avoid-break">
              <td style={{ ...td, fontWeight: 700 }}>{b.asignatura}</td>
              <td style={{ ...td, textAlign: "center" }}><b>{b.banda || "—"}</b>{b.nota ? <div>{b.nota}</div> : null}</td>
              <td style={{ ...td, lineHeight: 1.35 }}>{textoDeBloque(est, b, periodo, opciones)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="print-avoid-break" style={{ marginTop: 34, display: "flex", justifyContent: "space-around", fontSize: 10.5 }}>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 170, textAlign: "center" }}>{docente || "Docente"}</div>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 170, textAlign: "center" }}>Acudiente</div>
      </div>
    </div>
  );
}

// estudiantes: de fetchPiarCurso. Solo barreras, ajustes y seguimientos (sin diagnósticos).
export function HojaPiarAula({ institucion, docente, curso, asignatura, anio, estudiantes }) {
  return (
    <div style={F}>
      <EncabezadoHoja institucion={institucion} titulo="AJUSTES RAZONABLES (PIAR) EN EL AULA" subtitulo={`Año lectivo ${anio}`} />
      <div style={{ fontSize: 11, marginBottom: 8 }}><b>Asignatura:</b> {asignatura} &nbsp; <b>Curso:</b> {curso} &nbsp; <b>Docente:</b> {docente}</div>
      <div style={{ fontSize: 9.5, marginBottom: 8, color: "#475569" }}>Documento reservado: contiene información de estudiantes con PIAR. Manéjese con confidencialidad (Ley 1581 de 2012).</div>
      {estudiantes.length === 0 && <div style={{ fontSize: 11 }}>No hay estudiantes con PIAR en este curso.</div>}
      {estudiantes.map((s) => (
        <div key={s.id} className="print-avoid-break" style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, borderBottom: "1px solid #b9cbc3", marginBottom: 4 }}>{s.nombre}</div>
          {s.ajustes.length === 0 ? <div style={{ fontSize: 10.5 }}>Sin ajustes registrados para esta asignatura.</div> : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Barrera</th><th style={th}>Ajuste razonable</th><th style={th}>Apoyo</th><th style={th}>Seguimiento</th></tr></thead>
              <tbody>
                {s.ajustes.map((a) => (
                  <tr key={a.id}>
                    <td style={td}>{a.barrera_identificada || "—"}</td>
                    <td style={td}>{a.descripcion_ajuste || a.objetivo || "—"}</td>
                    <td style={td}>{a.tipo_apoyo || "—"}</td>
                    <td style={td}>{a.seguimientos.length ? a.seguimientos.slice(0, 3).map((x) => <div key={x.id}>{[x.periodo_academico, x.nota].filter(Boolean).join(": ")}{x.requiere_modificacion ? " (requiere modificar)" : ""}</div>) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </div>
  );
}
