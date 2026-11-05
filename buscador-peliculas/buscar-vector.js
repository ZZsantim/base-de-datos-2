// Paso 6.2.5 de la guia: prueba directa de la busqueda semantica.
import { client, db } from "./conexion.js";
import { generarEmbedding } from "./embeddings.js";

const pregunta = process.argv[2] || "Survival in hostile places";

try {
  const vector = await generarEmbedding(pregunta);

  const resultados = await db
    .collection("movies_ia")
    .aggregate([
      {
        $vectorSearch: {
          index: "indice_vectorial",
          path: "embedding",
          queryVector: vector,
          numCandidates: 100,
          limit: 5
        }
      },
      {
        $project: {
          title: 1,
          year: 1,
          plot: 1,
          score: { $meta: "vectorSearchScore" }
        }
      }
    ])
    .toArray();

  console.log(resultados);
} finally {
  await client.close();
}
