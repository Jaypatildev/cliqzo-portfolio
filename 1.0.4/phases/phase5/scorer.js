// Severity weights by attack type
const TYPE_BASE_SCORES = {
  SQLI: 9.5,
  EVAL: 9.5,
  PATH_TRAVERSAL: 8.5,
  FILE_UPLOAD: 8.5,
  REACT_XSS: 8.0,
  DOM_XSS: 8.0,
  NO_AUTH: 8.5,
  IDOR: 8.0,
  SSRF: 8.5,
  CSRF: 7.5,
  XSS: 7.5,
  CORS_MISCONFIG: 7.0,
  HARDCODED_SECRET: 8.0,
  WEAK_AUTH: 9.0,
  OPEN_REDIRECT: 6.5,
  URL_INJECTION: 6.5,
  NO_RATE_LIMIT: 6.0,
  MISSING_VALIDATION: 5.0,
  XXE: 8.5,
  INSECURE_DESERIALIZATION: 9.0,
  CLICKJACKING: 6.5,
  COOKIE_THEFT: 8.5,
  DOS: 8.0,
  MITM: 8.5,
  "SQL Injection": 9.5,
  "SQL Injection Risk": 9.5,
  "XSS Risk": 7.5,
  "Path Traversal": 8.5,
  "Open Redirect": 6.5,
  "Malicious File Upload": 8.5,
  "Broken Authentication": 9.0,
  UNKNOWN: 4.0
};
 
function getTypeBaseScore(type) {
  return TYPE_BASE_SCORES[type] || 5.0;
}
 
function getImpactScore(impactText) {
  if (!impactText) return 5;
  if (Array.isArray(impactText)) impactText = impactText.join(" ");
  if (typeof impactText !== "string") impactText = String(impactText);
 
  const impact = impactText.toLowerCase();
 
  if (impact.includes("remote code execution") || impact.includes("rce")) return 10;
  if (impact.includes("database destruction") || impact.includes("drop table")) return 10;
  if (impact.includes("database") || impact.includes("admin")) return 9;
  if (impact.includes("authentication") || impact.includes("bypass")) return 9;
  if (impact.includes("privilege escalation") || impact.includes("takeover")) return 8;
  if (impact.includes("session") || impact.includes("account")) return 8;
  if (impact.includes("credential") || impact.includes("secret")) return 8;
  if (impact.includes("data leakage") || impact.includes("sensitive data")) return 7;
  if (impact.includes("data")) return 6;
  if (impact.includes("phishing") || impact.includes("redirect")) return 5;
 
  return 4;
}
 
function getExploitabilityScore(attack) {
  let score = attack.success ? 8 : 4;
 
  // Boost if no user interaction needed
  if (attack.requiresUserInteraction === false) score += 1;
 
  // Boost if attack vector is direct
  if (attack.attackVector === "INPUT" || attack.attackVector === "REQUEST") score += 0.5;
 
  return Math.min(score, 10);
}
 
function calculateRiskScore(attack) {
  const typeScore = getTypeBaseScore(attack.type);
  const impactScore = getImpactScore(attack.impact);
  const exploitScore = getExploitabilityScore(attack);
  const confidenceScore = (attack.confidence || 0.5) * 10;
 
  // Weighted average -- type and confidence matter most
  const finalScore = (
    typeScore * 0.35 +
    impactScore * 0.25 +
    exploitScore * 0.20 +
    confidenceScore * 0.20
  );
 
  return Number(finalScore.toFixed(2));
}
 
function getSeverityFromScore(score) {
  if (score >= 9.0) return "Critical";
  if (score >= 7.5) return "High";
  if (score >= 5.5) return "Medium";
  if (score >= 3.0) return "Low";
  return "Info";
}
 
module.exports = {
  calculateRiskScore,
  getSeverityFromScore,
  getTypeBaseScore
};
