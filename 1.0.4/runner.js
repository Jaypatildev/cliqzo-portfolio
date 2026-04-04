const path = require("path");
const fs = require("fs");
const { runUploader } = require("./phases/phase1/uploader");
const { runTracer, traceFile } = require("./phases/phase2/tracer");
const { analyzeFile } = require("./phases/phase3/analyzer");
const { buildGlobalMap } = require("./phases/flowEngine");
const { runPhase8 } = require("./phases/phase8");
const { runFixGenerator } = require("./phases/phase6/fixGenerator");
const config = require("./config");

// Always use absolute paths based on __dirname
const OUTPUTS_DIR = path.join(__dirname, "outputs");

function issueBaseSeverity(type) {
  const map = {
    SQLI: "HIGH",
    XSS: "MEDIUM",
    REACT_XSS: "HIGH",
    DOM_XSS: "HIGH",
    URL_INJECTION: "MEDIUM",
    EVAL: "HIGH",
    FILE_UPLOAD: "HIGH",
    PATH_TRAVERSAL: "HIGH",
    IDOR: "HIGH",
    NO_AUTH: "HIGH",
    NO_RATE_LIMIT: "MEDIUM",
    CORS_MISCONFIG: "HIGH",
    OPEN_REDIRECT: "MEDIUM",
    MISSING_VALIDATION: "MEDIUM",
    HARDCODED_SECRET: "HIGH",
    WEAK_AUTH: "HIGH",
    SSRF: "HIGH",
    CSRF: "HIGH"
  };
  return map[type] || "LOW";
}

function normalizeIssue(issue, fallbackFile = "") {
  return {
    type: issue.type || "UNKNOWN",
    severity: issue.severity || issue.finalSeverity || issue.baseSeverity || issueBaseSeverity(issue.type),
    file: issue.file || fallbackFile,
    line: issue.line || 0,
    code: issue.code || issue.source || "",
    message: issue.message || issue.reason || `Potential ${issue.type || "security"} issue detected`,
    fix: issue.fix || "",
    confidence: typeof issue.confidence === "number" ? issue.confidence : 0.5,
    source: issue.source || issue.code || "",
    strategy: issue.strategy || ""
  };
}

