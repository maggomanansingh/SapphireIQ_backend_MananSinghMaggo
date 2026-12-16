import crypto from "node:crypto";
import mongoose from "mongoose";
import { File } from "../models/file.model.js";
import { ShareLink } from "../models/shareLink.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { hashToken } from "../utils/token.js";
import { getDownloadUrl, getLocalPath } from "../services/storage.service.js";

const createShareLink = asyncHandler(async (req, res) => {
    const { fileId, accessType = "public" } = req.body || {};
    if (!mongoose.isValidObjectId(fileId)) throw new ApiError(400, "A valid fileId is required");
    if (!["public", "authenticated"].includes(accessType)) throw new ApiError(400, "accessType must be public or authenticated");
    const file = await File.findOne({ _id: fileId, owner: req.user._id, status: "active" });
    if (!file) throw new ApiError(404, "File not found");
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const link = await ShareLink.create({
        file: file._id, createdBy: req.user._id, tokenHash: hashToken(token), accessType, expiresAt
    });
    const baseUrl = (process.env.APP_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
    return res.status(201).json(new ApiResponse(201, {
        share: { id: link._id, url: `${baseUrl}/api/v1/share/${token}`, accessType, expiresAt }
    }, "Share link created. Copy it now; the token is not stored in recoverable form."));
});

const listShareLinks = asyncHandler(async (req, res) => {
    const links = await ShareLink.find({ createdBy: req.user._id })
        .populate({ path: "file", select: "originalName status" })
        .sort({ createdAt: -1 }).select("-tokenHash");
    return res.status(200).json(new ApiResponse(200, { links }, "Share links fetched"));
});

const revokeShareLink = asyncHandler(async (req, res) => {
    const link = await ShareLink.findOneAndUpdate(
        { _id: req.params.linkId, createdBy: req.user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }, { new: true }
    ).select("-tokenHash");
    if (!link) throw new ApiError(404, "Active share link not found");
    return res.status(200).json(new ApiResponse(200, { link }, "Share link revoked"));
});

const accessSharedFile = asyncHandler(async (req, res) => {
    const link = await ShareLink.findOne({
        tokenHash: hashToken(req.params.token), revokedAt: null, expiresAt: { $gt: new Date() }
    }).populate("file");
    if (!link || !link.file || link.file.status !== "active") throw new ApiError(404, "Share link is invalid, expired or revoked");
    if (link.accessType === "authenticated" && !req.user) throw new ApiError(401, "Sign in is required to access this file");
    await ShareLink.updateOne({ _id: link._id, revokedAt: null }, { $inc: { downloadCount: 1 } });
    if (link.file.storage.provider === "cloudinary") return res.redirect(302, getDownloadUrl(link.file.storage));
    return res.download(getLocalPath(link.file.storage), link.file.originalName);
});

export { createShareLink, listShareLinks, revokeShareLink, accessSharedFile };