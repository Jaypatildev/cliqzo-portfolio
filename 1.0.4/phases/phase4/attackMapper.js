const sql = require("./attacks/sql");
const xss = require("./attacks/xss");
const csrf = require("./attacks/csrf");
const idor = require("./attacks/idor");
const auth = require("./attacks/auth");
const fileUpload = require("./attacks/fileUpload");
const pathTraversal = require("./attacks/pathTraversal");
const ssrf = require("./attacks/ssrf");
const redirect = require("./attacks/redirect");
const noAuth = require("./attacks/noAuth");
const noRateLimit = require("./attacks/noRateLimit");
const corsMisconfig = require("./attacks/corsMisconfig");
const missingValidation = require("./attacks/missingValidation");
const weakAuth = require("./attacks/weakAuth");
const hardcodedSecrets = require("./attacks/hardcodedSecrets");

module.exports = function mapAttack(issue) {
  switch (issue.type) {
    case "SQL Injection Risk":
    case "SQLI":
      return sql;

    case "XSS Risk":
    case "XSS":
    case "REACT_XSS":
    case "DOM_XSS":
      return xss;

    case "CSRF Risk":
    case "CSRF":
      return csrf;

    case "IDOR Risk":
    case "IDOR":
      return idor;

    case "Broken Authentication":
    case "Hardcoded Password":
      return auth;

    case "File Upload Risk":
    case "FILE_UPLOAD":
      return fileUpload;

    case "Path Traversal":
      return pathTraversal;

    case "SSRF Risk":
      return ssrf;

    case "Open Redirect":
    case "OPEN_REDIRECT":
    case "URL_INJECTION":
      return redirect;

    case "NO_AUTH":
      return noAuth;

    case "NO_RATE_LIMIT":
      return noRateLimit;

    case "CORS_MISCONFIG":
      return corsMisconfig;

    case "MISSING_VALIDATION":
      return missingValidation;

    case "WEAK_AUTH":
      return weakAuth;

    case "HARDCODED_SECRET":
      return hardcodedSecrets;

    default:
      return null;
  }
};
