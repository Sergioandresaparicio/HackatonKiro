/**
 * Entrada de index.html: login, registro público, primer ingreso y redirección por rol.
 * Requirements 7.2, 8.3, 9.1, 10.1–10.10.
 * Sin modo offline, usuarios demo ni credenciales embebidas: siempre contra la API real.
 */
import "./components/change-password-modal.js";
import { apiRequest } from "./config/http-client.js";
import { SESSION_KEYS } from "./config/api.config.js";
import { MESSAGES } from "./constants/messages.es.js";
import { homeForRole } from "./modules/sidebar-toggle.js";
import { readLoginPayload, validateLoginInput } from "./modules/login-form.js";
import { bindPasswordToggles } from "./modules/password-toggle.js";
import {
  EMAIL_PATTERN,
  PASSWORD_PATTERN,
  USERNAME_MAX,
  USERNAME_MIN,
  USERNAME_PATTERN,
} from "./validators/new-user.validator.js";

const L = MESSAGES.login;
const R = MESSAGES.login.register;

/** Única fuente de destino por rol: homeForRole() de sidebar-toggle.js. */
export const getRedirectUrlForRole = (role) => "./" + homeForRole(role);

/* ---------------------------------------------------------------- Login */

function storeSession(token, me, loginUsername) {
  const canonical = me?.username ?? loginUsername ?? "";
  sessionStorage.setItem(SESSION_KEYS.token, token);
  sessionStorage.setItem(SESSION_KEYS.role, me?.role ?? "");
  sessionStorage.setItem(SESSION_KEYS.username, canonical);
  sessionStorage.setItem(SESSION_KEYS.user, JSON.stringify(me ?? {}));
  return canonical;
}

function loginErrorMessage(err) {
  if (err?.status === 401) return L.invalidCredentials;
  return err?.message || MESSAGES.errors.unknown;
}

function initLogin(doc) {
  const form = doc.getElementById("login-form");
  if (!form) return;
  const userInput = doc.getElementById("username");
  const passInput = doc.getElementById("password");
  const errorBox = doc.getElementById("login-error");
  const notice = doc.getElementById("login-notice");
  const submit = doc.getElementById("login-submit");
  let busy = false;

  const setBusy = (value) => {
    busy = value;
    submit.disabled = value;
    submit.textContent = value ? L.submitting : L.submit;
    form.setAttribute("aria-busy", String(value));
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    errorBox.textContent = "";
    if (notice) notice.textContent = "";

    const identifier = userInput.value;
    const password = passInput.value;
    const invalid = validateLoginInput(identifier, password);
    if (invalid) {
      errorBox.textContent = invalid;
      (identifier.trim() === "" ? userInput : passInput).focus();
      return;
    }

    setBusy(true);
    try {
      const login = await apiRequest("/api/auth/login", {
        method: "POST",
        body: readLoginPayload(identifier, password),
      });
      const token = login?.token;
      if (!token) throw new Error(MESSAGES.errors.unknown);

      const me = await apiRequest("/api/auth/me", { token });
      const canonical = storeSession(token, me, login.username);

      if (login.mustChangePassword === true) {
        const modal = doc.querySelector("sd-change-password-modal");
        const ok = await modal.promptChangePassword({
          token,
          username: canonical,
          currentPassword: password,
          voluntary: false,
        });
        if (!ok) return; // el modal limpia la sesión y vuelve a index.html
      }

      location.replace(getRedirectUrlForRole(me?.role));
    } catch (err) {
      sessionStorage.clear();
      errorBox.textContent = loginErrorMessage(err);
      passInput.focus();
    } finally {
      setBusy(false);
    }
  });
}

/* ------------------------------------------------------------- Registro */

/** Claves de error del backend → id del input del diálogo. */
const REGISTER_FIELDS = Object.freeze({
  username: "reg-username",
  email: "reg-email",
  password: "reg-password",
  confirmPassword: "reg-confirm-password",
});

