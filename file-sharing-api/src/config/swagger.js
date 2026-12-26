
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";

const options = {
    definition: {
        openapi: "3.0.3",

        info: {
            title: "SapphireIQ File Sharing API",
            version: "1.0.0",
            description:
                "REST API for user authentication, file uploads, storage management and secure file sharing."
        },

        servers: [
            {
                url: "http://localhost:8000",
                description: "Local development server"
            }
        ],

        tags: [
            { name: "Health", description: "API health check" },
            { name: "Authentication", description: "User authentication and account operations" },
            { name: "Files", description: "File management and storage operations" },
            { name: "Sharing", description: "Share link management and file access" }
        ],

        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT",
                    description: "Enter your access token."
                }
            },

            schemas: {
                User: {
                    type: "object",
                    properties: {
                        _id: { type: "string", example: "64f123456789abcdef123456" },
                        fullname: { type: "string", example: "John Doe" },
                        username: { type: "string", example: "johndoe" },
                        email: { type: "string", example: "john@example.com" }
                    }
                },

                File: {
                    type: "object",
                    properties: {
                        _id: { type: "string" },
                        originalName: { type: "string", example: "document.pdf" },
                        mimeType: { type: "string", example: "application/pdf" },
                        size: { type: "number", example: 204800 },
                        status: {
                            type: "string",
                            enum: ["uploading", "active", "failed", "deleting", "deleted"]
                        },
                        createdAt: { type: "string", format: "date-time" }
                    }
                },

                Error: {
                    type: "object",
                    properties: {
                        success: { type: "boolean", example: false },
                        message: { type: "string", example: "Invalid request" },
                        errors: { type: "array", items: {} }
                    }
                }
            }
        },

        paths: {
            "/api/health": {
                get: {
                    tags: ["Health"],
                    summary: "Check API health",
                    responses: {
                        200: {
                            description: "API is running"
                        }
                    }
                }
            },

            "/api/auth/register": {
                post: {
                    tags: ["Authentication"],
                    summary: "Register a new user",
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["fullname", "username", "email", "password"],
                                    properties: {
                                        fullname: { type: "string", example: "John Doe" },
                                        username: { type: "string", example: "johndoe" },
                                        email: { type: "string", format: "email", example: "john@example.com" },
                                        password: { type: "string", minLength: 8, example: "StrongPass123" }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        201: { description: "User registered successfully" },
                        400: { description: "Validation error" },
                        409: { description: "Username or email already exists" }
                    }
                }
            },

            "/api/auth/login": {
                post: {
                    tags: ["Authentication"],
                    summary: "Login using email or username",
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["identifier", "password"],
                                    properties: {
                                        identifier: { type: "string", example: "johndoe" },
                                        password: { type: "string", example: "StrongPass123" }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        200: { description: "Login successful; returns access and refresh tokens" },
                        400: { description: "Missing credentials" },
                        401: { description: "Invalid credentials" }
                    }
                }
            },

            "/api/auth/refresh": {
                post: {
                    tags: ["Authentication"],
                    summary: "Refresh access and refresh tokens",
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["refreshToken"],
                                    properties: {
                                        refreshToken: { type: "string" }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        200: { description: "Tokens refreshed successfully" },
                        401: { description: "Invalid or expired refresh token" }
                    }
                }
            },

            "/api/auth/logout": {
                post: {
                    tags: ["Authentication"],
                    summary: "Logout the current user",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        200: { description: "Logged out successfully" },
                        401: { description: "Unauthorized" }
                    }
                }
            },

            "/api/auth/me": {
                get: {
                    tags: ["Authentication"],
                    summary: "Get current authenticated user",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        200: { description: "User details returned successfully" },
                        401: { description: "Unauthorized" },
                        404: { description: "User not found" }
                    }
                }
            },

            "/api/files": {
                get: {
                    tags: ["Files"],
                    summary: "List the current user's files",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "page",
                            in: "query",
                            schema: { type: "integer", default: 1 }
                        },
                        {
                            name: "limit",
                            in: "query",
                            schema: { type: "integer", default: 20, maximum: 100 }
                        }
                    ],
                    responses: {
                        200: { description: "Files retrieved successfully" },
                        401: { description: "Unauthorized" }
                    }
                }
            },

            "/api/files/upload": {
                post: {
                    tags: ["Files"],
                    summary: "Upload a file",
                    description: "Uploads one file to SeaweedFS. The maximum upload size is controlled by MAX_FILE_SIZE_MB.",
                    security: [{ bearerAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            "multipart/form-data": {
                                schema: {
                                    type: "object",
                                    required: ["file"],
                                    properties: {
                                        file: {
                                            type: "string",
                                            format: "binary"
                                        }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        201: { description: "File uploaded successfully" },
                        400: { description: "Invalid file" },
                        401: { description: "Unauthorized" },
                        409: { description: "File with this name already exists" },
                        413: { description: "Upload size or storage quota exceeded" },
                        502: { description: "Storage service error" }
                    }
                }
            },

            "/api/files/storage": {
                get: {
                    tags: ["Files"],
                    summary: "Get storage usage",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        200: { description: "Storage usage retrieved successfully" },
                        401: { description: "Unauthorized" },
                        404: { description: "Storage usage record not found" }
                    }
                }
            },

            "/api/files/{fileId}": {
                get: {
                    tags: ["Files"],
                    summary: "Get file metadata",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "fileId",
                            in: "path",
                            required: true,
                            schema: { type: "string" }
                        }
                    ],
                    responses: {
                        200: { description: "File metadata retrieved" },
                        400: { description: "Invalid file ID" },
                        401: { description: "Unauthorized" },
                        404: { description: "File not found" }
                    }
                },

                patch: {
                    tags: ["Files"],
                    summary: "Rename a file",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "fileId",
                            in: "path",
                            required: true,
                            schema: { type: "string" }
                        }
                    ],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["originalName"],
                                    properties: {
                                        originalName: {
                                            type: "string",
                                            example: "new-document.pdf"
                                        }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        200: { description: "File renamed successfully" },
                        400: { description: "Invalid filename or file ID" },
                        401: { description: "Unauthorized" },
                        404: { description: "File not found" },
                        409: { description: "Filename already exists" }
                    }
                },

                delete: {
                    tags: ["Files"],
                    summary: "Delete a file",
                    description: "Deletes the stored object, updates storage usage and revokes associated share links.",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "fileId",
                            in: "path",
                            required: true,
                            schema: { type: "string" }
                        }
                    ],
                    responses: {
                        200: { description: "File deleted successfully" },
                        400: { description: "Invalid file ID" },
                        401: { description: "Unauthorized" },
                        404: { description: "File not found" },
                        500: { description: "Deletion could not be completed" }
                    }
                }
            },

            "/api/files/{fileId}/download": {
                get: {
                    tags: ["Files"],
                    summary: "Download an owned file",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "fileId",
                            in: "path",
                            required: true,
                            schema: { type: "string" }
                        }
                    ],
                    responses: {
                        200: {
                            description: "File download stream",
                            content: {
                                "application/octet-stream": {
                                    schema: { type: "string", format: "binary" }
                                }
                            }
                        },
                        401: { description: "Unauthorized" },
                        404: { description: "File not found" }
                    }
                }
            },

            "/api/share": {
                post: {
                    tags: ["Sharing"],
                    summary: "Create a share link",
                    description: "Share links expire after 7 days. Download limits are unlimited.",
                    security: [{ bearerAuth: [] }],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["fileId"],
                                    properties: {
                                        fileId: { type: "string" },
                                        accessType: {
                                            type: "string",
                                            enum: ["public", "authenticated"],
                                            default: "public"
                                        }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        201: { description: "Share link created successfully" },
                        400: { description: "Invalid file ID or access type" },
                        401: { description: "Unauthorized" },
                        404: { description: "File not found" }
                    }
                },

                get: {
                    tags: ["Sharing"],
                    summary: "List the current user's share links",
                    security: [{ bearerAuth: [] }],
                    responses: {
                        200: { description: "Share links retrieved successfully" },
                        401: { description: "Unauthorized" }
                    }
                }
            },

            "/api/share/{linkId}": {
                delete: {
                    tags: ["Sharing"],
                    summary: "Revoke a share link",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        {
                            name: "linkId",
                            in: "path",
                            required: true,
                            schema: { type: "string" }
                        }
                    ],
                    responses: {
                        200: { description: "Share link revoked successfully" },
                        400: { description: "Invalid share link ID" },
                        401: { description: "Unauthorized" },
                        404: { description: "Active share link not found" }
                    }
                }
            },

            "/api/share/{token}": {
                get: {
                    tags: ["Sharing"],
                    summary: "Access a shared file",
                    description: "Public links can be accessed without authentication. Authenticated links require a valid access token.",
                    parameters: [
                        {
                            name: "token",
                            in: "path",
                            required: true,
                            schema: { type: "string", example: "64-character-hexadecimal-token" }
                        }
                    ],
                    security: [{ bearerAuth: [] }],
                    responses: {
                        200: {
                            description: "Shared file download stream",
                            content: {
                                "application/octet-stream": {
                                    schema: { type: "string", format: "binary" }
                                }
                            }
                        },
                        401: { description: "Authentication required for this link" },
                        404: { description: "Invalid, expired or revoked share link" }
                    }
                }
            }
        }
    },

    apis: []
};

const swaggerSpec = swaggerJsdoc(options);

const setupSwagger = (app) => {
    app.use(
        "/api-docs",
        swaggerUi.serve,
        swaggerUi.setup(swaggerSpec)
    );
};

export { swaggerSpec, setupSwagger };
