const fs = require("fs");
const path = require("path");

console.log("🚀 Phase 7 Module Loading...");

function getLatestPhase6File() {
  const dir = path.join(__dirname, "../../outputs");

  if (!fs.existsSync(dir)) {
    throw new Error("❌ Outputs directory not found");
  }

  const files = fs.readdirSync(dir)
    .filter(f => f.startsWith("phase6_"))
    .sort()
    .reverse();

  if (!files.length) {
    throw new Error("❌ No Phase 6 output found");
  }

  return path.join(dir, files[0]);
}

function generatePrompt(data) {
  // Handle both array and object input shapes
  const issues = Array.isArray(data) ? data : (data.results || data.enhancedIssues || []);

  // Group issues by file
  const fileMap = {};
  for (const issue of issues) {
    const key = issue.file || "unknown";
    if (!fileMap[key]) fileMap[key] = [];
    fileMap[key].push(issue);
  }

  const affectedFiles = Object.entries(fileMap);
  const totalIssues = issues.length;

  if (affectedFiles.length === 0) {
    return `You are an elite senior security engineer reviewing a project that has passed automated security scanning.

----------------------------------

RESULT: NO VULNERABILITIES DETECTED
Total Issues: 0

----------------------------------

YOUR TASK:
Review the code and ensure the following security standards are maintained:

RULES TO FOLLOW:
- Never use string concatenation in SQL queries — always use parameterized queries
- Always escape or sanitize user input before rendering in HTML
- Every sensitive route (/admin, /dashboard, /profile, /settings) must have authentication middleware
- Never hardcode secrets, API keys or passwords — use process.env
- All login, register, OTP and password reset endpoints must have rate limiting
- Validate all user inputs for type, length and format before processing
- File uploads must validate extension, MIME type and file size
- CORS must never use wildcard origin with authenticated endpoints
- All state-changing endpoints (POST, PUT, DELETE) must be protected from CSRF
- Authentication functions must never return true unconditionally
- XML parsers must disable external entities and network access
- Never deserialize untrusted input with unsafe libraries
- Set X-Frame-Options or CSP frame-ancestors to prevent clickjacking
- Always set HttpOnly, Secure, and SameSite on cookies
- Apply rate limiting and payload limits to heavy endpoints
- Enforce HTTPS and HSTS; never use http:// in server-side requests
- Flag open redirects and unsafe DNS lookups when they enable phishing or spoofing

FINAL TASK:
Confirm the code follows all the above rules.
If any violation is found, fix it and return the corrected file.
If everything is clean, return: "Code is secure and follows all rules."`;
  }

  let prompt = "";

  prompt += `You are an elite senior security engineer.\n`;
  prompt += `Your task is to fix ALL security vulnerabilities in the project.\n\n`;

  prompt += `----------------------------------\n\n`;
  prompt += `SUMMARY:\n`;
  prompt += `Total Issues: ${totalIssues}\n\n`;
  prompt += `----------------------------------\n\n`;

  prompt += `RULES:\n`;
  prompt += `- Fix ALL vulnerabilities\n`;
  prompt += `- Do NOT break functionality\n`;
  prompt += `- Use best security practices\n`;
  prompt += `- Validate ALL inputs\n`;
  prompt += `- Prevent SQL Injection, XSS, IDOR, etc.\n`;
  prompt += `- Add authentication if missing\n`;
  prompt += `- ONLY return code\n\n`;

  prompt += `----------------------------------\n\n`;

  prompt += `OUTPUT FORMAT (STRICT):\n\n`;
  affectedFiles.forEach(([fileName, _]) => {
    prompt += `--- ${fileName} ---\n`;
    prompt += `<full fixed code>\n\n`;
  });

  // Include full file content for context
  affectedFiles.forEach(([fileName, fileIssues]) => {
    const fullCode = fileIssues[0]?.code || fileIssues[0]?.source || "";
    if (fullCode) {
      prompt += `FULL FILE CONTENT\n${fullCode}\n\n`;
    }
  });

  prompt += `\n----------------------------------\n\n`;
  prompt += `SECURITY ISSUES\n`;
  prompt += `----------------------------------\n\n`;

  affectedFiles.forEach(([fileName, fileIssues]) => {
    prompt += `FILE: ${fileName}\n\n`;

    fileIssues.forEach(issue => {
      const type = issue.type || "UNKNOWN";
      const severity = getAccurateSeverity(type, issue.severity);
      const description = getAccurateDescription(type, issue);
      const fixGuidance = getFixGuidance(type, issue);
      const vulnerableCode = issue.code || issue.source || "";

      prompt += `Issue:\n`;
      prompt += `Type: ${type}\n`;
      prompt += `Severity: ${severity}\n\n`;

      prompt += `Problem:\n${description}\n\n`;

      if (vulnerableCode) {
        prompt += `Technical Details:\n`;
        prompt += `- Source: ${vulnerableCode.slice(0, 300)}\n`;
        prompt += `- Line: ${issue.line || "unknown"}\n`;
        prompt += `- User Input: ${issue.userInput !== undefined ? issue.userInput : "Yes (from req.body/query/params)"}\n`;
        prompt += `- Sanitized: ${issue.sanitized ?? false}\n`;
        prompt += `- Parameterized: ${issue.parameterized ?? false}\n`;
        prompt += `- Sink: ${issue.sink || "N/A"}\n\n`;
      }

      prompt += `Fix Guidance:\n${fixGuidance}\n`;
      prompt += `\n----------------------------------\n\n`;
    });
  });

  prompt += `SUMMARY:\n`;
  prompt += `Total Issues: ${totalIssues}\n\n`;

  prompt += `FINAL TASK:\n`;
  prompt += `Return COMPLETE fixed code for ALL files using the specified format.\n`;
  prompt += `DO NOT include explanations.\n`;

  return prompt;
}

