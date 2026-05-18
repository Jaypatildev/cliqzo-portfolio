module.exports = function clickjackingAttack(issue) {
  return {
    type: "CLICKJACKING",
    source: issue.source || "http_header",
    payloads: [
      '<iframe src="https://target.example.com" style="opacity:0;position:absolute;top:0;left:0;width:100%;height:100%"></iframe>',
      "Invisible iframe overlay that tricks the user into clicking hidden UI"
    ],
    simulations: [
      "Victim clicks buttons inside a hidden frame",
      "Attacker captures sensitive user actions",
      "Hidden interactions trigger privileged state changes"
    ],
    impact: [
      "Unauthorized actions",
      "Account changes",
      "Sensitive form submission"
    ],
    attackVector: "BROWSER",
    exploitExample: "Host the app inside a transparent iframe and overlay attacker UI to steal clicks.",
    requiresUserInteraction: true,
    success: true,
    severity: issue.severity || "Medium",
    confidence: issue.confidence || 0.9
  };
};
