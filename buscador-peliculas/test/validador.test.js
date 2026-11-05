import assert from "node:assert/strict";
import test from "node:test";
import { FiltroInvalidoError, validarFiltro } from "../validador.js";

test("acepta un filtro valido y traduce el genero", () => {
  assert.deepEqual(validarFiltro({ genres: "Comedia", year: { $gt: 2010 } }), {
    genres: "Comedy",
    year: { $gt: 2010 }
  });
});

test("convierte una lista en $in", () => {
  assert.deepEqual(validarFiltro({ genres: ["Terror", "Suspenso"] }), {
    genres: { $in: ["Horror", "Thriller"] }
  });
});

const invalidos = [
  ["campo no permitido", { password: "x" }],
  ["$where", { $where: "sleep(1000)" }],
  ["$regex", { title: { $regex: ".*" } }],
  ["$expr", { $expr: { $gt: ["$year", 2000] } }],
  ["anio como texto", { year: "2010" }],
  ["anio fuera de rango", { year: 99999 }],
  ["calificacion alta", { "imdb.rating": { $gt: 11 } }],
  ["genero inexistente", { genres: "Inventado" }],
  ["$gt sobre texto", { title: { $gt: "A" } }],
  ["lista vacia", { year: { $in: [] } }],
  ["no es objeto", "drop"]
];

for (const [nombre, filtro] of invalidos) {
  test(`rechaza ${nombre}`, () => {
    assert.throws(() => validarFiltro(filtro), FiltroInvalidoError);
  });
}

test("limita niveles y cantidad de condiciones", () => {
  const profundo = { $and: [{ $and: [{ $and: [{ $and: [{ year: 2000 }] }] }] }] };
  assert.throws(() => validarFiltro(profundo), FiltroInvalidoError);

  const largo = { $or: Array.from({ length: 11 }, () => ({ year: 2000 })) };
  assert.throws(() => validarFiltro(largo), FiltroInvalidoError);
});
