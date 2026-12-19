/**
 * Estilos para Shadow DOM y escape de HTML.
 * Requirements 5.1–5.4.
 */
const STYLESHEET_BASE = new URL("../../stylesheet/", import.meta.url);

/** URL absoluta de una hoja dentro de stylesheet/ (ruta exact-case). */
export function stylesheetUrl(path) {
  return new URL(path, STYLESHEET_BASE).href;
}

/**
 * Inyecta main.css, components/shadow-theme.css y components/<componentCss> en `root`.
 * Cada hoja resuelve al cargar o al fallar; nunca rechaza.
 * @param {ShadowRoot|Element} root
 * @param {string} [componentCss] nombre del archivo en stylesheet/components/ (p. ej. "user-list.css")
 * @returns {Promise<void>}
 */
export function attachStyles(root, componentCss) {
  const hrefs = ["main.css", "components/shadow-theme.css"];
  if (componentCss) hrefs.push(`components/${componentCss}`);
  return Promise.all(
    hrefs.map(
      (href) =>
        new Promise((resolve) => {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = stylesheetUrl(href);
          link.addEventListener("load", resolve, { once: true });
          link.addEventListener("error", resolve, { once: true });
          root.append(link);
        })
    )
  ).then(() => undefined);
}

/**
 * Añade `html` al final de `root` (ShadowRoot o Element).
 * ShadowRoot no implementa insertAdjacentHTML (solo existe en Element): el marcado
 * se parsea en un <template> y su contenido se anexa. Todo dato dinámico incluido
 * en `html` debe pasar antes por escapeHtml().
 * @param {ShadowRoot|Element} root
 * @param {string} html
 * @returns {ShadowRoot|Element} el mismo `root`
 */
export function appendHtml(root, html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  root.append(template.content);
  return root;
}

/**
 * Escapa &, <, >, " y ' para interpolar de forma segura en innerHTML.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
