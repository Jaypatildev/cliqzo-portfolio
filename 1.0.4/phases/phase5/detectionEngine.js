const fs = require("fs");
const path = require("path");

console.log("🚀 Phase 5 Module Loading...");

const { calculateRiskScore, getSeverityFromScore } = require("./scorer");
const { normalizeAttack } = require("./normalizer");

function getLatestPhase4File() {
  const outputDir = path.join(__dirname, "../../outputs");

  if (!fs.existsSync(outputDir)) {
    return null;
  }

  const files = fs.readdirSync(outputDir);
  const phase4Files = files.filter(f => f.startsWith("phase4_"));

  if (phase4Files.length === 0) {
    return null;
  }

  // Sort by newest (most recent modification time)
  phase4Files.sort((a, b) => {
    return fs.statSync(path.join(outputDir, b)).mtime -
           fs.statSync(path.join(outputDir, a)).mtime;
  });

  return path.join(outputDir, phase4Files[0]);
}

function runDetectionEngine(inputPath, outputPath) {
  console.log("🚀 Phase 5 Running...");
  console.log("Reading Phase 4 output:", inputPath);
  console.log("Checking if path exists...", fs.existsSync(inputPath));

  if (!fs.existsSync(inputPath)) {
    console.error("❌ ERROR: Phase 4 output file not found:", inputPath);
    process.exit(1);
  }

  const rawData = fs.readFileSync(inputPath, "utf-8");
  const phase4Data = JSON.parse(rawData);

  console.log("✅ Phase 4 output loaded. Processing", phase4Data.length, "files...");

  const results = [];

  for (const fileReport of phase4Data) {
    const detections = [];

    console.log("✅ Processing file:", fileReport.file);

    for (const attack of fileReport.attacks || []) {
      const normalized = normalizeAttack(attack);

      const riskScore = calculateRiskScore({
        ...attack,
        confidence: normalized.confidence
      });

      const finalSeverity = getSeverityFromScore(riskScore);

      detections.push({
        type: normalized.type,
        finalSeverity,
        riskScore,
        confidence: normalized.confidence,
        impact: normalized.impact,
        exploitability: normalized.success
          ? "Confirmed"
          : "Potential"
      });
    }

    // Sort by risk score (highest first)
    detections.sort((a, b) => b.riskScore - a.riskScore);

    // Deduplicate same attack types
    const uniqueDetections = [];
    const seen = new Set();

    for (const d of detections) {
      const key = d.type;

      if (!seen.has(key)) {
        seen.add(key);
        uniqueDetections.push(d);
      }
    }

    if (uniqueDetections.length > 0) {
      console.log(`  ↳ Generated ${uniqueDetections.length} final detections`);
    }

    results.push({
      file: fileReport.file,
      detections: uniqueDetections
    });
  }

  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));
  console.log("✅ Phase 5 Detection Complete:", outputPath);
  console.log("Total detections:", results.reduce((sum, r) => sum + r.detections.length, 0));
  return outputPath;
}

// Auto-run if executed directly
if (require.main === module) {
  const latestPhase4 = getLatestPhase4File();

  if (!latestPhase4) {
    console.error("❌ No Phase 4 output found. Run all phases first.");
    process.exit(1);
  }

  const outputPath = `outputs/phase5_${Date.now()}.json`;
  const filename = path.basename(latestPhase4);
  console.log("ℹ️  Using latest Phase 4 output:", filename);
  runDetectionEngine(latestPhase4, outputPath);
}

module.exports = { runDetectionEngine };
