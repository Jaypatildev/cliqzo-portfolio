require("dotenv").config();
const express = require("express");
const { runPipeline } = require("./runner");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const session = require("express-session");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const cookieParser = require("cookie-parser");
const scanRateLimiter = require("./scanRateLimiter");

const app = express();

// ============================================
// DATABASE CONNECTION
// ============================================
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error("MongoDB error:", err.message));

// ============================================
// USER MODEL
// ============================================
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  googleId: String,
  avatar: String,
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model("User", userSchema);

// ============================================
// REVIEW MODEL
// ============================================
const reviewSchema = new mongoose.Schema({
  name: String,
  text: String,
  stars: { type: Number, min: 1, max: 5 },
  createdAt: { type: Date, default: Date.now }
});
const Review = mongoose.model("Review", reviewSchema);

// ============================================
// MIDDLEWARE
// ============================================
app.use(express.json({ limit: "50mb" }));
app.use(cookieParser());
app.use(session({
  secret: process.env.SESSION_SECRET || "cliqzo_secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
}));
app.use(passport.initialize());
app.use(passport.session());
app.use(express.static("public", { etag: false, lastModified: false }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  next();
});

// ============================================
// PASSPORT - GOOGLE OAUTH
// ============================================
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.NODE_ENV === "production"
    ? "https://cliqzo.in/auth/google/callback"
    : "http://localhost:3000/auth/google/callback"
}, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({ googleId: profile.id });
    if (!user) {
      user = await User.findOne({ email: profile.emails[0].value });
      if (user) {
        user.googleId = profile.id;
        user.avatar = profile.photos[0]?.value;
        await user.save();
      } else {
        user = await User.create({
          name: profile.displayName,
          email: profile.emails[0].value,
          googleId: profile.id,
          avatar: profile.photos[0]?.value
        });
      }
    }
    return done(null, user);
  } catch (err) {
    return done(err, null);
  }
}));

passport.serializeUser((user, done) => done(null, user._id));
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// ============================================
// RATE LIMITERS
// ============================================
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: { error: "Too many attempts. Please try again in 15 minutes." }
});

const scanLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: { error: "Scan limit reached. Please try again in an hour." }
});

const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  message: { error: "Review limit reached. Please try again in an hour." }
});

// ============================================
// AUTH MIDDLEWARE
// ============================================
function requireAuth(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect("/auth.html");
}

function requireAuthApi(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.status(401).json({ error: "Authentication required" });
}

// ============================================
// GOOGLE OAUTH ROUTES
// ============================================
app.get("/auth/google", passport.authenticate("google", {
  scope: ["profile", "email"]
}));

app.get("/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/auth.html" }),
  (req, res) => {
    res.redirect("/scanner.html");
  }
);

// ============================================
// EMAIL AUTH ROUTES
// ============================================
app.post("/auth/signup", authLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed });

    req.login(user, (err) => {
      if (err) return res.status(500).json({ error: "Login failed after signup" });
      res.json({ success: true, user: { name: user.name, email: user.email } });
    });

  } catch (err) {
    console.error("Signup error:", err.message);
    res.status(500).json({ error: "Signup failed" });
  }
});

app.post("/auth/login", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !user.password) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    req.login(user, (err) => {
      if (err) return res.status(500).json({ error: "Login failed" });
      res.json({ success: true, user: { name: user.name, email: user.email } });
    });

  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Login failed" });
  }
});

app.post("/auth/logout", (req, res) => {
  req.logout(() => {
    res.json({ success: true });
  });
});

// ============================================
// USER INFO ROUTE
// ============================================
app.get("/api/me", requireAuthApi, (req, res) => {
  res.json({
    name: req.user.name,
    email: req.user.email,
    avatar: req.user.avatar
  });
});

// ============================================
// REVIEW ROUTES
// ============================================
app.post("/api/review", reviewLimiter, async (req, res) => {
  try {
    const { name, text, stars } = req.body;

    if (!name || !text || !stars) {
      return res.status(400).json({ error: "Name, review text and stars are required" });
    }

    if (stars < 1 || stars > 5) {
      return res.status(400).json({ error: "Stars must be between 1 and 5" });
    }

    if (text.length > 500) {
      return res.status(400).json({ error: "Review must be under 500 characters" });
    }

    const review = await Review.create({ name, text, stars });
    res.json({ success: true, review });

  } catch (err) {
    console.error("Review error:", err.message);
    res.status(500).json({ error: "Failed to save review" });
  }
});

