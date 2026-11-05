import { crearApp } from "./app.js";
import { crearAsistente } from "./asistente.js";
import { db } from "./conexion.js";
import { generarEmbedding } from "./embeddings.js";
import { interpretarPregunta } from "./ollama.js";

const PUERTO = Number(process.env.PUERTO) || 3000;

const responder = crearAsistente({
  db,
  interpretar: interpretarPregunta,
  generarEmbedding
});

crearApp(responder).listen(PUERTO, "127.0.0.1", () => {
  console.log(`Aplicacion disponible en http://localhost:${PUERTO}`);
});
