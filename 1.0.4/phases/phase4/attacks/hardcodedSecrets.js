module.exports = function hardcodedSecretsAttack(issue) {
  const realCode = issue.code || issue.source || "";
  const exploitExample = realCode
    ? `Exposed in source:\n${realCode.slice(0, 200)}`
    : "Hardcoded credential found - visible to anyone with repo access";

  return {
    type: "HARDCODED_SECRET",
    message: issue.message || "Hardcoded credential/secret detected",
    payloads: [
      "Clone repo -> extract secret directly",
      "Search git history for removed secrets"
    ],
    simulations: [
      "Attacker finds key, calls API as legitimate user",
      "Cloud infrastructure accessed with stolen credentials"
    ],
    impact: ["Account compromise", "Infrastructure compromise", "Data breach"],
    attackVector: "SOURCE_CODE",
    exploitExample,
    requiresUserInteraction: false,
    severity: "High",
    confidence: issue.confidence || 0.9
  };
};
