module.exports = function mitmAttack(issue) {
  return {
    type: "MITM",
    source: issue.source || "http_request",
    payloads: [
      "SSL stripping on an insecure network",
      "ARP spoofing or rogue access point interception",
      "Downgrade traffic to plain HTTP"
    ],
    simulations: [
      "Capture credentials sent over HTTP",
      "Steal tokens from unencrypted requests",
      "Modify responses in transit"
    ],
    impact: [
      "Credential theft",
      "Session hijacking",
      "Data tampering"
    ],
    attackVector: "NETWORK",
    exploitExample: "Intercept a server-side request that uses http:// instead of https://.",
    requiresUserInteraction: false,
    success: true,
    severity: issue.severity || "High",
    confidence: issue.confidence || 0.82
  };
};
