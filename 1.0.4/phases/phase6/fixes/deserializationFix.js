module.exports = function deserializationFix() {
  return {
    strategy: "safe_deserialization",
    code: `// Never deserialize untrusted data with unsafe libraries.
// Prefer JSON.parse plus schema validation.

const data = JSON.parse(req.body.data);

if (!data || typeof data.userId !== "string") {
  return res.status(400).json({ error: "Invalid payload" });
}

// Validate structure before using the parsed object.`
  };
};
