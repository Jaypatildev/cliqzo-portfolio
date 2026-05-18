module.exports = function dosAttack(issue) {
  return {
    type: "DOS",
    source: issue.source || "route_handler",
    payloads: [
      "Flood the endpoint with repeated requests",
      "Send very large request bodies to exhaust memory",
      "Trigger expensive work in a tight loop"
    ],
    simulations: [
      "CPU and memory exhaustion",
      "Database or queue saturation",
      "Service unavailability for legitimate users"
    ],
    impact: [
      "Service downtime",
      "Resource exhaustion",
      "Performance degradation"
    ],
    attackVector: "REQUEST",
    exploitExample: "Send repeated requests to a heavy endpoint that has no rate limiting or payload limits.",
    requiresUserInteraction: false,
    success: true,
    severity: issue.severity || "High",
    confidence: issue.confidence || 0.8
  };
};
