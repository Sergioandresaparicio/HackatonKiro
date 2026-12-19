/**
 * Generadores aleatorios con semilla fija para pruebas de propiedades (node:test, sin npm).
 * Semilla configurable con la variable de entorno PBT_SEED.
 */
export const SEED = Number(process.env.PBT_SEED ?? 20260101);

/** PRNG mulberry32: devuelve una función que produce floats en [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Entero uniforme en [min, max] (ambos incluidos). */
export function int(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Elemento aleatorio de un arreglo no vacío. */
export function pick(rng, arr) {
  return arr[int(rng, 0, arr.length - 1)];
}

const DEFAULT_ALPHABET = [..."abcXYZ019 _-.@"];

/**
 * Cadena aleatoria. `alphabet` puede ser string o arreglo de fragmentos (cada fragmento cuenta como una pieza).
 * @param {() => number} rng
 * @param {{ alphabet?: string | string[], maxLen?: number }} [options]
 */
export function string(rng, { alphabet = DEFAULT_ALPHABET, maxLen = 20 } = {}) {
  const pieces = typeof alphabet === "string" ? [...alphabet] : alphabet;
  const len = int(rng, 0, maxLen);
  let out = "";
  for (let i = 0; i < len; i += 1) out += pick(rng, pieces);
  return out;
}

/**
 * Ejecuta `predicate` sobre `runs` valores generados por `gen(rng)` (mínimo 100).
 * El predicado falla si devuelve `false` o lanza. El error incluye semilla, índice y contraejemplo.
 */
export function forAll(name, gen, predicate, { runs = 200 } = {}) {
  const total = Math.max(100, runs);
  const rng = mulberry32(SEED);
  for (let i = 0; i < total; i += 1) {
    const value = gen(rng);
    let ok;
    let cause;
    try {
      ok = predicate(value);
    } catch (err) {
      ok = false;
      cause = err;
    }
    if (ok === false) {
      const error = new Error(
        `Propiedad "${name}" falló (seed=${SEED}, run=${i}): contraejemplo ${JSON.stringify(value)}` +
          (cause ? ` — ${cause.message}` : "")
      );
      if (cause) error.cause = cause;
      throw error;
    }
  }
}
