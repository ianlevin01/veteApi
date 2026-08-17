import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as pacienteService from "./pacienteService.js";

export const pacienteRoutes = Router();

pacienteRoutes.use(authMiddleware);

pacienteRoutes.post("/", async (req, res) => {
  const paciente = await pacienteService.create({ veterinariaId: req.veterinariaId, ...req.body });
  res.status(201).json(paciente);
});

pacienteRoutes.get("/", async (req, res) => {
  const pacientes = await pacienteService.search({ veterinariaId: req.veterinariaId, query: req.query.query });
  res.json(pacientes);
});

pacienteRoutes.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, "Id invalido");
  }
  const paciente = await pacienteService.getById({ id, veterinariaId: req.veterinariaId });
  res.json(paciente);
});

pacienteRoutes.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, "Id invalido");
  }
  const paciente = await pacienteService.update({ id, veterinariaId: req.veterinariaId, ...req.body });
  res.json(paciente);
});
