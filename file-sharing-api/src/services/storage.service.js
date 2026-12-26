import {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
    GetObjectCommand
} from "@aws-sdk/client-s3";

import { randomUUID } from "node:crypto";
import { ApiError } from "../utils/ApiError.js";

// S3-compatible SeaweedFS configuration
const endpointHost = process.env.S3_ENDPOINT || "seaweedfs";
const endpointPort = Number(process.env.S3_PORT) || 8333;
const useSSL = process.env.S3_USE_SSL === "true";

const endpoint = endpointHost.startsWith("http")
    ? endpointHost
    : `${useSSL ? "https" : "http"}://${endpointHost}:${endpointPort}`;

const bucketName = process.env.S3_BUCKET;

if (!bucketName) {
    throw new Error("S3_BUCKET is not configured");
}

const s3Client = new S3Client({
    endpoint,
    region: "us-east-1",
    forcePathStyle: true,
    credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY || "",
        secretAccessKey: process.env.S3_SECRET_KEY || ""
    }
});

// UPLOAD FILE
const uploadFile = async (file) => {
    if (!file?.buffer || !file.buffer.length) {
        throw new ApiError(400, "Invalid file provided for upload");
    }

    const key = randomUUID();

    try {
        await s3Client.send(
            new PutObjectCommand({
                Bucket: bucketName,
                Key: key,
                Body: file.buffer,
                ContentLength: file.size,
                ContentType: file.mimetype || "application/octet-stream"
            })
        );

        return {
            provider: "seaweedfs",
            key
        };
    } catch (error) {
        console.error("SeaweedFS upload failed:", error.message);
        throw new ApiError(502, "File could not be uploaded to storage");
    }
};

// DELETE STORED FILE
const deleteStoredFile = async (storage) => {
    if (!storage?.key || storage.provider !== "seaweedfs") {
        throw new ApiError(400, "Invalid storage reference");
    }

    try {
        await s3Client.send(
            new DeleteObjectCommand({
                Bucket: bucketName,
                Key: storage.key
            })
        );
    } catch (error) {
        console.error("SeaweedFS deletion failed:", error.message);
        throw new ApiError(502, "Stored file could not be deleted");
    }
};

// GET DOWNLOAD STREAM
const getDownloadStream = async (storage) => {
    if (!storage?.key || storage.provider !== "seaweedfs") {
        throw new ApiError(400, "Invalid storage reference");
    }

    try {
        const result = await s3Client.send(
            new GetObjectCommand({
                Bucket: bucketName,
                Key: storage.key
            })
        );

        if (!result.Body) {
            throw new Error("Storage returned an empty response body");
        }

        return result.Body;
    } catch (error) {
        if (error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404) {
            throw new ApiError(404, "Stored file not found");
        }

        console.error("SeaweedFS download failed:", error.message);
        throw new ApiError(502, "File could not be retrieved from storage");
    }
};

export {
    uploadFile,
    deleteStoredFile,
    getDownloadStream
};
