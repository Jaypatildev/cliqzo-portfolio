function normalizeAttack(attack) {
  return {
    type: attack.type || "Unknown",
    confidence: attack.confidence ?? 0.5,
    impact: Array.isArray(attack.impact)
      ? attack.impact.join(", ")
      : attack.impact || "Unknown Impact",
    success: !!attack.success
  };
}

module.exports = { normalizeAttack };
