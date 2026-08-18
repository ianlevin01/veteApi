import { Router } from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { parseId } from "../middlewares/parseId.js";
import * as duenioService from "./duenioService.js";

export const duenioRoutes = Router();

duenioRoutes.use(authMiddleware);

duenioRoutes.post("/", async (req, res) => {
  const duenio = await duenioService.create({ veterinariaId: req.veterinariaId, ...req.body });
  res.status(201).json(duenio);
});

duenioRoutes.get("/", async (req, res) => {
  const duenios = await duenioService.search({ veterinariaId: req.veterinariaId, query: req.query.query });
  res.json(duenios);
});

duenioRoutes.get("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de duenio");
  const duenio = await duenioService.getById({ id, veterinariaId: req.veterinariaId });
  res.json(duenio);
});

duenioRoutes.patch("/:id", async (req, res) => {
  const id = parseId(req.params.id, "Id de duenio");
  const duenio = await duenioService.update({ id, veterinariaId: req.veterinariaId, ...req.body });
  res.json(duenio);
});
