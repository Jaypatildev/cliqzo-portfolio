module.exports = function hardcodedSecretsAttack(issue) {
  return {
    type: "HARDCODED_SECRET",
    message: issue.message || "Hardcoded credential/secret detected",
    payloads: ["Extract secrets from source/repository history"],
    simulations: ["Credential reuse and unauthorized API access"],
    impact: ["Account compromise", "Infrastructure compromise"],
    attackVector: "SOURCE_CODE",
    exploitExample: 'const apiKey = "sk-xxxx" committed in code',
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: issue.confidence || 0.9
  };
};
