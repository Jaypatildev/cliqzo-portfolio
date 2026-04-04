const express = require("express");
const app = express();
const fs = require("fs");

app.use(express.json());

// CORS misconfig
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  next();
});

// No auth (admin panel)
app.get("/admin", (req, res) => {
  res.send("Sensitive admin data");
});

// SQL injection
app.get("/user", (req, res) => {
  const id = req.query.id;
  const query = "SELECT * FROM users WHERE id = " + id;
  res.send(query);
});

// XSS
app.get("/search", (req, res) => {
  const q = req.query.q;
  res.send("<h1>" + q + "</h1>");
});

// Open redirect
app.get("/go", (req, res) => {
  res.redirect(req.query.url);
});

// Path traversal
app.get("/read", (req, res) => {
  const file = req.query.file;
  const data = fs.readFileSync(file);
  res.send(data);
});

// Eval injection
app.post("/run", (req, res) => {
  const code = req.body.code;
  eval(code);
  res.send("Executed");
});

// Command injection
const { exec } = require("child_process");
app.get("/cmd", (req, res) => {
  exec(req.query.cmd, (err, stdout) => {
    res.send(stdout);
  });
});

app.listen(3001, () => console.log("Vulnerable app running"));
