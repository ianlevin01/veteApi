import { Router } from "express";
import multer from "multer";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as iaService from "./iaService.js";

const TIPOS_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 15 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES },
  fileFilter(req, file, cb) {
    cb(null, TIPOS_PERMITIDOS.includes(file.mimetype));
  },
}).single("imagen");

function parseUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        reject(new ApiError(400, err.code === "LIMIT_FILE_SIZE" ? "La imagen no puede pesar mas de 15MB" : "No se pudo leer la imagen"));
      } else if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

export const iaRoutes = Router();

iaRoutes.use(authMiddleware);

iaRoutes.post("/extraer-consulta", async (req, res) => {
  await parseUpload(req, res);
  if (!req.file) {
    throw new ApiError(400, "Falta la imagen de la ficha (campo 'imagen', jpg/png/webp, hasta 15MB)");
  }
  const resultado = await iaService.extraerConsulta({
    veterinariaId: req.veterinariaId,
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
  });
  res.json(resultado);
});
