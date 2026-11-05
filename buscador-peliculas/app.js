import express from "express";
import { fileURLToPath } from "node:url";

const LIMITE_PREGUNTA = 300;
const PUBLICO = fileURLToPath(new URL("./public", import.meta.url));

export function crearApp(responder) {
  const app = express();

  app.use(express.json({ limit: "10kb" }));
  app.use(express.static(PUBLICO));

  app.get("/salud", (_req, res) => {
    res.json({ estado: "ok" });
  });

  app.post("/preguntar", async (req, res) => {
    const pregunta = req.body?.pregunta;

    if (typeof pregunta !== "string" || pregunta.trim() === "") {
      return res.status(400).json({ error: "Escriba una pregunta." });
    }

    if (pregunta.length > LIMITE_PREGUNTA) {
      return res
        .status(400)
        .json({ error: `La pregunta admite maximo ${LIMITE_PREGUNTA} caracteres.` });
    }

    try {
      return res.json(await responder(pregunta.trim()));
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        error: "No se pudo resolver la pregunta. Revise Ollama, Atlas y el indice vectorial."
      });
    }
  });

  // Errores de Express, como un cuerpo JSON mal formado.
  app.use((error, _req, res, _next) => {
    res.status(error.status ?? 500).json({ error: "La solicitud no es valida." });
  });

  return app;
}
