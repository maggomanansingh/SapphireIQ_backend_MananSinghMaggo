import path from "node:path";
import multer from "multer";
import mongoose from "mongoose";
import { File } from "../models/file.model.js";
import { StorageUsage } from "../models/storageUsage.model.js";
import { ShareLink } from "../models/shareLink.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadFile, deleteStoredFile, getLocalPath, getDownloadUrl } from "../services/storage.service.js";

const maxFileSize = (Number(process.env.MAX_FILE_SIZE_MB) || 100) * 1024 * 1024;
const uploadSingleFile = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxFileSize, files: 1 } }).single("file");

const uploadUserFile = asyncHandler(async (req, res) => {
    if (!req.file) throw new ApiError(400, "Choose a file to upload");
    const size = req.file.size;
    const usage = await StorageUsage.findOneAndUpdate({
        user: req.user._id,
        $expr: { $lte: [{ $add: ["$storageUsed", "$storageReserved", size] }, "$storageLimit"] }
    }, { $inc: { storageReserved: size } }, { new: true });
    if (!usage) throw new ApiError(413, "Storage quota exceeded");

    let record, stored;
    try {
        const originalName = path.basename(req.file.originalname).slice(0, 255);
        record = await File.create({
            owner: req.user._id, originalName, mimeType: req.file.mimetype || "application/octet-stream",
            size, nameKey: originalName.toLowerCase(),
            storage: { provider: process.env.STORAGE_PROVIDER || "local", key: `pending-${new mongoose.Types.ObjectId()}`, resourceType: "raw" },
            status: "uploading"
        });
        stored = await uploadFile(req.file);
        record.storage = stored;
        record.status = "active";
        await record.save();
        await StorageUsage.updateOne({ user: req.user._id }, { $inc: { storageReserved: -size, storageUsed: size } });
    } catch (error) {
        if (stored) await deleteStoredFile(stored).catch(() => {});
        if (record?._id) await File.deleteOne({ _id: record._id }).catch(() => {});
        await StorageUsage.updateOne({ user: req.user._id }, { $inc: { storageReserved: -size } }).catch(() => {});
        if (error.code === 11000) throw new ApiError(409, "A file with this name already exists");
        throw error;
    }
    return res.status(201).json(new ApiResponse(201, {
        file: { id: record._id, originalName: record.originalName, mimeType: record.mimeType, size: record.size, status: record.status, createdAt: record.createdAt }
    }, "File uploaded successfully"));
});

const listUserFiles = asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { owner: req.user._id, status: "active" };
    const [files, total] = await Promise.all([
        File.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select("-storage.key"),
        File.countDocuments(filter)
    ]);
    return res.status(200).json(new ApiResponse(200, { files, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }, "Files fetched"));
});

const getFile = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.fileId)) throw new ApiError(400, "Invalid file ID");
    const file = await File.findOne({ _id: req.params.fileId, owner: req.user._id, status: "active" }).select("-storage.key");
    if (!file) throw new ApiError(404, "File not found");
    return res.status(200).json(new ApiResponse(200, { file }, "File fetched"));
});

const renameFile = asyncHandler(async (req, res) => {
    const { originalName } = req.body || {};
    if (typeof originalName !== "string" || !originalName.trim()) throw new ApiError(400, "A new filename is required");
    if (originalName.trim().length > 255) throw new ApiError(400, "Filename must be 255 characters or fewer");
    const file = await File.findOne({ _id: req.params.fileId, owner: req.user._id, status: "active" });
    if (!file) throw new ApiError(404, "File not found");
    file.originalName = path.basename(originalName.trim());
    file.nameKey = file.originalName.toLowerCase();
    try { await file.save(); }
    catch (error) { if (error.code === 11000) throw new ApiError(409, "A file with this name already exists"); throw error; }
    return res.status(200).json(new ApiResponse(200, {
        file: { id: file._id, originalName: file.originalName, mimeType: file.mimeType, size: file.size, updatedAt: file.updatedAt }
    }, "File renamed"));
});

const deleteFile = asyncHandler(async (req, res) => {
    const file = await File.findOne({ _id: req.params.fileId, owner: req.user._id, status: "active" });
    if (!file) throw new ApiError(404, "File not found");
    await deleteStoredFile(file.storage);
    file.status = "deleted";
    await file.save();
    await Promise.all([
        StorageUsage.updateOne({ user: req.user._id, storageUsed: { $gte: file.size } }, { $inc: { storageUsed: -file.size } }),
        ShareLink.updateMany({ file: file._id, revokedAt: null }, { $set: { revokedAt: new Date() } })
    ]);
    return res.status(200).json(new ApiResponse(200, {}, "File deleted"));
});

const downloadOwnedFile = asyncHandler(async (req, res) => {
    const file = await File.findOne({ _id: req.params.fileId, owner: req.user._id, status: "active" });
    if (!file) throw new ApiError(404, "File not found");
    if (file.storage.provider === "cloudinary") return res.redirect(302, getDownloadUrl(file.storage));
    return res.download(getLocalPath(file.storage), file.originalName);
});

const getStorageUsage = asyncHandler(async (req, res) => {
    const usage = await StorageUsage.findOne({ user: req.user._id }).select("-__v");
    if (!usage) throw new ApiError(404, "Storage usage record not found");
    const data = usage.toObject();
    data.available = Math.max(0, data.storageLimit - data.storageUsed - data.storageReserved);
    return res.status(200).json(new ApiResponse(200, data, "Storage usage fetched"));
});

export { uploadSingleFile, uploadUserFile, listUserFiles, getFile, renameFile, deleteFile, downloadOwnedFile, getStorageUsage };