module.exports = function xssFix(issue) {
  return {
    type: "XSS",
    title: "Cross-Site Scripting (XSS) Fix",
    severity: "HIGH",
    description: "Unescaped user input is reflected in HTML response -- attacker can inject scripts.",
    fix: `// VULNERABLE CODE:
res.send("<h1>" + req.query.q + "</h1>");
 
// FIXED CODE -- always escape user input before sending as HTML:
function escapeHtml(input) {
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
 
const q = String(req.query.q || "").trim();
if (!q || q.length > 200) return res.status(400).json({ error: "Invalid input" });
res.send("<h1>" + escapeHtml(q) + "</h1>");
 
// OR use a templating engine (Handlebars, EJS) which auto-escapes by default.
// For React: never use dangerouslySetInnerHTML with user content.`,
    references: ["https://owasp.org/www-community/attacks/xss/"]
  };
};