app.get("/api/reviews", async (req, res) => {
  try {
    const reviews = await Review.find()
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ reviews });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch reviews" });
  }
});

// ============================================
// SCAN ROUTE
// ============================================
function generateBasicFix(issue) {
  switch (issue.type) {
    case "SQLI":
      return "Use parameterized queries:\n db.query('SELECT * FROM users WHERE id = ?', [id]);";
    case "XSS":
    case "REACT_XSS":
    case "DOM_XSS":
      return "Escape user input before rendering:\n res.send(escape(userInput));";
    case "MISSING_VALIDATION":
      return "Validate input using Joi/Zod:\n const schema = Joi.string().required();";
    case "NO_AUTH":
      return "Add authentication middleware:\n app.use(authMiddleware);";
    case "IDOR":
      return "Check ownership:\n if (req.user.id !== resource.ownerId) return 403;";
    case "EVAL":
      return "Avoid eval(). Use safe parser or predefined logic.";
    case "PATH_TRAVERSAL":
      return "Sanitize file paths using path.normalize() and restrict directories.";
    case "OPEN_REDIRECT":
    case "URL_INJECTION":
      return "Allow only trusted redirect targets with an allowlist.";
    case "NO_RATE_LIMIT":
      return "Apply rate limiting on sensitive routes like login.";
    case "CORS_MISCONFIG":
      return "Restrict CORS origins to trusted domains and required methods.";
    case "HARDCODED_SECRET":
      return "Use environment variables instead of hardcoded secrets.";
    case "WEAK_AUTH":
      return "Fix authentication logic to properly verify credentials.";
    case "XXE":
      return "Disable external entities and network access in XML parsers.";
    case "INSECURE_DESERIALIZATION":
      return "Avoid unsafe deserialize or unserialize calls on untrusted input.";
    case "CLICKJACKING":
      return "Set X-Frame-Options and CSP frame-ancestors headers.";
    case "COOKIE_THEFT":
      return "Set cookies with HttpOnly, Secure, and SameSite flags.";
    case "DOS":
      return "Add rate limiting and body size limits to heavy or public endpoints.";
    case "MITM":
      return "Use HTTPS only and add HSTS to prevent traffic interception.";
    default:
      return "Apply secure coding practices and validate input.";
  }
}

app.post("/scan", scanRateLimiter, async (req, res) => {
  let tempDir = null;

  try {
    let projectPath;

    if (req.body.files && req.body.files.length > 0) {
      const sessionId = crypto.randomBytes(4).toString("hex");
      tempDir = path.join(__dirname, "temp_uploads", sessionId);
      fs.mkdirSync(tempDir, { recursive: true });

      for (const file of req.body.files) {
        const filePath = path.join(tempDir, file.name);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, file.content, "utf-8");
      }

      projectPath = tempDir;
      console.log(`Saved ${req.body.files.length} files to ${tempDir}`);

    } else if (req.body.projectPath) {
      projectPath = req.body.projectPath;
    } else {
      return res.status(400).json({ error: "No files or project path provided" });
    }

    const result = await Promise.race([
      runPipeline(projectPath),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Scan timed out after 60 seconds")), 60000)
      )
    ]);

    const issues = Array.isArray(result.issues) ? result.issues : [];

    let promptContent = "";
    try {
      const promptPath = result.artifacts && result.artifacts.finalPrompt
        ? result.artifacts.finalPrompt
        : path.join(__dirname, "outputs", result.projectId || "", "final_prompt.txt");

      if (fs.existsSync(promptPath)) {
        promptContent = fs.readFileSync(promptPath, "utf-8");
      }
    } catch (e) {
      console.error("Prompt read error:", e.message);
    }

    res.json({
      ...result,
      issues: issues.map(issue => ({
        ...issue,
        fix: issue.fix && issue.fix.trim() ? issue.fix : generateBasicFix(issue)
      })),
      prompt: promptContent
    });

  } catch (err) {
    console.error("Scan error:", err.message);
    res.status(500).json({ error: err.message });

  } finally {
    if (tempDir && fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log(`Deleted temp folder: ${tempDir}`);
      } catch (e) {
        console.error("Cleanup error:", e.message);
      }
    }
  }
});

// ============================================
// START SERVER
// ============================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
