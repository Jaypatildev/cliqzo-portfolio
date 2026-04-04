const fs = require("fs");
const path = require("path");
const mapAttack = require("./attackMapper");

console.log("Phase 4 Module Loading...");

function attackEngine(input) {
  console.log("Phase 4 Running...");
  console.log("Reading Phase 8 output:", input);

  let raw = input;

  if (typeof input === "string") {
    console.log("Checking if path exists...", fs.existsSync(input));

    if (!fs.existsSync(input)) {
      console.error("ERROR: Phase 8 output file not found:", input);
      process.exit(1);
    }

    raw = JSON.parse(fs.readFileSync(input, "utf-8"));
  }

  let enhancedIssues = [];
  if (Array.isArray(raw)) {
    enhancedIssues = raw;
  } else if (raw.enhancedIssues && Array.isArray(raw.enhancedIssues)) {
    enhancedIssues = raw.enhancedIssues;
  } else if (raw.results) {
    enhancedIssues = raw.results;
  }

  console.log("Phase 8 output loaded. Processing", enhancedIssues.length, "enhanced issues...");

  const fileMap = {};
  for (const issue of enhancedIssues) {
    if (!fileMap[issue.file]) {
      fileMap[issue.file] = [];
    }
    fileMap[issue.file].push(issue);
  }

  const results = [];

  for (const [fileName, issues] of Object.entries(fileMap)) {
    const attacks = [];
    const seen = new Set();

    console.log("Processing file:", fileName);

    for (const issue of issues) {
      const attackModule = mapAttack(issue);
      if (!attackModule) continue;

      const result = attackModule(issue, { file: fileName });
      if (!result) continue;

      if (!seen.has(result.type)) {
        attacks.push(result);
        seen.add(result.type);
      }
    }

    if (attacks.length > 0) {
      console.log(`Generated ${attacks.length} attack simulations`);
    }

    results.push({
      file: fileName,
      attacks
    });
  }

  const outputPath = `outputs/phase4_${Date.now()}.json`;
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));

  console.log("Phase 4 completed:", outputPath);
  console.log("Total attacks simulated:", results.reduce((sum, r) => sum + r.attacks.length, 0));

  return outputPath;
}

if (require.main === module) {
  const outputDir = path.join(__dirname, "../../outputs");

  if (!fs.existsSync(outputDir)) {
    console.error("Outputs directory not found. Run phase1, phase2, phase3, and phase8 first.");
    process.exit(1);
  }

  const phase8Files = fs.readdirSync(outputDir)
    .filter(f => f.includes("phase8_") && f.endsWith(".json"))
    .sort()
    .reverse();

  if (phase8Files.length === 0) {
    console.error("No Phase 8 output found. Run phase1, phase2, phase3, and phase8 first.");
    process.exit(1);
  }

  const latestPhase8 = path.join(outputDir, phase8Files[0]);
  console.log("Using latest Phase 8 output:", phase8Files[0]);
  attackEngine(latestPhase8);
}

module.exports = attackEngine;
