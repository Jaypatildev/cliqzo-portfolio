const sqlFix = require("./fixes/sqlFix");
const xssFix = require("./fixes/xssFix");
const idorFix = require("./fixes/idorFix");
const fileUploadFix = require("./fixes/fileUploadFix");
const evalFix = require("./fixes/evalFix");
const urlFix = require("./fixes/urlFix");
const defaultFix = require("./fixes/defaultFix");

function mapFix(issue) {
  switch (issue.type) {
    case "SQLI":
      return sqlFix(issue);

    case "XSS":
    case "REACT_XSS":
    case "DOM_XSS":
      return xssFix(issue);

    case "IDOR":
      return idorFix(issue);

    case "FILE_UPLOAD":
      return fileUploadFix(issue);

    case "EVAL":
      return evalFix(issue);

    case "URL_INJECTION":
      return urlFix(issue);

    default:
      return defaultFix(issue);
  }
}

module.exports = { mapFix, getFix: mapFix };
