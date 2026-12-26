import path from "node:path";
import multer from "multer";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";

import { File } from "../models/file.model.js";
import { StorageUsage } from "../models/storageUsage.model.js";
import { ShareLink } from "../models/shareLink.model.js";

import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

import {
    uploadFile,
    deleteStoredFile,
    getDownloadStream
} from "../services/storage.service.js";

// Multer configuration
const maxFileSize =
    (Number(process.env.MAX_FILE_SIZE_MB) || 100) * 1024 * 1024;

const uploadSingleFile = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxFileSize,
        files: 1
    }
}).single("file");

// Upload a file
const uploadUserFile = asyncHandler(async (req, res) => {
    if (!req.file) {
        throw new ApiError(400, "Choose a file to upload");
    }

    const size = req.file.size;

    // Reserve storage atomically to prevent quota overuse.
    const usage = await StorageUsage.findOneAndUpdate(
        {
            user: req.user._id,
            $expr: {
                $lte: [
                    {
                        $add: [
                            "$storageUsed",
                            "$storageReserved",
                            size
                        ]
                    },
                    "$storageLimit"
                ]
            }
        },
        {
            $inc: { storageReserved: size }
        },
        { new: true }
    );

    if (!usage) {
        throw new ApiError(413, "Storage quota exceeded");
    }

    let record;
    let stored;
    let reservationReleased = false;

    try {
        const originalName = path
            .basename(req.file.originalname)
            .trim()
            .slice(0, 255);

        if (!originalName) {
            throw new ApiError(400, "Invalid filename");
        }

        // Create a temporary database record before uploading.
        record = await File.create({
            owner: req.user._id,
            originalName,
            mimeType: req.file.mimetype || "application/octet-stream",
            size,
            nameKey: originalName.toLowerCase(),
            storage: {
                provider: "seaweedfs",
                key: `pending-${new mongoose.Types.ObjectId()}`
            },
            status: "uploading"
        });

        // Upload to SeaweedFS.
        stored = await uploadFile(req.file);

        record.storage = stored;
        record.status = "active";

        await record.save();

        // Convert reserved storage into used storage.
        const usageUpdate = await StorageUsage.updateOne(
            {
                user: req.user._id,
                storageReserved: { $gte: size }
            },
            {
                $inc: {
                    storageReserved: -size,
                    storageUsed: size
                }
            }
        );

        if (usageUpdate.modifiedCount !== 1) {
            throw new Error("Could not finalize storage reservation");
        }

        reservationReleased = true;

    } catch (error) {
        // Compensate for a failed upload/database operation.
        if (stored) {
            await deleteStoredFile(stored).catch((cleanupError) => {
                console.error(
                    "Failed to clean up uploaded object:",
                    cleanupError.message
                );
            });
        }

        if (record?._id) {
            await File.deleteOne({ _id: record._id }).catch((cleanupError) => {
                console.error(
                    "Failed to clean up file record:",
                    cleanupError.message
                );
            });
        }

        if (!reservationReleased) {
            await StorageUsage.updateOne(
                {
                    user: req.user._id,
                    storageReserved: { $gte: size }
                },
                {
                    $inc: { storageReserved: -size }
                }
            ).catch((cleanupError) => {
                console.error(
                    "Failed to release storage reservation:",
                    cleanupError.message
                );
            });
        }

        if (error.code === 11000) {
            throw new ApiError(409, "A file with this name already exists");
        }

        throw error;
    }

    return res.status(201).json(
        new ApiResponse(
            201,
            {
                file: {
                    id: record._id,
                    originalName: record.originalName,
                    mimeType: record.mimeType,
                    size: record.size,
                    status: record.status,
                    createdAt: record.createdAt
                }
            },
            "File uploaded successfully"
        )
    );
});

// List user's files
const listUserFiles = asyncHandler(async (req, res) => {
    const page = Math.max(
        1,
        Number.parseInt(req.query.page, 10) || 1
    );

    const limit = Math.min(
        100,
        Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const filter = {
        owner: req.user._id,
        status: "active"
    };

    const [files, total] = await Promise.all([
        File.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .select("-storage.key"),

        File.countDocuments(filter)
    ]);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                files,
                pagination: {
                    page,
                    limit,
                    total,
                    pages: Math.ceil(total / limit)
                }
            },
            "Files fetched successfully"
        )
    );
});

// Get one file's metadata
const getFile = asyncHandler(async (req, res) => {
    const { fileId } = req.params;

    if (!mongoose.isValidObjectId(fileId)) {
        throw new ApiError(400, "Invalid file ID");
    }

    const file = await File.findOne({
        _id: fileId,
        owner: req.user._id,
        status: "active"
    }).select("-storage.key");

    if (!file) {
        throw new ApiError(404, "File not found");
    }

    return res.status(200).json(
        new ApiResponse(200, { file }, "File fetched successfully")
    );
});

