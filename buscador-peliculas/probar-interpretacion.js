// Prueba solo Ollama. No requiere MongoDB Atlas.
import { analizarPregunta } from "./asistente.js";
import { interpretarPregunta } from "./ollama.js";
import { BANCO, ADICIONALES } from "./preguntas.js";

let aciertos = 0;
const preguntas = [...BANCO, ...ADICIONALES];

for (const { pregunta, estrategia } of preguntas) {
  const inicio = Date.now();
  const analisis = await analizarPregunta(pregunta, interpretarPregunta);
  const correcta = analisis.estrategia === estrategia;
  if (correcta) aciertos += 1;

  console.log(`${correcta ? "OK " : "NO "} ${pregunta}`);
  console.log(`    esperado=${estrategia} obtenido=${analisis.estrategia} origen=${analisis.origen}`);
  console.log(`    filtro=${JSON.stringify(analisis.filtro)} tema="${analisis.tema}" ${Date.now() - inicio}ms`);
}

console.log(`\nClasificacion correcta: ${aciertos} de ${preguntas.length}`);
