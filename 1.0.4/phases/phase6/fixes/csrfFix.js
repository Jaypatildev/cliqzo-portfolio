module.exports = function (det) {
  return {
    type: det.type,
    severity: det.finalSeverity,
    riskScore: det.riskScore,
    issue: "No CSRF token protection on state-changing operations",
    fixTitle: "Implement CSRF Token Validation",
    explanation: "Ensure each POST/PUT/DELETE request includes and validates a unique CSRF token. This prevents attackers from forging requests.",
    before: "<form method='POST' action='/transfer'>\n  <input name='amount' />\n</form>",
    after: "<form method='POST' action='/transfer'>\n  <input type='hidden' name='csrfToken' value='UNIQUE_TOKEN_HERE'>\n  <input name='amount' />\n</form>",
    codeExample: `
// Express with csrf middleware
const csrf = require('csurf');
const cookieParser = require('cookie-parser');

app.use(cookieParser());
app.use(csrf({ cookie: true }));

app.post('/transfer', (req, res) => {
  // Token is already validated by middleware
  if (!req.csrfToken() || req.body._csrf !== req.session.csrfToken) {
    return res.status(403).send('CSRF token invalid');
  }
  // Process transfer
});

// Pass token to template
app.get('/transfer', (req, res) => {
  res.render('transfer', { csrfToken: req.csrfToken() });
});
    `,
    references: [
      "OWASP: Cross-Site Request Forgery (CSRF)",
      "CWE-352: Cross-Site Request Forgery (CSRF)"
    ],
    confidence: det.confidence
  };
};
