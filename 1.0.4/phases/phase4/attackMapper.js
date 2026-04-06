const sql           = require("./attacks/sql");
const xss           = require("./attacks/xss");
const csrf          = require("./attacks/csrf");
const idor          = require("./attacks/idor");
const auth          = require("./attacks/auth");
const fileUpload    = require("./attacks/fileUpload");
const pathTraversal = require("./attacks/pathTraversal");
const ssrf          = require("./attacks/ssrf");
const redirect      = require("./attacks/redirect");
const noAuth        = require("./attacks/noAuth");
const noRateLimit   = require("./attacks/noRateLimit");
const corsMisconfig = require("./attacks/corsMisconfig");
const missingVal    = require("./attacks/missingValidation");
const weakAuth      = require("./attacks/weakAuth");
const hardcoded     = require("./attacks/hardcodedSecrets");

module.exports = function mapAttack(issue) {
  switch (issue.type) {
    case "SQLI":
    case "SQL Injection Risk":
      return sql;
    case "XSS":
    case "XSS Risk":
    case "REACT_XSS":
    case "DOM_XSS":
      return xss;
    case "CSRF":
    case "CSRF Risk":
      return csrf;
    case "IDOR":
    case "IDOR Risk":
      return idor;
    case "Broken Authentication":
    case "Hardcoded Password":
      return auth;
    case "FILE_UPLOAD":
    case "File Upload Risk":
      return fileUpload;
    case "PATH_TRAVERSAL":
    case "Path Traversal":
      return pathTraversal;
    case "SSRF":
    case "SSRF Risk":
      return ssrf;
    case "OPEN_REDIRECT":
    case "Open Redirect":
    case "URL_INJECTION":
      return redirect;
    case "NO_AUTH":
      return noAuth;
    case "NO_RATE_LIMIT":
      return noRateLimit;
    case "CORS_MISCONFIG":
      return corsMisconfig;
    case "MISSING_VALIDATION":
      return missingVal;
    case "WEAK_AUTH":
      return weakAuth;
    case "HARDCODED_SECRET":
      return hardcoded;
    default:
      return null;
  }
};
