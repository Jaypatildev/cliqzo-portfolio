function normalizeAttack(attack) {
  const type = attack.type || "Unknown";
 
  // Normalize type aliases to standard types
  const typeMap = {
    "SQL Injection Risk": "SQLI",
    "SQL Injection": "SQLI",
    "XSS Risk": "XSS",
    "Path Traversal": "PATH_TRAVERSAL",
    "Open Redirect": "OPEN_REDIRECT",
    "Malicious File Upload": "FILE_UPLOAD",
    "Broken Authentication": "WEAK_AUTH",
    "SSRF Risk": "SSRF",
    "CSRF Risk": "CSRF",
    "IDOR Risk": "IDOR"
  };
 
  const normalizedType = typeMap[type] || type;
 
  // Normalize impact to array
  let impact = attack.impact || ["Unknown impact"];
  if (typeof impact === "string") impact = [impact];
 
  // Normalize severity
  const severityMap = {
    critical: "Critical",
    high: "High",
    medium: "Medium",
    low: "Low",
    info: "Info"
  };
  const severity = severityMap[(attack.severity || "").toLowerCase()] || "Medium";
 
  return {
    type: normalizedType,
    originalType: type,
    confidence: typeof attack.confidence === "number" ? attack.confidence : 0.5,
    impact,
    severity,
    success: !!attack.success,
    requiresUserInteraction: attack.requiresUserInteraction ?? true,
    attackVector: attack.attackVector || "UNKNOWN",
    exploitExample: attack.exploitExample || "",
    payloads: attack.payloads || [],
    simulations: attack.simulations || []
  };
}
 
module.exports = { normalizeAttack };
