function scoreIssue(issue) {
  const baseSeverityMap = {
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
    XXE: "HIGH",
    INSECURE_DESERIALIZATION: "HIGH",
    CLICKJACKING: "MEDIUM",
    COOKIE_THEFT: "HIGH",
    DOS: "HIGH",
    MITM: "HIGH"
  };

  let score = 0.5;

  if (issue.userInput) score += 0.2;
  if (issue.dangerousSink) score += 0.2;

  if (issue.sanitized) score -= 0.4;
  if (issue.parameterized) score -= 0.5;
  if (issue.hasAuth && !issue.hasOwnershipCheck) score -= 0.1;
  if (issue.type === "SQLI" && issue.hasAuth) score -= 0.2;
  if (issue.isConstant) score -= 0.4;

  if (score > 1) score = 1;
  if (score < 0) score = 0;

  issue.confidence = parseFloat(score.toFixed(2));

  if (score >= 0.75) issue.severity = "HIGH";
  else if (score >= 0.5) issue.severity = "MEDIUM";
  else issue.severity = "LOW";

  if (baseSeverityMap[issue.type]) {
    const priority = { LOW: 1, MEDIUM: 2, HIGH: 3 };
    const mapped = baseSeverityMap[issue.type];
    if (priority[mapped] > priority[issue.severity]) {
      issue.severity = mapped;
    }
  }

  if (issue.type === "SQLI" && issue.hasAuth && issue.severity === "HIGH") {
    issue.severity = "MEDIUM";
  }

  return issue;
}

module.exports = { scoreIssue };
