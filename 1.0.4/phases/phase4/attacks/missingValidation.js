module.exports = function missingValidationAttack(issue) {
  return {
    type: "MISSING_VALIDATION",
    message: issue.message || "Input consumed without validation",
    payloads: ["Malformed and malicious input payloads"],
    simulations: ["Unexpected behavior from invalid input paths"],
    impact: ["Logic bypass", "Downstream injection risk"],
    attackVector: "INPUT",
    exploitExample: "Pass unvalidated req.body fields to sensitive logic",
    requiresUserInteraction: false,
    success: true,
    severity: "Medium",
    confidence: issue.confidence || 0.75
  };
};
