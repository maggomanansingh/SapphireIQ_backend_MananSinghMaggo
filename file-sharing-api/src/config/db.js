import mongoose from "mongoose";

const connectDB = async ()=>{
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log("connected to database MongoDB");
    } catch (error) {
        console.log("MongoDB connection failed:", error.message);
        process.exit(1)
    }    
}

export default connectDB