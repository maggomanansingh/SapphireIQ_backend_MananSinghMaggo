import mongoose from "mongoose";


const fileStorageSchema = new mongoose.Schema(
    {
        provider: {
            type: String,
            enum: ["local", "cloudinary"],
            required: true
        },

        key: {
            type: String,
            required: true,
            trim: true
        },

        resourceType: {
            type: String,
            enum: ["raw", "image", "video"],
            default: "raw"
        }
    },
    {
        _id: false
    }
);

const fileSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        originalName: {
            type: String,
            required: true,
            trim: true
        },

        mimeType: {
            type: String,
            required: true,
            trim: true
        },

        size: {
            type: Number,
            required: true,
            min: 1
        },

        storage: {
            type: fileStorageSchema,
            required: true
        },

        status: {
            type: String,
            enum: ["uploading", "active", "failed", "deleted"],
            default: "uploading"
        },

        nameKey: {
            type: String,
            required: true,
            trim: true
        },
        
    },
    {
        timestamps: true
    }
);

// Efficiently retrieve a user's files
fileSchema.index({ owner: 1, createdAt: -1 });

// Efficiently retrieve files by owner and status
fileSchema.index({ owner: 1, status: 1 });

// Prevent duplicate storage references
fileSchema.index(
    {
        "storage.provider": 1,
        "storage.key": 1
    },
    {
        unique: true
    }
);

// Normalize filename for case-insensitive duplicate checking
fileSchema.pre("validate", function () {
    if (this.isModified("originalName") && this.originalName) {
        this.nameKey = this.originalName.trim().toLowerCase();
    }
});

// Efficiently retrieve files by owner and namekey
fileSchema.index(
    { owner: 1, nameKey: 1 },
    { unique: true }
);
const File = mongoose.model("File", fileSchema);

export { File };
