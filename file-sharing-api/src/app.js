import express from "express"
import cors from "cors"

const app = express()

app.use(cors())
app.use(express.json({limit: "16kb"}))
app.use(express.urlencoded({extended: true, limit: "16kb"}))

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "File Sharing API is running",
  });
});

import userRouter from "./routes/user.routes.js";
app.use("/api/auth", userRouter);

export default app;