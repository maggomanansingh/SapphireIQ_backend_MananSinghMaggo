import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { StorageUsage } from "../models/storageUsage.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { hashToken } from "../utils/token.js";

const registerUser = asyncHandler(async (req, res) => {
    const { fullname, email, username, password } = req.body || {};
    if ([fullname, email, username, password].some((v) => typeof v !== "string" || !v.trim())) {
        throw new ApiError(400, "Full name, email, username and password are required");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new ApiError(400, "Enter a valid email address");
    if (username.trim().length < 3 || username.trim().length > 30 || !/^[a-zA-Z0-9_.-]+$/.test(username.trim())) {
        throw new ApiError(400, "Username must be 3-30 characters and use letters, numbers, dots, underscores or hyphens");
    }
    if (password.length < 8) throw new ApiError(400, "Password must contain at least 8 characters");

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ $or: [{ email: normalizedEmail }, { username: normalizedUsername }] });
    if (existing) throw new ApiError(409, existing.email === normalizedEmail ? "Email is already registered" : "Username is already taken");

    // Compensating cleanup keeps registration compatible with standalone MongoDB.
    let user;
    try {
        user = await User.create({ fullname: fullname.trim(), email: normalizedEmail, username: normalizedUsername, password });
        await StorageUsage.create({ user: user._id });
    } catch (error) {
        if (user?._id) await User.deleteOne({ _id: user._id }).catch(() => {});
        if (error.code === 11000) throw new ApiError(409, "Email or username is already registered");
        throw error;
    }

    return res.status(201).json(new ApiResponse(201, {
        user: { id: user._id, fullname: user.fullname, email: user.email, username: user.username },
        storage: { storageLimit: 5 * 1024 * 1024 * 1024, storageUsed: 0 }
    }, "User registered successfully"));
});

const loginUser = asyncHandler(async (req, res) => {
    const { email, username, password } = req.body || {};
    const identity = typeof email === "string" ? email.trim().toLowerCase()
        : typeof username === "string" ? username.trim().toLowerCase() : "";
    if (!identity || typeof password !== "string" || !password) throw new ApiError(400, "Email/username and password are required");

    const user = await User.findOne({ $or: [{ email: identity }, { username: identity }] }).select("+password +refreshToken");
    if (!user || !(await user.isPasswordCorrect(password))) throw new ApiError(401, "Invalid login credentials");

    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false });

    return res.status(200).json(new ApiResponse(200, {
        user: { id: user._id, fullname: user.fullname, email: user.email, username: user.username },
        accessToken, refreshToken
    }, "Login successful"));
});

const refreshAccessToken = asyncHandler(async (req, res) => {
    const refreshToken = req.body?.refreshToken;
    if (typeof refreshToken !== "string" || !refreshToken) throw new ApiError(400, "Refresh token is required");

    let payload;
    try { payload = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET); }
    catch { throw new ApiError(401, "Invalid or expired refresh token"); }

    if (payload.tokenUse !== "refresh" || !mongoose.isValidObjectId(payload.sub)) throw new ApiError(401, "Invalid refresh token");
    const oldHash = hashToken(refreshToken);
    const user = await User.findById(payload.sub).select("+refreshToken");
    if (!user?.refreshToken || user.refreshToken !== oldHash) throw new ApiError(401, "Refresh token has been revoked");

    const accessToken = user.generateAccessToken();
    const nextRefreshToken = user.generateRefreshToken();
    const update = await User.updateOne(
        { _id: user._id, refreshToken: oldHash },
        { $set: { refreshToken: hashToken(nextRefreshToken) } }
    );
    if (update.modifiedCount !== 1) throw new ApiError(401, "Refresh token has already been used");

    return res.status(200).json(new ApiResponse(200, { accessToken, refreshToken: nextRefreshToken }, "Tokens refreshed successfully"));
});

const logoutUser = asyncHandler(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $set: { refreshToken: "" } });
    return res.status(200).json(new ApiResponse(200, {}, "Logged out successfully"));
});

const getCurrentUser = asyncHandler(async (req, res) =>
    res.status(200).json(new ApiResponse(200, { user: req.user }, "Current user fetched"))
);

export { registerUser, loginUser, refreshAccessToken, logoutUser, getCurrentUser };