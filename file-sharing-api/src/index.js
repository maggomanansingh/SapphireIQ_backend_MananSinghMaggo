import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
const PORT = Number(process.env.PORT) || 8000;
const startServer = async () => {
    try {
        if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured");
        if (!process.env.ACCESS_TOKEN_SECRET || !process.env.REFRESH_TOKEN_SECRET) throw new Error("Both JWT secrets must be configured");
        await connectDB();
        app.listen(PORT, () => console.log(`File Sharing API listening at http://localhost:${PORT}`));
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};
startServer();