module.exports = function missingValidationAttack(issue) {
  // Only flag if confidence is high enough -- reduces false positives
  if ((issue.confidence || 0) < 0.5) return null;
 
  return {
    type: "MISSING_VALIDATION",
    message: issue.message || "User input consumed without validation",
    payloads: [
      "Send null, undefined, empty string",
      "Send extremely long string (10,000+ chars)",
      "Send unexpected data types (array, object, number)",
      "Send special characters: <script>, '../', SQL keywords"
    ],
    simulations: [
      "Crash application with unexpected input",
      "Bypass business logic with edge case values",
      "Trigger downstream injection via unvalidated data"
    ],
    impact: [
      "Logic bypass",
      "Downstream injection risk",
      "Application crash",
      "Data corruption"
    ],
    attackVector: "INPUT",
    exploitExample: `POST /api/endpoint with body: {"field": null} or {"field": "<script>alert(1)</script>"}`,
    requiresUserInteraction: false,
    success: true,
    severity: "Medium",
    confidence: issue.confidence || 0.7
  };
};
