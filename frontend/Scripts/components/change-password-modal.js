/**
 * <sd-change-password-modal>: cambio de contraseña obligatorio (primer ingreso) o voluntario.
 * Requirements 11.1–11.7, 20, 21.
 */
import { attachStyles, escapeHtml } from "../utils/shadow-styles.js";
import { apiRequest } from "../config/http-client.js";
import { PASSWORD_MIN, validatePassword } from "../validators/new-user.validator.js";
import { MESSAGES } from "../constants/messages.es.js";
import { TOKEN_STORAGE_KEY } from "../config/api.config.js";

const T = MESSAGES.password;
const FIELDS = ["currentPassword", "newPassword", "confirmPassword"];

const RULES = [
  { id: "length", text: `Al menos ${PASSWORD_MIN} caracteres`, test: (v) => v.length >= PASSWORD_MIN },
  { id: "upper", text: "Al menos una letra mayúscula", test: (v) => /[A-Z]/.test(v) },
  { id: "special", text: "Al menos un carácter especial", test: (v) => /[^a-zA-Z0-9\s]/.test(v) },
];

function storedToken() {
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

class SdChangePasswordModal extends HTMLElement {
  #root = null;
  #ready = null;
  #requestId = 0;
  #timers = new Set();
  #busy = false;

  #dialog = null;
  #form = null;
  #voluntary = false;
  #token = "";
  #resolve = null;
  #returnFocus = null;

  connectedCallback() {
    if (!this.#root) {
      this.#root = this.attachShadow({ mode: "open" });
      this.#ready = attachStyles(this.#root, "change-password-modal.css").then(() => this.#render());
    }
  }

  disconnectedCallback() {
    for (const id of this.#timers) clearTimeout(id);
    this.#timers.clear();
    this.#settle(false);
  }

  /**
   * Abre el diálogo y resuelve `true` si la clave se cambió, `false` si se canceló.
   * @returns {Promise<boolean>}
   */
  async promptChangePassword({ token, username, currentPassword = "", voluntary = false } = {}) {
    if (!this.#root) this.connectedCallback();
    await this.#ready;

    this.#settle(false); // una sola promesa pendiente
    ++this.#requestId; // invalida respuestas de un envío anterior
    this.#setBusy(false);

    this.#voluntary = Boolean(voluntary);
    this.#token = typeof token === "string" && token ? token : storedToken();
    this.#returnFocus = this.#activeElement();

    this.#resetForm(currentPassword);
    this.#root.querySelector("#change-pwd-title").textContent = this.#voluntary ? T.title : T.requiredTitle;
    const intro = this.#root.querySelector("#change-pwd-intro");
    const name = username ? `<strong>${escapeHtml(username)}</strong>: ` : "";
    intro.innerHTML = `${name}${escapeHtml(this.#voluntary ? T.rule : `${T.requiredBody} ${T.rule}`)}`;

    const result = new Promise((resolve) => {
      this.#resolve = resolve;
    });

    if (!this.#dialog.open) this.#dialog.showModal();
    const focusTarget = currentPassword
      ? this.#form.elements.newPassword
      : this.#form.elements.currentPassword;
    focusTarget?.focus();
    return result;
  }

  #render() {
    this.#root.insertAdjacentHTML(
      "beforeend",
      `<dialog id="change-pwd-dialog" class="sd-dialog" aria-labelledby="change-pwd-title" aria-describedby="change-pwd-intro">
        <form class="pwd-form" novalidate>
          <header class="sd-dialog__header">
            <h2 id="change-pwd-title" class="sd-dialog__title">${escapeHtml(T.title)}</h2>
          </header>
          <div class="sd-dialog__body">
            <p id="change-pwd-intro" class="pwd-intro"></p>
            <p class="notice notice--error" role="alert" data-region="form-error"></p>
            ${this.#fieldHtml("currentPassword", T.currentLabel, "current-password")}
            ${this.#fieldHtml("newPassword", T.newLabel, "new-password")}
            <ul class="pwd-rules" id="cp-rules" aria-label="Requisitos de la contraseña">
              ${RULES.map((r) => `<li data-rule="${escapeHtml(r.id)}">${escapeHtml(r.text)}</li>`).join("")}
            </ul>
            ${this.#fieldHtml("confirmPassword", T.confirmLabel, "new-password")}
          </div>
          <footer class="sd-dialog__footer">
            <button type="button" class="btn btn--secondary" data-action="cancel">${escapeHtml(MESSAGES.common.cancel)}</button>
            <button type="submit" class="btn btn--primary" data-action="submit">${escapeHtml(T.submit)}</button>
          </footer>
        </form>
      </dialog>`
    );
    this.#dialog = this.#root.querySelector("#change-pwd-dialog");
    this.#form = this.#dialog.querySelector("form");

    this.#form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.#submit();
    });
    this.#form.addEventListener("input", (e) => {
      const name = e.target?.name;
      if (name) this.#setFieldError(name, "");
      if (name === "newPassword") this.#updateRules();
    });
    this.#root.addEventListener("click", (e) => {
      if (e.target.closest("[data-action]")?.dataset.action === "cancel") this.#cancel();
    });
    // Fondo: solo en modo voluntario y sin envío en curso.
    this.#dialog.addEventListener("click", (e) => {
      if (e.target === this.#dialog && this.#voluntary && !this.#busy) this.#dialog.close();
    });
    // Escape: bloqueado durante envíos y siempre en modo obligatorio.
    this.#dialog.addEventListener("cancel", (e) => {
      if (this.#busy || !this.#voluntary) e.preventDefault();
    });
    this.#dialog.addEventListener("close", () => {
      this.#settle(false);
      this.#restoreFocus();
    });
  }

  #fieldHtml(name, label, autocomplete) {
    const id = `cp-${name}`;
    const describedBy = name === "newPassword" ? `${id}-error cp-rules` : `${id}-error`;
    return `<div class="field" data-field="${escapeHtml(name)}">
        <label class="field__label" for="${escapeHtml(id)}">${escapeHtml(label)}</label>
        <input class="field__input" id="${escapeHtml(id)}" name="${escapeHtml(name)}" type="password"
          autocomplete="${escapeHtml(autocomplete)}" required aria-describedby="${escapeHtml(describedBy)}">
        <p class="field__error" id="${escapeHtml(id)}-error" data-error-for="${escapeHtml(name)}" role="alert"></p>
      </div>`;
  }

  #resetForm(currentPassword) {
    this.#form.reset();
    this.#form.elements.currentPassword.value = currentPassword ?? "";
    for (const name of FIELDS) this.#setFieldError(name, "");
    this.#setFormError("");
    this.#updateRules();
  }

  #updateRules() {
    const value = this.#form.elements.newPassword.value;
    for (const rule of RULES) {
      this.#root.querySelector(`[data-rule="${rule.id}"]`)?.classList.toggle("is-ok", rule.test(value));
    }
  }

  #validate({ currentPassword, newPassword, confirmPassword }) {
    const errors = {};
    if (!currentPassword) errors.currentPassword = T.currentRequired;
    if (!newPassword) {
      errors.newPassword = T.newRequired;
    } else {
      const pwdError = validatePassword(newPassword, { current: currentPassword });
      if (pwdError) errors.newPassword = pwdError;
    }
    if (!confirmPassword || confirmPassword !== newPassword) errors.confirmPassword = T.confirmMismatch;
    return errors;
  }

  async #submit() {
    if (this.#busy) return;
    const els = this.#form.elements;
    const values = {
      currentPassword: els.currentPassword.value,
      newPassword: els.newPassword.value,
      confirmPassword: els.confirmPassword.value,
    };
    this.#setFormError("");
    for (const name of FIELDS) this.#setFieldError(name, "");

    const errors = this.#validate(values);
    const invalid = FIELDS.filter((name) => errors[name]);
    if (invalid.length) {
      for (const name of invalid) this.#setFieldError(name, errors[name]);
      els[invalid[0]].focus();
      return;
    }

    const requestId = ++this.#requestId;
    this.#setBusy(true);
    try {
      await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
        token: this.#token,
      });
      if (requestId !== this.#requestId) return;
      this.#setBusy(false);
      this.#settle(true);
      this.#dialog.close();
    } catch (err) {
      if (requestId !== this.#requestId) return;
      this.#setBusy(false);
      this.#showApiError(err);
    }
  }

  #showApiError(err) {
    const fieldErrors = err?.fieldErrors ?? {};
    const unmatched = [];
    for (const [key, message] of Object.entries(fieldErrors)) {
      if (FIELDS.includes(key)) this.#setFieldError(key, String(message));
      else unmatched.push(String(message));
    }
    const mapped = Object.keys(fieldErrors).some((key) => FIELDS.includes(key));
    const general = unmatched.length
      ? unmatched.join(" · ")
      : mapped
        ? ""
        : err?.message || MESSAGES.errors.unknown;
    this.#setFormError(general);
  }

  #cancel() {
    if (this.#busy) return;
    if (this.#voluntary) {
      this.#dialog.close();
      return;
    }
    try {
      sessionStorage.clear();
    } catch {
      /* sin sessionStorage disponible */
    }
    this.#settle(false);
    this.#dialog.close();
    location.replace("./index.html");
  }

  #settle(value) {
    const resolve = this.#resolve;
    this.#resolve = null;
    resolve?.(value);
  }

  #setBusy(busy) {
    this.#busy = busy;
    if (!this.#form) return;
    this.#form.setAttribute("aria-busy", String(busy));
    const submit = this.#form.querySelector("[data-action='submit']");
    submit.textContent = busy ? T.submitting : T.submit;
    if (busy) submit.setAttribute("aria-busy", "true");
    else submit.removeAttribute("aria-busy");
    this.#form.querySelectorAll("button").forEach((b) => {
      b.disabled = busy;
    });
  }

  #setFieldError(name, message) {
    const field = this.#root.querySelector(`[data-field="${name}"]`);
    if (!field) return;
    field.classList.toggle("field--invalid", Boolean(message));
    field.querySelector(".field__input")?.setAttribute("aria-invalid", String(Boolean(message)));
    const slot = field.querySelector(`[data-error-for="${name}"]`);
    if (slot) slot.textContent = message;
  }

  #setFormError(message) {
    const slot = this.#root.querySelector("[data-region='form-error']");
    if (slot) slot.textContent = message;
  }

  #activeElement() {
    let el = document.activeElement;
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
    return el instanceof HTMLElement ? el : null;
  }

  #restoreFocus() {
    const target = this.#returnFocus;
    this.#returnFocus = null;
    if (target?.isConnected) target.focus();
  }
}

if (!customElements.get("sd-change-password-modal")) {
  customElements.define("sd-change-password-modal", SdChangePasswordModal);
}

export { SdChangePasswordModal };
