import jwt from "jsonwebtoken";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const readBearerToken = (req) => {
    const header = req.headers.authorization || "";
    return header.startsWith("Bearer ") ? header.slice(7) : null;
};

const verifyJWT = asyncHandler(async (req, res, next) => {
    const token = readBearerToken(req);
    if (!token) throw new ApiError(401, "Authentication required");
    let payload;
    try { payload = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET); }
    catch { throw new ApiError(401, "Invalid or expired access token"); }
    const user = await User.findById(payload.sub).select("_id username email fullname");
    if (!user) throw new ApiError(401, "User no longer exists");
    req.user = user;
    next();
});

const optionalJWT = asyncHandler(async (req, res, next) => {
    const token = readBearerToken(req);
    if (!token) return next();
    try {
        const payload = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        req.user = await User.findById(payload.sub).select("_id username email fullname");
    } catch {
        req.user = null;
    }
    next();
});
export { verifyJWT, optionalJWT };