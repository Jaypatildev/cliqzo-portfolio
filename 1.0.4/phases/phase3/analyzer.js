const fs = require("fs");
const path = require("path");
const parser = require("@babel/parser");
 
console.log("Phase 3 Module Loading...");
 
const SINK_TYPES = {
  SQLI: "SQLI",
  XSS: "XSS",
  REACT_XSS: "REACT_XSS",
  DOM_XSS: "DOM_XSS",
  URL_INJECTION: "URL_INJECTION",
  EVAL: "EVAL",
  FILE_UPLOAD: "FILE_UPLOAD",
  PATH_TRAVERSAL: "PATH_TRAVERSAL",
  NO_AUTH: "NO_AUTH"
};
 
const SOURCES = [
  "req.body",
  "req.query",
  "req.params",
  "req.headers",
  "req.cookies",
  "req.files"
];
 
const RESPONSE_SINKS = new Set(["send", "json", "end"]);
const DB_SINKS = new Set(["query", "execute", "run", "find", "findOne", "findByPk"]);
const FILE_WRITE_SINKS = new Set(["writeFile", "writeFileSync", "mv"]);
const FILE_READ_SINKS = new Set(["readFile", "readFileSync"]);
 
// Broader validation detection patterns
const VALIDATION_PATTERNS = /validate|joi|zod|yup|express-validator|isValid|sanitize|escape|trim|parseInt|parseFloat|Number\(|parseInt\(|isNaN|isFinite|typeof\s+\w+\s*===|\.test\(|\.match\(|\.includes\(|schema|allowlist|whitelist|ALLOWED_|isSafe|parsePositiveInt|checkInput/i;
 
// Patterns that indicate a variable is being validated/sanitized
const INLINE_VALIDATION_PATTERNS = /if\s*\(.*(!payload|!req\.|=== null|=== undefined|typeof|isNaN|isFinite|\.test\(|\.match\(|length\s*[<>]|size\s*[<>]|ALLOWED_|isSafe|parseInt|parseFloat|Number\()\s*\)/i;
 
// Patterns for parameterized queries
const PARAMETERIZED_PATTERNS = /\?\s*,|\$\d+|db\.(query|execute)\s*\(\s*['"`][^'"]*\?/i;
 
// Patterns that indicate auth checks
const AUTH_CHECK_PATTERNS = /isAuthenticated|req\.user|authorize|authMiddleware|checkAuth|requireAdmin|verifyToken|passport|jwt\.verify|session\.user|Bearer/i;
 
// Patterns for rate limiting
const RATE_LIMIT_PATTERNS = /rateLimit|limiter|throttle|slowDown|express-rate-limit/i;
 
// Patterns for CORS misconfiguration
const CORS_WILDCARD_PATTERNS = /Access-Control-Allow-Origin['":\s,]*\*|cors\(\)|origin:\s*['"`]\*['"`]/i;
 
// Patterns for hardcoded secrets
const HARDCODED_SECRET_PATTERNS = /(?:password|secret|api_?key|token|auth|credential)\s*[:=]\s*['"`][a-zA-Z0-9!@#$%^&*()_+\-=]{6,}['"`]/i;
 
// Patterns for weak auth
const WEAK_AUTH_PATTERNS = /return\s+true\s*;?\s*\/\/.*auth|isAuth.*=.*function.*return\s+true|always\s+returns?\s+true/i;
const XXE_PATTERNS = /libxmljs\.parseXml|xml2js|DOMParser|parseXML|XMLParser|sax\.createParser/i;
const XXE_SAFE_PATTERNS = /noent\s*:\s*false|nonet\s*:\s*true|processEntities\s*:\s*false/i;
const DESERIALIZATION_PATTERNS = /require\(['"](node-serialize|serialize-javascript|phpjs)['"]\)|\.unserialize\(|\.deserialize\(|JSON\.parse\(.+eval/i;
const CLICKJACKING_SAFE_PATTERNS = /X-Frame-Options|frame-ancestors|frameguard/i;
const INSECURE_COOKIE_PATTERNS = /res\.cookie\s*\(/i;
const SECURE_COOKIE_PATTERNS = /httpOnly\s*:\s*true.*secure\s*:\s*true|secure\s*:\s*true.*httpOnly\s*:\s*true/i;
const HEAVY_ENDPOINT_PATTERNS = /app\.(get|post|put|patch|delete)\s*\(\s*['"`][^'"`]*\/(scan|export|upload|process|generate|report|convert|render|search|analyze|crawl|sync|build)/i;
const HTTP_INSECURE_PATTERNS = /fetch\s*\(\s*['"`]http:\/\/|axios\.(get|post|put|delete|request)\s*\(\s*['"`]http:\/\/|http\.request\s*\(|http\.get\s*\(|http\.post\s*\(/i;
const HSTS_SAFE_PATTERNS = /helmet\.hsts|Strict-Transport-Security|app\.use\(helmet\(/i;
 
function baseSeverity(type) {
  const map = {
    SQLI: "HIGH",
    XSS: "MEDIUM",
    REACT_XSS: "HIGH",
    DOM_XSS: "HIGH",
    URL_INJECTION: "MEDIUM",
    EVAL: "HIGH",
    FILE_UPLOAD: "HIGH",
    PATH_TRAVERSAL: "HIGH",
    NO_AUTH: "HIGH",
    IDOR: "HIGH",
    MISSING_VALIDATION: "MEDIUM",
    OPEN_REDIRECT: "MEDIUM",
    CORS_MISCONFIG: "HIGH",
    NO_RATE_LIMIT: "MEDIUM",
    HARDCODED_SECRET: "HIGH",
    WEAK_AUTH: "HIGH",
    SSRF: "HIGH",
    CSRF: "HIGH",
    XXE: "HIGH",
    INSECURE_DESERIALIZATION: "HIGH",
    CLICKJACKING: "MEDIUM",
    COOKIE_THEFT: "HIGH",
    DOS: "HIGH",
    MITM: "HIGH"
  };
  return map[type] || "LOW";
}
 
function walk(node, visitors, parent = null) {
  if (!node || typeof node !== "object") return;
 
  const fn = visitors[node.type];
  if (typeof fn === "function") {
    fn({ node, parent });
  }
 
  Object.keys(node).forEach(key => {
    const value = node[key];
    if (Array.isArray(value)) {
      value.forEach(child => walk(child, visitors, node));
    } else if (value && typeof value === "object" && value.type) {
      walk(value, visitors, node);
    }
  });
}
 
function parseFileContent(content) {
  return parser.parse(content, {
    sourceType: "module",
    plugins: ["jsx"]
  });
}
 
function memberPath(node) {
  if (!node) return "";
  if (node.type === "Identifier") return node.name;
  if (node.type === "MemberExpression") {
    const obj = memberPath(node.object);
    const prop = node.property && node.property.type === "Identifier"
      ? node.property.name
      : "";
    return obj && prop ? `${obj}.${prop}` : "";
  }
  return "";
}
 
function isReqMemberExpression(expr) {
  if (!expr || expr.type !== "MemberExpression") return false;
  const full = memberPath(expr);
  return SOURCES.some(source => full.startsWith(source));
}
 
function isTaintedExpression(expr, variableMap) {
  if (!expr) return false;
 
  if (expr.type === "Identifier") {
    return variableMap[expr.name] === "USER_INPUT";
  }
 
  if (expr.type === "MemberExpression") {
    if (isReqMemberExpression(expr)) return true;
    if (expr.object && expr.object.type === "Identifier") {
      return variableMap[expr.object.name] === "USER_INPUT";
    }
    return false;
  }
 
  if (expr.type === "BinaryExpression" || expr.type === "LogicalExpression") {
    return (
      isTaintedExpression(expr.left, variableMap) ||
      isTaintedExpression(expr.right, variableMap)
    );
  }
 
  if (expr.type === "CallExpression") {
    return (expr.arguments || []).some(arg => isTaintedExpression(arg, variableMap));
  }
 
  if (expr.type === "TemplateLiteral") {
    return (expr.expressions || []).some(arg => isTaintedExpression(arg, variableMap));
  }
 
  if (expr.type === "ObjectExpression") {
    return (expr.properties || []).some(prop => {
      if (prop.type !== "ObjectProperty") return false;
      return isTaintedExpression(prop.value, variableMap);
    });
  }
 
  if (expr.type === "ArrayExpression") {
    return (expr.elements || []).some(el => isTaintedExpression(el, variableMap));
  }
 
  if (expr.type === "ConditionalExpression") {
    return (
      isTaintedExpression(expr.consequent, variableMap) ||
      isTaintedExpression(expr.alternate, variableMap)
    );
  }
 
  if (expr.type === "JSXExpressionContainer") {
    return isTaintedExpression(expr.expression, variableMap);
  }
 
  return false;
}
 
// Check if a variable is validated within a nearby code window (next 15 lines)
function isValidatedNearby(content, line, varName) {
  const lines = content.split("\n");
  const start = Math.max(0, line - 1);
  const end = Math.min(lines.length, line + 15);
  const window = lines.slice(start, end).join("\n");
 
  // Check for explicit validation of this variable
  const varValidation = new RegExp(
    `(if\\s*\\(!?\\s*${varName}|typeof\\s+${varName}|${varName}\\s*===|${varName}\\.test|${varName}\\.match|${varName}\\.length|isNaN\\(${varName}|isFinite\\(${varName}|Number\\(${varName}|parseInt\\(${varName}|parseFloat\\(${varName}|isSafe.*${varName}|ALLOWED.*${varName}|${varName}.*ALLOWED)`,
    "i"
  );
 
  if (varValidation.test(window)) return true;
 
  // Check for general validation patterns in the window
  if (INLINE_VALIDATION_PATTERNS.test(window)) return true;
 
  return false;
}
 
// Check if file has strong validation patterns overall
function fileHasStrongValidation(content) {
  return VALIDATION_PATTERNS.test(content);
}
 
// Check if the specific line is inside a validated block
function isInsideValidatedBlock(content, line) {
  const lines = content.split("\n");
  const start = Math.max(0, line - 3);
  const end = Math.min(lines.length, line + 20);
  const window = lines.slice(start, end).join("\n");
  return INLINE_VALIDATION_PATTERNS.test(window) || PARAMETERIZED_PATTERNS.test(window);
}
 
function analyzeFile(file, globalMap) {
  const issues = [];
  const variableMap = {};
  const content = file.content || "";
 
  // File-level checks
  const hasFileValidation = fileHasStrongValidation(content);
  const hasParameterized = PARAMETERIZED_PATTERNS.test(content);
  const hasRateLimit = RATE_LIMIT_PATTERNS.test(content);
 
  function pushIssue(issue) {
    const normalized = {
      type: issue.type || "UNKNOWN",
      severity: issue.severity || baseSeverity(issue.type),
      file: issue.file || file.path || "",
      line: issue.line || 0,
      code: issue.code || issue.source || "",
      message: issue.message || issue.reason || `Potential ${issue.type || "security"} issue`,
      fix: issue.fix || "",
      confidence: typeof issue.confidence === "number" ? issue.confidence : 0.5,
      source: issue.source || issue.code || "",
      sink: issue.sink || "",
      sanitized: typeof issue.sanitized === "boolean" ? issue.sanitized : false,
      parameterized: typeof issue.parameterized === "boolean" ? issue.parameterized : false
    };
 
    // Skip low confidence issues
    if (normalized.confidence < 0.4) return;
 
    const key = `${normalized.type}-${normalized.file}-${normalized.line}-${normalized.code}`;
    if (issues.some(existing => `${existing.type}-${existing.file}-${existing.line}-${existing.code}` === key)) {
      return;
    }
    issues.push(normalized);
  }
 
  if (!file || typeof content !== "string") {
    return { issues, variableMap };
  }
 
  // --- File-level pattern checks (not AST) ---
 
  // Check for hardcoded secrets
  if (HARDCODED_SECRET_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (HARDCODED_SECRET_PATTERNS.test(line)) {
        // Skip if it's using environment variables
        if (/process\.env|process\["env"\]/.test(line)) return;
        // Skip response objects - token in res.json() is not a secret
        if (/res\.(json|send|end)\s*\(/.test(line)) return;
        // Skip comment lines
        if (/^\s*(\/\/|\/\*|\*)/.test(line)) return;
        // Skip switch/case labels
        if (/^\s*case\s+['"`A-Z_]+['"`]/.test(line)) return;
        pushIssue({
          type: "HARDCODED_SECRET",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "Hardcoded secret or credential detected in source code",
          sink: "source_code",
          sanitized: false,
          parameterized: false,
          confidence: 0.9
        });
      }
    });
  }
 
  // Check for CORS misconfiguration
  if (CORS_WILDCARD_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (CORS_WILDCARD_PATTERNS.test(line)) {
        pushIssue({
          type: "CORS_MISCONFIG",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "Wildcard CORS origin detected — allows any domain to access this API",
          sink: "cors_header",
          sanitized: false,
          parameterized: false,
          confidence: 0.95
        });
      }
    });
  }

  // Check for CSRF — state-changing routes without any CSRF protection
  const hasCsrf = /csurf|csrfToken|csrf|_csrf|x-csrf/i.test(content);
  if (!hasCsrf && /app\.(post|put|delete|patch)\s*\(/.test(content)) {
    const csrfLines = content.split("\n");
    const csrfExemptRoutes = /(login|logout|register|signup|signin|callback|oauth|verify|forgot|reset)/i;
    csrfLines.forEach((line, idx) => {
      const routeMatch = line.match(/app\.(post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/);
      if (routeMatch) {
        const routePath = routeMatch[2];
        if (!csrfExemptRoutes.test(routePath)) {
          pushIssue({
            type: "CSRF",
            line: idx + 1,
            file: file.path,
            code: line.trim(),
            source: line.trim(),
            message: `State-changing route "${routePath}" has no CSRF token protection`,
            sink: "route_handler",
            sanitized: false,
            parameterized: false,
            confidence: 0.8
          });
        }
      }
    });
  }
 
  // Check for weak auth (function always returns true)
  if (/function\s+\w*[Aa]uth\w*|isAuthenticated|checkAuth/.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (/return\s+true\s*;/.test(line)) {
        const context = lines.slice(Math.max(0, idx - 5), idx + 1).join("\n");
        if (/function|isAuthenticated|checkAuth/.test(context)) {
          pushIssue({
            type: "WEAK_AUTH",
            line: idx + 1,
            file: file.path,
            code: line.trim(),
            source: line.trim(),
            message: "Authentication function always returns true — auth is bypassed",
            sink: "auth_function",
            sanitized: false,
            parameterized: false,
            confidence: 0.95
          });
        }
      }
    });
  }

  // --- XXE Detection ---
  if (XXE_PATTERNS.test(content) && !XXE_SAFE_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (XXE_PATTERNS.test(line)) {
        pushIssue({
          type: "XXE",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "XML parser used without disabling external entities — XXE injection possible",
          sink: "xml_parser",
          sanitized: false,
          parameterized: false,
          confidence: 0.88
        });
      }
    });
  }

  // --- Insecure Deserialization Detection ---
  if (DESERIALIZATION_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (DESERIALIZATION_PATTERNS.test(line)) {
        pushIssue({
          type: "INSECURE_DESERIALIZATION",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "Unsafe deserialization library or call detected — remote code execution risk",
          sink: "deserialize",
          sanitized: false,
          parameterized: false,
          confidence: 0.85
        });
      }
    });
  }

  // --- File Upload without validation ---
  const FILE_MV_PATTERN = /\.mv\s*\(|req\.files/i;
  const FILE_VALIDATION_PATTERN = /mimetype|allowedTypes|allowedExt|fileFilter|\.size|maxSize|\.name\.split|path\.extname/i;
  if (FILE_MV_PATTERN.test(content) && !FILE_VALIDATION_PATTERN.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (FILE_MV_PATTERN.test(line)) {
        pushIssue({
          type: "FILE_UPLOAD",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "File moved or saved without type/size validation — malicious upload risk",
          sink: "file_mv",
          sanitized: false,
          parameterized: false,
          confidence: 0.9
        });
      }
    });
  }

  // --- Clickjacking Detection --- only fire on main app or entry files
  const isMainAppFile = /app\.listen\s*\(|createServer\s*\(|module\.exports\s*=\s*app/.test(content) ||
    (file.path && /(server|app|index)\.(js|ts)$/.test(file.path));
  if (isMainAppFile && !CLICKJACKING_SAFE_PATTERNS.test(content)) {
    pushIssue({
      type: "CLICKJACKING",
      line: 1,
      file: file.path,
      code: "Missing X-Frame-Options or CSP frame-ancestors header",
      source: "missing_header",
      message: "No clickjacking protection header found in Express app setup",
      sink: "http_header",
      sanitized: false,
      parameterized: false,
      confidence: 0.8
    });
  }

  // --- Cookie Theft Detection ---
  if (INSECURE_COOKIE_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (INSECURE_COOKIE_PATTERNS.test(line)) {
        const context = lines.slice(Math.max(0, idx - 1), Math.min(lines.length, idx + 5)).join("\n");
        if (!SECURE_COOKIE_PATTERNS.test(context)) {
          pushIssue({
            type: "COOKIE_THEFT",
            line: idx + 1,
            file: file.path,
            code: line.trim(),
            source: line.trim(),
            message: "Cookie set without HttpOnly and Secure flags — vulnerable to cookie theft",
            sink: "cookie",
            sanitized: false,
            parameterized: false,
            confidence: 0.87
          });
        }
      }
    });
  }

  // --- DoS Detection ---
  if (HEAVY_ENDPOINT_PATTERNS.test(content) && !hasRateLimit) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (HEAVY_ENDPOINT_PATTERNS.test(line)) {
        pushIssue({
          type: "DOS",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "Heavy public endpoint lacks rate limiting — denial-of-service risk",
          sink: "route_handler",
          sanitized: false,
          parameterized: false,
          confidence: 0.8
        });
      }
    });
  }

  // --- MitM Detection ---
  if (HTTP_INSECURE_PATTERNS.test(content) && !HSTS_SAFE_PATTERNS.test(content)) {
    const lines = content.split("\n");
    lines.forEach((line, idx) => {
      if (HTTP_INSECURE_PATTERNS.test(line)) {
        pushIssue({
          type: "MITM",
          line: idx + 1,
          file: file.path,
          code: line.trim(),
          source: line.trim(),
          message: "Insecure HTTP used in server-side request — traffic can be intercepted",
          sink: "http_request",
          sanitized: false,
          parameterized: false,
          confidence: 0.82
        });
      }
    });
  }
 
  // AST-based checks
  let ast;
  try {
    ast = parseFileContent(content);
  } catch {
    return { issues, variableMap };
  }
 
  walk(ast, {
    FunctionDeclaration(p) {
      const { node } = p;
      if (!node.id || !node.id.name) return;
      const taintMap = globalMap.paramFlow[node.id.name] || {};
      (node.params || []).forEach(param => {
        if (param.type === "Identifier" && taintMap[param.name] === "USER_INPUT") {
          variableMap[param.name] = "USER_INPUT";
        }
      });
    },
 
    VariableDeclarator(p) {
      const { node } = p;
      if (!node.id || node.id.type !== "Identifier") return;
 
      const name = node.id.name;
      const init = node.init;
      if (!init) return;
 
      if (init.type === "MemberExpression") {
        const full = memberPath(init);
        if (SOURCES.some(source => full.startsWith(source))) {
          variableMap[name] = "USER_INPUT";
 
          const line = node.loc?.start?.line || 0;
 
          // Only flag MISSING_VALIDATION if:
          // 1. File does NOT have strong validation patterns AND
          // 2. Variable is NOT validated nearby
          const validatedNearby = isValidatedNearby(content, line, name);
          const insideValidatedBlock = isInsideValidatedBlock(content, line);
 
          if (!hasFileValidation && !validatedNearby && !insideValidatedBlock) {
            pushIssue({
              type: "MISSING_VALIDATION",
              line,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: "User input consumed without validation checks",
              sink: "input_handling",
              sanitized: false,
              parameterized: false,
              confidence: 0.7
            });
          }
        }
      }
 
      if (init.type === "Identifier" && variableMap[init.name]) {
        variableMap[name] = variableMap[init.name];
      }
    },
 
    AssignmentExpression(p) {
      const { node } = p;
      if (
        node.left &&
        node.left.type === "MemberExpression" &&
        node.left.object &&
        node.left.object.type === "Identifier" &&
        node.left.object.name === "exports" &&
        node.left.property &&
        node.left.property.type === "Identifier" &&
        (node.right.type === "ArrowFunctionExpression" || node.right.type === "FunctionExpression")
      ) {
        const fnName = node.left.property.name;
        const taintMap = globalMap.paramFlow[fnName] || {};
        const params = node.right.params || [];
        params.forEach(param => {
          if (param.type === "Identifier" && taintMap[param.name] === "USER_INPUT") {
            variableMap[param.name] = "USER_INPUT";
          }
        });
      }
    },
 
    CallExpression(p) {
      const { node } = p;
      const callee = node.callee;
      if (!callee) return;
 
      // SQL Injection detection
      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        DB_SINKS.has(callee.property.name)
      ) {
        const firstArg = node.arguments && node.arguments[0];
        if (firstArg) {
          const isConcat = firstArg.type === "BinaryExpression" &&
            isTaintedExpression(firstArg, variableMap);
          const isTemplate = firstArg.type === "TemplateLiteral" &&
            isTaintedExpression(firstArg, variableMap);
 
          if (isConcat || isTemplate) {
            if (!hasParameterized) {
              pushIssue({
                type: SINK_TYPES.SQLI,
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: content.slice(node.start, node.end),
                source: content.slice(node.start, node.end),
                message: "User input used in SQL query without parameterization — SQL injection risk",
                sink: callee.property.name,
                sanitized: false,
                parameterized: false,
                confidence: 0.95
              });
            }
          }
        }
      }
 
      // XSS detection — res.send() with tainted input
      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        RESPONSE_SINKS.has(callee.property.name)
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          // Only flag XSS if it's concatenated into HTML, not just JSON
          const isHtmlConcat =
            arg.type === "BinaryExpression" ||
            arg.type === "TemplateLiteral";
 
          if (isHtmlConcat) {
            // Check if the input is escaped
            const argCode = content.slice(arg.start, arg.end);
            const isEscaped = /escape\(|escapeHtml\(|sanitize\(|encodeURI/.test(argCode);
 
            if (!isEscaped) {
              pushIssue({
                type: SINK_TYPES.XSS,
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: content.slice(node.start, node.end),
                source: content.slice(node.start, node.end),
                message: "Unescaped user input reflected in HTTP response — XSS risk",
                sink: callee.property.name,
                sanitized: false,
                parameterized: false,
                confidence: 0.9
              });
            }
          }
        }
      }
 
      // EVAL detection
      if (callee.type === "Identifier" && callee.name === "eval") {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          pushIssue({
            type: SINK_TYPES.EVAL,
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: content.slice(node.start, node.end),
            source: content.slice(node.start, node.end),
            message: "Tainted input passed to eval() — remote code execution risk",
            sink: "eval",
            sanitized: false,
            parameterized: false,
            confidence: 0.98
          });
        }
      }
 
      // File read/write with tainted input
      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        (FILE_WRITE_SINKS.has(callee.property.name) || FILE_READ_SINKS.has(callee.property.name))
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          // Check if path is sanitized
          const argCode = content.slice(arg.start, arg.end);
          const isSanitized = /path\.normalize|path\.join|\.replace\(|sanitize/.test(argCode);
 
          if (!isSanitized) {
            pushIssue({
              type: FILE_WRITE_SINKS.has(callee.property.name)
                ? SINK_TYPES.FILE_UPLOAD
                : SINK_TYPES.PATH_TRAVERSAL,
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: FILE_WRITE_SINKS.has(callee.property.name)
                ? "Tainted data used in file write — path traversal risk"
                : "Tainted data used in file read — path traversal risk",
              sink: callee.property.name,
              sanitized: false,
              parameterized: false,
              confidence: 0.9
            });
          }
        }
      }
 
      // Open redirect detection
      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        callee.property.name === "redirect"
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          const argCode = content.slice(arg.start, arg.end);
          const hasAllowlist = /allowlist|whitelist|ALLOWED_|startsWith\(['"`]\//.test(argCode);
          if (!hasAllowlist) {
            pushIssue({
              type: "OPEN_REDIRECT",
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: "User-controlled redirect URL — open redirect risk",
              sink: "redirect",
              sanitized: false,
              parameterized: false,
              confidence: 0.9
            });
          }
        }
      }

      // SSRF detection — user-controlled URL passed to fetch/axios
      if (
        (callee.type === "Identifier" && callee.name === "fetch") ||
        (callee.type === "MemberExpression" &&
          callee.object &&
          callee.object.type === "Identifier" &&
          callee.object.name === "axios")
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          const argCode = content.slice(arg.start, arg.end);
          const hasAllowlist = /allowedHosts|allowlist|TRUSTED_|startsWith.*https/.test(argCode);
          if (!hasAllowlist) {
            pushIssue({
              type: "SSRF",
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: "User-controlled URL passed to server-side HTTP request — SSRF risk",
              sink: "fetch",
              sanitized: false,
              parameterized: false,
              confidence: 0.88
            });
          }
        }
      }

      // Route handler checks (auth, IDOR, rate limiting)
      if (
        callee.type === "MemberExpression" &&
        callee.object &&
        callee.object.type === "Identifier" &&
        (callee.object.name === "app" || callee.object.name === "router") &&
        callee.property &&
        callee.property.type === "Identifier" &&
        ["get", "post", "put", "delete", "patch"].includes(callee.property.name) &&
        node.arguments &&
        node.arguments[0] &&
        node.arguments[0].type === "StringLiteral"
      ) {
        const routePath = node.arguments[0].value;
        const handlerArg = node.arguments[node.arguments.length - 1];
        if (!handlerArg) return;

        const handlerCode = content.slice(handlerArg.start, handlerArg.end);

        // Auth check on sensitive routes - never flag login/register/auth endpoints
        const isAuthExemptRoute = /(login|logout|register|signup|signin|callback|oauth|verify|forgot|reset)/i.test(routePath);
        const isAuthSensitive =
          !isAuthExemptRoute &&
          /admin|dashboard|profile|account|user\/:id|settings|private/i.test(routePath);

        if (isAuthSensitive) {
          const hasAuthCheck = AUTH_CHECK_PATTERNS.test(handlerCode) ||
            AUTH_CHECK_PATTERNS.test(content.slice(
              Math.max(0, node.start - 200),
              node.start
            ));
 
          if (!hasAuthCheck) {
            pushIssue({
              type: SINK_TYPES.NO_AUTH,
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: `Sensitive route "${routePath}" lacks authentication middleware`,
              sink: "route_handler",
              sanitized: false,
              parameterized: false,
              confidence: 0.85
            });
          }
 
          // IDOR check
          if (/req\.params\.id|req\.params\[/.test(handlerCode)) {
            const hasOwnershipCheck =
              /req\.user\.id\s*===|===\s*req\.user\.id|req\.user\.id\s*!==|!==\s*req\.user\.id|authorizedUserId|ownerId|checkOwner/.test(handlerCode);
            if (!hasOwnershipCheck) {
              pushIssue({
                type: "IDOR",
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: content.slice(node.start, node.end),
                source: content.slice(node.start, node.end),
                message: `Route "${routePath}" uses object ID without ownership check — IDOR risk`,
                sink: "route_handler",
                sanitized: false,
                parameterized: false,
                confidence: 0.85
              });
            }
          }
        }
 
        // Rate limit check on sensitive POST routes
        if (callee.property.name === "post") {
          const isSensitiveAuthPath = /(login|signin|register|signup|reset|forgot|password|otp)/i.test(routePath);
          if (isSensitiveAuthPath && !hasRateLimit) {
            pushIssue({
              type: "NO_RATE_LIMIT",
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: content.slice(node.start, node.end),
              source: content.slice(node.start, node.end),
              message: `Sensitive route "${routePath}" lacks rate limiting — brute force risk`,
              sink: "route_handler",
              sanitized: false,
              parameterized: false,
              confidence: 0.85
            });
          }
        }

        // CSRF detection — POST/PUT/DELETE route without csrf middleware
        if (
          callee.type === "MemberExpression" &&
          callee.object?.type === "Identifier" &&
          (callee.object.name === "app" || callee.object.name === "router") &&
          callee.property?.type === "Identifier" &&
          ["post", "put", "delete", "patch"].includes(callee.property.name) &&
          node.arguments?.[0]?.type === "StringLiteral"
        ) {
          const csrfRoutePath = node.arguments[0].value;
          const isAuthExempt = /(login|logout|register|signup|signin|callback|oauth|verify)/i.test(csrfRoutePath);
          if (!isAuthExempt) {
            const hasCsrf = /csurf|csrfToken|csrf|_csrf|x-csrf/i.test(content);
            if (!hasCsrf) {
              pushIssue({
                type: "CSRF",
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: content.slice(node.start, node.end),
                source: content.slice(node.start, node.end),
                message: `State-changing route "${csrfRoutePath}" has no CSRF token protection`,
                sink: "route_handler",
                sanitized: false,
                parameterized: false,
                confidence: 0.8
              });
            }
          }
        }
      }
    },
 
    JSXAttribute(p) {
      const { node } = p;
      if (!node.name || node.name.name !== "dangerouslySetInnerHTML") return;
 
      const value = node.value;
      if (!value || value.type !== "JSXExpressionContainer") return;
      if (!value.expression || value.expression.type !== "ObjectExpression") return;
 
      const htmlProp = (value.expression.properties || []).find(
        prop =>
          prop.type === "ObjectProperty" &&
          prop.key &&
          prop.key.type === "Identifier" &&
          prop.key.name === "__html"
      );
 
      if (!htmlProp) return;
 
      if (isTaintedExpression(htmlProp.value, variableMap)) {
        pushIssue({
          type: SINK_TYPES.REACT_XSS,
          line: node.loc?.start?.line || 0,
          file: file.path,
          code: content.slice(node.start, node.end),
          source: content.slice(node.start, node.end),
          message: "Tainted data used in dangerouslySetInnerHTML — XSS risk",
          sink: "dangerouslySetInnerHTML",
          sanitized: false,
          parameterized: false,
          confidence: 0.95
        });
      } else {
        // Even if not tainted from tracked variable, flag dangerouslySetInnerHTML as risky
        pushIssue({
          type: SINK_TYPES.REACT_XSS,
          line: node.loc?.start?.line || 0,
          file: file.path,
          code: content.slice(node.start, node.end),
          source: content.slice(node.start, node.end),
          message: "dangerouslySetInnerHTML used — ensure content is sanitized before rendering",
          sink: "dangerouslySetInnerHTML",
          sanitized: false,
          parameterized: false,
          confidence: 0.75
        });
      }
    },
 
    JSXOpeningElement(p) {
      const { node } = p;
      const hrefAttr = (node.attributes || []).find(
        attr =>
          attr.type === "JSXAttribute" &&
          attr.name &&
          attr.name.name === "href"
      );
      if (!hrefAttr || !hrefAttr.value) return;
 
      const value = hrefAttr.value;
      if (value.type !== "JSXExpressionContainer" || !value.expression) return;
 
      if (isTaintedExpression(value.expression, variableMap)) {
        pushIssue({
          type: SINK_TYPES.URL_INJECTION,
          line: node.loc?.start?.line || 0,
          file: file.path,
          code: content.slice(node.start, node.end),
          source: content.slice(node.start, node.end),
          message: "Untrusted input used in href — URL injection risk",
          sink: "href",
          sanitized: false,
          parameterized: false,
          confidence: 0.85
        });
      }
    }
  });
 
  return { issues, variableMap };
}
 
function runAnalyzer(inputFilePath, globalMap = null) {
  console.log("Phase 3 Running...");
  console.log("Reading Phase 2 output:", inputFilePath);
  console.log("Checking if path exists...", fs.existsSync(inputFilePath));
 
  if (!fs.existsSync(inputFilePath)) {
    console.error("ERROR: Phase 2 output file not found:", inputFilePath);
    process.exit(1);
  }
 
  const data = JSON.parse(fs.readFileSync(inputFilePath, "utf-8"));
  const files = data.files || [];
 
  const map = globalMap || { functions: {}, paramFlow: {} };
  const allIssues = [];
  const resultsByFile = {};
 
  files.forEach(file => {
    const result = analyzeFile(file, map);
    result.issues.forEach(issue => {
      allIssues.push(issue);
      if (!resultsByFile[file.path]) {
        resultsByFile[file.path] = {
          file: file.path,
          language: file.language || "JavaScript",
          content: file.content,
          issues: []
        };
      }
      resultsByFile[file.path].issues.push(issue);
    });
  });
 
  const output = {
    projectId: data.projectId,
    totalFilesAnalyzed: files.length,
    vulnerableFiles: Object.keys(resultsByFile).length,
    results: Object.values(resultsByFile),
    allIssues,
    globalMap: map
  };
 
  const outputPath = `./outputs/${data.projectId}_phase3.json`;
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));
 
  console.log("Phase 3 Complete");
  console.log("Output:", outputPath);
  console.log("Total vulnerabilities found:", allIssues.length);
  return outputPath;
}
 
if (require.main === module) {
  const outputDir = path.join(__dirname, "../../outputs");
 
  if (!fs.existsSync(outputDir)) {
    console.error("Outputs directory not found. Run phase1 and phase2 first.");
    process.exit(1);
  }
 
  const phase2Files = fs
    .readdirSync(outputDir)
    .filter(f => f.includes("_phase2.json"))
    .sort()
    .reverse();
 
  if (phase2Files.length === 0) {
    console.error("No Phase 2 output found. Run phase1 and phase2 first.");
    process.exit(1);
  }
 
  const latestPhase2 = path.join(outputDir, phase2Files[0]);
  console.log("Using latest Phase 2 output:", phase2Files[0]);
  runAnalyzer(latestPhase2);
}
 
module.exports = { analyzeFile, runAnalyzer };
