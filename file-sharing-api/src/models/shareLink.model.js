import mongoose from "mongoose";

const SHARE_LINK_EXPIRY_DAYS = 7;

const shareLinkSchema = new mongoose.Schema(
    {
        file: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "File",
            required: true
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        tokenHash: {
            type: String,
            required: true,
            unique: true,
            select: false
        },

        accessType: {
            type: String,
            enum: ["public", "authenticated"],
            required: true,
            default: "public"
        },

        expiresAt: {
            type: Date,
            required: true,
            default: () =>
                new Date(
                    Date.now() +
                    SHARE_LINK_EXPIRY_DAYS * 24 * 60 * 60 * 1000
                )
        },

        downloadCount: {
            type: Number,
            default: 0,
            min: 0
        },

        revokedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Retrieve all share links belonging to a file
shareLinkSchema.index({
    file: 1,
    createdAt: -1
});

// Retrieve a user's created share links
shareLinkSchema.index({
    createdBy: 1,
    createdAt: -1
});

// Useful for finding expired links during cleanup
shareLinkSchema.index({
    expiresAt: 1
});

const ShareLink = mongoose.model(
    "ShareLink",
    shareLinkSchema
);

export { ShareLink, SHARE_LINK_EXPIRY_DAYS };
