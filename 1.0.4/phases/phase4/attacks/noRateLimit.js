module.exports = function noRateLimitAttack(issue) {
  if ((issue.confidence || 0) < 0.6) return null;

  const routeMatch = (issue.message || "").match(/"([^"]+)"/);
  const route = routeMatch ? routeMatch[1] : "/login";

  return {
    type: "NO_RATE_LIMIT",
    message: issue.message || `Sensitive endpoint ${route} lacks rate limiting`,
    payloads: [
      "Rapid automated POST requests",
      "Credential stuffing with leaked password lists",
      "OTP brute force"
    ],
    simulations: [
      `10,000 login attempts to ${route} in seconds`,
      "Valid username enumeration via response timing"
    ],
    impact: ["Account takeover", "Service degradation", "User enumeration"],
    attackVector: "REQUEST",
    exploitExample: `for (let i = 0; i < 10000; i++) fetch("${route}", { method: "POST", body: JSON.stringify({ password: list[i] }) })`,
    requiresUserInteraction: false,
    severity: "High",
    confidence: issue.confidence || 0.8
  };
};
