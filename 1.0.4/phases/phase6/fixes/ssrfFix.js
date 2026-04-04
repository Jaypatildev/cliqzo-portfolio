module.exports = function (det) {
  return {
    type: det.type,
    severity: det.finalSeverity,
    riskScore: det.riskScore,
    issue: "Server-Side Request Forgery - user input used in HTTP requests without validation",
    fixTitle: "Validate and Whitelist URLs",
    explanation: "Restrict outbound requests to known-safe URLs. Never allow user input to control the URL without validation against a whitelist.",
    before: "const data = await axios.get(req.query.url);",
    after: "const SAFE_HOSTS = ['api.example.com']; // whitelist\nif (!SAFE_HOSTS.includes(new URL(req.query.url).host)) throw new Error('Forbidden');",
    codeExample: `
// Solution 1: URL Whitelist
const ALLOWED_URLS = [
  'https://api.trusted-service.com',
  'https://data.internal-service.com'
];

app.get('/fetch', (req, res) => {
  if (!ALLOWED_URLS.includes(req.query.url)) {
    return res.status(403).json({ error: 'URL not allowed' });
  }
  
  axios.get(req.query.url).then(data => res.json(data));
});

// Solution 2: Network Segmentation
// Ensure HTTP requests only go to internal services
// Block access to 169.254.169.254, localhost, private IPs

// Solution 3: Use URL validation
const url = require('url');

function isValidInternalURL(urlString) {
  try {
    const parsed = new URL(urlString);
    const hostname = parsed.hostname;
    
    // Block private ranges and metadata servers
    const blockedRanges = [
      /^localhost$/,
      /^127\\\./,
      /^10\\\./,
      /^172\\.(1[6-9]|2[0-9]|3[0-1])\\\./,
      /^192\\\\.168\\\./,
      /^169\\\\.254\\\\./,
      /^::1$/ // IPv6 loopback
    ];
    
    return !blockedRanges.some(range => range.test(hostname));
  } catch {
    return false;
  }
}
    `,
    references: [
      "OWASP: Server-Side Request Forgery (SSRF)",
      "CWE-918: Server-Side Request Forgery (SSRF)"
    ],
    confidence: det.confidence
  };
};
