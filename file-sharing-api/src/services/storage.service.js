import "../config/cloudinary.js";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";
import { ApiError } from "../utils/ApiError.js";
const providerName = () => process.env.STORAGE_PROVIDER || "cloudinary";
const localRoot = () => path.resolve(process.env.LOCAL_STORAGE_DIR || "./uploads");
const resourceTypeFor = (mime) => mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "raw";
const uploadFile = async (file) => {
    const provider = providerName(), resourceType = resourceTypeFor(file.mimetype || "");
    if (provider === "local") {
        const key = randomUUID(); await fs.mkdir(localRoot(), { recursive: true });
        await fs.writeFile(path.join(localRoot(), key), file.buffer, { flag: "wx" });
        return { provider, key, resourceType, format: path.extname(file.originalname).slice(1) };
    }
    if (provider !== "cloudinary") throw new ApiError(500, "Unsupported storage provider");
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) throw new ApiError(500, "Cloudinary credentials are not configured");
    const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream({ public_id: randomUUID(), resource_type: resourceType, type: "authenticated", overwrite: false },
            (error, uploaded) => error ? reject(error) : resolve(uploaded));
        stream.end(file.buffer);
    });
    return { provider, key: result.public_id, resourceType: result.resource_type, format: result.format || "" };
};
const deleteStoredFile = async (storage) => {
    if (storage.provider === "local") { await fs.rm(path.join(localRoot(), path.basename(storage.key)), { force: true }); return; }
    const result = await cloudinary.uploader.destroy(storage.key, { resource_type: storage.resourceType, type: "authenticated", invalidate: true });
    if (!["ok", "not found"].includes(result.result)) throw new Error("Cloudinary could not delete the stored file");
};
const getDownloadUrl = (storage) => cloudinary.utils.private_download_url(storage.key, storage.format || undefined, {
    resource_type: storage.resourceType, type: "authenticated", attachment: true
});
const getLocalPath = (storage) => path.join(localRoot(), path.basename(storage.key));
export { uploadFile, deleteStoredFile, getDownloadUrl, getLocalPath };