import { client, db } from "./conexion.js";
import { generarEmbeddingsDocumentos } from "./embeddings.js";

const LIMITE = Number(process.env.LIMITE_PELICULAS) || 1500;
const TAMANO_LOTE = 32;

const origen = db.collection("movies");
const destino = db.collection("movies_ia");

function textoDePelicula(pelicula) {
  return [
    `Titulo: ${pelicula.title || ""}`,
    `Genero: ${(pelicula.genres || []).join(", ")}`,
    `Historia: ${pelicula.plot || ""}`
  ].join("\n");
}

try {
  // Se toman las peliculas con mas votos para cubrir titulos conocidos y recientes.
  // Un limit(100) sin orden puede devolver solo peliculas antiguas.
  const peliculas = await origen
    .find({
      plot: { $type: "string", $ne: "" },
      year: { $type: "number" },
      "imdb.votes": { $type: "number" }
    })
    .sort({ "imdb.votes": -1 })
    .limit(LIMITE)
    .toArray();

  const existentes = await destino
    .find({}, { projection: { _id: 1 } })
    .toArray();
  const procesadas = new Set(existentes.map((pelicula) => String(pelicula._id)));
  const pendientes = peliculas.filter((pelicula) => !procesadas.has(String(pelicula._id)));

  console.log(`Seleccionadas: ${peliculas.length}. Pendientes: ${pendientes.length}.`);

  for (let inicio = 0; inicio < pendientes.length; inicio += TAMANO_LOTE) {
    const lote = pendientes.slice(inicio, inicio + TAMANO_LOTE);
    const vectores = await generarEmbeddingsDocumentos(lote.map(textoDePelicula));

    await destino.bulkWrite(
      lote.map((pelicula, indice) => ({
        replaceOne: {
          filter: { _id: pelicula._id },
          replacement: { ...pelicula, embedding: vectores[indice] },
          upsert: true
        }
      }))
    );

    console.log(`Procesadas ${inicio + lote.length} de ${pendientes.length}`);
  }

  console.log(`Total en movies_ia: ${await destino.countDocuments()}`);
} finally {
  await client.close();
}
