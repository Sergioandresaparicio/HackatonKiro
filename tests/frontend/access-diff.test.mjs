/**
 * Property 3: diffAccess aplica exactamente las diferencias.
 * **Validates: Requirements 14.2**
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { forAll, int, pick } from "./gen.mjs";
import { diffAccess, applyDiff } from "../../frontend/Scripts/utils/access-diff.js";

const ROLES = ["ADMIN", "TECHNICIAN", "USER", "AUDITOR", "SUPPORT_L2", "Custom_Role", "reporter"];
const PERMISSIONS = [
  "TICKET_READ_ALL",
  "REPORT_READ",
  "USER_READ",
  "USER_WRITE",
  "TICKET_CREATE",
  "TICKET_ASSIGN",
  "ROLE_MANAGE",
];
const PADDING = ["", "", " ", "  ", "\t"];

function randomCase(rng, value) {
  return [...value].map((c) => (rng() < 0.5 ? c.toLowerCase() : c.toUpperCase())).join("");
}

function noisy(rng, value) {
  return pick(rng, PADDING) + randomCase(rng, value) + pick(rng, PADDING);
}

function genPermissions(rng) {
  if (rng() < 0.15) return undefined;
  const len = int(rng, 0, 8);
  const out = [];
  for (let i = 0; i < len; i += 1) {
    // Duplicados frecuentes por el pool pequeño; a veces valores vacíos/nulos.
    const r = rng();
    if (r < 0.05) out.push("   ");
    else if (r < 0.08) out.push(null);
    else out.push(noisy(rng, pick(rng, PERMISSIONS)));
  }
  return out;
}

function genState(rng) {
  return { role: noisy(rng, pick(rng, ROLES)), permissions: genPermissions(rng) };
}

function genPair(rng) {
  const original = genState(rng);
  // A veces el editado parte del original (cambios pequeños) para cubrir diffs vacíos o parciales.
  const edited =
    rng() < 0.3
      ? { role: noisy(rng, original.role.trim()), permissions: original.permissions && [...original.permissions] }
      : genState(rng);
  return { original, edited };
}

const normRole = (r) => String(r ?? "").trim().toUpperCase();
const normSet = (perms) =>
  new Set((perms ?? []).map((p) => String(p ?? "").trim().toUpperCase()).filter(Boolean));
const sorted = (iter) => [...iter].sort();

test("applyDiff(original, diffAccess(original, edited)) reproduce el estado editado normalizado", () => {
  forAll("apply-diff-roundtrip", genPair, ({ original, edited }) => {
    const result = applyDiff(original, diffAccess(original, edited));
    assert.equal(result.role, normRole(edited.role));
    assert.deepEqual(sorted(new Set(result.permissions)), sorted(normSet(edited.permissions)));
    return true;
  }, { runs: 300 });
});

test("addPermissions y removePermissions son disjuntos y sin duplicados", () => {
  forAll("add-remove-disjoint", genPair, ({ original, edited }) => {
    const d = diffAccess(original, edited);
    const add = new Set(d.addPermissions);
    const remove = new Set(d.removePermissions);
    assert.equal(add.size, d.addPermissions.length, "duplicados en addPermissions");
    assert.equal(remove.size, d.removePermissions.length, "duplicados en removePermissions");
    for (const p of add) assert.ok(!remove.has(p), `permiso ${p} en add y remove`);
    return true;
  }, { runs: 300 });
});

test("diffAccess(x, x) no reporta cambios", () => {
  forAll("diff-identity", genState, (x) => {
    const d = diffAccess(x, x);
    assert.equal(d.roleChanged, false);
    assert.deepEqual(d.addPermissions, []);
    assert.deepEqual(d.removePermissions, []);
    assert.equal(d.hasChanges, false);
    return true;
  }, { runs: 300 });
});

test("hasChanges equivale a roleChanged || add no vacío || remove no vacío", () => {
  forAll("has-changes-consistency", genPair, ({ original, edited }) => {
    const d = diffAccess(original, edited);
    assert.equal(
      d.hasChanges,
      d.roleChanged || d.addPermissions.length > 0 || d.removePermissions.length > 0
    );
    assert.equal(d.roleChanged, normRole(original.role) !== normRole(edited.role));
    return true;
  }, { runs: 300 });
});
