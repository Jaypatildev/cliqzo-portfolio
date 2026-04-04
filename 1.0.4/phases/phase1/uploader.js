const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

console.log("🚀 Phase 1 Module Loading...");

const ALLOWED_EXT = [".html", ".js", ".ts", ".py", ".css", ".json"];
const IGNORE_FOLDERS = ["node_modules", ".git", "dist", "build", "__pycache__"];

function generateProjectId() {
  return "proj_" + crypto.randomBytes(4).toString("hex");
}

function scanDirectory(dirPath, basePath = "") {
  let results = [];

  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    const relativePath = path.join(basePath, file);

    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      if (!IGNORE_FOLDERS.includes(file)) {
        results = results.concat(scanDirectory(fullPath, relativePath));
      }
    } else {
      const ext = path.extname(file);

      if (ALLOWED_EXT.includes(ext)) {
        let content = "";

        try {
          content = fs.readFileSync(fullPath, "utf-8");
          console.log("✅ Reading file:", relativePath);
        } catch (err) {
          console.log("❌ Error reading file:", relativePath, err.message);
          content = "ERROR_READING_FILE";
        }

        results.push({
          path: relativePath,
          type: ext,
          size: stat.size,
          content: content
        });
      }
    }
  });

  return results;
}

function runUploader(projectPath) {
  console.log("🚀 Phase 1 Running...");
  console.log("Scanning folder:", projectPath);
  console.log("Checking if path exists...", fs.existsSync(projectPath));

  if (!fs.existsSync(projectPath)) {
    console.error("❌ ERROR: Path does not exist:", projectPath);
    process.exit(1);
  }

  const projectId = generateProjectId();
  const scannedAt = new Date().toISOString();

  const files = scanDirectory(projectPath);

  const output = {
    projectId,
    scannedAt,
    totalFilesScanned: files.length,
    codeFilesCount: files.length,
    files
  };

  const outputPath = `./outputs/${projectId}_phase1.json`;

  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2));

  console.log("✅ Phase 1 Complete");
  console.log("Output:", outputPath);
  console.log("Files scanned:", files.length);
  return outputPath;
}

// Auto-run if executed directly
if (require.main === module) {
  const testProjectPath = path.join(__dirname, "../../test_project");
  runUploader(testProjectPath);
}

module.exports = { runUploader };