// Rename a file
const renameFile = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const { originalName } = req.body || {};

    if (!mongoose.isValidObjectId(fileId)) {
        throw new ApiError(400, "Invalid file ID");
    }

    if (
        typeof originalName !== "string" ||
        !originalName.trim()
    ) {
        throw new ApiError(400, "A new filename is required");
    }

    const safeName = path.basename(originalName.trim());

    if (!safeName || safeName.length > 255) {
        throw new ApiError(400, "Filename must be between 1 and 255 characters");
    }

    const file = await File.findOne({
        _id: fileId,
        owner: req.user._id,
        status: "active"
    });

    if (!file) {
        throw new ApiError(404, "File not found");
    }

    file.originalName = safeName;
    file.nameKey = safeName.toLowerCase();

    try {
        await file.save();
    } catch (error) {
        if (error.code === 11000) {
            throw new ApiError(409, "A file with this name already exists");
        }

        throw error;
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                file: {
                    id: file._id,
                    originalName: file.originalName,
                    mimeType: file.mimeType,
                    size: file.size,
                    updatedAt: file.updatedAt
                }
            },
            "File renamed successfully"
        )
    );
});

// Delete a file
const deleteFile = asyncHandler(async (req, res) => {
    const { fileId } = req.params;

    if (!mongoose.isValidObjectId(fileId)) {
        throw new ApiError(400, "Invalid file ID");
    }

    // Step 1: Atomically claim an active file for deletion.
    let file = await File.findOneAndUpdate(
        {
            _id: fileId,
            owner: req.user._id,
            status: "active"
        },
        {
            $set: { status: "deleting" }
        },
        { new: true }
    );

    // If a previous deletion attempt failed, allow it to resume.
    if (!file) {
        file = await File.findOne({
            _id: fileId,
            owner: req.user._id,
            status: "deleting"
        });
    }

    if (!file) {
        throw new ApiError(404, "File not found");
    }

    let session;

    try {
        // Step 2: Delete the object from SeaweedFS.
        // S3 DeleteObject is safe to retry if the object is already absent.
        await deleteStoredFile(file.storage);

        // Step 3: Finalize all MongoDB changes atomically.
        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            // Only one concurrent request can finalize this file.
            const fileUpdate = await File.updateOne(
                {
                    _id: file._id,
                    owner: req.user._id,
                    status: "deleting"
                },
                {
                    $set: { status: "deleted" }
                },
                { session }
            );

            // Another request may already have completed the deletion.
            if (fileUpdate.modifiedCount !== 1) {
                const currentFile = await File.findOne({
                    _id: file._id,
                    owner: req.user._id
                }).session(session);

                if (currentFile?.status === "deleted") {
                    return;
                }

                throw new Error("Could not finalize file deletion");
            }

            // Release the user's used storage.
            const usageUpdate = await StorageUsage.updateOne(
                {
                    user: req.user._id,
                    storageUsed: { $gte: file.size }
                },
                {
                    $inc: { storageUsed: -file.size }
                },
                { session }
            );

            if (usageUpdate.modifiedCount !== 1) {
                throw new Error("Could not update storage usage");
            }

            // Revoke all active share links for this file.
            await ShareLink.updateMany(
                {
                    file: file._id,
                    revokedAt: null
                },
                {
                    $set: { revokedAt: new Date() }
                },
                { session }
            );
        });

    } catch (error) {
        console.error("File deletion failed:", error);

        throw new ApiError(
            500,
            "File deletion could not be completed. Please retry."
        );
    } finally {
        if (session) {
            await session.endSession();
        }
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "File deleted successfully"
        )
    );
});


// Download an owned file
const downloadOwnedFile = asyncHandler(async (req, res) => {
    const { fileId } = req.params;

    if (!mongoose.isValidObjectId(fileId)) {
        throw new ApiError(400, "Invalid file ID");
    }

    const file = await File.findOne({
        _id: fileId,
        owner: req.user._id,
        status: "active"
    });

    if (!file) {
        throw new ApiError(404, "File not found");
    }

    const stream = await getDownloadStream(file.storage);

    res.setHeader(
        "Content-Type",
        file.mimeType || "application/octet-stream"
    );

    res.setHeader("Content-Length", file.size);
    res.attachment(file.originalName);

    await pipeline(stream, res);
});

// Get storage usage
const getStorageUsage = asyncHandler(async (req, res) => {
    const usage = await StorageUsage.findOne({
        user: req.user._id
    }).select("-__v");

    if (!usage) {
        throw new ApiError(404, "Storage usage record not found");
    }

    const data = usage.toObject();

    data.available = Math.max(
        0,
        data.storageLimit - data.storageUsed - data.storageReserved
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            data,
            "Storage usage fetched successfully"
        )
    );
});

export {
    uploadSingleFile,
    uploadUserFile,
    listUserFiles,
    getFile,
    renameFile,
    deleteFile,
    downloadOwnedFile,
    getStorageUsage
};
