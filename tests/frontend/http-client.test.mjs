import { test } from "node:test";
import assert from "node:assert/strict";
import { forAll, int, string } from "./gen.mjs";
import { extractMessage, apiRequest, ApiError } from "../../frontend/Scripts/config/http-client.js";
import { MESSAGES } from "../../frontend/Scripts/constants/messages.es.js";

const FIELD_ALPHABET = [..."abcdefghijklmnopqrstuvwxyzABCXYZ_0123456789"];
const VALUE_ALPHABET = ["a", "Z", "0", " ", "·", " · ", "ñ", "é", "€", "😀", "日本", "<b>", "\"", "'", "\n", "-", "."];

function genErrors(rng) {
  const errors = {};
  const count = int(rng, 1, 6);
  while (Object.keys(errors).length < count) {
    const field = "f" + string(rng, { alphabet: FIELD_ALPHABET, maxLen: 12 });
    errors[field] = string(rng, { alphabet: VALUE_ALPHABET, maxLen: 15 }); // puede ser ""
  }
  return errors;
}

/**
 * Property 5: mensaje de errores de validación.
 * **Validates: Requirements 6.5**
 */
test("Property 5: extractMessage une payload.errors con ' · '", () => {
  forAll(
    "extractMessage errors join",
    genErrors,
    (errors) => extractMessage({ errors, message: "x" }, 400) === Object.values(errors).join(" · "),
    { runs: 300 }
  );
});

test("extractMessage: orden de respaldo message → error → byStatus → unknown", () => {
  assert.equal(extractMessage({ errors: {}, message: "m", error: "e" }, 400), "m");
  assert.equal(extractMessage({ message: "  ", error: "e" }, 409), "e");
  assert.equal(extractMessage({}, 404), MESSAGES.errors.byStatus[404]);
  assert.equal(extractMessage(null, 403), MESSAGES.errors.byStatus[403]);
  assert.equal(extractMessage(null, 418), MESSAGES.errors.unknown);
});

function withGlobals(overrides, fn) {
  const saved = {};
  for (const key of Object.keys(overrides)) {
    saved[key] = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value: overrides[key], configurable: true, writable: true });
  }
  const restore = () => {
    for (const key of Object.keys(overrides)) {
      if (saved[key]) Object.defineProperty(globalThis, key, saved[key]);
      else delete globalThis[key];
    }
  };
  return Promise.resolve().then(fn).finally(restore);
}

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
  };
};

test("apiRequest: 400 con errors rechaza con ApiError y fieldErrors", async () => {
  const errors = { title: "a", description: "b" };
  await withGlobals(
    {
      sessionStorage: memoryStorage(),
      location: { pathname: "/create-ticket.html", replace() {} },
      fetch: async () =>
        new Response(JSON.stringify({ status: 400, errors }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }),
    },
    async () => {
      await assert.rejects(apiRequest("/api/tickets", { method: "POST", body: {} }), (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 400);
        assert.equal(err.message, "a · b");
        assert.deepEqual(err.fieldErrors, errors);
        return true;
      });
    }
  );
});

test("apiRequest: fallo de red produce ApiError con status 0", async () => {
  await withGlobals(
    {
      sessionStorage: memoryStorage(),
      location: { pathname: "/user.html", replace() {} },
      fetch: async () => {
        throw new TypeError("Failed to fetch");
      },
    },
    async () => {
      await assert.rejects(apiRequest("/api/tickets"), (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 0);
        assert.equal(err.message, MESSAGES.errors.network);
        return true;
      });
    }
  );
});
