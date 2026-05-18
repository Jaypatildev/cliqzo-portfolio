module.exports = function insecureDeserializationAttack(issue) {
  return {
    type: "INSECURE_DESERIALIZATION",
    source: issue.source || "deserialize",
    payloads: [
      '{"rce":"_$$ND_FUNC$$_function(){require(\'child_process\').exec(\'id\')}()"}',
      "Serialized object with a gadget chain or prototype pollution payload",
      "Malicious payload passed to unserialize or deserialize"
    ],
    simulations: [
      "Remote code execution through unsafe object reconstruction",
      "Prototype pollution or logic tampering",
      "Application crash from malformed payloads"
    ],
    impact: [
      "Remote code execution",
      "Privilege escalation",
      "Data tampering",
      "Denial of service"
    ],
    attackVector: "INPUT",
    exploitExample: "Submit crafted serialized data to an endpoint that calls unserialize or deserialize on user input.",
    requiresUserInteraction: false,
    success: true,
    severity: issue.severity || "High",
    confidence: issue.confidence || 0.85
  };
};
