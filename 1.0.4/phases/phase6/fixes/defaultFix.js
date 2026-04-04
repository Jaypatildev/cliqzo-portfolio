module.exports = function defaultFix(issue) {
  return {
    strategy: "manual_review",
    code: `// Manual review required for issue type: ${issue.type}`
  };
};
