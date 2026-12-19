/**
 * Construcción y validación del payload de login (funciones puras, sin DOM).
 * Requirements 10.1, 10.2.
 */
import { MESSAGES } from "../constants/messages.es.js";

/** Rama "@" → email en minúsculas; si no, username preservando mayúsculas. */
export function readLoginPayload(identifier, password) {
  const id = String(identifier ?? "").trim();
  if (id.includes("@")) {
    return { email: id.toLowerCase(), identifier: id, password };
  }
  return { username: id, identifier: id, password };
}

/** Devuelve el mensaje de error o "" si los campos son válidos. */
export function validateLoginInput(identifier, password) {
  if (String(identifier ?? "").trim() === "") return MESSAGES.login.identifierRequired;
  if (String(password ?? "") === "") return MESSAGES.login.passwordRequired;
  return "";
}
