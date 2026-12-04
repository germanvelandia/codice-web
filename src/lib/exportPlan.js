// Exportar a Excel con la librería xlsx (se carga solo al usarla). El PDF se genera con la impresión del navegador
// (componente ImpresionPortal): «Guardar como PDF» conserva el formato de hoja.
const ILEGAL = /[\\/?*[\]:]/g;
// Evita que una celda que empiece con = + - @ se interprete como fórmula al abrir el Excel.
const seguro = (v) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" + v : v);
export const nombreArchivo = (s) => String(s || "plan").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "plan";

// hojas: [{ nombre, columnas: [{ t: "Título", k: "campo", w: 24 }], filas: [{campo: valor}] }]
export async function descargarXLSX(archivo, hojas) {
  const mod = await import("xlsx"); const X = mod.utils ? mod : mod.default;
  const wb = X.utils.book_new();
  const usados = new Set();
  hojas.forEach((h, i) => {
    const filas = [h.columnas.map((c) => c.t), ...h.filas.map((f) => h.columnas.map((c) => seguro(f[c.k] ?? "")))];
    const ws = X.utils.aoa_to_sheet(filas);
    ws["!cols"] = h.columnas.map((c) => ({ wch: c.w || 22 }));
    let n = String(h.nombre || `Hoja${i + 1}`).replace(ILEGAL, " ").slice(0, 31) || `Hoja${i + 1}`;
    while (usados.has(n.toLowerCase())) n = n.slice(0, 28) + "_" + (i + 1);
    usados.add(n.toLowerCase());
    X.utils.book_append_sheet(wb, ws, n);
  });
  X.writeFile(wb, `${nombreArchivo(archivo)}.xlsx`);
}
