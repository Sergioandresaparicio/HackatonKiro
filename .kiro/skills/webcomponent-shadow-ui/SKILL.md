---
name: webcomponent-shadow-ui
description: Patrón estándar para crear o modificar Web Components sd-* con Shadow DOM en el frontend de Service Desk (attachStyles, escapeHtml obligatorio, diálogos seguros con !dialog.open, errores inline sin alert, estados loading/empty/error con reintento). Actívala al crear o editar archivos en frontend/Scripts/components o cuando el usuario pida una vista, modal o tabla nueva.
---

# Service Desk — Web Components con Shadow DOM

## 1. Esqueleto

```js
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";

class SdExample extends HTMLElement {
  #ready;

  connectedCallback() {
    if (this.shadowRoot) return;              // evita doble montaje
    this.attachShadow({ mode: "open" });
    this.#ready = attachStyles(this.shadowRoot, "example.css");
    this.#ready.then(() => this.load());
  }

  async load() {
    this.renderState("loading");
    try {
      const items = await listItems();
      items.length ? this.render(items) : this.renderState("empty");
    } catch (error) {
      this.renderState("error", error.message);
    }
  }
}

if (!customElements.get("sd-example")) customElements.define("sd-example", SdExample);
```

- Nombre del elemento con prefijo `sd-`, archivo en `kebab-case` dentro de `Scripts/components/`.
- `attachStyles(root, css)` inyecta `main.css`, `components/shadow-theme.css` y la hoja del
  componente, resolviendo rutas con `import.meta.url`. Espera su `Promise` antes del primer render
  para evitar FOUC. La hoja va en `frontend/stylesheet/components/<nombre>.css` (exact-case).
- El argumento de `attachStyles()` es **solo** el nombre de archivo exact-case dentro de
  `stylesheet/components/` (`"example.css"`, `"user-list.css"`), nunca `"components/example.css"`.
- `escapeHtml()` se exporta desde `../utils/shadow-styles.js`; no existe `utils/escape-html.js`.

## 2. Render seguro

- **Siempre** `escapeHtml()` en datos dinámicos interpolados con `innerHTML`
  (títulos, usuarios, comentarios, mensajes de error, valores de atributos).
- Prefiere `textContent` cuando no necesitas marcado.
- Usa delegación de eventos sobre `this.shadowRoot` con `data-action` / `data-id`.

## 3. Diálogos

```js
const dialog = this.shadowRoot.querySelector("#edit-dialog");
if (!dialog.open) dialog.showModal();
```

- Un `<dialog>` por propósito, dentro del Shadow DOM, con `aria-labelledby`.
- Cierre con `dialog.close()`; reinicia formulario y errores al abrir.
- Modales obligatorios: escucha `cancel` y llama `event.preventDefault()`.

## 4. Errores y avisos

- Nunca `alert()`, `confirm()` ni `prompt()`. Usa `<dialog class="confirm">` para confirmar.
- Zona inline `<p class="notice notice--error" role="alert">` para errores generales.
- `error.fieldErrors` (de `http-client.js`) se pinta bajo cada campo (`[data-error-for="campo"]`).
- Éxitos: aviso `notice--success` que se oculta solo.

## 5. Estados obligatorios

| Estado | Contenido |
|---|---|
| `loading` | Texto "Cargando..." con `aria-busy="true"` |
| `empty` | Mensaje explicativo del vacío |
| `error` | Mensaje escapado + botón `data-action="retry"` que vuelve a llamar `load()` |

## 6. Comunicación

- Entre componentes usa `CustomEvent` con `bubbles: true, composed: true`
  (`user-add-requested`, `user-created`, ...).
- Atributos observados con `static get observedAttributes()` y `attributeChangedCallback` (p. ej. `mode`).

## 7. Verificación

```powershell
node --check frontend/Scripts/components/<archivo>.js
```

- Comprueba exact-case de `attachStyles()` e `import`.
- Busca `alert(` y `innerHTML` sin `escapeHtml` antes de cerrar.

```bash
node --check frontend/Scripts/components/<archivo>.js
grep -nE 'alert\(|confirm\(|prompt\(' frontend/Scripts/components/*.js
```

