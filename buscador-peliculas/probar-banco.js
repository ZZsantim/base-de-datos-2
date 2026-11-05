// Ejecuta el banco de preguntas de la seccion 7 contra Atlas y Ollama.
import { crearAsistente } from "./asistente.js";
import { client, db } from "./conexion.js";
import { generarEmbedding } from "./embeddings.js";
import { interpretarPregunta } from "./ollama.js";
import { BANCO } from "./preguntas.js";

const responder = crearAsistente({
  db,
  interpretar: interpretarPregunta,
  generarEmbedding
});

let aprobadas = 0;

try {
  for (const { pregunta, estrategia } of BANCO) {
    const respuesta = await responder(pregunta);
    const correcta = respuesta.estrategia === estrategia;
    const conDatos = respuesta.total > 0;
    if (correcta && conDatos) aprobadas += 1;

    const estado = !correcta ? "REVISAR" : conDatos ? "OK" : "SIN DATOS";
    console.log(`\n${estado} | ${pregunta}`);
    console.log(`Estrategia: ${respuesta.estrategia} (esperada: ${estrategia})`);
    console.log(`Filtro: ${JSON.stringify(respuesta.filtro)}`);
    console.log(`Tema: ${respuesta.tema || "-"}`);
    if (respuesta.aviso) console.log(`Aviso: ${respuesta.aviso}`);

    for (const pelicula of respuesta.peliculas) {
      const nota = pelicula.imdb?.rating ?? "s/d";
      console.log(`  - ${pelicula.title} (${pelicula.year}) IMDb ${nota}`);
    }
  }

  console.log(`\nAprobadas: ${aprobadas} de ${BANCO.length}`);
} finally {
  await client.close();
}
