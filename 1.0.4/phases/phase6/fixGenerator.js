const fs = require("fs");
const path = require("path");
const { mapFix } = require("./fixMapper");

console.log("Phase 6 Module Loading...");

function normalizeIssues(inputData) {
  if (Array.isArray(inputData)) {
    return inputData;
  }

  if (inputData && Array.isArray(inputData.enhancedIssues)) {
    return inputData.enhancedIssues;
  }

  if (inputData && Array.isArray(inputData.files)) {
    return inputData.files.flatMap(file =>
      (file.issues || []).map(issue => ({
        ...issue,
        file: issue.file || file.file
      }))
    );
  }

  return [];
}

function runFixGenerator(inputPath) {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Phase 6 input file not found: ${inputPath}`);
  }

  const inputData = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
  const issues = normalizeIssues(inputData);

  const results = issues.map(issue => {
    const fix = mapFix(issue);
    const severity = issue.severity || issue.finalSeverity || "LOW";
    const message = issue.message || issue.reason || `Potential ${issue.type} issue`;
    const confidence = typeof issue.confidence === "number" ? issue.confidence : 0.5;

    return {
      type: issue.type || "UNKNOWN",
      severity,
      file: issue.file || "",
      line: issue.line || 0,
      code: issue.code || issue.source || "",
      message,
      fix: fix.code,
      strategy: fix.strategy,
      confidence
    };
  });

  const outputPath = path.join("outputs", `phase6_${Date.now()}.json`);
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

  console.log("Phase 6 output saved:", outputPath);
  return outputPath;
}

if (require.main === module) {
  const outputsDir = path.join(__dirname, "../../outputs");
  const latestPhase8 = fs
    .readdirSync(outputsDir)
    .filter(name => name.startsWith("phase8_") && name.endsWith(".json"))
    .sort()
    .reverse()[0];

  if (!latestPhase8) {
    throw new Error("No phase8_*.json file found in outputs");
  }

  runFixGenerator(path.join(outputsDir, latestPhase8));
}

module.exports = { runFixGenerator };
