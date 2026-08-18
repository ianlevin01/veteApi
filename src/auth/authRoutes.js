import { Router } from "express";
import * as authService from "./authService.js";
import { authMiddleware } from "../middlewares/authMiddleware.js";

export const authRoutes = Router();

authRoutes.post("/register", async (req, res) => {
  const { veterinaria, usuario } = req.body;
  const result = await authService.register({ veterinaria, usuario });
  res.status(201).json(result);
});

authRoutes.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });
  res.json(result);
});

authRoutes.post("/refresh", async (req, res) => {
  const { refreshToken } = req.body;
  const result = await authService.refresh(refreshToken);
  res.json(result);
});

authRoutes.post("/logout", async (req, res) => {
  const { refreshToken } = req.body;
  await authService.logout(refreshToken);
  res.status(204).send();
});

authRoutes.get("/me", authMiddleware, async (req, res) => {
  const result = await authService.me({ usuarioId: req.usuarioId, veterinariaId: req.veterinariaId });
  res.json(result);
});
