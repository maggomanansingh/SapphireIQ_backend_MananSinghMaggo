import express from "express"

const app = express()

app.use(cors())
app.use(express.json())

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "File Sharing API is running",
  });
});

export default app;