## 8. Plantilla canónica

Campos privados obligatorios: `#root` (Shadow Root), `#ready` (Promise de estilos),
`#requestId` (anti-carrera), `#timers` (temporizadores activos) y `#busy` (envío en curso).

```js
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { listItems } from "../services/example.service.js";

class SdExample extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;

  async connectedCallback() {
    if (!this.#root) {                         // attachShadow una sola vez
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "example.css");
      this.#root.addEventListener("click", (e) => this.#onClick(e));
    }
    await this.#ready;                         // estilos antes del primer render (sin FOUC)
    this.load();
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
  }

  async load() {
    const requestId = ++this.#requestId;
    this.#renderState("loading");
    try {
      const items = await listItems();
      if (requestId !== this.#requestId) return;   // respuesta obsoleta: se descarta
      items.length ? this.#render(items) : this.#renderState("empty", "No hay elementos para mostrar.");
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#renderState("error", err.message);
    }
  }
```

Continuación (estados, eventos y diálogos):

```js
  #renderState(state, message = "") {
    const html = {
      loading: `<div class="state" aria-busy="true">Cargando...</div>`,
      empty: `<div class="state" role="status">${escapeHtml(message)}</div>`,
      error: `<div class="notice notice--error" role="alert">${escapeHtml(message)}
        <button type="button" data-action="retry">Reintentar</button></div>`,
    }[state];
    this.#root.querySelector("[data-region='content']")?.remove();
    this.#root.insertAdjacentHTML("beforeend", `<section data-region="content" aria-live="polite">${html}</section>`);
  }

  #onClick(e) {
    const action = e.target.closest("[data-action]")?.dataset.action;
    if (action === "retry") this.load();
  }

  #emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  #later(fn, ms) {
    const id = setTimeout(() => { this.#timers.delete(id); fn(); }, ms);
    this.#timers.add(id);
  }

  #openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
    (dialog.querySelector("[autofocus]") ?? dialog.querySelector("input, select, textarea, button"))?.focus();
  }

  #bindDialog(dialog) {
    dialog.addEventListener("click", (e) => { if (e.target === dialog && !this.#busy) dialog.close(); });
    dialog.addEventListener("cancel", (e) => { if (this.#busy) e.preventDefault(); });
  }
}

if (!customElements.get("sd-example")) customElements.define("sd-example", SdExample);
```

Reglas de la plantilla:

- `escapeHtml()` en **toda** interpolación de `innerHTML`/`insertAdjacentHTML`, incluidos
  atributos (`data-id="${escapeHtml(id)}"`) y `err.message`.
- `#requestId` se incrementa en cada carga; cualquier respuesta con id distinto se ignora.
- `#busy = true` durante los envíos: bloquea cierre por fondo y `Escape`; se restaura en `finally`.
- Avisos temporales (`notice--success`) siempre con `#later()` para que `disconnectedCallback`
  los limpie con `clearTimeout`.

## 9. Checklist de accesibilidad

- [ ] Estado de carga con `aria-busy="true"`; región de contenido con `aria-live="polite"`.
- [ ] Errores con `role="alert"`; vacíos y éxitos con `role="status"`.
- [ ] Botones solo con icono llevan `aria-label` en español (y el `<img>` con `alt=""`).
- [ ] Pestañas con `role="tablist"`/`role="tab"`, `aria-selected="true|false"` y `aria-controls`.
- [ ] Teclado: `Enter`/`Space` activan elementos interactivos no nativos; `Escape` cierra
      diálogos salvo durante envíos o en modales obligatorios.
- [ ] Tablas con `<caption>` o `aria-label`, `<th scope="col">` en cabecera y `scope="row"` en la
      celda identificadora de cada fila.
- [ ] Cada `<dialog>` tiene `aria-labelledby` apuntando a su título.
- [ ] Gestión del foco: al abrir un diálogo se enfoca `[autofocus]` o el primer campo; al cerrar
      se devuelve el foco al botón que lo abrió.
- [ ] Campos con `<label for>` y errores enlazados con `aria-describedby` y `[data-error-for]`.
