// Property 4: etiquetas ES/EN equivalentes.
// **Validates: Requirements 8.9, 18.6**
import { test } from "node:test";
import assert from "node:assert/strict";
import { forAll, int, pick } from "./gen.mjs";
import {
  categoryLabel,
  priorityLabel,
  priorityRank,
  priorityClass,
  toApiCategory,
  toApiPriority,
} from "../../frontend/Scripts/constants/messages.tickets.es.js";

const CATEGORY_PAIRS = [
  ["REDES", "NETWORK"],
  ["ACCESOS", "ACCESS"],
  ["OTROS", "OTHER"],
];
const PRIORITY_PAIRS = [
  ["BAJA", "LOW"],
  ["MEDIA", "MEDIUM"],
  ["ALTA", "HIGH"],
  ["CRITICA", "CRITICAL"],
];
const WHITESPACE = [" ", "\t", "\n", "  "];

/** Cambia mayúsculas/minúsculas carácter a carácter y añade espacios exteriores aleatorios. */
function scramble(rng, key) {
  const cased = [...key].map((ch) => (rng() < 0.5 ? ch.toLowerCase() : ch.toUpperCase())).join("");
  const pad = () => Array.from({ length: int(rng, 0, 2) }, () => pick(rng, WHITESPACE)).join("");
  return pad() + cased + pad();
}

function genPair(pairs) {
  return (rng) => {
    const [canonical, alias] = pick(rng, pairs);
    return { canonical: scramble(rng, canonical), alias: scramble(rng, alias), english: alias };
  };
}

test("Property 4: categorías ES/EN tienen la misma etiqueta y el mismo valor de API", () => {
  forAll("category ES/EN", genPair(CATEGORY_PAIRS), ({ canonical, alias, english }) => {
    assert.equal(categoryLabel(canonical), categoryLabel(alias));
    assert.notEqual(categoryLabel(canonical), canonical);
    assert.equal(toApiCategory(canonical), english);
    assert.equal(toApiCategory(alias), english);
    return true;
  });
});

test("Property 4: prioridades ES/EN tienen la misma etiqueta, clase, orden y valor de API", () => {
  forAll("priority ES/EN", genPair(PRIORITY_PAIRS), ({ canonical, alias, english }) => {
    assert.equal(priorityLabel(canonical), priorityLabel(alias));
    assert.notEqual(priorityLabel(canonical), canonical);
    assert.equal(priorityClass(canonical), priorityClass(alias));
    assert.notEqual(priorityClass(canonical), "");
    assert.equal(priorityRank(canonical), priorityRank(alias));
    assert.notEqual(priorityRank(canonical), 99);
    assert.equal(toApiPriority(canonical), english);
    assert.equal(toApiPriority(alias), english);
    return true;
  });
});

test("HARDWARE y SOFTWARE se mapean a sí mismos en cualquier combinación de mayúsculas", () => {
  forAll("category sin alias", (rng) => {
    const key = pick(rng, ["HARDWARE", "SOFTWARE"]);
    return { key, input: scramble(rng, key) };
  }, ({ key, input }) => {
    assert.equal(toApiCategory(input), key);
    assert.equal(categoryLabel(input), key === "HARDWARE" ? "Hardware" : "Software");
    return true;
  });
});

test("CRÍTICA con tilde equivale a CRITICA y CRITICAL", () => {
  for (const input of ["CRÍTICA", "crítica", "  Crítica "]) {
    assert.equal(priorityLabel(input), priorityLabel("CRITICA"));
    assert.equal(priorityClass(input), priorityClass("CRITICAL"));
    assert.equal(priorityRank(input), priorityRank("CRITICAL"));
    assert.equal(priorityRank(input), 0);
    assert.equal(toApiPriority(input), "CRITICAL");
  }
});

test("orden de prioridad: crítica 0, alta 1, media 2, baja 3", () => {
  assert.deepEqual(
    PRIORITY_PAIRS.map(([es, en]) => [priorityRank(es), priorityRank(en)]),
    [[3, 3], [2, 2], [1, 1], [0, 0]],
  );
});
