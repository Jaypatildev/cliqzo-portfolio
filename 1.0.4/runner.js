const path = require("path");
const fs = require("fs");
const { runUploader } = require("./phases/phase1/uploader");
const { runTracer, traceFile } = require("./phases/phase2/tracer");
const { analyzeFile } = require("./phases/phase3/analyzer");
const { buildGlobalMap } = require("./phases/flowEngine");
const { runPhase8 } = require("./phases/phase8");
const { runFixGenerator } = require("./phases/phase6/fixGenerator");
const config = require("./config");

function issueBaseSeverity(type) {
  const map = {
    SQLI: "HIGH",
    XSS: "MEDIUM",
    REACT_XSS: "HIGH",
    DOM_XSS: "HIGH",
    URL_INJECTION: "MEDIUM",
    EVAL: "MEDIUM",
    FILE_UPLOAD: "HIGH",
    PATH_TRAVERSAL: "HIGH",
    IDOR: "HIGH",
    NO_AUTH: "HIGH",
    NO_RATE_LIMIT: "MEDIUM",
    CORS_MISCONFIG: "MEDIUM",
    OPEN_REDIRECT: "MEDIUM",
    MISSING_VALIDATION: "LOW"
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
    return await fn();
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

  const resolvedProjectPath = path.resolve(projectPath);
  if (!fs.existsSync(resolvedProjectPath)) {
    throw new Error(`Project path does not exist: ${resolvedProjectPath}`);
  }

  const phase1Output = await safeRun("Phase 1", () => runUploader(resolvedProjectPath));
  if (!phase1Output) {
    throw new Error("Pipeline stopped because Phase 1 failed");
  }

  const phase1Data = JSON.parse(fs.readFileSync(phase1Output, "utf-8"));
  const files = phase1Data.files || [];
  const projectOutputDir = path.join(__dirname, "outputs", phase1Data.projectId);
  ensureDir(projectOutputDir);
  copyIfExists(phase1Output, path.join(projectOutputDir, "phase1.json"));

  const phase2Output = await safeRun("Phase 2", () => runTracer(phase1Output));
  if (!phase2Output) {
    throw new Error("Pipeline stopped because Phase 2 failed");
  }
  copyIfExists(phase2Output, path.join(projectOutputDir, "phase2.json"));

  const traces = files.map(file => traceFile(file));
  const globalMap = buildGlobalMap(traces);

  const allIssues = [];
  const resultsByFile = {};

  files.forEach(file => {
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
  });

  const phase3Data = {
    projectId: phase1Data.projectId,
    totalFilesAnalyzed: files.length,
    vulnerableFiles: Object.keys(resultsByFile).length,
    results: Object.values(resultsByFile),
    allIssues
  };

  const phase3Output = `./outputs/${phase1Data.projectId}_phase3.json`;
  fs.writeFileSync(phase3Output, JSON.stringify(phase3Data, null, 2));
  copyIfExists(phase3Output, path.join(projectOutputDir, "phase3.json"));

  const phase8OutputPath = await safeRun("Phase 8", () => runPhase8(phase3Output));
  if (!phase8OutputPath) {
    throw new Error("Pipeline stopped because Phase 8 failed");
  }
  copyIfExists(phase8OutputPath, path.join(projectOutputDir, "phase8.json"));

  let phase6OutputPath = null;
  if (config.enableFixes) {
    phase6OutputPath = await safeRun("Phase 6", () => runFixGenerator(phase8OutputPath));
    if (phase6OutputPath) {
      copyIfExists(phase6OutputPath, path.join(projectOutputDir, "phase6.json"));
    }
  }

  const phase9 = require("./phases/phase9_prompt_generator");
  const phase9Output = await safeRun("Phase 9", () =>
    phase9.run({
      phase8Path: phase8OutputPath,
      outputPath: path.join(projectOutputDir, "final_prompt.txt")
    })
  );
  if (!phase9Output) {
    throw new Error("Pipeline stopped because Phase 9 failed");
  }

  const finalOutput = path.join(projectOutputDir, "final.json");
  const response = {
    projectId: phase1Data.projectId,
    totalFiles: files.length,
    issues: allIssues,
    vulnerableFiles: Object.keys(resultsByFile).length,
    results: Object.values(resultsByFile),
    finalOutput: phase9Output.outputPath
  };

  fs.writeFileSync(finalOutput, JSON.stringify(response, null, 2));

  return {
    ...response,
    artifacts: {
      phase1: path.join(projectOutputDir, "phase1.json"),
      phase2: path.join(projectOutputDir, "phase2.json"),
      phase3: path.join(projectOutputDir, "phase3.json"),
      phase8: path.join(projectOutputDir, "phase8.json"),
      phase6: phase6OutputPath ? path.join(projectOutputDir, "phase6.json") : null,
      finalPrompt: phase9Output.outputPath,
      finalJson: finalOutput
    }
  };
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
