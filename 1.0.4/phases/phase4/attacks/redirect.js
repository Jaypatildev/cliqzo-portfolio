module.exports = function redirect(issue) {
  return {
    type: "Open Redirect",
    payloads: [
      "/redirect?url=https://evil.com"
    ],
    simulations: [
      "Redirect to malicious site",
      "Phishing attack"
    ],
    impact: [
      "Phishing Campaign",
      "Malware Distribution",
      "Social Engineering"
    ],
    attackVector: "URL",
    exploitExample: "Share link: /redirect?url=https://attacker.com/phishing to trick users",
    requiresUserInteraction: true,
    success: true,
    severity: "Medium",
    confidence: 0.8
  };
};