async function safeRun(name, fn) {
  try {
    console.log(`Running ${name}...`);
    const result = await fn();
    console.log(`${name} completed successfully`);
    return result;
  } catch (err) {
    console.error(`${name} failed:`, err.message);
    return null;
  }
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function copyIfExists(src, dest) {
  if (src && fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
  }
}

async function runPipeline(projectPath) {
  if (!projectPath) {
    throw new Error("No project path provided. Please upload files or enter a path.");
  }

  console.log("STARTING FULL SECURITY AUDIT PIPELINE");
  console.log("Project path:", projectPath);

  const resolvedProjectPath = path.resolve(projectPath);
  console.log("Resolved path:", resolvedProjectPath);

  if (!fs.existsSync(resolvedProjectPath)) {
    throw new Error(`Project path does not exist: ${resolvedProjectPath}`);
  }

  // List files in the uploaded directory
  try {
    const uploadedFiles = fs.readdirSync(resolvedProjectPath);
    console.log("Files found:", uploadedFiles);
  } catch (e) {
    console.error("Could not read directory:", e.message);
  }

  // Ensure outputs directory exists
  ensureDir(OUTPUTS_DIR);

  // Phase 1
  const phase1Output = await safeRun("Phase 1", () => runUploader(resolvedProjectPath));
  if (!phase1Output) {
    throw new Error("Pipeline stopped: Phase 1 failed");
  }
  console.log("Phase 1 output:", phase1Output);

  const phase1Data = JSON.parse(fs.readFileSync(phase1Output, "utf-8"));
  const files = phase1Data.files || [];
  console.log(`Phase 1 scanned ${files.length} files`);

  const projectOutputDir = path.join(OUTPUTS_DIR, phase1Data.projectId);
  ensureDir(projectOutputDir);
  copyIfExists(phase1Output, path.join(projectOutputDir, "phase1.json"));

  // Phase 2
  const phase2Output = await safeRun("Phase 2", () => runTracer(phase1Output));
  if (!phase2Output) {
    throw new Error("Pipeline stopped: Phase 2 failed");
  }
  copyIfExists(phase2Output, path.join(projectOutputDir, "phase2.json"));

  // Build global map
  const traces = files.map(file => traceFile(file));
  const globalMap = buildGlobalMap(traces);

  // Phase 3 — Analysis
  console.log("Running Phase 3 - Analysis...");
  const allIssues = [];
  const resultsByFile = {};

  files.forEach(file => {
    try {
      const result = analyzeFile(file, globalMap);
      (result.issues || []).forEach(issue => {
        const normalized = normalizeIssue(issue, file.path);
        allIssues.push(normalized);

        if (!resultsByFile[file.path]) {
          resultsByFile[file.path] = {
            file: file.path,
            language: file.language || "JavaScript",
            content: file.content,
            issues: []
          };
        }
        resultsByFile[file.path].issues.push(normalized);
      });
    } catch (e) {
      console.error(`Phase 3 failed for file ${file.path}:`, e.message);
    }
  });

  console.log(`Phase 3 found ${allIssues.length} issues in ${Object.keys(resultsByFile).length} files`);

  const phase3Data = {
    projectId: phase1Data.projectId,
    totalFilesAnalyzed: files.length,
    vulnerableFiles: Object.keys(resultsByFile).length,
    results: Object.values(resultsByFile),
    allIssues
  };

  // Use absolute path for phase3 output
  const phase3Output = path.join(OUTPUTS_DIR, `${phase1Data.projectId}_phase3.json`);
  fs.writeFileSync(phase3Output, JSON.stringify(phase3Data, null, 2));
  copyIfExists(phase3Output, path.join(projectOutputDir, "phase3.json"));

  // Phase 8
  const phase8OutputPath = await safeRun("Phase 8", () => runPhase8(phase3Output));
  if (!phase8OutputPath) {
    console.warn("Phase 8 failed - continuing without enhanced issues");
  } else {
    copyIfExists(phase8OutputPath, path.join(projectOutputDir, "phase8.json"));
  }

  // Phase 6 - Fix generation
  let phase6OutputPath = null;
  if (config.enableFixes && phase8OutputPath) {
    phase6OutputPath = await safeRun("Phase 6", () => runFixGenerator(phase8OutputPath));
    if (phase6OutputPath) {
      copyIfExists(phase6OutputPath, path.join(projectOutputDir, "phase6.json"));
    }
  }

  // Phase 9 - Prompt generation
  const phase9 = require("./phases/phase9_prompt_generator");
  const finalPromptPath = path.join(projectOutputDir, "final_prompt.txt");

  const phase9Output = await safeRun("Phase 9", () =>
    phase9.run({
      phase8Path: phase8OutputPath || phase3Output,
      outputPath: finalPromptPath
    })
  );

  if (!phase9Output) {
    // Generate a basic prompt if phase 9 fails
    console.warn("Phase 9 failed - generating basic prompt");
    const basicPrompt = generateBasicPrompt(allIssues, Object.values(resultsByFile));
    fs.writeFileSync(finalPromptPath, basicPrompt, "utf-8");
  }

  const finalOutput = path.join(projectOutputDir, "final.json");
  const response = {
    projectId: phase1Data.projectId,
    totalFiles: files.length,
    issues: allIssues,
    vulnerableFiles: Object.keys(resultsByFile).length,
    results: Object.values(resultsByFile),
    finalOutput: finalPromptPath
  };

  fs.writeFileSync(finalOutput, JSON.stringify(response, null, 2));
  console.log("Pipeline completed successfully!");

  return {
    ...response,
    artifacts: {
      phase1: path.join(projectOutputDir, "phase1.json"),
      phase2: path.join(projectOutputDir, "phase2.json"),
      phase3: path.join(projectOutputDir, "phase3.json"),
      phase8: phase8OutputPath ? path.join(projectOutputDir, "phase8.json") : null,
      phase6: phase6OutputPath ? path.join(projectOutputDir, "phase6.json") : null,
      finalPrompt: finalPromptPath,
      finalJson: finalOutput
    }
  };
}

function generateBasicPrompt(issues, results) {
  const fileList = results.map(r => {
    const fileIssues = r.issues.map(i =>
      `- [${i.severity}] ${i.type} at line ${i.line}: ${i.message}`
    ).join("\n");
    return `FILE: ${r.file}\n${fileIssues}`;
  }).join("\n\n");

  return `You are an elite senior security engineer.
Your task is to fix ALL security vulnerabilities in the project.

SUMMARY:
Total Issues: ${issues.length}

SECURITY ISSUES:
${fileList}

RULES:
- Fix ALL vulnerabilities
- Do NOT break functionality
- Use best security practices
- Validate ALL inputs
- Prevent SQL Injection, XSS, IDOR, etc.
- Add authentication if missing
- ONLY return fixed code

FINAL TASK:
Return COMPLETE fixed code for ALL vulnerable files.
`;
}

if (require.main === module) {
  const inputPath = process.argv[2] || path.join(__dirname, "test_project");
  runPipeline(inputPath)
    .then(result => {
      console.log("Pipeline completed");
      console.log("Project ID:", result.projectId);
      console.log("Final Output:", result.finalOutput);
    })
    .catch(err => {
      console.error(err.message);
      process.exit(1);
    });
}

module.exports = { runPipeline, normalizeIssue, safeRun };