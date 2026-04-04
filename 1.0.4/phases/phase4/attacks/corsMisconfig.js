module.exports = function corsMisconfigAttack(issue) {
  return {
    type: "CORS_MISCONFIG",
    message: issue.message || "Permissive CORS configuration detected",
    payloads: ["Cross-origin credentialed request from attacker domain"],
    simulations: ["Browser-based data exfiltration via CORS"],
    impact: ["Cross-origin data theft", "Session abuse"],
    attackVector: "BROWSER",
    exploitExample: 'Access-Control-Allow-Origin: "*" with sensitive endpoints',
    requiresUserInteraction: true,
    success: true,
    severity: "High",
    confidence: issue.confidence || 0.8
  };
};
