// Valida el filtro generado por el modelo antes de ejecutarlo.
// Regla general: todo lo que no este permitido de forma explicita se rechaza.

const LIMITE_PROFUNDIDAD = 4;
const LIMITE_CONDICIONES = 10;
const LIMITE_LISTA = 20;
const LIMITE_TEXTO = 100;

const CAMPOS = {
  title: "texto",
  year: "anio",
  genres: "texto",
  directors: "texto",
  cast: "texto",
  countries: "texto",
  "imdb.rating": "calificacion"
};

const OPERADORES_POR_TIPO = {
  texto: ["$eq", "$ne", "$in", "$nin"],
  anio: ["$eq", "$ne", "$gt", "$gte", "$lt", "$lte", "$in", "$nin"],
  calificacion: ["$eq", "$ne", "$gt", "$gte", "$lt", "$lte", "$in", "$nin"]
};

const OPERADORES_LOGICOS = ["$and", "$or"];

// Los generos de sample_mflix estan en ingles.
const GENEROS = {
  accion: "Action",
  action: "Action",
  aventura: "Adventure",
  aventuras: "Adventure",
  adventure: "Adventure",
  animacion: "Animation",
  animation: "Animation",
  biografia: "Biography",
  biography: "Biography",
  comedia: "Comedy",
  comedias: "Comedy",
  comedy: "Comedy",
  crimen: "Crime",
  crime: "Crime",
  documental: "Documentary",
  documentales: "Documentary",
  documentary: "Documentary",
  drama: "Drama",
  dramas: "Drama",
  familia: "Family",
  familiar: "Family",
  family: "Family",
  fantasia: "Fantasy",
  fantasy: "Fantasy",
  historia: "History",
  historica: "History",
  history: "History",
  terror: "Horror",
  horror: "Horror",
  musica: "Music",
  music: "Music",
  musical: "Musical",
  misterio: "Mystery",
  mystery: "Mystery",
  romance: "Romance",
  romantica: "Romance",
  romanticas: "Romance",
  "ciencia ficcion": "Sci-Fi",
  "sci-fi": "Sci-Fi",
  "sci fi": "Sci-Fi",
  scifi: "Sci-Fi",
  "science fiction": "Sci-Fi",
  deporte: "Sport",
  deportes: "Sport",
  sport: "Sport",
  suspenso: "Thriller",
  thriller: "Thriller",
  guerra: "War",
  war: "War",
  western: "Western"
};

export class FiltroInvalidoError extends Error {
  constructor(mensaje) {
    super(mensaje);
    this.name = "FiltroInvalidoError";
  }
}

export function normalizarTexto(texto) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function normalizarGenero(genero) {
  return GENEROS[normalizarTexto(genero)] ?? null;
}

// Agrupa los nombres aceptados de cada genero: { Comedy: ["comedia", ...] }.
export const GENEROS_ALIAS = Object.entries(GENEROS).reduce((grupos, [alias, genero]) => {
  (grupos[genero] ??= []).push(alias);
  return grupos;
}, {});

export function aliasDeGenero(genero) {
  return GENEROS_ALIAS[genero] ?? [];
}

function esObjetoPlano(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function validarValor(campo, tipo, valor) {
  if (tipo === "anio") {
    if (!Number.isInteger(valor) || valor < 1880 || valor > 2100) {
      throw new FiltroInvalidoError(`El anio de ${campo} no es valido.`);
    }
    return valor;
  }

  if (tipo === "calificacion") {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 10) {
      throw new FiltroInvalidoError("La calificacion debe estar entre 0 y 10.");
    }
    return valor;
  }

  if (typeof valor !== "string" || valor.trim() === "" || valor.length > LIMITE_TEXTO) {
    throw new FiltroInvalidoError(`El valor de ${campo} no es un texto valido.`);
  }

  if (campo === "genres") {
    const genero = normalizarGenero(valor);
    if (!genero) {
      throw new FiltroInvalidoError(`El genero "${valor}" no existe en la coleccion.`);
    }
    return genero;
  }

  return valor.trim();
}

function validarCondicion(campo, condicion) {
  const tipo = CAMPOS[campo];

  if (!tipo) {
    throw new FiltroInvalidoError(`El campo "${campo}" no esta permitido.`);
  }

  // El modelo a veces entrega varios valores como lista.
  if (Array.isArray(condicion)) {
    return validarCondicion(campo, { $in: condicion });
  }

  if (!esObjetoPlano(condicion)) {
    return validarValor(campo, tipo, condicion);
  }

  const operadores = Object.keys(condicion);
  if (operadores.length === 0) {
    throw new FiltroInvalidoError(`La condicion de ${campo} esta vacia.`);
  }

  const resultado = {};

  for (const operador of operadores) {
    if (!OPERADORES_POR_TIPO[tipo].includes(operador)) {
      throw new FiltroInvalidoError(
        `El operador "${operador}" no esta permitido para ${campo}.`
      );
    }

    const valor = condicion[operador];

    if (operador === "$in" || operador === "$nin") {
      if (!Array.isArray(valor) || valor.length === 0 || valor.length > LIMITE_LISTA) {
        throw new FiltroInvalidoError(`${operador} requiere una lista valida.`);
      }
      resultado[operador] = valor.map((item) => validarValor(campo, tipo, item));
    } else {
      resultado[operador] = validarValor(campo, tipo, valor);
    }
  }

  return resultado;
}

function validarNivel(filtro, profundidad, contador) {
  if (!esObjetoPlano(filtro)) {
    throw new FiltroInvalidoError("El filtro debe ser un objeto JSON.");
  }

  if (profundidad > LIMITE_PROFUNDIDAD) {
    throw new FiltroInvalidoError("El filtro tiene demasiados niveles.");
  }

  const resultado = {};

  for (const [clave, valor] of Object.entries(filtro)) {
    contador.total += 1;
    if (contador.total > LIMITE_CONDICIONES) {
      throw new FiltroInvalidoError("El filtro tiene demasiadas condiciones.");
    }

    if (OPERADORES_LOGICOS.includes(clave)) {
      if (!Array.isArray(valor) || valor.length === 0) {
        throw new FiltroInvalidoError(`${clave} requiere una lista de condiciones.`);
      }
      resultado[clave] = valor.map((item) =>
        validarNivel(item, profundidad + 1, contador)
      );
    } else {
      resultado[clave] = validarCondicion(clave, valor);
    }
  }

  return resultado;
}

// Devuelve una copia limpia del filtro o lanza FiltroInvalidoError.
export function validarFiltro(filtro) {
  return validarNivel(filtro, 1, { total: 0 });
}

export function filtroVacio(filtro) {
  return !filtro || Object.keys(filtro).length === 0;
}
