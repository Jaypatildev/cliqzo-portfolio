const fs = require("fs");
const path = require("path");
 
console.log("Phase 5 Module Loading...");
 
const { calculateRiskScore, getSeverityFromScore } = require("./scorer");
const { normalizeAttack } = require("./normalizer");
 
// Minimum confidence to include an issue in final results
const MIN_CONFIDENCE = 0.5;
 
// Minimum risk score to include in final results
const MIN_RISK_SCORE = 3.0;
 
function getLatestPhase4File() {
  const outputDir = path.join(__dirname, "../../outputs");
  if (!fs.existsSync(outputDir)) return null;
 
  const phase4Files = fs.readdirSync(outputDir)
    .filter(f => f.startsWith("phase4_") && f.endsWith(".json"));
 
  if (phase4Files.length === 0) return null;
 
  phase4Files.sort((a, b) =>
    fs.statSync(path.join(outputDir, b)).mtime -
    fs.statSync(path.join(outputDir, a)).mtime
  );
 
  return path.join(outputDir, phase4Files[0]);
}
 
function runDetectionEngine(inputPath, outputPath) {
  console.log("Phase 5 Running...");
  console.log("Reading Phase 4 output:", inputPath);
  console.log("Checking if path exists...", fs.existsSync(inputPath));
 
  if (!fs.existsSync(inputPath)) {
    console.error("ERROR: Phase 4 output file not found:", inputPath);
    process.exit(1);
  }
 
  const rawData = fs.readFileSync(inputPath, "utf-8");
  const phase4Data = JSON.parse(rawData);
 
  console.log("Phase 4 output loaded. Processing", phase4Data.length, "files...");
 
  const results = [];
  let totalDetections = 0;
  let filteredOut = 0;
 
  for (const fileReport of phase4Data) {
    const detections = [];
 
    console.log("Processing file:", fileReport.file);
 
    for (const attack of fileReport.attacks || []) {
      const normalized = normalizeAttack(attack);
 
      // Skip low confidence issues
      if (normalized.confidence < MIN_CONFIDENCE) {
        filteredOut++;
        continue;
      }
 
      const riskScore = calculateRiskScore({
        ...attack,
        type: normalized.type,
        confidence: normalized.confidence
      });
 
      // Skip very low risk scores
      if (riskScore < MIN_RISK_SCORE) {
        filteredOut++;
        continue;
      }
 
      const finalSeverity = getSeverityFromScore(riskScore);
 
      detections.push({
        type: normalized.type,
        originalType: normalized.originalType,
        finalSeverity,
        riskScore,
        confidence: normalized.confidence,
        impact: normalized.impact,
        exploitability: normalized.success ? "Confirmed" : "Potential",
        attackVector: normalized.attackVector,
        exploitExample: normalized.exploitExample,
        payloads: normalized.payloads,
        requiresUserInteraction: normalized.requiresUserInteraction
      });
    }
 
    // Sort by risk score (highest first)
    detections.sort((a, b) => b.riskScore - a.riskScore);
 
    // Deduplicate by type -- keep highest risk score per type
    const uniqueDetections = [];
    const seen = new Set();
 
    for (const d of detections) {
      if (!seen.has(d.type)) {
        seen.add(d.type);
        uniqueDetections.push(d);
      }
    }
 
    if (uniqueDetections.length > 0) {
      console.log(`  Generated ${uniqueDetections.length} final detections`);
      totalDetections += uniqueDetections.length;
    }
 
    results.push({
      file: fileReport.file,
      detections: uniqueDetections
    });
  }
 
  console.log(`Filtered out ${filteredOut} low-confidence/low-risk issues`);
 
  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));
  console.log("Phase 5 Detection Complete:", outputPath);
  console.log("Total detections:", totalDetections);
  return outputPath;
}
 
if (require.main === module) {
  const latestPhase4 = getLatestPhase4File();
 
  if (!latestPhase4) {
    console.error("No Phase 4 output found. Run all phases first.");
    process.exit(1);
  }
 
  const outputPath = `outputs/phase5_${Date.now()}.json`;
  const filename = path.basename(latestPhase4);
  console.log("Using latest Phase 4 output:", filename);
  runDetectionEngine(latestPhase4, outputPath);
}
 
module.exports = { runDetectionEngine };
