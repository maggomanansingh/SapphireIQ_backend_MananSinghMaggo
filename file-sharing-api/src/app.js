import express from "express"
import cors from "cors"

const app = express()

app.use(cors())
app.use(express.json())

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "File Sharing API is running",
  });
});

import userRouter from "./routes/user.route.js";
app.use("/api/auth", userRouter);

export default app;