import mongoose from "mongoose";
const DEFAULT_STORAGE_LIMIT = 5 * 1024 * 1024 * 1024;
const storageUsageSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    storageLimit: { type: Number, required: true, default: DEFAULT_STORAGE_LIMIT, min: 0 },
    storageUsed: { type: Number, default: 0, min: 0 },
    storageReserved: { type: Number, default: 0, min: 0 }
}, { timestamps: true });
const StorageUsage = mongoose.model("StorageUsage", storageUsageSchema);
export { StorageUsage, DEFAULT_STORAGE_LIMIT };