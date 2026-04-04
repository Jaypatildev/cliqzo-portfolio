const express = require("express");
const { runPipeline } = require("./runner");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());

app.use(express.static("public"));

function generateBasicFix(issue) {
  switch (issue.type) {
    case "SQLI":
      return "Use parameterized queries:\n db.query('SELECT * FROM users WHERE id = ?', [id]);";
    case "XSS":
    case "REACT_XSS":
    case "DOM_XSS":
      return "Escape user input before rendering:\n res.send(escape(userInput));";
    case "MISSING_VALIDATION":
      return "Validate input using Joi/Zod:\n const schema = Joi.string().required();";
    case "NO_AUTH":
      return "Add authentication middleware:\n app.use(authMiddleware);";
    case "IDOR":
      return "Check ownership:\n if (req.user.id !== resource.ownerId) return 403;";
    case "EVAL":
      return "Avoid eval(). Use safe parser or predefined logic.";
    case "PATH_TRAVERSAL":
      return "Sanitize file paths using path.normalize() and restrict directories.";
    case "OPEN_REDIRECT":
    case "URL_INJECTION":
      return "Allow only trusted redirect targets with an allowlist.";
    case "NO_RATE_LIMIT":
      return "Apply rate limiting on sensitive routes like login.";
    case "CORS_MISCONFIG":
      return "Restrict CORS origins to trusted domains and required methods.";
    default:
      return "Apply secure coding practices and validate input.";
  }
}

app.post("/scan", async (req, res) => {
  try {
    const projectPath = req.body && req.body.projectPath ? req.body.projectPath : undefined;
    const result = await runPipeline(projectPath);
    const issues = Array.isArray(result.issues) ? result.issues : [];

    // 🔥 get latest prompt file
    let promptContent = "";
    try {
      const promptPath = result.artifacts && result.artifacts.finalPrompt 
        ? result.artifacts.finalPrompt 
        : path.join(__dirname, "outputs", result.projectId || "", "final_prompt.txt");

      if (fs.existsSync(promptPath)) {
        promptContent = fs.readFileSync(promptPath, "utf-8");
      } else {
        // Fallback for user's requested logic
        const dirs = fs.readdirSync(path.join(__dirname, "outputs"))
          .filter(f => f.startsWith("proj_"))
          .sort().reverse();
        if (dirs.length > 0) {
          const fallbackPath = path.join(__dirname, "outputs", dirs[0], "final_prompt.txt");
          if (fs.existsSync(fallbackPath)) {
            promptContent = fs.readFileSync(fallbackPath, "utf-8");
          }
        }
      }
    } catch(e) {
      console.error(e);
    }

    res.json({
      ...result,
      issues: issues.map(issue => ({
        ...issue,
        fix: issue.fix && issue.fix.trim() ? issue.fix : generateBasicFix(issue)
      })),
      prompt: promptContent
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
