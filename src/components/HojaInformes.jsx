// Hojas imprimibles del módulo Informes: informe para coordinación y formato de compromiso con acudiente.
import React from "react";
import { EncabezadoHoja } from "./ImpresionPortal";

const F = { fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" };
const th = { textAlign: "center", fontWeight: 700, padding: "3px 4px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10 };
const td = { padding: "2px 4px", border: "1px solid #b9cbc3", fontSize: 10, textAlign: "center" };
const lbl = { fontWeight: 700, padding: "3px 6px", background: "#e8f1ed", border: "1px solid #b9cbc3", fontSize: 10.5, width: 120, verticalAlign: "top" };
const val = { padding: "3px 6px", border: "1px solid #b9cbc3", fontSize: 10.5, whiteSpace: "pre-line", verticalAlign: "top" };
const n1 = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toFixed(1));
const fch = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const Titulo = ({ children }) => <div className="print-avoid-break" style={{ fontWeight: 700, fontSize: 12, margin: "10px 0 4px", textTransform: "uppercase", letterSpacing: 0.5, borderBottom: "1px solid #236858", paddingBottom: 2 }}>{children}</div>;
const Firmas = ({ nombres }) => (
  <div className="print-avoid-break" style={{ marginTop: 34, display: "flex", justifyContent: "space-around", gap: 12, fontSize: 10.5 }}>
    {nombres.map((n) => <div key={n} style={{ borderTop: "1px solid #1e293b", paddingTop: 3, minWidth: 150, textAlign: "center" }}>{n}</div>)}
  </div>
);

export function HojaInformeCoordinacion({ institucion, docente, asignatura, curso, periodo, anio, datos }) {
  const { filas, resumen: r, rango, config } = datos, riesgo = filas.filter((f) => f.riesgo);
  return (
    <div style={F}>
      <EncabezadoHoja institucion={institucion} titulo="INFORME PARA COORDINACIÓN" subtitulo={`Período ${periodo} · Año lectivo ${anio}`} />
      <div style={{ fontSize: 11, marginBottom: 6 }}><b>Asignatura:</b> {asignatura} &nbsp; <b>Grupo:</b> {curso} &nbsp; <b>Docente:</b> {docente} &nbsp; <b>Fechas:</b> {fch(rango.desde)} a {fch(rango.hasta)}</div>
      <Titulo>Resumen del grupo</Titulo>
      <div style={{ fontSize: 10.5, lineHeight: 1.5 }}>
        Estudiantes: <b>{r.total}</b> · Promedio del grupo: <b>{n1(r.promedio)}</b> · Aprueban: <b>{r.aprueban}</b> · No aprueban: <b>{r.noAprueban}</b> · Sin nota: <b>{r.sinNota}</b><br />
        Desempeño — Superior {r.conteo.superior} · Alto {r.conteo.alto} · Básico {r.conteo.basico} · Bajo {r.conteo.bajo}<br />
        Asistencia promedio: <b>{r.asistenciaProm == null ? "—" : r.asistenciaProm + "%"}</b> (límite de fallas {config.limite_fallas_pct}%) · Estudiantes en riesgo: <b>{r.enRiesgo}</b>
      </div>
      <Titulo>Estudiantes en riesgo ({riesgo.length})</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={{ ...th, width: 24 }}>Nº</th><th style={{ ...th, textAlign: "left" }}>Estudiante</th><th style={th}>Def.</th><th style={th}>Desempeño</th><th style={th}>% asist.</th><th style={{ ...th, textAlign: "left" }}>Motivo</th></tr></thead>
        <tbody>
          {riesgo.map((f, i) => <tr key={f.id} className="print-avoid-break"><td style={td}>{i + 1}</td><td style={{ ...td, textAlign: "left" }}>{f.nombre}</td><td style={td}>{n1(f.def)}</td><td style={td}>{f.banda.label}</td><td style={td}>{f.pctAsistencia == null ? "—" : f.pctAsistencia + "%"}</td><td style={{ ...td, textAlign: "left" }}>{f.motivos.join("; ")}</td></tr>)}
          {riesgo.length === 0 && <tr><td style={{ ...td, textAlign: "left" }} colSpan={6}>Ningún estudiante cumple los criterios de riesgo en este período.</td></tr>}
        </tbody>
      </table>
      <Titulo>Detalle del grupo</Titulo>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={{ ...th, width: 24 }}>Nº</th><th style={{ ...th, textAlign: "left" }}>Estudiante</th><th style={th}>Def.</th><th style={th}>Desempeño</th><th style={th}>Estado</th><th style={th}>% asist.</th><th style={th}>Fallas</th><th style={th}>Anot. acad.</th><th style={th}>Anot. conv.</th></tr></thead>
        <tbody>{filas.map((f, i) => <tr key={f.id} className="print-avoid-break"><td style={td}>{i + 1}</td><td style={{ ...td, textAlign: "left" }}>{f.nombre}</td><td style={td}>{n1(f.def)}</td><td style={td}>{f.banda.label}</td><td style={td}>{f.aprobado == null ? "—" : f.aprobado ? "Aprueba" : "No aprueba"}</td><td style={td}>{f.pctAsistencia == null ? "—" : f.pctAsistencia + "%"}</td><td style={td}>{f.fallas}</td><td style={td}>{f.acad}</td><td style={td}>{f.conv}</td></tr>)}</tbody>
      </table>
      <Titulo>Acciones propuestas y observaciones</Titulo>
      {[0, 1, 2, 3].map((i) => <div key={i} style={{ borderBottom: "1px solid #94a3b8", height: 20 }} />)}
      <Firmas nombres={[docente || "Docente", "Coordinación"]} />
    </div>
  );
}

export function HojaCompromiso({ institucion, docente, estudiante, curso, c, estadoTxt }) {
  return (
    <div style={F}>
      <EncabezadoHoja institucion={institucion} titulo="COMPROMISO CON ACUDIENTE" subtitulo={`Fecha: ${fch(c.fecha)}`} />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 6 }}>
        <tbody>
          <tr><td style={lbl}>Estudiante</td><td style={val}>{estudiante}</td><td style={lbl}>Grupo</td><td style={val}>{curso}</td></tr>
          <tr><td style={lbl}>Acudiente</td><td style={val}>{c.acudiente_nombre || ""}</td><td style={lbl}>Docente</td><td style={val}>{docente}</td></tr>
          <tr><td style={lbl}>Motivo</td><td style={val} colSpan={3}>{c.motivo}</td></tr>
          <tr><td style={lbl}>Compromiso del acudiente</td><td style={{ ...val, minHeight: 60 }} colSpan={3}>{c.compromiso_acudiente || "\n\n"}</td></tr>
          <tr><td style={lbl}>Compromiso del estudiante</td><td style={val} colSpan={3}>{c.compromiso_estudiante || "\n\n"}</td></tr>
          <tr><td style={lbl}>Fecha de seguimiento</td><td style={val}>{fch(c.fecha_seguimiento)}</td><td style={lbl}>Estado</td><td style={val}>{estadoTxt}</td></tr>
          {c.observaciones && <tr><td style={lbl}>Observaciones</td><td style={val} colSpan={3}>{c.observaciones}</td></tr>}
        </tbody>
      </table>
      <p style={{ fontSize: 10, lineHeight: 1.4 }}>Con mi firma declaro que he sido informado(a) de la situación y me comprometo a cumplir lo aquí acordado, con seguimiento en la fecha indicada.</p>
      <Firmas nombres={["Acudiente (C.C.)", "Estudiante", docente || "Docente"]} />
    </div>
  );
}
