const express = require("express");
const { runPipeline } = require("./runner");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const crypto = require("crypto");

const app = express();
app.use(express.json());
app.use(express.static("public"));

// Multer — store uploaded files in memory
const upload = multer({ storage: multer.memoryStorage() });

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

app.post("/scan", upload.array("files"), async (req, res) => {
  let tempDir = null;

  try {
    let projectPath;

    if (req.files && req.files.length > 0) {
      // Save uploaded files to a unique temp folder
      const sessionId = crypto.randomBytes(4).toString("hex");
      tempDir = path.join(__dirname, "temp_uploads", sessionId);
      fs.mkdirSync(tempDir, { recursive: true });

      for (const file of req.files) {
        // Preserve folder structure using originalname (which contains relative path)
        const filePath = path.join(tempDir, file.originalname);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, file.buffer);
      }

      projectPath = tempDir;
      console.log(`Saved ${req.files.length} files to ${tempDir}`);

    } else {
      // Use manually entered path
      projectPath = req.body && req.body.projectPath ? req.body.projectPath : undefined;
    }

    const result = await runPipeline(projectPath);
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
