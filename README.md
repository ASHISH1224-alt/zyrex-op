# ZYREX OP — Full-stack gaming website

A deployable Node.js/Express website with:
- Public player registration (real name, in-game name, UID, game, email)
- SQLite database for registrations and video metadata
- Public video gallery
- Password-protected admin dashboard
- Admin video upload and deletion
- Responsive ZYREX OP branding using the supplied logo and banner

## 1. Requirements
- Node.js 20 or newer
- npm

## 2. Run on your computer
1. Extract this ZIP.
2. Open a terminal in the extracted `zyrex_op_fullstack` folder.
3. Run `npm install`.
4. Copy `.env.example` to a new file named `.env`.
5. Edit `.env`: set a long random `SESSION_SECRET` and a strong private `ADMIN_PASSWORD`.
6. Run `npm start`.
7. Open `http://localhost:3000`.

Do not share `.env` or commit it to GitHub.

## 3. Admin dashboard
Open `http://localhost:3000/admin.html` and log in using `ADMIN_PASSWORD` from `.env`.
From the dashboard you can:
- Upload MP4, WebM, MOV or OGG videos (limit configured by `MAX_VIDEO_MB`)
- Add a title and description
- View player registrations
- Delete a registration or video

The public site never displays player email addresses or UIDs.

## 4. Deploy online with persistent storage
This project includes `render.yaml` for Render. It uses a persistent disk mounted at `/var/data` so the SQLite database and uploaded videos survive service restarts/redeploys.

1. Create a private GitHub repository and upload the project files (do not upload `.env`, `node_modules`, or database files).
2. In Render, create a new Blueprint and connect that repository.
3. Review the service settings. The included configuration uses a persistent disk; a paid service/disk may be required by the hosting provider.
4. Set the `ADMIN_PASSWORD` environment variable in the Render dashboard to a strong unique password.
5. Deploy. Open the generated `https://...onrender.com` URL.
6. Visit `/admin.html` to upload videos.

If you deploy somewhere other than Render, make sure it supports a persistent writable disk and configure `DATA_DIR` and `UPLOAD_DIR` accordingly. Ephemeral server storage can erase registrations and uploaded videos.

## 5. Important before going public
- Replace the sample contact details if needed.
- Add a privacy policy and explain how registration data is used, who can access it, and how players can request deletion.
- Collect only details you need. Do not publish player emails or UIDs.
- Only upload videos you own or have permission to publish.
- Use HTTPS and a strong admin password.
- Back up the persistent database and video uploads.
- This starter does not include email verification, password reset, or automated email notifications.

## 6. API routes
- `POST /api/register` — create player registration
- `GET /api/videos` — public video list
- `POST /api/admin/login` — admin login
- `POST /api/admin/videos` — protected video upload
- `GET /api/admin/registrations` — protected registration list
