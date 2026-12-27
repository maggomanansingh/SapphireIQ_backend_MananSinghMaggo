import { Router } from "express";
import {
    uploadSingleFile,
    uploadUserFile,
    listUserFiles,
    getFile,
    renameFile,
    deleteFile,
    downloadOwnedFile,
    getStorageUsage
} from "../controllers/file.controller.js";

import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();
router.use(verifyJWT);

router.get("/", listUserFiles);
router.post("/upload", uploadSingleFile, uploadUserFile);
router.get("/storage", getStorageUsage);
router.get("/:fileId/download", downloadOwnedFile);
router.get("/:fileId", getFile);
router.patch("/:fileId", renameFile);
router.delete("/:fileId", deleteFile);

export default router;