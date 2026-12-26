import mongoose from "mongoose";
import jwt from "jsonwebtoken";

import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { hashToken } from "../utils/token.js";

import { User } from "../models/user.model.js";
import { StorageUsage } from "../models/storageUsage.model.js";

// Generate both tokens
const generateAccessAndRefreshTokens = async (user) => {
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    user.refreshToken = hashToken(refreshToken);
    await user.save({ validateBeforeSave: false });

    return { accessToken, refreshToken };
};

// REGISTER USER
const registerUser = asyncHandler(async (req, res) => {
    const { fullname, username, email, password } = req.body;

    if (
        ![fullname, username, email, password].every(
            (field) => typeof field === "string" && field.trim().length > 0
        )
    ) {
        throw new ApiError(400, "All fields are required");
    }

    const normalizedFullname = fullname.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    if (password.length < 8) {
        throw new ApiError(400, "Password must contain at least 8 characters");
    }

    const existingUser = await User.findOne({
        $or: [
            { email: normalizedEmail },
            { username: normalizedUsername }
        ]
    });

    if (existingUser) {
        throw new ApiError(409, "Username or email already exists");
    }

    const session = await mongoose.startSession();

    let createdUser;

    try {
        await session.withTransaction(async () => {
            const [user] = await User.create(
                [{
                    fullname: normalizedFullname,
                    email: normalizedEmail,
                    username: normalizedUsername,
                    password
                }],
                { session }
            );

            await StorageUsage.create(
                [{
                    user: user._id
                }],
                { session }
            );

            createdUser = user;
        });
    } finally {
        await session.endSession();
    }

    return res.status(201).json(
        new ApiResponse(
            201,
            {
                user: {
                    _id: createdUser._id,
                    fullname: createdUser.fullname,
                    username: createdUser.username,
                    email: createdUser.email
                }
            },
            "User registered successfully"
        )
    );
});

// LOGIN USER
const loginUser = asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;

    if (
        typeof identifier !== "string" ||
        !identifier.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        throw new ApiError(400, "Identifier and password are required");
    }

    const normalizedIdentifier = identifier.trim().toLowerCase();

    const user = await User.findOne({
        $or: [
            { email: normalizedIdentifier },
            { username: normalizedIdentifier }
        ]
    }).select("+password +refreshToken");

    if (!user) {
        throw new ApiError(401, "Invalid credentials");
    }

    const isPasswordValid = await user.isPasswordCorrect(password);

    if (!isPasswordValid) {
        throw new ApiError(401, "Invalid credentials");
    }

    const { accessToken, refreshToken } =
        await generateAccessAndRefreshTokens(user);

    const loggedInUser = {
        _id: user._id,
        fullname: user.fullname,
        username: user.username,
        email: user.email
    };

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                user: loggedInUser,
                accessToken,
                refreshToken
            },
            "User logged in successfully"
        )
    );
});

// REFRESH ACCESS TOKEN
const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken = req.body.refreshToken;

    if (
        typeof incomingRefreshToken !== "string" ||
        !incomingRefreshToken
    ) {
        throw new ApiError(401, "Refresh token is required");
    }

    let decodedToken;

    try {
        decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET
        );
    } catch {
        throw new ApiError(401, "Invalid or expired refresh token");
    }

    if (decodedToken.tokenUse !== "refresh" || !decodedToken.sub) {
        throw new ApiError(401, "Invalid refresh token");
    }

    const user = await User.findById(decodedToken.sub)
        .select("+refreshToken");

    if (!user || !user.refreshToken) {
        throw new ApiError(401, "Refresh token is no longer valid");
    }

    const incomingTokenHash = hashToken(incomingRefreshToken);

    if (user.refreshToken !== incomingTokenHash) {
        throw new ApiError(401, "Refresh token is no longer valid");
    }

    const accessToken = user.generateAccessToken();
    const newRefreshToken = user.generateRefreshToken();

    const updatedUser = await User.findOneAndUpdate(
        {
            _id: user._id,
            refreshToken: incomingTokenHash
        },
        {
            $set: {
                refreshToken: hashToken(newRefreshToken)
            }
        },
        {
            new: true
        }
    );

    if (!updatedUser) {
        throw new ApiError(401, "Refresh token has already been used");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                accessToken,
                refreshToken: newRefreshToken
            },
            "Access token refreshed successfully"
        )
    );
});

// LOGOUT USER
const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: ""
            }
        }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "User logged out successfully"
        )
    );
});

// GET CURRENT USER
const getCurrentUser = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id)
        .select("_id fullname username email createdAt updatedAt");

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return res.status(200).json(
        new ApiResponse(
            200,
            { user },
            "User details fetched successfully"
        )
    );
});

export {
    registerUser,
    loginUser,
    refreshAccessToken,
    logoutUser,
    getCurrentUser
};
