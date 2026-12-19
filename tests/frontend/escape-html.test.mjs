/**
 * Property 1: escapeHtml neutraliza HTML y es reversible.
 * **Validates: Requirements 5.3**
 */
import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../../frontend/Scripts/utils/shadow-styles.js";
import { forAll, string } from "./gen.mjs";

const ALPHABET = [
  ..."&<>\"'",
  ..."&<>\"'",
  "&amp;", "&lt;", "&gt;", "&quot;", "&#39;", "&#x27;", "&nbsp;", "&",
  ..."aZ09 ;#/=",
  " ", "\t", "\n", "\r", "\u00a0",
  "ñ", "é", "€", "中", "😀", "\u200b",
  "<script>", "</div>", "onerror=",
];

const ENTITY_START = /&(?!amp;|lt;|gt;|quot;|#39;)/;

function decode(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

test("Property 1: escapeHtml neutraliza HTML y es reversible", () => {
  forAll(
    "escapeHtml",
    (rng) => string(rng, { alphabet: ALPHABET, maxLen: 30 }),
    (s) => {
      const out = escapeHtml(s);
      assert.ok(!/[<>"']/.test(out), `quedan caracteres peligrosos en ${JSON.stringify(out)}`);
      assert.ok(!ENTITY_START.test(out), `& sin entidad válida en ${JSON.stringify(out)}`);
      assert.equal(decode(out), s);
      return true;
    },
    { runs: 300 }
  );
});

test("escapeHtml: null y undefined devuelven cadena vacía", () => {
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(undefined), "");
});

test("escapeHtml: números y otros valores se convierten con String", () => {
  assert.equal(escapeHtml(42), "42");
  assert.equal(escapeHtml(0), "0");
  assert.equal(escapeHtml(-3.5), "-3.5");
  assert.equal(escapeHtml(false), "false");
});

test("escapeHtml: ejemplo concreto", () => {
  assert.equal(
    escapeHtml(`<img src="x" onerror='a&b'>`),
    "&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;"
  );
});
