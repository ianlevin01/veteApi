import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as alertaService from "./alertaService.js";

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, `${label} invalido`);
  }
  return id;
}

export const alertaRoutes = Router({ mergeParams: true });

alertaRoutes.use(authMiddleware);

alertaRoutes.get("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const alertas = await alertaService.listByPaciente({ veterinariaId: req.veterinariaId, pacienteId });
  res.json(alertas);
});

alertaRoutes.post("/", async (req, res) => {
  const pacienteId = parseId(req.params.pacienteId, "Id de paciente");
  const alerta = await alertaService.create({
    veterinariaId: req.veterinariaId,
    pacienteId,
    usuarioId: req.usuarioId,
    ...req.body,
  });
  res.status(201).json(alerta);
});

export const alertaGlobalRoutes = Router();

alertaGlobalRoutes.use(authMiddleware);

alertaGlobalRoutes.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de alerta");
  const alerta = await alertaService.update({ id, veterinariaId: req.veterinariaId, descripcion: req.body.descripcion });
  res.json(alerta);
});

alertaGlobalRoutes.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de alerta");
  await alertaService.remove({ id, veterinariaId: req.veterinariaId });
  res.status(204).send();
});