// Accurate severity per type — no more wrong MEDIUM on HIGH issues
function getAccurateSeverity(type, fallback) {
  const map = {
    SQLI:               "HIGH",
    XSS:                "HIGH",
    REACT_XSS:          "HIGH",
    DOM_XSS:            "HIGH",
    EVAL:               "HIGH",
    NO_AUTH:            "HIGH",
    IDOR:               "HIGH",
    PATH_TRAVERSAL:     "HIGH",
    FILE_UPLOAD:        "HIGH",
    HARDCODED_SECRET:   "HIGH",
    WEAK_AUTH:          "HIGH",
    SSRF:               "HIGH",
    CSRF:               "HIGH",
    CORS_MISCONFIG:     "HIGH",
    NO_RATE_LIMIT:      "HIGH",
    OPEN_REDIRECT:      "MEDIUM",
    URL_INJECTION:      "MEDIUM",
    MISSING_VALIDATION: "MEDIUM",
    XXE:                "HIGH",
    INSECURE_DESERIALIZATION: "HIGH",
    CLICKJACKING:       "MEDIUM",
    COOKIE_THEFT:       "HIGH",
    DOS:                "HIGH",
    MITM:               "HIGH",
  };
  return map[type] || fallback || "MEDIUM";
}

// Accurate problem description per issue type
function getAccurateDescription(type, issue) {
  const line = issue.line ? `line ${issue.line}` : "an unknown line";
  const source = (issue.code || issue.source || "").slice(0, 150);

  const map = {
    SQLI: `SQL Injection vulnerability detected:\n- Raw user input is directly used in database query\n- No parameterization found\n- High confidence risk`,
    XSS: `Cross-Site Scripting vulnerability detected:\n- Untrusted input flows into HTML rendering sink\n- No sanitization or escaping found\n- Elevated confidence risk`,
    REACT_XSS: `React XSS via dangerouslySetInnerHTML:\n- Unescaped user content rendered directly into DOM\n- Attacker can inject and execute arbitrary scripts`,
    NO_AUTH: `Missing authentication on sensitive route:\n- Route accessible without any login or session check\n- Any unauthenticated user can access this endpoint`,
    NO_RATE_LIMIT: `Missing rate limiting on sensitive endpoint:\n- No throttling on login/auth/OTP endpoint\n- Allows unlimited brute force attempts`,
    HARDCODED_SECRET: `Hardcoded secret or API key in source code:\n- Credential is visible to anyone with code or repo access\n- Should be moved to environment variables immediately`,
    WEAK_AUTH: `Authentication function always returns true:\n- Auth check is completely bypassed\n- Any request is treated as authenticated`,
    CORS_MISCONFIG: `Wildcard CORS origin configured:\n- Any domain can make credentialed requests to this API\n- Enables cross-origin data theft`,
    IDOR: `Insecure Direct Object Reference:\n- Object accessed by ID without ownership verification\n- Attacker can access other users' data by changing ID`,
    PATH_TRAVERSAL: `Path traversal vulnerability:\n- User input used in file path without sanitization\n- Attacker can read files outside intended directory`,
    FILE_UPLOAD: `Unsafe file upload handling:\n- No file type or size validation\n- Attacker can upload malicious executable files`,
    SSRF: `Server-Side Request Forgery:\n- User controls URL used in server-side HTTP request\n- Attacker can access internal services and cloud metadata`,
    CSRF: `Cross-Site Request Forgery:\n- State-changing endpoint lacks CSRF token protection\n- Attacker can forge requests on behalf of authenticated users`,
    EVAL: `Dangerous eval() with user input:\n- User-controlled string executed as code\n- Allows remote code execution`,
    OPEN_REDIRECT: `Open redirect vulnerability:\n- User controls redirect destination URL\n- Used for phishing and malware distribution`,
    MISSING_VALIDATION: `Missing input validation:\n- User input used without type, length or format checks\n- Can lead to downstream injection or logic bypass`,
    XXE: `XML External Entity injection detected:\n- XML parser may resolve external entities or fetch remote content\n- Attacker can read files or probe internal services`,
    INSECURE_DESERIALIZATION: `Unsafe deserialization detected:\n- Untrusted data is passed into unserialize/deserialize logic\n- May trigger code execution or prototype pollution`,
    CLICKJACKING: `Clickjacking protection missing:\n- No X-Frame-Options or frame-ancestors policy found\n- Attacker can embed the app in an iframe and steal clicks`,
    COOKIE_THEFT: `Cookie security flags missing:\n- Cookies are set without HttpOnly, Secure, or SameSite\n- Session data may be stolen or abused by injected scripts`,
    DOS: `Denial-of-Service risk detected:\n- Heavy or public endpoint lacks rate limiting or payload limits\n- Attackers can exhaust CPU, memory, or downstream resources`,
    MITM: `Man-in-the-middle risk detected:\n- Server-side requests use HTTP or app lacks HSTS protection\n- Traffic can be intercepted or modified in transit`,
  };

  return map[type] || `Security vulnerability detected at ${line}:\n- ${source}`;
}

