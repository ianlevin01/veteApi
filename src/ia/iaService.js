import { ApiError } from "../middlewares/errorHandler.js";
import { getOpenaiClient } from "./openaiClient.js";
import { env } from "../config/env.js";
import * as recordatorioItemRepository from "../recordatorioItems/recordatorioItemRepository.js";

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    fecha: { type: ["string", "null"], description: "Fecha de la consulta en formato YYYY-MM-DD" },
    motivoConsulta: {
      type: ["string", "null"],
      description: "Resumen breve de por que se trajo a la mascota a la consulta (el motivo de la visita).",
    },
    anamnesis: {
      type: ["string", "null"],
      description:
        "Historia relatada por el dueno y lo observado al ingresar: sintomas, desde cuando, contexto, antecedentes, hallazgos del examen fisico. Es la parte narrativa de la nota.",
    },
    tratamiento: {
      type: ["string", "null"],
      description:
        "Lo que se hizo o indico durante la consulta: medicacion recetada, curaciones, procedimientos realizados, indicaciones al dueno para la casa.",
    },
    diagnosticoPresuntivo: {
      type: ["string", "null"],
      description: "Sospecha diagnostica del veterinario (puede ser una palabra o frase corta, ej: 'esguince leve', 'sano').",
    },
    pesoRegistrado: { type: ["number", "null"], description: "Peso en kilogramos" },
    itemsDetectados: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          tipo: { type: "string", enum: ["vacuna", "medicamento"] },
          textoOriginal: { type: "string", description: "Texto tal cual aparece escrito en la ficha" },
          fechaAplicacion: { type: ["string", "null"] },
          candidatos: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                itemId: { type: "number" },
                nombre: { type: "string" },
              },
              required: ["itemId", "nombre"],
            },
          },
        },
        required: ["tipo", "textoOriginal", "fechaAplicacion", "candidatos"],
      },
    },
  },
  required: ["fecha", "motivoConsulta", "anamnesis", "tratamiento", "diagnosticoPresuntivo", "pesoRegistrado", "itemsDetectados"],
};

function buildPrompt(catalogo) {
  const catalogoJson = JSON.stringify(catalogo.map((item) => ({ id: item.id, tipo: item.tipo, nombre: item.nombre })));
  const hoy = new Date().toISOString().slice(0, 10);

  return `Sos un asistente que transcribe fichas clinicas veterinarias escritas a mano en papel, a partir de una foto, a un JSON estructurado.

Reglas:
- Respondé siempre en español.
- Las fichas de papel casi nunca tienen los campos etiquetados con los nombres exactos "anamnesis", "tratamiento", etc. Van a ser notas escritas corridas, con abreviaturas, en cualquier orden, sin encabezados. Tu trabajo es leer todo el texto de la ficha y distribuirlo en el campo que corresponda segun su contenido clinico (mira la descripcion de cada campo), no busques que diga literalmente el nombre del campo. Si hay una sola nota larga sin secciones claras, usa tu criterio veterinario para separarla: lo que el dueno cuenta y lo que se observa va en anamnesis, lo que se hizo/indico va en tratamiento, la sospecha diagnostica va en diagnosticoPresuntivo.
- Transcribi de la forma mas completa posible todo lo que puedas leer, aunque la letra sea dificil; solo dejá un campo en null si esa informacion realmente no esta en la ficha (no por estar escrita en letra cursiva o abreviada). No inventes datos que no esten, pero tampoco seas excesivamente conservador: si podes leer parte del texto, transcribilo.
- "fecha" debe tener formato YYYY-MM-DD. Si el año no esta escrito, inferilo usando como referencia la fecha actual del sistema (${hoy}); si no hay ninguna pista, dejalo null.
- "pesoRegistrado" es un numero en kilogramos, sin unidades ni texto, o null si no aparece.
- Si la ficha menciona que se le aplico una vacuna o un medicamento al paciente, agregá una entrada en "itemsDetectados" por cada uno, con "textoOriginal" siendo el texto tal cual esta escrito (por ejemplo "sextuple" o "antiparasitario").
- Para cada item detectado, comparalo contra este catalogo de la veterinaria (formato JSON, cada uno con id/tipo/nombre) y poné en "candidatos" los que podrían coincidir por nombre. Si hay mas de un item parecido (por ejemplo variantes como "Sextuple" y "Sextuple para cachorros"), incluí todos los que sean razonablemente posibles, no elijas uno solo. Si ninguno se parece, dejá "candidatos" como array vacio.

Catalogo de la veterinaria:
${catalogoJson}`;
}

export async function extraerConsulta({ veterinariaId, buffer, mimeType }) {
  const catalogo = await recordatorioItemRepository.search({ veterinariaId, soloActivos: true });
  const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;

  const openaiClient = getOpenaiClient();

  let completion;
  try {
    completion = await openaiClient.chat.completions.create({
      model: env.openai.model,
      messages: [
        { role: "system", content: buildPrompt(catalogo) },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribí esta ficha clínica veterinaria." },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "ficha_veterinaria", strict: true, schema: RESPONSE_SCHEMA },
      },
    });
  } catch (err) {
    console.error(err);
    throw new ApiError(502, "No se pudo procesar la imagen con IA");
  }

  const content = completion.choices?.[0]?.message?.content;
  if (!content) {
    throw new ApiError(502, "La IA no devolvió una respuesta válida");
  }

  try {
    return JSON.parse(content);
  } catch {
    throw new ApiError(502, "La IA devolvió una respuesta con formato inválido");
  }
}
