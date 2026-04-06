const fs = require("fs");
const path = require("path");
const mapAttack = require("./attackMapper");

const MIN_CONFIDENCE = 0.6;

const SKIP_FILE_PATTERNS = [
  /phases[\\/]phase\d/i,
  /fixes[\\/]/i,
  /attacks[\\/]/i,
  /node_modules[\\/]/i,
  /\.test\.[jt]s$/i,
  /\.spec\.[jt]s$/i,
];

function isInternalFile(filePath) {
  return SKIP_FILE_PATTERNS.some(pattern => pattern.test(filePath));
}

console.log("Phase 4 Module Loading...");

function attackEngine(input) {
  console.log("Phase 4 Running...");

  let raw = input;

  if (typeof input === "string") {
    if (!fs.existsSync(input)) {
      console.error("ERROR: Input file not found:", input);
      process.exit(1);
    }
    raw = JSON.parse(fs.readFileSync(input, "utf-8"));
  }

  let allIssues = [];

  if (Array.isArray(raw)) {
    allIssues = raw;
  } else if (raw.allIssues && Array.isArray(raw.allIssues)) {
    allIssues = raw.allIssues;
  } else if (raw.enhancedIssues && Array.isArray(raw.enhancedIssues)) {
    allIssues = raw.enhancedIssues;
  } else if (raw.results && Array.isArray(raw.results)) {
    for (const r of raw.results) {
      if (Array.isArray(r.issues)) {
        allIssues.push(...r.issues);
      } else if (r.file && r.type) {
        allIssues.push(r);
      }
    }
  }

  const filtered = allIssues.filter(issue => {
    const confidence = typeof issue.confidence === "number" ? issue.confidence : 0.5;
    if (confidence < MIN_CONFIDENCE) return false;
    if (issue.file && isInternalFile(issue.file)) return false;
    return true;
  });

  console.log(`After filtering: ${filtered.length} real issues (removed ${allIssues.length - filtered.length} false positives)`);

  const fileMap = {};
  for (const issue of filtered) {
    const key = issue.file || "unknown";
    if (!fileMap[key]) fileMap[key] = [];
    fileMap[key].push(issue);
  }

  const results = [];

  for (const [fileName, issues] of Object.entries(fileMap)) {
    const attacks = [];
    const seen = new Set();

    for (const issue of issues) {
      const attackModule = mapAttack(issue);
      if (!attackModule) continue;

      const result = attackModule(issue, { file: fileName });
      if (!result) continue;

      result.success = (issue.confidence || 0.5) >= 0.8;

      if (issue.code || issue.source) {
        result.vulnerableCode = (issue.code || issue.source).slice(0, 300);
      }

      if (issue.line) result.line = issue.line;

      const dedupKey = `${result.type}-${issue.line || 0}`;
      if (!seen.has(dedupKey)) {
        attacks.push(result);
        seen.add(dedupKey);
      }
    }

    if (attacks.length > 0) {
      results.push({ file: fileName, attacks });
    }
  }

  const outputPath = `outputs/phase4_${Date.now()}.json`;
  fs.mkdirSync("outputs", { recursive: true });
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

  console.log("Phase 4 complete:", outputPath);
  return outputPath;
}

module.exports = attackEngine;
