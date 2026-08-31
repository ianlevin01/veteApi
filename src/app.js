import express from "express";
import cors from "cors";
import morgan from "morgan";
import { env } from "./config/env.js";
import { notFoundHandler, errorHandler } from "./middlewares/errorHandler.js";
import { authRoutes } from "./auth/authRoutes.js";
import { duenioRoutes } from "./duenios/duenioRoutes.js";
import { pacienteRoutes } from "./pacientes/pacienteRoutes.js";
import { historiaClinicaRoutes } from "./historiasClinicas/historiaClinicaRoutes.js";
import { alertaRoutes, alertaGlobalRoutes } from "./alertas/alertaRoutes.js";
import { recordatorioItemRoutes } from "./recordatorioItems/recordatorioItemRoutes.js";
import { recordatorioRoutes, recordatorioGlobalRoutes } from "./recordatorios/recordatorioRoutes.js";
import { adjuntoRoutes, adjuntoGlobalRoutes, analisisRoutes } from "./adjuntos/adjuntoRoutes.js";
import { iaRoutes } from "./ia/iaRoutes.js";

export const app = express();

const localhostOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
const vercelPreviewPattern = /^https:\/\/[a-z0-9-]+\.vercel\.app$/;

app.use(
  cors({
    origin(origin, callback) {
      const isAllowed =
        !origin ||
        env.corsOrigins.includes(origin) ||
        localhostOriginPattern.test(origin) ||
        vercelPreviewPattern.test(origin);
      callback(isAllowed ? null : new Error("Origen no permitido por CORS"), isAllowed);
    },
  })
);
app.use(express.json());
app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/duenios", duenioRoutes);
app.use("/api/pacientes", pacienteRoutes);
app.use("/api/pacientes/:pacienteId/historias", historiaClinicaRoutes);
app.use("/api/pacientes/:pacienteId/alertas", alertaRoutes);
app.use("/api/alertas", alertaGlobalRoutes);
app.use("/api/recordatorio-items", recordatorioItemRoutes);
app.use("/api/pacientes/:pacienteId/recordatorios", recordatorioRoutes);
app.use("/api/recordatorios", recordatorioGlobalRoutes);
app.use("/api/pacientes/:pacienteId/historias/:historiaId/adjuntos", adjuntoRoutes);
app.use("/api/pacientes/:pacienteId/analisis", analisisRoutes);
app.use("/api/adjuntos", adjuntoGlobalRoutes);
app.use("/api/ia", iaRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
