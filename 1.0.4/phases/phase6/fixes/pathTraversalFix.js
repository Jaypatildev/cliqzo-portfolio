module.exports = function (det) {
  return {
    type: det.type,
    severity: det.finalSeverity,
    riskScore: det.riskScore,
    issue: "Path Traversal - user input used in file paths without sanitization",
    fixTitle: "Validate and Normalize File Paths",
    explanation: "Restrict file access to a safe base directory. Use path.resolve() to prevent directory traversal attacks like '../../../etc/passwd'.",
    before: "fs.readFileSync(req.query.file)",
    after: "const safePath = path.join(BASE_DIR, path.basename(req.query.file));\nfs.readFileSync(safePath);",
    codeExample: `
const fs = require('fs');
const path = require('path');

const BASE_DIR = path.join(__dirname, 'public/files');

app.get('/file', (req, res) => {
  // Option 1: Use path.basename (only filename, no paths)
  const filename = path.basename(req.query.file);
  const filepath = path.join(BASE_DIR, filename);
  
  // Option 2: Resolve and validate path is within BASE_DIR
  const resolvedPath = path.resolve(filepath);
  if (!resolvedPath.startsWith(BASE_DIR)) {
    return res.status(403).json({ error: 'Access denied' });
  }
  
  try {
    const data = fs.readFileSync(resolvedPath, 'utf-8');
    res.json({ content: data });
  } catch (err) {
    res.status(404).json({ error: 'File not found' });
  }
});

// Better: Use a file mapping system
const FILE_MAP = {
  'doc1': path.join(BASE_DIR, 'documents/report.pdf'),
  'doc2': path.join(BASE_DIR, 'documents/data.xlsx')
};

app.get('/file/:id', (req, res) => {
  const filepath = FILE_MAP[req.params.id];
  if (!filepath) {
    return res.status(404).json({ error: 'File not found' });
  }
  res.download(filepath);
});
    `,
    references: [
      "OWASP: Path Traversal",
      "CWE-22: Improper Limitation of a Pathname to a Restricted Directory"
    ],
    confidence: det.confidence
  };
};
