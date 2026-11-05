import assert from "node:assert/strict";
import test from "node:test";
import { crearApp } from "../app.js";

async function conServidor(responder, prueba) {
  const servidor = crearApp(responder).listen(0, "127.0.0.1");
  await new Promise((resolver) => servidor.once("listening", resolver));
  const url = `http://127.0.0.1:${servidor.address().port}`;

  try {
    await prueba(url);
  } finally {
    await new Promise((resolver) => servidor.close(resolver));
  }
}

const enviar = (url, cuerpo) =>
  fetch(`${url}/preguntar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo)
  });

test("responde una pregunta", async () => {
  await conServidor(
    async (pregunta) => ({ pregunta, total: 0 }),
    async (url) => {
      const respuesta = await enviar(url, { pregunta: "  Hola  " });
      assert.equal(respuesta.status, 200);
      assert.equal((await respuesta.json()).pregunta, "Hola");
    }
  );
});

test("rechaza entradas invalidas", async () => {
  await conServidor(
    async () => ({}),
    async (url) => {
      assert.equal((await enviar(url, {})).status, 400);
      assert.equal((await enviar(url, { pregunta: 5 })).status, 400);
      assert.equal((await enviar(url, { pregunta: "a".repeat(301) })).status, 400);
      assert.equal((await enviar(url, "{malo")).status, 400);
    }
  );
});

test("no expone errores internos", async () => {
  const original = console.error;
  console.error = () => {};

  await conServidor(
    async () => {
      throw new Error("secreto");
    },
    async (url) => {
      const respuesta = await enviar(url, { pregunta: "Hola" });
      assert.equal(respuesta.status, 500);
      assert.doesNotMatch(await respuesta.text(), /secreto/);
    }
  );

  console.error = original;
});

test("sirve la pagina", async () => {
  await conServidor(
    async () => ({}),
    async (url) => {
      assert.equal((await fetch(url)).status, 200);
    }
  );
});
