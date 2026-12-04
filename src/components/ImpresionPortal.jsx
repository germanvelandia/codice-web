// Imprime (o guarda como PDF) el contenido recibido: lo monta en el body con la clase "print-only" (ver index.css),
// abre el diálogo de impresión y se cierra solo al terminar.
import React, { useEffect } from "react";
import { createPortal } from "react-dom";

export function ImpresionPortal({ children, onFin }) {
  useEffect(() => {
    // Espera a que carguen las imágenes (fotos, logo) para que salgan en el PDF; máximo 4 segundos.
    let cancelado = false;
    const esperar = () => Promise.race([
      Promise.all(Array.from(document.querySelectorAll(".print-only img")).filter((i) => !i.complete).map((i) => new Promise((r) => { i.onload = r; i.onerror = r; }))),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
    const id = setTimeout(() => esperar().then(() => { if (!cancelado) window.print(); }), 250);
    const fin = () => onFin && onFin();
    window.addEventListener("afterprint", fin);
    return () => { cancelado = true; clearTimeout(id); window.removeEventListener("afterprint", fin); };
  }, []);
  return createPortal(<div className="print-only" style={{ maxWidth: "182mm", margin: "0 auto" }}>{children}</div>, document.body);
}

// Encabezado institucional común de todas las hojas.
export function EncabezadoHoja({ institucion, titulo, subtitulo }) {
  return (
    <div className="print-avoid-break" style={{ textAlign: "center", marginBottom: 12, borderBottom: "2px solid #236858", paddingBottom: 8, fontFamily: "Georgia, 'Times New Roman', serif", color: "#1e293b" }}>
      {institucion?.logo_url && <img src={institucion.logo_url} alt="Logo" style={{ maxHeight: 54, margin: "0 auto 6px", display: "block" }} />}
      <div style={{ fontSize: 15, fontWeight: 700 }}>{institucion?.nombre}</div>
      <div style={{ fontSize: 13, marginTop: 3 }}>{titulo}</div>
      {subtitulo && <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{subtitulo}</div>}
    </div>
  );
}
