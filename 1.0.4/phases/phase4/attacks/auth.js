module.exports = function authAttack(issue) {
  return {
    type: "Broken Authentication",
    source: issue.source || "unknown",
    payloads: [
      "Use leaked credentials",
      "Brute force login attempt"
    ],
    simulations: [
      "Account takeover",
      "Unauthorized login"
    ],
    impact: [
      "Account Takeover",
      "Privilege Escalation",
      "Identity Impersonation"
    ],
    attackVector: "REQUEST",
    exploitExample: "Brute force admin:admin123 to gain unauthorized access",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: 0.9
  };
};
