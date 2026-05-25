const fs = require("fs");
const path = require("path");

function getFixGuidance(type) {
  const map = {
    SQLI:               `- Use parameterized queries: db.query("SELECT * FROM users WHERE id = ?", [id])\n- Validate and parse input type before use\n- Never concatenate user input into SQL strings`,
    XSS:                `- Escape all user input before inserting into HTML\n- Use escapeHtml() or a templating engine that auto-escapes\n- Validate and limit input length`,
    NO_AUTH:            `- Add requireAuth middleware before route handler\n- Check req.user or req.session.userId\n- Return 401 if not authenticated`,
    NO_RATE_LIMIT:      `- Add express-rate-limit middleware to this route\n- Set max 5-10 attempts per 15 minute window\n- Return 429 when exceeded`,
    HARDCODED_SECRET:   `- Move secret to .env file\n- Access via process.env.SECRET_NAME\n- Add .env to .gitignore immediately\n- Rotate the exposed secret`,
    WEAK_AUTH:          `- Fix auth function to actually verify session or token\n- return !!(req.session?.userId || req.user?.id)\n- Never hardcode return true in auth checks`,
    CORS_MISCONFIG:     `- Replace wildcard with specific allowed origins array\n- Never use origin: "*" with authenticated endpoints`,
    IDOR:               `- Verify resource.userId === req.user.id after fetching\n- Return 403 if ownership check fails\n- Never trust client-provided IDs for access control`,
    PATH_TRAVERSAL:     `- Use path.basename() to strip directory components\n- Verify resolved path starts with allowed base dir\n- Never pass raw user input to fs functions`,
    FILE_UPLOAD:        `- Validate file extension against allowlist\n- Check MIME type and file size\n- Store outside web root`,
    SSRF:               `- Validate URL against allowlist of trusted hosts\n- Block private IP ranges and metadata endpoints`,
    CSRF:               `- Add csurf middleware for CSRF token validation\n- Verify token on every POST/PUT/DELETE`,
    EVAL:               `- Remove eval() entirely\n- Use JSON.parse() for data, mathjs for expressions`,
    OPEN_REDIRECT:      `- Validate redirect URL against allowlist\n- Use relative paths for internal redirects`,
    MISSING_VALIDATION: `- Validate input type, length and format before use\n- Return 400 with clear error if validation fails`,
  };
  return map[type] || `- Validate input\n- Add authorization checks\n- Use secure patterns`;
}

