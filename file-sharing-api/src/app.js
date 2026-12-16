import "dotenv/config";
import express from "express";
import cors from "cors";
import userRouter from "./routes/user.routes.js";
import fileRouter from "./routes/file.routes.js";
import shareRouter from "./routes/share.routes.js";
import { notFound, errorHandler } from "./middleware/error.middleware.js";
const app = express();
app.use(cors({
    origin: process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(",").map((value) => value.trim())
        : true
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.get("/api/health", (req, res) => res.status(200).json({ success: true, message: "File Sharing API is running" }));
app.use("/api/v1/users", userRouter);
app.use("/api/v1/files", fileRouter);
app.use("/api/v1/share", shareRouter);
app.use(notFound);
app.use(errorHandler);
export default app;