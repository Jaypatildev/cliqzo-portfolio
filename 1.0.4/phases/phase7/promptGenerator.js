const fs = require("fs");
const path = require("path");

console.log("🚀 Phase 7 Module Loading...");

function getLatestPhase6File() {
  const dir = path.join(__dirname, "../../outputs");

  if (!fs.existsSync(dir)) {
    throw new Error("❌ Outputs directory not found");
  }

  const files = fs.readdirSync(dir)
    .filter(f => f.startsWith("phase6_"))
    .sort()
    .reverse();

  if (!files.length) {
    throw new Error("❌ No Phase 6 output found");
  }

  return path.join(dir, files[0]);
}

function generatePrompt(data) {
  const files = data.results || [];
  const summary = data.summary || {};
  const affectedFiles = files.filter(fileObj => fileObj.fixes && fileObj.fixes.length > 0);

  let prompt = "";

  prompt += `You are an elite senior security engineer.\n`;
  prompt += `Your task is to fix ALL security vulnerabilities in the project.\n\n`;

  prompt += `IMPORTANT:\n`;
  prompt += `You will be given security issues and partial code snippets.\n\n`;
  prompt += `You MUST:\n`;
  prompt += `- Reconstruct the FULL file\n`;
  prompt += `- Apply ALL fixes\n`;
  prompt += `- Keep existing functionality unchanged\n`;
  prompt += `- Ensure code is secure and production-ready\n\n`;

  prompt += `----------------------------------\n\n`;

  prompt += `RULES:\n`;
  prompt += `- Do NOT break functionality\n`;
  prompt += `- Fix ALL vulnerabilities\n`;
  prompt += `- Use best security practices\n`;
  prompt += `- Validate ALL inputs\n`;
  prompt += `- Use parameterized queries\n`;
  prompt += `- Prevent XSS, CSRF, SQL Injection, IDOR\n`;
  prompt += `- Add authentication & authorization checks\n`;
  prompt += `- DO NOT explain anything\n`;
  prompt += `- ONLY return code\n\n`;

  prompt += `----------------------------------\n\n`;

  prompt += `OUTPUT FORMAT (STRICT):\n\n`;
  affectedFiles.forEach(fileObj => {
    prompt += `--- ${fileObj.file} ---\n`;
    prompt += `<full fixed code>\n\n`;
  });
  prompt += `(Repeat for all files)\n\n`;

  prompt += `----------------------------------\n\n`;

  prompt += `SECURITY ISSUES\n`;
  prompt += `----------------------------------\n\n`;

  affectedFiles.forEach(fileObj => {
    prompt += `FILE: ${fileObj.file}\n\n`;

    fileObj.fixes.forEach(fix => {
      prompt += `Issue:\n`;
      prompt += `Type: ${fix.type}\n`;
      prompt += `Severity: ${fix.severity}\n\n`;

      prompt += `Problem:\n${fix.issue}\n\n`;

      prompt += `Vulnerable Code:\n${fix.before}\n\n`;

      prompt += `Fix Guidance:\n`;
      prompt += `${fix.explanation}\n`;

      if (fix.after) {
        prompt += `\nSecure Fix Example:\n${fix.after}\n`;
      }

      prompt += `\n----------------------------------\n\n`;
    });
  });

  prompt += `SUMMARY:\n`;
  prompt += `Total Issues: ${summary.totalFixes || 0}\n`;
  prompt += `Critical: ${summary.critical || 0}\n`;
  prompt += `High: ${summary.high || 0}\n`;
  prompt += `Medium: ${summary.medium || 0}\n`;
  prompt += `Low: ${summary.low || 0}\n\n`;

  prompt += `FINAL TASK:\n`;
  prompt += `Return COMPLETE fixed code for ALL files using the specified format.\n`;
  prompt += `DO NOT include explanations.\n`;

  return prompt;
}

function runPromptGenerator(inputFile) {
  console.log("🚀 Phase 7 Running...");

  if (!inputFile) {
    inputFile = getLatestPhase6File();
  }

  console.log("📂 Reading:", inputFile);

  if (!fs.existsSync(inputFile)) {
    console.error("❌ ERROR: Phase 6 output file not found:", inputFile);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(inputFile, "utf-8"));

  console.log("✅ Generating AI-ready prompt...");

  const prompt = generatePrompt(data);

  const outputFile = path.join(
    __dirname,
    `../../outputs/final_prompt_${Date.now()}.txt`
  );

  fs.writeFileSync(outputFile, prompt);

  console.log("✅ Phase 7 complete:", outputFile);
  console.log("📋 Prompt size:", `${(prompt.length / 1024).toFixed(2)} KB`);

  return outputFile;
}

module.exports = { runPromptGenerator };
