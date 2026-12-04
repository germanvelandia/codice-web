// Hoja imprimible genérica de asistencia (por estudiante, por sesión o por asignatura).
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";

const th = { textAlign: "center", fontWeight: 700, padding: "3px 4px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10 };
const td = { padding: "2px 4px", border: "1px solid #b9cbc3", fontSize: 10, textAlign: "center" };

// columnas: [{ t, get(fila), izq, color(fila) }]
export function HojaAsistencia({ institucion, docente, titulo, subtitulo, linea, columnas, filas, pie }) {
  return (
    <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" }}>
      <EncabezadoHoja institucion={institucion} titulo={titulo} subtitulo={subtitulo} />
      <div style={{ fontSize: 11, marginBottom: 6 }}>{linea}</div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={{ ...th, width: 24 }}>Nº</th>{columnas.map((c, i) => <th key={i} style={{ ...th, textAlign: c.izq ? "left" : "center" }}>{c.t}</th>)}</tr></thead>
        <tbody>{filas.map((f, i) => <tr key={i} className="print-avoid-break"><td style={td}>{i + 1}</td>{columnas.map((c, j) => <td key={j} style={{ ...td, textAlign: c.izq ? "left" : "center", color: c.color ? c.color(f) : undefined }}>{c.get(f)}</td>)}</tr>)}</tbody>
      </table>
      {pie && <div className="print-avoid-break" style={{ marginTop: 8, fontSize: 10.5 }}>{pie}</div>}
      <div className="print-avoid-break" style={{ marginTop: 30, display: "flex", justifyContent: "space-around", fontSize: 10.5 }}>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 180, textAlign: "center" }}>{docente || "Docente"}</div>
        <div style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 180, textAlign: "center" }}>Coordinación</div>
      </div>
    </div>
  );
}
