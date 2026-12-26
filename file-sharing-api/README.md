# SapphireIQ File Sharing API

A Node.js REST API for user authentication, file uploads, storage quota management, and secure file sharing. Files are stored in **SeaweedFS** through its S3-compatible API, while metadata and user information are stored in **MongoDB**.

## Features

- User registration and login with either email or username.
- Password hashing with bcrypt.
- JWT access tokens and rotating refresh tokens.
- SHA-256 hashing of refresh tokens before they are stored in MongoDB.
- Authenticated file upload, listing, metadata retrieval, rename, download, and deletion.
- Per-user storage quota with atomic reservation during uploads.
- Default storage quota of **5 GiB per user**.
- SeaweedFS object storage through the AWS SDK S3 client.
- Public and authenticated share links.
- Share links expire after **7 days**; download limits are unlimited.
- Share-link revocation and automatic revocation of links when their file is deleted.
- Swagger UI / OpenAPI documentation.
- Docker Compose environment with MongoDB replica-set initialization and SeaweedFS.
- Centralized API error handling and health-check endpoint.

## Technology stack

- Node.js (ES modules)
- Express 5
- MongoDB and Mongoose
- JSON Web Tokens (JWT)
- bcrypt
- Multer
- SeaweedFS (S3-compatible object storage)
- AWS SDK for JavaScript v3
- Swagger UI Express and swagger-jsdoc
- Docker Compose

## Project structure

```text
file-sharing-api/
├── scripts/
│   └── mongo-init.js
├── src/
│   ├── config/
│   │   ├── db.js
│   │   └── swagger.js
│   ├── controllers/
│   │   ├── file.controller.js
│   │   ├── share.controller.js
│   │   └── user.controller.js
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   └── error.middleware.js
│   ├── models/
│   │   ├── file.model.js
│   │   ├── shareLink.model.js
│   │   ├── storageUsage.model.js
│   │   └── user.model.js
│   ├── routes/
│   │   ├── file.routes.js
│   │   ├── share.routes.js
│   │   └── user.routes.js
│   ├── services/
│   │   └── storage.service.js
│   ├── utils/
│   ├── app.js
│   └── index.js
├── .dockerignore
├── .env.example
├── Dockerfile
├── docker-compose.yml
└── package.json
```

## Prerequisites

For the Docker-based setup:

- Docker Desktop (or Docker Engine) with the Docker Compose plugin.
- Git.

For running the Node.js application outside Docker:

- Node.js 24 or a compatible version.
- MongoDB configured as a replica set (the application uses MongoDB transactions during registration).
- A running SeaweedFS S3 endpoint.

## Getting started with Docker Compose

1. Clone the repository and move into the API directory:

   ```bash
   git clone https://github.com/maggomanansingh/SapphireIQ_backend_MananSinghMaggo.git
   cd SapphireIQ_backend_MananSinghMaggo/file-sharing-api
   ```

2. Create your local environment file:

   **Windows (PowerShell):**
   ```powershell
   Copy-Item .env.example .env
   ```

   **macOS / Linux / Git Bash:**
   ```bash
   cp .env.example .env
   ```

3. Open `.env` and replace the placeholder JWT secrets and S3 credentials with strong, unique values. Use separate random secrets for access and refresh tokens. Keep `.env` private; never commit or share it.

4. Validate the Compose configuration:

   ```bash
   docker compose config
   ```

5. Build the backend image:

   ```bash
   docker compose build
   ```

6. Start the services:

   ```bash
   docker compose up -d
   ```

7. Check service status and backend logs:

   ```bash
   docker compose ps
   docker compose logs -f backend
   ```

The Compose stack includes:

| Service | Purpose | Container port |
|---|---|---:|
| backend | Express API | 8000 |
| mongo | MongoDB replica-set node | 27017 |
| mongo-init | Initializes replica set `rs0` and waits for PRIMARY | — |
| seaweedfs | SeaweedFS mini server and S3 API | 8333 |

MongoDB and SeaweedFS data are persisted in named Docker volumes (`mongo_data` and `seaweedfs_data`). The backend waits for the MongoDB initialization service to complete and for SeaweedFS to start.

The API is available at:

- API base URL: http://localhost:8000
- Health check: http://localhost:8000/api/health
- Swagger UI: http://localhost:8000/api-docs

To stop the containers without deleting persistent data:

```bash
docker compose down
```

To also remove the named data volumes (this permanently deletes the persisted MongoDB and SeaweedFS data):

```bash
docker compose down -v
```

## Environment variables

The Docker Compose configuration reads these values from the local `.env` file.

| Variable | Example / default | Description |
|---|---|---|
| `PORT` | `8000` | Express server port |
| `NODE_ENV` | `development` | Node environment |
| `MAX_FILE_SIZE_MB` | `100` | Maximum size of one uploaded file in MiB |
| `MONGODB_URI` | `mongodb://mongo:27017/file_sharing_db?replicaSet=rs0` | MongoDB connection string for the Compose network |
| `ACCESS_TOKEN_SECRET` | Set in `.env` | Secret used to sign access JWTs |
| `ACCESS_TOKEN_EXPIRY` | `15m` | Access token lifetime |
| `REFRESH_TOKEN_SECRET` | Set in `.env` | Separate secret used to sign refresh JWTs |
| `REFRESH_TOKEN_EXPIRY` | `7d` | Refresh token lifetime |
| `S3_ENDPOINT` | `seaweedfs` | SeaweedFS hostname inside the Compose network |
| `S3_PORT` | `8333` | SeaweedFS S3 API port |
| `S3_USE_SSL` | `false` | Whether to use HTTPS for the S3 endpoint |
| `S3_BUCKET` | `sapphireiq-files` | Bucket used for file objects |
| `S3_ACCESS_KEY` | Set in `.env` | S3 access key |
| `S3_SECRET_KEY` | Set in `.env` | S3 secret key |
| `APP_BASE_URL` | `http://localhost:8000` | Base URL used when generating share links |
| `CORS_ORIGIN` | `http://localhost:3000` | Comma-separated list of allowed browser origins |

