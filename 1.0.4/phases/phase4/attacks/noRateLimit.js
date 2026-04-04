module.exports = function noRateLimitAttack(issue) {
  return {
    type: "NO_RATE_LIMIT",
    message: issue.message || "Sensitive endpoint lacks rate limiting",
    payloads: ["Rapid repeated login attempts"],
    simulations: ["Credential brute-force attack"],
    impact: ["Account takeover", "Service degradation"],
    attackVector: "REQUEST",
    exploitExample: "POST /login in high-frequency loop without throttling",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: issue.confidence || 0.8
  };
};
