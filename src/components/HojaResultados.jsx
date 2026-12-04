// Hoja imprimible de resultados del curso (vista previa e impresión / PDF).
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";

const F = { fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" };
const th = { textAlign: "center", fontWeight: 700, padding: "3px 4px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10, verticalAlign: "middle" };
const td = { padding: "2px 4px", border: "1px solid #b9cbc3", fontSize: 10, textAlign: "center" };
export const n1 = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : Number(v).toFixed(1));

// columnas: [{ t, get(s) }] además de Nº y Estudiante; resumen: {conteo, aprobados, reprobados, promedio}
export function HojaResultados({ institucion, docente, titulo, subtitulo, asignatura, curso, columnas, estudiantes, resumen, aprueba }) {
  return (
    <div style={{ ...F }}>
      <EncabezadoHoja institucion={institucion} titulo={titulo} subtitulo={subtitulo} />
      <div style={{ fontSize: 11, marginBottom: 6 }}><b>Asignatura:</b> {asignatura} &nbsp; <b>Curso:</b> {curso} &nbsp; <b>Docente:</b> {docente} &nbsp; <b>Aprueba con:</b> {n1(aprueba)}</div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={{ ...th, width: 24 }}>Nº</th><th style={{ ...th, textAlign: "left" }}>Estudiante</th>{columnas.map((c, i) => <th key={i} style={th}>{c.t}</th>)}</tr></thead>
        <tbody>
          {estudiantes.map((s, i) => (
            <tr key={s.id} className="print-avoid-break"><td style={td}>{i + 1}</td><td style={{ ...td, textAlign: "left" }}>{s.nombre}</td>{columnas.map((c, j) => <td key={j} style={{ ...td, fontWeight: c.fuerte ? 700 : 400, color: c.color ? c.color(s) : undefined }}>{c.get(s)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {resumen && (
        <div className="print-avoid-break" style={{ marginTop: 8, fontSize: 10.5 }}>
          <b>Resumen:</b> Superior {resumen.conteo.superior} · Alto {resumen.conteo.alto} · Básico {resumen.conteo.basico} · Bajo {resumen.conteo.bajo} · Sin nota {resumen.sinNota} — Aprueban {resumen.aprobados} · No aprueban {resumen.reprobados} · Promedio del curso {n1(resumen.promedio)}
        </div>
      )}
      <div className="print-avoid-break" style={{ marginTop: 30, display: "flex", justifyContent: "space-around", fontSize: 10.5 }}>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 180, textAlign: "center" }}>{docente || "Docente"}</div>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 180, textAlign: "center" }}>Coordinación</div>
      </div>
    </div>
  );
}
