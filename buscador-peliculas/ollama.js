import ollama from "ollama";

const MODELO = "qwen2.5:3b";

const ESQUEMA = {
  type: "object",
  properties: {
    filtro: { type: "object" },
    tema: { type: "string" }
  },
  required: ["filtro", "tema"]
};

const INSTRUCCIONES = `
Eres un generador de filtros MongoDB para la coleccion movies.

Campos permitidos en filtro:
title, year, genres, directors, cast, countries, imdb.rating.

Operadores permitidos: $gt, $gte, $lt, $lte, $eq, $ne, $in, $nin, $and, $or.

Devuelve solamente un JSON con dos claves:
- filtro: condiciones exactas como genero, anio, calificacion, director, actor o pais.
- tema: de que trata la historia, escrito en ingles. Si no hay tema, usa "".

Reglas:
- Los generos van en ingles: Comedy, Drama, Sci-Fi, Horror, Action, Romance, Thriller.
- "posterior a 2010" o "despues de 2010" es {"year": {"$gt": 2010}}.
- "calificacion superior a 8" es {"imdb.rating": {"$gt": 8}}.
- El tema nunca va dentro de filtro.
- No inventes campos. No incluyas explicaciones.

Ejemplos:
Pregunta: Peliculas estrenadas en 1999
{"filtro": {"year": 1999}, "tema": ""}

Pregunta: Peliculas de comedia posteriores a 2010
{"filtro": {"genres": "Comedy", "year": {"$gt": 2010}}, "tema": ""}

Pregunta: Peliculas sobre la soledad y la supervivencia
{"filtro": {}, "tema": "loneliness and survival"}

Pregunta: Peliculas con historias de supervivencia
{"filtro": {}, "tema": "survival stories"}

Pregunta: Peliculas de drama posteriores a 2000 sobre boxeadores
{"filtro": {"genres": "Drama", "year": {"$gt": 2000}}, "tema": "boxers"}
`;

export async function interpretarPregunta(pregunta) {
  const respuesta = await ollama.chat({
    model: MODELO,
    messages: [
      { role: "system", content: INSTRUCCIONES },
      { role: "user", content: `Pregunta: ${pregunta}` }
    ],
    format: ESQUEMA,
    options: { temperature: 0 },
    stream: false
  });

  return JSON.parse(respuesta.message.content);
}
