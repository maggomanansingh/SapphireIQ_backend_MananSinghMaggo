import { Router } from "express";
import { createShareLink, listShareLinks, revokeShareLink, accessSharedFile } from "../controllers/share.controller.js";
import { verifyJWT, optionalJWT } from "../middleware/auth.middleware.js";
const router = Router();
router.post("/", verifyJWT, createShareLink);
router.get("/", verifyJWT, listShareLinks);
router.delete("/:linkId", verifyJWT, revokeShareLink);
router.get("/:token", optionalJWT, accessSharedFile);
export default router;