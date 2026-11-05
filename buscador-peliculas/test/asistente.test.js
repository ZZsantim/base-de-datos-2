import assert from "node:assert/strict";
import test from "node:test";
import {
  analizarPregunta,
  crearAsistente,
  filtroParaVector,
  quitarDuplicados
} from "../asistente.js";
import { interpretarConReglas } from "../reglas.js";

const modelo = (respuesta) => async () => respuesta;

test("el modelo no puede inventar un genero", async () => {
  const analisis = await analizarPregunta(
    "Películas posteriores a 2005 sobre viajes espaciales.",
    modelo({ filtro: { genres: "Sci-Fi", year: { $gt: 2005 } }, tema: "space travel" })
  );

  assert.deepEqual(analisis.filtro, { year: { $gt: 2005 } });
  assert.equal(analisis.estrategia, "hibrida");
});

test("miedo y suspenso no se convierten en genero", async () => {
  const analisis = await analizarPregunta(
    "Películas que transmitan miedo y suspenso psicológico.",
    modelo({ filtro: { genres: { $in: ["Horror", "Thriller"] } }, tema: "fear" })
  );

  assert.equal(analisis.estrategia, "semantica");
});

test("las reglas completan una calificacion omitida", async () => {
  const analisis = await analizarPregunta(
    "¿Qué películas tienen una calificación superior a 8?",
    modelo({ filtro: {}, tema: "" })
  );

  assert.deepEqual(analisis.filtro, { "imdb.rating": { $gt: 8 } });
  assert.equal(analisis.estrategia, "json");
});

test("usa reglas si el modelo entrega JSON invalido", async () => {
  const analisis = await analizarPregunta("Películas de comedia posteriores a 2010", async () =>
    JSON.parse("no es json")
  );

  assert.equal(analisis.origen, "reglas");
  assert.deepEqual(analisis.filtro, { genres: "Comedy", year: { $gt: 2010 } });
});

test("usa reglas si el modelo entrega un operador prohibido", async () => {
  const analisis = await analizarPregunta(
    "Películas estrenadas en 1999",
    modelo({ filtro: { $where: "1" }, tema: "" })
  );

  assert.equal(analisis.origen, "reglas");
  assert.deepEqual(analisis.filtro, { year: 1999 });
});

test("propaga errores de conexion con Ollama", async () => {
  await assert.rejects(
    analizarPregunta("Películas de 1999", async () => {
      throw new Error("fetch failed");
    }),
    /fetch failed/
  );
});

test("sin criterios busca por significado", async () => {
  const analisis = await analizarPregunta("Algo triste", modelo({ filtro: {}, tema: "" }));
  assert.equal(analisis.estrategia, "semantica");
  assert.equal(analisis.tema, "Algo triste");
});

test("las reglas extraen un tema", () => {
  assert.equal(
    interpretarConReglas(
      "Películas de ciencia ficción posteriores a 2015 sobre inteligencia artificial"
    ).tema,
    "inteligencia artificial"
  );
});

test("adapta el filtro a $vectorSearch", () => {
  assert.deepEqual(filtroParaVector({ genres: "Sci-Fi", year: { $gt: 2000, $lt: 2010 } }), {
    $and: [{ genres: "Sci-Fi" }, { year: { $gt: 2000 } }, { year: { $lt: 2010 } }]
  });
  assert.deepEqual(filtroParaVector({ year: 1999 }), { year: 1999 });
});

test("cada estrategia consulta la coleccion correcta", async () => {
  const llamadas = [];
  const cursor = {
    project: () => cursor,
    sort: () => cursor,
    limit: () => cursor,
    maxTimeMS: () => cursor,
    toArray: async () => [{ title: "Prueba" }]
  };
  const db = {
    collection: (nombre) => ({
      find: () => (llamadas.push([nombre, "find"]), cursor),
      aggregate: (etapas) => (llamadas.push([nombre, etapas[0].$vectorSearch.filter]), cursor)
    })
  };
  const responder = crearAsistente({
    db,
    interpretar: async (pregunta) =>
      pregunta.includes("espacio")
        ? { filtro: { year: { $gt: 2010 } }, tema: "space" }
        : { filtro: { year: 1999 }, tema: "" },
    generarEmbedding: async () => [0.1]
  });

  await responder("Películas de 1999");
  await responder("Películas posteriores a 2010 sobre el espacio");

  assert.deepEqual(llamadas, [
    ["movies", "find"],
    ["movies_ia", { year: { $gt: 2010 } }]
  ]);
});

test("quita peliculas repetidas y respeta el limite", () => {
  const peliculas = [
    { title: "A", year: 1999 },
    { title: "A", year: 1999 },
    { title: "A", year: 2000 },
    { title: "B", year: 2001 }
  ];

  assert.deepEqual(quitarDuplicados(peliculas, 2), [
    { title: "A", year: 1999 },
    { title: "A", year: 2000 }
  ]);
});
