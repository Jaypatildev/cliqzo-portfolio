function getImpactScore(impactText) {
  if (!impactText) return 5;

  // ✅ Handle array
  if (Array.isArray(impactText)) {
    impactText = impactText.join(" ");
  }

  // ✅ Ensure string
  if (typeof impactText !== "string") {
    impactText = String(impactText);
  }

  const impact = impactText.toLowerCase();

  if (impact.includes("database") || impact.includes("admin"))
    return 10;

  if (impact.includes("authentication") || impact.includes("bypass"))
    return 9;

  if (impact.includes("session") || impact.includes("account"))
    return 8;

  if (impact.includes("data"))
    return 7;

  return 5;
}

function getExploitabilityScore(success) {
  return success ? 9 : 5;
}

function calculateRiskScore(attack) {
  const impactScore = getImpactScore(attack.impact);
  const exploitScore = getExploitabilityScore(attack.success);
  const confidenceScore = (attack.confidence || 0.5) * 10;

  const finalScore = (impactScore + exploitScore + confidenceScore) / 3;

  return Number(finalScore.toFixed(2));
}

function getSeverityFromScore(score) {
  if (score >= 9) return "Critical";
  if (score >= 7) return "High";
  if (score >= 4) return "Medium";
  return "Low";
}

module.exports = {
  calculateRiskScore,
  getSeverityFromScore
};
