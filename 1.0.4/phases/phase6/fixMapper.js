const sqlFix = require("./fixes/sqlFix");
const xssFix = require("./fixes/xssFix");
const idorFix = require("./fixes/idorFix");
const fileUploadFix = require("./fixes/fileUploadFix");
const evalFix = require("./fixes/evalFix");
const urlFix = require("./fixes/urlFix");
const xxeFix = require("./fixes/xxeFix");
const deserializationFix = require("./fixes/deserializationFix");
const clickjackingFix = require("./fixes/clickjackingFix");
const cookieTheftFix = require("./fixes/cookieTheftFix");
const dosFix = require("./fixes/dosFix");
const mitmFix = require("./fixes/mitmFix");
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

    case "XXE":
      return xxeFix(issue);

    case "INSECURE_DESERIALIZATION":
      return deserializationFix(issue);

    case "CLICKJACKING":
      return clickjackingFix(issue);

    case "COOKIE_THEFT":
      return cookieTheftFix(issue);

    case "DOS":
      return dosFix(issue);

    case "MITM":
      return mitmFix(issue);

    default:
      return defaultFix(issue);
  }
}

module.exports = { mapFix, getFix: mapFix };
