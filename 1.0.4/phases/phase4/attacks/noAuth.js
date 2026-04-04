module.exports = function noAuthAttack(issue) {
  return {
    type: "NO_AUTH",
    message: issue.message || "Route without authentication",
    payloads: ["Direct request to protected endpoint without credentials"],
    simulations: ["Unauthorized access to sensitive route"],
    impact: ["Privilege escalation", "Sensitive data exposure"],
    attackVector: "REQUEST",
    exploitExample: "GET /admin without valid session",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: issue.confidence || 0.85
  };
};