// Specific fix guidance per type
function getFixGuidance(type, issue) {
  const map = {
    SQLI:               `- Use parameterized queries: db.query("SELECT * FROM users WHERE id = ?", [id])\n- Validate and parse input type before use\n- Never concatenate user input into SQL strings`,
    XSS:                `- Escape all user input before inserting into HTML\n- Use escapeHtml() or a templating engine that auto-escapes\n- Validate and limit input length`,
    REACT_XSS:          `- Avoid dangerouslySetInnerHTML\n- If needed, sanitize with DOMPurify first\n- Never pass raw user input into __html`,
    NO_AUTH:            `- Add requireAuth middleware before route handler\n- Check req.user or req.session.userId\n- Return 401 if not authenticated`,
    NO_RATE_LIMIT:      `- Add express-rate-limit middleware to this route\n- Set max 5-10 attempts per 15 minute window\n- Return 429 with retry-after header when exceeded`,
    HARDCODED_SECRET:   `- Move secret to .env file\n- Access via process.env.SECRET_NAME\n- Add .env to .gitignore immediately\n- Rotate the exposed secret`,
    WEAK_AUTH:          `- Fix auth function to actually verify session or token\n- return !!(req.session?.userId || req.user?.id)\n- Never hardcode return true in auth checks`,
    CORS_MISCONFIG:     `- Replace wildcard with specific allowed origins array\n- Set credentials: true only with explicit origins\n- Never use origin: "*" with authenticated endpoints`,
    IDOR:               `- After fetching resource, verify resource.userId === req.user.id\n- Return 403 if ownership check fails\n- Never trust client-provided IDs for access control`,
    PATH_TRAVERSAL:     `- Use path.basename() to strip directory components\n- Resolve full path and verify it starts with allowed base dir\n- Never pass raw user input to fs functions`,
    FILE_UPLOAD:        `- Validate file extension against allowlist\n- Check MIME type, not just extension\n- Limit file size\n- Store outside web root`,
    SSRF:               `- Validate URL against allowlist of trusted hosts\n- Block private IP ranges and metadata endpoints\n- Never make HTTP requests to user-controlled URLs`,
    CSRF:               `- Add csurf middleware for CSRF token validation\n- Include token in all state-changing forms\n- Verify token server-side on every POST/PUT/DELETE`,
    EVAL:               `- Remove eval() entirely\n- Use JSON.parse() for data, mathjs for expressions\n- Never execute user-provided strings as code`,
    OPEN_REDIRECT:      `- Validate redirect URL against allowlist of trusted domains\n- Use relative paths for internal redirects\n- Return 400 if URL not in allowlist`,
    MISSING_VALIDATION: `- Validate input type, length and format before use\n- Return 400 with clear error if validation fails\n- Use parseInt, trim, regex match as appropriate`,
    XXE:                `- Disable external entities and DTD processing in your XML parser\n- Use noent: false and nonet: true where supported\n- Reject untrusted XML when possible`,
    INSECURE_DESERIALIZATION: `- Never deserialize untrusted data with node-serialize or similar libraries\n- Prefer JSON.parse with schema validation\n- Avoid eval-based parsing entirely`,
    CLICKJACKING:       `- Add X-Frame-Options: DENY or SAMEORIGIN\n- Add Content-Security-Policy frame-ancestors 'none' or 'self'\n- Use helmet.frameguard if available`,
    COOKIE_THEFT:       `- Set httpOnly, secure, and sameSite flags on every session cookie\n- Configure express-session cookie settings centrally\n- Never expose session cookies to JavaScript`,
    DOS:                `- Add rate limiting to heavy and public endpoints\n- Add body size limits and pagination where needed\n- Cache expensive operations and reject abusive traffic`,
    MITM:               `- Enforce HTTPS and redirect HTTP to HTTPS in production\n- Set HSTS with helmet.hsts or the Strict-Transport-Security header\n- Never make server-side requests to http:// URLs`,
  };

  return map[type] || `- Validate input\n- Add authorization checks\n- Use secure patterns (parameterized queries, escaping, etc.)`;
}

function runPromptGenerator(inputFile) {
  console.log("🚀 Phase 7 Running...");

  if (!inputFile) {
    inputFile = getLatestPhase6File();
  }

  console.log("📂 Reading:", inputFile);

  if (!fs.existsSync(inputFile)) {
    console.error("❌ ERROR: Phase 6 output file not found:", inputFile);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(inputFile, "utf-8"));

  console.log("✅ Generating AI-ready prompt...");

  const prompt = generatePrompt(data);

  const outputFile = path.join(
    __dirname,
    `../../outputs/final_prompt_${Date.now()}.txt`
  );

  fs.writeFileSync(outputFile, prompt);

  console.log("✅ Phase 7 complete:", outputFile);
  console.log("📋 Prompt size:", `${(prompt.length / 1024).toFixed(2)} KB`);

  return outputFile;
}

module.exports = { runPromptGenerator };
