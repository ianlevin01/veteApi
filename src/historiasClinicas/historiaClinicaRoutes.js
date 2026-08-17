import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as historiaClinicaService from "./historiaClinicaService.js";

export const historiaClinicaRoutes = Router({ mergeParams: true });

historiaClinicaRoutes.use(authMiddleware);

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, `${label} invalido`);
  }
  return id;
}

function parsePacienteId(req) {
  return parseId(req.params.pacienteId, "Id de paciente");
}

historiaClinicaRoutes.get("/", async (req, res) => {
  const pacienteId = parsePacienteId(req);
  const entradas = await historiaClinicaService.listByPaciente({
    veterinariaId: req.veterinariaId,
    pacienteId,
  });
  res.json(entradas);
});

historiaClinicaRoutes.post("/", async (req, res) => {
  const pacienteId = parsePacienteId(req);
  const entrada = await historiaClinicaService.create({
    veterinariaId: req.veterinariaId,
    pacienteId,
    usuarioId: req.usuarioId,
    ...req.body,
  });
  res.status(201).json(entrada);
});

historiaClinicaRoutes.get("/:id", async (req, res) => {
  const pacienteId = parsePacienteId(req);
  const id = parseId(req.params.id, "Id de consulta");
  const entrada = await historiaClinicaService.getById({ id, veterinariaId: req.veterinariaId, pacienteId });
  res.json(entrada);
});

historiaClinicaRoutes.patch("/:id", async (req, res) => {
  const pacienteId = parsePacienteId(req);
  const id = parseId(req.params.id, "Id de consulta");
  const entrada = await historiaClinicaService.update({
    id,
    veterinariaId: req.veterinariaId,
    pacienteId,
    ...req.body,
  });
  res.json(entrada);
});

historiaClinicaRoutes.delete("/:id", async (req, res) => {
  const pacienteId = parsePacienteId(req);
  const id = parseId(req.params.id, "Id de consulta");
  await historiaClinicaService.remove({ id, veterinariaId: req.veterinariaId, pacienteId });
  res.status(204).send();
});