function generatePrompt(data) {
  const directIssues = Array.isArray(data.allIssues)
    ? data.allIssues
    : Array.isArray(data.enhancedIssues)
      ? data.enhancedIssues
      : [];

  const files = Array.isArray(data.files) ? data.files : [];
  const filesForPrompt = files.length > 0 ? files : [];
  const issueTotalFromFiles = files.reduce((sum, file) => sum + (file.issues || []).length, 0);
  const totalIssues = directIssues.length > 0
    ? directIssues.length
    : (data.summary && typeof data.summary.totalIssues === "number" ? data.summary.totalIssues : issueTotalFromFiles);
  const issues = directIssues;

  let prompt = "";

  if (issues.length === 0) {
    prompt = `
You are an elite senior security engineer.

No vulnerabilities were detected in the project.

Your task:
- Review the code for best practices
- Improve code quality, structure, and readability
- Ensure security best practices are followed
- Suggest improvements if any

IMPORTANT:
- Do NOT break existing functionality
- Do NOT over-engineer
- Keep code clean and production-ready

OUTPUT:
Return full improved code only.
DO NOT include explanations.
`;
  } else {
    prompt = `
You are an elite senior security engineer.
Your task is to fix ALL security vulnerabilities in the project.

----------------------------------

SUMMARY:
Total Issues: ${issues.length}

----------------------------------

RULES:
- Fix ALL vulnerabilities
- Do NOT break functionality
- Use best security practices
- Validate ALL inputs
- Prevent SQL Injection, XSS, IDOR, etc.
- Add authentication if missing
- ONLY return code

----------------------------------
`;
  }

  prompt += `
OUTPUT FORMAT (STRICT):
`;

  // Output format section
  filesForPrompt.forEach(file => {
    prompt += `\n--- ${file.file} ---\n<full fixed code>\n`;
    prompt += "\nFULL FILE CONTENT\n";
    prompt += (file.content || "") + "\n";
  });

  if (issues.length > 0) {
    prompt += `
----------------------------------

SECURITY ISSUES
----------------------------------
`;

    // Issues section
    const seen = new Set();

    filesForPrompt.forEach(file => {
      const fileIssues = (file.issues || []).filter(issue => {
        if (issue.isFalsePositive) return false;
        return (typeof issue.confidence === "number" ? issue.confidence : 0.5) >= 0.5;
      });
      if (fileIssues.length === 0) return;

      prompt += `\nFILE: ${file.file}\n`;

      fileIssues.forEach(issue => {
        const key = `${file.file}-${issue.type}-${issue.line}`;
        if (seen.has(key)) return;
        seen.add(key);

        const severityMap = {
          SQLI: "HIGH", XSS: "HIGH", REACT_XSS: "HIGH", NO_AUTH: "HIGH",
          NO_RATE_LIMIT: "HIGH", HARDCODED_SECRET: "HIGH", WEAK_AUTH: "HIGH",
          SSRF: "HIGH", CSRF: "HIGH", CORS_MISCONFIG: "HIGH", IDOR: "HIGH",
          PATH_TRAVERSAL: "HIGH", FILE_UPLOAD: "HIGH", EVAL: "HIGH",
          OPEN_REDIRECT: "MEDIUM", MISSING_VALIDATION: "MEDIUM"
        };
        const severity = severityMap[issue.type] || issue.severity || "MEDIUM";

        let problemText = "";

        if (issue.type === "IDOR") {
          problemText = `IDOR vulnerability detected:
- User-controlled resource identifier is used for data access
- Authorization checks are missing or insufficient
- Elevated confidence risk`;
        } else if (issue.type === "DATA_ACCESS_VULNERABILITY") {
          problemText = `Data access vulnerability detected:
- Correlated IDOR and SQL injection behaviors share the same access path
- User-controlled identifiers reach query execution without robust ownership enforcement
- Elevated confidence risk`;
        } else if (issue.type === "SQLI" || issue.type.includes("SQL")) {
          problemText = `SQL Injection vulnerability detected:
- Raw user input is directly used in database query
- No parameterization found
- High confidence risk`;
        } else if (issue.type === "XSS" || issue.type.includes("XSS")) {
          problemText = `Cross-Site Scripting vulnerability detected:
- Untrusted input flows into HTML rendering sink
- No sanitization or escaping found
- Elevated confidence risk`;
        } else if (issue.type === "CSRF") {
          problemText = `CSRF vulnerability detected:
- State-changing endpoint appears exposed
- No anti-CSRF token protection found
- Elevated confidence risk`;
        } else if (issue.type === "NO_AUTH") {
          problemText = `Missing authentication on sensitive route:\n- Route accessible without any login or session check\n- Any unauthenticated user can access this endpoint`;
        } else if (issue.type === "NO_RATE_LIMIT") {
          problemText = `Missing rate limiting on sensitive endpoint:\n- No throttling on login/auth/OTP endpoint\n- Allows unlimited brute force attempts`;
        } else if (issue.type === "HARDCODED_SECRET") {
          problemText = `Hardcoded secret or API key in source code:\n- Credential visible to anyone with repo access\n- Must be moved to environment variables immediately`;
        } else if (issue.type === "WEAK_AUTH") {
          problemText = `Authentication function always returns true:\n- Auth check completely bypassed\n- Any request treated as authenticated`;
        } else if (issue.type === "CORS_MISCONFIG") {
          problemText = `Wildcard CORS origin configured:\n- Any domain can make credentialed requests\n- Enables cross-origin data theft`;
        } else if (issue.type === "PATH_TRAVERSAL") {
          problemText = `Path traversal vulnerability:\n- User input used in file path without sanitization\n- Attacker can read files outside intended directory`;
        } else if (issue.type === "SSRF") {
          problemText = `Server-Side Request Forgery:\n- User controls URL in server-side HTTP request\n- Attacker can access internal services and cloud metadata`;
        } else {
          problemText = "Security vulnerability due to unsafe handling of user input.";
        }

        prompt += `
Issue:
Type: ${issue.type}
Severity: ${severity}

Problem:
${problemText}

Technical Details:
- Source: ${issue.source || "Unknown"}
- Line: ${issue.line || "N/A"}
- User Input: ${issue.userInput !== undefined ? issue.userInput : issue.context?.userInput !== undefined ? issue.context.userInput : "Yes (from req.body/query/params)"}
- Sanitized: ${issue.sanitized !== undefined ? issue.sanitized : issue.context?.sanitized !== undefined ? issue.context.sanitized : false}
- Parameterized: ${issue.parameterized !== undefined ? issue.parameterized : issue.context?.parameterized !== undefined ? issue.context.parameterized : false}
- Sink: ${(issue.dangerousSink ?? issue.context?.dangerousSink) || "N/A"}

Fix Guidance:
${getFixGuidance(issue.type)}

----------------------------------
`;
      });
    });
  }

  prompt += `
SUMMARY:
Total Issues: ${totalIssues}

FINAL TASK:
Return COMPLETE fixed code for ALL files using the specified format.
DO NOT include explanations.
`;

  return prompt;
}

async function run({ phase8Path, outputPath: customOutputPath }) {
  console.log("Phase 9 - Prompt Generator Running...");

  if (!fs.existsSync(phase8Path)) {
    throw new Error("Phase 8 output not found");
  }

  const raw = fs.readFileSync(phase8Path, "utf-8");
  const data = JSON.parse(raw);

  const prompt = generatePrompt(data);

  const outputPath = customOutputPath || `./outputs/${data.projectId}_final_prompt.txt`;

  fs.writeFileSync(outputPath, prompt + "\n");

  console.log("Prompt generated at:", outputPath);

  return {
    outputPath,
    prompt
  };
}

module.exports = { run };
