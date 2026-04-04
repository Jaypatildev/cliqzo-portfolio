module.exports = function pathTraversal(issue) {
  return {
    type: "Path Traversal",
    payloads: [
      "../../etc/passwd",
      "../../../config.json"
    ],
    simulations: [
      "Read sensitive files",
      "Access restricted directories"
    ],
    impact: [
      "Sensitive File Disclosure",
      "Configuration Exposure",
      "System Information Leakage"
    ],
    attackVector: "INPUT",
    exploitExample: "Access /file?path=../../etc/passwd to read system files",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: 0.92
  };
};
