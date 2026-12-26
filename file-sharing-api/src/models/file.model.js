import mongoose from "mongoose";

const fileStorageSchema = new mongoose.Schema({
    provider: {
        type: String,
        enum: ["seaweedfs"],
        required: true
    },
    key: {
        type: String,
        required: true,
        trim: true
    }
}, { _id: false });

const fileSchema = new mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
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
        enum: ["uploading", "active", "failed", "deleting", "deleted"],
        default: "uploading" 

    },
    nameKey: { 
        type: String, 
        required: true, 
        trim: true 

    }
}, { timestamps: true });

fileSchema.index({ owner: 1, createdAt: -1 });

fileSchema.index({ owner: 1, status: 1 });

fileSchema.index({ "storage.provider": 1, "storage.key": 1 }, { unique: true });

// Only active records reserve a filename. Concurrent uploads may proceed, but only one can become active.
fileSchema.index({ owner: 1, nameKey: 1 }, {
    unique: true,
    partialFilterExpression: { status: "active" }
});

fileSchema.pre("validate", function () {
    if (this.isModified("originalName") && this.originalName) this.nameKey = this.originalName.trim().toLowerCase();
});
const File = mongoose.model("File", fileSchema);
export { File };