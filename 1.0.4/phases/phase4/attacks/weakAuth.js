module.exports = function weakAuthAttack(issue) {
  return {
    type: "WEAK_AUTH",
    message: issue.message || "Weak authentication logic detected",
    payloads: ["Bypass checks returning static true"],
    simulations: ["Authentication bypass"],
    impact: ["Unauthorized access", "Privilege abuse"],
    attackVector: "REQUEST",
    exploitExample: "Function isAuthenticated() always returns true",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: issue.confidence || 0.9
  };
};
