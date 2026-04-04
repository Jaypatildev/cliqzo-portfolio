const fixMap = {
  SQLI: `Use parameterized queries instead of string concatenation:
db.query("SELECT * FROM users WHERE id = ?", [id]);`,
 
  XSS: `Escape all user input before rendering in HTML:
function escapeHtml(s) { return String(s).replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
res.send("<p>" + escapeHtml(userInput) + "</p>");`,
 
  REACT_XSS: `Avoid dangerouslySetInnerHTML. If needed, sanitize first:
import DOMPurify from "dompurify";
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }} />`,
 
  NO_AUTH: `Add authentication middleware to sensitive routes:
function requireAuth(req, res, next) {
  if (!req.user || !req.session?.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}
app.get("/admin", requireAuth, (req, res) => { ... });`,
 
  IDOR: `Always verify the requesting user owns the resource:
app.get("/profile/:id", requireAuth, async (req, res) => {
  const profile = await db.findById(req.params.id);
  if (!profile || profile.userId !== req.user.id) {
    return res.status(403).json({ error: "Access denied" });
  }
  res.json(profile);
});`,
 
  EVAL: `Never use eval() with user input. Use a safe parser instead:
// Instead of: eval(req.body.code)
// Use: a math library or predefined logic
const { evaluate } = require("mathjs");
const result = evaluate(sanitizedExpression);`,
 
  PATH_TRAVERSAL: `Sanitize file paths and restrict to a safe directory:
const safePath = path.join(__dirname, "uploads", path.basename(req.query.file));
if (!safePath.startsWith(path.join(__dirname, "uploads"))) {
  return res.status(400).json({ error: "Invalid path" });
}
fs.readFileSync(safePath);`,
 
  FILE_UPLOAD: `Validate file type, size, and name before processing:
const ALLOWED_EXT = new Set([".jpg", ".png", ".pdf"]);
const ext = path.extname(file.name).toLowerCase();
if (!ALLOWED_EXT.has(ext)) return res.status(400).json({ error: "Type not allowed" });
if (file.size > 5 * 1024 * 1024) return res.status(400).json({ error: "File too large" });`,
 
  OPEN_REDIRECT: `Validate redirect URLs against an allowlist:
const ALLOWED_HOSTS = ["yourdomain.com", "app.yourdomain.com"];
const url = new URL(req.query.url);
if (!ALLOWED_HOSTS.includes(url.hostname)) {
  return res.status(400).json({ error: "Redirect not allowed" });
}
res.redirect(req.query.url);`,
 
  CORS_MISCONFIG: `Restrict CORS to trusted origins only:
const cors = require("cors");
app.use(cors({
  origin: ["https://yourdomain.com", "https://app.yourdomain.com"],
  methods: ["GET", "POST"],
  credentials: true
}));`,
 
  NO_RATE_LIMIT: `Add rate limiting to sensitive routes:
const rateLimit = require("express-rate-limit");
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // max 10 attempts
  message: "Too many attempts, please try again later"
});
app.post("/login", loginLimiter, (req, res) => { ... });`,
 
  HARDCODED_SECRET: `Never hardcode secrets. Use environment variables:
// WRONG:
const API_KEY = "sk-abc123secret";
 
// RIGHT:
const API_KEY = process.env.API_KEY;
if (!API_KEY) throw new Error("API_KEY environment variable is required");`,
 
  WEAK_AUTH: `Fix authentication logic to properly verify credentials:
// WRONG:
function isAuthenticated(req) { return true; }
 
// RIGHT:
function isAuthenticated(req) {
  return !!(req.session?.userId || req.user?.id);
}`,
 
  SSRF: `Validate and restrict URLs before making server-side requests:
const BLOCKED_HOSTS = ["169.254.169.254", "localhost", "127.0.0.1"];
const url = new URL(req.query.url);
if (BLOCKED_HOSTS.includes(url.hostname)) {
  return res.status(400).json({ error: "Request not allowed" });
}`,
 
  MISSING_VALIDATION: `Validate all user input before processing:
const id = parseInt(req.query.id, 10);
if (!id || isNaN(id) || id <= 0) {
  return res.status(400).json({ error: "Invalid ID" });
}
// Now safe to use id`
};
 
module.exports = function defaultFix(issue) {
  const fixText = fixMap[issue.type] || "Apply secure coding practices:\n- Validate all user input\n- Use parameterized queries\n- Escape output\n- Add authentication checks";
 
  return {
    type: issue.type || "UNKNOWN",
    title: `Security Fix: ${issue.type || "Unknown Issue"}`,
    severity: issue.severity || "MEDIUM",
    description: issue.message || "Security vulnerability detected",
    fix: fixText,
    references: ["https://owasp.org/www-project-top-ten/"]
  };
};
