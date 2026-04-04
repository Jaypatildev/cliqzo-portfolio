const express = require("express");
const { runPipeline } = require("./runner");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.static("public", { etag: false, lastModified: false }));
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  next();
});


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
    case "HARDCODED_SECRET":
      return "Use environment variables instead of hardcoded secrets.";
    case "WEAK_AUTH":
      return "Fix authentication logic to properly verify credentials.";
    default:
      return "Apply secure coding practices and validate input.";
  }
}

app.post("/scan", async (req, res) => {
  let tempDir = null;

  try {
    let projectPath;

    if (req.body.files && req.body.files.length > 0) {
      // Save uploaded file contents to temp folder
      const sessionId = crypto.randomBytes(4).toString("hex");
      tempDir = path.join(__dirname, "temp_uploads", sessionId);
      fs.mkdirSync(tempDir, { recursive: true });

      for (const file of req.body.files) {
        const filePath = path.join(tempDir, file.name);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, file.content, "utf-8");
      }

      projectPath = tempDir;
      console.log(`Saved ${req.body.files.length} files to ${tempDir}`);

    } else if (req.body.projectPath) {
      projectPath = req.body.projectPath;
    } else {
      return res.status(400).json({ error: "No files or project path provided" });
    }

    const result = await Promise.race([
      runPipeline(projectPath),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Scan timed out after 30 seconds")), 30000)
      )
    ]);
    const issues = Array.isArray(result.issues) ? result.issues : [];

    // Read the generated prompt file
    let promptContent = "";
    try {
      const promptPath = result.artifacts && result.artifacts.finalPrompt
        ? result.artifacts.finalPrompt
        : path.join(__dirname, "outputs", result.projectId || "", "final_prompt.txt");

      if (fs.existsSync(promptPath)) {
        promptContent = fs.readFileSync(promptPath, "utf-8");
      }
    } catch (e) {
      console.error("Prompt read error:", e.message);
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
    console.error("Scan error:", err.message);
    res.status(500).json({ error: err.message });

  } finally {
    // Always delete temp files after scan
    if (tempDir && fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log(`Deleted temp folder: ${tempDir}`);
      } catch (e) {
        console.error("Cleanup error:", e.message);
      }
    }
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
