import { readFile } from "node:fs/promises";
import { setTimeout as esperar } from "node:timers/promises";
import { client, db } from "./conexion.js";

const NOMBRE = "indice_vectorial";
const INTENTOS = 60;

const definicion = JSON.parse(
  await readFile(new URL("./indice-vectorial.json", import.meta.url), "utf8")
);

const coleccion = db.collection("movies_ia");

try {
  const actuales = await coleccion.listSearchIndexes(NOMBRE).toArray();

  if (actuales.length === 0) {
    await coleccion.createSearchIndex({ name: NOMBRE, type: "vectorSearch", definition: definicion });
    console.log(`Indice ${NOMBRE} solicitado.`);
  } else {
    console.log(`El indice ${NOMBRE} ya existe.`);
  }

  for (let intento = 0; intento < INTENTOS; intento += 1) {
    const [indice] = await coleccion.listSearchIndexes(NOMBRE).toArray();
    console.log(`Estado: ${indice?.status ?? "pendiente"}`);

    if (indice?.queryable) {
      console.log("Indice listo para consultas.");
      process.exitCode = 0;
      break;
    }

    if (intento === INTENTOS - 1) {
      console.error("El indice aun no esta listo. Revise su estado en Atlas.");
      process.exitCode = 1;
    }

    await esperar(5000);
  }
} catch (error) {
  console.error(`No se pudo crear el indice: ${error.message}`);
  console.error("Creelo en Atlas con el contenido de indice-vectorial.json.");
  process.exitCode = 1;
} finally {
  await client.close();
}
