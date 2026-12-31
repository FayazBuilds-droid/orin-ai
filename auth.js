const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.join(__dirname, "data");
const CHATS_DIR = path.join(DATA_DIR, "chats");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const SECRET_FILE = path.join(DATA_DIR, ".session_secret");
const COOKIE_NAME = "orin_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 90; // 90 days (rolling refresh!)

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CHATS_DIR)) fs.mkdirSync(CHATS_DIR, { recursive: true });
}

function atomicWriteJson(filePath, data) {
  ensureDirs();
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function getSessionSecret() {
  const fromEnv = (process.env.SESSION_SECRET || "").trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  ensureDirs();
  if (fs.existsSync(SECRET_FILE)) {
    const saved = fs.readFileSync(SECRET_FILE, "utf8").trim();
    if (saved.length >= 32) return saved;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, generated, { encoding: "utf8", mode: 0o600 });
  return generated;
}

const SESSION_SECRET = getSessionSecret();

// ---------- Cookies & Sessions ----------
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function signToken(payloadObj) {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data || !data.uid || !data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}

function isHttpsRequest(req) {
  return req.secure || req.headers["x-forwarded-proto"] === "https";
}

function setSessionCookie(req, res, userOrId) {
  const userObj =
    typeof userOrId === "object" && userOrId
      ? userOrId
      : loadUsers().find((u) => u.id === userOrId);
  const payload = {
    uid: userObj ? userObj.id : String(userOrId),
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  if (userObj) {
    payload.name = String(userObj.name || "").slice(0, 80);
    payload.email = String(userObj.email || "").slice(0, 120);
    payload.picture = typeof userObj.picture === "string" ? userObj.picture.slice(0, 300) : "";
    payload.provider = String(userObj.provider || "email");
  }
  const token = signToken(payload);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttpsRequest(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(req, res) {
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isHttpsRequest(req)) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

// ---------- Password Hashing ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, keyHex] = stored.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

// ---------- Users Store ----------
function loadUsers() {
  const list = readJson(USERS_FILE, []);
  return Array.isArray(list) ? list : [];
}

function saveUsers(users) {
  atomicWriteJson(USERS_FILE, users);
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    picture: u.picture || "",
    provider: u.provider || "email",
    createdAt: u.createdAt,
  };
}

function safeId(prefix) {
  return `${prefix}_${crypto.randomBytes(10).toString("hex")}`;
}

function getUserFromRequest(req, res) {
  const cookies = parseCookies(req.headers.cookie || "");
  const session = verifyToken(cookies[COOKIE_NAME]);
  if (!session) return null;

  const users = loadUsers();
  let user = users.find((u) => u.id === session.uid);

  // If server restarted/redeployed on ephemeral hosting (e.g. Render free tier),
  // rehydrate the verified user from the HMAC-signed session cookie so they stay logged in!
  if (!user && session.email) {
    user = {
      id: String(session.uid),
      name: String(session.name || session.email.split("@")[0]).slice(0, 80),
      email: String(session.email).toLowerCase(),
      picture: typeof session.picture === "string" ? session.picture : "",
      provider: String(session.provider || "google"),
      createdAt: session.iat || Date.now(),
      lastLoginAt: Date.now(),
    };
    users.push(user);
    saveUsers(users);
  }

  // Rolling refresh: extend cookie automatically when older than 1 day
  if (user && res && !res.headersSent) {
    const ageMs = Date.now() - (session.iat || 0);
    if (ageMs > 1000 * 60 * 60 * 24) {
      setSessionCookie(req, res, user);
    }
  }

  return user || null;
}

function requireAuth(req, res, next) {
  const user = getUserFromRequest(req, res);
  if (!user) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  req.user = user;
  next();
}

function createEmailUser({ name, email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanName = String(name || "").trim();
  const pwd = String(password || "");

  if (!cleanName || cleanName.length < 2) {
    throw new Error("Please enter your name (at least 2 characters).");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (pwd.length < 6) {
    throw new Error("Password must be at least 6 characters long.");
  }

  const users = loadUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error("An account with this email already exists. Please sign in instead.");
  }

  const now = Date.now();
  const user = {
    id: safeId("usr"),
    name: cleanName.slice(0, 80),
    email: cleanEmail,
    picture: "",
    provider: "email",
    passwordHash: hashPassword(pwd),
    createdAt: now,
    lastLoginAt: now,
  };
  users.push(user);
  saveUsers(users);
  return user;
}

function loginEmailUser({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const pwd = String(password || "");

  if (!cleanEmail || !pwd) {
    throw new Error("Please enter your email and password.");
  }

  const users = loadUsers();
  const user = users.find((u) => u.email === cleanEmail);
  if (!user) {
    throw new Error("Invalid email or password.");
  }
  if (!user.passwordHash) {
    throw new Error("This account uses Google Sign-In. Please click Continue with Google.");
  }
  if (!verifyPassword(pwd, user.passwordHash)) {
    throw new Error("Invalid email or password.");
  }

  user.lastLoginAt = Date.now();
  saveUsers(users);
  return user;
}

// ---------- Google Sign-In Verification ----------
async function verifyGoogleCredential(idToken, expectedClientId) {
  if (!expectedClientId) {
    throw new Error(
      "Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in .env and restart the server."
    );
  }
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Google sign-in token.");
  }

  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  const info = await res.json().catch(() => ({}));
  if (!res.ok || info.error) {
    throw new Error(info.error_description || "Google token verification failed.");
  }
  if (info.aud !== expectedClientId) {
    throw new Error("Google sign-in token audience mismatch. Check GOOGLE_CLIENT_ID in .env.");
  }
  const validIss =
    info.iss === "https://accounts.google.com" || info.iss === "accounts.google.com";
  if (!validIss) {
    throw new Error("Invalid Google token issuer.");
  }
  if (String(info.email_verified) !== "true") {
    throw new Error("Your Google email address is not verified.");
  }
  if (Number(info.exp) * 1000 <= Date.now()) {
    throw new Error("Google sign-in token expired. Please try again.");
  }

  return {
    googleSub: String(info.sub),
    email: String(info.email).trim().toLowerCase(),
    name: String(info.name || info.given_name || info.email.split("@")[0]).slice(0, 80),
    picture: typeof info.picture === "string" ? info.picture : "",
  };
}

function upsertGoogleUser({ googleSub, email, name, picture }) {
  const users = loadUsers();
  let user = users.find((u) => u.googleSub === googleSub || u.email === email);
  const now = Date.now();
  if (user) {
    user.googleSub = googleSub;
    user.name = name || user.name;
    user.picture = picture || user.picture;
    user.provider = user.passwordHash ? "both" : "google";
    user.lastLoginAt = now;
  } else {
    user = {
      id: safeId("usr"),
      googleSub,
      name,
      email,
      picture,
      provider: "google",
      createdAt: now,
      lastLoginAt: now,
    };
    users.push(user);
  }
  saveUsers(users);
  return user;
}

// ---------- Per-user Chat Storage ----------
function userChatsPath(userId) {
  if (!/^[a-zA-Z0-9_-]+$/.test(String(userId || ""))) {
    throw new Error("Invalid user ID");
  }
  return path.join(CHATS_DIR, `${userId}.json`);
}

function getUserChats(userId) {
  const data = readJson(userChatsPath(userId), []);
  return Array.isArray(data) ? data : [];
}

function saveUserChats(userId, chats) {
  if (!Array.isArray(chats)) throw new Error("Chats must be an array.");
  // Cap total stored chats to 200 per user to keep files healthy
  const trimmed = chats.slice(0, 200);
  atomicWriteJson(userChatsPath(userId), trimmed);
  return trimmed;
}

module.exports = {
  getUserFromRequest,
  requireAuth,
  publicUser,
  setSessionCookie,
  clearSessionCookie,
  createEmailUser,
  loginEmailUser,
  verifyGoogleCredential,
  upsertGoogleUser,
  getUserChats,
  saveUserChats,
};
