import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true, trim: true, lowercase: true, minlength: 3, maxlength: 30 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254 },
    fullname: { type: String, required: true, trim: true, maxlength: 100 },
    password: { type: String, required: true, select: false, minlength: 8 },
    refreshToken: { type: String, default: "", select: false }
}, { timestamps: true });

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 12);
});
userSchema.methods.isPasswordCorrect = function (password) {
    return bcrypt.compare(password, this.password);
};
userSchema.methods.generateAccessToken = function () {
    return jwt.sign({ sub: this._id.toString(), username: this.username }, process.env.ACCESS_TOKEN_SECRET, {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m"
    });
};
userSchema.methods.generateRefreshToken = function () {
    return jwt.sign({ sub: this._id.toString(), tokenUse: "refresh" }, process.env.REFRESH_TOKEN_SECRET, {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d"
    });
};
const User = mongoose.model("User", userSchema);
export { User };