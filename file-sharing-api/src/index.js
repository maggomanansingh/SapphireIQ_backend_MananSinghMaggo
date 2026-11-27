import dotenv from "dotenv";
dotenv.config();

import app from "./app.js";
import connectDB from "./config/db.js";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`
================================================
          FILE SHARING API backend 
================================================
MONGODB: online
PORT :${PORT}
Server: http://localhost:${PORT}
health url: http://localhost:${PORT}/api/health
================================================
        `);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();