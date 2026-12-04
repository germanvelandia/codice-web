// Ficha y reporte individual del estudiante en formato de hoja (vista previa e impresión / PDF).
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";
import { nivelYCurso } from "../lib/gamification";

const F = { fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" };
const th = { textAlign: "left", fontWeight: 700, padding: "3px 6px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10.5, verticalAlign: "top" };
const td = { padding: "3px 6px", border: "1px solid #b9cbc3", fontSize: 10.5, verticalAlign: "top", whiteSpace: "pre-line", lineHeight: 1.35 };
const fch = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const iniciales = (n) => String(n || "").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
export const nota = (v) => (v == null || !Number.isFinite(Number(v)) ? "" : Number(v).toFixed(1));

const Titulo = ({ children }) => <div className="print-avoid-break" style={{ fontWeight: 700, fontSize: 12, margin: "10px 0 4px", textTransform: "uppercase", letterSpacing: 0.5, borderBottom: "1px solid #236858", paddingBottom: 2 }}>{children}</div>;
const Vacias = ({ n, cols }) => Array.from({ length: n }, (_, i) => <tr key={"v" + i}>{Array.from({ length: cols }, (_, j) => <td key={j} style={{ ...td, height: 16 }}>&nbsp;</td>)}</tr>);

export function HojaFichaEstudiante({ institucion, docente, ficha, acudiente, observaciones, primera }) {
  const e = ficha.estudiante, { nivel, curso } = nivelYCurso(e.grado_id);
  const piar = e.piar ? "Sí" : "No";
  const foto = e.foto_storage_url || e.foto_url || "";
  return (
    <div style={{ ...F, pageBreakBefore: primera ? "auto" : "always", marginBottom: 16 }}>
      <EncabezadoHoja institucion={institucion} titulo="FICHA Y REPORTE INDIVIDUAL DEL ESTUDIANTE" subtitulo={`Año lectivo ${ficha.anio}`} />

      <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 6 }}>
      <div style={{ width: 96, height: 120, border: "1px solid #b9cbc3", background: "#f5f7f6", flexShrink: 0, display: "grid", placeItems: "center", overflow: "hidden", fontSize: 24, fontWeight: 700, color: "#17483d" }}>
        {foto ? <img src={foto} alt="Foto del estudiante" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : iniciales(e.nombre)}
      </div>
      <table style={{ flex: 1, borderCollapse: "collapse" }}>
        <tbody>
          <tr><th style={th}>ID</th><td style={td}>{e.id}</td><th style={th}>Acudiente</th><td style={td}>{acudiente?.nombre || ""}</td></tr>
          <tr><th style={th}>Nombre</th><td style={td}>{e.nombre}</td><th style={th}>Parentesco</th><td style={td}>{acudiente?.parentesco || ""}</td></tr>
          <tr><th style={th}>Documento</th><td style={td}>{[e.tipo_documento, e.documento].filter(Boolean).join(" ")}</td><th style={th}>Teléfono</th><td style={td}>{acudiente?.telefono || ""}</td></tr>
          <tr><th style={th}>Grupo · grado</th><td style={td}>{`${nivel}-${curso} · ${nivel}°`}</td><th style={th}>Correo</th><td style={td}>{acudiente?.correo || ""}</td></tr>
          <tr><th style={th}>Fecha de nacimiento</th><td style={td}>{fch(e.fecha_nacimiento)}</td><th style={th}>PIAR</th><td style={td}>{piar}</td></tr>
          <tr><th style={th}>Ajustes razonables</th><td style={td} colSpan={3}>{e.ajustes_inclusion || ""}</td></tr>
        </tbody>
      </table>
      </div>

      <Titulo>Resumen académico</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Asignatura", ...Array.from({ length: ficha.nPer }, (_, i) => `P${i + 1}`), "Definitiva anual", "Desempeño", "Fallas"].map((t) => <th key={t} style={th}>{t}</th>)}</tr></thead>
        <tbody>
          {ficha.materias.map((m) => (
            <tr key={m.materiaId}><td style={td}>{m.nombre}</td>{Array.from({ length: ficha.nPer }, (_, i) => <td key={i} style={{ ...td, textAlign: "center" }}>{nota(m.periodos[i + 1])}</td>)}<td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{nota(m.definitiva)}</td><td style={td}>{m.desempeno}</td><td style={{ ...td, textAlign: "center" }}>{m.fallas}</td></tr>
          ))}
          {ficha.materias.length === 0 && <Vacias n={3} cols={ficha.nPer + 4} />}
          <tr><th style={th}>Promedio general</th>{ficha.promPer.map((p, i) => <td key={i} style={{ ...td, textAlign: "center", fontWeight: 700 }}>{nota(p)}</td>)}<td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{nota(ficha.promedio)}</td><td style={td}></td><td style={{ ...td, textAlign: "center", fontWeight: 700 }}>{ficha.materias.reduce((t, m) => t + m.fallas, 0)}</td></tr>
        </tbody>
      </table>

      <Titulo>Asistencia</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Sesiones", "Presente", "Ausente", "Tarde", "Excusa", "% asistencia", "Estado"].map((t) => <th key={t} style={th}>{t}</th>)}</tr></thead>
        <tbody><tr>{[ficha.asistencia.sesiones, ficha.asistencia.presente, ficha.asistencia.ausente, ficha.asistencia.tarde, ficha.asistencia.excusa, ficha.asistencia.pctAsistencia == null ? "" : `${ficha.asistencia.pctAsistencia}%`, ficha.asistencia.estado].map((v, i) => <td key={i} style={{ ...td, textAlign: i < 6 ? "center" : "left" }}>{v}</td>)}</tr></tbody>
      </table>

      <Titulo>Historial de seguimiento (observador)</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Fecha", "Tipo", "Asignatura", "Descripción", "Acción", "Estado"].map((t) => <th key={t} style={th}>{t}</th>)}</tr></thead>
        <tbody>
          {ficha.seguimiento.map((s, i) => <tr key={i} className="print-avoid-break"><td style={td}>{fch(s.fecha)}</td><td style={td}>{s.tipo}</td><td style={td}>{s.asignatura}</td><td style={{ ...td, width: "38%" }}>{s.descripcion}</td><td style={td}>{s.accion}</td><td style={td}>{s.estado}</td></tr>)}
          {ficha.seguimiento.length < 4 && <Vacias n={4 - ficha.seguimiento.length} cols={6} />}
        </tbody>
      </table>

      <Titulo>Compromisos con el acudiente</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr>{["Fecha", "Motivo", "Compromiso acudiente", "Compromiso estudiante", "Seguimiento", "Estado"].map((t) => <th key={t} style={th}>{t}</th>)}</tr></thead>
        <tbody>
          {ficha.compromisos.map((c, i) => <tr key={i} className="print-avoid-break"><td style={td}>{fch(c.fecha)}</td><td style={td}>{c.motivo}</td><td style={td}>{c.acudiente}</td><td style={td}>{c.estudiante}</td><td style={td}>{fch(c.seguimiento)}</td><td style={td}>{c.estado}</td></tr>)}
          {ficha.compromisos.length < 3 && <Vacias n={3 - ficha.compromisos.length} cols={6} />}
        </tbody>
      </table>

      <div className="print-avoid-break">
        <Titulo>Observaciones del docente para el informe</Titulo>
        <div style={{ ...td, minHeight: 70, border: "1px solid #b9cbc3" }}>{observaciones || ""}</div>
        <div style={{ display: "flex", gap: 40, marginTop: 38, fontSize: 10.5 }}>
          <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>{docente}</div>
          <div style={{ flex: 1, borderTop: "1px solid #1e293b", paddingTop: 3, textAlign: "center" }}>Acudiente: {acudiente?.nombre || ""}</div>
        </div>
      </div>
    </div>
  );
}
