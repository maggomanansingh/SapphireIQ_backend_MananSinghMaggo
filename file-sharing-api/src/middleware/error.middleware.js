import { ApiError } from "../utils/ApiError.js";
const notFound = (req, res, next) => {
    next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`))
};

const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }
    let statusCode = err.statusCode || 500;
    let message = err.message || "Internal server error";
    if (err.code === 11000) { statusCode = 409; message = "A record with this value already exists"; }
    if (err.name === "MulterError") {
        statusCode = 400;
        message = err.code === "LIMIT_FILE_SIZE" ? "File exceeds the upload size limit" : err.message;
    }
    if (process.env.NODE_ENV !== "production") console.error(err);
    res.status(statusCode).json({
        success: false,
        message: statusCode === 500 && process.env.NODE_ENV === "production" ? "Internal server error" : message,
        errors: err.errors || []
    });
};
export { notFound, errorHandler };