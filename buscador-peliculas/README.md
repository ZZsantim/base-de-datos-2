# Buscador de películas

Asistente que responde preguntas en lenguaje natural sobre `sample_mflix` en MongoDB Atlas.
Usa Node.js, Express, Ollama, `qwen2.5:3b` y `nomic-embed-text`.

## Requisitos

- Node.js 20.19 o superior.
- Ollama activo con `qwen2.5:3b` y `nomic-embed-text`.
- Clúster de MongoDB Atlas con `sample_mflix`.
- Usuario de base de datos e IP autorizada en Network Access.

## Ejecución

1. Instale las dependencias:

   ```bash
   npm install
   ```

2. Cree el archivo de configuración y agregue su cadena de conexión:

   ```bash
   cp .env.example .env
   ```

3. Genere los embeddings en `movies_ia`:

   ```bash
   npm run embeddings
   ```

4. Cree el índice vectorial y espere a que quede listo:

   ```bash
   npm run indice
   ```

   Si falla, créelo en Atlas Search con el nombre `indice_vectorial`,
   sobre `sample_mflix.movies_ia`, con el contenido de `indice-vectorial.json`.

5. Pruebe el banco de preguntas:

   ```bash
   npm run banco
   ```

6. Inicie la aplicación y abra `http://localhost:3000`:

   ```bash
   npm start
   ```

## API

```bash
curl -X POST http://localhost:3000/preguntar \
  -H "Content-Type: application/json" \
  -d '{"pregunta":"Películas posteriores a 2005 sobre viajes espaciales"}'
```

La respuesta incluye `estrategia`, `filtro`, `tema`, `origen`, `total` y `peliculas`.

## Funcionamiento

| Alternativa | Implementación |
| --- | --- |
| A. JSON | `ollama.js` genera el filtro y `validador.js` lo valida antes de consultar `movies`. |
| B. Semántica | `embeddings.js` genera el vector y `$vectorSearch` consulta `movies_ia`. |
| C. Híbrida | `$vectorSearch` usa el vector y el filtro validado. |
| D. Selección | `asistente.js` elige la estrategia según haya filtro, tema o ambos. |

## Decisiones

- **Validador:** solo admite campos, operadores, tipos y límites definidos. Rechaza `$where`, `$regex` y `$expr`.
- **Criterios inventados:** `reglas.js` elimina géneros, años o calificaciones que la pregunta no menciona.
- **Respaldo:** si el modelo entrega un resultado inválido, `reglas.js` interpreta la pregunta.
- **Muestra:** la guía usa `.limit(100)` sin orden. Este proyecto toma las 1500 películas con más votos para incluir títulos recientes. Ajústelo con `LIMITE_PELICULAS`.
- **Índice:** además de `year`, incluye los demás campos filtrables para que la búsqueda híbrida los acepte.
- **Prefijos:** `search_document:` y `search_query:` son los prefijos que usa `nomic-embed-text`.

- **Duplicados:** `sample_mflix` repite algunas películas. El asistente las elimina por título y año.
- **Datos:** `sample_mflix` no tiene películas `Sci-Fi` posteriores a 2015. Por eso la pregunta 8 del banco devuelve 0 resultados y un aviso.

## Pruebas

```bash
npm test
npm run interpretacion
npm run banco
```

`npm test` no usa servicios externos. `npm run interpretacion` usa Ollama. `npm run banco` usa Ollama y Atlas.
