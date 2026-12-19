// Única fuente de reglas de validación del frontend, alineadas con el backend.
// Funciones puras (sin DOM): devuelven "" si el valor es válido o un mensaje en español.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 50;
export const PASSWORD_MIN = 6;
export const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;
export const EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const PASSWORD_PATTERN = /^(?=.*[A-Z])(?=.*[^a-zA-Z0-9\s]).{6,}$/;
export const SPECIALTY_MAX = 100;
export const TITLE_MIN = 5;
export const TITLE_MAX = 150;
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 2000;
export const JUSTIFICATION_MAX = 300;
export const CATALOG_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,49}$/;

const text = (value) => (value == null ? "" : String(value));

export function validateUsername(value) {
  const v = text(value).trim();
  if (!v) return "El nombre de usuario es obligatorio.";
  if (v.length < USERNAME_MIN || v.length > USERNAME_MAX) {
    return `El nombre de usuario debe tener entre ${USERNAME_MIN} y ${USERNAME_MAX} caracteres.`;
  }
  if (!USERNAME_PATTERN.test(v)) {
    return "El nombre de usuario solo admite letras, números, punto, guion y guion bajo.";
  }
  return "";
}

export function validateEmail(value) {
  const v = text(value).trim();
  if (!v) return "El correo electrónico es obligatorio.";
  if (!EMAIL_PATTERN.test(v)) return "Introduce un correo electrónico válido.";
  return "";
}

export function validatePassword(pwd, { current = "", confirm } = {}) {
  const v = text(pwd);
  if (!v) return "La contraseña es obligatoria.";
  if (!PASSWORD_PATTERN.test(v)) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres, una mayúscula y un carácter especial.`;
  }
  if (current && v === text(current)) return "La nueva contraseña debe ser distinta de la actual.";
  if (confirm !== undefined && v !== text(confirm)) return "Las contraseñas no coinciden.";
  return "";
}

const result = (errors) => ({ valid: Object.keys(errors).length === 0, errors });

export function validateNewUser({ username, email, password, confirmPassword } = {}) {
  const errors = {};
  const u = validateUsername(username);
  if (u) errors.username = u;
  const e = validateEmail(email);
  if (e) errors.email = e;
  const p = validatePassword(password);
  if (p) errors.password = p;
  if (confirmPassword !== undefined && text(confirmPassword) !== text(password)) {
    errors.confirmPassword = "Las contraseñas no coinciden.";
  }
  return result(errors);
}

export function validateTicket({ title, description, category, priority } = {}) {
  const errors = {};
  const t = text(title).trim();
  if (t.length < TITLE_MIN || t.length > TITLE_MAX) {
    errors.title = `El título debe tener entre ${TITLE_MIN} y ${TITLE_MAX} caracteres.`;
  }
  const d = text(description).trim();
  if (d.length < DESCRIPTION_MIN || d.length > DESCRIPTION_MAX) {
    errors.description = `La descripción debe tener entre ${DESCRIPTION_MIN} y ${DESCRIPTION_MAX} caracteres.`;
  }
  if (!text(category).trim()) errors.category = "Selecciona una categoría.";
  if (!text(priority).trim()) errors.priority = "Selecciona una prioridad.";
  return result(errors);
}

export function validateSpecialty(value) {
  if (text(value).trim().length > SPECIALTY_MAX) {
    return `La especialidad no puede superar los ${SPECIALTY_MAX} caracteres.`;
  }
  return "";
}

export function validateCatalogName(value) {
  const v = text(value).trim();
  if (!v) return "El nombre es obligatorio.";
  if (!CATALOG_NAME_PATTERN.test(v)) {
    return "El nombre debe empezar por una letra y solo admite letras, números y guion bajo (máximo 50).";
  }
  return "";
}

export function validateJustification(value) {
  const v = text(value).trim();
  if (!v) return "La justificación es obligatoria.";
  if (v.length > JUSTIFICATION_MAX) {
    return `La justificación no puede superar los ${JUSTIFICATION_MAX} caracteres.`;
  }
  return "";
}