function validateRegister({ username, email, password, confirmPassword }) {
  const errors = {};
  if (!username) errors.username = R.usernameRequired;
  else if (username.length < USERNAME_MIN || username.length > USERNAME_MAX) errors.username = R.usernameLength;
  else if (!USERNAME_PATTERN.test(username)) {
    errors.username = "El usuario solo admite letras, números, punto, guion y guion bajo.";
  }

  if (!email) errors.email = R.emailRequired;
  else if (!EMAIL_PATTERN.test(email)) errors.email = R.emailInvalid;

  if (!password) errors.password = R.passwordRequired;
  else if (!PASSWORD_PATTERN.test(password)) errors.password = R.passwordRule;

  if (!confirmPassword) errors.confirmPassword = R.confirmRequired;
  else if (confirmPassword !== password) errors.confirmPassword = R.confirmMismatch;
  return errors;
}

function initRegister(doc) {
  const dialog = doc.getElementById("register-dialog");
  const form = doc.getElementById("register-form");
  const openBtn = doc.getElementById("open-register");
  if (!dialog || !form || !openBtn) return;
  const cancelBtn = doc.getElementById("register-cancel");
  const submit = doc.getElementById("register-submit");
  const general = doc.getElementById("register-error");
  let busy = false;

  const input = (id) => doc.getElementById(id);

  const setFieldError = (id, message) => {
    const el = input(id);
    const box = form.querySelector(`.field__error[data-error-for="${id}"]`);
    if (box) box.textContent = message ?? "";
    if (el) el.setAttribute("aria-invalid", message ? "true" : "false");
    el?.closest(".field")?.classList.toggle("field--invalid", Boolean(message));
  };

  const clearErrors = () => {
    for (const id of Object.values(REGISTER_FIELDS)) setFieldError(id, "");
    general.textContent = "";
  };

  const showErrors = (errors) => {
    let first = null;
    for (const [key, id] of Object.entries(REGISTER_FIELDS)) {
      setFieldError(id, errors[key] ?? "");
      if (errors[key] && !first) first = input(id);
    }
    return first;
  };

  const setBusy = (value) => {
    busy = value;
    submit.disabled = value;
    cancelBtn.disabled = value;
    submit.textContent = value ? R.submitting : R.submit;
    form.setAttribute("aria-busy", String(value));
  };

  const close = () => {
    if (!busy && dialog.open) dialog.close();
  };

  openBtn.addEventListener("click", () => {
    form.reset();
    clearErrors();
    setBusy(false);
    if (!dialog.open) dialog.showModal();
    input("reg-username").focus();
  });

  cancelBtn.addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });
  let focusAfterClose = openBtn;
  dialog.addEventListener("close", () => {
    focusAfterClose?.focus();
    focusAfterClose = openBtn;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    clearErrors();

    const values = {
      username: input("reg-username").value.trim(),
      email: input("reg-email").value.trim(),
      password: input("reg-password").value,
      confirmPassword: input("reg-confirm-password").value,
    };
    const errors = validateRegister(values);
    if (Object.keys(errors).length > 0) {
      showErrors(errors)?.focus();
      return;
    }

    setBusy(true);
    try {
      const created = await apiRequest("/api/auth/register", {
        method: "POST",
        body: { username: values.username, email: values.email, password: values.password },
      });
      setBusy(false);
      focusAfterClose = doc.getElementById("password");
      dialog.close();
      const loginUser = doc.getElementById("username");
      loginUser.value = created?.username ?? values.username;
      doc.getElementById("login-error").textContent = "";
      const notice = doc.getElementById("login-notice");
      if (notice) notice.textContent = R.success;
    } catch (err) {
      setBusy(false);
      const fieldErrors = err?.fieldErrors ?? {};
      const mapped = {};
      const unmatched = [];
      for (const [key, message] of Object.entries(fieldErrors)) {
        if (key in REGISTER_FIELDS) mapped[key] = String(message);
        else unmatched.push(String(message));
      }
      const first = showErrors(mapped);
      general.textContent = unmatched.length
        ? unmatched.join(" · ")
        : Object.keys(mapped).length
          ? MESSAGES.errors.byStatus[400]
          : err?.message || MESSAGES.errors.unknown;
      (first ?? submit).focus();
    }
  });
}

/* ---------------------------------------------------------------- Inicio */

function init() {
  bindPasswordToggles(document);
  initLogin(document);
  initRegister(document);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
}
