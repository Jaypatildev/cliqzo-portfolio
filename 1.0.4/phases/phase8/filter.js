function isFalsePositive(issue) {
  if (issue.parameterized && issue.type === "SQLI") return true;
  if (issue.sanitized && issue.type === "XSS") return true;
  if (issue.confidence < 0.5) return true;
  return false;
}

function filterIssues(issues) {
  return issues.filter(issue => !isFalsePositive(issue));
}

module.exports = { filterIssues, isFalsePositive };
