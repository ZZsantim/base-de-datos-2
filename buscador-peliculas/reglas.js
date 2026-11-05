// Reglas deterministas que complementan al modelo:
// 1. Quitan criterios que el modelo invento y que la pregunta no menciona.
// 2. Interpretan la pregunta cuando el modelo falla o entrega un filtro invalido.

import { aliasDeGenero, GENEROS_ALIAS, normalizarTexto } from "./validador.js";

const VERBOS_TEMA =
  /\b(?:sobre|acerca de|tratan? de|traten de|hablan? de|hablen de|cuentan? |cuenten |historias? de|historias? sobre|transmitan?|que traten sobre)\s*(.+)$/;

function mencionaGenero(texto, alias) {
  const patron = new RegExp(
    `(?:^|\\b(?:de|genero|peliculas)\\s+)${alias.replace(/[-\s]/g, "[-\\s]")}\\b`
  );
  return patron.test(texto);
}

function generoMencionado(texto, genero) {
  return aliasDeGenero(genero).some((alias) => mencionaGenero(texto, alias));
}

function numerosDe(texto) {
  return (texto.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(",", ".")));
}

function valoresDe(condicion) {
  if (condicion === null || typeof condicion !== "object") return [condicion];
  return Object.values(condicion).flat();
}

function condicionRespaldada(campo, condicion, texto) {
  const valores = valoresDe(condicion);

  if (campo === "genres") {
    return valores.every((genero) => generoMencionado(texto, genero));
  }

  if (campo === "year" || campo === "imdb.rating") {
    const numeros = numerosDe(texto);
    return valores.every((valor) => numeros.includes(valor));
  }

  return valores.every((valor) => texto.includes(normalizarTexto(String(valor))));
}

// Conserva solo las condiciones que aparecen en la pregunta.
export function quitarCriteriosInventados(filtro, pregunta) {
  const texto = normalizarTexto(pregunta);
  const resultado = {};

  for (const [clave, valor] of Object.entries(filtro)) {
    if (clave === "$and" || clave === "$or") {
      const condiciones = valor
        .map((item) => quitarCriteriosInventados(item, pregunta))
        .filter((item) => Object.keys(item).length > 0);
      if (condiciones.length > 0) resultado[clave] = condiciones;
    } else if (condicionRespaldada(clave, valor, texto)) {
      resultado[clave] = valor;
    }
  }

  return resultado;
}

function anioDesdeTexto(texto) {
  const posterior = texto.match(/\b(?:posterior(?:es)?|despues|desde|a partir)\D{0,15}(\d{4})\b/);
  if (posterior) return { $gt: Number(posterior[1]) };

  const anterior = texto.match(/\b(?:anterior(?:es)?|antes)\D{0,15}(\d{4})\b/);
  if (anterior) return { $lt: Number(anterior[1]) };

  const exacto = texto.match(/\b(?:en|de|del|ano)\s+(\d{4})\b/);
  return exacto ? Number(exacto[1]) : null;
}

function calificacionDesdeTexto(texto) {
  const coincidencia = texto.match(
    /\b(?:calificacion|puntuacion|rating|nota)\D{0,25}(\d+(?:[.,]\d+)?)/
  );
  if (!coincidencia) return null;

  const valor = Number(coincidencia[1].replace(",", "."));
  const mensaje = coincidencia[0];
  if (/inferior|menor|menos|bajo/.test(mensaje)) return { $lt: valor };
  if (/igual|exacta/.test(mensaje)) return valor;
  return { $gt: valor };
}

export function interpretarConReglas(pregunta) {
  const texto = normalizarTexto(pregunta).replace(/[¿?¡!.]/g, "");
  const filtro = {};

  const genero = Object.keys(GENEROS_ALIAS).find((nombre) => generoMencionado(texto, nombre));
  if (genero) filtro.genres = genero;

  const anio = anioDesdeTexto(texto);
  if (anio !== null) filtro.year = anio;

  const calificacion = calificacionDesdeTexto(texto);
  if (calificacion !== null) filtro["imdb.rating"] = calificacion;

  const tema = texto.match(VERBOS_TEMA)?.[1]?.trim() ?? "";

  return { filtro, tema };
}
