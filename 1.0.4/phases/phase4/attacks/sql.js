module.exports = function sqlAttack(issue) {
  return {
    type: "SQL Injection",
    source: issue.source || "unknown",
    payloads: [
      "' OR 1=1 --",
      "' UNION SELECT null, username, password FROM users --",
      "'; DROP TABLE users; --"
    ],
    simulations: [
      "Authentication bypass",
      "Database data extraction",
      "Database destruction"
    ],
    impact: [
      "Authentication Bypass",
      "Sensitive Data Exposure",
      "Database Destruction"
    ],
    attackVector: "INPUT",
    exploitExample: "Login with: admin' OR 1=1 --",
    requiresUserInteraction: false,
    success: true,
    severity: issue.severity || "High",
    confidence: 0.95
  };
};