The `.env.example` file contains placeholders only. The actual credentials must be configured locally.

## Running without Docker

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure the environment variables listed above in a local `.env` file. When running Node.js directly on your machine, set `MONGODB_URI` and `S3_ENDPOINT` to host-accessible addresses rather than Docker-only service names. For example, MongoDB may use `mongodb://127.0.0.1:27017/file_sharing_db?replicaSet=rs0` and SeaweedFS may use `127.0.0.1` as its endpoint host.

3. Ensure MongoDB is running as a replica set named `rs0` and SeaweedFS is reachable with the configured bucket and credentials.

4. Start in development mode:

   ```bash
   npm run dev
   ```

   Or start normally:

   ```bash
   npm start
   ```

Run the syntax checks with:

```bash
npm run check
```

## API reference

All API routes are prefixed with `/api`. Protected endpoints require an access token in the HTTP Authorization header:

```http
Authorization: Bearer <accessToken>
```

### Health

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/api/health` | No | Check whether the API is running |

### Authentication

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register a user and initialize their storage quota |
| POST | `/api/auth/login` | No | Login using email or username |
| POST | `/api/auth/refresh` | No | Rotate refresh token and issue a new access token |
| POST | `/api/auth/logout` | Yes | Invalidate the current refresh token |
| GET | `/api/auth/me` | Yes | Get the authenticated user's profile |

**Register request**

```json
{
  "fullname": "Jane Doe",
  "username": "janedoe",
  "email": "jane@example.com",
  "password": "StrongPass123"
}
```

**Login request**

```json
{
  "identifier": "janedoe",
  "password": "StrongPass123"
}
```

The login response includes the user object, an access token, and a refresh token. Store tokens securely. When refreshing, replace the old refresh token with the newly returned one; refresh tokens are rotated and previously used tokens are rejected.

**Refresh request**

```json
{
  "refreshToken": "<refreshToken>"
}
```

### Files

All file endpoints require authentication.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/files/upload` | Upload one file |
| GET | `/api/files` | List the user's active files |
| GET | `/api/files/storage` | Get storage quota and usage |
| GET | `/api/files/:fileId` | Get file metadata |
| GET | `/api/files/:fileId/download` | Download an owned file |
| PATCH | `/api/files/:fileId` | Rename a file |
| DELETE | `/api/files/:fileId` | Delete a file |

**Upload**

Send a `multipart/form-data` request to `/api/files/upload` with the file in a field named `file`.

**List files**

Optional query parameters:

- `page`: page number (default `1`).
- `limit`: number of records per page (default `20`, maximum `100`).

**Rename request**

```json
{
  "originalName": "updated-report.pdf"
}
```

**Storage usage**

The storage endpoint reports the user's storage limit, used storage, reserved storage, and available storage. The initial quota is 5 GiB (5 × 1024³ bytes).

A user cannot have two active files with the same normalized filename. Once a file is deleted, its filename can be reused.

### Share links

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| POST | `/api/share` | Yes | Create a share link for an owned file |
| GET | `/api/share` | Yes | List share links created by the user |
| DELETE | `/api/share/:linkId` | Yes | Revoke a share link |
| GET | `/api/share/:token` | Depends on link type | Access and download a shared file |

**Create share link request**

```json
{
  "fileId": "<fileId>",
  "accessType": "public"
}
```

Supported access types:

- `public`: anyone with the link can access the file.
- `authenticated`: the requester must provide a valid access token.

Share links expire after seven days. Download limits are unlimited. The generated token is shown in the URL only when the link is created; the database stores its hash, so save the returned URL. A file deletion revokes its associated share links.

## Storage and data behavior

- File contents are stored in SeaweedFS; MongoDB stores file metadata and the object storage reference.
- Object keys are generated by the server and are not derived from user-supplied filenames.
- File uploads are buffered in memory by Multer and limited by `MAX_FILE_SIZE_MB`.
- Storage is reserved before an upload and converted to used storage after the object and metadata are saved.
- File deletion removes the stored object, updates storage usage in a MongoDB transaction, and revokes associated share links.
- MongoDB is configured as a single-node replica set in Docker Compose to support transaction operations.

## API response format

Successful responses use the project's `ApiResponse` structure and include a status code, data, message, and success indicator. Errors are handled centrally and return an error response with a message and, where available, error details.

## Important security and deployment notes

- Generate strong, unique values for both JWT secrets and for the S3 credentials.
- Never commit `.env`, credentials, access tokens, or refresh tokens.
- Use HTTPS and appropriately restricted CORS origins when deploying outside local development.
- Add rate limiting, request monitoring, backups, and malware scanning before exposing the service publicly.
- Uploads are held in application memory; account for memory usage when setting the maximum upload size and when deploying multiple concurrent uploads.
- The Docker Compose file publishes service ports for local development. Review exposed ports and network access before production deployment.

## License

No license has been specified for this repository yet.
