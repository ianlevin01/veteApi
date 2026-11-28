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
    historiaClinica: {
      type: ["string", "null"],
      description:
        "Todo el contenido clinico de la ficha transcripto como un unico texto: lo que cuenta el dueno, sintomas, hallazgos del examen fisico, sospecha diagnostica, tratamiento e indicaciones, medicacion recetada. Si la ficha tiene una cirugia, esa parte va en el campo cirugia y no se repite aca.",
    },
    cirugia: {
      type: ["string", "null"],
      description:
        "Solo si la ficha describe una cirugia o procedimiento quirurgico realizado (por ejemplo castracion, extraccion, sutura): la descripcion de esa cirugia. Si no hay ninguna, null.",
    },
    pesoRegistrado: { type: ["number", "null"], description: "Peso en kilogramos" },
    itemsDetectados: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          tipo: { type: "string", enum: ["vacuna"] },
          textoOriginal: { type: "string", description: "Texto tal cual aparece escrito en la ficha" },
          fechaAplicacion: { type: ["string", "null"] },
          candidatos: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                itemId: { type: "string" },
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
  required: ["fecha", "motivoConsulta", "historiaClinica", "cirugia", "pesoRegistrado", "itemsDetectados"],
};

function buildPrompt(catalogo) {
  const catalogoJson = JSON.stringify(catalogo.map((item) => ({ id: item.id, tipo: item.tipo, nombre: item.nombre })));
  const hoy = new Date().toISOString().slice(0, 10);

  return `Sos un asistente que transcribe fichas clinicas veterinarias escritas a mano en papel, a partir de una foto, a un JSON estructurado.

Reglas:
- Respondé siempre en español.
- Las fichas de papel son notas escritas corridas, con abreviaturas, en cualquier orden y sin encabezados. Todo el contenido clinico (lo que cuenta el dueno, lo observado, el diagnostico o sospecha, el tratamiento y las indicaciones) va junto en el campo "historiaClinica", como un unico texto. Solo si la ficha describe una cirugia o procedimiento quirurgico realizado, esa parte va en "cirugia" en vez de en "historiaClinica"; si no hay ninguna cirugia, "cirugia" va en null.
- Transcribi de la forma mas completa posible todo lo que puedas leer, aunque la letra sea dificil; solo dejá un campo en null si esa informacion realmente no esta en la ficha (no por estar escrita en letra cursiva o abreviada). No inventes datos que no esten, pero tampoco seas excesivamente conservador: si podes leer parte del texto, transcribilo.
- "fecha" debe tener formato YYYY-MM-DD. Si el año no esta escrito, inferilo usando como referencia la fecha actual del sistema (${hoy}); si no hay ninguna pista, dejalo null.
- "pesoRegistrado" es un numero en kilogramos, sin unidades ni texto, o null si no aparece.
- Si la ficha menciona que se le aplico una vacuna al paciente, agregá una entrada en "itemsDetectados" por cada una, con "textoOriginal" siendo el texto tal cual esta escrito (por ejemplo "sextuple" o "antirrabica"). Los medicamentos NO se detectan como items: si la ficha los menciona, quedan escritos dentro de "historiaClinica".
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
