# SapphireIQ File Sharing API

A REST API for accounts, quota-aware uploads, file organization and expiring share links.

## Features
- Email or username registration/login with bcrypt password hashing.
- Short-lived access JWTs and rotating refresh tokens; only SHA-256 hashes of refresh tokens are stored.
- Bearer authentication and logout/revocation.
- Initial 5 GiB per-user storage quota.
- Upload, list, inspect, rename, download and soft-delete files.
- Authenticated Cloudinary storage as the selected default, with a local-disk provider for development.
- Public or authenticated share links, fixed seven-day expiry, revocation and unlimited downloads.
- Centralized errors and paginated file listing.

## Requirements and setup
- Node.js 20 or newer and MongoDB.
- A Cloudinary account is required for the default provider.
1. Run `npm install` in this directory.
2. Copy `.env.example` to `.env`.
3. Generate two independent secrets using `node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"` and set `ACCESS_TOKEN_SECRET` and `REFRESH_TOKEN_SECRET`.
4. Fill in `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. For local-disk testing, set `STORAGE_PROVIDER=local`.
5. Start with `npm run dev`; run `npm run check` for syntax checks.

The local upload directory defaults to `./uploads` and is git-ignored. Never commit `.env` or real credentials.

## MongoDB compatibility
The application intentionally avoids multi-document transactions so it can run against standalone MongoDB. Registration uses compensating cleanup if storage-quota creation fails. Upload/deletion use ordered writes and compensating cleanup, not cross-document ACID transactions. A process crash between writes can require manual reconciliation. For production workloads requiring stronger crash consistency, use a replica set and implement transaction/outbox handling.

## Environment
| Variable | Default | Description |
|---|---|---|
| PORT | 8000 | HTTP port |
| MONGODB_URI | — | MongoDB connection string |
| ACCESS_TOKEN_SECRET | — | Access JWT signing secret |
| ACCESS_TOKEN_EXPIRY | 15m | Access JWT lifetime |
| REFRESH_TOKEN_SECRET | — | Refresh JWT signing secret |
| REFRESH_TOKEN_EXPIRY | 7d | Refresh JWT lifetime |
| STORAGE_PROVIDER | cloudinary | cloudinary or local |
| LOCAL_STORAGE_DIR | ./uploads | Local storage directory |
| MAX_FILE_SIZE_MB | 100 | Maximum upload size |
| CLOUDINARY_CLOUD_NAME | — | Cloudinary account name |
| CLOUDINARY_API_KEY | — | Cloudinary API key |
| CLOUDINARY_API_SECRET | — | Cloudinary API secret |
| APP_BASE_URL | request origin | Absolute base URL for generated links |
| CORS_ORIGIN | permissive | Comma-separated allowed origins |

## API
All endpoints use `/api/v1`. Protected endpoints require `Authorization: Bearer <accessToken>`.

### Authentication
| Method | Endpoint | Auth | Body |
|---|---|---|---|
| POST | `/users/register` | No | `fullname,email,username,password` |
| POST | `/users/login` | No | `email` or `username`, plus `password` |
| POST | `/users/refresh` | No | `refreshToken` |
| POST | `/users/logout` | Yes | — |
| GET | `/users/me` | Yes | — |

Login returns both tokens. Refresh rotates the refresh token; clients must replace the old one. Logout invalidates the stored refresh token.

### Files
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/files/upload` | Yes | Multipart upload; field name `file` |
| GET | `/files` | Yes | Paginated list; `page` and `limit` |
| GET | `/files/storage` | Yes | Quota, used, reserved and available bytes |
| GET | `/files/:fileId` | Yes | File metadata |
| GET | `/files/:fileId/download` | Yes | Download an owned file |
| PATCH | `/files/:fileId` | Yes | Rename with JSON `{ "originalName": "report-new.pdf" }` |
| DELETE | `/files/:fileId` | Yes | Delete file, free quota and revoke related links |

### Sharing
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/share` | Yes | Create with JSON `{ "fileId": "...", "accessType": "public" }` |
| GET | `/share` | Yes | List links created by current user |
| DELETE | `/share/:linkId` | Yes | Revoke a link |
| GET | `/share/:token` | Depends on link | Download a shared file |

Set `accessType` to `authenticated` to require any valid signed-in user. The token is returned only once; the database stores only its hash. Links expire after seven days. Downloads are unlimited; `downloadCount` is informational.

### Health
`GET /api/health`

## Response format
Success: `{ "statusCode", "data", "message", "success" }`. Errors: `{ "success": false, "message", "errors" }`.

## Operational notes
- Server-generated opaque identifiers are used for storage paths; supplied filenames are not filesystem paths.
- File metadata responses omit internal storage keys.
- The unique filename index applies only to active records, allowing a deleted/failed filename to be reused. If the database has the earlier unconditional `owner_1_nameKey_1` unique index, back up first and drop that old index on the `files` collection before deploying this partial-index model.
- Uploads are buffered in memory and limited by `MAX_FILE_SIZE_MB`. For large files, use streaming or direct-to-object-storage uploads.
- Configure HTTPS, strict CORS, rate limiting, malware scanning, monitoring and backups before public production use.
- Verify authenticated Cloudinary signed-download behavior with your account before production.
- Standalone MongoDB operations are not multi-document ACID transactions; reconciliation is recommended for production.
