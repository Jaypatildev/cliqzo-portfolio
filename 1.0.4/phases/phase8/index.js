const fs = require("fs");
const path = require("path");
const ContextTracker = require("./contextTracker");
const { scoreIssue } = require("./confidenceScorer");
const { filterIssues, isFalsePositive } = require("./filter");

function standardizeIssue(issue) {
  return {
    type: issue.type || "UNKNOWN",
    severity: issue.severity || "LOW",
    file: issue.file || "",
    line: issue.line || 0,
    code: issue.code || issue.source || "",
    message: issue.message || issue.reason || `Potential ${issue.type || "security"} issue`,
    fix: issue.fix || "",
    confidence: typeof issue.confidence === "number" ? issue.confidence : 0.5,
    source: issue.source || issue.code || "",
    strategy: issue.strategy || "",
    userInput: issue.userInput,
    dangerousSink: issue.dangerousSink,
    sanitized: issue.sanitized,
    parameterized: issue.parameterized,
    hasAuth: issue.hasAuth,
    hasOwnershipCheck: issue.hasOwnershipCheck,
    isConstant: issue.isConstant,
    sinkScore: issue.sinkScore,
    context: issue.context,
    reason: issue.reason,
    isFalsePositive: issue.isFalsePositive
  };
}

function runIntelligencePhase(inputPath) {
  console.log("Phase 8 - Intelligence Engine Running...");
  console.log("Reading Phase 3 output:", inputPath);

  if (!fs.existsSync(inputPath)) {
    console.error("Input file not found:", inputPath);
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(inputPath, "utf-8"));
  } catch (err) {
    console.error("JSON parse error:", err.message);
    process.exit(1);
  }

  const enhancedResults = [];
  const dedupSet = new Set();
  const allIssues = [];

  for (const file of data.results || []) {
    try {
      const tracker = new ContextTracker(file.content || "");
      const enhancedIssues = [];

      console.log("File:", file.file);
      console.log("Issues before:", (file.issues || []).length);

      for (const issue of file.issues || []) {
        try {
          const context = tracker.getContext(issue);

          const dedupKey = `${file.file}-${issue.line}-${issue.type}`;
          if (dedupSet.has(dedupKey)) {
            continue;
          }
          dedupSet.add(dedupKey);

          const enhanced = scoreIssue({
            type: issue.type,
            file: file.file,
            line: issue.line || 0,
            source: issue.source || issue.code,
            code: issue.code,
            userInput: context.userInput,
            dangerousSink: !!context.dangerousSink,
            sanitized: context.sanitized,
            parameterized: context.parameterized,
            hasAuth: context.hasAuth,
            hasOwnershipCheck: context.hasOwnershipCheck,
            isConstant: context.isConstant,
            sinkScore: context.sinkScore,
            context
          });

          enhanced.reason = buildIssueReason(enhanced);
          enhanced.isFalsePositive = isFalsePositive(enhanced);

          enhancedIssues.push(enhanced);
        } catch (issueErr) {
          console.warn(`Error processing issue in ${file.file}:`, issueErr.message);
        }
      }

      console.log("Issues after:", enhancedIssues.length);

      let filteredIssues = enhancedIssues.map(issue => ({ ...issue }));

      filteredIssues = filteredIssues.filter(issue => {
        if (issue.parameterized && issue.type === "SQLI") return false;
        if (issue.sanitized && issue.type === "XSS") return false;
        if (issue.confidence < 0.5) return false;
        return true;
      });

      filteredIssues = filterIssues(filteredIssues);

      const seen = new Set();
      filteredIssues = filteredIssues.filter(issue => {
        const key = `${issue.file}-${issue.line}-${issue.type}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      const groupedDataAccess = [];
      const groupConsumed = new Set();
      filteredIssues.forEach((issue, idx) => {
        if (issue.type !== "IDOR") return;
        const sqlIdx = filteredIssues.findIndex((candidate, cidx) => {
          if (cidx === idx) return false;
          if (candidate.type !== "SQLI") return false;
          if (candidate.file !== issue.file) return false;
          return Math.abs((candidate.line || 0) - (issue.line || 0)) <= 3;
        });

        if (sqlIdx >= 0) {
          groupConsumed.add(idx);
          groupConsumed.add(sqlIdx);
          const sqlIssue = filteredIssues[sqlIdx];
          groupedDataAccess.push({
            type: "DATA_ACCESS_VULNERABILITY",
            includes: ["SQLI", "IDOR"],
            file: issue.file,
            line: Math.min(issue.line || 0, sqlIssue.line || 0),
            code: `${issue.code}\n${sqlIssue.code}`,
            source: issue.source,
            userInput: true,
            dangerousSink: true,
            sanitized: false,
            parameterized: false,
            hasAuth: issue.hasAuth || sqlIssue.hasAuth,
            hasOwnershipCheck: issue.hasOwnershipCheck || sqlIssue.hasOwnershipCheck,
            isConstant: false,
            sinkScore: Math.max(issue.sinkScore || 0, sqlIssue.sinkScore || 0),
            confidence: Math.max(issue.confidence || 0, sqlIssue.confidence || 0),
            severity:
              issue.severity === "HIGH" || sqlIssue.severity === "HIGH"
                ? "HIGH"
                : "MEDIUM",
            reason:
              "Related IDOR and SQL injection signals were grouped as one data-access vulnerability.",
            isFalsePositive: false
          });
        }
      });

      filteredIssues = filteredIssues.filter((_, idx) => !groupConsumed.has(idx));
      filteredIssues = [...filteredIssues, ...groupedDataAccess];

      filteredIssues = filteredIssues.filter(issue => {
        if (issue.confidence < 0.5) return false;
        if (issue.type === "CSRF") return false;
        return true;
      });

      filteredIssues = filteredIssues.map(standardizeIssue);

      // Never collapse a file to zero findings when Phase 3 already detected issues.
      if (filteredIssues.length === 0 && (file.issues || []).length > 0) {
        filteredIssues = (file.issues || []).map(issue =>
          standardizeIssue({
            ...issue,
            file: issue.file || file.file,
            confidence: typeof issue.confidence === "number" ? issue.confidence : 0.5,
            reason: issue.reason || issue.message || "Detected in earlier pipeline phase"
          })
        );
      }

      if (process.env.DEBUG) {
        console.log("FINAL ISSUES:", filteredIssues);
      }

      if (filteredIssues.length > 0) {
        allIssues.push(...filteredIssues);
        enhancedResults.push({
          file: file.file,
          content: file.content || "",
          fileSummary: {
            totalIssues: filteredIssues.length,
            highConfidence: filteredIssues.filter(i => i.confidence > 0.8).length,
            mediumConfidence: filteredIssues.filter(i => i.confidence > 0.5 && i.confidence <= 0.8).length,
            lowConfidence: filteredIssues.filter(i => i.confidence <= 0.5).length
          },
          issues: filteredIssues
        });
      }
    } catch (fileErr) {
      console.warn(`Error processing file ${file.file}:`, fileErr.message);
    }
  }

  const flattenedIssues = allIssues.map(standardizeIssue);

  return {
    projectId: data.projectId,
    timestamp: new Date().toISOString(),
    summary: {
      totalIssues: flattenedIssues.length,
      filesAnalyzed: (data.results || []).length,
      highConfidenceIssues: flattenedIssues.filter(i => i.confidence > 0.8).length,
      mediumConfidenceIssues: flattenedIssues.filter(i => i.confidence > 0.5 && i.confidence <= 0.8).length,
      lowConfidenceIssues: flattenedIssues.filter(i => i.confidence <= 0.5).length
    },
    files: enhancedResults,
    allIssues: flattenedIssues,
    enhancedIssues: flattenedIssues
  };
}

function buildIssueReason(issue) {
  if (issue.type === "DATA_ACCESS_VULNERABILITY") {
    return "IDOR and SQL injection signals share a data-access path and were grouped.";
  }

  if (issue.type === "IDOR") {
    return issue.hasOwnershipCheck
      ? "User-controlled identifier reaches data access path; ownership check appears present but should be validated"
      : "User-controlled identifier reaches data access path without strong ownership checks";
  }

  if (issue.type === "SQLI") {
    return issue.parameterized
      ? "Query appears parameterized, reducing exploitability"
      : "User input reaches SQL query construction without parameterization";
  }

  if (issue.type === "XSS") {
    return issue.sanitized
      ? "User input reaches innerHTML; sanitization exists but the sink is still risky"
      : "User input reaches innerHTML without sanitization";
  }

  if (issue.type === "CSRF") {
    return "POST endpoint appears exposed without CSRF protection";
  }

  return "Potential security issue detected from source-to-sink context";
}

function runPhase8(input) {
  const result = runIntelligencePhase(input);
  const outputPath = path.join(
    __dirname,
    "../../outputs/phase8_" + Date.now() + ".json"
  );

  fs.writeFileSync(outputPath, JSON.stringify(result, null, 2));

  console.log("Phase 8 completed");
  console.log(`Phase 8: Processed ${result.allIssues.length} issues`);

  return outputPath;
}

if (require.main === module) {
  const outputDir = path.join(__dirname, "../../outputs");

  try {
    if (!fs.existsSync(outputDir)) {
      console.error("Outputs directory not found. Run phase1, phase2, and phase3 first.");
      process.exit(1);
    }

    const phase3Files = fs.readdirSync(outputDir)
      .filter(f => f.includes("_phase3.json"))
      .sort()
      .reverse();

    if (phase3Files.length === 0) {
      console.error("No Phase 3 output found. Run phase1, phase2, and phase3 first.");
      process.exit(1);
    }

    const latestPhase3 = path.join(outputDir, phase3Files[0]);
    console.log("Using latest Phase 3 output:", phase3Files[0]);
    runPhase8(latestPhase3);
  } catch (err) {
    console.error("Fatal error:", err.message);
    process.exit(1);
  }
}

module.exports = { runIntelligencePhase, runPhase8 };
