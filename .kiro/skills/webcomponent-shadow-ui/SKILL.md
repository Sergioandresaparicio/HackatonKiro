---
name: webcomponent-shadow-ui
description: Patrón estándar para crear o modificar Web Components sd-* con Shadow DOM en el frontend de Service Desk (attachStyles, escapeHtml obligatorio, diálogos seguros con !dialog.open, errores inline sin alert, estados loading/empty/error con reintento). Actívala al crear o editar archivos en frontend/Scripts/components o cuando el usuario pida una vista, modal o tabla nueva.
---

# Service Desk — Web Components con Shadow DOM

## 1. Esqueleto

```js
import { attachStyles } from "../utils/shadow-styles.js";
import { escapeHtml } from "../utils/escape-html.js";

class SdExample extends HTMLElement {
  #ready;

  connectedCallback() {
    if (this.shadowRoot) return;              // evita doble montaje
    this.attachShadow({ mode: "open" });
    this.#ready = attachStyles(this.shadowRoot, "components/example.css");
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
