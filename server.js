require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const multer = require("multer");
const cookieSession = require("cookie-session");
const rateLimit = require("express-rate-limit");
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const dataDir = process.env.DATA_DIR || (isProduction ? "/var/data" : path.join(__dirname, "data"));
const uploadDir = process.env.UPLOAD_DIR || path.join(__dirname, "public", "uploads");
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });

if (!process.env.SESSION_SECRET || !process.env.ADMIN_PASSWORD) {
  console.error("Set SESSION_SECRET and ADMIN_PASSWORD in your .env file before starting.");
  process.exit(1);
}

const db = new Database(path.join(dataDir, "zyrex-op.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    real_name TEXT NOT NULL,
    game_name TEXT NOT NULL,
    game_uid TEXT NOT NULL,
    game TEXT NOT NULL,
    email TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

app.disable("x-powered-by");
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "https://fonts.googleapis.com", "'unsafe-inline'"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:"],
      mediaSrc: ["'self'"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: isProduction ? [] : null
    }
  }
}));
app.use(express.json({ limit: "30kb" }));
app.use(cookieSession({
  name: "zyrex_admin",
  keys: [process.env.SESSION_SECRET],
  httpOnly: true,
  sameSite: "strict",
  secure: isProduction,
  maxAge: 8 * 60 * 60 * 1000
}));

const registrationLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false });
const uploadLimitMb = Math.max(10, Number(process.env.MAX_VIDEO_MB || 500));

function cleanText(value, max) {
  return typeof value === "string" ? value.trim().replace(/[<>]/g, "").slice(0, max) : "";
}
function isAdmin(req, res, next) {
  if (req.session && req.session.admin === true) return next();
  return res.status(401).json({ error: "Admin login required." });
}
function safeEqual(a, b) {
  const aa = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: uploadLimitMb * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Set(["video/mp4", "video/webm", "video/quicktime", "video/ogg"]);
    if (!allowed.has(file.mimetype)) return cb(new Error("Upload an MP4, WebM, MOV or OGG video."));
    cb(null, true);
  }
});

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "ZYREX OP" }));

app.post("/api/register", registrationLimiter, (req, res) => {
  const realName = cleanText(req.body.realName, 80);
  const gameName = cleanText(req.body.gameName, 40);
  const gameUid = cleanText(req.body.gameUid, 60);
  const game = cleanText(req.body.game, 20);
  const email = cleanText(req.body.email, 120).toLowerCase();
  const allowedGames = ["PUBG", "Free Fire", "ScarFall"];

  if (!realName || !gameName || !gameUid || !email || !allowedGames.includes(game)) {
    return res.status(400).json({ error: "Please complete every field and select a valid game." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  const result = db.prepare(`
    INSERT INTO registrations (real_name, game_name, game_uid, game, email)
    VALUES (?, ?, ?, ?, ?)
  `).run(realName, gameName, gameUid, game, email);
  res.status(201).json({ message: "Registration received! Welcome to the ZYREX OP community.", registrationId: result.lastInsertRowid });
});

app.get("/api/videos", (_req, res) => {
  const videos = db.prepare("SELECT id, title, description, filename, created_at FROM videos ORDER BY id DESC").all();
  res.json(videos.map(v => ({ ...v, url: `/uploads/${encodeURIComponent(v.filename)}` })));
});

app.post("/api/admin/login", loginLimiter, (req, res) => {
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!safeEqual(password, process.env.ADMIN_PASSWORD)) {
    return res.status(401).json({ error: "Incorrect admin password." });
  }
  req.session.admin = true;
  res.json({ message: "Logged in." });
});
app.post("/api/admin/logout", isAdmin, (req, res) => {
  req.session = null;
  res.json({ message: "Logged out." });
});
app.get("/api/admin/me", (req, res) => res.json({ authenticated: !!(req.session && req.session.admin) }));

app.get("/api/admin/registrations", isAdmin, (_req, res) => {
  const rows = db.prepare("SELECT id, real_name, game_name, game_uid, game, email, created_at FROM registrations ORDER BY id DESC").all();
  res.json(rows);
});
app.delete("/api/admin/registrations/:id", isAdmin, (req, res) => {
  const result = db.prepare("DELETE FROM registrations WHERE id = ?").run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Registration not found." });
  res.json({ message: "Registration deleted." });
});

app.post("/api/admin/videos", isAdmin, (req, res) => {
  upload.single("video")(req, res, err => {
    if (err) return res.status(400).json({ error: err.code === "LIMIT_FILE_SIZE" ? `Video exceeds ${uploadLimitMb} MB.` : err.message });
    if (!req.file) return res.status(400).json({ error: "Choose a video file." });
    const title = cleanText(req.body.title, 100);
    const description = cleanText(req.body.description, 500);
    if (!title) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: "Video title is required." });
    }
    const result = db.prepare("INSERT INTO videos (title, description, filename, original_name) VALUES (?, ?, ?, ?)")
      .run(title, description, req.file.filename, path.basename(req.file.originalname));
    res.status(201).json({ message: "Video uploaded.", id: result.lastInsertRowid });
  });
});
app.delete("/api/admin/videos/:id", isAdmin, (req, res) => {
  const video = db.prepare("SELECT filename FROM videos WHERE id = ?").get(Number(req.params.id));
  if (!video) return res.status(404).json({ error: "Video not found." });
  db.prepare("DELETE FROM videos WHERE id = ?").run(Number(req.params.id));
  fs.unlink(path.join(uploadDir, path.basename(video.filename)), () => {});
  res.json({ message: "Video deleted." });
});

app.use("/uploads", express.static(uploadDir, { fallthrough: false, maxAge: isProduction ? "1h" : 0 }));
app.use(express.static(path.join(__dirname, "public")));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

app.listen(PORT, () => console.log(`ZYREX OP website running at http://localhost:${PORT}`));
