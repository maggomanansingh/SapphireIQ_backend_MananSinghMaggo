import express from "express";
import cors from "cors";
import swaggerUi from 'swagger-ui-express';
import swaggerSpec from './config/swagger.js';

import userRouter from "./routes/user.routes.js";
import fileRouter from "./routes/file.routes.js";
import shareRouter from "./routes/share.routes.js";

import {
    notFound,
    errorHandler
} from "./middleware/error.middleware.js";

const app = express();

// CORS configuration
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(
    cors({
        origin: allowedOrigins,
        methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);

// Request body parsing
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

// using swaggerUi
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "File Sharing API is running",
    });
});

// API routes
app.use("/api/auth", userRouter);
app.use("/api/files", fileRouter);
app.use("/api/share", shareRouter);

// 404 handler
app.use(notFound);

// Centralized error handler
app.use(errorHandler);

export default app;
