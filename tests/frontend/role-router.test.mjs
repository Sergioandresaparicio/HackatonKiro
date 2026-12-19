/**
 * Property 2: clasificación de rol total y estable.
 * **Validates: Requirements 7.1**
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homeForRole, portalForRole } from "../../frontend/Scripts/modules/sidebar-toggle.js";
import { forAll, int, pick, string } from "./gen.mjs";

const HOMES = new Set(["superadmin.html", "technician.html", "user.html"]);
const PORTAL_OF_HOME = { "superadmin.html": "admin", "technician.html": "technician", "user.html": "user" };

const ADMIN_ROLES = ["ADMIN", "SUPERADMIN"];
const TECH_ROLES = ["TECHNICIAN", "TECH", "TECNICO"];
const OTHER_ROLES = ["USER", "SUPPORT", "AUDITOR", "ADMINS", "TECHS", "SUPER_ADMIN", "TECHNICIANS", "ADMIN_1"];

/** Espacios que String.prototype.trim elimina (incluye Unicode). */
const PADDING = [" ", "\t", "\n", "\r", "\u00a0", "\u2003", "\u3000", "\ufeff"];

/**
 * Alfabeto arbitrario: ASCII, espacios y Unicode. Se excluyen a propósito los caracteres cuya
 * mayúscula es una letra ASCII (ſ → S, ı → I, K Kelvin → K) para que el oráculo sea independiente.
 */
const ALPHABET = [
  ..."aAdDmMiInNtTeEcChHuUsSrR019 _-.@",
  "\t", "\n", "\u00a0", "ñ", "é", "€", "中", "😀", "\u200b", "ß",
  "ADMIN", "TECH", "TECNICO", "SUPER",
];

/** Cambia aleatoriamente mayúsculas/minúsculas de cada letra ASCII. */
function caseShuffle(rng, text) {
  return [...text].map((c) => (/[A-Za-z]/.test(c) ? (rng() < 0.5 ? c.toLowerCase() : c.toUpperCase()) : c)).join("");
}

function pad(rng, text) {
  const side = () => string(rng, { alphabet: PADDING, maxLen: 3 });
  return side() + text + side();
}

/** Oráculo independiente de la implementación: regex ASCII sin bandera `u`. */
function expectedHome(value) {
  const s = String(value ?? "");
  if (/^\s*(ADMIN|SUPERADMIN)\s*$/i.test(s)) return "superadmin.html";
  if (/^\s*(TECHNICIAN|TECH|TECNICO)\s*$/i.test(s)) return "technician.html";
  return "user.html";
}

function genRole(rng) {
  switch (int(rng, 0, 6)) {
    case 0: return null;
    case 1: return undefined;
    case 2: return pick(rng, [0, 1, -1, 42, 3.14, NaN, Infinity]);
    case 3: return pad(rng, caseShuffle(rng, pick(rng, ADMIN_ROLES)));
    case 4: return pad(rng, caseShuffle(rng, pick(rng, TECH_ROLES)));
    case 5: return pad(rng, caseShuffle(rng, pick(rng, OTHER_ROLES)));
    default: return string(rng, { alphabet: ALPHABET, maxLen: 12 });
  }
}

test("Property 2: homeForRole es total, estable y coincide con la clasificación", () => {
  forAll(
    "role-router",
    (rng) => {
      const role = genRole(rng);
      const variant = pad(rng, caseShuffle(rng, String(role ?? "")));
      return { role, variant };
    },
    ({ role, variant }) => {
      const home = homeForRole(role);
      assert.ok(HOMES.has(home), `destino fuera del conjunto: ${home}`);
      assert.equal(home, expectedHome(role));
      if (role !== null && role !== undefined) assert.equal(homeForRole(variant), home);
      assert.equal(portalForRole(role), PORTAL_OF_HOME[home]);
      return true;
    },
    { runs: 500 }
  );
});

test("homeForRole: ejemplos concretos", () => {
  for (const r of ADMIN_ROLES) assert.equal(homeForRole(` ${r.toLowerCase()} `), "superadmin.html");
  for (const r of TECH_ROLES) assert.equal(homeForRole(`\t${r}\n`), "technician.html");
  for (const r of ["", "   ", null, undefined, 0, "SUPPORT", "USER", "ADMINS"]) {
    assert.equal(homeForRole(r), "user.html");
  }
});

test("main.js reutiliza homeForRole sin ramas de rol propias", (t) => {
  const mainPath = fileURLToPath(new URL("../../frontend/Scripts/main.js", import.meta.url));
  if (!existsSync(mainPath)) {
    t.skip("frontend/Scripts/main.js aún no existe");
    return;
  }
  const source = readFileSync(mainPath, "utf8");
  assert.match(
    source,
    /import\s*\{[^}]*\bhomeForRole\b[^}]*\}\s*from\s*["']\.\/modules\/sidebar-toggle\.js["']/,
    "main.js debe importar homeForRole desde ./modules/sidebar-toggle.js"
  );
  for (const literal of ["SUPPORT", "SUPERADMIN", "TECHNICIAN", "TECNICO"]) {
    assert.ok(
      !new RegExp(`["'\`]${literal}["'\`]`).test(source),
      `main.js no debe contener el literal de rol "${literal}"`
    );
  }
});
