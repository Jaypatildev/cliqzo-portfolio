module.exports = function clickjackingFix() {
  return {
    strategy: "frame_protection",
    code: `const helmet = require("helmet");

app.use(helmet.frameguard({ action: "deny" }));

app.use((req, res, next) => {
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
  next();
});

// Use SAMEORIGIN or 'self' only if your app must be embedded by your own site.`
  };
};
