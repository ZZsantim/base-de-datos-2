// Banco de preguntas de la seccion 7 del taller y preguntas de la seccion 3.
export const BANCO = [
  { pregunta: "Películas estrenadas en 1999.", estrategia: "json" },
  { pregunta: "Películas de comedia posteriores a 2010.", estrategia: "json" },
  { pregunta: "Películas con historias de supervivencia.", estrategia: "semantica" },
  { pregunta: "Películas sobre conflictos entre padres e hijos.", estrategia: "semantica" },
  { pregunta: "Películas posteriores a 2005 sobre viajes espaciales.", estrategia: "hibrida" },
  { pregunta: "Películas de drama con calificación superior a 8.", estrategia: "json" },
  { pregunta: "Películas que transmitan miedo y suspenso psicológico.", estrategia: "semantica" },
  {
    pregunta: "Películas de ciencia ficción posteriores a 2015 sobre inteligencia artificial.",
    estrategia: "hibrida"
  }
];

export const ADICIONALES = [
  { pregunta: "¿Qué películas de comedia se estrenaron después de 2010?", estrategia: "json" },
  { pregunta: "¿Qué películas tienen una calificación superior a 8?", estrategia: "json" },
  { pregunta: "¿Qué películas cuentan historias de supervivencia?", estrategia: "semantica" },
  { pregunta: "¿Qué películas tratan sobre conflictos familiares?", estrategia: "semantica" },
  { pregunta: "¿Qué películas hablan sobre viajes espaciales?", estrategia: "semantica" },
  { pregunta: "Historias sobre soledad y supervivencia", estrategia: "semantica" },
  {
    pregunta: "Encuentra películas posteriores a 2010 que traten sobre supervivencia en el espacio.",
    estrategia: "hibrida"
  }
];
