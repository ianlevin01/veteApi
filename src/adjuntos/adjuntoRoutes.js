import { Router } from "express";
import multer from "multer";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import { parseId } from "../middlewares/parseId.js";
import * as adjuntoService from "./adjuntoService.js";

// No filtramos por content-type aca: las fotos sacadas con la camara del celular
// a veces llegan con un mimetype vacio o generico, y terminariamos rechazando
// archivos validos. La validacion real (con fallback a la extension del nombre)
// se hace en adjuntoService.subir.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: adjuntoService.MAX_BYTES },
}).single("archivo");

function parseUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload(req, res, (err) => {
      if (err) {
        console.warn("[adjuntos] multer error:", err.name, err.code, err.message);
      }
      if (err instanceof multer.MulterError) {
        reject(
          new ApiError(
            400,
            err.code === "LIMIT_FILE_SIZE" ? "El archivo no puede pesar mas de 15MB" : "No se pudo leer el archivo"
          )
        );
      } else if (err) {
        reject(err);
      } else {
        console.log(
          "[adjuntos] archivo recibido:",
          req.file ? { originalname: req.file.originalname, mimetype: req.file.mimetype, size: req.file.size } : "ninguno"
        );
        resolve();
      }
    });
  });
}

export const adjuntoRoutes = Router({ mergeParams: true });

adjuntoRoutes.use(authMiddleware);

adjuntoRoutes.get("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const historiaId = parseId(req.params.historiaId, "Id de consulta");
  const adjuntos = await adjuntoService.listByHistoria({ veterinariaId: req.veterinariaId, pacienteId, historiaId });
  res.json(adjuntos);
});

adjuntoRoutes.post("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const historiaId = parseId(req.params.historiaId, "Id de consulta");

  await parseUpload(req, res);
  if (!req.file) {
    throw new ApiError(400, "Falta el archivo (campo 'archivo')");
  }

  const adjunto = await adjuntoService.subir({
    veterinariaId: req.veterinariaId,
    pacienteId,
    historiaId,
    usuarioId: req.usuarioId,
    nombreArchivo: req.file.originalname,
    contentType: req.file.mimetype,
    buffer: req.file.buffer,
  });
  res.status(201).json(adjunto);
});

export const analisisRoutes = Router({ mergeParams: true });

analisisRoutes.use(authMiddleware);

analisisRoutes.get("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const analisis = await adjuntoService.listByPaciente({ veterinariaId: req.veterinariaId, pacienteId });
  res.json(analisis);
});

analisisRoutes.post("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");

  await parseUpload(req, res);
  if (!req.file) {
    throw new ApiError(400, "Falta el archivo (campo 'archivo')");
  }

  const analisis = await adjuntoService.subirAnalisis({
    veterinariaId: req.veterinariaId,
    pacienteId,
    usuarioId: req.usuarioId,
    nombreArchivo: req.file.originalname,
    contentType: req.file.mimetype,
    buffer: req.file.buffer,
  });
  res.status(201).json(analisis);
});

export const adjuntoGlobalRoutes = Router();

adjuntoGlobalRoutes.use(authMiddleware);

adjuntoGlobalRoutes.get("/:id/url", async (req, res) => {
  const id = parseId(req.params.id, "Id de adjunto");
  const resultado = await adjuntoService.getUrlDescarga({ id, veterinariaId: req.veterinariaId });
  res.json(resultado);
});

adjuntoGlobalRoutes.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de adjunto");
  await adjuntoService.remove({ id, veterinariaId: req.veterinariaId });
  res.status(204).send();
});
