import ollama from "ollama";

const MODELO = "nomic-embed-text";

// nomic-embed-text distingue documentos de consultas mediante estos prefijos.
export const PREFIJO_DOCUMENTO = "search_document: ";
export const PREFIJO_CONSULTA = "search_query: ";

export async function generarEmbedding(texto) {
  const respuesta = await ollama.embed({
    model: MODELO,
    input: `${PREFIJO_CONSULTA}${texto}`
  });

  return respuesta.embeddings[0];
}

export async function generarEmbeddingsDocumentos(textos) {
  const respuesta = await ollama.embed({
    model: MODELO,
    input: textos.map((texto) => `${PREFIJO_DOCUMENTO}${texto}`)
  });

  return respuesta.embeddings;
}
