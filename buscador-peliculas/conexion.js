import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const client = process.env.MONGODB_URI ? new MongoClient(process.env.MONGODB_URI) : null;
export let db = null;

async function inicializarConexion() {
  if (!client) {
    console.warn("MongoDB no disponible: falta MONGODB_URI. Configure .env antes de usar la base de datos.");
    return;
  }

  try {
    await client.connect();
    db = client.db("sample_mflix");
    console.log("Conexion exitosa con MongoDB");
  } catch (error) {
    console.warn("No se pudo conectar con MongoDB. Revisa MONGODB_URI y la red. El servidor arrancara en modo degradado.");
    console.warn(error instanceof Error ? error.message : String(error));
  }
}

await inicializarConexion();
