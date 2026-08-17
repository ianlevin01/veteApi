import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { ApiError } from "../middlewares/errorHandler.js";
import * as recordatorioItemService from "./recordatorioItemService.js";

function parseId(value, label) {
  const id = Number(value);
  if (!Number.isInteger(id)) {
    throw new ApiError(400, `${label} invalido`);
  }
  return id;
}

export const recordatorioItemRoutes = Router();

recordatorioItemRoutes.use(authMiddleware);

recordatorioItemRoutes.get("/", async (req, res) => {
  const items = await recordatorioItemService.search({
    veterinariaId: req.veterinariaId,
    tipo: req.query.tipo,
    query: req.query.query,
    soloActivos: req.query.soloActivos === "true",
  });
  res.json(items);
});

recordatorioItemRoutes.post("/", async (req, res) => {
  const item = await recordatorioItemService.create({ veterinariaId: req.veterinariaId, ...req.body });
  res.status(201).json(item);
});

recordatorioItemRoutes.get("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de item");
  const item = await recordatorioItemService.getById({ id, veterinariaId: req.veterinariaId });
  res.json(item);
});

recordatorioItemRoutes.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de item");
  const item = await recordatorioItemService.update({ id, veterinariaId: req.veterinariaId, ...req.body });
  res.json(item);
});
