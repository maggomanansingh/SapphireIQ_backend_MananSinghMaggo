import mongoose from "mongoose";
const SHARE_LINK_EXPIRY_DAYS = 7;
const shareLinkSchema = new mongoose.Schema({
    file: { type: mongoose.Schema.Types.ObjectId, ref: "File", required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, select: false },
    accessType: { type: String, enum: ["public", "authenticated"], default: "public", required: true },
    expiresAt: { type: Date, required: true, default: () => new Date(Date.now() + SHARE_LINK_EXPIRY_DAYS * 86400000) },
    downloadCount: { type: Number, default: 0, min: 0 },
    revokedAt: { type: Date, default: null }
}, { timestamps: true });
shareLinkSchema.index({ file: 1, createdAt: -1 });
shareLinkSchema.index({ createdBy: 1, createdAt: -1 });
shareLinkSchema.index({ expiresAt: 1 });
const ShareLink = mongoose.model("ShareLink", shareLinkSchema);
export { ShareLink, SHARE_LINK_EXPIRY_DAYS };