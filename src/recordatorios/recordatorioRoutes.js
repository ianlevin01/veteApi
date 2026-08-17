import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as recordatorioService from "./recordatorioService.js";

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, `${label} invalido`);
  }
  return id;
}

export const recordatorioRoutes = Router({ mergeParams: true });

recordatorioRoutes.use(authMiddleware);

recordatorioRoutes.get("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const recordatorios = await recordatorioService.listByPaciente({ veterinariaId: req.veterinariaId, pacienteId });
  res.json(recordatorios);
});

export const recordatorioGlobalRoutes = Router();

recordatorioGlobalRoutes.use(authMiddleware);

recordatorioGlobalRoutes.get("/", async (req, res) => {
  const recordatorios = await recordatorioService.listByVeterinaria({
    veterinariaId: req.veterinariaId,
    estado: req.query.estado,
  });
  res.json(recordatorios);
});

recordatorioGlobalRoutes.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de recordatorio");
  await recordatorioService.remove({ id, veterinariaId: req.veterinariaId });
  res.status(204).send();
});
