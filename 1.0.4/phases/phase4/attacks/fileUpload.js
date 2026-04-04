module.exports = function fileUpload(issue) {
  return {
    type: "Malicious File Upload",
    source: issue.source || "unknown",
    payloads: [
      "shell.php disguised as image",
      "malicious.js upload"
    ],
    simulations: [
      "Remote code execution",
      "Server compromise"
    ],
    impact: [
      "Remote Code Execution",
      "Server Compromise",
      "Data Breach"
    ],
    attackVector: "INPUT",
    exploitExample: "Upload shell.php as image.jpg to execute arbitrary code",
    requiresUserInteraction: false,
    success: true,
    severity: "High",
    confidence: 0.93
  };
};
