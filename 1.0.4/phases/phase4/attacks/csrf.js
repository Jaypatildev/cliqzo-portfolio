module.exports = function csrfAttack(issue) {
  return {
    type: "CSRF",
    source: issue.source || "unknown",
    payloads: [
      "<form action='/transfer' method='POST'></form>",
      "Auto-submitting hidden request"
    ],
    simulations: [
      "Unauthorized action performed",
      "Victim account manipulated"
    ],
    impact: [
      "Unauthorized Actions",
      "Account Compromise",
      "Financial Loss"
    ],
    attackVector: "REQUEST",
    exploitExample: "<img src='https://bank.com/transfer?to=attacker&amount=1000'>",
    requiresUserInteraction: true,
    success: true,
    severity: "High",
    confidence: 0.85
  };
};
