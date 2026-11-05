import { quitarCriteriosInventados, interpretarConReglas } from "./reglas.js";
import { filtroVacio, FiltroInvalidoError, validarFiltro } from "./validador.js";

const LIMITE_JSON = 10;
const LIMITE_VECTOR = 5;
const CANDIDATOS = 150;
const TIEMPO_MAXIMO_MS = 15000;

const PROYECCION = {
  title: 1,
  year: 1,
  genres: 1,
  plot: 1,
  "imdb.rating": 1
};

// sample_mflix tiene peliculas repetidas con el mismo titulo y anio.
export function quitarDuplicados(peliculas, limite) {
  const vistas = new Set();

  return peliculas
    .filter((pelicula) => {
      const clave = `${pelicula.title}|${pelicula.year}`;
      if (vistas.has(clave)) return false;
      vistas.add(clave);
      return true;
    })
    .slice(0, limite);
}

export function elegirEstrategia(filtro, tema) {
  if (!filtroVacio(filtro) && tema) return "hibrida";
  if (tema) return "semantica";
  return "json";
}

function limpiarInterpretacion(interpretacion, pregunta) {
  const validado = validarFiltro(interpretacion.filtro ?? {});
  const filtro = quitarCriteriosInventados(validado, pregunta);
  const tema = typeof interpretacion.tema === "string" ? interpretacion.tema.trim() : "";
  return { filtro, tema };
}

export async function analizarPregunta(pregunta, interpretar) {
  const reglas = limpiarInterpretacion(interpretarConReglas(pregunta), pregunta);
  let modelo = { filtro: {}, tema: "" };
  let origen = "modelo";

  try {
    modelo = limpiarInterpretacion(await interpretar(pregunta), pregunta);
  } catch (error) {
    if (!(error instanceof SyntaxError || error instanceof FiltroInvalidoError)) {
      throw error;
    }
    origen = "reglas";
  }

  // Las reglas completan lo que el modelo omitio. El modelo tiene prioridad.
  const filtro = { ...reglas.filtro, ...modelo.filtro };
  let tema = modelo.tema || reglas.tema;

  // Sin criterios reconocidos, se busca por significado con la pregunta completa.
  if (filtroVacio(filtro) && !tema) tema = pregunta;

  return { filtro, tema, estrategia: elegirEstrategia(filtro, tema), origen };
}

function separarCondicion(campo, condicion) {
  const esOperadores =
    condicion !== null && typeof condicion === "object" && !Array.isArray(condicion);

  if (!esOperadores) return [{ [campo]: condicion }];

  return Object.entries(condicion).map(([operador, valor]) => ({
    [campo]: { [operador]: valor }
  }));
}

// $vectorSearch espera una condicion por elemento dentro de $and.
export function filtroParaVector(filtro) {
  const condiciones = Object.entries(filtro).flatMap(([clave, valor]) => {
    if (clave === "$and" || clave === "$or") {
      return [{ [clave]: valor.map(filtroParaVector) }];
    }
    return separarCondicion(clave, valor);
  });

  return condiciones.length === 1 ? condiciones[0] : { $and: condiciones };
}

export function crearAsistente({ db, interpretar, generarEmbedding }) {
  function validarConexion() {
    if (!db || typeof db.collection !== "function") {
      throw new Error("MongoDB no está disponible. Configura MONGODB_URI y asegúrate de que Atlas esté accesible.");
    }
  }

  async function buscarJson(filtro) {
    validarConexion();

    // Algunas calificaciones estan vacias y no deben encabezar el orden.
    return db
      .collection("movies")
      .find({ $and: [filtro, { "imdb.rating": { $type: "number" } }] })
      .project(PROYECCION)
      .sort({ "imdb.rating": -1 })
      .limit(LIMITE_JSON * 2)
      .maxTimeMS(TIEMPO_MAXIMO_MS)
      .toArray()
      .then((peliculas) => quitarDuplicados(peliculas, LIMITE_JSON));
  }

  async function buscarVector(tema, filtro) {
    validarConexion();

    const busqueda = {
      index: "indice_vectorial",
      path: "embedding",
      queryVector: await generarEmbedding(tema),
      numCandidates: CANDIDATOS,
      limit: LIMITE_VECTOR * 2
    };

    if (!filtroVacio(filtro)) {
      busqueda.filter = filtroParaVector(filtro);
    }

    return db
      .collection("movies_ia")
      .aggregate(
        [
          { $vectorSearch: busqueda },
          { $project: { ...PROYECCION, score: { $meta: "vectorSearchScore" } } }
        ],
        { maxTimeMS: TIEMPO_MAXIMO_MS }
      )
      .toArray()
      .then((peliculas) => quitarDuplicados(peliculas, LIMITE_VECTOR));
  }

  return async function responder(pregunta) {
    const analisis = await analizarPregunta(pregunta, interpretar);

    const peliculas =
      analisis.estrategia === "json"
        ? await buscarJson(analisis.filtro)
        : await buscarVector(analisis.tema, analisis.filtro);

    const respuesta = { pregunta, ...analisis, total: peliculas.length, peliculas };

    if (peliculas.length === 0) {
      respuesta.aviso = "La coleccion no tiene peliculas que cumplan estos criterios.";
    }

    return respuesta;
  };
}
