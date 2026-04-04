const fs = require("fs");
const path = require("path");

function generatePrompt(data) {
  const directIssues = Array.isArray(data.allIssues)
    ? data.allIssues
    : Array.isArray(data.enhancedIssues)
      ? data.enhancedIssues
      : [];

  const files = Array.isArray(data.files) ? data.files : [];
  const filesForPrompt = files.length > 0 ? files : [];
  const issueTotalFromFiles = files.reduce((sum, file) => sum + (file.issues || []).length, 0);
  const totalIssues = directIssues.length > 0
    ? directIssues.length
    : (data.summary && typeof data.summary.totalIssues === "number" ? data.summary.totalIssues : issueTotalFromFiles);
  const issues = directIssues;

  let prompt = "";

  if (issues.length === 0) {
    prompt = `
You are an elite senior security engineer.

No vulnerabilities were detected in the project.

Your task:
- Review the code for best practices
- Improve code quality, structure, and readability
- Ensure security best practices are followed
- Suggest improvements if any

IMPORTANT:
- Do NOT break existing functionality
- Do NOT over-engineer
- Keep code clean and production-ready

OUTPUT:
Return full improved code only.
DO NOT include explanations.
`;
  } else {
    prompt = `
You are an elite senior security engineer.
Your task is to fix ALL security vulnerabilities in the project.

----------------------------------

SUMMARY:
Total Issues: ${issues.length}

----------------------------------

RULES:
- Fix ALL vulnerabilities
- Do NOT break functionality
- Use best security practices
- Validate ALL inputs
- Prevent SQL Injection, XSS, IDOR, etc.
- Add authentication if missing
- ONLY return code

----------------------------------
`;
  }

  prompt += `
OUTPUT FORMAT (STRICT):
`;

  // Output format section
  filesForPrompt.forEach(file => {
    prompt += `\n--- ${file.file} ---\n<full fixed code>\n`;
    prompt += "\nFULL FILE CONTENT\n";
    prompt += (file.content || "") + "\n";
  });

  if (issues.length > 0) {
    prompt += `
----------------------------------

SECURITY ISSUES
----------------------------------
`;

    // Issues section
    const seen = new Set();

    filesForPrompt.forEach(file => {
      const fileIssues = (file.issues || []).filter(issue => {
        if (issue.isFalsePositive) return false;
        return (typeof issue.confidence === "number" ? issue.confidence : 0.5) >= 0.5;
      });
      if (fileIssues.length === 0) return;

      prompt += `\nFILE: ${file.file}\n`;

      fileIssues.forEach(issue => {
        const key = `${file.file}-${issue.type}-${issue.line}`;
        if (seen.has(key)) return;
        seen.add(key);

        let severity = issue.severity;
        if (!severity && issue.confidence >= 0.85) severity = "High";
        else if (!severity && issue.confidence >= 0.6) severity = "Medium";
        else if (!severity) severity = "Low";

        let problemText = "";

        if (issue.type === "IDOR") {
          problemText = `IDOR vulnerability detected:
- User-controlled resource identifier is used for data access
- Authorization checks are missing or insufficient
- Elevated confidence risk`;
        } else if (issue.type === "DATA_ACCESS_VULNERABILITY") {
          problemText = `Data access vulnerability detected:
- Correlated IDOR and SQL injection behaviors share the same access path
- User-controlled identifiers reach query execution without robust ownership enforcement
- Elevated confidence risk`;
        } else if (issue.type === "SQLI" || issue.type.includes("SQL")) {
          problemText = `SQL Injection vulnerability detected:
- Raw user input is directly used in database query
- No parameterization found
- High confidence risk`;
        } else if (issue.type === "XSS" || issue.type.includes("XSS")) {
          problemText = `Cross-Site Scripting vulnerability detected:
- Untrusted input flows into HTML rendering sink
- No sanitization or escaping found
- Elevated confidence risk`;
        } else if (issue.type === "CSRF") {
          problemText = `CSRF vulnerability detected:
- State-changing endpoint appears exposed
- No anti-CSRF token protection found
- Elevated confidence risk`;
        } else {
          problemText = "Security vulnerability due to unsafe handling of user input.";
        }

        prompt += `
Issue:
Type: ${issue.type}
Severity: ${severity}

Problem:
${problemText}

Technical Details:
- Source: ${issue.source || "Unknown"}
- Line: ${issue.line || "N/A"}
- User Input: ${issue.userInput ?? issue.context?.userInput}
- Sanitized: ${issue.sanitized ?? issue.context?.sanitized}
- Parameterized: ${issue.parameterized ?? issue.context?.parameterized}
- Sink: ${(issue.dangerousSink ?? issue.context?.dangerousSink) || "N/A"}

Fix Guidance:
- Validate input
- Add authorization checks
- Use secure patterns (parameterized queries, escaping, etc.)

----------------------------------
`;
      });
    });
  }

  prompt += `
SUMMARY:
Total Issues: ${totalIssues}

FINAL TASK:
Return COMPLETE fixed code for ALL files using the specified format.
DO NOT include explanations.
`;

  return prompt;
}

async function run({ phase8Path, outputPath: customOutputPath }) {
  console.log("Phase 9 - Prompt Generator Running...");

  if (!fs.existsSync(phase8Path)) {
    throw new Error("Phase 8 output not found");
  }

  const raw = fs.readFileSync(phase8Path, "utf-8");
  const data = JSON.parse(raw);

  const prompt = generatePrompt(data);

  const outputPath = customOutputPath || `./outputs/${data.projectId}_final_prompt.txt`;

  fs.writeFileSync(outputPath, prompt + "\n");

  console.log("Prompt generated at:", outputPath);

  return {
    outputPath,
    prompt
  };
}

module.exports = { run };
