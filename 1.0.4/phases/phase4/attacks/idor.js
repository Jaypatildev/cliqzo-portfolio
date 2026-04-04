module.exports = function idorAttack(issue) {
  return {
    type: "IDOR",
    payloads: [
      "/api/user/1001 → /api/user/1002",
      "Modify object ID in request"
    ],
    simulations: [
      "Access other user data",
      "Unauthorized data exposure"
    ],
    impact: [
      "Data Leakage",
      "Privacy Violation",
      "Account Enumeration"
    ],
    attackVector: "INPUT",
    exploitExample: "Change /api/user/1001 → /api/user/1002 to access other users' profiles",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: 0.9
  };
};
