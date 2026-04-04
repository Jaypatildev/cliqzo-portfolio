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
const FILE_WRITE_SINKS = new Set(["writeFile", "writeFileSync"]);
const FILE_READ_SINKS = new Set(["readFile", "readFileSync"]);
const VALIDATION_PATTERNS = /validate|joi|zod|yup|express-validator|isValid|sanitize/i;

function baseSeverity(type) {
  const map = {
    SQLI: "HIGH",
    XSS: "MEDIUM",
    REACT_XSS: "HIGH",
    DOM_XSS: "HIGH",
    URL_INJECTION: "MEDIUM",
    EVAL: "MEDIUM",
    FILE_UPLOAD: "HIGH",
    PATH_TRAVERSAL: "HIGH",
    NO_AUTH: "HIGH",
    IDOR: "HIGH",
    MISSING_VALIDATION: "LOW",
    OPEN_REDIRECT: "MEDIUM",
    CORS_MISCONFIG: "MEDIUM",
    NO_RATE_LIMIT: "MEDIUM"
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

function analyzeFile(file, globalMap) {
  const issues = [];
  const variableMap = {};
  const hasValidation = VALIDATION_PATTERNS.test(file.content || "");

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

    const key = `${normalized.type}-${normalized.file}-${normalized.line}-${normalized.code}`;
    if (issues.some(existing => `${existing.type}-${existing.file}-${existing.line}-${existing.code}` === key)) {
      return;
    }
    issues.push(normalized);
  }

  if (!file || typeof file.content !== "string") {
    return { issues, variableMap };
  }

  let ast;
  try {
    ast = parseFileContent(file.content);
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
          if (!hasValidation) {
            pushIssue({
              type: "MISSING_VALIDATION",
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: file.content.slice(node.start, node.end),
              source: file.content.slice(node.start, node.end),
              message: "User input consumed without validation checks",
              sink: "input_handling",
              sanitized: false,
              parameterized: false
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
        (node.right.params || []).forEach(param => {
          if (param.type === "Identifier" && taintMap[param.name] === "USER_INPUT") {
            variableMap[param.name] = "USER_INPUT";
          }
        });
      }

      if (node.left.type === "Identifier" && node.right.type === "Identifier") {
        if (variableMap[node.right.name]) {
          variableMap[node.left.name] = variableMap[node.right.name];
        }
      }
      if (
        node.left &&
        node.left.type === "MemberExpression" &&
        node.left.property &&
        node.left.property.type === "Identifier" &&
        node.left.property.name === "innerHTML" &&
        isTaintedExpression(node.right, variableMap)
      ) {
        pushIssue({
          type: SINK_TYPES.DOM_XSS,
          line: node.loc?.start?.line || 0,
          file: file.path,
          code: file.content.slice(node.start, node.end),
          source: file.content.slice(node.start, node.end),
          message: "Tainted data assigned to innerHTML",
          sink: "innerHTML",
          sanitized: false,
          parameterized: false
        });
      }
    },

    CallExpression(p) {
      const { node } = p;
      const callee = node.callee;

      if (callee.type === "Identifier") {
        const fnName = callee.name;

        if (globalMap.functions[fnName]) {
          const fn = globalMap.functions[fnName];

          (node.arguments || []).forEach((arg, index) => {
            if (arg.type === "Identifier" && variableMap[arg.name] === "USER_INPUT") {
              globalMap.paramFlow[fnName] = globalMap.paramFlow[fnName] || {};
              globalMap.paramFlow[fnName][fn.params[index]] = "USER_INPUT";
            }
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier"
      ) {
        const fnName = callee.property.name;
        if (globalMap.functions[fnName]) {
          const fn = globalMap.functions[fnName];
          (node.arguments || []).forEach((arg, index) => {
            if (arg.type === "Identifier" && variableMap[arg.name] === "USER_INPUT") {
              globalMap.paramFlow[fnName] = globalMap.paramFlow[fnName] || {};
              globalMap.paramFlow[fnName][fn.params[index]] = "USER_INPUT";
            }
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        DB_SINKS.has(callee.property.name)
      ) {
        const arg = node.arguments && node.arguments[0];
        if (!arg) return;

        const isSqli =
          arg.type === "BinaryExpression" || isTaintedExpression(arg, variableMap);

        if (isSqli) {
          pushIssue({
            type: SINK_TYPES.SQLI,
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: file.content.slice(node.start, node.end),
            source: file.content.slice(node.start, node.end),
            parameterized: false,
            sanitized: false
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        (RESPONSE_SINKS.has(callee.property.name) || callee.property.name === "render")
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          pushIssue({
            type: SINK_TYPES.XSS,
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: file.content.slice(node.start, node.end),
            source: file.content.slice(node.start, node.end),
            sanitized: false,
            parameterized: false
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        callee.property.name === "redirect"
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          pushIssue({
            type: "OPEN_REDIRECT",
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: file.content.slice(node.start, node.end),
            source: file.content.slice(node.start, node.end),
            message: "Untrusted input used in redirect target",
            sink: "redirect",
            sanitized: false,
            parameterized: false
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        (callee.property.name === "setHeader" || callee.property.name === "header")
      ) {
        const nameArg = node.arguments && node.arguments[0];
        const valueArg = node.arguments && node.arguments[1];
        if (
          nameArg &&
          nameArg.type === "StringLiteral" &&
          nameArg.value === "Access-Control-Allow-Origin" &&
          valueArg &&
          valueArg.type === "StringLiteral" &&
          valueArg.value === "*"
        ) {
          pushIssue({
            type: "CORS_MISCONFIG",
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: file.content.slice(node.start, node.end),
            source: file.content.slice(node.start, node.end),
            message: "CORS misconfiguration: wildcard origin allowed",
            sink: "setHeader",
            sanitized: false,
            parameterized: false
          });
        }
      }

      if (
        callee.type === "Identifier" &&
        callee.name === "eval" &&
        node.arguments &&
        node.arguments[0] &&
        isTaintedExpression(node.arguments[0], variableMap)
      ) {
        pushIssue({
          type: SINK_TYPES.EVAL,
          line: node.loc?.start?.line || 0,
          file: file.path,
          code: file.content.slice(node.start, node.end),
          source: file.content.slice(node.start, node.end),
          message: "Tainted input passed to eval()",
          sink: "eval",
          sanitized: false,
          parameterized: false
        });
      }

      if (
        callee.type === "MemberExpression" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        (FILE_WRITE_SINKS.has(callee.property.name) || FILE_READ_SINKS.has(callee.property.name))
      ) {
        const arg = node.arguments && node.arguments[0];
        if (arg && isTaintedExpression(arg, variableMap)) {
          pushIssue({
            type: FILE_WRITE_SINKS.has(callee.property.name)
              ? SINK_TYPES.FILE_UPLOAD
              : SINK_TYPES.PATH_TRAVERSAL,
            line: node.loc?.start?.line || 0,
            file: file.path,
            code: file.content.slice(node.start, node.end),
            source: file.content.slice(node.start, node.end),
            message: FILE_WRITE_SINKS.has(callee.property.name)
              ? "Tainted data used in file write path"
              : "Tainted data used in file read path",
            sink: callee.property.name,
            sanitized: false,
            parameterized: false
          });
        }
      }

      if (
        callee.type === "MemberExpression" &&
        callee.object &&
        callee.object.type === "Identifier" &&
        callee.object.name === "app" &&
        callee.property &&
        callee.property.type === "Identifier" &&
        (callee.property.name === "get" || callee.property.name === "post") &&
        node.arguments &&
        node.arguments[0] &&
        node.arguments[0].type === "StringLiteral" &&
        node.arguments[1] &&
        (node.arguments[1].type === "ArrowFunctionExpression" || node.arguments[1].type === "FunctionExpression")
      ) {
        const routePath = node.arguments[0].value;
        const isAuthSensitive = routePath === "/admin" || routePath.includes("/user/:id");
        if (isAuthSensitive) {
          const handlerCode = file.content.slice(node.arguments[1].start, node.arguments[1].end);
          const hasAuthCheck = /isAuthenticated|req\.user|authorize|authMiddleware|checkAuth/.test(handlerCode);
          if (!hasAuthCheck) {
            pushIssue({
              type: SINK_TYPES.NO_AUTH,
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: file.content.slice(node.start, node.end),
              source: file.content.slice(node.start, node.end),
              message: "Auth-sensitive route without authentication checks",
              sink: "route_handler",
              sanitized: false,
              parameterized: false
            });
          }

          if (/req\.params\.id/.test(handlerCode)) {
            const hasOwnershipCheck =
              /req\.user\.id\s*===|===\s*req\.user\.id|req\.user\.id\s*!==|!==\s*req\.user\.id|authorizedUserId|ownerId/.test(handlerCode);
            if (!hasOwnershipCheck) {
              pushIssue({
                type: "IDOR",
                line: node.loc?.start?.line || 0,
                file: file.path,
                code: file.content.slice(node.start, node.end),
                source: file.content.slice(node.start, node.end),
                message: "Route uses req.params.id without ownership/authorization check",
                sink: "route_handler",
                sanitized: false,
                parameterized: false
              });
            }
          }
        }

        if (callee.property.name === "post") {
          const isSensitiveAuthPath = /(login|reset|forgot|password)/i.test(routePath);
          const hasLimiter = /rateLimit|limiter/i.test(file.content);
          if (isSensitiveAuthPath && !hasLimiter) {
            pushIssue({
              type: "NO_RATE_LIMIT",
              line: node.loc?.start?.line || 0,
              file: file.path,
              code: file.content.slice(node.start, node.end),
              source: file.content.slice(node.start, node.end),
              message: "Sensitive authentication route lacks rate limiting",
              sink: "route_handler",
              sanitized: false,
              parameterized: false
            });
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
          code: file.content.slice(node.start, node.end),
          source: file.content.slice(node.start, node.end),
          message: "Tainted data used in dangerouslySetInnerHTML",
          sink: "dangerouslySetInnerHTML",
          sanitized: false,
          parameterized: false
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
          code: file.content.slice(node.start, node.end),
          source: file.content.slice(node.start, node.end),
          message: "Untrusted input used in href",
          sink: "href",
          sanitized: false,
          parameterized: false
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
